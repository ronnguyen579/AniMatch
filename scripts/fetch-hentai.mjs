#!/usr/bin/env node
/**
 * Fetch Hentai / Erotica anime metadata from Jikan API v4 (with IPv4 + AniList GraphQL fallback)
 * into a CSV compatible with `scripts/import-anime.ts`.
 *
 * Usage:
 *   node scripts/fetch-hentai.mjs [--source=auto|jikan|anilist] [--pages=15] [--genres=12,49] [--order-by=members] [--out=data/hentai.csv] [--delay-ms=1150]
 *
 * MAL genre IDs:
 *   12 = Hentai
 *   49 = Erotica
 */
import fs from 'node:fs';
import https from 'node:https';
import path from 'node:path';

const flags = new Map();
for (const arg of process.argv.slice(2)) {
  if (arg.startsWith('--')) {
    const [k, v = 'true'] = arg.slice(2).split('=');
    flags.set(k, v);
  }
}

const sourceMode = String(flags.get('source') || 'auto').toLowerCase();
const maxPages = Math.max(1, Math.min(200, Number(flags.get('pages') || 15)));
const genreIds = String(flags.get('genres') || '12,49')
  .split(',')
  .map((s) => Number(s.trim()))
  .filter((n) => Number.isInteger(n) && n > 0);
const orderBy = String(flags.get('order-by') || 'members');
const outPath = String(flags.get('out') || 'data/hentai.csv');
const delayMs = Math.max(850, Number(flags.get('delay-ms') || 1150));

const COLUMNS = [
  'mal_id', 'title', 'title_english', 'title_japanese', 'type', 'source',
  'episodes', 'status', 'airing', 'aired_from', 'aired_to', 'duration',
  'rating', 'score', 'scored_by', 'rank', 'popularity', 'members',
  'favorites', 'season', 'year', 'studios', 'producers', 'licensors',
  'genres', 'themes', 'demographics', 'synopsis', 'image_url', 'banner_url',
  'artstyle_tags', 'visual_tags_full', 'anilist_visual_tags', 'visual_era',
  'visual_style_tags', 'visual_palette_tags', 'visual_color_stats',
  'franchise_sorted_mal_ids',
];

const ANILIST_VISUAL_MAP = {
  'CGI': 'cgi',
  'Full CGI': 'full_cgi',
  'Chibi': 'chibi',
  'Achromatic': 'achromatic',
  'Noir': 'noir',
  'Cyberpunk': 'cyberpunk',
  'Steampunk': 'steampunk',
  'Surreal Comedy': 'surreal',
  'Rotoscoping': 'rotoscoping',
  'Stop Motion': 'stop_motion',
  'Classic Literature': 'vintage_style',
  'Drawing': 'sketch',
};
const normalizeType = (raw) => {
  const s = String(raw || '').trim().toUpperCase();
  const map = { TV: 'TV', MOVIE: 'Movie', OVA: 'OVA', ONA: 'ONA', SPECIAL: 'Special', TV_SHORT: 'TV Short' };
  return map[s] || raw || 'OVA';
};
const deriveEra = (year) => {
  const y = Number(year);
  return Number.isFinite(y) && y >= 1970 && y <= 2029 ? `era_${Math.floor(y / 10) * 10}s` : '';
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const esc = (v) => {
  const s = String(v ?? '');
  return /[,"\r\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
};
const names = (arr) =>
  Array.isArray(arr)
    ? [...new Set(arr.map((x) => String(x?.name || x || '').trim()).filter(Boolean))].join('|')
    : '';
const errDetail = (e) => {
  if (!e) return 'unknown error';
  const code = e.code || e.cause?.code || '';
  const msg = e.cause?.message || e.message || String(e);
  return code ? `${msg} (${code})` : msg;
};

function requestJson(url, { method = 'GET', body = null, timeoutMs = 15000 } = {}) {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    const req = https.request(
      {
        hostname: u.hostname,
        port: u.port || 443,
        path: u.pathname + u.search,
        method,
        family: 4, // Avoid Windows Node IPv6 Happy-Eyeballs timeouts
        headers: {
          'User-Agent': 'AniMatch/2.5 (Node.js)',
          Accept: 'application/json',
          ...(body ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) } : {}),
        },
      },
      (res) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => {
          const raw = Buffer.concat(chunks).toString('utf8');
          if (res.statusCode && res.statusCode >= 200 && res.statusCode < 300) {
            try {
              resolve({ status: res.statusCode, data: JSON.parse(raw) });
            } catch (e) {
              reject(new Error(`Invalid JSON from ${u.hostname}: ${errDetail(e)}`));
            }
          } else {
            const err = new Error(`HTTP ${res.statusCode} from ${u.hostname}: ${raw.slice(0, 160)}`);
            err.status = res.statusCode;
            reject(err);
          }
        });
      }
    );
    req.setTimeout(timeoutMs, () => req.destroy(new Error(`Timeout after ${timeoutMs}ms (${u.hostname})`)));
    req.on('error', reject);
    if (body) req.write(body);
    req.end();
  });
}

