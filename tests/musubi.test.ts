import assert from 'node:assert/strict';
import test from 'node:test';
import type { Anime, Profile } from '../packages/shared/src/index.ts';
import {
  buildOfflineYomiFallback,
  buildYomiAdaptationState,
  buildYomiBridge,
  computeLocalCrossDomainKnn,
  extractAnimeTasteDna,
  extractPremiseHook,
  scoreYomiCandidate,
} from '../apps/api/src/musubi.ts';
import { extractOfficialReadingLinks } from '../apps/api/src/readingLinks.ts';
import { buildOtoBridge, fetchOtoTrackLyrics, mapAnimeDnaToMusicVibe } from '../apps/api/src/oto.ts';
import { buildTabiBridge, buildTabiMapUrls } from '../apps/api/src/tabi.ts';
import { buildPlayBridge, buildPlayTrailerSearchUrl, resolvePlayTrailer } from '../apps/api/src/play.ts';
import { getGenreExplanationVi } from '../apps/web/src/lib/genreGlossaryVi.ts';

const mkAnime = (overrides: Partial<Anime> & { id: number; title: string }): Anime => ({
  titleEnglish: overrides.title,
  type: 'TV',
  year: 2023,
  score: 9.0,
  popularity: 50,
  episodes: 28,
  status: 'Finished Airing',
  airedFrom: '2023-09-29',
  genres: ['Adventure', 'Drama', 'Fantasy'],
  themes: ['Magic', 'Iyashikei'],
  demographics: ['Shounen'],
  studios: ['Madhouse'],
  synopsis: 'Sample synopsis',
  imageUrl: 'https://example.com/poster.jpg',
  artstyles: ['style_painterly_watercolor', 'era_2020s'],
  visualTags: [],
  visualPalette: ['palette_pastel'],
  entryId: overrides.id,
  prereqId: null,
  ...overrides,
});

const sampleProfile: Profile = {
  id: 'p-1',
  displayName: 'Musubi Tester',
  mode: 'content',
  genres: ['Fantasy', 'Drama'],
  themes: ['Magic'],
  demographics: ['Shounen'],
  artstyles: [],
  nsfwEnabled: false,
};

test('extractAnimeTasteDna extracts top genres, themes, visual styles, and liked/watched seed anime', () => {
  const frieren = mkAnime({ id: 52991, title: 'Frieren' });
  const passTitle = mkAnime({ id: 99, title: 'Passed Show', genres: ['Sports'], themes: ['Racing'] });
  const byId = new Map<number, Anime>([
    [52991, frieren],
    [99, passTitle],
  ]);
  const dna = extractAnimeTasteDna(
    sampleProfile,
    [
      { animeId: 99, action: 'pass' },
      { animeId: 52991, action: 'like' },
    ],
    byId,
  );
  assert.deepEqual(dna.seedAnime.map(a => a.id), [52991]);
  assert.ok(dna.topGenres.includes('Fantasy'));
  assert.ok(dna.topThemes.includes('Magic'));
  assert.ok(dna.topVisual.includes('style_painterly_watercolor'));
  assert.ok(!dna.topGenres.includes('Sports'));
});

test('extractPremiseHook strips source/notes and returns a concise 1-2 sentence hook', () => {
  const hook = extractPremiseHook(
    'The Demon King is defeated in chapter one. Now the immortal elf Frieren must learn what humanity means. (Source: AniList)',
  );
  assert.ok(!hook.includes('Source:'));
  assert.ok(hook.length <= 240);
  assert.match(hook, /Demon King/);
});

test('computeLocalCrossDomainKnn scores Manga/LN from users with similar AniMatch Anime vectors', () => {
  const knn = computeLocalCrossDomainKnn(
    'u-target',
    [
      { profileId: 'u-target', animeId: 1, action: 'like' },
      { profileId: 'u-target', animeId: 2, action: 'like' },
      { profileId: 'u-twin', animeId: 1, action: 'like' },
      { profileId: 'u-twin', animeId: 2, action: 'like' },
      { profileId: 'u-opposite', animeId: 1, action: 'pass' },
      { profileId: 'u-opposite', animeId: 2, action: 'pass' },
    ],
    [
      { profileId: 'u-twin', yomiId: 98263, action: 'want', format: 'MANGA', title: 'Witch Hat Atelier', genres: ['Fantasy'], themes: ['Magic'] },
      { profileId: 'u-opposite', yomiId: 77777, action: 'want', format: 'MANGA', title: 'Opposite Pick', genres: ['Sports'], themes: [] },
    ],
  );
  assert.equal(knn.neighborCount, 1);
  assert.ok((knn.byYomiId.get(98263)?.score ?? 0) > 50);
  assert.equal(knn.byYomiId.get(98263)?.neighborCount, 1);
  assert.equal(knn.byYomiId.get(98263)?.avgSimilarity, 1);
  assert.equal(knn.byYomiId.has(77777), false);
});

