import {
  DEFAULT_PLAY_TUNING,
  scorePlayInteractive,
  type PlayAction,
  type PlayBridgeResponse,
  type PlayInteractiveTuning,
  type PlayNicheCollection,
  type PlayReview,
  type PlaySystemSpecLines,
  type PlayVnDetail,
  type PlayVnItem,
  type PlayVnRelation,
  type PlayVnRelease,
  type PlayVnStaffMember,
  type YomiRadarAxis,
} from '@animatch/shared';
import type pg from 'pg';
import type { DomainFeedbackRow } from './oto.js';
import { extractPremiseHook } from './musubi.js';
import { searchYouTubeFirst } from './youtube.js';

const VNDB_VN_ENDPOINT = 'https://api.vndb.org/kana/vn';
const VNDB_RELEASE_ENDPOINT = 'https://api.vndb.org/kana/release';
const VNDB_ULIST_ENDPOINT = 'https://api.vndb.org/kana/ulist';
const VNDB_ULIST_LABELS_ENDPOINT = 'https://api.vndb.org/kana/ulist_labels';
const STEAM_REVIEWS_WEBAPI = 'https://api.steampowered.com/IUserReviewsService/GetAppReviews/v1/';

const playTrailerCache = new Map<string, string | null>();
const vndbReviewsMemCache = new Map<string, { fetchedAt: number; reviews: PlayReview[]; totalAvailable: number }>();
const vndbPoolMemCache = new Map<string, { fetchedAt: number; items: StoredVisualNovel[] }>();
const POOL_CACHE_TTL_MS = 30 * 60 * 1000;
const REVIEW_CACHE_TTL_MS = 12 * 60 * 60 * 1000;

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

export interface StoredVisualNovel {
  id: string;
  title: string;
  titleOriginal?: string;
  year: number | null;
  score: number | null;
  voteCount: number;
  lengthCode: number;
  lengthLabel: string;
  platforms: string[];
  genres: string[];
  themes: string[];
  developers: string[];
  olang: string;
  hasVietnamese: boolean;
  hook: string;
  synopsis: string;
  imageUrl: string;
  heroImageUrl: string;
  screenshots: Array<{ url: string; thumbnail: string }>;
  vndbUrl: string;
  steamAppId: number | null;
  storeUrl?: string;
  nsfw: boolean;
}

const steamHeader = (appId: number) =>
  `https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/${appId}/header.jpg`;

function cleanVndbDesc(raw?: string | null): string {
  return String(raw ?? '')
    .replace(/\[url=[^\]]+\]([^\[]*)\[\/url\]/gi, '$1')
    .replace(/\[\/?(?:b|i|u|s|spoiler|quote|code|raw)\]/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/&raquo;/g, '»')
    .replace(/&laquo;/g, '«')
    .replace(/&mdash;/g, '—')
    .replace(/&ndash;/g, '–')
    .replace(/&#(\d+);/g, (_, num) => {
      const code = Number(num);
      return Number.isFinite(code) && code > 0 && code < 0x10ffff ? String.fromCodePoint(code) : '';
    })
    .replace(/&amp;/g, '&');
}

function cleanSteamText(raw?: string | null): string {
  return String(raw ?? '')
    .replace(/\[\/?(?:h1|h2|h3|b|i|u|strike|spoiler|quote|code|list|\*|url[^\]]*)\]/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 600);
}

function mapVndbTagsToGenresThemes(tags: Array<{ name?: string; category?: string; rating?: number }> = []): {
  genres: string[];
  themes: string[];
} {
  const genreMap: Record<string, string> = {
    Action: 'Action',
    Adventure: 'Adventure',
    Comedy: 'Comedy',
    Drama: 'Drama',
    Fantasy: 'Fantasy',
    Horror: 'Horror',
    Mystery: 'Mystery',
    Psychological: 'Psychological',
    Romance: 'Romance',
    'Science Fiction': 'Sci-Fi',
    'Slice of Life': 'Slice of Life',
    Thriller: 'Thriller',
    Historical: 'Historical',
    'Crime Fiction': 'Mystery',
    Detective: 'Mystery',
    'Kinetic Novel': 'Drama',
  };
  const genres: string[] = [];
  const themes: string[] = [];
  const sorted = [...tags].sort((a, b) => Number(b?.rating ?? 0) - Number(a?.rating ?? 0));
  for (const t of sorted) {
    if (!t?.name || Number(t.rating ?? 0) < 1.8) continue;
    const g = genreMap[t.name];
    if (g && !genres.includes(g)) genres.push(g);
    else if (!themes.includes(t.name) && themes.length < 8) themes.push(t.name);
  }
  return { genres: genres.slice(0, 4), themes };
}

function mapVndbRow(r: any): StoredVisualNovel | null {
  if (!r?.id) return null;
  const id = String(r.id);
  const syn = cleanVndbDesc(r.description);
  const { genres, themes } = mapVndbTagsToGenresThemes(r.tags);
  const year = typeof r.released === 'string' && /^\d{4}/.test(r.released) ? Number(r.released.slice(0, 4)) : null;
  const lengthCode =
    Number.isInteger(Number(r.length)) && Number(r.length) >= 1 && Number(r.length) <= 5 ? Number(r.length) : 3;
  const voteCount = Number.isFinite(Number(r.votecount)) ? Math.max(0, Math.round(Number(r.votecount))) : 0;

  const coverSexual = Number(r?.image?.sexual ?? 0);
  const hasExplicitTag = Array.isArray(r.tags) && r.tags.some((t: any) => t?.category === 'ero' && Number(t?.rating ?? 0) >= 2.2);
  const nsfw = coverSexual >= 1.2 || hasExplicitTag;

  const allShots = (Array.isArray(r.screenshots) ? r.screenshots : []).filter((s: any) => s?.url);
  const safeShots = allShots.filter((s: any) => Number(s?.sexual ?? 0) < 1 && Number(s?.violence ?? 0) < 1.5);
  const chosenShots = (safeShots.length > 0 ? safeShots : nsfw ? allShots : []).slice(0, 6).map((s: any) => ({
    url: String(s.url),
    thumbnail: String(s.thumbnail || s.url),
  }));

  const imageUrl = String(r?.image?.url || '');
  // Landscape 16:9 CG preferred for Hero Spotlight & Horizontal Cards
  const heroImageUrl = chosenShots[0]?.url || imageUrl;

  const developers: string[] = Array.isArray(r.developers)
    ? [...new Set<string>(r.developers.map((d: any) => String(d?.name || '')).filter(Boolean))].slice(0, 3)
    : [];
  const olang = String(r.olang || 'ja');
  const hasVietnamese = Array.isArray(r.languages) && r.languages.includes('vi');

  let storeUrl: string | undefined;
  let steamAppId: number | null = null;
  if (Array.isArray(r.extlinks)) {
    for (const link of r.extlinks) {
      const url = String(link?.url || '');
      const sm = url.match(/store\.steampowered\.com\/app\/(\d+)/i);
      if (sm?.[1]) {
        steamAppId = Number(sm[1]);
        storeUrl = url;
        break;
      }
      if (!storeUrl && /itch\.io|jastusa\.com|mangagamer\.com|gog\.com/i.test(url)) {
        storeUrl = url;
      }
    }
  }

  return {
    id,
    title: String(r.title || 'Untitled VN'),
    titleOriginal: r.alttitle ? String(r.alttitle) : undefined,
    year,
    score: Number.isFinite(Number(r.rating)) ? Number((Number(r.rating) / 10).toFixed(2)) : null,
    voteCount,
    lengthCode,
    lengthLabel: LENGTH_LABELS[lengthCode] || 'Visual Novel',
    platforms: Array.isArray(r.platforms) ? r.platforms.slice(0, 5).map((p: string) => p.toUpperCase()) : ['WIN'],
    genres: genres.length ? genres : ['Drama'],
    themes,
    developers,
    olang,
    hasVietnamese,
    hook: extractPremiseHook(syn) || String(r.title || ''),
    synopsis: syn,
    imageUrl,
    heroImageUrl: heroImageUrl || (steamAppId ? steamHeader(steamAppId) : ''),
    screenshots: chosenShots,
    vndbUrl: `https://vndb.org/${id}`,
    steamAppId,
    storeUrl,
    nsfw,
  };
}

const VNDB_VN_FIELDS =
  'id, title, alttitle, released, rating, votecount, length, platforms, olang, languages, description, developers{name}, image{url, sexual}, screenshots{url, thumbnail, sexual, violence}, tags{name, category, rating}, extlinks{url, label}';

