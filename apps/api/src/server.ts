import { isVisualStyleTag, getAnimeVisualStyles, isHentaiAnime, isNsfwAnime, isNsfwTag, normalizeAnimeType } from '@animatch/shared';
import dotenv from 'dotenv';
dotenv.config({path:fileURLToPath(new URL('../../../.env',import.meta.url))});
import Fastify from 'fastify';
import cors from '@fastify/cors';
import pg from 'pg';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { AniMatchEngine, bayesianQuality, computeTasteSignals, MODE_WEIGHTS } from '@animatch/engine';
import {buildTitleIndex,datasetMissing,sequelHint,titlePrerequisites} from './franchiseGate.js';
import type { Anime, Profile, Action, YomiAction, YomiFormat, YomiReview } from '@animatch/shared';
import { z } from 'zod';
import { getAnimeMedia } from './media.js';
import { fetchFranchiseRelations, isPrerequisiteRelation, missingPrequels, type Relation } from './anilist.js';
import { loadVisualEmbeddingsFromDisk } from './visualEmbeddings.js';
import { buildCatalogOptions, queryCatalog } from './catalog.js';
import { buildYomiBridge, extractAnimeTasteDna } from './musubi.js';
import { buildOtoBridge, fetchOtoTrackLyrics, type DomainFeedbackRow } from './oto.js';
import { buildPlayBridge, resolvePlayTrailer } from './play.js';
import { buildTabiBridge } from './tabi.js';
const db=new pg.Pool({connectionString:process.env.DATABASE_URL, max:10});
const app=Fastify({logger:true,bodyLimit:1024*128});
await app.register(cors,{origin:process.env.WEB_ORIGIN?.split(',')??['http://localhost:5173']});
const genres=z.array(z.string().trim().min(1).max(70)).max(150);
const lengthSchema=z.enum(['all','one','short','medium','long','epic']);
const profileBody=z.object({displayName:z.string().max(60).default('Anime Explorer'), mode:z.enum(['eyecandy','content','lapsed']).default('content'), genres:genres.default([]), themes:genres.default([]), demographics:genres.default([]), artstyles:genres.default([]),lengthPreference:lengthSchema.default('all'),pastGenres:genres.default([]),exploreGenres:genres.default([]),watchedAnimeIds:z.array(z.number().int().positive()).max(100).optional(),nsfwEnabled:z.boolean().default(false)});
const feedbackBody=z.object({animeId:z.number().int().positive(),action:z.enum(['like','pass','watched'])});
const recomQuery=z.object({size:z.coerce.number().int().min(1).max(24).default(8),lambda:z.coerce.number().min(0).max(1).default(.75)});
const hash=(s:string)=>createHash('sha256').update(s).digest('hex');
const upgradeMalImage=(url?:string|null)=>url?url.replace(/^https:\/\/(?:cdn\.)?myanimelist\.net(\/images\/anime\/\d+\/\d+)t?\.(jpg|webp)$/i,'https://cdn.myanimelist.net$1l.$2'):'';
const rowAnime=(r:any):Anime=>({id:r.id,title:r.title,titleEnglish:r.title_english,type:normalizeAnimeType(r.type),year:r.year,score:r.score,scoredBy:r.scored_by??null,popularity:r.popularity,episodes:r.episodes,status:r.status||'',airedFrom:r.aired_from?String(r.aired_from instanceof Date?r.aired_from.toISOString().slice(0,10):r.aired_from).slice(0,10):null,genres:r.genres||[],themes:r.themes||[],demographics:r.demographics||[],studios:r.studios||[],synopsis:r.synopsis,imageUrl:upgradeMalImage(r.image_url),bannerUrl:r.banner_url||'',artstyles:r.artstyle_tags||[],visualTags:r.visual_tags||[],visualPalette:r.visual_palette||[],entryId:r.entry_id,prereqId:r.prereq_id,franchiseIds:Array.isArray(r.franchise_ids)?r.franchise_ids:[]});
// Apply base schema + backward-compatible migrations automatically so fresh PostgreSQL containers never crash with 42P01.
const schemaSqlPath=fileURLToPath(new URL('../../../database/schema.sql',import.meta.url));
if(existsSync(schemaSqlPath)){
 await db.query(readFileSync(schemaSqlPath,'utf8'));
}
await db.query("ALTER TABLE IF EXISTS anime ADD COLUMN IF NOT EXISTS episodes INTEGER");
await db.query("ALTER TABLE IF EXISTS anime ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT ''");
await db.query("ALTER TABLE IF EXISTS anime ADD COLUMN IF NOT EXISTS aired_from DATE");
await db.query("ALTER TABLE IF EXISTS anime ADD COLUMN IF NOT EXISTS scored_by INTEGER");
await db.query("ALTER TABLE IF EXISTS anime ADD COLUMN IF NOT EXISTS banner_url TEXT NOT NULL DEFAULT ''");
await db.query("ALTER TABLE IF EXISTS anime ADD COLUMN IF NOT EXISTS visual_palette TEXT[] NOT NULL DEFAULT '{}'");
await db.query("ALTER TABLE IF EXISTS profiles ADD COLUMN IF NOT EXISTS length_preference TEXT NOT NULL DEFAULT 'all'");
await db.query("ALTER TABLE IF EXISTS profiles ADD COLUMN IF NOT EXISTS past_genres TEXT[] NOT NULL DEFAULT '{}'");
await db.query("ALTER TABLE IF EXISTS profiles ADD COLUMN IF NOT EXISTS explore_genres TEXT[] NOT NULL DEFAULT '{}'");
await db.query("ALTER TABLE IF EXISTS interactions ADD COLUMN IF NOT EXISTS source TEXT NOT NULL DEFAULT 'swipe'");
await db.query("CREATE TABLE IF NOT EXISTS reentry_queue (profile_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,anime_id INTEGER NOT NULL REFERENCES anime(id),eligible_after BIGINT NOT NULL DEFAULT 0,created_at TIMESTAMPTZ NOT NULL DEFAULT now(), PRIMARY KEY(profile_id,anime_id))");
await db.query("ALTER TABLE IF EXISTS profiles ADD COLUMN IF NOT EXISTS mode TEXT NOT NULL DEFAULT 'content'");
await db.query("ALTER TABLE IF EXISTS profiles ADD COLUMN IF NOT EXISTS demographics TEXT[] NOT NULL DEFAULT '{}'");
await db.query("ALTER TABLE IF EXISTS profiles ADD COLUMN IF NOT EXISTS nsfw_enabled BOOLEAN NOT NULL DEFAULT false");
await db.query("ALTER TABLE IF EXISTS anime ADD COLUMN IF NOT EXISTS demographics TEXT[] NOT NULL DEFAULT '{}'");
await db.query("CREATE TABLE IF NOT EXISTS anilist_relation_cache (anime_id INTEGER PRIMARY KEY REFERENCES anime(id) ON DELETE CASCADE, relations JSONB NOT NULL DEFAULT '[]'::jsonb, fetched_at TIMESTAMPTZ NOT NULL DEFAULT now())");
await db.query("CREATE TABLE IF NOT EXISTS external_watched (profile_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE, mal_id INTEGER NOT NULL CHECK (mal_id>0), title TEXT NOT NULL DEFAULT '', created_at TIMESTAMPTZ NOT NULL DEFAULT now(), PRIMARY KEY(profile_id,mal_id))");
await db.query("CREATE TABLE IF NOT EXISTS anime_media_cache (anime_id INTEGER PRIMARY KEY REFERENCES anime(id) ON DELETE CASCADE, payload JSONB NOT NULL, fetched_at TIMESTAMPTZ NOT NULL DEFAULT now())");
await db.query("CREATE TABLE IF NOT EXISTS musubi_yomi_cache (cache_key TEXT PRIMARY KEY, payload JSONB NOT NULL, fetched_at TIMESTAMPTZ NOT NULL DEFAULT now())");
await db.query("CREATE TABLE IF NOT EXISTS musubi_yomi_feedback (id BIGSERIAL PRIMARY KEY, profile_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE, yomi_id INTEGER NOT NULL CHECK (yomi_id > 0), action TEXT NOT NULL CHECK (action IN ('want','pass','read')), format TEXT NOT NULL DEFAULT 'MANGA', title TEXT NOT NULL DEFAULT '', genres TEXT[] NOT NULL DEFAULT '{}', themes TEXT[] NOT NULL DEFAULT '{}', image_url TEXT NOT NULL DEFAULT '', created_at TIMESTAMPTZ NOT NULL DEFAULT now())");
await db.query("CREATE TABLE IF NOT EXISTS musubi_yomi_reviews (id BIGSERIAL PRIMARY KEY, profile_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE, yomi_id INTEGER NOT NULL CHECK (yomi_id > 0), author_name TEXT NOT NULL DEFAULT 'Reader', score INTEGER NOT NULL CHECK (score BETWEEN 1 AND 100), summary TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now())");
await db.query("CREATE TABLE IF NOT EXISTS musubi_domain_feedback (id BIGSERIAL PRIMARY KEY, profile_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE, domain TEXT NOT NULL CHECK (domain IN ('oto','play','tabi')), item_id TEXT NOT NULL, action TEXT NOT NULL, title TEXT NOT NULL DEFAULT '', tags TEXT[] NOT NULL DEFAULT '{}', meta JSONB NOT NULL DEFAULT '{}'::jsonb, created_at TIMESTAMPTZ NOT NULL DEFAULT now())");
const rows=await db.query('SELECT * FROM anime ORDER BY id');
const catalog=rows.rows.map(rowAnime);
if(catalog.length===0){
 app.log.warn('Bảng anime đang trống! Hãy chạy "npm run db:import" và "npm run hentai:import" để nạp dữ liệu.');
}
const engine=new AniMatchEngine(catalog);
const titleIndex=buildTitleIndex(catalog);
// Hydrate local AniList franchise graph from anilist_enriched.jsonl + PostgreSQL cache
// so multi-season / sequel locking works strictly and immediately even offline.
const localRelations=new Map<number,Relation[]>();
const anilistJsonl=fileURLToPath(new URL('../../../anilist_enriched.jsonl',import.meta.url));
if(existsSync(anilistJsonl)){
 for(const line of readFileSync(anilistJsonl,'utf8').split(/\r?\n/)){
  if(!line.trim())continue;
  try{
   const entry=JSON.parse(line);
   const malId=Number(entry?.mal_id);
   const edges=entry?.data?.relations?.edges;
   if(!Number.isInteger(malId)||malId<=0||!Array.isArray(edges))continue;
   const rels:Relation[]=edges.filter((x:any)=>x?.node).map((x:any)=>({
    idMal:Number.isInteger(x.node.idMal)&&x.node.idMal>0?x.node.idMal:null,
    title:String(x.node.title?.english||x.node.title?.romaji||'Unknown prequel'),
    relationType:String(x.relationType||'UNKNOWN')
   }));
   localRelations.set(malId,rels);
  }catch{}
 }
}
const cachedRelRows=await db.query('SELECT anime_id,relations FROM anilist_relation_cache');
for(const row of cachedRelRows.rows){
 if(Array.isArray(row.relations))localRelations.set(Number(row.anime_id),row.relations);
}
const prequelIdMap=new Map<number,number[]>();
for(const a of catalog){
 const reqs=new Set<number>(titlePrerequisites(a,catalog,titleIndex));
 for(const r of localRelations.get(a.id)??[]){
  if(isPrerequisiteRelation(r.relationType)&&r.idMal&&r.idMal!==a.id)reqs.add(r.idMal);
 }
 if(reqs.size)prequelIdMap.set(a.id,[...reqs]);
}
const franchiseLinkCount=engine.loadFranchisePrequels(prequelIdMap);
const embBin=fileURLToPath(new URL('../../../data/visual_embeddings.f16.bin',import.meta.url));
const embMeta=fileURLToPath(new URL('../../../data/visual_embeddings_ids.json',import.meta.url));
const loadedVisual=loadVisualEmbeddingsFromDisk(embBin,embMeta);
const visualEmbeddingCount=engine.loadVisualEmbeddings(loadedVisual.embeddings);
app.log.info({anime:catalog.length,visualEmbeddings:visualEmbeddingCount,visualModel:loadedVisual.model,franchiseLinks:franchiseLinkCount,localRelations:localRelations.size},'Engine initialized');
app.addHook('onRequest', async(req,reply)=>{if(!req.url.startsWith('/api/')||req.url==='/api/health'||req.url==='/api/options'||req.url.startsWith('/api/onboarding/anime')||/^\/api\/anime\/\d+\/media(?:\?.*)?$/.test(req.url)||req.url==='/api/profile'&&req.method==='POST')return;
 const auth=req.headers.authorization??'';const token=auth.startsWith('Bearer ')?auth.slice(7):'';if(!/^[a-f0-9]{64}$/.test(token)){reply.code(401).send({error:'Missing anonymous session token'});return}
 const result=await db.query('SELECT id,display_name,mode,genres,themes,demographics,artstyles,length_preference,past_genres,explore_genres,nsfw_enabled FROM profiles WHERE token_hash=$1',[hash(token)]);if(!result.rowCount){reply.code(401).send({error:'Session not found'});return} (req as any).profile=result.rows[0];});
