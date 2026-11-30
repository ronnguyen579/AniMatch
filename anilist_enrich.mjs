#!/usr/bin/env node
/**
 * AniMatch fast batch metadata enrichment via AniList GraphQL (50 MAL IDs/request).
 * Requires Node.js 20+; no extra npm dependencies.
 * Does not modify data/anime.csv or the AniMatch database directly.
 *
 * Usage:
 *   node anilist_enrich.mjs fetch [csvPath] [cachePath] [--min-score=6.5] [--batch=50]
 *   node anilist_enrich.mjs merge [csvPath] [cachePath] [outputCsv]
 */
import fs from 'node:fs';
import path from 'node:path';

const rawArgs = process.argv.slice(2);
const flags = new Map();
const positional = [];
for (const a of rawArgs) {
  if (a.startsWith('--')) {
    const [k, v = 'true'] = a.slice(2).split('=');
    flags.set(k, v);
  } else {
    positional.push(a);
  }
}

const command = positional[0] || 'fetch';
const input = positional[1] || 'data/anime.csv';
const dest = positional[2] || 'anilist_enriched.jsonl';
const output = positional[3] || 'data/anime_enriched.csv';
const minScore = flags.has('min-score') ? Number(flags.get('min-score')) : null;
const batchSize = Math.max(1, Math.min(50, Number(flags.get('batch') || 50)));
const delayMs = Math.max(700, Number(flags.get('delay-ms') || 1600));

if (!fs.existsSync(input)) {
  console.error('CSV not found:', input);
  process.exit(1);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function parseCsv(text) {
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
  const data = [];
  let row = [], value = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"') {
      if (quoted && text[i + 1] === '"') { value += '"'; i++; }
      else quoted = !quoted;
    } else if (c === ',' && !quoted) {
      row.push(value); value = '';
    } else if ((c === '\r' || c === '\n') && !quoted) {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(value); value = '';
      if (row.some((x) => x)) data.push(row);
      row = [];
    } else value += c;
  }
  if (value || row.length) { row.push(value); data.push(row); }
  const header = data.shift() || [];
  return { header, records: data.map((r) => Object.fromEntries(header.map((x, i) => [x, r[i] || '']))) };
}

function toCsv(cols, records) {
  const esc = (v) => {
    const s = String(v ?? '');
    return /[,"\r\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
  };
  return [cols.join(','), ...records.map((r) => cols.map((c) => esc(r[c])).join(','))].join('\r\n') + '\r\n';
}

const { header, records } = parseCsv(fs.readFileSync(input, 'utf8'));
const prior = new Map();
if (fs.existsSync(dest)) {
  for (const line of fs.readFileSync(dest, 'utf8').split(/\r?\n/)) {
    if (!line.trim()) continue;
    try {
      const j = JSON.parse(line);
      if (Number.isInteger(j.mal_id) && j.fetched_at) prior.set(j.mal_id, j);
    } catch {}
  }
}

const batchQuery = `query ($ids: [Int], $perPage: Int) {
  Page(page: 1, perPage: $perPage) {
    media(idMal_in: $ids, type: ANIME) {
      id idMal isAdult format status episodes duration seasonYear
      startDate { year month day }
      endDate { year month day }
      description(asHtml: false)
      genres
      tags { id name category rank isMediaSpoiler isGeneralSpoiler }
      coverImage { extraLarge large }
      bannerImage
      siteUrl
      studios(isMain: true) { nodes { name } }
      staff(perPage: 12) {
        edges {
          role
          node { name { full } }
        }
      }
      relations {
        edges {
          relationType
          node { id idMal format startDate { year month day } title { romaji english } }
        }
      }
    }
  }
}`;

async function requestBatch(ids) {
  let last;
  for (let attempt = 0; attempt < 5; attempt++) {
    const controller = new AbortController();
    const t = setTimeout(() => controller.abort(), 20000);
    try {
      const r = await fetch('https://graphql.anilist.co', {
        method: 'POST',
        signal: controller.signal,
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ query: batchQuery, variables: { ids, perPage: ids.length } })
      });
      if (r.status === 429 || r.status >= 500) {
        const ra = Number(r.headers.get('retry-after') || 0);
        const waitMs = Math.max(ra * 1000, 2500 * (2 ** attempt));
        console.warn(`AniList HTTP ${r.status}; retrying in ${Math.round(waitMs / 1000)}s...`);
        await sleep(waitMs);
        continue;
      }
      if (!r.ok) throw Error('HTTP ' + r.status);
      const json = await r.json();
      if (json.errors?.length) throw Error(JSON.stringify(json.errors).slice(0, 400));
      const remaining = Number(r.headers.get('x-ratelimit-remaining') ?? 30);
      return { media: json.data?.Page?.media ?? [], remaining };
    } catch (e) {
      last = e;
      if (attempt < 4) await sleep(1500 * (2 ** attempt));
    } finally {
      clearTimeout(t);
    }
  }
  throw last || new Error('Maximum retries');
}