async function queryVndbSlice(
  spec: { filters: unknown[]; sort: string; page?: number; results: number },
  signal: AbortSignal
): Promise<any[]> {
  const res = await fetch(VNDB_VN_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    signal,
    body: JSON.stringify({
      filters: spec.filters,
      fields: VNDB_VN_FIELDS,
      sort: spec.sort,
      reverse: true,
      page: spec.page ?? 1,
      results: spec.results,
    }),
  });
  if (!res.ok) throw new Error(`VNDB HTTP ${res.status}`);
  const data = (await res.json()) as { results?: any[] };
  return Array.isArray(data?.results) ? data.results : [];
}

/**
 * Fetch a large, genuinely diverse catalog of real Visual Novels from VNDB Kana v2
 * across 10 complementary slices (Popular, Classics, Cult, Deep Niche, Recent 2020+, Short Indies,
 * OELVN/Non-JP, Vietnamese-translated, and deep pagination).
 */
export async function fetchDiverseVndbCatalog(options?: {
  timeoutMs?: number;
  deep?: boolean;
}): Promise<StoredVisualNovel[]> {
  const timeoutMs = options?.timeoutMs ?? 20000;
  const deep = options?.deep ?? false;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);

  const slices: Array<{ name: string; filters: unknown[]; sort: string; page?: number; results: number }> = [
    // 1. Flagship Japanese Top-Rated Classics
    { name: 'jp-top-1', filters: ['and', ['olang', '=', 'ja'], ['lang', '=', 'en'], ['votecount', '>=', 300]], sort: 'rating', page: 1, results: 100 },
    // 2. Most Popular / Most Voted across all genres
    { name: 'most-voted', filters: ['and', ['lang', '=', 'en'], ['votecount', '>=', 400]], sort: 'votecount', page: 1, results: 100 },
    // 3. Cult Mid-Tier Favorites (80..450 votes)
    { name: 'cult-mid', filters: ['and', ['lang', '=', 'en'], ['votecount', '>=', 80], ['votecount', '<=', 450], ['rating', '>=', 68]], sort: 'rating', page: 1, results: 100 },
    // 4. Deep Niche / Hidden Gems (15..100 votes)
    { name: 'deep-niche-1', filters: ['and', ['lang', '=', 'en'], ['votecount', '>=', 15], ['votecount', '<=', 100], ['rating', '>=', 66]], sort: 'rating', page: 1, results: 100 },
    // 5. Modern Era (2020-2026)
    { name: 'modern-2020s', filters: ['and', ['lang', '=', 'en'], ['released', '>=', '2020-01-01'], ['votecount', '>=', 20]], sort: 'rating', page: 1, results: 100 },
    // 6. Golden Classics (<= 2008)
    { name: 'classic-era', filters: ['and', ['lang', '=', 'en'], ['released', '<=', '2008-12-31'], ['votecount', '>=', 35]], sort: 'rating', page: 1, results: 80 },
    // 7. Short & Kinetic Indies (<10h)
    { name: 'short-indie', filters: ['and', ['lang', '=', 'en'], ['length', '<=', 2], ['votecount', '>=', 20], ['rating', '>=', 65]], sort: 'rating', page: 1, results: 90 },
    // 8. OELVN & Non-Japanese Indie VNs (Western, Chinese, Korean, itch.io-adjacent)
    { name: 'non-jp-indie', filters: ['and', ['olang', '!=', 'ja'], ['lang', '=', 'en'], ['votecount', '>=', 15]], sort: 'rating', page: 1, results: 90 },
    // 9. Visual Novels with Vietnamese translation
    { name: 'vietnamese-tl', filters: ['and', ['lang', '=', 'vi'], ['votecount', '>=', 10]], sort: 'rating', page: 1, results: 90 },
    // 10. Second page of Top-Rated English VNs for broad diversity
    { name: 'top-page-2', filters: ['and', ['lang', '=', 'en'], ['votecount', '>=', 100]], sort: 'rating', page: 2, results: 100 },
  ];

  if (deep) {
    slices.push(
      { name: 'deep-niche-2', filters: ['and', ['lang', '=', 'en'], ['votecount', '>=', 15], ['votecount', '<=', 100], ['rating', '>=', 65]], sort: 'rating', page: 2, results: 100 },
      { name: 'cult-page-2', filters: ['and', ['lang', '=', 'en'], ['votecount', '>=', 80], ['votecount', '<=', 450], ['rating', '>=', 66]], sort: 'rating', page: 2, results: 100 },
      { name: 'modern-page-2', filters: ['and', ['lang', '=', 'en'], ['released', '>=', '2020-01-01'], ['votecount', '>=', 15]], sort: 'rating', page: 2, results: 100 },
      { name: 'non-jp-page-2', filters: ['and', ['olang', '!=', 'ja'], ['lang', '=', 'en'], ['votecount', '>=', 10]], sort: 'rating', page: 2, results: 100 }
    );
  }

  try {
    const byId = new Map<string, StoredVisualNovel>();
    // Run in gentle batches of 3 to avoid overwhelming VNDB rate limits
    for (let i = 0; i < slices.length; i += 3) {
      const batch = slices.slice(i, i + 3);
      const settled = await Promise.allSettled(batch.map((s) => queryVndbSlice(s, ctrl.signal)));
      for (const res of settled) {
        if (res.status !== 'fulfilled') continue;
        for (const row of res.value) {
          const mapped = mapVndbRow(row);
          if (!mapped) continue;
          const prev = byId.get(mapped.id);
          if (!prev) {
            byId.set(mapped.id, mapped);
          } else if (mapped.hasVietnamese && !prev.hasVietnamese) {
            prev.hasVietnamese = true;
          }
        }
      }
    }
    const items = [...byId.values()];
    if (items.length === 0) throw new Error('VNDB trả về danh sách trống');
    return items;
  } finally {
    clearTimeout(timer);
  }
}

/** Resolve real Steam / itch.io links from VNDB /kana/release for a list of VN IDs. */
export async function enrichVndbReleaseLinks(
  vnIds: string[],
  timeoutMs = 10000
): Promise<Map<string, { steamAppId: number | null; storeUrl?: string }>> {
  const out = new Map<string, { steamAppId: number | null; storeUrl?: string }>();
  if (vnIds.length === 0) return out;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    for (let i = 0; i < vnIds.length; i += 20) {
      const chunk = vnIds.slice(i, i + 20);
      const vnOr = ['or', ...chunk.map((id) => ['vn', '=', ['id', '=', id]])];
      const res = await fetch(VNDB_RELEASE_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        signal: ctrl.signal,
        body: JSON.stringify({
          filters: ['and', vnOr, ['or', ['extlink', '=', 'steam'], ['extlink', '=', 'itch']]],
          fields: 'id, vns{id}, extlinks{url, name, id}',
          results: 100,
        }),
      });
      if (!res.ok) continue;
      const data = (await res.json()) as { results?: any[] };
      for (const rel of data.results ?? []) {
        const relVns: string[] = Array.isArray(rel?.vns) ? rel.vns.map((v: any) => String(v?.id || '')).filter(Boolean) : [];
        const links: Array<{ url?: string; name?: string; id?: string }> = Array.isArray(rel?.extlinks) ? rel.extlinks : [];
        let steamAppId: number | null = null;
        let storeUrl: string | undefined;
        for (const l of links) {
          if (l?.name === 'steam' && l?.id && /^\d+$/.test(String(l.id))) {
            steamAppId = Number(l.id);
            storeUrl = String(l.url || `https://store.steampowered.com/app/${steamAppId}/`);
            break;
          }
          if (!storeUrl && l?.name === 'itch' && l?.url) {
            storeUrl = String(l.url);
          }
        }
        if (!steamAppId && !storeUrl) continue;
        for (const vnId of relVns) {
          const cur = out.get(vnId);
          if (!cur || (!cur.steamAppId && steamAppId)) {
            out.set(vnId, { steamAppId: steamAppId ?? cur?.steamAppId ?? null, storeUrl: storeUrl || cur?.storeUrl });
          }
        }
      }
    }
  } catch {
    // Non-fatal enrichment
  } finally {
    clearTimeout(timer);
  }
  return out;
}

