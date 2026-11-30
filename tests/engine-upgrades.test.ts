import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { isVisualStyleTag, getAnimeVisualStyles, type Anime, type Profile } from '../packages/shared/src/index.js';
import { AniMatchEngine, bayesianQuality, computeTasteSignals } from '../packages/engine/src/index.js';
import { float16ToNumber, numberToFloat16, loadVisualEmbeddingsFromDisk } from '../apps/api/src/visualEmbeddings.js';

const mk = (id: number, overrides: Partial<Anime> = {}): Anime => ({
 id, title: `Anime ${id}`, titleEnglish: `Anime ${id}`, type: 'TV', year: 2020, score: 8.2, scoredBy: 50000,
 popularity: 200, episodes: 12, status: 'Finished Airing', airedFrom: '2020-01-01',
 genres: ['Action'], themes: [], demographics: [], studios: ['Studio A'],
 synopsis: 'A compelling adventure story across a bright sky.',
 imageUrl: '', artstyles: [], visualTags: [], entryId: id, prereqId: null,
 ...overrides
});

test('isVisualStyleTag recovers underscore decade styles and structured visual taxonomy while blocking noise', () => {
 assert.equal(isVisualStyleTag('1980s_(style)'), true);
 assert.equal(isVisualStyleTag('1990s_(style)'), true);
 assert.equal(isVisualStyleTag('palette_vibrant'), true);
 assert.equal(isVisualStyleTag('lighting_dark_noir'), true);
 assert.equal(isVisualStyleTag('style_painterly_watercolor'), true);
 assert.equal(isVisualStyleTag('era_2010s'), true);
 assert.equal(isVisualStyleTag('cyberpunk'), true);
 assert.equal(isVisualStyleTag('shirt'), false);
 assert.equal(isVisualStyleTag('male_focus'), false);
 assert.equal(isVisualStyleTag('weapon'), false);
 const combined = getAnimeVisualStyles({ artstyles: ['1980s_(style)', 'male_focus'], visualTags: ['hat'], visualPalette: ['palette_pastel'] });
 assert.deepEqual(combined, ['1980s_(style)', 'palette_pastel']);
});

test('L2-normalized taste affinity does not saturate after many swipes', () => {
 const catalog: Anime[] = [];
 for (let i = 1; i <= 20; i++) catalog.push(mk(i, { genres: ['Action'], studios: [`S${i}`] }));
 catalog.push(mk(21, { genres: ['Romance'], studios: ['SR1'] }));
 catalog.push(mk(22, { genres: ['Romance'], studios: ['SR2'] }));
 const candAction = mk(100, { genres: ['Action'], studios: ['SX'] });
 const candRomance = mk(101, { genres: ['Romance'], studios: ['SY'] });
 catalog.push(candAction, candRomance);
 const engine = new AniMatchEngine(catalog);
 const profile: Profile = { id: 'p', displayName: 'Tester', mode: 'content', genres: [], themes: [], demographics: [], artstyles: [] };
 const history = catalog.slice(0, 22).map((a) => ({ animeId: a.id, action: 'like' as const }));
 const sigAction = computeTasteSignals(candAction, profile, history, engine.byId);
 const sigRomance = computeTasteSignals(candRomance, profile, history, engine.byId);
 assert.ok((sigAction.channels[0].value ?? 0) > 0.9);
 assert.ok((sigRomance.channels[0].value ?? 0) < 0.25, 'Secondary genre should not saturate near 1.0');
 assert.ok(sigAction.score > sigRomance.score + 0.3);
});

test('dense visual embeddings drive Eye-Candy recommendations even with zero visual text tags', () => {
 const liked = mk(1, { genres: ['Drama'], artstyles: [], visualTags: [] });
 const visualMatch = mk(2, { genres: ['Drama'], artstyles: [], visualTags: [], score: 7.9, studios: ['Studio B'] });
 const visualMismatch = mk(3, { genres: ['Drama'], artstyles: [], visualTags: [], score: 8.6, studios: ['Studio C'] });
 const engine = new AniMatchEngine([liked, visualMatch, visualMismatch]);
 const embs = new Map<number, Float32Array>([
  [1, new Float32Array([1, 0, 0, 0])],
  [2, new Float32Array([0.98, 0.2, 0, 0])],
  [3, new Float32Array([0, 0, 1, 0])]
 ]);
 assert.equal(engine.loadVisualEmbeddings(embs), 3);
 const profile: Profile = { id: 'eye', displayName: 'Eye', mode: 'eyecandy', genres: [], themes: [], demographics: [], artstyles: [] };
 const recs = engine.recommend(profile, [{ animeId: 1, action: 'like' }], { size: 2 });
 assert.equal(recs[0]?.anime.id, 2);
 assert.ok(recs[0].visualScore > 0.9);
 assert.match(recs[0].explanation, /Visual DNA/);
});