const ANILIST_VISUAL_MAP = new Map([
  ['achromatic', 'achromatic'],
  ['full cgi', 'full_cgi'],
  ['cgi', 'cgi'],
  ['rotoscoping', 'rotoscoping'],
  ['stop motion', 'stop_motion'],
  ['cyberpunk', 'cyberpunk'],
  ['steampunk', 'steampunk'],
  ['noir', 'noir'],
  ['gothic', 'gothic'],
  ['surreal comedy', 'surreal'],
  ['surreal', 'surreal'],
  ['atmospheric', 'atmospheric'],
  ['chibi', 'chibi'],
  ['calligraphy', 'traditional_media'],
  ['drawing', 'sketch'],
  ['classic literature', 'vintage_style']
]);

function extractAniListVisualTags(tags) {
  if (!Array.isArray(tags)) return [];
  const out = new Set();
  for (const t of tags) {
    if (!t || t.isMediaSpoiler || (t.rank ?? 0) < 55) continue;
    const mapped = ANILIST_VISUAL_MAP.get(String(t.name || '').toLowerCase().trim());
    if (mapped) out.add(mapped);
  }
  return [...out];
}

function cleanDescription(text) {
  if (!text) return '';
  return String(text)
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/\s*\(Source:[^)]+\)\s*$/i, '')
    .trim();
}

function eraTag(airedFrom, yearVal) {
  const y = Number(yearVal) || (/^\d{4}/.test(airedFrom || '') ? Number(airedFrom.slice(0, 4)) : 0);
  if (y >= 1970 && y <= 2029) return `era_${Math.floor(y / 10) * 10}s`;
  return '';
}

/** Build ordered franchise chains (root -> sequel -> ...) from cached AniList PREQUEL/SEQUEL edges. */
function buildFranchiseChains(catalogIds) {
  const prequels = new Map();
  const sequels = new Map();
  const addEdge = (map, a, b) => {
    if (!a || !b || a === b) return;
    if (!map.has(a)) map.set(a, new Set());
    map.get(a).add(b);
  };
  for (const [malId, entry] of prior) {
    const edges = entry?.data?.relations?.edges;
    if (!Array.isArray(edges)) continue;
    for (const e of edges) {
      const target = e?.node?.idMal;
      if (!Number.isInteger(target) || target <= 0) continue;
      if (e.relationType === 'PREQUEL') {
        addEdge(prequels, malId, target);
        addEdge(sequels, target, malId);
      } else if (e.relationType === 'SEQUEL') {
        addEdge(sequels, malId, target);
        addEdge(prequels, target, malId);
      }
    }
  }
  const chains = new Map();
  for (const id of catalogIds) {
    if (!prequels.has(id) && !sequels.has(id)) continue;
    // Walk upstream to collect all ancestors, then order chronologically by topological depth.
    const component = new Set();
    const q = [id];
    while (q.length) {
      const cur = q.shift();
      if (component.has(cur)) continue;
      component.add(cur);
      for (const p of prequels.get(cur) ?? []) if (!component.has(p)) q.push(p);
      for (const s of sequels.get(cur) ?? []) if (!component.has(s)) q.push(s);
    }
    const indeg = new Map();
    for (const n of component) indeg.set(n, 0);
    for (const n of component) {
      for (const s of sequels.get(n) ?? []) {
        if (component.has(s)) indeg.set(s, (indeg.get(s) ?? 0) + 1);
      }
    }
    const ready = [...component].filter((n) => indeg.get(n) === 0).sort((a, b) => a - b);
    const ordered = [];
    while (ready.length) {
      const n = ready.shift();
      ordered.push(n);
      for (const s of [...(sequels.get(n) ?? [])].sort((a, b) => a - b)) {
        if (!component.has(s)) continue;
        indeg.set(s, indeg.get(s) - 1);
        if (indeg.get(s) === 0) ready.push(s);
      }
    }
    for (const n of component) if (!ordered.includes(n)) ordered.push(n);
    chains.set(id, ordered);
  }
  return chains;
}