test('scoreYomiCandidate produces detailed CF breakdown with Community votes, Local User-KNN, and Reader Reviews', () => {
  const scored = scoreYomiCandidate(
    {
      genres: ['Fantasy', 'Drama'],
      themes: ['Magic'],
      score: 8.8,
      format: 'MANGA',
      reviews: [{ id: 1, author: 'ReaderA', score: 94, rating: 40, ratingAmount: 42, summary: 'Masterpiece.', source: 'AniList' }],
    },
    ['Fantasy', 'Drama'],
    ['Magic'],
    ['style_painterly_watercolor'],
    {
      communitySources: [{ fromTitle: 'Frieren', votes: 142 }],
      localKnn: { score: 82, neighborCount: 2, avgSimilarity: 0.88 },
    },
  );
  assert.equal(scored.cf.method, 'hybrid-cf');
  assert.equal(scored.cf.totalCommunityVotes, 142);
  assert.equal(scored.cf.localNeighborCount, 2);
  assert.ok(scored.cf.communityCfScore >= 85);
  assert.ok(scored.cf.evidence.some(e => e.kind === 'community-cf'));
  assert.ok(scored.cf.evidence.some(e => e.kind === 'user-knn'));
  assert.match(scored.cf.detailedReason, /\+142/);
  assert.match(scored.cf.detailedReason, /94\/100/);
});

test('buildYomiAdaptationState builds live Yomi Radar and saved Reading List from swipes', () => {
  const state = buildYomiAdaptationState([
    { profileId: 'p-1', yomiId: 1, action: 'want', format: 'NOVEL', title: '86', genres: ['Sci-Fi', 'Drama'], themes: ['Military'] },
    { profileId: 'p-1', yomiId: 2, action: 'pass', format: 'MANGA', title: 'Skip Me', genres: ['Sports'], themes: ['Racing'] },
  ]);
  assert.equal(state.stats.wants, 1);
  assert.equal(state.stats.passes, 1);
  assert.equal(state.saved.length, 1);
  assert.equal(state.radar.formats[0]?.name, 'Light Novel');
  assert.ok(state.radar.genres.some(g => g.name === 'Sci-Fi'));
});

