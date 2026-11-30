#!/usr/bin/env node
import fs from 'node:fs';
import { isVisualStyleTag } from '../packages/shared/src/index.ts';

const csvPath = process.argv[2] || (fs.existsSync('data/anime_visual_enriched.csv') ? 'data/anime_visual_enriched.csv' : fs.existsSync('data/anime_enriched.csv') ? 'data/anime_enriched.csv' : 'data/anime.csv');
if (!fs.existsSync(csvPath)) { console.error('CSV not found:', csvPath); process.exit(1); }

let text = fs.readFileSync(csvPath, 'utf8');
if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
const rows = [];
let row = [], s = '', quoted = false;
for (let i = 0; i < text.length; i++) {
  const c = text[i];
  if (c === '"') { if (quoted && text[i + 1] === '"') { s += '"'; i++; } else quoted = !quoted; }
  else if (c === ',' && !quoted) { row.push(s); s = ''; }
  else if ((c === '\n' || c === '\r') && !quoted) { if (c === '\r' && text[i + 1] === '\n') i++; row.push(s); s = ''; if (row.some(v => v)) rows.push(row); row = []; }
  else s += c;
}
if (s || row.length) { row.push(s); rows.push(row); }
const cols = rows.shift() || [];
const recs = rows.map(r => Object.fromEntries(cols.map((k, i) => [k, r[i] ?? ''])));

const split = v => (v || '').split('|').map(x => x.trim()).filter(Boolean);
let total = recs.length, ge7 = 0, ge8 = 0, visAll = 0, visGe7 = 0, visGe8 = 0, hasYear = 0, hasBanner = 0, multiFranchise = 0;
const uniqueVis = new Set();

for (const r of recs) {
  const sc = r.score?.trim() ? Number(r.score) : NaN;
  const isGe7 = Number.isFinite(sc) && sc >= 7;
  const isGe8 = Number.isFinite(sc) && sc >= 8;
  if (isGe7) ge7++;
  if (isGe8) ge8++;
  if ((r.year || '').trim() || /^\d{4}/.test(r.aired_from || '')) hasYear++;
  if ((r.banner_url || r.anilist_banner_url || '').trim()) hasBanner++;
  try { const ch = JSON.parse(r.franchise_sorted_mal_ids || '[]'); if (Array.isArray(ch) && ch.length > 1) multiFranchise++; } catch {}
  const tags = [...new Set([
    ...split(r.artstyle_tags),
    ...split(r.visual_tags_full),
    ...split(r.visual_style_tags),
    ...split(r.visual_palette_tags),
    ...split(r.anilist_visual_tags),
    ...(r.visual_era ? [r.visual_era.trim()] : [])
  ].filter(isVisualStyleTag))];
  if (tags.length) {
    visAll++;
    if (isGe7) visGe7++;
    if (isGe8) visGe8++;
    for (const t of tags) uniqueVis.add(t);
  }
}

const embMetaPath = 'data/visual_embeddings_ids.json';
let embCount = 0;
if (fs.existsSync(embMetaPath)) {
  try { embCount = JSON.parse(fs.readFileSync(embMetaPath, 'utf8')).ids?.length || 0; } catch {}
}

const pct = (a, b) => `${a}/${b} (${((a / Math.max(1, b)) * 100).toFixed(1)}%)`;
console.log(`Dataset Audit: ${csvPath}`);
console.log(`  Total rows               : ${total}`);
console.log(`  Effective year coverage  : ${pct(hasYear, total)}`);
console.log(`  Multi-part franchises    : ${pct(multiFranchise, total)}`);
console.log(`  Banner image coverage    : ${pct(hasBanner, total)}`);
console.log(`  Curated visual (all)     : ${pct(visAll, total)} (${uniqueVis.size} unique tags)`);
console.log(`  Curated visual (score>=7): ${pct(visGe7, ge7)}`);
console.log(`  Curated visual (score>=8): ${pct(visGe8, ge8)}`);
console.log(`  Dense visual embeddings  : ${pct(embCount, total)}`);
