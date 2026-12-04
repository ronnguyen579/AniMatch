export type Action = 'like'|'pass'|'watched';
export interface Anime {
 id:number; title:string; titleEnglish:string; type:string; year:number|null; score:number|null;
 scoredBy?:number|null;
 genres:string[]; themes:string[]; demographics:string[]; studios:string[]; synopsis:string;
 imageUrl:string; bannerUrl?:string;
 artstyles:string[]; visualTags:string[]; visualPalette?:string[];
 visualEmbedding?:number[]|null;
 entryId:number|null; prereqId:number|null; franchiseIds?:number[]; popularity:number|null; episodes:number|null; status:string; airedFrom:string|null
}
export type DiscoveryMode = 'eyecandy'|'content'|'lapsed';
export interface Profile {id:string; displayName:string; mode:DiscoveryMode; genres:string[];themes:string[];demographics:string[];artstyles:string[]; lengthPreference?:string; pastGenres?:string[]; exploreGenres?:string[]; nsfwEnabled?:boolean}
export interface Interaction {id:number; animeId:number;action:Action;createdAt:string}
export interface Recommendation { anime:Anime; relevance:number; contentScore:number; visualScore:number; explanation:string }

export type StreamingLang = 'vi' | 'en' | 'ja' | 'other';
export interface StreamingLink {
 name:string;
 url:string;
 language:StreamingLang;
 languageLabel:string;
 vietsubLikely:boolean;
 notes?:string|null;
 color?:string|null;
 source:'AniList'|'MyAnimeList';
}
export interface AnimeMedia {
 imageUrl:string;
 trailerYoutubeId:string|null;
 trailerTitle:string|null;
 trailerSource:string|null;
 streamingLinks:StreamingLink[];
 source:string;
 imageQuality:string;
}

export type YomiFormat = 'MANGA' | 'NOVEL' | 'ONE_SHOT' | 'OTHER';
export type YomiAction = 'want' | 'pass' | 'read';
export type ReadingLang = 'ja' | 'en';
export interface ReadingLink {
 name:string;
 url:string;
 language:ReadingLang;
 languageLabel:string;
 notes?:string|null;
 color?:string|null;
 source:'AniList';
}
export interface YomiReview {
 id:number;
 author:string;
 authorAvatar?:string|null;
 score:number;
 rating:number;
 ratingAmount:number;
 summary:string;
 siteUrl?:string;
 source:'AniList'|'Local';
 createdAt?:string;
}
export interface YomiCfEvidence {
 kind:'source'|'community-cf'|'user-knn'|'dna';
 label:string;
 detail:string;
 weight?:number;
}
export interface YomiCfBreakdown {
 method:'knowledge-graph'|'community-cf'|'user-knn'|'hybrid-cf';
 methodLabel:string;
 communityCfScore:number;
 localKnnScore:number;
 dnaAlignmentScore:number;
 totalCommunityVotes:number;
 localNeighborCount:number;
 localAvgSimilarity:number;
 evidence:YomiCfEvidence[];
 detailedReason:string;
}
export interface YomiItem {
 id:number;
 title:string;
 titleEnglish:string;
 titleNative?:string;
 format:YomiFormat;
 formatLabel:string;
 status:string;
 chapters:number|null;
 volumes:number|null;
 year:number|null;
 score:number|null;
 popularity:number|null;
 genres:string[];
 themes:string[];
 hook:string;
 synopsis:string;
 imageUrl:string;
 bannerUrl?:string;
 siteUrl:string;
 matchScore:number;
 bridgeKind:'source'|'community-cf'|'cold-start';
 sourceAnimeId?:number;
 sourceAnimeTitle?:string;
 relationType?:string;
 matchedTags:string[];
 explanation:string;
 cf:YomiCfBreakdown;
 reviews:YomiReview[];
 readingLinks:ReadingLink[];
 isAdult?:boolean;
}
export interface YomiRadarAxis {
 name:string;
 score:number;
 count:number;
}
export interface YomiBridgeResponse {
 source:'anilist'|'cache'|'offline-fallback';
 warning:string|null;
 dna:{
  topGenres:string[];
  topThemes:string[];
  topVisual:string[];
  seedAnimeCount:number;
  mode:DiscoveryMode;
 };
 localNeighborsCount:number;
 feedbackStats:{
  wants:number;
  passes:number;
  reads:number;
  total:number;
 };
 yomiRadar:{
  genres:YomiRadarAxis[];
  themes:YomiRadarAxis[];
  formats:YomiRadarAxis[];
 };
 deck:YomiItem[];
 adaptations:YomiItem[];
 coldStart:YomiItem[];
 saved:Array<{
  yomiId:number;
  action:YomiAction;
  title:string;
  format:YomiFormat;
  genres:string[];
  themes:string[];
  imageUrl?:string;
 }>;
}