test('buildYomiBridge fetches 2-hop Community CF + Reader Reviews and falls back cleanly offline', async () => {
  const frieren = mkAnime({ id: 52991, title: 'Frieren' });
  const originalFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => {
    calls++;
    if (calls === 1) {
      return {
        ok: true,
        json: async () => ({
          data: {
            a0: {
              idMal: 52991,
              relations: {
                edges: [
                  {
                    relationType: 'SOURCE',
                    node: {
                      id: 118586,
                      type: 'MANGA',
                      format: 'MANGA',
                      status: 'RELEASING',
                      chapters: 138,
                      volumes: 13,
                      averageScore: 88,
                      popularity: 95000,
                      siteUrl: 'https://anilist.co/manga/118586',
                      startDate: { year: 2020 },
                      title: { romaji: 'Sousou no Frieren', english: "Frieren: Beyond Journey's End", native: '葬送のフリーレン' },
                      genres: ['Adventure', 'Drama', 'Fantasy'],
                      tags: [{ name: 'Magic', rank: 90, isMediaSpoiler: false, isGeneralSpoiler: false }],
                      coverImage: { extraLarge: 'https://example.com/frieren-manga.jpg' },
                      description: 'Original manga story.',
                      reviews: {
                        nodes: [
                          { id: 501, summary: 'Deeply moving fantasy masterpiece.', score: 94, rating: 77, ratingAmount: 80, user: { name: 'Kuro' } },
                        ],
                      },
                      recommendations: {
                        nodes: [
                          {
                            rating: 192,
                            mediaRecommendation: {
                              id: 98263,
                              type: 'MANGA',
                              format: 'MANGA',
                              status: 'RELEASING',
                              chapters: 84,
                              volumes: 13,
                              averageScore: 87,
                              popularity: 60000,
                              siteUrl: 'https://anilist.co/manga/98263',
                              startDate: { year: 2016 },
                              title: { romaji: 'Tongari Boushi no Atelier', english: 'Witch Hat Atelier', native: 'とんがり帽子のアトリエ' },
                              genres: ['Adventure', 'Drama', 'Fantasy'],
                              tags: [{ name: 'Magic', rank: 92, isMediaSpoiler: false, isGeneralSpoiler: false }],
                              coverImage: { extraLarge: 'https://example.com/wha.jpg' },
                              description: 'Magic drawn with ink.',
                              reviews: {
                                nodes: [
                                  { id: 502, summary: 'Breathtaking panel work and magic system.', score: 96, rating: 120, ratingAmount: 125, user: { name: 'InkFan' } },
                                ],
                              },
                            },
                          },
                        ],
                      },
                    },
                  },
                ],
              },
            },
          },
        }),
      } as Response;
    }
    return {
      ok: true,
      json: async () => ({ data: { manga: { media: [] }, novels: { media: [] } } }),
    } as Response;
  };
  try {
    const res = await buildYomiBridge(null, {
      profile: sampleProfile,
      seedAnime: [frieren],
      topGenres: ['Fantasy', 'Drama'],
      topThemes: ['Magic'],
      topVisual: ['style_painterly_watercolor'],
    });
    assert.equal(res.source, 'anilist');
    assert.equal(res.adaptations.length, 1);
    assert.equal(res.adaptations[0].reviews.length, 1);
    assert.equal(res.coldStart.length, 1);
    assert.equal(res.coldStart[0].id, 98263);
    assert.equal(res.coldStart[0].cf.totalCommunityVotes, 192);
    assert.equal(res.coldStart[0].reviews[0].author, 'InkFan');
    // Swipe deck must EXCLUDE direct anime adaptation (118586) and only include OTHER works (98263)
    assert.deepEqual(res.deck.map(x => x.id), [98263]);
  } finally {
    globalThis.fetch = originalFetch;
  }

  const fallback = buildOfflineYomiFallback(
    {
      profile: sampleProfile,
      seedAnime: [frieren],
      topGenres: ['Fantasy', 'Drama'],
      topThemes: ['Magic'],
      topVisual: ['style_painterly_watercolor'],
    },
    'offline test',
  );
  assert.equal(fallback.source, 'offline-fallback');
  assert.ok(fallback.adaptations.some(x => x.id === 118586));
  assert.ok(!fallback.deck.some(x => x.id === 118586));
  assert.ok(fallback.deck.length >= 5);
  assert.ok(fallback.deck.every(x => x.reviews.length > 0 && x.cf.detailedReason.length > 10));
});

test('extractOfficialReadingLinks keeps only licensed JP -> EN platforms and blocks scanlation/social/other languages', () => {
  const links = extractOfficialReadingLinks([
    { site: 'MANGA Plus', url: 'https://mangaplus.shueisha.co.jp/titles/100', type: 'STREAMING', language: 'English', isDisabled: false },
    { site: 'Shonen Jump+', url: 'https://shonenjumpplus.com/episode/100', type: 'STREAMING', language: 'Japanese', isDisabled: false },
    { site: 'BOOK☆WALKER Global', url: 'https://global.bookwalker.jp/series/100', type: 'INFO', language: 'English', isDisabled: false },
    { site: 'BOOK☆WALKER', url: 'https://bookwalker.jp/series/100', type: 'INFO', language: 'Japanese', isDisabled: false },
    { site: 'MangaDex', url: 'https://mangadex.org/title/abc', type: 'INFO', language: 'English', isDisabled: false },
    { site: 'Twitter', url: 'https://x.com/official', type: 'SOCIAL', language: 'Japanese', isDisabled: false },
    { site: 'French Store', url: 'https://mangaplus.shueisha.co.jp/titles/fr', type: 'STREAMING', language: 'French', isDisabled: false },
    { site: 'Disabled Link', url: 'https://www.viz.com/dead', type: 'STREAMING', language: 'English', isDisabled: true },
  ]);
  assert.deepEqual(
    links.map(l => [l.name, l.language]),
    [
      ['BOOK☆WALKER JP', 'ja'],
      ['Shonen Jump+', 'ja'],
      ['BOOK☆WALKER Global', 'en'],
      ['MANGA Plus', 'en'],
    ],
  );
});