async function withRetry(fn, label) {
  for (let attempt = 1; attempt <= 4; attempt++) {
    try {
      return await fn();
    } catch (err) {
      const status = err?.status;
      const retriable = !status || status === 429 || status >= 500;
      if (!retriable || attempt === 4) throw err;
      const wait = delayMs * attempt * 2;
      console.warn(`${label}: ${errDetail(err)} — retrying in ${wait}ms (${attempt}/3)...`);
      await sleep(wait);
    }
  }
}

function jikanToRow(item) {
  const id = Number(item?.mal_id);
  if (!Number.isInteger(id) || id <= 0) return null;
  const airedFrom = typeof item?.aired?.from === 'string' ? item.aired.from.slice(0, 10) : '';
  const airedTo = typeof item?.aired?.to === 'string' ? item.aired.to.slice(0, 10) : '';
  const year = item?.year ?? (airedFrom && /^\d{4}/.test(airedFrom) ? Number(airedFrom.slice(0, 4)) : '');
  const genres = [
    ...(Array.isArray(item?.genres) ? item.genres : []),
    ...(Array.isArray(item?.explicit_genres) ? item.explicit_genres : []),
  ];
  const img =
    item?.images?.jpg?.large_image_url ||
    item?.images?.webp?.large_image_url ||
    item?.images?.jpg?.image_url ||
    '';

  return {
    mal_id: id,
    title: item?.title || 'Untitled',
    title_english: item?.title_english || '',
    title_japanese: item?.title_japanese || '',
    type: item?.type || 'OVA',
    source: item?.source || '',
    episodes: item?.episodes ?? '',
    status: item?.status || '',
    airing: item?.airing ? 'True' : 'False',
    aired_from: airedFrom,
    aired_to: airedTo,
    duration: item?.duration || '',
    rating: item?.rating || 'Rx - Hentai',
    score: item?.score ?? '',
    scored_by: item?.scored_by ?? '',
    rank: item?.rank ?? '',
    popularity: item?.popularity ?? '',
    members: item?.members ?? '',
    favorites: item?.favorites ?? '',
    season: item?.season || '',
    year,
    studios: names(item?.studios),
    producers: names(item?.producers),
    licensors: names(item?.licensors),
    genres: names(genres),
    themes: names(item?.themes),
    demographics: names(item?.demographics),
    synopsis: (item?.synopsis || '').replace(/\r\n/g, '\n').trim(),
    image_url: img,
    banner_url: '',
    artstyle_tags: '',
    visual_tags_full: '',
    anilist_visual_tags: '',
    visual_era: deriveEra(year),
    visual_style_tags: '',
    visual_palette_tags: '',
    visual_color_stats: '',
    franchise_sorted_mal_ids: `[${id}]`,
  };
}

