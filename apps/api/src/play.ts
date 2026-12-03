import type { PlayAction, PlayBridgeResponse, PlayVnItem, YomiRadarAxis } from '@animatch/shared';
import type { DomainFeedbackRow } from './oto.js';
import { extractPremiseHook } from './musubi.js';
import { searchYouTubeFirst } from './youtube.js';

const VNDB_ENDPOINT = 'https://api.vndb.org/kana/vn';
const playTrailerCache = new Map<string, string | null>();

export function buildPlayTrailerSearchUrl(title: string): string {
 return `https://www.youtube.com/results?search_query=${encodeURIComponent(`${title} visual novel official trailer OP`)}`;
}

export interface PlayTrailerResult {
 id: string;
 title: string;
 trailerYoutubeId: string | null;
 trailerEmbedUrl: string | null;
 trailerSearchUrl: string;
 source: 'youtube-api' | 'youtube-search' | 'cache' | 'unavailable';
}

/** Resolve official Visual Novel trailer / OP video on YouTube (single attempt, cached, zero retries). */
export async function resolvePlayTrailer(id: string, title: string, year: number | null = null): Promise<PlayTrailerResult> {
 const trailerSearchUrl = buildPlayTrailerSearchUrl(title);
 const cacheKey = id || title.toLowerCase();
 if (playTrailerCache.has(cacheKey)) {
  const cachedId = playTrailerCache.get(cacheKey) ?? null;
  return {
   id,
   title,
   trailerYoutubeId: cachedId,
   trailerEmbedUrl: cachedId ? `https://www.youtube-nocookie.com/embed/${cachedId}?rel=0` : null,
   trailerSearchUrl,
   source: cachedId ? 'cache' : 'unavailable',
  };
 }

 // 1. Prefer official YouTube Data API v3 when YOUTUBE_API_KEY is configured
 try {
  const apiHit = await searchYouTubeFirst(`${title} visual novel`, year);
  if (apiHit?.id) {
   playTrailerCache.set(cacheKey, apiHit.id);
   return {
    id,
    title,
    trailerYoutubeId: apiHit.id,
    trailerEmbedUrl: `https://www.youtube-nocookie.com/embed/${apiHit.id}?rel=0`,
    trailerSearchUrl,
    source: 'youtube-api',
   };
  }
 } catch {
  // Single attempt; fall through cleanly
 }

 // 2. Fallback: lightweight single YouTube search lookup (same proven strategy as OtoMatch)
 const ctrl = new AbortController();
 const timer = setTimeout(() => ctrl.abort(), 3000);
 try {
  const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(`${title} visual novel trailer opening`)}`;
  const res = await fetch(url, {
   signal: ctrl.signal,
   headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' },
  });
  if (res.ok) {
   const html = await res.text();
   const match = html.match(/"videoId":"([a-zA-Z0-9_-]{11})"/);
   if (match?.[1]) {
    playTrailerCache.set(cacheKey, match[1]);
    return {
     id,
     title,
     trailerYoutubeId: match[1],
     trailerEmbedUrl: `https://www.youtube-nocookie.com/embed/${match[1]}?rel=0`,
     trailerSearchUrl,
     source: 'youtube-search',
    };
   }
  }
 } catch {
  // Non-fatal: UI shows clean YouTube search fallback
 } finally {
  clearTimeout(timer);
 }

 playTrailerCache.set(cacheKey, null);
 return {
  id,
  title,
  trailerYoutubeId: null,
  trailerEmbedUrl: null,
  trailerSearchUrl,
  source: 'unavailable',
 };
}

const LENGTH_LABELS: Record<number, string> = {
 1: 'Very short (<2h)',
 2: 'Short (2–10h)',
 3: 'Medium (10–30h)',
 4: 'Long (30–50h)',
 5: 'Very long (50h+)',
};