/** Upsert real VNDB Visual Novels into PostgreSQL `visual_novels` table. */
export async function upsertVisualNovels(db: pg.Pool, items: StoredVisualNovel[]): Promise<number> {
  if (items.length === 0) return 0;
  let count = 0;
  for (const vn of items) {
    await db.query(
      `INSERT INTO visual_novels(
        id, title, title_original, year, score, vote_count, length_code, length_label,
        platforms, genres, themes, developers, olang, has_vietnamese, hook, synopsis,
        image_url, hero_image_url, screenshots, vndb_url, steam_app_id, store_url, nsfw, updated_at
      ) VALUES(
        $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19::jsonb,$20,$21,$22,$23,NOW()
      )
      ON CONFLICT (id) DO UPDATE SET
        title=EXCLUDED.title,
        title_original=EXCLUDED.title_original,
        year=EXCLUDED.year,
        score=EXCLUDED.score,
        vote_count=EXCLUDED.vote_count,
        length_code=EXCLUDED.length_code,
        length_label=EXCLUDED.length_label,
        platforms=EXCLUDED.platforms,
        genres=EXCLUDED.genres,
        themes=EXCLUDED.themes,
        developers=EXCLUDED.developers,
        olang=EXCLUDED.olang,
        has_vietnamese=visual_novels.has_vietnamese OR EXCLUDED.has_vietnamese,
        hook=EXCLUDED.hook,
        synopsis=EXCLUDED.synopsis,
        image_url=EXCLUDED.image_url,
        hero_image_url=COALESCE(NULLIF(EXCLUDED.hero_image_url, ''), visual_novels.hero_image_url),
        screenshots=CASE WHEN jsonb_array_length(EXCLUDED.screenshots) > 0 THEN EXCLUDED.screenshots ELSE visual_novels.screenshots END,
        vndb_url=EXCLUDED.vndb_url,
        steam_app_id=COALESCE(EXCLUDED.steam_app_id, visual_novels.steam_app_id),
        store_url=COALESCE(NULLIF(EXCLUDED.store_url, ''), visual_novels.store_url),
        nsfw=EXCLUDED.nsfw,
        updated_at=NOW()`,
      [
        vn.id,
        vn.title,
        vn.titleOriginal ?? '',
        vn.year,
        vn.score,
        vn.voteCount,
        vn.lengthCode,
        vn.lengthLabel,
        vn.platforms,
        vn.genres,
        vn.themes,
        vn.developers,
        vn.olang,
        vn.hasVietnamese,
        vn.hook,
        vn.synopsis,
        vn.imageUrl,
        vn.heroImageUrl,
        JSON.stringify(vn.screenshots),
        vn.vndbUrl,
        vn.steamAppId,
        vn.storeUrl ?? '',
        vn.nsfw,
      ]
    );
    count++;
  }
  return count;
}

export async function loadVisualNovelsFromDb(db: pg.Pool, nsfwEnabled: boolean): Promise<StoredVisualNovel[]> {
  const r = await db.query(
    `SELECT id, title, title_original, year, score, vote_count, length_code, length_label,
            platforms, genres, themes, developers, olang, has_vietnamese, hook, synopsis,
            image_url, hero_image_url, screenshots, vndb_url, steam_app_id, store_url, nsfw
     FROM visual_novels
     WHERE ($1::boolean = true OR nsfw = false)
     ORDER BY vote_count DESC, score DESC NULLS LAST
     LIMIT 800`,
    [nsfwEnabled]
  );
  return r.rows.map((x: any) => ({
    id: String(x.id),
    title: String(x.title || ''),
    titleOriginal: x.title_original ? String(x.title_original) : undefined,
    year: x.year !== null && x.year !== undefined ? Number(x.year) : null,
    score: x.score !== null && x.score !== undefined ? Number(x.score) : null,
    voteCount: Number(x.vote_count ?? 0),
    lengthCode: Number(x.length_code ?? 3),
    lengthLabel: String(x.length_label || LENGTH_LABELS[Number(x.length_code ?? 3)] || 'Visual Novel'),
    platforms: Array.isArray(x.platforms) ? x.platforms.map(String) : ['WIN'],
    genres: Array.isArray(x.genres) ? x.genres.map(String) : [],
    themes: Array.isArray(x.themes) ? x.themes.map(String) : [],
    developers: Array.isArray(x.developers) ? x.developers.map(String) : [],
    olang: String(x.olang || 'ja'),
    hasVietnamese: Boolean(x.has_vietnamese),
    hook: String(x.hook || ''),
    synopsis: String(x.synopsis || ''),
    imageUrl: String(x.image_url || ''),
    heroImageUrl: String(x.hero_image_url || x.image_url || ''),
    screenshots: Array.isArray(x.screenshots) ? x.screenshots : [],
    vndbUrl: String(x.vndb_url || `https://vndb.org/${x.id}`),
    steamAppId: x.steam_app_id !== null && x.steam_app_id !== undefined ? Number(x.steam_app_id) : null,
    storeUrl: x.store_url ? String(x.store_url) : undefined,
    nsfw: Boolean(x.nsfw),
  }));
}

/**
 * Pure parser for real VNDB player review pages (`https://vndb.org/<vnId>/reviews`).
 * Extracts genuine player-written reviews, scores, dates, helpfulness points, and VNDB permalinks.
 */
export function parseVndbReviewsHtml(
  html: string,
  vnId: string,
  limit = 25
): { reviews: PlayReview[]; totalAvailable: number } {
  const totalMatch = html.match(/All\s*\((\d+)\)/i);
  const totalAvailable = totalMatch ? Number(totalMatch[1]) : 0;

  const articles = [...html.matchAll(/<article>([\s\S]*?)<\/article>/gi)];
  const reviews: PlayReview[] = [];

  for (const m of articles) {
    const body = m[1];
    const headerMatch = body.match(
      /<span>(Short|Medium|Long)\s+by\s+<a\s+href="\/(u\d+)"[^>]*>([\s\S]*?)<\/a>\s+on\s+(\d{4}-\d{2}-\d{2})<\/span>/i
    );
    if (!headerMatch) continue;

    const reviewLength = headerMatch[1] as 'Short' | 'Medium' | 'Long';
    const author = decodeHtmlEntities(headerMatch[3].replace(/<[^>]+>/g, '').trim()) || headerMatch[2];
    const createdAt = headerMatch[4];

    const scoreMatch = body.match(/<span>(\d+(?:\.\d+)?)\/10<\/span>/i);
    const score10 = scoreMatch ? Number(scoreMatch[1]) : null;
    const score100 = score10 !== null && Number.isFinite(score10) ? Math.max(1, Math.min(100, Math.round(score10 * 10))) : 75;

    const idMatch = body.match(/href="\/(?:report\/)?(w\d+)(?:#[^"]*)?"/i);
    const wId = idMatch?.[1] ?? `r${reviews.length + 1}`;
    const sourceUrl = `https://vndb.org/${wId}`;

    const pointsMatch = body.match(/<small>\s*(-?\d+)\s+points?<\/small>/i);
    const helpfulCount = pointsMatch ? Number(pointsMatch[1]) : undefined;

    // Extract the review text block (after the report link inside the 3rd <div>)
    const contentMatch = body.match(/<a\s+href="\/report\/w\d+">report<\/a>(?:&gt;|>)<\/span>([\s\S]*?)<\/div>/i);
    if (!contentMatch) continue;

    const rawHtmlContent = contentMatch[1];
    const hasSpoiler = /class="[^"]*spoiler[^"]*"|\[spoiler\]/i.test(rawHtmlContent);

    const cleaned = decodeHtmlEntities(
      rawHtmlContent
        .replace(/<a\s+href="\/w\d+#review"[^>]*>[\s\S]*?<\/a>/gi, '')
        .replace(/<br\s*\/?>/gi, '\n')
        .replace(/<\/p>/gi, '\n')
        .replace(/<[^>]+>/g, '')
    )
      .replace(/[ \t]+\n/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();

    if (cleaned.length < 15) continue;

    reviews.push({
      id: `vndb-${wId}`,
      vnId,
      author,
      recommended: score100 >= 70,
      score: score100,
      helpfulCount,
      reviewLength,
      sourceUrl,
      summary: cleaned.length > 900 ? `${cleaned.slice(0, 897)}…` : cleaned,
      hasSpoiler,
      source: 'VNDB',
      createdAt,
    });

    if (reviews.length >= limit) break;
  }

  return {
    reviews,
    totalAvailable: Math.max(totalAvailable, reviews.length),
  };
}