export type OtoAction = 'want' | 'pass' | 'listened';
 export interface OtoTrack {
 id:string;
 title:string;
 artist:string;
 album:string;
 year:number;
 musicGenres:string[];
 moods:string[];
 era:string;
 bpmFeel:string;
 bpm:number;
 camelotKey?:string;
 energy?:number;
 visualAffinities:string[];
 animeDNAHints:string[];
 culturalStory:string;
 songMeaning?:string|null;
 isInstrumental?:boolean;
 lyrics?:string|null;
 lyricsSource?:string|null;
 previewUrl:string|null;
 streamUrl?:string|null;
 artworkUrl:string;
 appleMusicUrl?:string;
 youtubeId?:string|null;
 youtubeEmbedUrl?:string|null;
 spotifySearchUrl:string;
 youtubeMusicUrl:string;
 matchScore:number;
 matchedSignals:string[];
 explanation:string;
}
export interface OtoBridgeResponse {
 source:'postgres+itunes'|'itunes+vibe'|'vibe-catalog';
 catalogStats?:{
  totalCount:number;
  withPreviewCount:number;
  genreCount:number;
 };
 dna:{
  topGenres:string[];
  topThemes:string[];
  topVisual:string[];
  targetMoods:string[];
  targetMusicGenres:string[];
 };
 feedbackStats:{wants:number;passes:number;listened:number;total:number};
 radar:{genres:YomiRadarAxis[];moods:YomiRadarAxis[];eras:YomiRadarAxis[]};
 deck:OtoTrack[];
 allTracks:OtoTrack[];
 saved:Array<{id:string;action:OtoAction;title:string;artist:string;musicGenres:string[]}>;
}

