import { getAnimeVisualStyles, isNsfwAnime } from '@animatch/shared';
import type { Anime, Action, Profile, Recommendation } from '@animatch/shared';
export type Sparse = Map<string, number>;
export interface Feedback { animeId:number;action:Action;createdAt?:string }
export interface RecommendOptions { size?:number; lambda?:number; visualWeight?:number; exclude?:number[]; minScore?:number; diversity?:boolean; guard?:boolean; lapsed?:boolean; pivot?:boolean; nsfwEnabled?:boolean; watchedIds?:number[]; seed?:string|number }
const token = (s:string) => (s.toLowerCase().match(/[a-z0-9]{2,}/g) ?? []);
const genreTokens = (a:Anime) => [...a.genres,...a.themes,...a.demographics].flatMap(x=>token(x).map(t=>'g:'+t));
const studioTokens = (a:Anime) => a.studios.flatMap(x=>token(x).map(t=>'v:'+t));
const STOP = new Set('the and for are with this that into from their they have has was were anime story about young who his her she him you its all but not can out one two where when them those these after before while there many more than what will each own'.split(' '));
const synTokens = (a:Anime) => {const w=token(a.synopsis).filter(x=>!STOP.has(x)).slice(0,180);return [...w.map(t=>'s:'+t),...w.slice(1).map((t,i)=>'b:'+w[i]+'_'+t)]};
const norm=(v:Sparse):Sparse=>{let n=0;for(const x of v.values())n+=x*x;n=Math.sqrt(n);if(n>0)for(const [k,x] of v)v.set(k,x/n);return v};
export const dot=(a:Sparse,b:Sparse)=>{let x=0;const [small,big]=a.size<=b.size?[a,b]:[b,a];for(const [k,v] of small)x+=v*(big.get(k)??0);return x};
const add=(to:Sparse,from:Sparse,m:number)=>{for(const [k,v] of from)to.set(k,(to.get(k)??0)+m*v)};
const root=(s:string)=>s.toLowerCase().replace(/\b(season|part|movie|ova)\s*\d+\b/g,'').replace(/\s*[:\-]\s*(ii|iii|iv|2nd|3rd|final).*$/,'').trim();
const seededJitter=(seed:string|number,id:number)=>{
 const str=`${seed}:${id}`;
 let h=2166136261;
 for(let i=0;i<str.length;i++)h=Math.imul(h^str.charCodeAt(i),16777619);
 return ((h>>>0)/2147483647.5)-1; // [-1, 1]
};

function normalizeDense(vec:ArrayLike<number>):Float32Array|null{
 if(!vec||!vec.length)return null;
 const out=new Float32Array(vec.length);
 let sq=0;
 for(let i=0;i<vec.length;i++){const v=Number(vec[i]);if(!Number.isFinite(v))return null;out[i]=v;sq+=v*v;}
 const mag=Math.sqrt(sq);
 if(mag<=0)return null;
 for(let i=0;i<out.length;i++)out[i]/=mag;
 return out;
}
function denseDot(a:Float32Array,b:Float32Array):number{
 const len=Math.min(a.length,b.length);
 let s=0;
 for(let i=0;i<len;i++)s+=a[i]*b[i];
 return Math.max(-1,Math.min(1,s));
}
/** Bayesian-smoothed quality score (0..1) so obscure titles with tiny vote counts
 * do not outrank established titles, while preserving score ordering when scoredBy is absent. */
export function bayesianQuality(a:Pick<Anime,'score'|'scoredBy'>):number{
 if(a.score===null||!Number.isFinite(a.score))return 0;
 const priorMean=7.2,priorVotes=2500;
 const smoothed=(a.scoredBy&&Number.isFinite(a.scoredBy)&&a.scoredBy>0)
  ? (a.scoredBy*a.score+priorVotes*priorMean)/(a.scoredBy+priorVotes)
  : a.score;
 return Math.max(0,Math.min(1,(smoothed-6)/3.5));
}

/** Explicit, auditable model weights. A mode changes genre / theme / visual influence,
 * while rating and hard franchise/release/length rules stay independent. */
