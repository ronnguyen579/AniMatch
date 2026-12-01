import type { ReadingLang, ReadingLink } from '@animatch/shared';

interface RawExternalLink {
 site?: string | null;
 url?: string | null;
 type?: string | null;
 language?: string | null;
 color?: string | null;
 notes?: string | null;
 isDisabled?: boolean | null;
}

interface OfficialPlatformRule {
 pattern: RegExp;
 name?: string;
 defaultLang: ReadingLang;
}

/** Strict allowlist of official, licensed Manga & Light Novel reading/publisher platforms.
 *  Excludes fan-scanlation aggregators, wikis, trackers, and social networks. */
const OFFICIAL_JP_PLATFORMS: OfficialPlatformRule[] = [
 { pattern: /shonenjumpplus\.com/i, name: 'Shonen Jump+', defaultLang: 'ja' },
 { pattern: /tonarinoyj\.jp/i, name: 'Tonari no Young Jump', defaultLang: 'ja' },
 { pattern: /ynjn\.jp/i, name: 'YanJan!', defaultLang: 'ja' },
 { pattern: /zebrack-comic\.shueisha\.co\.jp/i, name: 'Zebrack (Shueisha)', defaultLang: 'ja' },
 { pattern: /pocket\.shonenmagazine\.com/i, name: 'Magazine Pocket', defaultLang: 'ja' },
 { pattern: /comic-days\.com/i, name: 'Comic DAYS', defaultLang: 'ja' },
 { pattern: /sunday-webry\.com/i, name: 'Sunday Webry', defaultLang: 'ja' },
 { pattern: /urasunday\.com|manga-one\.com/i, name: 'MangaONE / Ura Sunday', defaultLang: 'ja' },
 { pattern: /comic-walker\.com|comic-webnewtype\.com/i, name: 'KadoComi (Kadokawa)', defaultLang: 'ja' },
 { pattern: /web-ace\.jp/i, name: 'Young Ace UP', defaultLang: 'ja' },
 { pattern: /ganganonline\.com|magazine\.jp\.square-enix\.com/i, name: 'Gangan Online', defaultLang: 'ja' },
 { pattern: /manga\.line\.me/i, name: 'LINE Manga', defaultLang: 'ja' },
 { pattern: /piccoma\.com/i, name: 'Piccoma', defaultLang: 'ja' },
 { pattern: /cmoa\.jp/i, name: 'Comic Seymour', defaultLang: 'ja' },
 { pattern: /booklive\.jp/i, name: 'BookLive!', defaultLang: 'ja' },
 { pattern: /ebookjapan\.yahoo\.co\.jp/i, name: 'ebookjapan', defaultLang: 'ja' },
 { pattern: /comic\.pixiv\.net/i, name: 'pixiv Comic', defaultLang: 'ja' },
 { pattern: /seiga\.nicovideo\.jp/i, name: 'Niconico Seiga', defaultLang: 'ja' },
 { pattern: /book\.dmm\.co\.jp/i, name: 'FANZA Books (Official JP)', defaultLang: 'ja' },
 { pattern: /book\.dmm\.com/i, name: 'DMM Books', defaultLang: 'ja' },
 { pattern: /dlsite\.com/i, name: 'DLsite', defaultLang: 'ja' },
 { pattern: /bookwalker\.jp(?!\/)/i, name: 'BOOK☆WALKER JP', defaultLang: 'ja' },
 { pattern: /(?:^|\/\/)bookwalker\.jp/i, name: 'BOOK☆WALKER JP', defaultLang: 'ja' },
 { pattern: /amazon\.co\.jp/i, name: 'Amazon Kindle JP', defaultLang: 'ja' },
 { pattern: /books\.rakuten\.co\.jp/i, name: 'Rakuten Kobo JP', defaultLang: 'ja' },
 { pattern: /kuragebunch\.com/i, name: 'Kurage Bunch', defaultLang: 'ja' },
 { pattern: /championcross\.jp|mangacross\.jp/i, name: 'Champion Cross', defaultLang: 'ja' },
 { pattern: /comic-gardo\.com/i, name: 'Comic Gardo', defaultLang: 'ja' },
 { pattern: /comic-earthstar\.jp/i, name: 'Comic Earth Star', defaultLang: 'ja' },
 { pattern: /comic-meteor\.jp/i, name: 'Comic Meteor', defaultLang: 'ja' },
 { pattern: /mangapark\.jp/i, name: 'Manga Park', defaultLang: 'ja' },
 { pattern: /ganma\.jp/i, name: 'GANMA!', defaultLang: 'ja' },
 { pattern: /cycomi\.com/i, name: 'Cycomi', defaultLang: 'ja' },
 { pattern: /syosetu\.com|kakuyomu\.jp/i, name: 'Web Novel Official (JP)', defaultLang: 'ja' },
 { pattern: /kadokawa\.co\.jp|shueisha\.co\.jp|kodansha\.co\.jp|shogakukan\.co\.jp/i, defaultLang: 'ja' },
];