/** Fetch genuine player-written reviews from VNDB (`https://vndb.org/<vnId>/reviews`). */
export async function fetchVndbPlayerReviews(vnId: string): Promise<{ reviews: PlayReview[]; totalAvailable: number }> {
  if (!/^v\d+$/i.test(vnId)) return { reviews: [], totalAvailable: 0 };
  const cached = vndbReviewsMemCache.get(vnId);
  if (cached && Date.now() - cached.fetchedAt < REVIEW_CACHE_TTL_MS) {
    return { reviews: cached.reviews, totalAvailable: cached.totalAvailable };
  }

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 6500);
  try {
    const res = await fetch(`https://vndb.org/${encodeURIComponent(vnId)}/reviews`, {
      signal: ctrl.signal,
      headers: { 'User-Agent': 'AniMatch-PlayMatch/2.5', Accept: 'text/html' },
    });
    if (!res.ok) return { reviews: [], totalAvailable: 0 };
    const html = await res.text();
    const parsed = parseVndbReviewsHtml(html, vnId, 25);
    vndbReviewsMemCache.set(vnId, { fetchedAt: Date.now(), ...parsed });
    return parsed;
  } catch {
    return { reviews: [], totalAvailable: 0 };
  } finally {
    clearTimeout(timer);
  }
}

/** Optional live Steam WebAPI (2026 IUserReviewsService/GetAppReviews/v1) fetch — fails gracefully if ISP blocks Steam. */
export async function fetchSteamReviews(steamAppId: number, vnId: string): Promise<PlayReview[]> {
  if (!Number.isInteger(steamAppId) || steamAppId <= 0) return [];
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 2500);
  try {
    const params = new URLSearchParams({
      input_json: JSON.stringify({
        appid: steamAppId,
        filter: 1,
        languages: ['all'],
        purchase_type: 1,
        num_per_page: 10,
      }),
    });
    if (process.env.STEAM_WEB_API_KEY) params.set('key', process.env.STEAM_WEB_API_KEY);
    const res = await fetch(`${STEAM_REVIEWS_WEBAPI}?${params.toString()}`, {
      signal: ctrl.signal,
      headers: { Accept: 'application/json', 'User-Agent': 'AniMatch-PlayMatch/2.5' },
    });
    if (!res.ok) return [];
    const payload = (await res.json()) as { response?: { reviews?: any[] }; reviews?: any[] };
    const rows = Array.isArray(payload?.response?.reviews)
      ? payload.response.reviews
      : Array.isArray(payload?.reviews)
        ? payload.reviews
        : [];
    const mapped: PlayReview[] = [];
    for (const r of rows) {
      const summary = cleanSteamText(r?.review);
      if (summary.length < 15) continue;
      const mins = Number(r?.author?.playtime_forever ?? 0);
      const hours = mins > 0 ? Math.max(1, Math.round(mins / 60)) : null;
      const votedUp = Boolean(r?.voted_up);
      const ts = Number(r?.timestamp_created ?? 0);
      mapped.push({
        id: `steam-${r.recommendationid ?? mapped.length}`,
        vnId,
        author: `Steam Player`,
        recommended: votedUp,
        score: votedUp ? 90 : 40,
        hoursPlayed: hours,
        helpfulCount: Number.isFinite(Number(r?.votes_up)) ? Number(r.votes_up) : undefined,
        sourceUrl: `https://store.steampowered.com/app/${steamAppId}/#app_reviews_hash`,
        summary,
        source: 'Steam',
        createdAt: ts > 0 ? new Date(ts * 1000).toISOString().slice(0, 10) : undefined,
      });
      if (mapped.length >= 10) break;
    }
    return mapped;
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

export function summarizeRealReviews(reviews: PlayReview[]): PlayVnItem['reviewSummary'] {
  if (reviews.length === 0) {
    return { positiveRatio: null, totalCount: 0, highlights: [] };
  }
  const pos = reviews.filter((r) => r.recommended).length;
  const positiveRatio = Math.round((pos / reviews.length) * 100);
  const highlights = reviews
    .filter((r) => !r.hasSpoiler && r.summary.length >= 20)
    .slice(0, 2)
    .map((r) => {
      const firstLine = r.summary.split('\n')[0] || r.summary;
      return firstLine.length > 150 ? `${firstLine.slice(0, 147)}…` : firstLine;
    });
  return {
    positiveRatio,
    totalCount: reviews.length,
    highlights,
  };
}

/**
 * Retrieve 100% REAL player reviews for a VN:
 * 1) Local AniMatch community reviews (PostgreSQL)
 * 2) Real VNDB player reviews (cached in PostgreSQL `musubi_play_review_cache`, live fetched from vndb.org/<id>/reviews)
 * 3) Optional live Steam WebAPI reviews when steamAppId exists and Steam is reachable
 * ZERO fabricated or synthesized reviews.
 */
export async function getPlayItemReviews(input: {
  db?: pg.Pool | null;
  vnId: string;
  steamAppId?: number | null;
  localReviews?: PlayReview[];
}): Promise<{ reviews: PlayReview[]; totalAvailable: number; summary: PlayVnItem['reviewSummary'] }> {
  const local = input.localReviews ?? [];
  let externalReviews: PlayReview[] = [];
  let totalAvailable = 0;

  // Check PostgreSQL review cache first (24h TTL)
  if (input.db) {
    try {
      const cached = await input.db.query(
        `SELECT reviews, total_available, fetched_at FROM musubi_play_review_cache
         WHERE vn_id = $1 AND fetched_at > NOW() - INTERVAL '24 hours'`,
        [input.vnId]
      );
      if (cached.rowCount && Array.isArray(cached.rows[0].reviews)) {
        externalReviews = cached.rows[0].reviews as PlayReview[];
        totalAvailable = Number(cached.rows[0].total_available ?? externalReviews.length);
      }
    } catch {
      // Cache table unavailable; proceed live
    }
  }

  if (externalReviews.length === 0) {
    const [vndbRes, steamRes] = await Promise.all([
      fetchVndbPlayerReviews(input.vnId),
      input.steamAppId ? fetchSteamReviews(input.steamAppId, input.vnId) : Promise.resolve([]),
    ]);
    externalReviews = [...vndbRes.reviews, ...steamRes];
    totalAvailable = vndbRes.totalAvailable + steamRes.length;

    if (input.db && externalReviews.length > 0) {
      try {
        await input.db.query(
          `INSERT INTO musubi_play_review_cache(vn_id, reviews, total_available, fetched_at)
           VALUES($1, $2::jsonb, $3, NOW())
           ON CONFLICT (vn_id) DO UPDATE SET reviews = EXCLUDED.reviews, total_available = EXCLUDED.total_available, fetched_at = NOW()`,
          [input.vnId, JSON.stringify(externalReviews), totalAvailable]
        );
      } catch {}
    }
  }

  const merged = [...local, ...externalReviews];
  return {
    reviews: merged,
    totalAvailable: Math.max(totalAvailable + local.length, merged.length),
    summary: summarizeRealReviews(merged),
  };
}

/** Real public VNDB user labels lookup (`GET /kana/ulist_labels?user=u...`). */
export async function fetchVndbUserLabels(userId: string): Promise<Array<{ id: number; label: string; count: number }>> {
  const cleanUser = userId.trim().toLowerCase();
  if (!/^u\d+$/.test(cleanUser)) throw new Error('VNDB User ID phải có dạng u12345 (ví dụ: u168719).');
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 6000);
  try {
    const res = await fetch(`${VNDB_ULIST_LABELS_ENDPOINT}?user=${encodeURIComponent(cleanUser)}&fields=count`, {
      signal: ctrl.signal,
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) throw new Error(`Không tìm thấy VNDB user ${cleanUser} (HTTP ${res.status})`);
    const data = (await res.json()) as { labels?: Array<{ id: number; label: string; private?: boolean; count?: number }> };
    return (data.labels ?? [])
      .filter((l) => !l.private && Number(l.count ?? 0) > 0)
      .map((l) => ({ id: Number(l.id), label: String(l.label), count: Number(l.count ?? 0) }))
      .sort((a, b) => Number(b.id >= 10) - Number(a.id >= 10) || b.count - a.count);
  } finally {
    clearTimeout(timer);
  }
}

/** Real public VNDB user list items lookup (`POST /kana/ulist`) + fetches any missing VN metadata from VNDB. */
export async function fetchVndbUserShelfItems(
  userId: string,
  labelId: number
): Promise<{ itemIds: string[]; vns: StoredVisualNovel[] }> {
  const cleanUser = userId.trim().toLowerCase();
  if (!/^u\d+$/.test(cleanUser)) throw new Error('VNDB User ID không hợp lệ.');
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 9000);
  try {
    const res = await fetch(VNDB_ULIST_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      signal: ctrl.signal,
      body: JSON.stringify({
        user: cleanUser,
        filters: ['label', '=', labelId],
        fields: `id, vn{${VNDB_VN_FIELDS}}`,
        sort: 'vote',
        reverse: true,
        results: 40,
      }),
    });
    if (!res.ok) throw new Error(`VNDB ulist HTTP ${res.status}`);
    const data = (await res.json()) as { results?: Array<{ id?: string; vn?: any }> };
    const itemIds: string[] = [];
    const vns: StoredVisualNovel[] = [];
    for (const row of data.results ?? []) {
      const vnData = row?.vn ? mapVndbRow(row.vn) : null;
      if (vnData) {
        itemIds.push(vnData.id);
        vns.push(vnData);
      } else if (row?.id) {
        itemIds.push(String(row.id));
      }
    }
    return { itemIds: [...new Set(itemIds)], vns };
  } finally {
    clearTimeout(timer);
  }
}