const getProfile=(req:any):Profile=>{const x=req.profile;return {id:x.id,displayName:x.display_name,mode:x.mode||'content',genres:x.genres,themes:x.themes,demographics:x.demographics||[],artstyles:x.artstyles,lengthPreference:x.length_preference??'all',pastGenres:x.past_genres??[],exploreGenres:x.explore_genres??[],nsfwEnabled:Boolean(x.nsfw_enabled)}};
const history=async(profileId:string)=>{const r=await db.query('SELECT id,anime_id,action,source,created_at FROM interactions WHERE profile_id=$1 ORDER BY id ASC',[profileId]);return r.rows.map(x=>({id:Number(x.id),animeId:x.anime_id,action:x.action as Action,source:x.source,createdAt:x.created_at}))};
const err=(reply:any,e:any)=>{if(e instanceof z.ZodError){reply.code(400).send({error:'Invalid input',details:e.issues});return true}return false};
app.get('/api/health',async()=>({ok:true,animeCount:catalog.length,visualEmbeddingCount,visualModel:loadedVisual.model}));
// Explicit error responses make it possible to distinguish a Fastify exception from a Vite proxy error.
app.setErrorHandler((error, request, reply) => {
 app.log.error({err:error,method:request.method,url:request.url},'Request failed');
 const e=error as {statusCode?:number;message?:string;code?:string};
 const status=typeof e?.statusCode==='number'&&e.statusCode>=400&&e.statusCode<500?e.statusCode:500;
 reply.status(status).send({error:status===500?'AniMatch backend encountered an error':(e?.message||'Request error'),path:request.url,code:e?.code||'SERVER_ERROR'});
});