export type PlayAction = 'want' | 'pass' | 'played';
export type PlayLengthBucket = 'any' | 'short' | 'medium' | 'long';
export interface PlayInteractiveTuning {
 nicheLevel:number;
 recencyLevel:number;
 lengthBucket:PlayLengthBucket;
 dnaWeight:number;
 seedIds:string[];
 collectionId:string|null;
}
export interface PlayReviewAxes {
 story:number;
 art:number;
 ost:number;
 pacing:number;
}
export interface PlayReview {
 id:string;
 vnId:string;
 author:string;
 recommended:boolean;
 score:number;
 hoursPlayed?:number|null;
 helpfulCount?:number;
 reviewLength?:'Short'|'Medium'|'Long';
 sourceUrl?:string;
 axes?:PlayReviewAxes;
 summary:string;
 hasSpoiler?:boolean;
 source:'Steam'|'VNDB'|'Community';
 createdAt?:string;
}
export interface PlayNicheCollection {
 id:string;
 title:string;
 curator:string;
 curatorTag:string;
 description:string;
 nicheTags:string[];
 itemIds:string[];
 isUserOwned?:boolean;
 sourceKind?:'animatch'|'vndb-ulist';
 sourceUrl?:string;
 matchScore?:number;
 overlapCount?:number;
}
export interface PlayVnItem {
 id:string;
 title:string;
 titleOriginal?:string;
 year:number|null;
 score:number|null;
 voteCount:number;
 lengthCode:number;
 lengthLabel:string;
 platforms:string[];
 genres:string[];
 themes:string[];
 developers?:string[];
 olang?:string;
 hasVietnamese?:boolean;
 hook:string;
 synopsis:string;
 imageUrl:string;
 heroImageUrl:string;
 screenshots:Array<{url:string;thumbnail:string}>;
 vndbUrl:string;
 steamAppId?:number|null;
 storeUrl?:string;
 trailerYoutubeId?:string|null;
 trailerEmbedUrl?:string|null;
 trailerSearchUrl?:string;
 matchScore:number;
 matchedTags:string[];
 explanation:string;
 popularityTier:'mainstream'|'cult'|'niche';
 reviews:PlayReview[];
 reviewSummary:{
  positiveRatio:number|null;
  totalCount:number;
  highlights:string[];
 };
 collectionIds:string[];
 crossCollectionBoost?:{
  score:number;
  viaCollections:string[];
 };
}
export interface PlayBridgeResponse {
 source:'postgres'|'vndb'|'cache'|'empty';
 warning:string|null;
 catalogStats?:{
  totalCount:number;
  mainstreamCount:number;
  cultCount:number;
  nicheCount:number;
  vietnameseCount:number;
  indieNonJpCount:number;
 };
 dna:{topGenres:string[];topThemes:string[];topVisual:string[]};
 feedbackStats:{wants:number;passes:number;played:number;total:number};
 radar:{genres:YomiRadarAxis[];themes:YomiRadarAxis[];lengths:YomiRadarAxis[]};
 deck:PlayVnItem[];
 allItems:PlayVnItem[];
 saved:Array<{id:string;action:PlayAction;title:string;lengthLabel:string;genres:string[]}>;
 collections:PlayNicheCollection[];
 tuningDefaults:PlayInteractiveTuning;
}
export interface PlaySystemSpecLines {
 os?:string;
 processor?:string;
 memory?:string;
 graphics?:string;
 directx?:string;
 storage?:string;
 sound?:string;
 notes?:string;
 rawLines:string[];
}
export interface PlayVnRelease {
 id:string;
 title:string;
 released:string|null;
 platforms:string[];
 languages:string[];
 voiced:string|null;
 engine:string|null;
 minAge:number|null;
 freeware:boolean;
 developers:string[];
 publishers:string[];
 storeUrl?:string;
}
export interface PlayVnStaffMember {
 name:string;
 original?:string;
 role:string;
 note?:string|null;
}
export interface PlayVnRelation {
 id:string;
 title:string;
 relation:string;
 official:boolean;
}
export interface PlayVnDetail {
 id:string;
 title:string;
 titleOriginal?:string;
 aliases:string[];
 released:string|null;
 year:number|null;
 score:number|null;
 voteCount:number;
 lengthLabel:string;
 lengthMinutes:number|null;
 lengthVotes:number;
 olang:string;
 languages:string[];
 platforms:string[];
 synopsis:string;
 imageUrl:string;
 heroImageUrl:string;
 screenshots:Array<{url:string;thumbnail:string}>;
 developers:string[];
 publishers:string[];
 franchise?:string|null;
 engines:string[];
 voicedLabel:string|null;
 minAge:number|null;
 freeware:boolean;
 staff:PlayVnStaffMember[];
 relations:PlayVnRelation[];
 tags:Array<{name:string;category:string;rating:number;spoiler:number}>;
 releases:PlayVnRelease[];
 extlinks:Array<{label:string;url:string}>;
 vndbUrl:string;
 steamAppId:number|null;
 storeUrl?:string;
 systemRequirements:{
  source:'steam-store'|'steamcmd+vndb'|'vndb-only';
  minimum:PlaySystemSpecLines|null;
  recommended:PlaySystemSpecLines|null;
  installSizeGb:number|null;
  osList:string[];
  controllerSupport:string|null;
  steamDeckStatus:string|null;
  steamReviewPercent:number|null;
  note:string|null;
 };
 reviews:PlayReview[];
 totalAvailableReviews:number;
 reviewSummary:PlayVnItem['reviewSummary'];
}