test('float16 binary embedding loader roundtrips accurately', () => {
 const dir = mkdtempSync(join(tmpdir(), 'animatch-emb-'));
 try {
  const binPath = join(dir, 'emb.f16.bin');
  const metaPath = join(dir, 'emb.json');
  const vals = [0.5, -0.25, 0.875, 0.0];
  const buf = Buffer.alloc(vals.length * 2);
  vals.forEach((v, i) => buf.writeUInt16LE(numberToFloat16(v), i * 2));
  writeFileSync(binPath, buf);
  writeFileSync(metaPath, JSON.stringify({ ids: [42], dim: 4, dtype: 'float16', model: 'siglip-test' }));
  const loaded = loadVisualEmbeddingsFromDisk(binPath, metaPath);
  assert.equal(loaded.model, 'siglip-test');
  const vec = loaded.embeddings.get(42);
  assert.ok(vec);
  for (let i = 0; i < vals.length; i++) {
   assert.ok(Math.abs(vec[i] - vals[i]) < 1e-3);
  }
  assert.ok(Math.abs(float16ToNumber(numberToFloat16(0.333)) - 0.333) < 1e-3);
  // Regression: odd-exponent rounding carry (1.9999 must round to 2.0, not 1.0) and NaN/Inf.
  assert.ok(Math.abs(float16ToNumber(numberToFloat16(1.9999)) - 2.0) < 1e-3);
  assert.ok(Number.isNaN(float16ToNumber(numberToFloat16(Number.NaN))));
  assert.equal(float16ToNumber(numberToFloat16(Number.POSITIVE_INFINITY)), Number.POSITIVE_INFINITY);
 } finally {
  rmSync(dir, { recursive: true, force: true });
 }
});

test('bayesianQuality tempers low-vote scores and demographics preference affects ranking', () => {
 const lowVotes = mk(1, { score: 8.8, scoredBy: 50 });
 const highVotes = mk(2, { score: 8.6, scoredBy: 200000 });
 assert.ok(bayesianQuality(highVotes) > bayesianQuality(lowVotes));

 const seinen = mk(10, { genres: ['Action'], demographics: ['Seinen'], studios: ['S1'] });
 const shoujo = mk(11, { genres: ['Action'], demographics: ['Shoujo'], studios: ['S2'] });
 const engine = new AniMatchEngine([seinen, shoujo]);
 const p: Profile = { id: 'd', displayName: 'D', mode: 'content', genres: ['Action'], themes: [], demographics: ['Seinen'], artstyles: [] };
 const recs = engine.recommend(p, [], { size: 2 });
 assert.equal(recs[0]?.anime.id, 10);
});

test('7.0-7.99 strong taste match is no longer hard-excluded when 8.0+ pool has >=18 items', () => {
 const filler: Anime[] = [];
 for (let i = 1; i <= 25; i++) {
  filler.push(mk(i, { genres: ['Sports'], score: 8.1, studios: [`Fill${i}`] }));
 }
 const perfectMatch = mk(99, { genres: ['Sci-Fi', 'Mystery'], themes: ['Time Travel'], score: 7.8, studios: ['Great'] });
 const engine = new AniMatchEngine([...filler, perfectMatch]);
 const p: Profile = { id: 'c', displayName: 'C', mode: 'content', genres: ['Sci-Fi', 'Mystery'], themes: ['Time Travel'], demographics: [], artstyles: [] };
 const recs = engine.recommend(p, [], { size: 5 });
 assert.equal(recs[0]?.anime.id, 99);
});

test('relevance and contentScore stay strictly within [-1, 1] and early pass does not outweigh subsequent like', () => {
 const a1 = mk(1, { genres: ['Mecha'], studios: ['S1'], score: 9.2, popularity: 5000 });
 const a2 = mk(2, { genres: ['Romance'], studios: ['S2'], score: 9.1, popularity: 4000 });
 const a3 = mk(3, { genres: ['Mecha'], studios: ['S3'], score: 8.5, popularity: 3000 });
 const a4 = mk(4, { genres: ['Romance'], studios: ['S4'], score: 8.5, popularity: 3000 });
 const engine = new AniMatchEngine([a1, a2, a3, a4]);
 const empty: Profile = { id: 'e', displayName: 'E', mode: 'content', genres: [], themes: [], demographics: [], artstyles: [] };
 const recsNormal = engine.recommend(empty, [{ animeId: 1, action: 'pass' }, { animeId: 2, action: 'like' }], { size: 2 });
 const recsPivot = engine.recommend(empty, [{ animeId: 1, action: 'pass' }, { animeId: 2, action: 'like' }], { size: 2, pivot: true });
 assert.equal(recsNormal[0]?.anime.id, 4, 'Subsequent Like should outweigh initial Pass');
 for (const r of [...recsNormal, ...recsPivot]) {
  assert.ok(r.contentScore >= -1 && r.contentScore <= 1, `contentScore out of range: ${r.contentScore}`);
  assert.ok(r.relevance >= -1 && r.relevance <= 1, `relevance out of range: ${r.relevance}`);
 }
});