if (command === 'fetch') {
  const candidates = records
    .filter((r) => {
      const id = Number(r.mal_id);
      if (!Number.isInteger(id) || id <= 0) return false;
      if (minScore !== null) {
        const sc = Number(r.score);
        if (!Number.isFinite(sc) || sc < minScore) return false;
      }
      return !prior.has(id);
    })
    .map((r) => Number(r.mal_id));

  console.log(`Queued ${candidates.length} MAL IDs (${prior.size} already cached) · batch=${batchSize}${minScore !== null ? ` · minScore>=${minScore}` : ''}`);
  let done = 0;
  for (let i = 0; i < candidates.length; i += batchSize) {
    const batch = candidates.slice(i, i + batchSize);
    try {
      const { media, remaining } = await requestBatch(batch);
      const byMal = new Map();
      for (const m of media) if (Number.isInteger(m?.idMal)) byMal.set(m.idMal, m);
      const now = new Date().toISOString();
      const lines = [];
      for (const id of batch) {
        const data = byMal.get(id) ?? null;
        const item = { mal_id: id, fetched_at: now, found: !!data, source: 'AniList GraphQL Batch', data };
        lines.push(JSON.stringify(item));
        prior.set(id, item);
      }
      fs.appendFileSync(dest, lines.join('\n') + '\n');
      done += batch.length;
      console.log(`Fetched ${done}/${candidates.length} (total cached: ${prior.size}, ratelimit remaining: ${remaining})`);
      const adaptiveDelay = remaining <= 5 ? Math.max(delayMs, 4000) : delayMs;
      if (i + batchSize < candidates.length) await sleep(adaptiveDelay);
    } catch (err) {
      console.error(`Batch at index ${i}: ${err?.message || err}; stopping so it can resume safely.`);
      process.exitCode = 1;
      break;
    }
  }
  console.log(`Finished batch run: ${done} newly fetched. Total cached: ${prior.size}`);
} else if (command === 'merge') {
  const catalogIds = records.map((r) => Number(r.mal_id)).filter(Number.isInteger);
  const chains = buildFranchiseChains(catalogIds);
  const newFields = [
    'anilist_id', 'anilist_status', 'anilist_format', 'anilist_episode_count',
    'anilist_genres_json', 'anilist_tags_json', 'anilist_visual_tags', 'visual_era',
    'anilist_studios_json', 'anilist_directors', 'anilist_relations_json',
    'anilist_is_adult', 'anilist_poster_url', 'anilist_banner_url', 'banner_url',
    'anilist_description', 'anilist_source_url', 'anilist_fetched_at'
  ];
  const mergedHeader = [...new Set([...header, ...newFields])];
  let franchiseUpdated = 0, yearRecovered = 0, synopsisExpanded = 0, visualAdded = 0;

  const converted = records.map((r) => {
    const malId = Number(r.mal_id);
    const source = prior.get(malId);
    const d = source?.data;
    const chain = chains.get(malId);
    let franchiseStr = r.franchise_sorted_mal_ids || `[${malId}]`;
    if (chain && chain.length > 1) {
      franchiseStr = JSON.stringify(chain);
      franchiseUpdated++;
    }
    const airedFrom = r.aired_from || '';
    let yearVal = r.year || '';
    if (!yearVal.trim()) {
      const recovered = d?.seasonYear || d?.startDate?.year || (/^\d{4}/.test(airedFrom) ? airedFrom.slice(0, 4) : '');
      if (recovered) { yearVal = String(recovered); yearRecovered++; }
    }
    const cleanDesc = cleanDescription(d?.description || '');
    const rawSyn = (r.synopsis || '').trim();
    if (cleanDesc.length > rawSyn.length && (!rawSyn || rawSyn.length >= 995)) synopsisExpanded++;

    const visualTags = extractAniListVisualTags(d?.tags);
    if (visualTags.length) visualAdded++;
    const directors = Array.isArray(d?.staff?.edges)
      ? [...new Set(d.staff.edges.filter((e) => /director|character design/i.test(e?.role || '')).map((e) => e?.node?.name?.full).filter(Boolean))]
      : [];
    const banner = d?.bannerImage || '';

    return {
      ...r,
      year: yearVal,
      franchise_sorted_mal_ids: franchiseStr,
      anilist_id: d?.id ?? '',
      anilist_status: d?.status ?? '',
      anilist_format: d?.format ?? '',
      anilist_episode_count: d?.episodes ?? '',
      anilist_genres_json: d ? JSON.stringify(d.genres || []) : '',
      anilist_tags_json: d ? JSON.stringify(d.tags || []) : '',
      anilist_visual_tags: visualTags.join('|'),
      visual_era: eraTag(airedFrom, yearVal),
      anilist_studios_json: d ? JSON.stringify(d.studios?.nodes || []) : '',
      anilist_directors: directors.join('|'),
      anilist_relations_json: d ? JSON.stringify(d.relations?.edges || []) : '',
      anilist_is_adult: d ? String(!!d.isAdult) : '',
      anilist_poster_url: d?.coverImage?.extraLarge || d?.coverImage?.large || '',
      anilist_banner_url: banner,
      banner_url: banner,
      anilist_description: cleanDesc,
      anilist_source_url: d?.siteUrl || '',
      anilist_fetched_at: source?.fetched_at || ''
    };
  });

  fs.mkdirSync(path.dirname(output), { recursive: true });
  fs.writeFileSync(output, toCsv(mergedHeader, converted), 'utf8');
  console.log(`Wrote ${output}: ${converted.length} rows (${prior.size} AniList cached)`);
  console.log(`  Recovered years: ${yearRecovered} | Multi-entry franchise chains: ${franchiseUpdated} | Expanded synopses: ${synopsisExpanded} | AniList visual tags: ${visualAdded}`);
} else {
  console.error('Use: fetch or merge');
  process.exitCode = 1;
}