// Cache OPTIONS at boot so onboarding and Discover never recompute tag stats per request.
const optionsPayload=buildCatalogOptions(catalog);
const nsfwOnlyThemeSet=new Set(optionsPayload.nsfwThemes);
const filterNsfwTags=(xs:string[],allow:boolean)=>allow?xs:xs.filter(g=>!isNsfwTag(g));
const filterNsfwThemes=(xs:string[],allow:boolean)=>allow?xs:xs.filter(t=>!isNsfwTag(t)&&!nsfwOnlyThemeSet.has(t));
app.post('/api/profile',async(req,reply)=>{try{const body=profileBody.parse(req.body||{});const nsfw=Boolean(body.nsfwEnabled);const safeGenres=filterNsfwTags(body.genres,nsfw);const safeThemes=filterNsfwThemes(body.themes,nsfw);const safePast=filterNsfwTags(body.pastGenres,nsfw);const safeExplore=filterNsfwTags(body.exploreGenres,nsfw);const safeArtstyles=[...new Set(body.artstyles.filter(isVisualStyleTag))];const id=randomUUID();const token=randomBytes(32).toString('hex');const client=await db.connect();try{await client.query('BEGIN');await client.query('INSERT INTO profiles (id,token_hash,display_name,mode,genres,themes,demographics,artstyles,length_preference,past_genres,explore_genres,nsfw_enabled) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)',[id,hash(token),body.displayName,body.mode,safeGenres,safeThemes,body.demographics,safeArtstyles,body.lengthPreference,safePast,safeExplore,nsfw]);if(body.mode==='lapsed')for(const animeId of [...new Set(body.watchedAnimeIds??[])])if(engine.byId.has(animeId))await client.query('INSERT INTO interactions(profile_id,anime_id,action,source) VALUES ($1,$2,$3,$4)',[id,animeId,'watched','onboarding']);await client.query('DELETE FROM musubi_yomi_cache');await client.query('COMMIT')}catch(e){await client.query('ROLLBACK');throw e}finally{client.release()}reply.code(201).send({token,profile:{id,...body,genres:safeGenres,themes:safeThemes,pastGenres:safePast,exploreGenres:safeExplore,artstyles:safeArtstyles,nsfwEnabled:nsfw}})}catch(e){if(!err(reply,e))throw e}});
app.get('/api/profile',async(req)=>({profile:getProfile(req),history:await history(getProfile(req).id)}));
app.put('/api/profile',async(req,reply)=>{try{const body=profileBody.parse(req.body);const nsfw=Boolean(body.nsfwEnabled);const safeGenres=filterNsfwTags(body.genres,nsfw);const safeThemes=filterNsfwThemes(body.themes,nsfw);const safePast=filterNsfwTags(body.pastGenres,nsfw);const safeExplore=filterNsfwTags(body.exploreGenres,nsfw);const safeArtstyles=[...new Set(body.artstyles.filter(isVisualStyleTag))];const p=getProfile(req);await db.query('UPDATE profiles SET display_name=$1,mode=$2,genres=$3,themes=$4,demographics=$5,artstyles=$6,length_preference=$7,past_genres=$8,explore_genres=$9,nsfw_enabled=$10,updated_at=now() WHERE id=$11',[body.displayName,body.mode,safeGenres,safeThemes,body.demographics,safeArtstyles,body.lengthPreference,safePast,safeExplore,nsfw,p.id]);return {profile:{...p,...body,genres:safeGenres,themes:safeThemes,pastGenres:safePast,exploreGenres:safeExplore,artstyles:safeArtstyles,nsfwEnabled:nsfw}}}catch(e){if(!err(reply,e))throw e}});
app.get('/api/options',async()=>optionsPayload);
app.get('/api/onboarding/anime',async(req,reply)=>{const q=z.object({q:z.string().trim().max(90).default('')}).safeParse(req.query);if(!q.success)return reply.code(400).send({error:'Invalid search'});if(q.data.q.length<2)return {items:[]};const text=q.data.q.toLowerCase();return {items:catalog.filter(a=>!isNsfwAnime(a)&&(a.title+' '+a.titleEnglish).toLowerCase().includes(text)&&a.airedFrom&&a.airedFrom<=new Date().toISOString().slice(0,10)&&!/not yet aired|upcoming/i.test(a.status)).slice(0,14).map(a=>({id:a.id,title:a.title,year:a.year,imageUrl:a.imageUrl,genres:a.genres}))}});