export type TabiAction = 'want' | 'pass' | 'visited';
export interface TabiSpot {
 id:string;
 name:string;
 nameJa:string;
 prefecture:string;
 region:string;
 bestSeason:string;
 atmosphere:string[];
 culturalTags:string[];
 visualAffinities:string[];
 animeParallels:string[];
 sceneConnection:{
  animeTitle:string;
  sceneDescription:string;
  realLifeNote:string;
 };
 imageUrl:string|null;
 hook:string;
 culturalStory:string;
 travelTip:string;
 mapsUrl:string;
 streetViewUrl?:string;
 streetViewEmbedUrl?:string;
 mapEmbedUrl?:string;
 coordinates:{lat:number;lng:number};
 matchScore:number;
 matchedSignals:string[];
 explanation:string;
}
export interface TabiBridgeResponse {
 source:'curated-cultural-graph';
 dna:{topGenres:string[];topThemes:string[];topVisual:string[]};
 feedbackStats:{wants:number;passes:number;visited:number;total:number};
 radar:{atmospheres:YomiRadarAxis[];regions:YomiRadarAxis[];seasons:YomiRadarAxis[]};
 deck:TabiSpot[];
 allSpots:TabiSpot[];
 saved:Array<{id:string;action:TabiAction;name:string;prefecture:string;atmosphere:string[]}>;
}

export const NSFW_GENRES = ['Hentai','Erotica','Ecchi'] as const;
const NSFW_SET = new Set<string>(NSFW_GENRES);
export const isNsfwTag = (tag:string):boolean => NSFW_SET.has(tag);
export const isNsfwAnime = (a:Pick<Anime,'genres'>):boolean => a.genres.some(g=>NSFW_SET.has(g));
export const isHentaiAnime = (a:Pick<Anime,'genres'>):boolean => a.genres.some(g=>g==='Hentai'||g==='Erotica');

/** Curated visual *style* vocabulary: exclude objects, clothing, weapons and watermarks.
 * Both training and radar must use this exact predicate. */
export function isVisualStyleTag(raw:string):boolean {
 const t=raw.toLowerCase().trim().replace(/[\s-]+/g,'_');
 if(!t || /(copyright|artist_name|weapon|gun|shirt|pants|shorts|breasts|boots|holding|dress|hair|eyes|focus|looking_at|character|text|logo|watermark|signature|rating|tagme|unknown)/.test(t))return false;
 if(/^(?:palette|lighting|tone|style|era)_[a-z0-9_]+$/.test(t))return true;
 return /(?:^|_)(?:retro_artstyle|artstyle|blue_theme|red_theme|green_theme|yellow_theme|pink_theme|orange_theme|purple_theme|black_theme|brown_theme|limited_palette|watercolor|watercolour|ink_wash|ink_painting|oil_painting|painting|colored_pencil|graphite|pastel|monochrome|greyscale|grayscale|black_and_white|achromatic|sepia|spot_color|pixel_art|pixelated|cel_shading|soft_shading|flat_color|flat_colors|lineart|line_art|sketch|painterly|traditional_media|chibi|silhouette|high_contrast|film_grain|chromatic_aberration|glitch|halftone|color_palette|colour_palette|gradient|cinematic_lighting|dramatic_lighting|soft_lighting|rim_lighting|neon_lighting|neon_lights|backlighting|dappled_sunlight|lens_flare|depth_of_field|vintage_style|anime_screencap|3d|cgi|full_cgi|rotoscoping|stop_motion|cyberpunk|steampunk|noir|gothic|surreal|abstract|photorealistic|atmospheric)(?:_|$)/.test(t)||/^(?:19[7-9]0s|20[0-2]0s)[\s_]*\(style\)$/.test(raw.trim().toLowerCase());
}
export function getAnimeVisualStyles(a:Pick<Anime,'artstyles'|'visualTags'|'visualPalette'>):string[] {
 return [...new Set([...a.artstyles,...a.visualTags,...(a.visualPalette??[])].filter(isVisualStyleTag))];
}

/** Normalize anime format/type labels across MAL and AniList (e.g. MOVIE -> Movie, TV_SHORT -> TV Short). */
export function normalizeAnimeType(raw?:string|null):string {
 const s=(raw??'').trim();
 if(!s)return 'TV';
 const key=s.toUpperCase().replace(/[\s-]+/g,'_');
 const map:Record<string,string>={
  TV:'TV',
  MOVIE:'Movie',
  OVA:'OVA',
  ONA:'ONA',
  SPECIAL:'Special',
  TV_SHORT:'TV Short',
  MUSIC:'Music',
  CM:'CM',
  PV:'PV',
 };
 return map[key]??s;
}

