import 'dotenv/config';
import {existsSync, readFileSync} from 'node:fs';
import pg from 'pg';

const defaultCsv=existsSync('data/anime_visual_enriched.csv')?'data/anime_visual_enriched.csv':'data/anime.csv';
const csvPath=process.argv[2]||defaultCsv;
if(!existsSync(csvPath)){console.error('CSV not found:',csvPath);process.exit(1)}
let text=readFileSync(csvPath,'utf8');
if(text.charCodeAt(0)===0xfeff)text=text.slice(1);
function parseCsv(input:string):Record<string,string>[]{const rows:string[][]=[];let row:string[]=[],s='',quoted=false;for(let i=0;i<input.length;i++){const c=input[i];if(c==='"'){if(quoted&&input[i+1]==='"'){s+='"';i++}else quoted=!quoted}else if(c===','&&!quoted){row.push(s);s=''}else if((c==='\n'||c==='\r')&&!quoted){if(c==='\r'&&input[i+1]==='\n')i++;row.push(s);s='';if(row.some(v=>v))rows.push(row);row=[]}else s+=c}if(s||row.length){row.push(s);rows.push(row)}const cols=rows.shift()??[];return rows.map(r=>Object.fromEntries(cols.map((k,i)=>[k,r[i]??''])))}
const records=parseCsv(text);const db=new pg.Pool({connectionString:process.env.DATABASE_URL});
const labels=(v?:string)=>v?v.split('|').map(x=>x.trim()).filter(Boolean):[];
const numeric=(v?:string)=>v&&v.trim()&&Number.isFinite(Number(v))?Number(v):null;
const parseIds=(v?:string)=>{try{const result=JSON.parse(v||'[]');return Array.isArray(result)?result.map(Number).filter(x=>Number.isInteger(x)&&x>0):[]}catch{return []}};
const dedupe=(xs:string[])=>[...new Set(xs.filter(Boolean))];
const upgradeMalImage=(url:string)=>url.replace(/^(https:\/\/(?:cdn\.)?myanimelist\.net\/images\/anime\/\d+\/\d+)(?<!l)\.(jpg|webp)$/i,'$1l.$2');

const THEME_ALIASES:Record<string,string>={
 'Cute Girls Doing Cute Things':'CGDCT',
 'Work':'Workplace',
 'Love Triangle':'Love Polygon',
 'Female Harem':'Harem',
 'Male Harem':'Reverse Harem',
 'Video Games':'Video Game',
 'Time Manipulation':'Time Travel',
 'Healing':'Iyashikei',
 'Animals':'Pets',
 'Crime':'Organized Crime',
 'Board Game':'Strategy Game',
 'Card Battle':'Strategy Game',
 'Motorsport':'Racing',
 'Samurai':'Samurai',
 'School Club':'School',
 'Boarding School':'School',
};
const EXCLUDED_ANILIST_THEMES=new Set(['Heterosexual','Foreign']);
const isThemeCategory=(cat?:string)=>typeof cat==='string'&&(cat.startsWith('Theme-')||cat==='Setting-Scene'||cat==='Setting-Time'||cat==='Setting-Universe');
const normalizeTheme=(name:string)=>{const trimmed=name.trim();return THEME_ALIASES[trimmed]??trimmed};
function extractEnrichedThemes(rawThemes?:string,anilistTagsJson?:string):string[]{
 const base=labels(rawThemes).map(normalizeTheme);
 if(!anilistTagsJson)return dedupe(base).slice(0,10);
 let parsed:unknown;
 try{parsed=JSON.parse(anilistTagsJson)}catch{return dedupe(base).slice(0,10)}
 if(!Array.isArray(parsed))return dedupe(base).slice(0,10);
 const aniTags=parsed
  .filter((t:any)=>t&&typeof t.name==='string'&&!t.isMediaSpoiler&&!t.isGeneralSpoiler&&isThemeCategory(t.category)&&Number(t.rank??0)>=55)
  .sort((a:any,b:any)=>Number(b.rank??0)-Number(a.rank??0))
  .map((t:any)=>normalizeTheme(t.name))
  .filter((name:string)=>name&&!EXCLUDED_ANILIST_THEMES.has(name))
  .slice(0,8);
 return dedupe([...base,...aniTags]).slice(0,10);
}

await db.query("ALTER TABLE IF EXISTS anime ADD COLUMN IF NOT EXISTS scored_by INTEGER");
await db.query("ALTER TABLE IF EXISTS anime ADD COLUMN IF NOT EXISTS banner_url TEXT NOT NULL DEFAULT ''");
await db.query("ALTER TABLE IF EXISTS anime ADD COLUMN IF NOT EXISTS visual_palette TEXT[] NOT NULL DEFAULT '{}'");
await db.query("CREATE TABLE IF NOT EXISTS anilist_relation_cache (anime_id INTEGER PRIMARY KEY REFERENCES anime(id) ON DELETE CASCADE, relations JSONB NOT NULL DEFAULT '[]'::jsonb, fetched_at TIMESTAMPTZ NOT NULL DEFAULT now())");