test('buildYomiBridge expands new Community CF candidates directly from user Want swipes and excludes seen IDs', async () => {
  const originalFetch = globalThis.fetch;
  let capturedQueries: string[] = [];
  let capturedExcludeIds: number[] = [];
  globalThis.fetch = async (_url, init) => {
    const body = JSON.parse(String(init?.body));
    capturedQueries.push(String(body.query || ''));
    if (Array.isArray(body.variables?.excludeIds)) capturedExcludeIds = body.variables.excludeIds;
    if (String(body.query).includes('y0: Media(id: 98263')) {
      return {
        ok: true,
        json: async () => ({
          data: {
            y0: {
              id: 98263,
              title: { romaji: 'Witch Hat Atelier', english: 'Witch Hat Atelier' },
              recommendations: {
                nodes: [
                  {
                    rating: 115,
                    mediaRecommendation: {
                      id: 85135,
                      type: 'MANGA',
                      format: 'MANGA',
                      status: 'FINISHED',
                      chapters: 97,
                      volumes: 14,
                      averageScore: 86,
                      popularity: 70000,
                      siteUrl: 'https://anilist.co/manga/85135',
                      startDate: { year: 2014 },
                      title: { romaji: 'Dungeon Meshi', english: 'Delicious in Dungeon' },
                      genres: ['Adventure', 'Comedy', 'Fantasy'],
                      tags: [{ name: 'Magic', rank: 85, isMediaSpoiler: false, isGeneralSpoiler: false }],
                      coverImage: { extraLarge: 'https://example.com/dm.jpg' },
                      description: 'Cooking monsters inside a living dungeon.',
                      externalLinks: [
                        { site: 'BOOK☆WALKER', url: 'https://bookwalker.jp/series/123', type: 'INFO', language: 'Japanese', isDisabled: false },
                        { site: 'Yen Press', url: 'https://yenpress.com/titles/dm', type: 'INFO', language: 'English', isDisabled: false },
                      ],
                      reviews: { nodes: [] },
                    },
                  },
                ],
              },
            },
          },
        }),
      } as Response;
    }
    return { ok: true, json: async () => ({ data: { manga: { media: [] }, novels: { media: [] } } }) } as Response;
  };
  try {
    const res = await buildYomiBridge(null, {
      profile: sampleProfile,
      seedAnime: [],
      topGenres: ['Fantasy'],
      topThemes: ['Magic'],
      topVisual: [],
      userYomiFeedback: [
        { profileId: 'p-1', yomiId: 98263, action: 'want', format: 'MANGA', title: 'Witch Hat Atelier', genres: ['Fantasy'], themes: ['Magic'] },
      ],
    });
    assert.ok(capturedQueries.some(q => q.includes('y0: Media(id: 98263')));
    assert.ok(capturedExcludeIds.includes(98263));
    assert.equal(res.deck.length, 1);
    assert.equal(res.deck[0].id, 85135);
    assert.match(res.deck[0].cf.detailedReason, /bạn vừa chọn Muốn đọc/);
    assert.deepEqual(res.deck[0].readingLinks.map(l => l.language), ['ja', 'en']);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('OtoMatch maps Anime visual/era/mood DNA to Japanese music genres (not OP/ED) and adapts on feedback', async () => {
  const mapped = mapAnimeDnaToMusicVibe(['Romance'], ['Cyberpunk'], ['era_1980s', 'style_cyberpunk_neon']);
  assert.ok(mapped.targetMusicGenres.includes('City Pop'));
  assert.ok(mapped.targetMusicGenres.includes('Electronic House') || mapped.targetMusicGenres.includes('Technopop'));

  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => ({ ok: false, json: async () => ({}) } as Response);
  try {
    const res = await buildOtoBridge({
      topGenres: ['Romance', 'Drama'],
      topThemes: ['Slice of Life'],
      topVisual: ['era_1980s', 'style_retro_cel'],
      feedback: [{ itemId: 'oto-plastic-love', action: 'want', title: 'Plastic Love', tags: ['City Pop'] }],
    });
    assert.ok(res.allTracks.length >= 20);
    assert.ok(!res.deck.some(t => t.id === 'oto-plastic-love'));
    assert.ok(res.radar.genres.some(g => g.name === 'City Pop'));
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('TabiMatch bridges Anime visual/atmosphere DNA to Japanese cultural spots and updates Tabi Radar', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => ({ ok: false, json: async () => ({}) } as Response);
  try {
    const res = await buildTabiBridge({
      topGenres: ['Sci-Fi', 'Mystery'],
      topThemes: ['Cyberpunk'],
      topVisual: ['style_cyberpunk_neon', 'lighting_dark_noir'],
      feedback: [{ itemId: 'tabi-shinjuku-omoide', action: 'want', title: 'Shinjuku', tags: ['Neon Noir'] }],
    });
    assert.ok(res.allSpots.length >= 13);
    assert.ok(res.allSpots.some(s => s.id === 'tabi-suga-shrine' && s.sceneConnection.animeTitle.includes('Kimi no Na wa.')));
    assert.equal(res.allSpots[0].id, 'tabi-shinjuku-omoide');
    assert.ok(!res.deck.some(s => s.id === 'tabi-shinjuku-omoide'));
    assert.ok(res.radar.regions.some(r => r.name === 'Kanto'));
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('PlayMatch queries VNDB API and falls back cleanly offline when unreachable', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => {
    throw new Error('network down');
  };
  try {
    const res = await buildPlayBridge({
      topGenres: ['Sci-Fi', 'Thriller'],
      topThemes: ['Time Travel'],
      topVisual: [],
      feedback: [{ itemId: 'v2002', action: 'want', title: 'Steins;Gate', tags: ['Sci-Fi'], meta: { lengthLabel: 'Long (30–50h)' } }],
    });
    assert.equal(res.source, 'offline-fallback');
    const sg = res.allItems.find(v => v.id === 'v2002');
    assert.ok(sg);
    assert.ok(Array.isArray(sg.screenshots) && sg.screenshots.length >= 2);
    assert.ok(sg.trailerSearchUrl?.includes('youtube.com/results'));
    assert.ok(!res.deck.some(v => v.id === 'v2002'));
    assert.ok(res.radar.genres.some(g => g.name === 'Sci-Fi'));
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('OtoMatch provides Vietnamese song meanings, instrumental detection, and single-attempt lyrics lookup', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    if (String(url).includes('lrclib.net')) {
      return {
        ok: true,
        json: async () => [{ plainLyrics: 'Totsuzen no kiss ya atsui manazashi de\nKoi no puroguramu wo kuruwasete' }],
      } as Response;
    }
    return { ok: false, json: async () => ({}) } as Response;
  };
  try {
    const inst = await fetchOtoTrackLyrics('oto-arurian-dance');
    assert.ok(inst);
    assert.equal(inst.isInstrumental, true);
    assert.equal(inst.lyrics, null);
    assert.ok(inst.songMeaning && inst.songMeaning.length > 20);

    const vocal = await fetchOtoTrackLyrics('oto-plastic-love');
    assert.ok(vocal);
    assert.equal(vocal.isInstrumental, false);
    assert.equal(vocal.lyricsSource, 'LRCLIB');
    assert.match(vocal.lyrics ?? '', /Totsuzen no kiss/);
    assert.ok(vocal.songMeaning && vocal.songMeaning.includes('tình yêu'));
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('PlayMatch trailer resolver extracts YouTube embed URL and TabiMatch builds Street View + Map embed URLs', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () =>
    ({
      ok: true,
      text: async () => '<html>"videoId":"dQw4w9WgXcQ"</html>',
    }) as Response;
  try {
    const trailer = await resolvePlayTrailer('v-test-trailer', 'Steins;Gate', 2009);
    assert.equal(trailer.trailerYoutubeId, 'dQw4w9WgXcQ');
    assert.equal(trailer.trailerEmbedUrl, 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0');
    assert.equal(trailer.trailerSearchUrl, buildPlayTrailerSearchUrl('Steins;Gate'));
  } finally {
    globalThis.fetch = originalFetch;
  }

  const urls = buildTabiMapUrls(35.6852, 139.7224, 'Đền Suga', 'Tokyo');
  assert.match(urls.streetViewUrl, /map_action=pano&viewpoint=35\.685200,139\.722400/);
  assert.match(urls.streetViewEmbedUrl, /layer=c&cbll=35\.685200,139\.722400.*output=svembed/);
  assert.match(urls.mapEmbedUrl, /q=35\.685200,139\.722400.*output=embed/);
});

test('Vietnamese genre glossary returns localized descriptions for core genres, sub-genres, demographics, and unknown tags', () => {
  const isekai = getGenreExplanationVi('Isekai');
  assert.match(isekai.titleVi, /Dị giới/i);
  assert.ok(isekai.description.length > 20);

  const seinen = getGenreExplanationVi('Seinen');
  assert.match(seinen.titleVi, /trưởng thành/i);

  const fallback = getGenreExplanationVi('Custom Rare Tag');
  assert.equal(fallback.titleVi, 'Custom Rare Tag');
  assert.match(fallback.description, /Custom Rare Tag/);
});