export const MODE_WEIGHTS = {
 eyecandy: {genre:0.15, theme:0.15, visual:0.70},
 content:  {genre:0.48, theme:0.42, visual:0.10},
 lapsed:   {genre:0.38, theme:0.37, visual:0.25}
} as const;
function latestChronological(history:Feedback[]):Map<number,Feedback>{
 const latest=new Map<number,Feedback>();
 for(const f of history){latest.delete(f.animeId);latest.set(f.animeId,f);}
 return latest;
}
function buildTaste(profile:Profile, history:Feedback[], byId:Map<number,Anime>, visualCache?:Map<number,string[]>){
 const genre=new Map<string,number>(),theme=new Map<string,number>(),visual=new Map<string,number>(),demo=new Map<string,number>();
 const plus=(map:Map<string,number>,tag:string,amount:number)=>map.set(tag,(map.get(tag)??0)+amount);
 for(const g of profile.genres)plus(genre,g,1.8);
 for(const g of (profile.pastGenres??[]))plus(genre,g,profile.mode==='lapsed'?1.05:0.65);
 for(const g of (profile.exploreGenres??[]))plus(genre,g,1.4);
 for(const t of profile.themes)plus(theme,t,1.9);
 for(const d of (profile.demographics??[]))plus(demo,d,1.6);
 for(const v of profile.artstyles)plus(visual,v,1.4);
 // Only the latest decision per anime matters, ordered chronologically so recent shifts carry higher weight.
 const ordered=[...latestChronological(history).values()];
 const total=ordered.length;
 ordered.forEach((f,idx)=>{
  const anime=byId.get(f.animeId);if(!anime)return;
  const age=total-1-idx;
  const recency=Math.max(0.35,0.97**age);
  const old=profile.mode==='lapsed'&&f.createdAt&&Date.now()-new Date(f.createdAt).getTime()>14*86400000;
  const amount=(f.action==='like'?1:f.action==='pass'?-0.75:0.20)*recency*(old?0.4:1);
  for(const g of new Set(anime.genres))plus(genre,g,amount);
  for(const t of new Set(anime.themes))plus(theme,t,amount);
  for(const d of new Set(anime.demographics))plus(demo,d,amount*0.8);
  const vTags=visualCache?.get(anime.id)??getAnimeVisualStyles(anime);
  for(const v of new Set(vTags))plus(visual,v,amount);
 });
 return {genre,theme,visual,demo};
}
/** L2-normalized cosine-like affinity: prevents saturation at +/-1 after many swipes
 * and preserves relative preference magnitudes across tags. */
function axisAffinity(weights:Map<string,number>,tags:string[]):number|null{
 if(!weights.size||!tags.length)return null;
 let normSq=0;
 for(const w of weights.values())normSq+=w*w;
 const weightNorm=Math.sqrt(normSq);
 if(weightNorm<=1e-9)return 0;
 const unique=[...new Set(tags)];
 const sum=unique.reduce((acc,tag)=>acc+(weights.get(tag)??0),0);
 const denom=weightNorm*Math.sqrt(unique.length);
 return Math.max(-1,Math.min(1,sum/denom));
}
export function computeTasteSignals(a:Anime,profile:Profile,history:Feedback[],byId:Map<number,Anime>,denseVisualSim:number|null=null){
 const model=buildTaste(profile,history,byId);
 const w=MODE_WEIGHTS[profile.mode]??MODE_WEIGHTS.content;
 const tagVisual=axisAffinity(model.visual,getAnimeVisualStyles(a));
 const visualValue=denseVisualSim!==null&&tagVisual!==null
  ? 0.65*denseVisualSim+0.35*tagVisual
  : (denseVisualSim??tagVisual);
 const channels=[
  {name:'genre',weight:w.genre,value:axisAffinity(model.genre,a.genres)},
  {name:'theme',weight:w.theme,value:axisAffinity(model.theme,a.themes)},
  {name:'visual',weight:w.visual,value:visualValue}
 ];
 // Channel without usable evidence does not pretend to be a positive match.
 const effective=channels.filter(x=>x.value!==null);
 const evidenceWeight=effective.reduce((s,x)=>s+x.weight,0);
 const score=effective.reduce((s,x)=>s+x.weight*(x.value??0),0);
 const demographic=axisAffinity(model.demo,a.demographics);
 return {score,evidenceWeight,demographic,channels,modeWeights:w};
}