const OFFLINE_PLAY_FALLBACK: Array<{
 id: string; title: string; titleOriginal: string; year: number; score: number; lengthLabel: string;
 platforms: string[]; genres: string[]; themes: string[]; hook: string; synopsis: string; imageUrl: string;
 storeUrl?: string;
}> = [
 {
  id: 'v2002', title: 'Steins;Gate', titleOriginal: 'STEINS;GATE', year: 2009, score: 9.0, lengthLabel: 'Long (30–50h)',
  platforms: ['Windows', 'Switch', 'PS4'], genres: ['Sci-Fi', 'Thriller', 'Drama'], themes: ['Time Travel', 'Mystery', 'Psychological'],
  hook: 'Một chiếc lò vi sóng cải tiến vô tình gửi tin nhắn về quá khứ — và mỗi lần thay đổi dòng thời gian đều đòi một cái giá đắt.',
  synopsis: 'Okabe Rintarou and his lab members accidentally invent a device that sends text messages to the past, triggering a deadly conspiracy.',
  imageUrl: '', storeUrl: 'https://store.steampowered.com/app/412830/STEINSGATE/',
 },
 {
  id: 'v17', title: 'Ever17 -The Out of Infinity-', titleOriginal: 'Ever17', year: 2002, score: 8.6, lengthLabel: 'Long (30–50h)',
  platforms: ['Windows', 'Switch'], genres: ['Sci-Fi', 'Mystery', 'Romance'], themes: ['Psychological', 'Survival', 'Time Travel'],
  hook: 'Bị mắc kẹt dưới công viên giải trí ngầm 51 mét dưới đáy biển, 7 người chỉ còn 119 giờ trước khi áp suất nước nghiền nát tất cả.',
  synopsis: 'Trapped inside an underwater theme park named LeMU, survivors uncover a mystery spanning time and perception.',
  imageUrl: '',
 },
 {
  id: 'v7771', title: 'The House in Fata Morgana', titleOriginal: 'ファタモルガーナの館', year: 2012, score: 9.2, lengthLabel: 'Long (30–50h)',
  platforms: ['Windows', 'Switch', 'PS4'], genres: ['Drama', 'Mystery', 'Horror'], themes: ['Historical', 'Tragedy', 'Gothic'],
  hook: 'Tỉnh dậy trong một dinh thự bị nguyền rủa với ký ức trống rỗng, bạn phải đi qua 4 bi kịch ở 4 thời đại khác nhau để biết mình là ai.',
  synopsis: 'A gothic suspense tale spanning centuries inside a cursed mansion, exploring human tragedy and redemption.',
  imageUrl: '', storeUrl: 'https://store.steampowered.com/app/303310/The_House_in_Fata_Morgana/',
 },
 {
  id: 'v4', title: 'CLANNAD', titleOriginal: 'CLANNAD', year: 2004, score: 8.8, lengthLabel: 'Very long (50h+)',
  platforms: ['Windows', 'Switch', 'PS4'], genres: ['Drama', 'Romance', 'Slice of Life'], themes: ['School', 'Coming of Age', 'Family'],
  hook: 'Một nam sinh bất cần gặp cô gái đứng lặng dưới dốc hoa anh đào — và quyết định ở lại thay đổi những mảnh đời quanh thị trấn nhỏ.',
  synopsis: 'Tomoya Okazaki forms deep bonds with five girls in his high school and discovers the true meaning of family.',
  imageUrl: '', storeUrl: 'https://store.steampowered.com/app/324160/CLANNAD/',
 },
 {
  id: 'v92', title: 'Muv-Luv Alternative', titleOriginal: 'マブラヴ オルタネイティヴ', year: 2006, score: 9.1, lengthLabel: 'Very long (50h+)',
  platforms: ['Windows'], genres: ['Action', 'Sci-Fi', 'Drama'], themes: ['Mecha', 'Military', 'Time Travel'],
  hook: 'Từ một câu chuyện học đường bình yên, nhân vật chính bị ném vào thế giới song song nơi nhân loại đứng bên bờ tuyệt chủng trước sinh vật BETA.',
  synopsis: 'Takeru Shirogane fights alongside tactical surface fighter pilots in a desperate war for humanity.',
  imageUrl: '', storeUrl: 'https://store.steampowered.com/app/802890/MuvLuv_Alternative/',
 },
 {
  id: 'v2153', title: 'VA-11 Hall-A: Cyberpunk Bartender Action', titleOriginal: 'VA-11 Hall-A', year: 2016, score: 8.4, lengthLabel: 'Short (2–10h)',
  platforms: ['Windows', 'Switch', 'PS4'], genres: ['Sci-Fi', 'Slice of Life', 'Drama'], themes: ['Cyberpunk', 'Adult Cast', 'Workplace'],
  hook: 'Không đánh nhau, không cứu thế giới — bạn chỉ là bartender pha chế đồ uống trong quán bar nhỏ giữa thành phố cyberpunk đầy tâm sự.',
  synopsis: 'Mix drinks and listen to the stories of androids, hackers, and tired citizens in dystopian Glitch City.',
  imageUrl: '', storeUrl: 'https://store.steampowered.com/app/447530/VA11_HallA_Cyberpunk_Bartender_Action/',
 },
 {
  id: 'v751', title: 'Saya no Uta', titleOriginal: '沙耶の唄', year: 2003, score: 8.3, lengthLabel: 'Short (2–10h)',
  platforms: ['Windows'], genres: ['Horror', 'Psychological', 'Romance'], themes: ['Gore', 'Surreal', 'Tragedy'],
  hook: 'Sau ca phẫu thuật não, thế giới trong mắt cậu biến thành khối thịt nhầy nhụa — duy nhất một cô gái bí ẩn vẫn mang hình hài thiên thần.',
  synopsis: 'Fuminori perceives the world as grotesque flesh until he meets Saya, a mysterious girl who appears normal only to him.',
  imageUrl: '', storeUrl: 'https://store.steampowered.com/app/702050/The_Song_of_Saya/',
 },
 {
  id: 'v18717', title: 'ATRI -My Dear Moments-', titleOriginal: 'ATRI', year: 2020, score: 8.2, lengthLabel: 'Short (2–10h)',
  platforms: ['Windows', 'Switch'], genres: ['Drama', 'Romance', 'Sci-Fi'], themes: ['Post-Apocalyptic', 'Iyashikei', 'Artificial Intelligence'],
  hook: 'Trong thành phố chìm dần dưới mực nước biển, cậu thợ lặn trẻ tìm thấy một cô gái người máy đang ngủ quên dưới đáy đại dương.',
  synopsis: 'Natsuki salvages a remarkably human-like android girl named Atri in a slowly sinking coastal town.',
  imageUrl: '', storeUrl: 'https://store.steampowered.com/app/1230140/ATRI_My_Dear_Moments/',
 },
];