export async function buildPlayBridge(input: {
  db?: pg.Pool | null;
  topGenres: string[];
  topThemes: string[];
  topVisual: string[];
  nsfwEnabled?: boolean;
  feedback: DomainFeedbackRow[];
  communityReviews?: PlayReview[];
  cachedReviewsByVn?: Map<string, PlayReview[]>;
  communityCollections?: PlayNicheCollection[];
  tuning?: Partial<PlayInteractiveTuning>;
}): Promise<PlayBridgeResponse> {
  const latest = new Map<string, DomainFeedbackRow>();
  for (const f of input.feedback) {
    latest.delete(f.itemId);
    latest.set(f.itemId, f);
  }
  const gW = new Map<string, number>(),
    lW = new Map<string, number>();
  const gC = new Map<string, number>(),
    lC = new Map<string, number>();
  const bump = (map: Map<string, number>, cnt: Map<string, number>, k: string, v: number) => {
    map.set(k, (map.get(k) ?? 0) + v);
    if (v > 0) cnt.set(k, (cnt.get(k) ?? 0) + 1);
  };
  let wants = 0,
    passes = 0,
    played = 0;
  const saved: PlayBridgeResponse['saved'] = [];
  const savedPositiveIds: string[] = [];
  const passedIds: string[] = [];

  for (const fb of latest.values()) {
    if (fb.action === 'want') {
      wants++;
      savedPositiveIds.push(fb.itemId);
    } else if (fb.action === 'pass') {
      passes++;
      passedIds.push(fb.itemId);
    } else {
      played++;
      savedPositiveIds.push(fb.itemId);
    }
    const delta = fb.action === 'want' ? 1.25 : fb.action === 'played' ? 0.8 : -0.9;
    for (const g of fb.tags) bump(gW, gC, g, delta);
    if (fb.meta?.lengthLabel) bump(lW, lC, fb.meta.lengthLabel, delta * 0.8);
    if (fb.action === 'want' || fb.action === 'played') {
      saved.unshift({
        id: fb.itemId,
        action: fb.action as PlayAction,
        title: fb.title,
        lengthLabel: fb.meta?.lengthLabel || 'Visual Novel',
        genres: fb.tags,
      });
    }
  }

  let source: PlayBridgeResponse['source'] = 'postgres';
  let warning: string | null = null;
  let rawItems: StoredVisualNovel[] = [];

  // 1. Prefer real persistent PostgreSQL `visual_novels` table
  if (input.db) {
    try {
      rawItems = await loadVisualNovelsFromDb(input.db, Boolean(input.nsfwEnabled));
    } catch {
      rawItems = [];
    }
  }

  // 2. If PostgreSQL catalog is empty / too small, hydrate live from VNDB multi-slice API & persist to DB
  if (rawItems.length < 40) {
    const nsfwKey = input.nsfwEnabled ? 'nsfw' : 'sfw';
    const memCached = vndbPoolMemCache.get(nsfwKey);
    if (memCached && Date.now() - memCached.fetchedAt < POOL_CACHE_TTL_MS && memCached.items.length >= 20) {
      source = 'cache';
      rawItems = memCached.items;
    } else {
      try {
        const fetched = await fetchDiverseVndbCatalog({ timeoutMs: 18000, deep: false });
        if (input.db) {
          await upsertVisualNovels(input.db, fetched).catch(() => {});
        }
        const filtered = input.nsfwEnabled ? fetched : fetched.filter((v) => !v.nsfw);
        vndbPoolMemCache.set(nsfwKey, { fetchedAt: Date.now(), items: filtered });
        rawItems = filtered;
        source = 'vndb';
      } catch (err) {
        if (rawItems.length === 0) {
          source = 'empty';
          warning = `Không thể kết nối VNDB API (${err instanceof Error ? err.message : String(err)}) và bảng visual_novels chưa có dữ liệu. Chạy "npm run vn:import" khi có mạng để nạp thư viện VN thật.`;
        } else {
          warning = `Không thể đồng bộ mới từ VNDB — đang hiển thị ${rawItems.length} Visual Novel thật đã lưu trong PostgreSQL.`;
        }
      }
    }
  }

  // Merge ONLY real reviews (local community DB reviews + cached real VNDB/Steam reviews). Zero synthesized reviews.
  const realReviewsByVn = new Map<string, PlayReview[]>();
  for (const rev of input.communityReviews ?? []) {
    const list = realReviewsByVn.get(rev.vnId) ?? [];
    list.push(rev);
    realReviewsByVn.set(rev.vnId, list);
  }
  if (input.cachedReviewsByVn) {
    for (const [vnId, list] of input.cachedReviewsByVn.entries()) {
      const cur = realReviewsByVn.get(vnId) ?? [];
      realReviewsByVn.set(vnId, [...cur, ...list]);
    }
  }

  const baseItems: PlayVnItem[] = rawItems.map((item) => {
    const cachedTrailerId = playTrailerCache.get(item.id) ?? null;
    const reviews = realReviewsByVn.get(item.id) ?? [];
    const popularityTier: PlayVnItem['popularityTier'] =
      item.voteCount >= 1200 ? 'mainstream' : item.voteCount >= 260 ? 'cult' : 'niche';
    return {
      ...item,
      trailerYoutubeId: cachedTrailerId,
      trailerEmbedUrl: cachedTrailerId ? `https://www.youtube-nocookie.com/embed/${cachedTrailerId}?rel=0` : null,
      trailerSearchUrl: buildPlayTrailerSearchUrl(item.title),
      matchScore: 75,
      matchedTags: [],
      explanation: '',
      popularityTier,
      reviews,
      reviewSummary: summarizeRealReviews(reviews),
      collectionIds: [],
    };
  });

  // ONLY real collections (from PostgreSQL `musubi_play_collections`: user-created or imported from real VNDB user lists).
  // ZERO fake/fabricated curated shelves.
  const realCollections: PlayNicheCollection[] = [...(input.communityCollections ?? [])];

  const { items: rankedItems, collections: rankedCollections } = scorePlayInteractive(
    baseItems,
    realCollections,
    {
      topGenres: input.topGenres,
      topThemes: input.topThemes,
      savedPositiveIds,
      passedIds,
      feedbackTagWeights: Object.fromEntries(gW.entries()),
      feedbackLengthWeights: Object.fromEntries(lW.entries()),
    },
    input.tuning
  );

  const deck = rankedItems.filter((x) => !latest.has(x.id));
  const toAxes = (m: Map<string, number>, c: Map<string, number>, limit: number): YomiRadarAxis[] =>
    [...m.entries()]
      .filter(([, v]) => v > 0.05)
      .map(([name, score]) => ({ name, score: Number(score.toFixed(2)), count: c.get(name) ?? 0 }))
      .sort((a, b) => b.score - a.score)
      .slice(0, limit);

  const catalogStats = {
    totalCount: rankedItems.length,
    mainstreamCount: rankedItems.filter((x) => x.popularityTier === 'mainstream').length,
    cultCount: rankedItems.filter((x) => x.popularityTier === 'cult').length,
    nicheCount: rankedItems.filter((x) => x.popularityTier === 'niche').length,
    vietnameseCount: rankedItems.filter((x) => x.hasVietnamese).length,
    indieNonJpCount: rankedItems.filter((x) => x.olang && x.olang !== 'ja').length,
  };

  return {
    source,
    warning,
    catalogStats,
    dna: {
      topGenres: input.topGenres.slice(0, 6),
      topThemes: input.topThemes.slice(0, 6),
      topVisual: input.topVisual.slice(0, 5),
    },
    feedbackStats: { wants, passes, played, total: input.feedback.length },
    radar: {
      genres: toAxes(gW, gC, 8),
      themes: [],
      lengths: toAxes(lW, lC, 5),
    },
    deck,
    allItems: rankedItems,
    saved,
    collections: rankedCollections,
    tuningDefaults: DEFAULT_PLAY_TUNING,
  };
}