function parseAniListRelations(raw?:string){
 if(!raw)return null;
 try{
  const edges=JSON.parse(raw);
  if(!Array.isArray(edges))return null;
  return edges.filter((x:any)=>x?.node).map((x:any)=>({
   idMal:Number.isInteger(x.node.idMal)&&x.node.idMal>0?x.node.idMal:null,
   title:String(x.node.title?.english||x.node.title?.romaji||'Unknown prequel'),
   relationType:String(x.relationType||'UNKNOWN')
  }));
 }catch{return null}
}

let imported=0;
for(const r of records){
 const id=numeric(r.mal_id);if(!id)continue;
 const chain=parseIds(r.franchise_sorted_mal_ids);
 const i=chain.indexOf(id);
 const entry=chain.length?chain[0]:id;
 const prereq=i>0?chain[i-1]:null;
 const airedFrom=/^\d{4}-\d{2}-\d{2}$/.test((r.aired_from||'').slice(0,10))?r.aired_from.slice(0,10):null;
 // Recover missing year from aired_from (fixes ~6,033 rows in anime.csv).
 const year=numeric(r.year)??(airedFrom?Number(airedFrom.slice(0,4)):null);
 const popularity=numeric(r.popularity);
 const score=numeric(r.score);
 const scoredBy=numeric(r.scored_by);
 const rawSyn=(r.synopsis||'').trim();
 const fullSyn=(r.anilist_description||'').trim();
 const synopsis=(!rawSyn||(rawSyn.length>=995&&fullSyn.length>rawSyn.length))?fullSyn:rawSyn;
 const artstyleTags=dedupe([...labels(r.artstyle_tags),...labels(r.visual_style_tags),...labels(r.anilist_visual_tags),...(r.visual_era?[r.visual_era.trim()]:[])]);
 const visualPalette=dedupe(labels(r.visual_palette_tags));
 const themes=extractEnrichedThemes(r.themes,r.anilist_tags_json);
 const imageUrl=(r.anilist_poster_url||upgradeMalImage(r.image_url||'')||'').trim();
 const bannerUrl=(r.banner_url||r.anilist_banner_url||'').trim();
 await db.query(`INSERT INTO anime(id,title,title_english,type,year,episodes,status,aired_from,score,scored_by,popularity,genres,themes,demographics,studios,synopsis,image_url,banner_url,artstyle_tags,visual_tags,visual_palette,franchise_ids,entry_id,prereq_id)
 VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24)
 ON CONFLICT(id) DO UPDATE SET title=excluded.title,title_english=excluded.title_english,type=excluded.type,year=excluded.year,episodes=excluded.episodes,status=excluded.status,aired_from=excluded.aired_from,score=excluded.score,scored_by=excluded.scored_by,popularity=excluded.popularity,genres=excluded.genres,themes=excluded.themes,demographics=excluded.demographics,studios=excluded.studios,synopsis=excluded.synopsis,image_url=excluded.image_url,banner_url=excluded.banner_url,artstyle_tags=excluded.artstyle_tags,visual_tags=excluded.visual_tags,visual_palette=excluded.visual_palette,franchise_ids=excluded.franchise_ids,entry_id=excluded.entry_id,prereq_id=excluded.prereq_id`,
 [id,r.title||'Untitled',r.title_english||'',r.type||'TV',year?Math.round(year):null,numeric(r.episodes)?Math.round(numeric(r.episodes)!):null,r.status||'',airedFrom,score,scoredBy?Math.round(scoredBy):null,popularity?Math.round(popularity):null,labels(r.genres),themes,labels(r.demographics),labels(r.studios),synopsis,imageUrl,bannerUrl,artstyleTags,labels(r.visual_tags_full),visualPalette,chain,entry,prereq]);
 const rels=parseAniListRelations(r.anilist_relations_json);
 if(rels&&rels.length){
  await db.query('INSERT INTO anilist_relation_cache(anime_id,relations,fetched_at) VALUES ($1,$2::jsonb,now()) ON CONFLICT(anime_id) DO UPDATE SET relations=excluded.relations,fetched_at=excluded.fetched_at',[id,JSON.stringify(rels)]);
 }
 imported++;
 if(imported%1000===0)console.log('Imported',imported);
}
await db.end();
console.log(`Import complete from ${csvPath}: ${imported} rows`);