function pad2(n) {
  return String(n).padStart(2, '0');
}
function aniDate(d) {
  if (!d?.year) return '';
  return `${d.year}-${pad2(d.month || 1)}-${pad2(d.day || 1)}`;
}
function anilistToRow(m) {
  const id = Number(m?.idMal);
  if (!Number.isInteger(id) || id <= 0) return null;
  const airedFrom = aniDate(m?.startDate);
  const airedTo = aniDate(m?.endDate);
  const year = m?.seasonYear || m?.startDate?.year || '';
  const genreList = Array.isArray(m?.genres) ? [...m.genres] : [];
  if (!genreList.includes('Hentai')) genreList.push('Hentai');
  const tagNames = Array.isArray(m?.tags)
    ? m.tags
        .filter((t) => t && !t.isMediaSpoiler && !t.isGeneralSpoiler && Number(t.rank ?? 0) >= 45 && t.name !== 'Heterosexual')
        .sort((a, b) => Number(b.rank ?? 0) - Number(a.rank ?? 0))
        .slice(0, 14)
        .map((t) => t.name)
    : [];
  const visualTags = Array.isArray(m?.tags)
    ? [...new Set(m.tags.map((t) => ANILIST_VISUAL_MAP[t?.name]).filter(Boolean))]
    : [];
  const score = Number.isFinite(Number(m?.averageScore)) && m.averageScore > 0
    ? Number((m.averageScore / 10).toFixed(2))
    : '';
  const synopsis = String(m?.description || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  return {
    mal_id: id,
    title: m?.title?.romaji || m?.title?.english || 'Untitled',
    title_english: m?.title?.english || '',
    title_japanese: m?.title?.native || '',
    type: normalizeType(m?.format || 'OVA'),
    source: '',
    episodes: m?.episodes ?? '',
    status: m?.status === 'FINISHED' ? 'Finished Airing' : (m?.status || ''),
    airing: m?.status === 'RELEASING' ? 'True' : 'False',
    aired_from: airedFrom,
    aired_to: airedTo,
    duration: m?.duration ? `${m.duration} min` : '',
    rating: 'Rx - Hentai',
    score,
    scored_by: m?.popularity ?? '',
    rank: '',
    popularity: m?.popularity ?? '',
    members: m?.popularity ?? '',
    favorites: m?.favourites ?? '',
    season: m?.season ? String(m.season).toLowerCase() : '',
    year,
    studios: names(m?.studios?.nodes),
    producers: '',
    licensors: '',
    genres: names(genreList),
    themes: names(tagNames),
    demographics: '',
    synopsis,
    image_url: m?.coverImage?.extraLarge || m?.coverImage?.large || '',
    banner_url: m?.bannerImage || '',
    artstyle_tags: '',
    visual_tags_full: '',
    anilist_visual_tags: visualTags.join('|'),
    visual_era: deriveEra(year),
    visual_style_tags: '',
    visual_palette_tags: '',
    visual_color_stats: '',
    franchise_sorted_mal_ids: `[${id}]`,
  };
}

async function fetchFromJikan(byId) {
  console.log(`Fetching NSFW anime from Jikan v4 · genres=[${genreIds.join(',')}] · maxPages=${maxPages}/genre · orderBy=${orderBy}`);
  let anySuccess = false;
  for (const genreId of genreIds) {
    for (let page = 1; page <= maxPages; page++) {
      const url = `https://api.jikan.moe/v4/anime?genres=${genreId}&sfw=false&order_by=${encodeURIComponent(orderBy)}&sort=desc&limit=25&page=${page}`;
      const { data: payload } = await withRetry(() => requestJson(url), `Jikan genre=${genreId} page=${page}`);
      anySuccess = true;
      const list = Array.isArray(payload?.data) ? payload.data : [];
      if (!list.length) break;
      let added = 0;
      for (const item of list) {
        const row = jikanToRow(item);
        if (row && !byId.has(row.mal_id)) {
          byId.set(row.mal_id, row);
          added++;
        }
      }
      const hasNext = Boolean(payload?.pagination?.has_next_page);
      console.log(`Jikan genre=${genreId} page=${page}/${maxPages} -> +${added} new (total unique: ${byId.size})`);
      if (!hasNext) break;
      await sleep(delayMs);
    }
  }
  return anySuccess;
}

async function fetchFromAniList(byId) {
  console.log(`Fetching NSFW anime from AniList GraphQL · maxPages=${maxPages} (50/page)...`);
  const query = `query ($page: Int, $perPage: Int) {
    Page(page: $page, perPage: $perPage) {
      pageInfo { hasNextPage }
      media(type: ANIME, isAdult: true, sort: POPULARITY_DESC) {
        idMal format status episodes duration season seasonYear averageScore popularity favourites
        startDate { year month day }
        endDate { year month day }
        title { romaji english native }
        genres
        tags { name rank isMediaSpoiler isGeneralSpoiler }
        studios(isMain: true) { nodes { name } }
        coverImage { extraLarge large }
        bannerImage
        description(asHtml: false)
      }
    }
  }`;
  for (let page = 1; page <= maxPages; page++) {
    const body = JSON.stringify({ query, variables: { page, perPage: 50 } });
    const { data: payload } = await withRetry(
      () => requestJson('https://graphql.anilist.co', { method: 'POST', body }),
      `AniList page=${page}`
    );
    const pageData = payload?.data?.Page;
    const list = Array.isArray(pageData?.media) ? pageData.media : [];
    if (!list.length) break;
    let added = 0;
    for (const item of list) {
      const row = anilistToRow(item);
      if (row && !byId.has(row.mal_id)) {
        byId.set(row.mal_id, row);
        added++;
      }
    }
    console.log(`AniList page=${page}/${maxPages} -> +${added} new (total unique: ${byId.size})`);
    if (!pageData?.pageInfo?.hasNextPage) break;
    await sleep(Math.max(700, delayMs));
  }
}

const byId = new Map();
try {
  if (sourceMode === 'anilist') {
    await fetchFromAniList(byId);
  } else if (sourceMode === 'jikan') {
    await fetchFromJikan(byId);
  } else {
    try {
      await fetchFromJikan(byId);
    } catch (err) {
      console.warn(`Jikan unreachable (${errDetail(err)}). Switching to AniList GraphQL fallback...`);
      await fetchFromAniList(byId);
    }
  }
} catch (err) {
  console.error(`Fetch failed: ${errDetail(err)}`);
  if (byId.size === 0) {
    process.exitCode = 1;
  }
}

if (byId.size === 0) {
  console.error('No NSFW anime rows fetched. Did not overwrite', outPath);
  process.exitCode = 1;
} else {
  const rows = [...byId.values()].sort((a, b) => Number(a.mal_id) - Number(b.mal_id));
  const csvLines = [
    COLUMNS.join(','),
    ...rows.map((r) => COLUMNS.map((c) => esc(r[c])).join(',')),
  ];
  fs.mkdirSync(path.dirname(path.resolve(outPath)), { recursive: true });
  fs.writeFileSync(outPath, csvLines.join('\r\n') + '\r\n', 'utf8');
  console.log(`Wrote ${rows.length} NSFW anime rows -> ${outPath}`);
  console.log(`Next step: npm run hentai:import`);
}
