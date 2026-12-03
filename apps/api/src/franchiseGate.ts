import type {Anime} from '@animatch/shared';
import type {Relation} from './anilist.js';

const key=(s:string)=>s.toLowerCase().replace(/\s+/g,' ').trim();

const SEQUEL_SUFFIX_RE=/\s+(?:(?:\d+(?:st|nd|rd|th)|second|third|fourth|fifth|sixth|final|the\s+final)\s+season|season\s*[2-9]\d*|part\s*[2-9]\d*|cour\s*[2-9]|s[2-9]|r2|ii|iii|iv|v|after\s+story|kanketsu-hen|zoku(?:-hen)?|ova|specials?|movie(?:\s+\d+)?|[2-9])$/i;
const TRAILING_MARK_RE=/[°'’\.!\?]+$/;

/** Dataset may isolate every season into [its own MAL ID]. Detect exact
 * title prefixes (colon/dash/sequel-suffix/punctuation variants) that match
 * an earlier catalog entry; never use loose substring matching. */
export function titlePrerequisites(a:Anime,catalog:Anime[],titleIndex?:Map<string,Anime[]>):number[]{
 let titles=titleIndex;
 if(!titles){
  titles=new Map<string,Anime[]>();
  for(const x of catalog){
   for(const raw of [x.title,x.titleEnglish]){
    if(!raw)continue;
    const k=key(raw);if(!k)continue;
    const arr=titles.get(k)??[];arr.push(x);titles.set(k,arr);
   }
  }
 }
 const roots=new Set<number>();
 const addIfEarlier=(prefix:string)=>{
  if(!prefix||prefix.length<2)return;
  for(const candidate of titles!.get(prefix)??[]){
   if(candidate.id!==a.id && (candidate.year===null||a.year===null||candidate.year<=a.year))roots.add(candidate.id);
  }
 };
 for(const rawTitle of [a.title,a.titleEnglish]){
  if(!rawTitle)continue;
  const k=key(rawTitle);
  for(const sep of [': ',' - ']){
   let index=k.indexOf(sep);
   while(index>0){
    addIfEarlier(k.slice(0,index));
    index=k.indexOf(sep,index+sep.length);
   }
  }
  const strippedSuffix=k.replace(SEQUEL_SUFFIX_RE,'').trim();
  if(strippedSuffix&&strippedSuffix!==k)addIfEarlier(strippedSuffix);
  const strippedMark=k.replace(TRAILING_MARK_RE,'').trim();
  if(strippedMark&&strippedMark!==k)addIfEarlier(strippedMark);
 }
 return [...roots];
}

export function buildTitleIndex(catalog:Anime[]):Map<string,Anime[]>{
 const titles=new Map<string,Anime[]>();
 for(const x of catalog){
  for(const raw of [x.title,x.titleEnglish]){
   if(!raw)continue;
   const k=key(raw);if(!k)continue;
   const arr=titles.get(k)??[];arr.push(x);titles.set(k,arr);
  }
 }
 return titles;
}

export function sequelHint(a:Anime):boolean{
 const combined=`${a.title} ${a.titleEnglish||''}`;
 const hasPattern=/(?:\b(?:2nd|3rd|4th|5th|6th|7th|second|third|fourth|fifth|final)\s+season\b|\bthe\s+final\b|\bseason\s*[2-9]\d*\b|\bpart\s*[2-9]\d*\b|\bcour\s*[2-9]\b|\b(?:s2|s3|s4|s5|r2)\b|\bafter\s+story\b|\bkanketsu-hen\b|\bzoku-hen\b|\s(?:ii|iii|iv)(?:\s*:|\s*$))/i.test(combined);
 const hasChainPos=Array.isArray(a.franchiseIds)&&a.franchiseIds.indexOf(a.id)>0;
 return hasPattern || hasChainPos || (!!a.prereqId&&a.prereqId!==a.id) || (!!a.entryId&&a.entryId!==a.id);
}

/** Collect all dataset-level prerequisites (transitively walking prereqId/entryId chains + title roots). */
export function datasetMissing(a:Anime,catalog:Anime[],watched:Set<number>,titleIndex?:Map<string,Anime[]>,byIdMap?:Map<number,Anime>):Relation[]{
 const byId=byIdMap??new Map<number,Anime>(catalog.map(x=>[x.id,x]));
 const prereqIds=new Set<number>();
 const queue:Anime[]=[a];
 const seen=new Set<number>([a.id]);
 while(queue.length){
  const cur=queue.shift()!;
  const direct=new Set<number>([cur.entryId,cur.prereqId,...titlePrerequisites(cur,catalog,titleIndex)].filter((x):x is number=>!!x&&x!==cur.id&&x!==a.id));
  if(Array.isArray(cur.franchiseIds)){
   const idx=cur.franchiseIds.indexOf(cur.id);
   if(idx>0){
    const prev=cur.franchiseIds[idx-1];
    const first=cur.franchiseIds[0];
    if(prev&&prev!==a.id)direct.add(prev);
    if(first&&first!==a.id)direct.add(first);
   }
  }
  for(const pid of direct){
   prereqIds.add(pid);
   if(!seen.has(pid)){
    seen.add(pid);
    const parent=byId.get(pid);
    if(parent)queue.push(parent);
   }
  }
 }
 return [...prereqIds]
  .filter(id=>!watched.has(id))
  .map(id=>({idMal:id,title:byId.get(id)?.title??`MAL #${id}`,relationType:'DATASET_PREREQUISITE'} as Relation));
}