app.get('/api/anime',async(req,reply)=>{const q=z.object({q:z.string().max(120).default(''),genre:z.string().max(70).default(''),theme:z.string().max(70).default(''),demographic:z.string().max(70).default(''),type:z.string().max(30).default(''),year:z.string().max(20).default(''),sort:z.enum(['default','score','popular','newest','title']).default('default'),limit:z.coerce.number().int().min(1).max(100).default(30),page:z.coerce.number().int().min(1).default(1)}).safeParse(req.query);if(!q.success)return reply.code(400).send({error:'Invalid query'});const p=getProfile(req);return queryCatalog(catalog,q.data,Boolean(p.nsfwEnabled))});
app.get('/api/vibe',async(req)=>{
 const p=getProfile(req),h=await history(p.id);const latest=new Map<number,typeof h[number]>();for(const item of h){latest.delete(item.animeId);latest.set(item.animeId,item)}
 const positive=new Map<string,number>(), negative=new Map<string,number>(),watchedG=new Map<string,number>();
 const tPos=new Map<string,number>(),tNeg=new Map<string,number>(),tWat=new Map<string,number>();
 const vPos=new Map<string,number>(),vNeg=new Map<string,number>(),vWat=new Map<string,number>();
 let likes=0,passes=0;for(const item of latest.values()){
  const a=engine.byId.get(item.animeId);if(!a||(!p.nsfwEnabled&&isNsfwAnime(a)))continue;
  if(item.action==='like')likes++;else if(item.action==='pass')passes++;
  const gMap=item.action==='like'?positive:item.action==='pass'?negative:watchedG;
  const tMap=item.action==='like'?tPos:item.action==='pass'?tNeg:tWat;
  const vMap=item.action==='like'?vPos:item.action==='pass'?vNeg:vWat;
  for(const g of new Set(a.genres))gMap.set(g,(gMap.get(g)??0)+1);
  for(const t of new Set(a.themes))tMap.set(t,(tMap.get(t)??0)+1);
  for(const tag of new Set(getAnimeVisualStyles(a)))vMap.set(tag,(vMap.get(tag)??0)+1);
 }
 // Match engine weights (like +1.0, watched +0.20, pass -0.75) without artificial saturation cap at 5.
 const toAxes=(pos:Map<string,number>,neg:Map<string,number>,wat:Map<string,number>,limit:number)=>[...new Set([...pos.keys(),...neg.keys(),...wat.keys()])].map(name=>{
  const score=Number(((pos.get(name)??0)+(wat.get(name)??0)*0.20-(neg.get(name)??0)*0.75).toFixed(2));
  return {name,count:pos.get(name)??0,passes:neg.get(name)??0,score};
 }).filter(a=>a.score>0.05).sort((a,b)=>b.score-a.score||a.name.localeCompare(b.name)).slice(0,limit);
 const last=h[h.length-1],a=last?engine.byId.get(last.animeId):null;
 return {genres:toAxes(positive,negative,watchedG,12),themes:toAxes(tPos,tNeg,tWat,12),visual:toAxes(vPos,vNeg,vWat,12),visualCoverage:[...latest.values()].filter(x=>x.action==='like'||x.action==='pass').filter(x=>{const a=engine.byId.get(x.animeId);return a&&(p.nsfwEnabled||!isNsfwAnime(a))&&getAnimeVisualStyles(a).length>0}).length,lastLikeGenres:last?.action==='like'?(a?.genres??[]):[],lastAction:last?.action??null,likes,passes,total:h.length};
});
app.get('/api/anime/:id/media',async(req,reply)=>{
 const id=Number((req.params as any).id),anime=engine.byId.get(id);
 if(!anime)return reply.code(404).send({error:'Anime not found'});
 if(isHentaiAnime(anime)){
  return {imageUrl:anime.imageUrl,trailerYoutubeId:null,trailerTitle:null,trailerSource:null,streamingLinks:[],source:'dataset',imageQuality:'standard'};
 }
 const rows=await db.query("SELECT payload FROM anime_media_cache WHERE anime_id=$1 AND fetched_at > now() - interval '14 days'",[id]);
 if(rows.rowCount && rows.rows[0]?.payload && Array.isArray(rows.rows[0].payload.streamingLinks) && (!process.env.YOUTUBE_API_KEY?.trim() || rows.rows[0].payload.trailerSource==='YouTube search #1'))return rows.rows[0].payload;
 const media=await getAnimeMedia(id,anime.imageUrl,anime.titleEnglish||anime.title,anime.year);
 // Persist successful metadata so quota usage does not grow with number of users.
 if((media.trailerYoutubeId||media.source!=='dataset'||media.streamingLinks.length>0)&&(!process.env.YOUTUBE_API_KEY?.trim()||media.trailerSource==='YouTube search #1'))await db.query('INSERT INTO anime_media_cache (anime_id,payload,fetched_at) VALUES ($1,$2::jsonb,now()) ON CONFLICT (anime_id) DO UPDATE SET payload=excluded.payload,fetched_at=excluded.fetched_at',[id,JSON.stringify(media)]);
 return media;
});
app.get('/api/anime/:id',async(req,reply)=>{const id=Number((req.params as any).id);const item=engine.byId.get(id);const p=getProfile(req);if(!item||(!p.nsfwEnabled&&isNsfwAnime(item)))return reply.code(404).send({error:'Anime not found'});return item});
// Strict franchise sequel gate: locked sequels are excluded BEFORE MMR so entry-level
// parts are never crowded out, and only unlock once all preceding parts are marked Watched.
const getWatchedSet=async(profileId:string,h:Awaited<ReturnType<typeof history>>)=>{
 const latest=new Map<number,typeof h[number]>();for(const x of h){latest.delete(x.animeId);latest.set(x.animeId,x)}
 const watched=new Set<number>([...latest.values()].filter(x=>x.action==='watched').map(x=>x.animeId));
 const external=await db.query('SELECT mal_id FROM external_watched WHERE profile_id=$1',[profileId]);
 for(const x of external.rows)watched.add(Number(x.mal_id));
 return watched;
};
const warmingFranchiseIds=new Set<number>();
function warmFranchiseRelationsInBackground(ids:number[]){
 const todo=ids.filter(id=>!localRelations.has(id)&&!warmingFranchiseIds.has(id)).slice(0,24);
 if(!todo.length)return;
 for(const id of todo)warmingFranchiseIds.add(id);
 void (async()=>{
  try{
   const graph=await fetchFranchiseRelations(db,todo);
   for(const [id,items] of graph.relations)localRelations.set(id,items);
  }catch{}finally{
   for(const id of todo)warmingFranchiseIds.delete(id);
  }
 })();
}