/** Human-friendly label for visual style / palette / lighting / tone / era tags in Radar & UI. */
export function formatVisualStyleTag(raw:string):string {
 const clean=raw.trim();
 if(!clean)return '';
 const lower=clean.toLowerCase().replace(/[\s-]+/g,'_');
 const titleCase=(s:string)=>s.split('_').filter(Boolean).map(w=>w==='3d'?'3D':w==='cgi'?'CGI':w==='scifi'?'Sci-Fi':w==='cel'?'Cel':w==='noir'?'Noir':w.charAt(0).toUpperCase()+w.slice(1)).join(' ');
 if(lower.startsWith('style_'))return titleCase(lower.slice(6));
 if(lower.startsWith('palette_'))return `${titleCase(lower.slice(8))} Palette`;
 if(lower.startsWith('lighting_'))return titleCase(lower.slice(9));
 if(lower.startsWith('tone_'))return `${titleCase(lower.slice(5))} Tone`;
 if(lower.startsWith('era_'))return `${lower.slice(4).toUpperCase()} Era`;
 return titleCase(lower);
}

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
 'Primarily Adult Cast':'Adult Cast',
 'Nekomimi':'Kemonomimi',
 'Maids':'Maid',
 'Ninjas':'Ninja',
 'Vampire':'Vampires',
};
const EXCLUDED_THEMES=new Set(['Heterosexual','Foreign']);
const SHARP_CAST_THEMES=new Set([
 'Demons','Aliens','Robots','Gods','Vampires','Kemonomimi','Monster Girl','Tsundere','Yandere','Kuudere',
 'Anti-Hero','Idol','Detective','Artificial Intelligence','Maid','Ninja','Pirates','Samurai','Witches',
 'Zombies','Ghosts','Dragons','Angels','Elves','Cyborg','Delinquents','Tomboy','Succubus','Teacher','MILF',
]);
const isThemeCategory=(cat?:string)=>typeof cat==='string'&&(cat.startsWith('Theme-')||cat==='Setting-Scene'||cat==='Setting-Time'||cat==='Setting-Universe');
export const normalizeThemeName=(name:string)=>{const trimmed=name.trim();return THEME_ALIASES[trimmed]??trimmed};

/** Extract and normalize sharp anime themes from CSV `themes` + `anilist_tags_json`.
 * Retains Theme/Setting tags with rank >= 45 plus curated high-confidence Cast-Traits motifs (rank >= 65). */
export function extractEnrichedThemes(rawThemes?:string,anilistTagsJson?:string,maxThemes=16):string[] {
 const dedupe=(xs:string[])=>[...new Set(xs.filter(Boolean))];
 const base=(rawThemes?rawThemes.split('|').map(x=>x.trim()).filter(Boolean):[])
  .map(normalizeThemeName)
  .filter(name=>name&&!EXCLUDED_THEMES.has(name));
 if(!anilistTagsJson)return dedupe(base).slice(0,maxThemes);
 let parsed:unknown;
 try{parsed=JSON.parse(anilistTagsJson)}catch{return dedupe(base).slice(0,maxThemes)}
 if(!Array.isArray(parsed))return dedupe(base).slice(0,maxThemes);
 const aniTags=parsed
  .filter((t:any)=>{
   if(!t||typeof t.name!=='string'||t.isMediaSpoiler||t.isGeneralSpoiler)return false;
   const rank=Number(t.rank??0);
   if(isThemeCategory(t.category))return rank>=45;
   if(t.category==='Cast-Traits')return rank>=65&&SHARP_CAST_THEMES.has(normalizeThemeName(t.name));
   return false;
  })
  .sort((a:any,b:any)=>Number(b.rank??0)-Number(a.rank??0))
  .map((t:any)=>normalizeThemeName(t.name))
  .filter((name:string)=>name&&!EXCLUDED_THEMES.has(name))
  .slice(0,12);
 return dedupe([...base,...aniTags]).slice(0,maxThemes);
}

export * from './playRecommender.js';
export * from './otoFlow.js';