test('dense visual embedding centering removes cone anisotropy on large catalogs', () => {
 const catalog: Anime[] = [];
 const embs = new Map<number, Float32Array>();
 // Simulate SigLIP-like cone: all vectors share a large common component (0.9) on axis 0.
 for (let i = 1; i <= 24; i++) {
  catalog.push(mk(i, { genres: ['Drama'], studios: [`S${i}`] }));
  const angle = (2 * Math.PI * (i - 1)) / 24;
  embs.set(i, new Float32Array([0.9, 0.25 * Math.cos(angle), 0.25 * Math.sin(angle), 0]));
 }
 const engine = new AniMatchEngine(catalog);
 engine.loadVisualEmbeddings(embs);
 // Opposite side of the cone (id=1 vs id=13) should have negative centered similarity, not +0.75.
 const simOpposite = engine.visualSimilarity(13, [{ animeId: 1, action: 'like' }]);
 const simNeighbor = engine.visualSimilarity(2, [{ animeId: 1, action: 'like' }]);
 assert.ok(simOpposite !== null && simOpposite < -0.5, `Expected negative opposite similarity, got ${simOpposite}`);
 assert.ok(simNeighbor !== null && simNeighbor > 0.8, `Expected high neighbor similarity, got ${simNeighbor}`);
});

test('NSFW Mode gates Hentai/Erotica/Ecchi strictly off by default and loads them when enabled', () => {
 const sfw = mk(1, { genres: ['Action'], score: 8.2, studios: ['S1'] });
 const hentai = mk(2, { genres: ['Hentai'], score: 6.4, studios: ['S2'], type: 'OVA', episodes: 2 });
 const unratedHentai = mk(3, { genres: ['Hentai'], score: null, studios: ['S3'], type: 'OVA', episodes: 2 });
 const engine = new AniMatchEngine([sfw, hentai, unratedHentai]);

 const offProfile: Profile = { id: 'off', displayName: 'Off', mode: 'content', genres: ['Hentai'], themes: [], demographics: [], artstyles: [], nsfwEnabled: false };
 const offRecs = engine.recommend(offProfile, [], { size: 5 });
 assert.ok(!offRecs.some((r) => r.anime.id === 2 || r.anime.id === 3), 'NSFW titles must never appear when NSFW Mode is OFF');

 const onProfile: Profile = { ...offProfile, id: 'on', nsfwEnabled: true };
 const onRecs = engine.recommend(onProfile, [], { size: 5 });
 assert.ok(onRecs.some((r) => r.anime.id === 2), 'Scored Hentai title (>=5.5) must appear when NSFW Mode is ON');
 assert.ok(!onRecs.some((r) => r.anime.id === 3), 'Unrated N/A Hentai title must still be excluded');
});

test('NSFW titles rank clearly above mainstream SFW titles when NSFW Mode is enabled', () => {
 const sfwTop = mk(1, { genres: ['Action', 'Fantasy'], score: 9.2, scoredBy: 500000, studios: ['Madhouse'] });
 const ecchi = mk(2, { genres: ['Ecchi', 'Action'], score: 7.4, scoredBy: 20000, studios: ['S2'] });
 const hentai = mk(3, { genres: ['Hentai'], score: 6.8, scoredBy: 10000, studios: ['S3'], type: 'OVA', episodes: 2 });
 const engine = new AniMatchEngine([sfwTop, ecchi, hentai]);
 const profile: Profile = { id: 'nsfw-prio', displayName: 'P', mode: 'content', genres: ['Action', 'Fantasy'], themes: [], demographics: [], artstyles: [], nsfwEnabled: true };
 const recs = engine.recommend(profile, [], { size: 3 });
 assert.equal(recs[0]?.anime.id, 3, 'Hentai should outrank SFW titles when NSFW Mode is ON');
 assert.equal(recs[1]?.anime.id, 2, 'Ecchi should outrank SFW titles when NSFW Mode is ON');
 assert.equal(recs[2]?.anime.id, 1);
});

test('Different profile seeds randomize initial cold-start deck while same seed stays stable', () => {
 const catalog: Anime[] = [];
 for (let i = 1; i <= 15; i++) {
  catalog.push(mk(i, { genres: ['Action', 'Fantasy'], score: 8.5 + (i % 4) * 0.1, studios: [`Studio${i}`] }));
 }
 const engine = new AniMatchEngine(catalog);
 const base: Profile = { id: 'seed-1', displayName: 'U', mode: 'content', genres: ['Action', 'Fantasy'], themes: [], demographics: [], artstyles: [] };
 const deckA1 = engine.recommend(base, [], { size: 5, seed: 'profile-uuid-alpha' }).map((r) => r.anime.id);
 const deckA2 = engine.recommend(base, [], { size: 5, seed: 'profile-uuid-alpha' }).map((r) => r.anime.id);
 assert.deepEqual(deckA1, deckA2, 'Same seed should stay deterministic on reload');
 const seenFirst = new Set<number>();
 for (let k = 0; k < 8; k++) {
  const ids = engine.recommend(base, [], { size: 5, seed: `new-profile-${k}` }).map((r) => r.anime.id);
  seenFirst.add(ids[0]);
 }
 assert.ok(seenFirst.size >= 2, 'New profiles with different seeds should vary the starting deck');
});
