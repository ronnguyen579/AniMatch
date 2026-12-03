import { expect, test, type Page } from '@playwright/test';

const MOCK_OPTIONS = {
  totalCount: 12156,
  genres: ['Action', 'Drama', 'Fantasy', 'Romance', 'Sci-Fi'],
  nsfwGenres: ['Ecchi', 'Erotica', 'Hentai'],
  nsfwCount: 998,
  themes: ['CGDCT', 'Cyberpunk', 'Harem', 'Isekai', 'Mecha', 'Psychological', 'School'],
  popularThemes: ['School', 'Mecha', 'Isekai', 'Psychological', 'CGDCT', 'Harem'],
  nsfwThemes: ['MILF', 'Succubus', 'Netorare'],
  popularNsfwThemes: ['Succubus', 'MILF', 'Harem', 'School'],
  tagCounts: { Action: 2410, Fantasy: 1850, Mecha: 691, Isekai: 248, Cyberpunk: 110, Psychological: 270, School: 1125 },
  nsfwTagCounts: { Action: 2430, Fantasy: 1917, Hentai: 998, Succubus: 48, MILF: 104, Mecha: 692, Isekai: 248 },
  demographics: ['Josei', 'Kids', 'Seinen', 'Shoujo', 'Shounen'],
  demographicCounts: { Shounen: 1920, Seinen: 1140, Shoujo: 640, Kids: 420, Josei: 185 },
  types: ['Movie', 'TV'],
  nsfwTypes: ['Movie', 'ONA', 'OVA', 'Special', 'TV'],
  years: { min: 1970, max: 2026 },
  artstyles: ['style_modern_glossy', 'style_gothic_dark', 'palette_vibrant'],
  artstyleCount: 3,
};

const ANIME_CATALOG = [
  {
    id: 1,
    title: 'Cowboy Bebop',
    titleEnglish: 'Cowboy Bebop',
    type: 'TV',
    year: 1998,
    score: 8.75,
    popularity: 41,
    episodes: 26,
    status: 'Finished Airing',
    airedFrom: '1998-04-03',
    genres: ['Action', 'Sci-Fi'],
    themes: ['Space', 'Psychological'],
    demographics: ['Seinen'],
    studios: ['Sunrise'],
    synopsis: 'A ragtag crew of bounty hunters chases criminals across the solar system.',
    imageUrl: '',
    artstyles: ['style_retro_cel', 'era_1990s'],
    visualTags: [],
    visualPalette: ['lighting_dark_noir', 'tone_warm'],
    entryId: 1,
    prereqId: null,
  },
  {
    id: 2,
    title: 'Frieren: Beyond Journey\'s End',
    titleEnglish: 'Frieren',
    type: 'TV',
    year: 2023,
    score: 9.3,
    popularity: 80,
    episodes: 28,
    status: 'Finished Airing',
    airedFrom: '2023-09-29',
    genres: ['Drama', 'Fantasy'],
    themes: ['Isekai', 'School'],
    demographics: ['Shounen'],
    studios: ['Madhouse'],
    synopsis: 'An elven mage reflects on humanity after her party defeats the Demon King.',
    imageUrl: '',
    artstyles: ['style_painterly_watercolor', 'era_2020s'],
    visualTags: [],
    visualPalette: ['palette_pastel', 'lighting_bright_airy'],
    entryId: 2,
    prereqId: null,
  },
  {
    id: 203,
    title: 'Words Worth',
    titleEnglish: 'Words Worth',
    type: 'OVA',
    year: 1999,
    score: 6.4,
    popularity: 1818,
    episodes: 5,
    status: 'Finished Airing',
    airedFrom: '1999-08-25',
    genres: ['Fantasy', 'Hentai'],
    themes: ['Succubus', 'MILF'],
    demographics: [],
    studios: ['ARMS'],
    synopsis: 'A dark fantasy OVA set between warring tribes of Light and Shadow.',
    imageUrl: '',
    artstyles: ['style_gothic_dark', 'era_1990s'],
    visualTags: [],
    visualPalette: ['lighting_high_contrast', 'tone_warm'],
    entryId: 203,
    prereqId: null,
  },
];

