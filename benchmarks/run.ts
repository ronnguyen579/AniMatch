import 'dotenv/config';
import pg from 'pg';
import {existsSync, writeFileSync, readFileSync, mkdirSync} from 'node:fs';
import {AniMatchEngine, dot} from '../packages/engine/src/index.js';
import {getAnimeVisualStyles} from '../packages/shared/src/index.js';
import type {Anime, Profile} from '../packages/shared/src/index.js';
import {loadVisualEmbeddingsFromDisk} from '../apps/api/src/visualEmbeddings.js';

function parseCsv(input:string):Record<string,string>[]{
 if(input.charCodeAt(0)===0xfeff)input=input.slice(1);
 const rows:string[][]=[];let row:string[]=[],s='',quoted=false;
 for(let i=0;i<input.length;i++){const c=input[i];if(c==='"'){if(quoted&&input[i+1]==='"'){s+='"';i++}else quoted=!quoted}else if(c===','&&!quoted){row.push(s);s=''}else if((c==='\n'||c==='\r')&&!quoted){if(c==='\r'&&input[i+1]==='\n')i++;row.push(s);s='';if(row.some(v=>v))rows.push(row);row=[]}else s+=c}
 if(s||row.length){row.push(s);rows.push(row)}
 const cols=rows.shift()??[];return rows.map(r=>Object.fromEntries(cols.map((k,i)=>[k,r[i]??''])));
}
const labels=(v?:string)=>v?v.split('|').map(x=>x.trim()).filter(Boolean):[];
const num=(v?:string)=>v&&v.trim()&&Number.isFinite(Number(v))?Number(v):null;
const parseIds=(v?:string)=>{try{const a=JSON.parse(v||'[]');return Array.isArray(a)?a.map(Number).filter(x=>Number.isInteger(x)&&x>0):[]}catch{return []}};

async function loadCatalog():Promise<{anime:Anime[];source:string}>{
 const forceCsv=process.argv.includes('--csv');
 const csvArg=process.argv.find(a=>a.startsWith('--file='))?.slice(7);
 const csvPath=csvArg||(existsSync('data/anime_visual_enriched.csv')?'data/anime_visual_enriched.csv':existsSync('data/anime_enriched.csv')?'data/anime_enriched.csv':'data/anime.csv');
 if(!forceCsv&&process.env.DATABASE_URL){
  try{
   const db=new pg.Pool({connectionString:process.env.DATABASE_URL,connectionTimeoutMillis:2500});
   const raw=await db.query('SELECT * FROM anime ORDER BY id');
   await db.end();
   return {
    source:'PostgreSQL',
    anime:raw.rows.map(r=>({id:r.id,title:r.title,titleEnglish:r.title_english,type:r.type,year:r.year,score:r.score,scoredBy:r.scored_by??null,popularity:r.popularity,episodes:r.episodes,status:r.status||'',airedFrom:r.aired_from?String(r.aired_from instanceof Date?r.aired_from.toISOString().slice(0,10):r.aired_from).slice(0,10):null,genres:r.genres,themes:r.themes,demographics:r.demographics??[],studios:r.studios,synopsis:r.synopsis,imageUrl:r.image_url,bannerUrl:r.banner_url||'',artstyles:r.artstyle_tags,visualTags:r.visual_tags,visualPalette:r.visual_palette??[],entryId:r.entry_id,prereqId:r.prereq_id}))
   };
  }catch{
   console.log('PostgreSQL unavailable; falling back to offline CSV:',csvPath);
  }
 }
 const records=parseCsv(readFileSync(csvPath,'utf8'));
 const anime:Anime[]=records.map(r=>{
  const id=num(r.mal_id)??0;
  const chain=parseIds(r.franchise_sorted_mal_ids);
  const idx=chain.indexOf(id);
  const airedFrom=/^\d{4}-\d{2}-\d{2}$/.test((r.aired_from||'').slice(0,10))?r.aired_from.slice(0,10):null;
  const year=num(r.year)??(airedFrom?Number(airedFrom.slice(0,4)):null);
  return {
   id,title:r.title||'Untitled',titleEnglish:r.title_english||'',type:r.type||'TV',year,
   score:num(r.score),scoredBy:num(r.scored_by),popularity:num(r.popularity),episodes:num(r.episodes),
   status:r.status||'',airedFrom,genres:labels(r.genres),themes:labels(r.themes),demographics:labels(r.demographics),
   studios:labels(r.studios),synopsis:r.synopsis||'',imageUrl:r.image_url||'',bannerUrl:r.banner_url||r.anilist_banner_url||'',
   artstyles:[...new Set([...labels(r.artstyle_tags),...labels(r.visual_style_tags),...labels(r.anilist_visual_tags),...(r.visual_era?[r.visual_era]:[])])],
   visualTags:labels(r.visual_tags_full),visualPalette:labels(r.visual_palette_tags),
   entryId:chain.length?chain[0]:id,prereqId:idx>0?chain[idx-1]:null
  };
 }).filter(a=>a.id>0);
 return {anime,source:csvPath};
}