app.get('/api/recommendations',async(req,reply)=>{
 const parsed=recomQuery.safeParse(req.query);if(!parsed.success)return reply.code(400).send({error:'Invalid recommendation options'});
 const p=getProfile(req),h=await history(p.id);const wanted=parsed.data.size;
 const watched=await getWatchedSet(p.id,h);
 const recentActions=h.filter(x=>x.source!=='onboarding').slice(-3).map(x=>x.action);const pivot=recentActions.length===3&&(recentActions.every(x=>x==='pass')||recentActions.every(x=>x==='watched'));
 const cooldown=await db.query('SELECT anime_id,eligible_after FROM reentry_queue WHERE profile_id=$1',[p.id]);
 const blocked=cooldown.rows.filter(x=>h.length<Number(x.eligible_after)).map(x=>Number(x.anime_id));
 const candidates=engine.recommend(p,h,{...parsed.data,pivot,lambda:pivot?0.57:parsed.data.lambda,exclude:blocked,size:Math.max(wanted*4,48),guard:true,watchedIds:[...watched],seed:p.id,visualWeight:p.mode==='eyecandy'?.78:p.mode==='content'?.16:.33,lapsed:p.mode==='lapsed',nsfwEnabled:Boolean(p.nsfwEnabled)}).filter(x=>x.anime.score!==null&&Number.isFinite(x.anime.score)&& (p.lengthPreference!=='one'||(x.anime.episodes===1&&/movie/i.test(x.anime.type))));
 // Use cached localRelations immediately on the hot swipe path (<15ms); warm uncached IDs asynchronously.
 const relations=new Map<number,Relation[]>(),verified=new Set<number>();
 const uncachedIds:number[]=[];
 for(const c of candidates){
  const local=localRelations.get(c.anime.id);
  if(local){relations.set(c.anime.id,local);verified.add(c.anime.id);}
  else uncachedIds.push(c.anime.id);
 }
 if(uncachedIds.length)warmFranchiseRelationsInBackground(uncachedIds);
 const visited=new Set(candidates.map(x=>x.anime.id));
 let frontier=[...relations.values()].flat().filter(r=>isPrerequisiteRelation(r.relationType)&&r.idMal&&engine.byId.has(r.idMal)).map(r=>r.idMal!);
 const uncachedAncestors:number[]=[];
 for(let depth=0;depth<6&&frontier.length;depth++){
  const pending=[...new Set(frontier)].filter(id=>!visited.has(id));if(!pending.length)break;
  const nextFrontier:number[]=[];
  for(const id of pending){
   visited.add(id);
   const local=localRelations.get(id);
   if(local){
    relations.set(id,local);verified.add(id);
    for(const r of local)if(isPrerequisiteRelation(r.relationType)&&r.idMal&&engine.byId.has(r.idMal))nextFrontier.push(r.idMal);
   }else uncachedAncestors.push(id);
  }
  frontier=nextFrontier;
 }
 if(uncachedAncestors.length)warmFranchiseRelationsInBackground(uncachedAncestors);
 const warning:string|null=null;
 const locked:Array<{animeId:number;title:string;prequels:Relation[]}> = [];
 const eligible=candidates.filter(x=>{
  const missing=new Map<number|string,Relation>();
  const put=(r:Relation)=>missing.set(r.idMal??`unknown:${r.title}`,r);
  // Always apply dataset roots even if AniList responds with an empty list.
  for(const r of datasetMissing(x.anime,catalog,watched,titleIndex,engine.byId))put(r);
  const stack=[x.anime.id],seenIds=new Set<number>();let ancestryUnknown=false;
  while(stack.length){
   const current=stack.pop()!;if(seenIds.has(current))continue;seenIds.add(current);
   if(!verified.has(current)){ancestryUnknown=true;continue;}
   for(const r of (relations.get(current)??[]).filter(r=>isPrerequisiteRelation(r.relationType))){
    if(!r.idMal){put(r);continue;}
    if(!watched.has(r.idMal))put(r);
    if(engine.byId.has(r.idMal))stack.push(r.idMal);
   }
  }
  // If AniList is down or mapping absent, explicit sequel signals are
  // blocked rather than incorrectly assumed to be standalone anime.
  if(ancestryUnknown&&sequelHint(x.anime)&&missing.size===0){
   put({idMal:null,title:'Chưa xác minh được chuỗi PREQUEL',relationType:'UNVERIFIED_SEQUEL'});
  }
  if(missing.size){locked.push({animeId:x.anime.id,title:x.anime.title,prequels:[...missing.values()]});return false;}
  return true;
 });
 const result=eligible.slice(0,wanted);
 void db.query('INSERT INTO recommendation_events (profile_id,anime_ids) VALUES ($1,$2)',[p.id,result.map(x=>x.anime.id)]).catch(()=>{});
 return {items:result,pivot:{active:pivot,reason:pivot?'3 lần liên tiếp Pass hoặc Watched — khám phá mở rộng và Hidden Gems':null},totalHistory:h.length,franchise:{status:uncachedIds.length?'partial':'verified',warning,verified:verified.size,candidates:candidates.length,locked}};
});
// Mark a prerequisite as watched even when MAL ID does not exist in our local catalog.
app.post('/api/franchise/external-watched',async(req,reply)=>{
 const body=z.object({malId:z.number().int().positive(),title:z.string().max(250).default('')}).safeParse(req.body);
 if(!body.success)return reply.code(400).send({error:'Invalid MAL ID'});
 const p=getProfile(req);
 await db.query('INSERT INTO external_watched(profile_id,mal_id,title) VALUES ($1,$2,$3) ON CONFLICT (profile_id,mal_id) DO NOTHING',[p.id,body.data.malId,body.data.title]);
 return {ok:true};
});
// Detailed gate inspection for a specific anime, including prequels absent from local CSV.
app.get('/api/franchise/:id',async(req,reply)=>{
 const id=Number((req.params as any).id),anime=engine.byId.get(id);
 if(!anime)return reply.code(404).send({error:'Anime not found'});
 const p=getProfile(req),hist=await history(p.id);
 const watched=await getWatchedSet(p.id,hist);
 let relList=localRelations.get(id);
 let isVerified=!!relList;
 let warning:string|null=null;
 if(!relList){
  const graph=await fetchFranchiseRelations(db,[id]);
  relList=graph.relations.get(id)??[];
  isVerified=graph.verified.has(id);
  warning=graph.warning;
  if(isVerified)localRelations.set(id,relList);
 }
 const prequels=relList.filter(r=>isPrerequisiteRelation(r.relationType)).map(r=>({...r,watched:!!r.idMal&&watched.has(r.idMal)}));
 const datasetPrerequisites=datasetMissing(anime,catalog,watched,titleIndex).map(r=>({idMal:r.idMal,title:r.title,watched:false}));
 const unknown=!isVerified&&sequelHint(anime);
 return {animeId:id,title:anime.title,source:isVerified?'anilist':'dataset',warning,locked:unknown||prequels.some(x=>!x.watched)||datasetPrerequisites.length>0,prequels,datasetPrerequisites,unverified:unknown};
});
app.post('/api/feedback',async(req,reply)=>{try{const b=feedbackBody.parse(req.body);if(!engine.byId.has(b.animeId))return reply.code(404).send({error:'Anime not found'});const p=getProfile(req);await db.query('DELETE FROM reentry_queue WHERE profile_id=$1 AND anime_id=$2',[p.id,b.animeId]);const r=await db.query('INSERT INTO interactions (profile_id,anime_id,action) VALUES ($1,$2,$3) RETURNING id',[p.id,b.animeId,b.action]);let unlocked:Array<{id:number;title:string}>=[];if(b.action==='watched'){const h=await history(p.id);const watched=await getWatchedSet(p.id,h);const today=new Date().toISOString().slice(0,10);unlocked=engine.getUnlockedBy(b.animeId,watched).filter(a=>(p.nsfwEnabled||!isNsfwAnime(a))&&a.score!==null&&Number.isFinite(a.score)&&!!a.airedFrom&&a.airedFrom.slice(0,10)<=today&&!/not yet aired|not aired|upcoming/i.test(a.status??'')).map(a=>({id:a.id,title:a.title}));}return {ok:true,id:Number(r.rows[0].id),unlocked}}catch(e){if(!err(reply,e))throw e}});
app.post('/api/feedback/undo',async(req)=>{const p=getProfile(req);const deleted=await db.query('DELETE FROM interactions WHERE id=(SELECT MAX(id) FROM interactions WHERE profile_id=$1) AND profile_id=$1 RETURNING anime_id,action',[p.id]);return {undone:deleted.rows[0]??null}});
// Tonight pick: deterministic per day and reroll, among LIKED but not already watchlisted.
app.get('/api/library/pick-tonight',async(req,reply)=>{
 const query=z.object({reroll:z.coerce.number().int().min(0).max(1000).default(0)}).safeParse(req.query);
 if(!query.success)return reply.code(400).send({error:'Invalid reroll'});
 const p=getProfile(req),h=await history(p.id);const latest=new Map<number,typeof h[number]>();for(const x of h)latest.set(x.animeId,x);
 const w=await db.query('SELECT anime_id FROM watchlist WHERE profile_id=$1',[p.id]);const excluded=new Set<number>(w.rows.map(x=>Number(x.anime_id)));
 const list=[...latest.values()].filter(x=>x.action==='like'&&!excluded.has(x.animeId)).map(x=>engine.byId.get(x.animeId)).filter((a):a is Anime=>!!a&&(p.nsfwEnabled||!isNsfwAnime(a)));
 const today=new Date().toISOString().slice(0,10);
 const hashStr=(str:string)=>{let n=2166136261;for(let i=0;i<str.length;i++)n=Math.imul(n^str.charCodeAt(i),16777619);return (n>>>0)/4294967295};
 const ranked=list.map(a=>{
  // Leave-one-out history prevents an anime from inflating its own taste suitability score.
  const looHistory=list.length>1?h.filter(x=>x.animeId!==a.id):h;
  const denseSim=engine.visualSimilarity(a.id,looHistory,p.mode==='lapsed');
  const signals=computeTasteSignals(a,p,looHistory,engine.byId,denseSim);
  const quality=bayesianQuality(a);
  const suitability=Math.max(0,Math.min(1,(signals.score+1)/2));
  const discovery=hashStr(today+p.id+a.id);
  return {anime:a,signals,quality,discovery,rank:0.50*quality+0.40*suitability+0.10*discovery};
 }).sort((a,b)=>b.rank-a.rank);
 const selected=ranked.length?ranked[query.data.reroll%ranked.length]:undefined;
 if(!selected)return {anime:null,eligibleCount:0,date:today,reason:'Chưa có anime đã Like và chưa nằm trong Watchlist.',factors:null};
 const {anime,signals,quality,discovery}=selected;
 const positive=signals.channels.filter(x=>x.value!==null&&x.value>0).sort((a,b)=>b.weight*(b.value??0)-a.weight*(a.value??0));
 const label:{[key:string]:string}={genre:'Genre',theme:'Themes / mô típ',visual:'Visual style'};
 const details=positive.slice(0,2).map(x=>`${label[x.name]} phù hợp (${Math.round((x.value??0)*100)}% tín hiệu, trọng số ${Math.round(x.weight*100)}%)`);
 const reason=[`Đã Like và chưa thêm vào Watchlist`,...details,`rating ★ ${(anime.score??0).toFixed(2)}/10`, `được chọn từ ${ranked.length} ứng viên`].join(' · ');
 return {anime,eligibleCount:ranked.length,date:today,reason,factors:{mode:p.mode,weights:signals.modeWeights,channels:signals.channels,quality:Number(quality.toFixed(3)),discovery:Number(discovery.toFixed(3))}};
});
app.get('/api/library',async(req)=>{const p=getProfile(req),h=await history(p.id);const latest=new Map<number,typeof h[number]>();for(const x of h){latest.delete(x.animeId);latest.set(x.animeId,x)}const allow=(a?:Anime):a is Anime=>!!a&&(Boolean(p.nsfwEnabled)||!isNsfwAnime(a));const list=(action:Action)=>[...latest.values()].filter(x=>x.action===action).map(x=>engine.byId.get(x.animeId)).filter(allow);
 const w=await db.query('SELECT anime_id FROM watchlist WHERE profile_id=$1',[p.id]);return {history:h,liked:list('like'),passed:list('pass'),watched:list('watched'),watchlist:w.rows.map(x=>engine.byId.get(x.anime_id)).filter(allow)};
});
app.post('/api/library/:id/transition',async(req,reply)=>{
 const id=Number((req.params as any).id),p=getProfile(req);if(!engine.byId.has(id))return reply.code(404).send({error:'Anime not found'});
 const parse=z.object({to:z.enum(['requeue','like','pass','watched'])}).safeParse(req.body);if(!parse.success)return reply.code(400).send({error:'Invalid transition'});
 const client=await db.connect();try{
 await client.query('BEGIN');await client.query('DELETE FROM interactions WHERE profile_id=$1 AND anime_id=$2',[p.id,id]);
 if(parse.data.to==='requeue'){
  const count=await client.query('SELECT count(*)::int AS n FROM interactions WHERE profile_id=$1',[p.id]);
  // Re-enter only after at least 3 new swipes, not on next immediate deck.
  await client.query('INSERT INTO reentry_queue(profile_id,anime_id,eligible_after) VALUES($1,$2,$3) ON CONFLICT(profile_id,anime_id) DO UPDATE SET eligible_after=EXCLUDED.eligible_after,created_at=now()',[p.id,id,Number(count.rows[0].n)+3]);
 }else{await client.query('DELETE FROM reentry_queue WHERE profile_id=$1 AND anime_id=$2',[p.id,id]);await client.query('INSERT INTO interactions(profile_id,anime_id,action) VALUES($1,$2,$3)',[p.id,id,parse.data.to])}
 await client.query('COMMIT');return {ok:true,to:parse.data.to};
 }catch(e){await client.query('ROLLBACK');throw e}finally{client.release()}
});
app.post('/api/watchlist/:id',async(req,reply)=>{const id=Number((req.params as any).id);if(!engine.byId.has(id))return reply.code(404).send({error:'Not found'});await db.query('INSERT INTO watchlist (profile_id,anime_id) VALUES ($1,$2) ON CONFLICT DO NOTHING',[getProfile(req).id,id]);return {ok:true}});
app.delete('/api/watchlist/:id',async(req)=>{await db.query('DELETE FROM watchlist WHERE profile_id=$1 AND anime_id=$2',[getProfile(req).id,Number((req.params as any).id)]);return {ok:true}});
app.get('/api/musubi/yomi',async(req)=>{
 const p=getProfile(req),h=await history(p.id);
 const forceRefresh=String((req.query as any)?.refresh||'')==='1';
 const dna=extractAnimeTasteDna(p,h,engine.byId);
 // If the user has not swiped yet, borrow top 4 recommended anime as seed context for live demo.
 if(dna.seedAnime.length===0){
  const fallbackRecs=engine.recommend(p,h,{size:4,guard:true,nsfwEnabled:Boolean(p.nsfwEnabled),seed:p.id});
  dna.seedAnime=fallbackRecs.map(r=>r.anime);
 }
 const [userYomiRes,allYomiRes,allAnimeRes,localRevRes]=await Promise.all([
  db.query('SELECT id,profile_id,yomi_id,action,format,title,genres,themes,image_url FROM musubi_yomi_feedback WHERE profile_id=$1 ORDER BY id ASC',[p.id]),
  db.query('SELECT id,profile_id,yomi_id,action,format,title,genres,themes,image_url FROM musubi_yomi_feedback ORDER BY id ASC LIMIT 5000'),
  db.query('SELECT profile_id,anime_id,action FROM interactions ORDER BY id ASC LIMIT 20000'),
  db.query('SELECT id,yomi_id,author_name,score,summary,created_at FROM musubi_yomi_reviews ORDER BY id DESC LIMIT 1000'),
 ]);
 const mapFb=(r:any)=>({id:Number(r.id),profileId:String(r.profile_id),yomiId:Number(r.yomi_id),action:r.action as YomiAction,format:(r.format||'MANGA') as YomiFormat,title:String(r.title||''),genres:Array.isArray(r.genres)?r.genres:[],themes:Array.isArray(r.themes)?r.themes:[],imageUrl:String(r.image_url||'')});
 const localReviewsByYomi=new Map<number,YomiReview[]>();
 for(const r of localRevRes.rows){
  const yid=Number(r.yomi_id);
  const list=localReviewsByYomi.get(yid)??[];
  list.push({id:Number(r.id),author:String(r.author_name||'Reader'),score:Number(r.score),rating:1,ratingAmount:1,summary:String(r.summary||''),source:'Local',createdAt:r.created_at?new Date(r.created_at).toISOString().slice(0,10):undefined});
  localReviewsByYomi.set(yid,list);
 }
 return buildYomiBridge(db,{
  profile:p,
  ...dna,
  forceRefresh,
  userYomiFeedback:userYomiRes.rows.map(mapFb),
  allYomiFeedback:allYomiRes.rows.map(mapFb),
  allAnimeInteractions:allAnimeRes.rows.map(r=>({profileId:String(r.profile_id),animeId:Number(r.anime_id),action:r.action as Action})),
  localReviewsByYomi,
 });
});
app.post('/api/musubi/yomi/feedback',async(req,reply)=>{
 const body=z.object({
  yomiId:z.number().int().positive(),
  action:z.enum(['want','pass','read']),
  format:z.enum(['MANGA','NOVEL','ONE_SHOT','OTHER']).default('MANGA'),
  title:z.string().max(240).default(''),
  genres:z.array(z.string().max(60)).max(20).default([]),
  themes:z.array(z.string().max(60)).max(20).default([]),
  imageUrl:z.string().max(500).default(''),
 }).safeParse(req.body);
 if(!body.success)return reply.code(400).send({error:'Invalid Yomi feedback'});
 const p=getProfile(req);
 const d=body.data;
 const r=await db.query(
  'INSERT INTO musubi_yomi_feedback(profile_id,yomi_id,action,format,title,genres,themes,image_url) VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id',
  [p.id,d.yomiId,d.action,d.format,d.title,d.genres,d.themes,d.imageUrl],
 );
 return {ok:true,id:Number(r.rows[0].id)};
});
app.post('/api/musubi/yomi/undo',async(req)=>{
 const p=getProfile(req);
 const deleted=await db.query(
  'DELETE FROM musubi_yomi_feedback WHERE id=(SELECT MAX(id) FROM musubi_yomi_feedback WHERE profile_id=$1) AND profile_id=$1 RETURNING yomi_id,action',
  [p.id],
 );
 return {undone:deleted.rows[0]??null};
});
app.post('/api/musubi/yomi/reviews',async(req,reply)=>{
 const body=z.object({
  yomiId:z.number().int().positive(),
  score:z.coerce.number().int().min(1).max(100),
  summary:z.string().trim().min(6).max(1200),
 }).safeParse(req.body);
 if(!body.success)return reply.code(400).send({error:'Review cần điểm (1–100) và nội dung ít nhất 6 ký tự.'});
 const p=getProfile(req);
 const r=await db.query(
  'INSERT INTO musubi_yomi_reviews(profile_id,yomi_id,author_name,score,summary) VALUES($1,$2,$3,$4,$5) RETURNING id,created_at',
  [p.id,body.data.yomiId,p.displayName||'Reader',body.data.score,body.data.summary],
 );
 const review:YomiReview={
  id:Number(r.rows[0].id),
  author:p.displayName||'Reader',
  score:body.data.score,
  rating:1,
  ratingAmount:1,
  summary:body.data.summary,
  source:'Local',
  createdAt:new Date(r.rows[0].created_at).toISOString().slice(0,10),
 };
 return reply.code(201).send({ok:true,review});
});
const loadDomainFeedback=async(profileId:string,domain:'oto'|'play'|'tabi'):Promise<DomainFeedbackRow[]>=>{
 const r=await db.query('SELECT item_id,action,title,tags,meta FROM musubi_domain_feedback WHERE profile_id=$1 AND domain=$2 ORDER BY id ASC',[profileId,domain]);
 return r.rows.map(x=>({itemId:String(x.item_id),action:String(x.action),title:String(x.title||''),tags:Array.isArray(x.tags)?x.tags:[],meta:x.meta&&typeof x.meta==='object'?x.meta:{}}));
};
app.get('/api/musubi/oto',async(req)=>{
 const p=getProfile(req),h=await history(p.id);
 const dna=extractAnimeTasteDna(p,h,engine.byId);
 const feedback=await loadDomainFeedback(p.id,'oto');
 return buildOtoBridge({topGenres:dna.topGenres,topThemes:dna.topThemes,topVisual:dna.topVisual,feedback});
});
app.get('/api/musubi/oto/:id/lyrics',async(req,reply)=>{
 const id=String((req.params as any)?.id||'').trim();
 if(!id||id.length>120)return reply.code(400).send({error:'Invalid track id'});
 const result=await fetchOtoTrackLyrics(id);
 if(!result)return reply.code(404).send({error:'Track not found'});
 return result;
});
app.get('/api/musubi/play',async(req)=>{
 const p=getProfile(req),h=await history(p.id);
 const dna=extractAnimeTasteDna(p,h,engine.byId);
 const feedback=await loadDomainFeedback(p.id,'play');
 return buildPlayBridge({topGenres:dna.topGenres,topThemes:dna.topThemes,topVisual:dna.topVisual,nsfwEnabled:Boolean(p.nsfwEnabled),feedback});
});
app.get('/api/musubi/play/trailer',async(req,reply)=>{
 const q=z.object({
  id:z.string().trim().min(1).max(60),
  title:z.string().trim().min(1).max(200),
  year:z.coerce.number().int().min(1970).max(2035).optional(),
 }).safeParse(req.query);
 if(!q.success)return reply.code(400).send({error:'Invalid trailer query'});
 return resolvePlayTrailer(q.data.id,q.data.title,q.data.year??null);
});
app.get('/api/musubi/tabi',async(req)=>{
 const p=getProfile(req),h=await history(p.id);
 const dna=extractAnimeTasteDna(p,h,engine.byId);
 const feedback=await loadDomainFeedback(p.id,'tabi');
 return buildTabiBridge({topGenres:dna.topGenres,topThemes:dna.topThemes,topVisual:dna.topVisual,feedback});
});
app.post('/api/musubi/:domain/feedback',async(req,reply)=>{
 const domain=(req.params as any).domain;
 if(!['oto','play','tabi'].includes(domain))return reply.code(400).send({error:'Invalid domain'});
 const body=z.object({itemId:z.string().min(1).max(120),action:z.string().min(1).max(30),title:z.string().max(240).default(''),tags:z.array(z.string().max(60)).max(20).default([]),meta:z.record(z.string(),z.string()).default({})}).safeParse(req.body);
 if(!body.success)return reply.code(400).send({error:'Invalid feedback'});
 const p=getProfile(req);
 await db.query('INSERT INTO musubi_domain_feedback(profile_id,domain,item_id,action,title,tags,meta) VALUES($1,$2,$3,$4,$5,$6,$7::jsonb)',[p.id,domain,body.data.itemId,body.data.action,body.data.title,body.data.tags,JSON.stringify(body.data.meta)]);
 return {ok:true};
});
app.post('/api/musubi/:domain/undo',async(req,reply)=>{
 const domain=(req.params as any).domain;
 if(!['oto','play','tabi'].includes(domain))return reply.code(400).send({error:'Invalid domain'});
 const p=getProfile(req);
 const r=await db.query('DELETE FROM musubi_domain_feedback WHERE id=(SELECT MAX(id) FROM musubi_domain_feedback WHERE profile_id=$1 AND domain=$2) AND profile_id=$1 AND domain=$2 RETURNING item_id,action',[p.id,domain]);
 return {undone:r.rows[0]??null};
});
const port=Number(process.env.PORT||3001);
const host=process.env.API_HOST||'127.0.0.1';
try {
 await app.listen({port,host});
} catch (error:any) {
 if(error?.code==='EADDRINUSE') {
  app.log.error(`Port ${port} đã được dùng bởi một tiến trình khác. Đóng terminal AniMatch API cũ hoặc kiểm tra: Get-NetTCPConnection -LocalPort ${port} -State Listen`);
 } else {
  app.log.error(error,'AniMatch backend không thể khởi động');
 }
 await db.end();
 process.exitCode=1;
}