const OFFICIAL_EN_PLATFORMS: OfficialPlatformRule[] = [
 { pattern: /mangaplus\.shueisha\.co\.jp/i, name: 'MANGA Plus', defaultLang: 'en' },
 { pattern: /viz\.com/i, name: 'VIZ Media', defaultLang: 'en' },
 { pattern: /j-novel\.club/i, name: 'J-Novel Club', defaultLang: 'en' },
 { pattern: /global\.bookwalker\.jp/i, name: 'BOOK☆WALKER Global', defaultLang: 'en' },
 { pattern: /kmanga\.kodansha\.com/i, name: 'K MANGA', defaultLang: 'en' },
 { pattern: /kodansha\.us/i, name: 'Kodansha USA', defaultLang: 'en' },
 { pattern: /yenpress\.com/i, name: 'Yen Press', defaultLang: 'en' },
 { pattern: /sevenseasentertainment\.com/i, name: 'Seven Seas', defaultLang: 'en' },
 { pattern: /global\.manga-up\.com/i, name: 'Manga UP! Global', defaultLang: 'en' },
 { pattern: /squareenixmangaandbooks\.square-enix-games\.com/i, name: 'Square Enix Manga', defaultLang: 'en' },
 { pattern: /azuki\.co/i, name: 'Azuki', defaultLang: 'en' },
 { pattern: /comikey\.com/i, name: 'Comikey', defaultLang: 'en' },
 { pattern: /fakku\.net/i, name: 'FAKKU', defaultLang: 'en' },
 { pattern: /irodorilite\.com|irodoricomics\.com/i, name: 'Irodori Comics', defaultLang: 'en' },
 { pattern: /denpa\.pub/i, name: 'Denpa Books', defaultLang: 'en' },
 { pattern: /darkhorse\.com/i, name: 'Dark Horse', defaultLang: 'en' },
 { pattern: /vertical-inc\.com/i, name: 'Vertical', defaultLang: 'en' },
 { pattern: /onepeacebooks\.com/i, name: 'One Peace Books', defaultLang: 'en' },
 { pattern: /crossinfworld\.com/i, name: 'Cross Infinite World', defaultLang: 'en' },
 { pattern: /tentai\.books|tentaibooks\.com/i, name: 'Tentai Books', defaultLang: 'en' },
 { pattern: /hanashi\.media/i, name: 'Hanashi Media', defaultLang: 'en' },
 { pattern: /crunchyroll\.com/i, name: 'Crunchyroll Manga', defaultLang: 'en' },
 { pattern: /webtoons\.com/i, name: 'WEBTOON', defaultLang: 'en' },
 { pattern: /tapas\.io/i, name: 'Tapas', defaultLang: 'en' },
 { pattern: /amazon\.com/i, name: 'Amazon Kindle', defaultLang: 'en' },
 { pattern: /kobo\.com/i, name: 'Rakuten Kobo', defaultLang: 'en' },
 { pattern: /barnesandnoble\.com/i, name: 'Barnes & Noble', defaultLang: 'en' },
 { pattern: /bookshop\.org/i, name: 'Bookshop.org', defaultLang: 'en' },
];

const BLOCKED_DOMAINS = /(?:twitter\.com|x\.com|instagram\.com|facebook\.com|youtube\.com|tiktok\.com|wikipedia\.org|reddit\.com|myanimelist\.net|anilist\.co|mangaupdates\.com|mangadex\.org|nhentai|hitomi\.la|e-hentai|exhentai|mangakakalot|manganelo|manganato|kissmanga)/i;

/** Classify and filter AniList externalLinks to official licensed JP & EN reading platforms ONLY.
 *  Strictly prioritizes Japanese (ja) -> English (en) and deduplicates cleanly. */
export function extractOfficialReadingLinks(rawLinks?: RawExternalLink[] | null): ReadingLink[] {
 if (!Array.isArray(rawLinks) || !rawLinks.length) return [];
 const results: ReadingLink[] = [];
 const seenUrls = new Set<string>();
 const seenNameLang = new Set<string>();

 for (const raw of rawLinks) {
  if (!raw || raw.isDisabled) continue;
  const url = String(raw.url ?? '').trim();
  if (!/^https?:\/\//i.test(url)) continue;
  if (BLOCKED_DOMAINS.test(url)) continue;

  const langStr = String(raw.language ?? '').trim().toLowerCase();
  const isOtherLang = langStr && !['japanese', 'english', 'ja', 'en'].includes(langStr);
  if (isOtherLang) continue;

  // Match EN global subdomains BEFORE JP catch-alls (e.g. global.bookwalker.jp vs bookwalker.jp)
  const enMatch = OFFICIAL_EN_PLATFORMS.find(r => r.pattern.test(url));
  const jpMatch = enMatch ? undefined : OFFICIAL_JP_PLATFORMS.find(r => r.pattern.test(url));
  const matched = enMatch ?? jpMatch;

  // Also accept AniList STREAMING/INFO links explicitly tagged Japanese/English if they are publisher links
  // Only allow unmatched links when AniList explicitly classifies type === 'STREAMING' (official digital reader)
  if (!matched && raw.type !== 'STREAMING') continue;

  let language: ReadingLang;
  if (langStr === 'japanese' || langStr === 'ja') language = 'ja';
  else if (langStr === 'english' || langStr === 'en') language = 'en';
  else if (matched) language = matched.defaultLang;
  else continue;

  const cleanUrl = url.replace(/\/+$/, '');
  const name = matched?.name || String(raw.site ?? '').trim() || new URL(url).hostname.replace(/^www\./, '');
  const dedupeKey = `${name.toLowerCase()}::${language}`;
  if (seenUrls.has(cleanUrl) || seenNameLang.has(dedupeKey)) continue;
  seenUrls.add(cleanUrl);
  seenNameLang.add(dedupeKey);

  results.push({
   name,
   url,
   language,
   languageLabel: language === 'ja' ? 'Tiếng Nhật' : 'English',
   notes: raw.notes ? String(raw.notes).trim() : null,
   color: raw.color ? String(raw.color).trim() : null,
   source: 'AniList',
  });
 }

 // Strict priority: Japanese (0) -> English (1), then alphabetical
 return results.sort((a, b) => {
  const pa = a.language === 'ja' ? 0 : 1;
  const pb = b.language === 'ja' ? 0 : 1;
  return pa - pb || a.name.localeCompare(b.name);
 });
}
