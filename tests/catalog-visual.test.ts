import assert from 'node:assert/strict';
import test from 'node:test';
import {
 extractEnrichedThemes,
 formatVisualStyleTag,
 getAnimeVisualStyles,
 normalizeAnimeType,
 type Anime,
} from '../packages/shared/src/index.ts';
import { buildCatalogOptions, matchesYearFilter, queryCatalog } from '../apps/api/src/catalog.ts';

const mk = (overrides: Partial<Anime> & { id: number; title: string }): Anime => ({
 titleEnglish: overrides.title,
 type: 'TV',
 year: 2021,
 score: 8.0,
 popularity: 100,
 episodes: 12,
 status: 'Finished Airing',
 airedFrom: '2021-01-01',
 genres: ['Action'],
 themes: [],
 demographics: [],
 studios: ['Studio A'],
 synopsis: 'Sample synopsis',
 imageUrl: '',
 artstyles: [],
 visualTags: [],
 visualPalette: [],
 entryId: null,
 prereqId: null,
 ...overrides,
});

test('extractEnrichedThemes: retains rank >= 45 themes, sharp Cast-Traits >= 65, normalizes aliases, excludes spoilers/Heterosexual', () => {
 const aniJson = JSON.stringify([
  { name: 'Isekai', category: 'Theme-Fantasy', rank: 48, isMediaSpoiler: false, isGeneralSpoiler: false },
  { name: 'Cute Girls Doing Cute Things', category: 'Theme-Slice of Life', rank: 50, isMediaSpoiler: false, isGeneralSpoiler: false },
  { name: 'Female Harem', category: 'Theme-Romance', rank: 52, isMediaSpoiler: false, isGeneralSpoiler: false },
  { name: 'Heterosexual', category: 'Theme-Romance', rank: 90, isMediaSpoiler: false, isGeneralSpoiler: false },
  { name: 'Low Rank Noise', category: 'Theme-Other', rank: 40, isMediaSpoiler: false, isGeneralSpoiler: false },
  { name: 'Spoiler Twist', category: 'Theme-Drama', rank: 95, isMediaSpoiler: true, isGeneralSpoiler: false },
  { name: 'Demons', category: 'Cast-Traits', rank: 70, isMediaSpoiler: false, isGeneralSpoiler: false },
  { name: 'Male Protagonist', category: 'Cast-Traits', rank: 95, isMediaSpoiler: false, isGeneralSpoiler: false },
  { name: 'Cyberpunk', category: 'Setting-Universe', rank: 46, isMediaSpoiler: false, isGeneralSpoiler: false },
 ]);
 const out = extractEnrichedThemes('School|Heterosexual|Primarily Adult Cast', aniJson);
 assert.ok(out.includes('School'));
 assert.ok(out.includes('Adult Cast'));
 assert.ok(out.includes('Isekai'));
 assert.ok(out.includes('CGDCT'));
 assert.ok(out.includes('Harem'));
 assert.ok(out.includes('Demons'));
 assert.ok(out.includes('Cyberpunk'));
 assert.ok(!out.includes('Heterosexual'));
 assert.ok(!out.includes('Low Rank Noise'));
 assert.ok(!out.includes('Spoiler Twist'));
 assert.ok(!out.includes('Male Protagonist'));
});

test('normalizeAnimeType and formatVisualStyleTag produce crisp canonical labels', () => {
 assert.equal(normalizeAnimeType('MOVIE'), 'Movie');
 assert.equal(normalizeAnimeType('TV_SHORT'), 'TV Short');
 assert.equal(normalizeAnimeType('SPECIAL'), 'Special');
 assert.equal(normalizeAnimeType('OVA'), 'OVA');

 assert.equal(formatVisualStyleTag('style_modern_glossy'), 'Modern Glossy');
 assert.equal(formatVisualStyleTag('style_3d_cgi'), '3D CGI');
 assert.equal(formatVisualStyleTag('palette_vibrant'), 'Vibrant Palette');
 assert.equal(formatVisualStyleTag('lighting_dark_noir'), 'Dark Noir');
 assert.equal(formatVisualStyleTag('tone_warm'), 'Warm Tone');
 assert.equal(formatVisualStyleTag('era_2010s'), '2010S Era');
});

test('Hentai visual tags (style, palette, lighting, tone, era) flow into getAnimeVisualStyles for Visual Radar', () => {
 const hentai = mk({
  id: 203,
  title: 'Words Worth',
  type: 'OVA',
  year: 1999,
  genres: ['Adventure', 'Fantasy', 'Hentai'],
  themes: ['Demons', 'Magic'],
  artstyles: ['style_retro_cel', 'style_gothic_dark', 'era_1990s'],
  visualPalette: ['palette_vibrant', 'lighting_high_contrast', 'tone_warm'],
 });
 const vis = getAnimeVisualStyles(hentai);
 assert.deepEqual(vis, [
  'style_retro_cel',
  'style_gothic_dark',
  'era_1990s',
  'palette_vibrant',
  'lighting_high_contrast',
  'tone_warm',
 ]);
});