const {anime,source}=await loadCatalog();
const engine=new AniMatchEngine(anime);
const loadedEmb=loadVisualEmbeddingsFromDisk('data/visual_embeddings.f16.bin','data/visual_embeddings_ids.json');
const embCount=engine.loadVisualEmbeddings(loadedEmb.embeddings);
console.log(`Benchmark catalog: ${anime.length} anime (${source}) | visual embeddings: ${embCount}`);

const profiles=[
 {key:'eye_stable',label:'Eye-candy ổn định',genres:['Action'],artstyles:['retro_artstyle'],change:null},
 {key:'eye_shift',label:'Eye-candy đổi thẩm mỹ',genres:['Action'],artstyles:['retro_artstyle'],change:{artstyles:['monochrome']}},
 {key:'content_stable',label:'Content ổn định',genres:['Action','Adventure'],artstyles:[],change:null},
 {key:'content_shift',label:'Content đổi gu',genres:['Action','Adventure'],artstyles:[],change:{genres:['Romance','Slice of Life']}},
 {key:'lapsed_stable',label:'Lapsed giữ gu',genres:['Fantasy','Adventure'],artstyles:[],change:null},
 {key:'lapsed_shift',label:'Lapsed đổi gu',genres:['Fantasy','Adventure'],artstyles:[],change:{genres:['Drama','Romance']}}
] as const;

const seedCount=Math.max(1,Math.min(100,Number(process.env.SEEDS??5)));
const steps=Math.max(2,Math.min(100,Number(process.env.STEPS??20)));
const csv=(v:unknown)=>'"'+String(v??'').replaceAll('"','""').replaceAll('\n',' ')+'"';
const lines=['scenario,seed,turn,phase,anime_id,title,genres,artstyles,feedback,relevance,content_score,visual_score,target_genres,target_artstyles'];
const summary:Record<string,{turns:number;likes:number;preLikes:number;preTurns:number;postLikes:number;postTurns:number;ildSum:number;ildTurns:number;visualCovered:number;scoreSum:number;franchiseViolations:number}>={};