async function installMockApi(page: Page) {
  let profile = {
    id: '00000000-0000-0000-0000-000000000001',
    displayName: 'Anime Explorer',
    mode: 'content',
    genres: ['Action'],
    themes: ['Mecha'],
    demographics: ['Seinen'],
    artstyles: [],
    lengthPreference: 'all',
    pastGenres: [],
    exploreGenres: [],
    nsfwEnabled: false,
  };
  let likes = 0;
  let likedIds: number[] = [];

  await page.route('**/api/**', async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const path = url.pathname;
    const method = req.method();

    if (path === '/api/options') {
      return route.fulfill({ json: MOCK_OPTIONS });
    }
    if (path === '/api/profile' && method === 'POST') {
      const body = req.postDataJSON();
      profile = { ...profile, ...body };
      return route.fulfill({ status: 201, json: { token: 'a'.repeat(64), profile } });
    }
    if (path === '/api/profile' && method === 'PUT') {
      const body = req.postDataJSON();
      profile = { ...profile, ...body };
      return route.fulfill({ json: { profile } });
    }
    if (path === '/api/profile' && method === 'GET') {
      return route.fulfill({ json: { profile, history: likedIds.map((id, i) => ({ id: i + 1, animeId: id, action: 'like', createdAt: new Date().toISOString() })) } });
    }
    if (path === '/api/recommendations') {
      const pool = ANIME_CATALOG.filter((a) => (profile.nsfwEnabled || !a.genres.includes('Hentai')) && !likedIds.includes(a.id));
      const items = pool.map((anime, idx) => ({
        anime,
        relevance: 0.92 - idx * 0.05,
        contentScore: 0.85,
        visualScore: 0.78,
        explanation: `Phù hợp với gu ${profile.mode}: Genre ${anime.genres[0]} · Theme ${anime.themes[0] ?? 'N/A'}.`,
      }));
      return route.fulfill({ json: { items, pivot: { active: false, reason: null }, totalHistory: likes } });
    }
    if (path === '/api/vibe') {
      const visual = likes > 0
        ? [
            { name: 'style_gothic_dark', count: 2, passes: 0, score: 2.0 },
            { name: 'lighting_high_contrast', count: 2, passes: 0, score: 1.8 },
            { name: 'tone_warm', count: 1, passes: 0, score: 1.2 },
            { name: 'era_1990s', count: 1, passes: 0, score: 1.0 },
          ]
        : [];
      const genres = likes > 0
        ? [
            { name: 'Action', count: 1, passes: 0, score: 1.0 },
            { name: 'Sci-Fi', count: 1, passes: 0, score: 1.0 },
            { name: 'Fantasy', count: 1, passes: 0, score: 1.0 },
          ]
        : [];
      return route.fulfill({
        json: {
          genres,
          themes: likes > 0 ? [{ name: 'Psychological', count: 1, passes: 0, score: 1.0 }] : [],
          visual,
          visualCoverage: likes,
          lastLikeGenres: likes > 0 ? ['Action'] : [],
          lastAction: likes > 0 ? 'like' : null,
          likes,
          passes: 0,
          total: likes,
        },
      });
    }
    if (path === '/api/feedback' && method === 'POST') {
      const body = req.postDataJSON();
      likes++;
      likedIds.push(body.animeId);
      return route.fulfill({ json: { ok: true, id: likes, unlocked: body.action === 'watched' ? [{ id: 999, title: 'Sequel Part 2' }] : [] } });
    }
    if (path === '/api/library') {
      return route.fulfill({ json: { history: [], liked: ANIME_CATALOG.filter((a) => likedIds.includes(a.id)), passed: [], watched: [], watchlist: [] } });
    }
    if (path.startsWith('/api/watchlist/')) {
      return route.fulfill({ json: { ok: true } });
    }
    if (path === '/api/anime') {
      let list = ANIME_CATALOG.filter((a) => profile.nsfwEnabled || !a.genres.includes('Hentai'));
      const theme = url.searchParams.get('theme') || '';
      const demo = url.searchParams.get('demographic') || '';
      const type = url.searchParams.get('type') || '';
      const year = url.searchParams.get('year') || '';
      if (theme) list = list.filter((a) => a.themes.includes(theme));
      if (demo) list = list.filter((a) => a.demographics.includes(demo));
      if (type) list = list.filter((a) => a.type.toLowerCase() === type.toLowerCase());
      if (year === '1990s') list = list.filter((a) => a.year >= 1990 && a.year < 2000);
      return route.fulfill({ json: { total: list.length, page: 1, limit: 32, items: list } });
    }
    if (/^\/api\/anime\/\d+\/media$/.test(path)) {
      return route.fulfill({
        json: {
          imageUrl: '',
          trailerYoutubeId: null,
          trailerTitle: null,
          trailerSource: null,
          streamingLinks: [
            { name: 'Netflix', url: 'https://www.netflix.com/title/1', language: 'vi', languageLabel: 'Vietsub / Engsub', vietsubLikely: true, source: 'AniList' },
          ],
          source: 'anilist',
          imageQuality: 'standard',
        },
      });
    }
    if (/^\/api\/franchise\/\d+$/.test(path)) {
      return route.fulfill({ json: { animeId: 1, title: 'Cowboy Bebop', source: 'anilist', warning: null, locked: false, prequels: [], datasetPrerequisites: [] } });
    }
    if (path === '/api/library/pick-tonight') {
      return route.fulfill({ json: { anime: null, eligibleCount: 0, date: '2026-12-01', reason: 'Empty' } });
    }
    if (path === '/api/musubi/yomi/feedback' && method === 'POST') {
      return route.fulfill({ json: { ok: true, id: 1 } });
    }
    if (path === '/api/musubi/yomi/reviews' && method === 'POST') {
      const body = req.postDataJSON();
      return route.fulfill({
        status: 201,
        json: {
          ok: true,
          review: { id: 999, author: profile.displayName, score: body.score, rating: 1, ratingAmount: 1, summary: body.summary, source: 'Local', createdAt: '2026-12-01' },
        },
      });
    }
    if (path === '/api/musubi/oto') {
      return route.fulfill({
        json: {
          source: 'vibe-catalog',
          dna: { topGenres: ['Action'], topThemes: ['Cyberpunk'], topVisual: ['style_cyberpunk_neon'], targetMoods: ['Neon Night'], targetMusicGenres: ['City Pop'] },
          feedbackStats: { wants: 0, passes: 0, listened: 0, total: 0 },
          radar: { genres: [], moods: [], eras: [] },
          deck: [
            {
              id: 'oto-plastic-love',
              title: 'Plastic Love',
              artist: 'Mariya Takeuchi',
              album: 'VARIETY',
              year: 1984,
              musicGenres: ['City Pop', 'Disco Funk'],
              moods: ['Retro Glamour', 'Nostalgic Night'],
              era: '1980s',
              bpmFeel: 'Mid-groove 102 BPM',
              visualAffinities: ['style_retro_cel'],
              animeDNAHints: ['Romance'],
              culturalStory: 'Biểu tượng City Pop Tokyo thập niên 80.',
              songMeaning: 'Đằng sau nhịp disco hào nhoáng là nỗi cô đơn sau tổn thương tình yêu.',
              isInstrumental: false,
              previewUrl: null,
              artworkUrl: '',
              youtubeId: 'T_lC2O1oIew',
              youtubeEmbedUrl: 'https://www.youtube.com/embed/T_lC2O1oIew?rel=0',
              spotifySearchUrl: 'https://open.spotify.com',
              youtubeMusicUrl: 'https://music.youtube.com',
              matchScore: 94,
              matchedSignals: ['Retro Cel'],
              explanation: 'Vibe-to-Sound Bridge: từ gu Retro Cel sang City Pop.',
            },
          ],
          allTracks: [],
          saved: [],
        },
      });
    }
    if (/^\/api\/musubi\/oto\/[^/]+\/lyrics$/.test(path)) {
      return route.fulfill({
        json: {
          id: 'oto-plastic-love',
          isInstrumental: false,
          lyrics: 'Totsuzen no kiss ya atsui manazashi de\nKoi no puroguramu wo kuruwasete',
          lyricsSource: 'LRCLIB',
          songMeaning: 'Đằng sau nhịp disco hào nhoáng là nỗi cô đơn sau tổn thương tình yêu.',
        },
      });
    }
    if (path === '/api/musubi/play') {
      return route.fulfill({
        json: {
          source: 'vndb',
          warning: null,
          dna: { topGenres: ['Sci-Fi'], topThemes: ['Time Travel'], topVisual: [] },
          feedbackStats: { wants: 0, passes: 0, played: 0, total: 0 },
          radar: { genres: [], themes: [], lengths: [] },
          deck: [
            {
              id: 'v2002',
              title: 'Steins;Gate',
              year: 2009,
              score: 9.0,
              lengthLabel: 'Long (30–50h)',
              platforms: ['WIN'],
              genres: ['Sci-Fi', 'Thriller'],
              themes: ['Time Travel'],
              hook: 'Chiếc lò vi sóng gửi tin nhắn về quá khứ.',
              synopsis: 'Time travel VN.',
              imageUrl: '',
              screenshots: [
                { url: 'https://t.vndb.org/sf/31/251231.jpg', thumbnail: 'https://t.vndb.org/sf.t/31/251231.jpg' },
              ],
              vndbUrl: 'https://vndb.org/v2002',
              trailerYoutubeId: 'uMeR2W19wT0',
              trailerEmbedUrl: 'https://www.youtube-nocookie.com/embed/uMeR2W19wT0?rel=0',
              trailerSearchUrl: 'https://www.youtube.com/results?search_query=Steins+Gate+visual+novel+trailer',
              matchScore: 95,
              matchedTags: ['Sci-Fi'],
              explanation: 'Cross-Domain VN Bridge từ AniMatch.',
            },
          ],
          allItems: [],
          saved: [],
        },
      });
    }
    if (path === '/api/musubi/play/trailer') {
      return route.fulfill({
        json: {
          id: 'v2002',
          title: 'Steins;Gate',
          trailerYoutubeId: 'uMeR2W19wT0',
          trailerEmbedUrl: 'https://www.youtube-nocookie.com/embed/uMeR2W19wT0?rel=0',
          trailerSearchUrl: 'https://www.youtube.com/results?search_query=Steins+Gate+visual+novel+trailer',
          source: 'cache',
        },
      });
    }
    if (path === '/api/musubi/tabi') {
      return route.fulfill({
        json: {
          source: 'curated-cultural-graph',
          dna: { topGenres: ['Sci-Fi'], topThemes: ['Cyberpunk'], topVisual: ['style_cyberpunk_neon'] },
          feedbackStats: { wants: 0, passes: 0, visited: 0, total: 0 },
          radar: { atmospheres: [], regions: [], seasons: [] },
          deck: [
            {
              id: 'tabi-shinjuku-omoide',
              name: 'Shinjuku Omoide Yokocho & Kabukicho',
              nameJa: '新宿・思い出横丁',
              prefecture: 'Tokyo',
              region: 'Kanto',
              bestSeason: 'Autumn / Night',
              atmosphere: ['Neon Noir', 'Cyberpunk Alley'],
              culturalTags: ['Izakaya'],
              visualAffinities: ['style_cyberpunk_neon'],
              animeParallels: ['Akira', 'Psycho-Pass'],
              sceneConnection: {
                animeTitle: 'Kimi no Na wa. (Your Name) — Shinkai Makoto',
                sceneDescription: 'Những góc phố Shinjuku về đêm trong các cảnh chuyển thời gian của Taki.',
                realLifeNote: 'Ngã tư Omoide Yokocho giữ nguyên không khí Tokyo.',
              },
              imageUrl: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b2/Skyscrapers_of_Shinjuku_2009_January.jpg/960px-Skyscrapers_of_Shinjuku_2009_January.jpg',
              hook: 'Con hẻm đèn lồng đỏ dưới ánh neon Shinjuku.',
              culturalStory: 'Kiến trúc Showa giữa lòng Tokyo.',
              travelTip: 'Đi sau 19:00.',
              mapsUrl: 'https://maps.google.com',
              coordinates: { lat: 35.69, lng: 139.69 },
              matchScore: 96,
              matchedSignals: ['Cyberpunk Neon'],
              explanation: 'Visual-to-Place Bridge tại Tokyo.',
            },
          ],
          allSpots: [],
          saved: [],
        },
      });
    }
    if (path === '/api/musubi/yomi') {
      const item1 = {
        id: 118586,
        title: "Frieren: Beyond Journey's End",
        titleEnglish: "Frieren: Beyond Journey's End",
        format: 'MANGA',
        formatLabel: 'Manga',
        status: 'Publishing',
        chapters: 138,
        volumes: 13,
        year: 2020,
        score: 8.8,
        popularity: 95000,
        genres: ['Adventure', 'Drama', 'Fantasy'],
        themes: ['Magic', 'Iyashikei'],
        hook: 'Ma Vương đã bị đánh bại ngay ở chương 1 — hành trình thực sự mới bắt đầu.',
        synopsis: 'Original manga adaptation.',
        imageUrl: '',
        siteUrl: 'https://anilist.co/manga/118586',
        matchScore: 95,
        bridgeKind: 'source',
        sourceAnimeId: 2,
        sourceAnimeTitle: "Frieren: Beyond Journey's End",
        relationType: 'SOURCE',
        matchedTags: ['Fantasy', 'Drama'],
        explanation: 'Community CF: +192 độc giả AniList đồng đề xuất.',
        cf: {
          method: 'hybrid-cf',
          methodLabel: 'Hybrid Community + Local User-KNN',
          communityCfScore: 93,
          localKnnScore: 78,
          dnaAlignmentScore: 91,
          totalCommunityVotes: 192,
          localNeighborCount: 2,
          localAvgSimilarity: 0.86,
          evidence: [
            { kind: 'community-cf', label: '+192 độc giả AniList cùng đề xuất', detail: '192 người đọc Frieren bình chọn' },
            { kind: 'user-knn', label: '2 user cùng gu Anime (86%)', detail: '2 hồ sơ AniMatch tương đồng cũng lưu' },
          ],
          detailedReason: 'Community CF: +192 độc giả AniList đọc Frieren đồng đề xuất · Local User-KNN: 2 user tương đồng 86%.',
        },
        reviews: [
          { id: 501, author: 'KuroganeReads', score: 94, rating: 128, ratingAmount: 135, summary: 'Nhịp kể giàu cảm xúc và chiều sâu nhân vật xuất sắc.', source: 'AniList', createdAt: '2024-06-12' },
        ],
        readingLinks: [
          { name: 'Sunday Webry', url: 'https://www.sunday-webry.com/episode/1', language: 'ja', languageLabel: 'Tiếng Nhật', source: 'AniList' },
          { name: 'VIZ Media', url: 'https://www.viz.com/frieren', language: 'en', languageLabel: 'English', source: 'AniList' },
        ],
      };
      const item2 = {
        id: 100448,
        title: '86--EIGHTY-SIX',
        titleEnglish: '86--EIGHTY-SIX',
        format: 'NOVEL',
        formatLabel: 'Light Novel',
        status: 'Publishing',
        chapters: null,
        volumes: 13,
        year: 2017,
        score: 8.7,
        popularity: 42000,
        genres: ['Action', 'Drama', 'Mecha', 'Sci-Fi'],
        themes: ['Military', 'Dystopian'],
        hook: 'Cuộc chiến không thương vong — bởi những phi công ngoài tiền tuyến bị xóa tên khỏi danh sách con người.',
        synopsis: 'Military sci-fi light novel.',
        imageUrl: '',
        siteUrl: 'https://anilist.co/manga/100448',
        matchScore: 91,
        bridgeKind: 'community-cf',
        matchedTags: ['Action', 'Sci-Fi', 'Mecha'],
        explanation: 'Community CF +136 độc giả · Cross-Domain Bridge.',
        cf: {
          method: 'community-cf',
          methodLabel: 'Community Item-to-Item CF',
          communityCfScore: 88,
          localKnnScore: 0,
          dnaAlignmentScore: 90,
          totalCommunityVotes: 136,
          localNeighborCount: 0,
          localAvgSimilarity: 0,
          evidence: [{ kind: 'community-cf', label: '+136 độc giả AniList cùng đề xuất', detail: '136 người đọc Code Geass bình chọn' }],
          detailedReason: 'Community CF: +136 độc giả AniList bình chọn tương đồng cao.',
        },
        reviews: [
          { id: 502, author: 'SpearheadLN', score: 91, rating: 96, ratingAmount: 102, summary: 'Bản Light Novel khắc họa nội tâm sâu sắc hơn anime.', source: 'AniList', createdAt: '2024-08-05' },
        ],
        readingLinks: [
          { name: 'BOOK☆WALKER JP', url: 'https://bookwalker.jp/series/86', language: 'ja', languageLabel: 'Tiếng Nhật', source: 'AniList' },
          { name: 'Yen Press', url: 'https://yenpress.com/86', language: 'en', languageLabel: 'English', source: 'AniList' },
        ],
      };
      return route.fulfill({
        json: {
          source: 'anilist',
          warning: null,
          dna: {
            topGenres: ['Action', 'Sci-Fi', 'Fantasy'],
            topThemes: ['Mecha', 'Isekai'],
            topVisual: ['style_retro_cel', 'lighting_dark_noir'],
            seedAnimeCount: 2,
            mode: 'content',
          },
          localNeighborsCount: 2,
          feedbackStats: { wants: 0, passes: 0, reads: 0, total: 0 },
          yomiRadar: { genres: [], themes: [], formats: [] },
          deck: [item1, item2],
          adaptations: [item1],
          coldStart: [item2],
          saved: [],
        },
      });
    }
    return route.fulfill({ status: 404, json: { error: 'Not mocked: ' + path } });
  });
}

