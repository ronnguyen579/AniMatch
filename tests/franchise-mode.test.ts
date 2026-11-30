import test from 'node:test';
import assert from 'node:assert/strict';
import type {Anime,Profile} from '../packages/shared/src/index.js';
import {MODE_WEIGHTS,computeTasteSignals,AniMatchEngine} from '../packages/engine/src/index.js';
import {datasetMissing,titlePrerequisites,sequelHint} from '../apps/api/src/franchiseGate.js';
function anime(id:number,title:string,genres=['Action'],themes=['Military'],artstyles=['retro_artstyle']):Anime{
 return {id,title,titleEnglish:title,type:'TV',year:2022,score:8.8,popularity:500,episodes:12,status:'Finished Airing',airedFrom:'2022-01-01',genres,themes,demographics:[],studios:[],synopsis:'A series about a mysterious world',imageUrl:'',artstyles,visualTags:[],entryId:id,prereqId:null};
}
const bleach=anime(269,'Bleach');
const tybw=anime(41467,'Bleach: Sennen Kessen-hen');
const part2=anime(53998,'Bleach: Sennen Kessen-hen - Ketsubetsu-tan');
const list=[bleach,tybw,part2,anime(800,'Other')];
test('Bleach TYBW is locked without entry-level original even if CSV chain is [41467]',()=>{
 assert.deepEqual(titlePrerequisites(tybw,list),[269]);
 assert.deepEqual(datasetMissing(tybw,list,new Set()).map(r=>r.idMal),[269]);
 assert.deepEqual(datasetMissing(tybw,list,new Set([269])),[]);
});
test('Later Bleach TYBW parts require both original and preceding part',()=>{
 assert.deepEqual(new Set(titlePrerequisites(part2,list)),new Set([269,41467]));
 assert.deepEqual(datasetMissing(part2,list,new Set([269])).map(r=>r.idMal),[41467]);
});
test('Unknown season 2 needs graph verification',()=>{
 assert.equal(sequelHint(anime(420,'Mystery Show Season 2')),true);
});
test('Content, Lapsed and Eye-Candy assign different explicit channel weights',()=>{
 assert.ok(MODE_WEIGHTS.eyecandy.visual>MODE_WEIGHTS.content.visual);
 assert.ok(MODE_WEIGHTS.content.genre>MODE_WEIGHTS.eyecandy.genre);
 const engine=new AniMatchEngine(list);
 const base:Profile={id:'test',displayName:'Explorer',mode:'content',genres:['Action'],themes:['Military'],demographics:[],artstyles:[]};
 const content=computeTasteSignals(tybw,base,[],engine.byId);
 const eyecandy=computeTasteSignals(tybw,{...base,mode:'eyecandy'},[],engine.byId);
 assert.ok(content.score>eyecandy.score,'Missing visual metadata should not masquerade as visual preference evidence');
});
test('Visual signal grows from likes only when anime has a curated style tag',()=>{
 const engine=new AniMatchEngine(list);
 const base:Profile={id:'test',displayName:'Explorer',mode:'eyecandy',genres:[],themes:[],demographics:[],artstyles:[]};
 const before=computeTasteSignals(tybw,base,[],engine.byId);
 const after=computeTasteSignals(tybw,base,[{animeId:269,action:'like'}],engine.byId);
 assert.equal(before.channels[2].value,null);
 assert.ok((after.channels[2].value??0)>0);
});

test('Multi-part sequels stay strictly locked until previous part is marked Watched (Like/Pass do not unlock)',()=>{
 const s1={...anime(101,'Shingeki no Kyojin',['Action']),score:8.5,year:2013,entryId:101,prereqId:null,franchiseIds:[101,102,103]};
 const s2={...anime(102,'Shingeki no Kyojin Season 2',['Action']),score:8.8,year:2017,entryId:101,prereqId:101,franchiseIds:[101,102,103]};
 const s3={...anime(103,'Shingeki no Kyojin Season 3',['Action']),score:9.1,year:2018,entryId:101,prereqId:102,franchiseIds:[101,102,103]};
 const other={...anime(104,'Standalone Adventure',['Action']),score:8.3,year:2020,entryId:104,prereqId:null,franchiseIds:[104]};
 const engine=new AniMatchEngine([s1,s2,s3,other]);
 engine.loadFranchisePrequels(new Map([[102,[101]],[103,[102]]]));
 const p:Profile={id:'u',displayName:'U',mode:'content',genres:['Action'],themes:[],demographics:[],artstyles:[]};

 // 1. Before watching S1: S1 must appear (not overshadowed by higher-scored S3!), S2 and S3 must be locked.
 const initial=engine.recommend(p,[],{size:4,guard:true});
 assert.ok(initial.some(x=>x.anime.id===101),'Season 1 must appear in deck');
 assert.ok(!initial.some(x=>x.anime.id===102||x.anime.id===103),'Sequels must be locked before S1 is watched');

 // 2. Liking or Passing S1 must NOT unlock S2 or S3.
 const afterLike=engine.recommend(p,[{animeId:101,action:'like'}],{size:4,guard:true});
 assert.ok(!afterLike.some(x=>x.anime.id===102||x.anime.id===103),'Like must not unlock sequels');

 // 3. Marking S1 as Watched unlocks S2 (and getUnlockedBy reports S2), while S3 stays locked!
 const unlockedByS1=engine.getUnlockedBy(101,new Set([101]));
 assert.deepEqual(unlockedByS1.map(a=>a.id),[102]);
 const afterWatchS1=engine.recommend(p,[{animeId:101,action:'watched'}],{size:4,guard:true});
 assert.ok(afterWatchS1.some(x=>x.anime.id===102),'S2 must unlock and enter deck after S1 is Watched');
 assert.ok(!afterWatchS1.some(x=>x.anime.id===103),'S3 must stay locked until S2 is Watched');

 // 4. Marking S2 as Watched unlocks S3!
 const unlockedByS2=engine.getUnlockedBy(102,new Set([101,102]));
 assert.deepEqual(unlockedByS2.map(a=>a.id),[103]);
 const afterWatchS2=engine.recommend(p,[{animeId:101,action:'watched'},{animeId:102,action:'watched'}],{size:4,guard:true});
 assert.ok(afterWatchS2.some(x=>x.anime.id===103),'S3 must unlock after S1 & S2 are Watched');
});

test('Non-colon sequel titles (Season 2, II, Gintama°, R2) are detected as prerequisites',()=>{
 const a1={...anime(201,'Mob Psycho 100',['Action']),year:2016};
 const a2={...anime(202,'Mob Psycho 100 II',['Action']),year:2019};
 const g1={...anime(203,'Gintama',['Comedy']),year:2006};
 const g2={...anime(204,'Gintama°',['Comedy']),year:2015};
 const cg1={...anime(205,'Code Geass: Hangyaku no Lelouch',['Mecha']),year:2006};
 const cg2={...anime(206,'Code Geass: Hangyaku no Lelouch R2',['Mecha']),year:2008};
 const cat=[a1,a2,g1,g2,cg1,cg2];
 assert.deepEqual(titlePrerequisites(a2,cat),[201]);
 assert.deepEqual(titlePrerequisites(g2,cat),[203]);
 assert.deepEqual(titlePrerequisites(cg2,cat),[205]);
 assert.equal(sequelHint(a2),true);
 assert.equal(sequelHint(cg2),true);
});