for(const scenario of profiles){
 summary[scenario.key]={turns:0,likes:0,preLikes:0,preTurns:0,postLikes:0,postTurns:0,ildSum:0,ildTurns:0,visualCovered:0,scoreSum:0,franchiseViolations:0};
 const m=summary[scenario.key];
 for(let seed=1;seed<=seedCount;seed++){
  let state=seed>>>0;const random=()=>{state=(Math.imul(1664525,state)+1013904223)>>>0;return state/4294967296};
  const history:{animeId:number;action:'like'|'pass'|'watched'}[]=[];
  const watched=new Set<number>();
  const p:Profile={id:'synthetic',displayName:'Synthetic',mode:scenario.key.startsWith('eye')?'eyecandy':scenario.key.startsWith('lapsed')?'lapsed':'content',genres:[...scenario.genres],themes:[],demographics:[],artstyles:[...scenario.artstyles]};
  for(let t=1;t<=steps;t++){
   const switchTurn=Math.floor(steps/2)+1;const after=t>=switchTurn;const change=scenario.change;
   if(after&&change){if('genres' in change&&change.genres)p.genres=[...change.genres];if('artstyles' in change&&change.artstyles)p.artstyles=[...change.artstyles]}
   const lapse=scenario.key.startsWith('lapsed')&&t===switchTurn;
   const out=engine.recommend(p,history,{size:6,visualWeight:scenario.key.startsWith('eye')?0.7:0.2,lapsed:p.mode==='lapsed'});
   const first=out[0];if(!first)break;
   const a=first.anime;
   // Compute Intra-List Diversity (1 - avg pairwise cosine in deck)
   if(out.length>=2){
    let pairSim=0,pairs=0;
    for(let i=0;i<out.length;i++)for(let j=i+1;j<out.length;j++){pairSim+=dot(engine.vector(out[i].anime.id),engine.vector(out[j].anime.id));pairs++}
    m.ildSum+=1-(pairSim/pairs);
    m.ildTurns++;
   }
   const styles=getAnimeVisualStyles(a);
   if(styles.length>0||loadedEmb.embeddings.has(a.id))m.visualCovered++;
   if(a.score!==null)m.scoreSum+=a.score;
   if((a.prereqId&&a.prereqId!==a.id&&!watched.has(a.prereqId))||(a.entryId&&a.entryId!==a.id&&!watched.has(a.entryId)))m.franchiseViolations++;
   const targetGenre=a.genres.some(g=>p.genres.includes(g));
   const targetArt=styles.some(s=>p.artstyles.includes(s));
   const pref=scenario.key.startsWith('eye')?(.75*Number(targetArt)+.25*Number(targetGenre)):(.8*Number(targetGenre)+.2*Number(targetArt));
   const reply=random()<(.12+.80*pref)?'like':'pass';
   m.turns++;
   if(reply==='like')m.likes++;
   if(after){m.postTurns++;if(reply==='like')m.postLikes++;}else{m.preTurns++;if(reply==='like')m.preLikes++;}
   lines.push([scenario.label,seed,t,lapse?'QUAY LAI':after&&change?'SAU DOI GU':'TRUOC DOI GU',a.id,a.title,a.genres.join(' | '),styles.join(' | '),reply,first.relevance,first.contentScore,first.visualScore,p.genres.join(' | '),p.artstyles.join(' | ')].map(csv).join(','));
   history.push({animeId:a.id,action:reply});
  }
 }
}

const report=Object.fromEntries(Object.entries(summary).map(([k,m])=>[k,{
 turns:m.turns,
 likeRate:Number((m.likes/Math.max(1,m.turns)).toFixed(3)),
 preShiftLikeRate:Number((m.preLikes/Math.max(1,m.preTurns)).toFixed(3)),
 postShiftLikeRate:Number((m.postLikes/Math.max(1,m.postTurns)).toFixed(3)),
 meanILD:Number((m.ildSum/Math.max(1,m.ildTurns)).toFixed(3)),
 visualCoverage:Number((m.visualCovered/Math.max(1,m.turns)).toFixed(3)),
 meanScore:Number((m.scoreSum/Math.max(1,m.turns)).toFixed(2)),
 franchiseViolations:m.franchiseViolations
}]));

mkdirSync('benchmarks/results',{recursive:true});
writeFileSync('benchmarks/results/sequential.csv',lines.join('\n'),'utf8');
writeFileSync('benchmarks/results/summary.json',JSON.stringify({source,animeCount:anime.length,visualEmbeddings:embCount,seeds:seedCount,steps,scenarios:report},null,2),'utf8');
console.log('\nScenario Summary:');
console.table(report);
console.log('Saved benchmarks/results/sequential.csv and benchmarks/results/summary.json');