test('Onboarding -> Swipe Dock + Visual Radar + Detail Modal + Discover Filters + NSFW toggle', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));
  page.on('dialog', (d) => d.accept());

  await installMockApi(page);
  await page.goto('/');

  // 1. Onboarding shows categorized Genres & Sub-Genres with counts + Demographics
  await expect(page.getByRole('heading', { name: /Discover your anime DNA/i })).toBeVisible();
  await expect(page.getByText('Action & Combat')).toBeVisible();
  await expect(page.getByText('Fantasy, Isekai & Sci-Fi')).toBeVisible();
  await page.locator('.genre-card', { hasText: /^Action/ }).click();
  await page.locator('.genre-card', { hasText: /^Mecha/ }).click();
  await page.locator('.genre-card', { hasText: /^Isekai/ }).click();
  await page.getByRole('button', { name: 'Seinen', exact: true }).click();
  await page.getByRole('button', { name: /Start swiping/i }).click();

  // 2. Swipe Mode: card + Motion tactile dock + Sonner toast
  await expect(page.getByRole('heading', { name: 'Cowboy Bebop' })).toBeVisible();
  await page.getByRole('button', { name: /Details/i }).first().click();
  const dialog = page.getByRole('dialog', { name: /Chi tiết anime Cowboy Bebop/i });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText('Retro Cel')).toBeVisible();
  await expect(dialog.getByText('Dark Noir')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();

  // Like card -> Vibe Radar updates & Visual Radar shows formatted labels + Taste DNA bars
  await page.getByRole('button', { name: /Like/i }).first().click();
  await page.getByRole('tab', { name: 'Visual Radar' }).click();
  await expect(page.getByRole('img', { name: /visual radar/i })).toBeVisible();
  await expect(page.locator('.radar-bars').getByText('Gothic Dark')).toBeVisible();

  // Watchlist button triggers Sonner toast
  await page.getByRole('button', { name: /Watchlist/i }).first().click();
  await expect(page.getByText('Đã thêm vào Watchlist')).toBeVisible();

  // 3. Discover tab: Theme + Demographic + Type + Year filters work
  await page.getByRole('button', { name: 'Discover' }).click();
  await expect(page.getByRole('heading', { name: 'Browse Anime' })).toBeVisible();
  await page.getByLabel('Filter by demographic').selectOption('Seinen');
  await expect(page.getByText('1 RESULTS')).toBeVisible();
  await page.getByRole('button', { name: /Reset/i }).click();
  await expect(page.getByText('2 RESULTS')).toBeVisible();

  // 4. NSFW toggle shows 18+ warning confirm dialog and reveals Hentai + 18+ Hot Themes
  await page.getByRole('button', { name: /18\+ NSFW OFF/i }).click();
  await expect(page.getByRole('button', { name: /18\+ NSFW ON/i })).toBeVisible();
  await expect(page.getByText('3 RESULTS')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Succubus', exact: true })).toBeVisible();
  await page.locator('.anime-tile', { hasText: 'Words Worth' }).click();
  const hentaiDialog = page.getByRole('dialog', { name: /Chi tiết anime Words Worth/i });
  await expect(hentaiDialog).toBeVisible();
  await expect(hentaiDialog.getByText('YOUTUBE TRAILER')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(hentaiDialog).toBeHidden();

  // 4b. Preferences sorting + Vietnamese hover tooltip on Genres & Themes
  await page.getByRole('button', { name: 'Preferences' }).click();
  await page.locator('.genre-card', { hasText: /^Isekai/ }).hover();
  const viTooltip = page.getByRole('tooltip');
  await expect(viTooltip).toBeVisible();
  await expect(viTooltip).toContainText(/Dị giới/i);
  const demoGroup = page.getByRole('group', { name: 'Sắp xếp Demographics' });
  await demoGroup.getByRole('button', { name: 'A → Z' }).click();
  const demoChipsAZ = await page.locator('.pref-section-card').first().locator('.chipset .chip').allTextContents();
  expect(demoChipsAZ[0]).toContain('Josei');
  await demoGroup.getByRole('button', { name: 'Z → A' }).click();
  const demoChipsZA = await page.locator('.pref-section-card').first().locator('.chipset .chip').allTextContents();
  expect(demoChipsZA[0]).toContain('Shounen');
  await demoGroup.getByRole('button', { name: 'Số lượng' }).click();
  const demoChipsCount = await page.locator('.pref-section-card').first().locator('.chipset .chip').allTextContents();
  expect(demoChipsCount[0]).toContain('Shounen');
  await page.getByRole('button', { name: 'Discover' }).click();

  // 5. Stealth Musubi Content Lock: hidden until 5 clicks on the A✦ logo (desktop sidebar visible)
  await expect(page.getByRole('region', { name: 'Hệ sinh thái Musubi' })).toBeHidden();
  const logoBtn = page.locator('.sidebar .brand-interactive');
  if (await logoBtn.isVisible()) {
    for (let i = 0; i < 4; i++) {
      await logoBtn.click();
    }
    await expect(page.getByRole('region', { name: 'Hệ sinh thái Musubi' })).toBeHidden();
    await logoBtn.click(); // 5th click triggers Easter Egg!
    const portal = page.getByRole('region', { name: 'Hệ sinh thái Musubi' });
    await expect(portal).toBeVisible();
    // Skip reveal or wait for hub
    const reveal = page.locator('.musubi-reveal');
    if (await reveal.isVisible()) await reveal.click();
    await expect(portal.getByText('YomiMatch').first()).toBeVisible();
    await expect(portal.getByRole('button', { name: /OtoMatch/i })).toBeEnabled();
    await expect(portal.getByRole('button', { name: /PlayMatch/i })).toBeEnabled();
    await expect(portal.getByRole('button', { name: /TabiMatch/i })).toBeEnabled();
    // Verify right-column vertical order: 1) Yomi Radar -> 2) CF Explanation -> 3) Community Consensus
    const rightColOrder = await portal.locator('.yomi-swipe-right > *').evaluateAll((els) => els.map((e) => e.className));
    expect(rightColOrder[0]).toContain('yomi-vibe-radar');
    expect(rightColOrder[1]).toContain('cf-panel');
    expect(rightColOrder[2]).toContain('yomi-reviews-box');
    await expect(portal.getByText('+192 độc giả AniList cùng đề xuất')).toBeVisible();
    await expect(portal.getByText('KuroganeReads').first()).toBeVisible();
    // Open Yomi detail modal and verify Official JP -> EN reading channels
    await portal.getByRole('button', { name: /Reviews \(1\)/i }).click();
    const yomiModal = page.getByRole('dialog', { name: /Chi tiết Frieren/i });
    await expect(yomiModal).toBeVisible();
    await expect(yomiModal.getByText('Kênh đọc bản quyền chính thống (JP · EN)')).toBeVisible();
    await expect(yomiModal.getByText('Sunday Webry')).toBeVisible();
    await expect(yomiModal.getByText('VIZ Media').first()).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(yomiModal).toBeHidden();
    // Switch across unlocked OtoMatch (Lyrics & Meaning), PlayMatch (Game Trailer in Info), TabiMatch (Street View)
    await portal.getByRole('button', { name: /OtoMatch/i }).click();
    await expect(portal.getByRole('heading', { name: 'Plastic Love' })).toBeVisible();
    await expect(portal.getByText(/Đằng sau nhịp disco hào nhoáng/i)).toBeVisible();
    await portal.getByRole('tab', { name: /Lyrics/i }).click();
    await expect(portal.getByText(/Totsuzen no kiss/i)).toBeVisible();

    await portal.getByRole('button', { name: /PlayMatch/i }).click();
    await expect(portal.getByRole('heading', { name: 'Steins;Gate' })).toBeVisible();
    await expect(portal.getByText('Game Trailer & Info')).toBeVisible();
    await expect(portal.locator('iframe[title*="Steins;Gate"]')).toBeVisible();
    await portal.getByRole('button', { name: /Info & Trailer/i }).click();
    const playModal = page.getByRole('dialog', { name: /Thông tin Visual Novel Steins;Gate/i });
    await expect(playModal).toBeVisible();
    await expect(playModal.getByText('Game Trailer & Opening')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(playModal).toBeHidden();

    await portal.getByRole('button', { name: /TabiMatch/i }).click();
    await expect(portal.getByRole('heading', { name: /Shinjuku Omoide Yokocho/i })).toBeVisible();
    await expect(portal.getByText('Street View & Bản đồ thực địa')).toBeVisible();
    await expect(portal.locator('iframe[title*="Google Street View"]')).toBeVisible();
    await portal.getByRole('tab', { name: /Bản đồ/i }).click();
    await expect(portal.locator('iframe[title*="Google Maps"]')).toBeVisible();

    await portal.getByRole('button', { name: /YomiMatch/i }).click();
    await portal.getByRole('tab', { name: /Catalog/i }).click();
    await expect(portal.getByText('86--EIGHTY-SIX')).toBeVisible();
    await portal.getByRole('button', { name: /Quay lại AniMatch/i }).click();
    await expect(portal).toBeHidden();
  }

  // Verify no uncaught page errors and no horizontal overflow
  expect(errors).toEqual([]);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(2);
});