function cleanVndbDesc(raw?: string | null): string {
 return String(raw ?? '')
  .replace(/\[url=[^\]]+\]([^\[]*)\[\/url\]/gi, '$1')
  .replace(/\[\/?(?:b|i|u|s|spoiler|quote|code|raw)\]/gi, '')
  .replace(/\s+/g, ' ')
  .trim();
}

function mapVndbTagsToGenresThemes(tags: Array<{ name?: string; category?: string; rating?: number }> = []): { genres: string[]; themes: string[] } {
 const genreMap: Record<string, string> = {
  Action: 'Action', Adventure: 'Adventure', Comedy: 'Comedy', Drama: 'Drama', Fantasy: 'Fantasy',
  Horror: 'Horror', Mystery: 'Mystery', Psychological: 'Psychological', Romance: 'Romance',
  'Science Fiction': 'Sci-Fi', 'Slice of Life': 'Slice of Life', Thriller: 'Thriller',
 };
 const genres: string[] = [];
 const themes: string[] = [];
 for (const t of tags) {
  if (!t?.name || Number(t.rating ?? 0) < 1.8) continue;
  const g = genreMap[t.name];
  if (g && !genres.includes(g)) genres.push(g);
  else if (!themes.includes(t.name) && themes.length < 6) themes.push(t.name);
 }
 return { genres: genres.slice(0, 4), themes };
}