const VOICED_LABELS: Record<number, string> = {
  1: 'Không lồng tiếng (Not voiced)',
  2: 'Chỉ lồng tiếng cảnh 18+',
  3: 'Lồng tiếng một phần (Partially voiced)',
  4: 'Lồng tiếng toàn bộ (Fully voiced)',
};

const RELATION_LABELS: Record<string, string> = {
  seq: 'Sequel',
  preq: 'Prequel',
  set: 'Same setting',
  alt: 'Alternative version',
  char: 'Shares characters',
  side: 'Side story',
  par: 'Parent story',
  ser: 'Same series',
  fan: 'Fandisc',
  orig: 'Original game',
};

const STAFF_ROLE_LABELS: Record<string, string> = {
  scenario: 'Scenario / Writer',
  director: 'Director',
  chardesign: 'Character Design',
  art: 'Artist',
  music: 'Composer / Music',
  songs: 'Vocals / Theme Songs',
  translator: 'Translator',
  editor: 'Editor',
  qa: 'QA',
  staff: 'Staff',
};

const STEAM_DECK_LABELS: Record<number, string> = {
  1: 'Unsupported',
  2: 'Playable',
  3: 'Verified',
};

const detailMemCache = new Map<string, { fetchedAt: number; payload: Omit<PlayVnDetail, 'reviews' | 'totalAvailableReviews' | 'reviewSummary'> }>();
const DETAIL_CACHE_TTL_MS = 20 * 60 * 1000;

/** Pure parser for Steam `pc_requirements.minimum` / `pc_requirements.recommended` HTML. */
export function parseSteamRequirementsHtml(rawHtml?: string | null): PlaySystemSpecLines | null {
  if (!rawHtml || typeof rawHtml !== 'string') return null;
  const normalized = rawHtml
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/li>/gi, '\n')
    .replace(/<\/p>/gi, '\n')
    .replace(/<li[^>]*>/gi, '')
    .replace(/<[^>]+>/g, '');
  const lines = decodeHtmlEntities(normalized)
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter((l) => l.length > 1 && !/^(minimum|recommended):?$/i.test(l));

  if (lines.length === 0) return null;

  const spec: PlaySystemSpecLines = { rawLines: lines };
  for (const line of lines) {
    const m = line.match(/^([^:]{2,30}):\s*(.+)$/);
    if (!m) continue;
    const key = m[1].toLowerCase().trim();
    const val = m[2].trim();
    if (!val) continue;
    if (/^os\b|operating system/.test(key)) spec.os = val;
    else if (/processor|cpu/.test(key)) spec.processor = val;
    else if (/memory|ram/.test(key)) spec.memory = val;
    else if (/graphics|gpu|video/.test(key)) spec.graphics = val;
    else if (/directx/.test(key)) spec.directx = val;
    else if (/storage|hard drive|disk/.test(key)) spec.storage = val;
    else if (/sound|audio/.test(key)) spec.sound = val;
    else if (/additional|notes/.test(key)) spec.notes = val;
  }
  return spec;
}

