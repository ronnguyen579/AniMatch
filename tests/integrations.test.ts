import assert from 'node:assert/strict';
import test from 'node:test';
import { missingPrequels, fetchFranchiseRelations } from '../apps/api/src/anilist.ts';
import { classifyStreamingLink, fetchAniListStreaming, mergeStreamingLinks, parseJikanStreaming } from '../apps/api/src/streaming.ts';
import { searchYouTubeFirst } from '../apps/api/src/youtube.ts';

test('AniList PREQUEL: only missing prerequisite locks sequel',()=>{
 const relations=[{idMal:11,title:'Season One',relationType:'PREQUEL'},{idMal:12,title:'OVA',relationType:'SIDE_STORY'}];
 assert.equal(missingPrequels(relations,new Set([])).length,1);
 assert.equal(missingPrequels(relations,new Set([11])).length,0);
});

test('AniList GraphQL lookup uses MAL IDs and caches verified PREQUEL edges',async()=>{
 const originalFetch=globalThis.fetch;
 const persisted:Array<string>=[];
 const mockDb={query:async(q:string)=>{
  if(q.includes('SELECT anime_id'))return {rows:[]};
  if(q.includes('INSERT INTO anilist_relation_cache'))persisted.push(q);
  return {rows:[]};
 }};
 globalThis.fetch=async(_url,init)=>{
  const q=JSON.parse(String(init?.body)).query as string;
  assert.match(q,/Media\(idMal: 1001, type: ANIME\)/);
  return {ok:true,json:async()=>({data:{m0:{idMal:1001,relations:{edges:[{relationType:'PREQUEL',node:{idMal:1000,title:{english:'Previous Season'}}}]}}}})} as Response;
 };
 try{
  const graph=await fetchFranchiseRelations(mockDb as never,[1001]);
  assert.ok(graph.verified.has(1001));
  assert.equal(graph.relations.get(1001)?.[0]?.idMal,1000);
  assert.equal(persisted.length,1);
 }finally{globalThis.fetch=originalFetch}
});

test('YouTube: first embeddable relevance search result is returned',async()=>{
 const oldKey=process.env.YOUTUBE_API_KEY,originalFetch=globalThis.fetch;
 process.env.YOUTUBE_API_KEY='test-key';
 globalThis.fetch=async(url)=>{
  const u=new URL(String(url));
  assert.equal(u.searchParams.get('type'),'video');
  assert.equal(u.searchParams.get('maxResults'),'1');
  assert.equal(u.searchParams.get('videoEmbeddable'),'true');
  return {ok:true,json:async()=>({items:[{id:{videoId:'abcdefghijk'},snippet:{title:'A valid trailer'}}]})} as Response;
 };
 try{assert.equal((await searchYouTubeFirst('Testing Franchise',2026))?.id,'abcdefghijk')}
 finally{globalThis.fetch=originalFetch;if(oldKey===undefined)delete process.env.YOUTUBE_API_KEY;else process.env.YOUTUBE_API_KEY=oldKey}
});

test('Streaming: prioritizes Vietsub > VN/Engsub > English > Japanese, deduplicates, and filters unrelated languages',()=>{
 const anilist=[
  classifyStreamingLink({name:'ABEMA',url:'https://abema.tv/video/title/1',language:'Japanese',source:'AniList'})!,
  classifyStreamingLink({name:'Crunchyroll',url:'https://www.crunchyroll.com/series/1',language:'English',color:'#F88B24',source:'AniList'})!,
  classifyStreamingLink({name:'YouTube',url:'https://www.youtube.com/playlist?list=VN123',language:'Vietnamese',notes:'Muse Vietnam',source:'AniList'})!,
  classifyStreamingLink({name:'YouTube',url:'https://www.youtube.com/playlist?list=ASIA456',language:'English',notes:'Muse Asia',source:'AniList'})!,
  classifyStreamingLink({name:'ADN',url:'https://animationdigitalnetwork.fr/video/1',language:'French',source:'AniList'})!,
  classifyStreamingLink({name:'Netflix',url:'https://www.netflix.com/title/800001',color:'#E50914',source:'AniList'})!,
 ];
 const jikan=parseJikanStreaming([
  {name:'Crunchyroll',url:'https://crunchyroll.com/series/1/'},
  {name:'Bilibili Global',url:'https://www.bilibili.tv/en/play/12345'},
  {name:'BadLink',url:'javascript:alert(1)'},
 ]);
 const merged=mergeStreamingLinks(anilist,jikan);
 assert.deepEqual(
  merged.map(x=>[x.name,x.languageLabel]),
  [
   ['Muse Vietnam (YouTube)','Vietsub'],
   ['Netflix','Vietsub / Engsub'],
   ['Bilibili','Vietsub / Engsub'],
   ['Crunchyroll','English'],
   ['Muse Asia (YouTube)','English'],
   ['ABEMA','Tiếng Nhật'],
  ],
 );
 // AniList entry won deduplication over Jikan for Crunchyroll
 assert.equal(merged.find(x=>x.name==='Crunchyroll')?.source,'AniList');
 assert.equal(merged.find(x=>x.name==='Crunchyroll')?.color,'#F88B24');
 // Japanese Netflix is classified as Japanese, not Vietsub
 const jpNetflix=classifyStreamingLink({name:'Netflix',url:'https://www.netflix.com/jp/title/1',language:'Japanese',source:'AniList'});
 assert.equal(jpNetflix?.language,'ja');
 assert.equal(jpNetflix?.vietsubLikely,false);
});

test('Streaming: AniList GraphQL fetches only enabled STREAMING externalLinks by MAL ID',async()=>{
 const originalFetch=globalThis.fetch;
 globalThis.fetch=async(_url,init)=>{
  const body=JSON.parse(String(init?.body));
  assert.equal(body.variables.idMal,5114);
  return {
   ok:true,
   json:async()=>({
    data:{
     Media:{
      idMal:5114,
      externalLinks:[
       {site:'Official Site',url:'https://example.com',type:'INFO',language:'Japanese',isDisabled:false},
       {site:'Netflix',url:'https://www.netflix.com/title/70204981',type:'STREAMING',language:null,color:'#E50914',isDisabled:false},
       {site:'DeadStream',url:'https://dead.example.com',type:'STREAMING',language:'English',isDisabled:true},
      ],
     },
    },
   }),
  } as Response;
 };
 try{
  const links=await fetchAniListStreaming(5114);
  assert.equal(links.length,1);
  assert.equal(links[0].name,'Netflix');
  assert.equal(links[0].languageLabel,'Vietsub / Engsub');
 }finally{globalThis.fetch=originalFetch}
});
