import assert from 'node:assert/strict';
import test from 'node:test';
import {
  bpmCompatibility,
  camelotCompatibility,
  computeMusicalCuePoints,
  findSmartSkipTarget,
  pickOrbitSatellites,
  scorePlayInteractive,
  type Anime,
  type Profile,
} from '../packages/shared/src/index.ts';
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
import { buildOtoBridge, discoverItunesJpTracks, fetchOtoTrackLyrics, fetchOtoTrackPreview, isAllowedOtoAudioUrl, mapAnimeDnaToMusicVibe } from '../apps/api/src/oto.ts';
import { buildTabiBridge, buildTabiMapUrls } from '../apps/api/src/tabi.ts';
import { buildPlayBridge, buildPlayTrailerSearchUrl, fetchPlayVnDetail, getPlayItemReviews, parseSteamRequirementsHtml, parseVndbReviewsHtml, resolvePlayTrailer } from '../apps/api/src/play.ts';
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

test('PlayMatch refuses fabricated data when DB is empty and VNDB is unreachable', async () => {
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
    assert.equal(res.source, 'empty');
    assert.equal(res.allItems.length, 0);
    assert.equal(res.collections.length, 0);
    assert.ok(res.warning && res.warning.includes('VNDB'));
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

test('PlayMatch interactive sliders adjust Niche vs Popular ranking and real community collections cross-recommend VNs (zero fake shelves)', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () =>
    ({
      ok: true,
      json: async () => ({
        results: [
          {
            id: 'v2002',
            title: 'Steins;Gate',
            alttitle: 'STEINS;GATE',
            released: '2009-10-15',
            rating: 90,
            votecount: 15800,
            length: 4,
            platforms: ['win', 'swi'],
            olang: 'ja',
            languages: ['ja', 'en', 'vi'],
            developers: [{ name: '5pb.' }],
            description: 'Lab members accidentally invent a time machine.',
            image: { url: 'https://example.com/sg-cover.jpg', sexual: 0 },
            screenshots: [{ url: 'https://example.com/sg-cg1.jpg', thumbnail: 'https://example.com/sg-cg1t.jpg', sexual: 0, violence: 0 }],
            tags: [{ name: 'Science Fiction', category: 'cont', rating: 3 }, { name: 'Time Travel', category: 'cont', rating: 3 }],
          },
          {
            id: 'v751',
            title: 'Saya no Uta',
            released: '2003-12-26',
            rating: 83,
            votecount: 12100,
            length: 2,
            platforms: ['win'],
            olang: 'ja',
            languages: ['ja', 'en'],
            developers: [{ name: 'Nitroplus' }],
            description: 'A haunting psychological horror tale.',
            image: { url: 'https://example.com/saya.jpg', sexual: 0 },
            screenshots: [{ url: 'https://example.com/saya-cg.jpg', thumbnail: 'https://example.com/saya-cgt.jpg', sexual: 0, violence: 0 }],
            tags: [{ name: 'Horror', category: 'cont', rating: 3 }, { name: 'Psychological', category: 'cont', rating: 3 }, { name: 'Denpa', category: 'cont', rating: 2.6 }],
          },
          {
            id: 'v29661',
            title: 'Milk inside a bag of milk',
            released: '2020-08-26',
            rating: 76,
            votecount: 95,
            length: 1,
            platforms: ['win'],
            olang: 'ru',
            languages: ['en', 'ru'],
            developers: [{ name: 'Nikita Kryukov' }],
            description: 'A short surreal psychological indie vignette.',
            image: { url: 'https://example.com/milk.jpg', sexual: 0 },
            screenshots: [{ url: 'https://example.com/milk-cg.jpg', thumbnail: 'https://example.com/milk-cgt.jpg', sexual: 0, violence: 0 }],
            tags: [{ name: 'Psychological', category: 'cont', rating: 3 }, { name: 'Denpa', category: 'cont', rating: 2.8 }],
          },
        ],
      }),
    }) as Response;
  try {
    const base = await buildPlayBridge({
      topGenres: ['Psychological', 'Horror'],
      topThemes: ['Denpa'],
      topVisual: [],
      feedback: [{ itemId: 'v751', action: 'played', title: 'Saya no Uta', tags: ['Horror', 'Psychological'] }],
      communityCollections: [
        {
          id: 'shelf-community-denpa',
          title: 'Real User Denpa Shelf',
          curator: 'OtherCurator',
          curatorTag: 'Community Niche Shelf',
          description: 'Short surreal psychological hidden gems',
          nicheTags: ['Denpa', 'Psychological'],
          itemIds: ['v751', 'v29661'],
          isUserOwned: false,
          sourceKind: 'animatch',
        },
      ],
    });

    // Zero fake shelves: only the 1 real community collection passed in should exist
    assert.equal(base.collections.length, 1);
    assert.equal(base.collections[0].id, 'shelf-community-denpa');
    assert.equal(base.catalogStats?.vietnameseCount, 1);
    assert.equal(base.catalogStats?.indieNonJpCount, 1);
    // Zero fake/synthesized reviews when none were cached or submitted
    assert.equal(base.allItems.find((x) => x.id === 'v2002')?.reviews.length, 0);

    // Cross-collection co-occurrence boosts Milk inside a bag of milk (v29661) via shared shelf with Saya no Uta (v751)
    const milk = base.allItems.find((x) => x.id === 'v29661');
    assert.ok(milk?.crossCollectionBoost);
    assert.ok(milk.crossCollectionBoost.viaCollections.includes('Real User Denpa Shelf'));
    assert.equal(milk.heroImageUrl, 'https://example.com/milk-cg.jpg');

    // Dragging Popular↔Niche slider to 95 (Deep Niche) + Short bucket surfaces niche short gem first
    const nicheShort = scorePlayInteractive(
      base.allItems,
      base.collections,
      { topGenres: ['Psychological', 'Horror'], topThemes: ['Denpa'], savedPositiveIds: ['v751'] },
      { nicheLevel: 95, recencyLevel: 85, lengthBucket: 'short', dnaWeight: 50, seedIds: ['v751'] }
    );
    assert.ok(nicheShort.items.length >= 2);
    assert.ok(nicheShort.items.every((x) => x.lengthCode <= 2));
    assert.equal(nicheShort.items[0].id, 'v29661');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('PlayMatch parses real VNDB HTML player reviews and merges them with Community + Steam WebAPI reviews', async () => {
  const sampleVndbHtml = `
    <article><h1>Reviews</h1><p class="browseopts"><a href="/v2002/reviews#review" class="optselected">All (83)</a></p></article>
    <article><div><span>Short by <a href="/u199253">lacsativ</a> on 2021-07-29</span><span>10/10</span></div><div></div><div><span>&lt;<a href="/report/w2495">report</a>></span>Great starting point for beginners who want &quot;true&quot; visual novels.<br><br>Solidified my interest in the medium.</div><div><a href="/w2495#threadstart">1 comment</a><span><small> 10 points</small></span></div></article>
    <article><div><span>Medium by <a href="/u199918">23804</a> on 2022-05-04</span><span>6/10</span></div><div></div><div><span>&lt;<a href="/report/w4250">report</a>></span>Expected a tighter sci-fi plot <span class="spoiler">secret twist</span>... <a href="/w4250#review"> Read more »</a></div><div><small> 4 points</small></div></article>
  `;
  const parsed = parseVndbReviewsHtml(sampleVndbHtml, 'v2002');
  assert.equal(parsed.totalAvailable, 83);
  assert.equal(parsed.reviews.length, 2);
  assert.equal(parsed.reviews[0].author, 'lacsativ');
  assert.equal(parsed.reviews[0].score, 100);
  assert.equal(parsed.reviews[0].helpfulCount, 10);
  assert.equal(parsed.reviews[0].sourceUrl, 'https://vndb.org/w2495');
  assert.equal(parsed.reviews[1].recommended, false);
  assert.equal(parsed.reviews[1].hasSpoiler, true);

  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    const s = String(url);
    if (s.includes('vndb.org/v99999/reviews')) {
      return { ok: true, text: async () => sampleVndbHtml } as Response;
    }
    if (s.includes('api.steampowered.com/IUserReviewsService/GetAppReviews/v1')) {
      return {
        ok: true,
        json: async () => ({
          response: {
            reviews: [
              {
                recommendationid: '999001',
                voted_up: true,
                review: 'Incredible time-travel thriller with unforgettable lab banter.',
                author: { playtime_forever: 2400 },
                votes_up: 18,
                timestamp_created: 1735689600,
              },
            ],
          },
        }),
      } as Response;
    }
    return { ok: false, json: async () => ({}), text: async () => '' } as Response;
  };
  try {
    const merged = await getPlayItemReviews({
      vnId: 'v99999',
      steamAppId: 412830,
      localReviews: [
        {
          id: 'db-1',
          vnId: 'v99999',
          author: 'LocalPlayer',
          recommended: true,
          score: 95,
          hoursPlayed: 45,
          axes: { story: 5, art: 5, ost: 5, pacing: 4 },
          summary: 'Tác phẩm mở đường hoàn hảo cho dòng Sci-Fi Visual Novel.',
          source: 'Community',
          createdAt: '2026-04-01',
        },
      ],
    });
    assert.equal(merged.reviews[0].source, 'Community');
    assert.ok(merged.reviews.some((r) => r.source === 'VNDB' && r.author === 'lacsativ'));
    assert.ok(merged.reviews.some((r) => r.source === 'Steam' && r.hoursPlayed === 40));
    assert.equal(merged.totalAvailable, 85);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('PlayMatch parses Steam PC requirements HTML and builds full VN detail dossier (publishers, specs, gallery, staff, relations)', async () => {
  const minSpec = parseSteamRequirementsHtml(
    '<strong>Minimum:</strong><br><ul class="bb_ul"><li><strong>OS:</strong> Windows 10 64-bit<br></li><li><strong>Processor:</strong> Intel Core i3<br></li><li><strong>Memory:</strong> 4 GB RAM<br></li><li><strong>Graphics:</strong> DirectX 11 GPU<br></li><li><strong>Storage:</strong> 7 GB available space</li></ul>'
  );
  assert.ok(minSpec);
  assert.equal(minSpec.os, 'Windows 10 64-bit');
  assert.equal(minSpec.processor, 'Intel Core i3');
  assert.equal(minSpec.memory, '4 GB RAM');
  assert.equal(minSpec.storage, '7 GB available space');

  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    const s = String(url);
    if (s.includes('api.vndb.org/kana/vn')) {
      return {
        ok: true,
        json: async () => ({
          results: [
            {
              id: 'v20020',
              title: 'Sample Dossier VN',
              alttitle: 'サンプルVN',
              aliases: ['SDVN'],
              released: '2021-05-10',
              rating: 86,
              votecount: 920,
              length: 4,
              length_minutes: 2100,
              length_votes: 140,
              platforms: ['win', 'swi'],
              languages: ['ja', 'en', 'vi'],
              olang: 'ja',
              description: 'Full detailed synopsis here.',
              developers: [{ name: 'Studio A' }],
              staff: [{ name: 'Writer X', original: 'ライターX', role: 'scenario', note: null }],
              relations: [{ id: 'v20021', title: 'Sample Dossier VN 2', relation: 'seq', relation_official: true }],
              image: { url: 'https://example.com/cover.jpg', sexual: 0 },
              screenshots: [
                { url: 'https://example.com/shot1.jpg', thumbnail: 'https://example.com/shot1t.jpg', sexual: 0, violence: 0 },
                { url: 'https://example.com/shot2.jpg', thumbnail: 'https://example.com/shot2t.jpg', sexual: 0, violence: 0 },
              ],
              tags: [{ name: 'Mystery', category: 'cont', rating: 2.8, spoiler: 0 }],
              extlinks: [{ label: 'Official Site', url: 'https://example.com/vn' }],
            },
          ],
        }),
      } as Response;
    }
    if (s.includes('api.vndb.org/kana/release')) {
      return {
        ok: true,
        json: async () => ({
          results: [
            {
              id: 'r1001',
              title: 'Sample Dossier VN - Steam Edition',
              released: '2022-01-15',
              platforms: ['win'],
              languages: [{ lang: 'en' }],
              voiced: 4,
              engine: 'KiriKiri',
              minage: 15,
              freeware: false,
              producers: [{ developer: false, publisher: true, name: 'Spike Chunsoft' }],
              extlinks: [{ name: 'steam', id: '412830', url: 'https://store.steampowered.com/app/412830/' }],
            },
          ],
        }),
      } as Response;
    }
    if (s.includes('store.steampowered.com/api/appdetails')) {
      return {
        ok: true,
        json: async () => ({
          '412830': {
            success: true,
            data: {
              developers: ['Studio A'],
              publishers: ['Spike Chunsoft'],
              pc_requirements: {
                minimum: '<strong>Minimum:</strong><ul><li><strong>OS:</strong> Windows 10</li><li><strong>Memory:</strong> 4 GB RAM</li></ul>',
                recommended: '<strong>Recommended:</strong><ul><li><strong>OS:</strong> Windows 11</li><li><strong>Memory:</strong> 8 GB RAM</li></ul>',
              },
              screenshots: [],
            },
          },
        }),
      } as Response;
    }
    if (s.includes('api.steamcmd.net/v1/info/412830')) {
      return {
        ok: true,
        json: async () => ({
          data: {
            '412830': {
              common: { controller_support: 'full', review_percentage: 95, oslist: 'windows' },
              extended: { publisher: 'Spike Chunsoft' },
              depots: { '412831': { config: { oslist: 'windows' }, manifests: { public: { size: String(5 * 1024 ** 3) } } } },
            },
          },
        }),
      } as Response;
    }
    return { ok: false, json: async () => ({}), text: async () => '' } as Response;
  };
  try {
    const detail = await fetchPlayVnDetail({ vnId: 'v20020', nsfwEnabled: false });
    assert.ok(detail);
    assert.ok(detail.publishers.includes('Spike Chunsoft'));
    assert.ok(detail.engines.includes('KiriKiri'));
    assert.equal(detail.screenshots.length, 2);
    assert.equal(detail.systemRequirements.source, 'steam-store');
    assert.equal(detail.systemRequirements.minimum?.memory, '4 GB RAM');
    assert.equal(detail.systemRequirements.recommended?.memory, '8 GB RAM');
    assert.equal(detail.systemRequirements.installSizeGb, 5);
    assert.equal(detail.staff[0]?.name, 'Writer X');
    assert.equal(detail.relations[0]?.relation, 'Sequel');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('OtoMatch Sonic Orbit computes harmonic Camelot transitions, 3 branching satellites, phrase cue points, and Smart Cue Skip', async () => {
  // Camelot harmonic wheel checks
  assert.equal(camelotCompatibility('8A', '8A').match, true);
  assert.equal(camelotCompatibility('8A', '9A').match, true);
  assert.equal(camelotCompatibility('8A', '8B').match, true);
  assert.equal(camelotCompatibility('8A', '2A').match, false);

  // BPM compatibility handles double-time / half-time & caps tempo nudge cleanly within ±6%
  const closeBpm = bpmCompatibility(102, 105);
  assert.equal(closeBpm.delta, 3);
  assert.ok(closeBpm.nudgeRate >= 0.94 && closeBpm.nudgeRate <= 1.06);
  const halfTime = bpmCompatibility(88, 176);
  assert.equal(halfTime.delta, 0);

  // Phrase cue points & Smart Cue Skip analysis
  const energy = Array.from({ length: 72 }, (_, i) => (i % 8 === 0 ? 0.25 : 0.72));
  const layout = computeMusicalCuePoints(30, 102, energy);
  assert.ok(layout.cuePoints.length >= 2);
  assert.ok(layout.loopEndSec > layout.loopStartSec + 10);

  const farSkip = findSmartSkipTarget(1.5, 30, layout, energy);
  assert.equal(farSkip.shouldSkip, true);
  assert.ok(farSkip.jumpToSec > 2.5 && farSkip.jumpToSec < farSkip.targetCueSec);
  assert.ok(farSkip.savedSec >= 1.0);

  const nearSkip = findSmartSkipTarget(layout.cuePoints[0] - 0.8, 30, layout, energy);
  assert.equal(nearSkip.shouldSkip, false);

  // Audio proxy allowlist blocks SSRF
  assert.equal(isAllowedOtoAudioUrl('https://audio-ssl.itunes.apple.com/itunes-assets/test.m4a'), true);
  assert.equal(isAllowedOtoAudioUrl('https://is1-ssl.mzstatic.com/preview.m4a'), true);
  assert.equal(isAllowedOtoAudioUrl('http://audio-ssl.itunes.apple.com/test.m4a'), false);
  assert.equal(isAllowedOtoAudioUrl('https://evil.example.com/test.m4a'), false);
  assert.equal(isAllowedOtoAudioUrl('http://127.0.0.1:3001/api/health'), false);

  // Branching satellites pick 3 distinct next tracks (same, lift, drift)
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => ({ ok: false, json: async () => ({}) } as Response);
  try {
    const res = await buildOtoBridge({
      topGenres: ['Romance', 'Drama'],
      topThemes: ['Slice of Life'],
      topVisual: ['era_1980s', 'style_retro_cel'],
      feedback: [],
    });
    const cur = res.allTracks[0];
    assert.ok(res.allTracks.length >= 60);
    assert.ok(cur && cur.bpm > 0 && cur.camelotKey);
    const sats = pickOrbitSatellites(cur, res.allTracks);
    assert.equal(sats.length, 3);
    assert.deepEqual(sats.map((s) => s.kind), ['same', 'lift', 'drift']);
    assert.equal(new Set(sats.map((s) => s.track.id)).size, 3);
    // With 66 diverse tracks covering all Camelot keys & BPM bands, Same Orbit transition should be very smooth (>= 85%)
    assert.ok(sats[0].plan.score >= 85);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('OtoMatch supports lazy single-track preview resolution and live iTunes JP discovery expansion', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    const s = String(url);
    if (s.includes('itunes.apple.com/search')) {
      return {
        ok: true,
        json: async () => ({
          results: [
            {
              trackId: 123456789,
              trackName: 'Midnight Pretenders',
              artistName: 'Tomoko Aran',
              collectionName: 'Fuyukukan',
              releaseDate: '1983-05-28T07:00:00Z',
              primaryGenreName: 'J-Pop',
              previewUrl: 'https://audio-ssl.itunes.apple.com/itunes-assets/sample.m4a',
              artworkUrl100: 'https://is1-ssl.mzstatic.com/image/100x100bb.jpg',
              trackViewUrl: 'https://music.apple.com/jp/album/sample',
            },
          ],
        }),
      } as Response;
    }
    return { ok: false, json: async () => ({}) } as Response;
  };
  try {
    const pv = await fetchOtoTrackPreview('oto-4am-onuki');
    assert.ok(pv);
    assert.equal(pv.previewUrl, 'https://audio-ssl.itunes.apple.com/itunes-assets/sample.m4a');
    assert.match(pv.streamUrl ?? '', /^\/api\/musubi\/oto\/stream\?url=/);

    const discovered = await discoverItunesJpTracks('Tomoko Aran', 8);
    assert.equal(discovered.length, 1);
    assert.equal(discovered[0].title, 'Midnight Pretenders');
    assert.equal(discovered[0].era, '1980s');
    assert.ok(discovered[0].streamUrl?.startsWith('/api/musubi/oto/stream?url='));
  } finally {
    globalThis.fetch = originalFetch;
  }
});