export async function buildPlayBridge(input: {
 topGenres: string[];
 topThemes: string[];
 topVisual: string[];
 nsfwEnabled?: boolean;
 feedback: DomainFeedbackRow[];
}): Promise<PlayBridgeResponse> {
 const latest = new Map<string, DomainFeedbackRow>();
 for (const f of input.feedback) {
  latest.delete(f.itemId);
  latest.set(f.itemId, f);
 }
 const gW = new Map<string, number>(), tW = new Map<string, number>(), lW = new Map<string, number>();
 const gC = new Map<string, number>(), tC = new Map<string, number>(), lC = new Map<string, number>();
 const bump = (map: Map<string, number>, cnt: Map<string, number>, k: string, v: number) => {
  map.set(k, (map.get(k) ?? 0) + v);
  if (v > 0) cnt.set(k, (cnt.get(k) ?? 0) + 1);
 };
 let wants = 0, passes = 0, played = 0;
 const saved: PlayBridgeResponse['saved'] = [];
 for (const fb of latest.values()) {
  if (fb.action === 'want') wants++;
  else if (fb.action === 'pass') passes++;
  else played++;
  const delta = fb.action === 'want' ? 1.25 : fb.action === 'played' ? 0.6 : -0.9;
  for (const g of fb.tags) bump(gW, gC, g, delta);
  if (fb.meta?.lengthLabel) bump(lW, lC, fb.meta.lengthLabel, delta * 0.8);
  if (fb.action === 'want' || fb.action === 'played') {
   saved.unshift({ id: fb.itemId, action: fb.action as PlayAction, title: fb.title, lengthLabel: fb.meta?.lengthLabel || 'Visual Novel', genres: fb.tags });
  }
 }

 let source: PlayBridgeResponse['source'] = 'vndb';
 let warning: string | null = null;
 let rawItems: Array<{
  id: string; title: string; titleOriginal?: string; year: number | null; score: number | null;
  lengthLabel: string; platforms: string[]; genres: string[]; themes: string[];
  hook: string; synopsis: string; imageUrl: string; screenshots: Array<{ url: string; thumbnail: string }>; vndbUrl: string; storeUrl?: string;
 }> = [];

 try {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 7000);
  try {
   const res = await fetch(VNDB_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    signal: ctrl.signal,
    body: JSON.stringify({
     filters: ['and', ['olang', '=', 'ja'], ['lang', '=', 'en'], ['votecount', '>=', 150]],
     fields: 'id, title, alttitle, released, rating, length, platforms, description, image{url, sexual}, screenshots{url, thumbnail, sexual, violence}, tags{name, category, rating}',
     sort: 'rating',
     reverse: true,
     results: 28,
    }),
   });
   if (!res.ok) throw new Error(`VNDB HTTP ${res.status}`);
   const data = await res.json() as { results?: any[] };
   const rows = Array.isArray(data?.results) ? data.results : [];
   for (const r of rows) {
    if (!input.nsfwEnabled && Number(r?.image?.sexual ?? 0) >= 1.2) continue;
    const syn = cleanVndbDesc(r.description);
    const { genres, themes } = mapVndbTagsToGenresThemes(r.tags);
    const year = typeof r.released === 'string' && /^\d{4}/.test(r.released) ? Number(r.released.slice(0, 4)) : null;
    const screenshots = (Array.isArray(r.screenshots) ? r.screenshots : [])
     .filter((s: any) => s?.url && (input.nsfwEnabled || (Number(s?.sexual ?? 0) < 1 && Number(s?.violence ?? 0) < 1.5)))
     .slice(0, 4)
     .map((s: any) => ({ url: String(s.url), thumbnail: String(s.thumbnail || s.url) }));
    rawItems.push({
     id: String(r.id),
     title: String(r.title || 'Untitled VN'),
     titleOriginal: r.alttitle ? String(r.alttitle) : undefined,
     year,
     score: Number.isFinite(Number(r.rating)) ? Number((Number(r.rating) / 10).toFixed(2)) : null,
     lengthLabel: LENGTH_LABELS[Number(r.length)] || 'Visual Novel',
     platforms: Array.isArray(r.platforms) ? r.platforms.slice(0, 4).map((p: string) => p.toUpperCase()) : ['WIN'],
     genres: genres.length ? genres : ['Drama', 'Mystery'],
     themes,
     hook: extractPremiseHook(syn),
     synopsis: syn,
     imageUrl: String(r?.image?.url || ''),
     screenshots,
     vndbUrl: `https://vndb.org/${r.id}`,
    });
   }
  } finally {
   clearTimeout(timer);
  }
 } catch (err) {
  source = 'offline-fallback';
  warning = `VNDB tạm thời không phản hồi (${err instanceof Error ? err.message : String(err)}) — đang dùng danh sách Visual Novel dự phòng.`;
  rawItems = OFFLINE_PLAY_FALLBACK.map(x => ({
   ...x,
   screenshots: x.id === 'v2002'
    ? [
       { url: 'https://t.vndb.org/sf/31/251231.jpg', thumbnail: 'https://t.vndb.org/sf.t/31/251231.jpg' },
       { url: 'https://t.vndb.org/sf/32/251232.jpg', thumbnail: 'https://t.vndb.org/sf.t/32/251232.jpg' },
      ]
    : [],
   vndbUrl: `https://vndb.org/${x.id}`,
  }));
 }

 const tagPool = new Set([...input.topGenres, ...input.topThemes].map(x => x.toLowerCase()));
 const allItems: PlayVnItem[] = rawItems.map(item => {
  const matchedTags = [...item.genres, ...item.themes].filter(t => tagPool.has(t.toLowerCase())).slice(0, 5);
  const tagRatio = Math.min(1, matchedTags.length / 3);
  const quality = item.score ? Math.max(0, Math.min(1, (item.score - 6) / 3.5)) : 0.6;
  const fbDelta = item.genres.reduce((s, g) => s + (gW.get(g) ?? 0), 0) * 0.08;
  const matchScore = Math.max(62, Math.min(99, Math.round((0.55 * tagRatio + 0.45 * quality + fbDelta) * 100)));
  const explanation = matchedTags.length
   ? `Cross-Domain VN Bridge: khớp gu ${matchedTags.slice(0, 3).join(' · ')} từ AniMatch (★ ${item.score?.toFixed(2) ?? 'N/A'}/10).`
   : `Visual Novel tiêu biểu trên VNDB (${item.lengthLabel}, ★ ${item.score?.toFixed(2) ?? 'N/A'}/10).`;
  const cachedTrailerId = playTrailerCache.get(item.id) ?? null;
  return {
   ...item,
   trailerYoutubeId: cachedTrailerId,
   trailerEmbedUrl: cachedTrailerId ? `https://www.youtube-nocookie.com/embed/${cachedTrailerId}?rel=0` : null,
   trailerSearchUrl: buildPlayTrailerSearchUrl(item.title),
   matchScore,
   matchedTags,
   explanation,
  };
 }).sort((a, b) => b.matchScore - a.matchScore || (b.score ?? 0) - (a.score ?? 0));

 const deck = allItems.filter(x => !latest.has(x.id));
 const toAxes = (m: Map<string, number>, c: Map<string, number>, limit: number): YomiRadarAxis[] =>
  [...m.entries()].filter(([, v]) => v > 0.05).map(([name, score]) => ({ name, score: Number(score.toFixed(2)), count: c.get(name) ?? 0 })).sort((a, b) => b.score - a.score).slice(0, limit);

 return {
  source,
  warning,
  dna: { topGenres: input.topGenres.slice(0, 6), topThemes: input.topThemes.slice(0, 6), topVisual: input.topVisual.slice(0, 5) },
  feedbackStats: { wants, passes, played, total: input.feedback.length },
  radar: { genres: toAxes(gW, gC, 8), themes: toAxes(tW, tC, 8), lengths: toAxes(lW, lC, 5) },
  deck,
  allItems,
  saved,
 };
}