test('buildCatalogOptions isolates SFW vs NSFW genres, themes, and types cleanly', () => {
 const catalog: Anime[] = [
  mk({ id: 1, title: 'Mecha Classic', type: 'TV', year: 1995, genres: ['Action', 'Sci-Fi'], themes: ['Mecha', 'Psychological'], demographics: ['Seinen'] }),
  mk({ id: 2, title: 'Isekai Film', type: 'Movie', year: 2023, genres: ['Fantasy'], themes: ['Isekai', 'Mecha'], demographics: ['Shounen'] }),
  mk({ id: 3, title: 'Adult OVA', type: 'OVA', year: 2018, genres: ['Hentai', 'Romance'], themes: ['School', 'Succubus', 'MILF'], demographics: [] }),
 ];
 const opts = buildCatalogOptions(catalog);
 assert.deepEqual(opts.genres, ['Action', 'Fantasy', 'Romance', 'Sci-Fi']);
 assert.deepEqual(opts.nsfwGenres, ['Hentai']);
 assert.equal(opts.nsfwCount, 1);
 // SFW themes must NOT leak NSFW-only themes like Succubus or MILF
 assert.deepEqual(opts.themes, ['Isekai', 'Mecha', 'Psychological']);
 assert.equal(opts.popularThemes[0], 'Mecha'); // appears twice in SFW
 assert.deepEqual(opts.nsfwThemes, ['MILF', 'School', 'Succubus']);
 assert.ok(opts.popularNsfwThemes.includes('Succubus'));
 assert.deepEqual(opts.demographics, ['Seinen', 'Shounen']);
 assert.deepEqual(opts.types, ['Movie', 'TV']);
 assert.deepEqual(opts.nsfwTypes, ['Movie', 'OVA', 'TV']);
 assert.deepEqual(opts.years, { min: 1995, max: 2023 });
});

test('queryCatalog filters by theme, demographic, type, year/decade, sort, pagination, and NSFW isolation', () => {
 const catalog: Anime[] = [
  mk({ id: 1, title: 'Evangelion', type: 'TV', year: 1995, score: 8.35, popularity: 45, genres: ['Sci-Fi'], themes: ['Mecha', 'Psychological'], demographics: ['Seinen'] }),
  mk({ id: 2, title: 'Akira', type: 'MOVIE', year: 1988, score: 8.16, popularity: 200, genres: ['Sci-Fi'], themes: ['Cyberpunk', 'Psychological'], demographics: ['Seinen'] }),
  mk({ id: 3, title: 'Frieren', type: 'TV', year: 2023, score: 9.3, popularity: 120, genres: ['Fantasy'], themes: ['Iyashikei'], demographics: ['Shounen'] }),
  mk({ id: 4, title: 'Night Shift', type: 'OVA', year: 2022, score: 6.9, popularity: 800, genres: ['Hentai', 'Romance'], themes: ['Succubus', 'Workplace'], demographics: [] }),
 ];

 // NSFW off hides Hentai even when searching by theme
 assert.equal(queryCatalog(catalog, { theme: 'Succubus' }, false).total, 0);
 assert.equal(queryCatalog(catalog, { theme: 'Succubus' }, true).total, 1);

 // Combined Theme + Demographic + Type (normalized MOVIE == Movie)
 const film = queryCatalog(catalog, { theme: 'Psychological', demographic: 'Seinen', type: 'Movie' }, false);
 assert.deepEqual(film.items.map(a => a.id), [2]);

 // Decade & classic & exact year filters
 assert.equal(matchesYearFilter(1988, 'classic'), true);
 assert.equal(matchesYearFilter(1995, '1990s'), true);
 assert.equal(matchesYearFilter(2023, '2020s'), true);
 assert.equal(matchesYearFilter(2023, '2023'), true);
 assert.equal(matchesYearFilter(2023, '2022'), false);
 assert.deepEqual(queryCatalog(catalog, { year: 'classic' }, false).items.map(a => a.id), [2]);
 assert.deepEqual(queryCatalog(catalog, { year: '2020s', sort: 'score' }, true).items.map(a => a.id), [3, 4]);

 // Sorting + pagination
 const byScore = queryCatalog(catalog, { sort: 'score', limit: 2, page: 1 }, false);
 assert.deepEqual(byScore.items.map(a => a.id), [3, 1]);
 const page2 = queryCatalog(catalog, { sort: 'score', limit: 2, page: 2 }, false);
 assert.deepEqual(page2.items.map(a => a.id), [2]);
});