export class AniMatchEngine {
 readonly anime:Anime[]; readonly byId:Map<number,Anime>; private vectors=new Map<number,Sparse>(); private content=new Map<number,Sparse>(); private contentNorm=new Map<number,number>(); private visual=new Map<number,Sparse>(); private fullNorm=new Map<number,number>(); private denseVisual=new Map<number,Float32Array>(); private curatedVisual=new Map<number,string[]>(); private idfMap=new Map<string,number>(); private catalogSize=0; private franchisePrereqs=new Map<number,number[]>();
 constructor(anime:Anime[]){this.anime=anime;this.byId=new Map(anime.map(a=>[a.id,a]));this.catalogSize=anime.length;
 for(const a of anime)this.curatedVisual.set(a.id,getAnimeVisualStyles(a));
 const docs=anime.map(a=>({a,g:genreTokens(a),s:synTokens(a),v:studioTokens(a),art:(this.curatedVisual.get(a.id)??[]).flatMap(x=>token(x).map(t=>'a:'+t))}));
 const df=new Map<string,number>();for(const d of docs)for(const t of new Set([...d.g,...d.s,...d.v,...d.art]))df.set(t,(df.get(t)??0)+1);
 const N=anime.length; const idf=(t:string)=>Math.log((N+1)/((df.get(t)??0)+1))+1;
 for(const [t] of df)this.idfMap.set(t,idf(t));
 for(const d of docs){const make=(items:string[],weight:number)=>{const count=new Map<string,number>();for(const t of items)count.set(t,(count.get(t)??0)+1);const m:Sparse=new Map;for(const [t,c] of count)m.set(t,(1+Math.log(c))*idf(t));norm(m);for(const [t,v] of m)m.set(t,v*weight);return m};
 const c:Sparse=new Map; add(c,make(d.g,2.5),1);add(c,make(d.s,0.8),1);add(c,make(d.v,0.35),1);let cSq=0;for(const x of c.values())cSq+=x*x;this.contentNorm.set(d.a.id,Math.sqrt(cSq)||1);this.content.set(d.a.id,c);const art=make(d.art,1);this.visual.set(d.a.id,art);const full=new Map(c);add(full,art,0.65);let fSq=0;for(const x of full.values())fSq+=x*x;const fMag=Math.sqrt(fSq)||1;this.fullNorm.set(d.a.id,fMag);norm(full);this.vectors.set(d.a.id,full);
 if(d.a.visualEmbedding?.length){const normEmb=normalizeDense(d.a.visualEmbedding);if(normEmb)this.denseVisual.set(d.a.id,normEmb);}
 }
 this.centerDenseEmbeddings();
 }
 /** Remove global cone anisotropy from large embedding catalogs (e.g., SigLIP mean cos ~0.71 -> ~0.0). */
 private centerDenseEmbeddings():void{
  if(this.denseVisual.size<20)return;
  const first=this.denseVisual.values().next().value as Float32Array|undefined;
  if(!first||!first.length)return;
  const dim=first.length;
  const mean=new Float64Array(dim);
  let count=0;
  for(const vec of this.denseVisual.values()){
   if(vec.length!==dim)continue;
   for(let i=0;i<dim;i++)mean[i]+=vec[i];
   count++;
  }
  if(count<20)return;
  for(let i=0;i<dim;i++)mean[i]/=count;
  for(const [id,vec] of this.denseVisual){
   if(vec.length!==dim)continue;
   const centered=new Float32Array(dim);
   for(let i=0;i<dim;i++)centered[i]=vec[i]-mean[i];
   const normed=normalizeDense(centered);
   if(normed)this.denseVisual.set(id,normed);
  }
 }
 /** Attach precomputed dense visual embeddings (e.g., SigLIP / DINOv2) at startup. */
 loadVisualEmbeddings(embeddings:Map<number,Float32Array|number[]>):number{
  let loaded=0;
  for(const [id,vec] of embeddings){
   if(!this.byId.has(id))continue;
   const normalized=normalizeDense(vec);
   if(normalized){this.denseVisual.set(id,normalized);loaded++;}
  }
  this.centerDenseEmbeddings();
  return loaded;
 }
 /** Attach franchise prerequisite edges (animeId -> direct prequel/parent MAL IDs). */
 loadFranchisePrequels(prereqs:Map<number,number[]>):number{
  this.franchisePrereqs=new Map();
  let count=0;
  for(const [id,list] of prereqs){
   const clean=[...new Set(list.filter(pid=>Number.isInteger(pid)&&pid>0&&pid!==id))];
   if(clean.length){this.franchisePrereqs.set(id,clean);count++;}
  }
  return count;
 }
 private directPrerequisites(a:Anime):number[]{
  const ids=new Set<number>();
  if(a.prereqId&&a.prereqId!==a.id)ids.add(a.prereqId);
  if(a.entryId&&a.entryId!==a.id)ids.add(a.entryId);
  if(Array.isArray(a.franchiseIds)){
   const idx=a.franchiseIds.indexOf(a.id);
   if(idx>0){
    const prev=a.franchiseIds[idx-1];
    const first=a.franchiseIds[0];
    if(prev&&prev!==a.id)ids.add(prev);
    if(first&&first!==a.id)ids.add(first);
   }
  }
  for(const pid of this.franchisePrereqs.get(a.id)??[])if(pid!==a.id)ids.add(pid);
  return [...ids];
 }
 /** Collect all transitive prerequisite MAL IDs for an anime. */
 allPrerequisites(a:Anime):number[]{
  const result=new Set<number>();
  const queue:number[]=this.directPrerequisites(a);
  const visited=new Set<number>([a.id]);
  let depth=0;
  while(queue.length&&depth<64){
   const pid=queue.shift()!;
   if(visited.has(pid))continue;
   visited.add(pid);
   result.add(pid);
   const parent=this.byId.get(pid);
   if(parent){
    for(const next of this.directPrerequisites(parent))if(!visited.has(next))queue.push(next);
   }else{
    for(const next of this.franchisePrereqs.get(pid)??[])if(!visited.has(next))queue.push(next);
   }
   depth++;
  }
  return [...result];
 }
 hasMissingPrerequisite(a:Anime,watched:Set<number>):boolean{
  const reqs=this.allPrerequisites(a);
  return reqs.some(id=>!watched.has(id));
 }
 /** Return sequels that become newly unlocked once `watchedId` is marked watched. */
 getUnlockedBy(watchedId:number,watchedAfter:Set<number>):Anime[]{
  const watchedBefore=new Set(watchedAfter);
  watchedBefore.delete(watchedId);
  const unlocked:Anime[]=[];
  for(const a of this.anime){
   if(a.id===watchedId||watchedAfter.has(a.id))continue;
   const reqs=this.allPrerequisites(a);
   if(!reqs.length||!reqs.includes(watchedId))continue;
   if(reqs.every(id=>watchedAfter.has(id))&&!reqs.every(id=>watchedBefore.has(id))){
    unlocked.push(a);
   }
  }
  return unlocked;
 }
 get visualEmbeddingCoverage():number{return this.denseVisual.size;}
 vector(id:number){return this.vectors.get(id)??new Map<string,number>()}
 visualSimilarity(animeId:number,history:Feedback[],lapsed=false):number|null{
  const itemEmb=this.denseVisual.get(animeId);
  if(!itemEmb)return null;
  const userEmb=this.userVisualEmbedding(history,lapsed);
  return userEmb?denseDot(userEmb,itemEmb):null;
 }
 userVisualEmbedding(history:Feedback[],lapsed=false):Float32Array|null{
  if(!this.denseVisual.size||!history.length)return null;
  const latest=latestChronological(history);
  let acc:Float32Array|null=null;
  let updates=0;
  for(const h of latest.values()){
   const emb=this.denseVisual.get(h.animeId);if(!emb)continue;
   if(!acc)acc=new Float32Array(emb.length);
   if(acc.length!==emb.length)continue;
   const stale=lapsed&&h.createdAt&&Date.now()-new Date(h.createdAt).getTime()>14*86400000;
   const w=(h.action==='like'?1.0:h.action==='watched'?0.35:-0.65)*(stale?0.4:1);
   for(let i=0;i<acc.length;i++)acc[i]=acc[i]*0.94+w*emb[i];
   updates++;
  }
  return updates>0&&acc?normalizeDense(acc):null;
 }
 userVector(profile:Pick<Profile,'genres'|'themes'|'demographics'|'artstyles'|'pastGenres'|'exploreGenres'|'lengthPreference'|'nsfwEnabled'>,history:Feedback[], visualWeight=0.3,lapsed=false):Sparse{
  const v:Sparse=new Map;
  const allowNsfw=!!profile.nsfwEnabled;
  const matching=this.anime.filter(a=>(allowNsfw||!isNsfwAnime(a))&&(a.genres.some(g=>profile.genres.includes(g)||(profile.pastGenres??[]).includes(g)||(profile.exploreGenres??[]).includes(g))||a.themes.some(t=>profile.themes.includes(t))||a.demographics.some(t=>profile.demographics.includes(t))||(this.curatedVisual.get(a.id)??[]).some(t=>profile.artstyles.includes(t))));
  const choices=matching.length>160?[...matching].sort((a,b)=>bayesianQuality(b)-bayesianQuality(a)||a.id-b.id).slice(0,160):matching;
  if(choices.length)for(const a of choices)add(v,this.vector(a.id),1/choices.length);
  // Onboarding terms are weighted by catalog IDF so rare preferences remain represented.
  const defaultIdf=Math.log(this.catalogSize+1)+1;
  const terms=[...profile.genres,...profile.themes,...(profile.pastGenres??[]),...(profile.exploreGenres??[]),...profile.demographics].flatMap(s=>token(s).map(t=>'g:'+t));
  for(const t of terms)v.set(t,(v.get(t)??0)+0.4*(this.idfMap.get(t)??defaultIdf)/defaultIdf);
  for(const x of profile.artstyles)for(const t of token(x)){const key='a:'+t;v.set(key,(v.get(key)??0)+0.4*visualWeight*(this.idfMap.get(key)??defaultIdf)/defaultIdf)}
  norm(v);
  // Genuine exponential decay over deduplicated chronological feedback; normalize once at the end
  // so a single early Pass never inflates to unit norm and outweighs subsequent Likes.
  const latest=latestChronological(history);
  for(const h of latest.values()){
   const a=this.byId.get(h.animeId);if(!a||(!allowNsfw&&isNsfwAnime(a)))continue;
   const stale=lapsed&&h.createdAt&&Date.now()-new Date(h.createdAt).getTime()>14*86400000;
   const weight=(h.action==='like'?0.65:h.action==='watched'?0.25:-0.45)*(stale?0.4:1);
   for(const [t,x] of v)v.set(t,x*0.95);
   add(v,this.vector(a.id),weight);
  }
  return norm(v);
 }
 recommend(profile:Pick<Profile,'genres'|'themes'|'demographics'|'artstyles'|'pastGenres'|'exploreGenres'|'lengthPreference'|'nsfwEnabled'>,history:Feedback[],opt:RecommendOptions={}):Recommendation[]{
 const {size=8,lambda=0.75,visualWeight=0.3,exclude=[],minScore=7,diversity=true,guard=true,lapsed=false,pivot=false}=opt;
 const allowNsfw=Boolean(opt.nsfwEnabled??profile.nsfwEnabled);
 const effectiveHistory=allowNsfw?history:history.filter(h=>{const a=this.byId.get(h.animeId);return !a||!isNsfwAnime(a)});
 const latest=latestChronological(effectiveHistory);
 const seen=new Set([...latest.keys(),...exclude]);
 const watched=new Set<number>([...latest.values()].filter(x=>x.action==='watched').map(x=>x.animeId));
 for(const id of opt.watchedIds??[])if(Number.isInteger(id)&&id>0)watched.add(id);
 const recentlyWatched=new Set<number>([...latest.values()].filter(x=>x.action==='watched').slice(-5).map(x=>x.animeId));
 const v=this.userVector({...profile,nsfwEnabled:allowNsfw},effectiveHistory,visualWeight,lapsed);
 const userDenseVis=this.userVisualEmbedding(effectiveHistory,lapsed);
 const today=new Date().toISOString().slice(0,10);
 const available=(a:Anime)=>!seen.has(a.id)&&(allowNsfw||!isNsfwAnime(a))&&(!guard||!this.hasMissingPrerequisite(a,watched)) && !/not yet aired|not aired|upcoming/i.test(a.status??'') && !!a.airedFrom && a.airedFrom.slice(0,10)<=today && !/unknown/i.test(a.type??'') && (
  (profile.lengthPreference??'all')==='all' ||
  ((profile.lengthPreference??'all')==='one' && a.episodes===1 && /movie/i.test(a.type)) ||
  ((profile.lengthPreference??'all')==='short' && a.episodes!==null && a.episodes>=2 && a.episodes<=12) ||
  ((profile.lengthPreference??'all')==='medium' && a.episodes!==null && a.episodes>=13 && a.episodes<=26) ||
  ((profile.lengthPreference??'all')==='long' && a.episodes!==null && a.episodes>=27 && a.episodes<=52) ||
  ((profile.lengthPreference??'all')==='epic' && a.episodes!==null && a.episodes>=53));
 // Reject N/A ratings under every mode. Include 7.0+ SFW titles (and 5.5+ NSFW titles when
 // NSFW Mode is enabled, since MAL Hentai/Erotica averages sit lower than mainstream TV anime).
 const floor=Math.min(7,minScore);
 const nsfwFloor=Math.min(5.5,minScore);
 const meetsFloor=(a:Anime)=>a.score!==null&&Number.isFinite(a.score)&&a.score>=(allowNsfw&&isNsfwAnime(a)?nsfwFloor:floor);
 const base=this.anime.filter(a=>available(a)&&meetsFloor(a));
 const preferred=minScore>floor?base.filter(a=>a.score!==null&&a.score>=(allowNsfw&&isNsfwAnime(a)?nsfwFloor:minScore)):base;
 const candidates=preferred.length>=Math.max(size*3,18)?preferred:base;
 // Only penalize repeating a franchise root after recent like/pass, NOT after watched (which unlocks the next part).
 const recent=new Set([...latest.values()].slice(-4).filter(h=>h.action!=='watched').map(h=>root(this.byId.get(h.animeId)?.title??'')));
 const taste=buildTaste(profile as Profile,effectiveHistory,this.byId,this.curatedVisual);const modeWeights=MODE_WEIGHTS[(profile as Profile).mode]??MODE_WEIGHTS.content;
 const hasAnyVisualTaste=taste.visual.size>0||userDenseVis!==null;
 const scored=candidates.map(a=>{
  const rawContentDot=dot(v,this.content.get(a.id)!);
  const contentScore=Math.max(-1,Math.min(1,rawContentDot/(this.contentNorm.get(a.id)??1)));
  const tagVisualDot=Math.max(-1,Math.min(1,dot(v,this.visual.get(a.id)!)));
  const itemDenseVis=this.denseVisual.get(a.id);
  const denseVisualSim=userDenseVis&&itemDenseVis?denseDot(userDenseVis,itemDenseVis):null;
  const similarity=Math.max(-1,Math.min(1,(rawContentDot+0.65*tagVisualDot)/(this.fullNorm.get(a.id)??1)));
  const quality=bayesianQuality(a);
  const genreMatch=axisAffinity(taste.genre,a.genres);
  const themeMatch=axisAffinity(taste.theme,a.themes);
  const tagVisualMatch=axisAffinity(taste.visual,this.curatedVisual.get(a.id)??[]);
  const demoMatch=axisAffinity(taste.demo,a.demographics)??0;
  const visualMatch=denseVisualSim!==null&&tagVisualMatch!==null
   ? 0.65*denseVisualSim+0.35*tagVisualMatch
   : (denseVisualSim??tagVisualMatch);
  const visualScore=visualMatch!==null?visualMatch:tagVisualDot;
  const channels=[{weight:modeWeights.genre,value:genreMatch},{weight:modeWeights.theme,value:themeMatch},{weight:modeWeights.visual,value:visualMatch}].filter(x=>x.value!==null);
  const weightTotal=channels.reduce((sum,x)=>sum+x.weight,0);
  const rawBlend=channels.reduce((sum,x)=>sum+x.weight*(x.value??0),0);
  // If the user has not built any visual preference yet, gently renormalize active channels
  // so genre/theme signals are not overpowered by raw MAL rating.
  const blend=(!hasAnyVisualTaste&&weightTotal>0&&weightTotal<1)?rawBlend/Math.max(0.45,weightTotal):rawBlend;
  const hiddenGem=pivot&&a.score!==null&&a.score>=7.6&&a.popularity!==null&&a.popularity>=2000 ? 1 : 0;
  const exploration=pivot ? 1-Math.max(0,Math.min(1,similarity)) : 0;
  const rawRelevance=pivot
   ? 0.42*blend+0.12*similarity+0.18*quality+0.04*demoMatch+0.12*hiddenGem+0.12*exploration
   : 0.60*blend+0.14*similarity+0.22*quality+0.04*demoMatch;
  // Boost newly unlocked sequels whose prerequisite was marked Watched so they smoothly enter the deck.
  const directReqs=this.directPrerequisites(a);
  const unlockedBoost=directReqs.length>0&&!this.hasMissingPrerequisite(a,watched)
   ? (directReqs.some(id=>recentlyWatched.has(id))?0.16:0.08)
   : 0;
  const relevance=Math.max(-1,Math.min(1,rawRelevance+unlockedBoost-(recent.has(root(a.title))?0.13:0)));
  // When NSFW Mode is ON, tier Hentai/Erotica (+2.20) > Ecchi (+1.15) > SFW (max 1.0).
  const nsfwBoost=allowNsfw&&isNsfwAnime(a)
   ? (a.genres.some(g=>g==='Hentai'||g==='Erotica')?2.20:1.15)
   : 0;
  const jitterAmp=opt.seed!==undefined?(effectiveHistory.length<3?0.14:effectiveHistory.length<8?0.07:0.03):0;
  const jitter=jitterAmp>0?jitterAmp*seededJitter(opt.seed!,a.id):0;
  const rankScore=relevance+nsfwBoost+jitter;
  return {a,relevance,rankScore,contentScore,visualScore,denseVisualSim};
 }).sort((x,y)=>y.rankScore-x.rankScore||x.a.id-y.a.id);
 const pool:typeof scored=[];const visited=new Set<number>();for(const s of scored){const a=s.a;if(!visited.has(a.id)){pool.push(s);visited.add(a.id)}if(pool.length>=Math.max(75,size*12))break}
 const selected:typeof scored=[];const selectedRoots=new Set<string>();const studios=new Map<string,number>();while(selected.length<size&&pool.length){let best=-1,bestM=-Infinity;for(let i=0;i<pool.length;i++){const x=pool[i];const franchise=root(x.a.title);if(selectedRoots.has(franchise))continue;const studio=x.a.studios[0]||'unknown';if((studios.get(studio)||0)>=2)continue;const penalty=diversity?Math.max(0,...selected.map(y=>{const sSim=dot(this.vector(x.a.id),this.vector(y.a.id));const ex=this.denseVisual.get(x.a.id),ey=this.denseVisual.get(y.a.id);return ex&&ey?0.65*sSim+0.35*Math.max(0,denseDot(ex,ey)):sSim})):0;const mmr=lambda*x.rankScore-(1-lambda)*penalty;if(mmr>bestM){best=i;bestM=mmr}}
 if(best<0)break;const [picked]=pool.splice(best,1);selected.push(picked);selectedRoots.add(root(picked.a.title));const studio=picked.a.studios[0]||'unknown';studios.set(studio,(studios.get(studio)||0)+1)}
 return selected.map(x=>({anime:x.a,relevance:Number(x.relevance.toFixed(4)),contentScore:Number(x.contentScore.toFixed(4)),visualScore:Number(x.visualScore.toFixed(4)),explanation:this.explain(x.a,profile as Profile,effectiveHistory,x.denseVisualSim,taste)}));}
 explain(a:Anime,p:Profile,history:Feedback[]=[],denseVisualSim:number|null=null,precomputedTaste?:ReturnType<typeof buildTaste>):string{
 const t=precomputedTaste??buildTaste(p,history,this.byId,this.curatedVisual);
 const ranked=[
  ...a.genres.filter(x=>(t.genre.get(x)??0)>0).map(x=>({name:x,kind:'Genre',v:t.genre.get(x)??0})),
  ...a.themes.filter(x=>(t.theme.get(x)??0)>0).map(x=>({name:x,kind:'Theme',v:t.theme.get(x)??0})),
  ...a.demographics.filter(x=>(t.demo.get(x)??0)>0).map(x=>({name:x,kind:'Demographic',v:t.demo.get(x)??0})),
  ...(this.curatedVisual.get(a.id)??getAnimeVisualStyles(a)).filter(x=>(t.visual.get(x)??0)>0).map(x=>({name:x.replace(/_/g,' '),kind:'Visual',v:t.visual.get(x)??0}))
 ].sort((x,y)=>y.v-x.v).slice(0,3);
 const parts=ranked.map(x=>`${x.kind} ${x.name}`);
 if(denseVisualSim!==null&&denseVisualSim>=0.25)parts.push(`Visual DNA ${Math.round(denseVisualSim*100)}%`);
 const match=parts.join(' · ');
 return match?`Phù hợp với gu ${p.mode}: ${match}. Rating ${a.score?.toFixed(2)??'N/A'}/10.`:`Chưa có đủ tín hiệu tag phù hợp; lựa chọn dựa nhiều hơn vào chất lượng (★ ${a.score?.toFixed(2)??'N/A'}) và khám phá.`;
 }
}