async function fetchSteamStoreDetails(steamAppId: number): Promise<{
  minimum: PlaySystemSpecLines | null;
  recommended: PlaySystemSpecLines | null;
  developers: string[];
  publishers: string[];
  screenshots: Array<{ url: string; thumbnail: string }>;
} | null> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 2600);
  try {
    const res = await fetch(
      `https://store.steampowered.com/api/appdetails?appids=${encodeURIComponent(String(steamAppId))}&l=english`,
      { signal: ctrl.signal, headers: { Accept: 'application/json', 'User-Agent': 'AniMatch-PlayMatch/2.5' } }
    );
    if (!res.ok) return null;
    const json = (await res.json()) as Record<string, { success?: boolean; data?: any }>;
    const entry = json?.[String(steamAppId)];
    if (!entry?.success || !entry.data) return null;
    const d = entry.data;
    const pcReq = d.pc_requirements && typeof d.pc_requirements === 'object' ? d.pc_requirements : {};
    const minimum = parseSteamRequirementsHtml(pcReq.minimum);
    const recommended = parseSteamRequirementsHtml(pcReq.recommended);
    const screenshots = (Array.isArray(d.screenshots) ? d.screenshots : [])
      .slice(0, 12)
      .filter((s: any) => s?.path_full)
      .map((s: any) => ({ url: String(s.path_full), thumbnail: String(s.path_thumbnail || s.path_full) }));
    return {
      minimum,
      recommended,
      developers: Array.isArray(d.developers) ? d.developers.map(String).filter(Boolean) : [],
      publishers: Array.isArray(d.publishers) ? d.publishers.map(String).filter(Boolean) : [],
      screenshots,
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchSteamCmdMetadata(steamAppId: number): Promise<{
  developers: string[];
  publishers: string[];
  franchise: string | null;
  installSizeGb: number | null;
  osList: string[];
  controllerSupport: string | null;
  steamDeckStatus: string | null;
  steamReviewPercent: number | null;
} | null> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 3500);
  try {
    const res = await fetch(`https://api.steamcmd.net/v1/info/${encodeURIComponent(String(steamAppId))}`, {
      signal: ctrl.signal,
      headers: { Accept: 'application/json', 'User-Agent': 'AniMatch-PlayMatch/2.5' },
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { data?: Record<string, any> };
    const app = json?.data?.[String(steamAppId)];
    if (!app || typeof app !== 'object') return null;

    const common = app.common ?? {};
    const extended = app.extended ?? {};
    const developers = new Set<string>();
    const publishers = new Set<string>();
    let franchise: string | null = null;

    if (extended.developer) developers.add(String(extended.developer));
    if (extended.publisher) publishers.add(String(extended.publisher));

    if (common.associations && typeof common.associations === 'object') {
      for (const assoc of Object.values(common.associations) as any[]) {
        if (!assoc?.name) continue;
        if (assoc.type === 'developer') developers.add(String(assoc.name));
        else if (assoc.type === 'publisher') publishers.add(String(assoc.name));
        else if (assoc.type === 'franchise' && !franchise) franchise = String(assoc.name);
      }
    }

    const osSet = new Set<string>();
    if (typeof common.oslist === 'string') {
      for (const o of common.oslist.split(',')) {
        const clean = o.trim().toLowerCase();
        if (clean === 'windows') osSet.add('Windows');
        else if (clean === 'macos') osSet.add('macOS');
        else if (clean === 'linux') osSet.add('Linux');
      }
    }

    let maxBytes = 0;
    if (app.depots && typeof app.depots === 'object') {
      for (const depot of Object.values(app.depots) as any[]) {
        const os = String(depot?.config?.oslist || '').toLowerCase();
        if (os.includes('windows')) osSet.add('Windows');
        if (os.includes('macos')) osSet.add('macOS');
        if (os.includes('linux')) osSet.add('Linux');
        const sizeNum = Number(depot?.manifests?.public?.size ?? 0);
        if (Number.isFinite(sizeNum) && sizeNum > maxBytes) maxBytes = sizeNum;
      }
    }

    const installSizeGb = maxBytes > 0 ? Number((maxBytes / (1024 * 1024 * 1024)).toFixed(2)) : null;
    const ctrlSupportRaw = typeof common.controller_support === 'string' ? common.controller_support.trim() : '';
    const controllerSupport = ctrlSupportRaw
      ? ctrlSupportRaw === 'full'
        ? 'Full Controller Support'
        : ctrlSupportRaw === 'partial'
          ? 'Partial Controller Support'
          : ctrlSupportRaw
      : null;

    const deckCat = Number(common.steam_deck_compatibility?.category ?? 0);
    const steamDeckStatus = STEAM_DECK_LABELS[deckCat] ?? null;

    const reviewPct = Number(common.review_percentage ?? NaN);
    const steamReviewPercent = Number.isFinite(reviewPct) && reviewPct > 0 ? Math.round(reviewPct) : null;

    return {
      developers: [...developers],
      publishers: [...publishers],
      franchise,
      installSizeGb,
      osList: [...osSet],
      controllerSupport,
      steamDeckStatus,
      steamReviewPercent,
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Load 100% REAL detailed Visual Novel dossier:
 * - VNDB `/kana/vn` (full screenshots gallery, synopsis, playtime minutes, staff, relations, tags, languages, extlinks)
 * - VNDB `/kana/release` (publishers, developers, engines, voiced level, min age, freeware, official releases, Steam/itch.io links)
 * - Steam Store `appdetails` (official minimum & recommended PC specs when reachable)
 * - SteamCMD `api.steamcmd.net` (verified install size GB, OS, controller, Steam Deck, Steam publisher/franchise)
 * - Real Player Reviews (PostgreSQL Community + VNDB `/reviews` + optional Steam WebAPI)
 */
export async function fetchPlayVnDetail(input: {
  db?: pg.Pool | null;
  vnId: string;
  steamAppId?: number | null;
  nsfwEnabled?: boolean;
  localReviews?: PlayReview[];
}): Promise<PlayVnDetail | null> {
  const vnId = input.vnId.trim();
  if (!/^v\d+$/i.test(vnId)) return null;

  const cacheKey = `${vnId}:${input.nsfwEnabled ? 'nsfw' : 'sfw'}`;
  const cached = detailMemCache.get(cacheKey);
  let baseDetail = cached && Date.now() - cached.fetchedAt < DETAIL_CACHE_TTL_MS ? cached.payload : null;

  if (!baseDetail) {
    // Load stored DB row first as fallback base
    let dbRow: StoredVisualNovel | null = null;
    if (input.db) {
      try {
        const r = await input.db.query(
          `SELECT id, title, title_original, year, score, vote_count, length_code, length_label,
                  platforms, genres, themes, developers, olang, has_vietnamese, hook, synopsis,
                  image_url, hero_image_url, screenshots, vndb_url, steam_app_id, store_url, nsfw
           FROM visual_novels WHERE id = $1`,
          [vnId]
        );
        if (r.rowCount) {
          const x = r.rows[0];
          dbRow = {
            id: String(x.id),
            title: String(x.title || ''),
            titleOriginal: x.title_original ? String(x.title_original) : undefined,
            year: x.year !== null && x.year !== undefined ? Number(x.year) : null,
            score: x.score !== null && x.score !== undefined ? Number(x.score) : null,
            voteCount: Number(x.vote_count ?? 0),
            lengthCode: Number(x.length_code ?? 3),
            lengthLabel: String(x.length_label || LENGTH_LABELS[Number(x.length_code ?? 3)] || 'Visual Novel'),
            platforms: Array.isArray(x.platforms) ? x.platforms.map(String) : ['WIN'],
            genres: Array.isArray(x.genres) ? x.genres.map(String) : [],
            themes: Array.isArray(x.themes) ? x.themes.map(String) : [],
            developers: Array.isArray(x.developers) ? x.developers.map(String) : [],
            olang: String(x.olang || 'ja'),
            hasVietnamese: Boolean(x.has_vietnamese),
            hook: String(x.hook || ''),
            synopsis: String(x.synopsis || ''),
            imageUrl: String(x.image_url || ''),
            heroImageUrl: String(x.hero_image_url || x.image_url || ''),
            screenshots: Array.isArray(x.screenshots) ? x.screenshots : [],
            vndbUrl: String(x.vndb_url || `https://vndb.org/${vnId}`),
            steamAppId: x.steam_app_id !== null && x.steam_app_id !== undefined ? Number(x.steam_app_id) : null,
            storeUrl: x.store_url ? String(x.store_url) : undefined,
            nsfw: Boolean(x.nsfw),
          };
        }
      } catch {}
    }

    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 8500);
    let vnData: any = null;
    let relRows: any[] = [];
    try {
      const [vnRes, relRes] = await Promise.all([
        fetch(VNDB_VN_ENDPOINT, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          signal: ctrl.signal,
          body: JSON.stringify({
            filters: ['id', '=', vnId],
            fields:
              'id, title, alttitle, aliases, released, length, length_minutes, length_votes, rating, votecount, platforms, languages, olang, description, developers{name, original}, staff{role, note, name, original}, relations{id, title, relation, relation_official}, image{url, sexual}, screenshots{url, thumbnail, sexual, violence}, tags{name, category, rating, spoiler}, extlinks{url, label}',
          }),
        }).then((r) => (r.ok ? r.json() : null)),
        fetch(VNDB_RELEASE_ENDPOINT, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          signal: ctrl.signal,
          body: JSON.stringify({
            filters: ['and', ['vn', '=', ['id', '=', vnId]], ['official', '=', 1]],
            fields:
              'id, title, released, platforms, languages{lang, title}, voiced, engine, minage, freeware, producers{developer, publisher, name, original}, extlinks{url, label, name, id}',
            sort: 'released',
            results: 25,
          }),
        }).then((r) => (r.ok ? r.json() : null)),
      ]);
      vnData = (vnRes as { results?: any[] } | null)?.results?.[0] ?? null;
      relRows = Array.isArray((relRes as { results?: any[] } | null)?.results)
        ? ((relRes as { results: any[] }).results)
        : [];
    } catch {
      // Fall back to DB row if VNDB is momentarily unreachable
    } finally {
      clearTimeout(timer);
    }

    if (!vnData && !dbRow) return null;

    const developersSet = new Set<string>(dbRow?.developers ?? []);
    const publishersSet = new Set<string>();
    const enginesSet = new Set<string>();
    let bestVoiced = 0;
    let minAge: number | null = null;
    let freeware = false;
    let resolvedSteamAppId: number | null = input.steamAppId ?? dbRow?.steamAppId ?? null;
    let resolvedStoreUrl: string | undefined = dbRow?.storeUrl;

    if (Array.isArray(vnData?.developers)) {
      for (const d of vnData.developers) {
        if (d?.name) developersSet.add(String(d.name));
      }
    }

    const releases: PlayVnRelease[] = [];
    for (const rel of relRows) {
      const relDevs: string[] = [];
      const relPubs: string[] = [];
      for (const p of Array.isArray(rel.producers) ? rel.producers : []) {
        if (!p?.name) continue;
        const name = String(p.name);
        if (p.developer) {
          developersSet.add(name);
          if (!relDevs.includes(name)) relDevs.push(name);
        }
        if (p.publisher) {
          publishersSet.add(name);
          if (!relPubs.includes(name)) relPubs.push(name);
        }
      }
      if (rel.engine) enginesSet.add(String(rel.engine));
      if (Number(rel.voiced ?? 0) > bestVoiced) bestVoiced = Number(rel.voiced);
      if (rel.minage !== null && rel.minage !== undefined && Number.isFinite(Number(rel.minage))) {
        const age = Number(rel.minage);
        minAge = minAge === null ? age : Math.max(minAge, age);
      }
      if (rel.freeware) freeware = true;

      let relStoreUrl: string | undefined;
      for (const l of Array.isArray(rel.extlinks) ? rel.extlinks : []) {
        if (l?.name === 'steam' && l?.id && /^\d+$/.test(String(l.id))) {
          if (!resolvedSteamAppId) resolvedSteamAppId = Number(l.id);
          relStoreUrl = String(l.url || `https://store.steampowered.com/app/${l.id}/`);
          if (!resolvedStoreUrl) resolvedStoreUrl = relStoreUrl;
        } else if (!relStoreUrl && /itch|gog|jast|mangagamer|dlsite|dmm/i.test(String(l?.name || ''))) {
          relStoreUrl = String(l.url || '');
          if (!resolvedStoreUrl && relStoreUrl) resolvedStoreUrl = relStoreUrl;
        }
      }

      releases.push({
        id: String(rel.id),
        title: String(rel.title || ''),
        released: rel.released ? String(rel.released) : null,
        platforms: Array.isArray(rel.platforms) ? rel.platforms.map((p: string) => p.toUpperCase()) : [],
        languages: Array.isArray(rel.languages) ? [...new Set<string>(rel.languages.map((x: any) => String(x?.lang || '')).filter(Boolean))] : [],
        voiced: VOICED_LABELS[Number(rel.voiced)] ?? null,
        engine: rel.engine ? String(rel.engine) : null,
        minAge: rel.minage !== null && rel.minage !== undefined ? Number(rel.minage) : null,
        freeware: Boolean(rel.freeware),
        developers: relDevs,
        publishers: relPubs,
        storeUrl: relStoreUrl,
      });
    }

    // Fetch real Steam Store specs & SteamCMD technical metadata in parallel when steamAppId is known
    const [steamStore, steamCmd] = resolvedSteamAppId
      ? await Promise.all([fetchSteamStoreDetails(resolvedSteamAppId), fetchSteamCmdMetadata(resolvedSteamAppId)])
      : [null, null];

    if (steamStore) {
      for (const d of steamStore.developers) developersSet.add(d);
      for (const p of steamStore.publishers) publishersSet.add(p);
    }
    if (steamCmd) {
      for (const d of steamCmd.developers) developersSet.add(d);
      for (const p of steamCmd.publishers) publishersSet.add(p);
    }

    // Build full screenshot gallery (VNDB all safe screenshots + Steam store screenshots if any)
    const rawShots = Array.isArray(vnData?.screenshots) ? vnData.screenshots : dbRow?.screenshots ?? [];
    const gallery: Array<{ url: string; thumbnail: string }> = [];
    const seenShot = new Set<string>();
    for (const s of rawShots) {
      if (!s?.url) continue;
      if (!input.nsfwEnabled && (Number(s?.sexual ?? 0) >= 1 || Number(s?.violence ?? 0) >= 1.5)) continue;
      const url = String(s.url);
      if (seenShot.has(url)) continue;
      seenShot.add(url);
      gallery.push({ url, thumbnail: String(s.thumbnail || url) });
    }
    if (steamStore?.screenshots) {
      for (const s of steamStore.screenshots) {
        if (seenShot.has(s.url)) continue;
        seenShot.add(s.url);
        gallery.push(s);
      }
    }

    const imageUrl = String(vnData?.image?.url || dbRow?.imageUrl || '');
    const heroImageUrl = gallery[0]?.url || dbRow?.heroImageUrl || imageUrl;

    // Staff (deduplicate by name + role, prioritize Scenario/Director/Character Design/Art/Music)
    const roleOrder = ['director', 'scenario', 'chardesign', 'art', 'music', 'songs', 'staff'];
    const staffSeen = new Set<string>();
    const staff: PlayVnStaffMember[] = (Array.isArray(vnData?.staff) ? vnData.staff : [])
      .filter((s: any) => s?.name && roleOrder.includes(String(s.role)))
      .sort((a: any, b: any) => roleOrder.indexOf(String(a.role)) - roleOrder.indexOf(String(b.role)))
      .reduce((acc: PlayVnStaffMember[], s: any) => {
        const key = `${s.name}:${s.role}`;
        if (staffSeen.has(key) || acc.length >= 18) return acc;
        staffSeen.add(key);
        acc.push({
          name: String(s.name),
          original: s.original ? String(s.original) : undefined,
          role: STAFF_ROLE_LABELS[String(s.role)] ?? String(s.role),
          note: s.note ? String(s.note) : null,
        });
        return acc;
      }, []);

    // Relations (Prequel, Sequel, Side story, Fan disc...)
    const relations: PlayVnRelation[] = (Array.isArray(vnData?.relations) ? vnData.relations : [])
      .filter((r: any) => r?.id && r?.title)
      .slice(0, 14)
      .map((r: any) => ({
        id: String(r.id),
        title: String(r.title),
        relation: RELATION_LABELS[String(r.relation)] ?? String(r.relation || 'Related'),
        official: Boolean(r.relation_official),
      }));

    // Tags (filter ero unless NSFW enabled)
    const tags = (Array.isArray(vnData?.tags) ? vnData.tags : [])
      .filter((t: any) => t?.name && Number(t.rating ?? 0) >= 1.5 && (input.nsfwEnabled || t.category !== 'ero'))
      .sort((a: any, b: any) => Number(b.rating ?? 0) - Number(a.rating ?? 0))
      .slice(0, 28)
      .map((t: any) => ({
        name: String(t.name),
        category: String(t.category || 'cont'),
        rating: Number(Number(t.rating ?? 0).toFixed(1)),
        spoiler: Number(t.spoiler ?? 0),
      }));

    const extlinks = (Array.isArray(vnData?.extlinks) ? vnData.extlinks : [])
      .filter((l: any) => l?.url && l?.label)
      .slice(0, 8)
      .map((l: any) => ({ label: String(l.label), url: String(l.url) }));

    const lengthCode = Number(vnData?.length ?? dbRow?.lengthCode ?? 3);
    const platforms = Array.isArray(vnData?.platforms)
      ? vnData.platforms.map((p: string) => p.toUpperCase())
      : dbRow?.platforms ?? ['WIN'];
    const languages = Array.isArray(vnData?.languages)
      ? vnData.languages.map((l: string) => l.toUpperCase())
      : [];

    const osList =
      steamCmd && steamCmd.osList.length > 0
        ? steamCmd.osList
        : platforms
            .map((p: string) => (p === 'WIN' ? 'Windows' : p === 'MAC' ? 'macOS' : p === 'LIN' ? 'Linux' : null))
            .filter((x: string | null): x is string => Boolean(x));

    const hasSteamSpecs = Boolean(steamStore?.minimum || steamStore?.recommended);
    const sysSource: PlayVnDetail['systemRequirements']['source'] = hasSteamSpecs
      ? 'steam-store'
      : steamCmd
        ? 'steamcmd+vndb'
        : 'vndb-only';

    const specNote = hasSteamSpecs
      ? null
      : resolvedSteamAppId
        ? 'Steam Store hiện không phản hồi trực tiếp cấu hình CPU/RAM/GPU từ mạng hiện tại — đang hiển thị dung lượng cài đặt & thông số hệ thống thật từ SteamCMD + VNDB Releases.'
        : 'Tác phẩm này chưa có trang Steam PC chính thức trên VNDB Releases — đang hiển thị thông số kỹ thuật thật (Engine, Nền tảng, Lồng tiếng) từ VNDB.';

    baseDetail = {
      id: vnId,
      title: String(vnData?.title || dbRow?.title || vnId),
      titleOriginal: vnData?.alttitle ? String(vnData.alttitle) : dbRow?.titleOriginal,
      aliases: Array.isArray(vnData?.aliases) ? vnData.aliases.map(String).filter(Boolean).slice(0, 6) : [],
      released: vnData?.released ? String(vnData.released) : dbRow?.year ? String(dbRow.year) : null,
      year:
        typeof vnData?.released === 'string' && /^\d{4}/.test(vnData.released)
          ? Number(vnData.released.slice(0, 4))
          : dbRow?.year ?? null,
      score: Number.isFinite(Number(vnData?.rating))
        ? Number((Number(vnData.rating) / 10).toFixed(2))
        : dbRow?.score ?? null,
      voteCount: Number.isFinite(Number(vnData?.votecount)) ? Number(vnData.votecount) : dbRow?.voteCount ?? 0,
      lengthLabel: LENGTH_LABELS[lengthCode] || dbRow?.lengthLabel || 'Visual Novel',
      lengthMinutes: Number.isFinite(Number(vnData?.length_minutes)) ? Number(vnData.length_minutes) : null,
      lengthVotes: Number.isFinite(Number(vnData?.length_votes)) ? Number(vnData.length_votes) : 0,
      olang: String(vnData?.olang || dbRow?.olang || 'ja').toUpperCase(),
      languages,
      platforms,
      synopsis: vnData?.description ? cleanVndbDesc(vnData.description) : dbRow?.synopsis ?? '',
      imageUrl,
      heroImageUrl,
      screenshots: gallery,
      developers: [...developersSet],
      publishers: [...publishersSet],
      franchise: steamCmd?.franchise ?? null,
      engines: [...enginesSet],
      voicedLabel: VOICED_LABELS[bestVoiced] ?? null,
      minAge,
      freeware,
      staff,
      relations,
      tags,
      releases: releases.slice(0, 12),
      extlinks,
      vndbUrl: `https://vndb.org/${vnId}`,
      steamAppId: resolvedSteamAppId,
      storeUrl: resolvedStoreUrl,
      systemRequirements: {
        source: sysSource,
        minimum: steamStore?.minimum ?? null,
        recommended: steamStore?.recommended ?? null,
        installSizeGb: steamCmd?.installSizeGb ?? null,
        osList,
        controllerSupport: steamCmd?.controllerSupport ?? null,
        steamDeckStatus: steamCmd?.steamDeckStatus ?? null,
        steamReviewPercent: steamCmd?.steamReviewPercent ?? null,
        note: specNote,
      },
    };

    detailMemCache.set(cacheKey, { fetchedAt: Date.now(), payload: baseDetail });
  }

  const reviewPayload = await getPlayItemReviews({
    db: input.db,
    vnId,
    steamAppId: baseDetail.steamAppId,
    localReviews: input.localReviews,
  });

  return {
    ...baseDetail,
    reviews: reviewPayload.reviews,
    totalAvailableReviews: reviewPayload.totalAvailable,
    reviewSummary: reviewPayload.summary,
  };
}
