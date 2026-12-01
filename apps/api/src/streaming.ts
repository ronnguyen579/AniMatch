import type { StreamingLink } from '@animatch/shared';

const ANILIST_TIMEOUT_MS = 5500;
const HEX_COLOR = /^#[0-9a-fA-F]{3,8}$/;

interface RawStreamingInput {
 name: string;
 url: string;
 language?: string | null;
 notes?: string | null;
 color?: string | null;
 source: 'AniList' | 'MyAnimeList';
}

const VALID_URL = (raw: unknown): string | null => {
 if (typeof raw !== 'string') return null;
 const trimmed = raw.trim();
 if (!trimmed) return null;
 try {
  const u = new URL(trimmed);
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
  return u.toString();
 } catch {
  return null;
 }
};

const VALID_COLOR = (raw: unknown): string | null =>
 typeof raw === 'string' && HEX_COLOR.test(raw.trim()) ? raw.trim() : null;

const NON_TARGET_LANGS: Record<string, string> = {
 french: 'Tiếng Pháp',
 german: 'Tiếng Đức',
 spanish: 'Tiếng Tây Ban Nha',
 italian: 'Tiếng Ý',
 portuguese: 'Tiếng Bồ Đào Nha',
 chinese: 'Tiếng Trung',
 korean: 'Tiếng Hàn',
 arabic: 'Tiếng Ả Rập',
 russian: 'Tiếng Nga',
 thai: 'Tiếng Thái',
 indonesian: 'Tiếng Indonesia',
 hebrew: 'Tiếng Do Thái',
 hungarian: 'Tiếng Hungary',
 polish: 'Tiếng Ba Lan',
 turkish: 'Tiếng Thổ Nhĩ Kỳ',
};

const PLATFORM_RANK: Record<string, number> = {
 'muse-vietnam': 1,
 'ani-one-vietnam': 2,
 'fpt-play': 3,
 'vieon': 4,
 'pops': 5,
 'netflix': 10,
 'bilibili-tv': 11,
 'iqiyi': 12,
 'disneyplus': 13,
 'primevideo': 14,
 'wetv': 15,
 'viu': 16,
 'appletv': 17,
 'crunchyroll': 20,
 'muse-asia': 21,
 'ani-one-asia': 22,
 'hidive': 23,
 'hulu': 24,
 'youtube': 25,
 'tubi': 26,
 'retrocrush': 27,
 'abema': 30,
 'danime': 31,
 'unext': 32,
 'niconico': 33,
 'dmm': 34,
 'fanza': 35,
 'animefesta': 36,
 'bandai-channel': 37,
 'lemino': 38,
 'tver': 39,
};

function canonicalPlatformKey(name: string, url: string, notes?: string | null): string {
 let host = '';
 try { host = new URL(url).hostname.toLowerCase().replace(/^www\./, ''); } catch {}
 const combo = `${name} ${notes ?? ''} ${url}`.toLowerCase();
 if (/muse\s*vi[eệ]t\s*nam/.test(combo)) return 'muse-vietnam';
 if (/ani-?one\s*vi[eệ]t\s*nam/.test(combo)) return 'ani-one-vietnam';
 if (/muse\s*asia/.test(combo)) return 'muse-asia';
 if (/ani-?one\s*asia/.test(combo)) return 'ani-one-asia';
 if (host.includes('fptplay') || /fpt\s*play/.test(combo)) return 'fpt-play';
 if (host.includes('vieon') || /\bvieon\b/.test(combo)) return 'vieon';
 if (host.includes('pops.') || /\bpops\b/.test(combo)) return 'pops';
 if (host.includes('netflix.') || /\bnetflix\b/.test(combo)) return 'netflix';
 if (host.includes('bilibili.tv') || /bilibili\s*(global|tv)/.test(combo)) return 'bilibili-tv';
 if (host.includes('bilibili.com')) return 'bilibili-cn';
 if (host.includes('iq.com') || host.includes('iqiyi') || /\biqiyi\b/.test(combo)) return 'iqiyi';
 if (host.includes('disneyplus') || /disney\s*(\+|plus)/.test(combo)) return 'disneyplus';
 if (host.includes('primevideo') || host.includes('amazon.') || /prime\s*video|amazon/.test(combo)) return 'primevideo';
 if (host.includes('wetv.') || /\bwetv\b/.test(combo)) return 'wetv';
 if (host.includes('viu.') || /\bviu\b/.test(combo)) return 'viu';
 if (host.includes('tv.apple.') || /apple\s*tv/.test(combo)) return 'appletv';
 if (host.includes('crunchyroll') || /\bcrunchyroll\b/.test(combo)) return 'crunchyroll';
 if (host.includes('hidive') || /\bhidive\b/.test(combo)) return 'hidive';
 if (host.includes('hulu.') || /\bhulu\b/.test(combo)) return 'hulu';
 if (host.includes('youtube.') || host.includes('youtu.be') || /\byoutube\b/.test(combo)) return 'youtube';
 if (host.includes('tubitv') || /\btubi\b/.test(combo)) return 'tubi';
 if (host.includes('retrocrush') || /retrocrush/.test(combo)) return 'retrocrush';
 if (host.includes('abema.') || /\babema\b/.test(combo)) return 'abema';
 if (host.includes('animestore.docomo') || /d\s*anime\s*store/.test(combo)) return 'danime';
 if (host.includes('unext.') || host.includes('video.unext') || /\bu-?next\b/.test(combo)) return 'unext';
 if (host.includes('nicovideo.') || /niconico/.test(combo)) return 'niconico';
 if (host.includes('fanza') || host.includes('dmm.co.jp')) return 'fanza';
 if (host.includes('tv.dmm.') || /\bdmm\b/.test(combo)) return 'dmm';
 if (host.includes('animefesta') || /animefesta/.test(combo)) return 'animefesta';
 if (host.includes('b-ch.com') || /bandai\s*channel/.test(combo)) return 'bandai-channel';
 if (host.includes('lemino.') || /\blemino\b/.test(combo)) return 'lemino';
 if (host.includes('tver.') || /\btver\b/.test(combo)) return 'tver';
 return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || host;
}

function formatDisplayName(rawName: string, key: string, notes?: string | null): string {
 const trimmed = rawName.trim();
 if (key === 'muse-vietnam') return 'Muse Vietnam (YouTube)';
 if (key === 'ani-one-vietnam') return 'Ani-One Vietnam (YouTube)';
 if (key === 'muse-asia') return 'Muse Asia (YouTube)';
 if (key === 'ani-one-asia') return 'Ani-One Asia (YouTube)';
 if (key === 'bilibili-tv') return 'Bilibili';
 if (key === 'disneyplus') return 'Disney+';
 if (key === 'primevideo') return 'Amazon Prime Video';
 if (key === 'youtube' && notes && notes.trim().length > 0 && notes.trim().length <= 28 && !/^sub|dub|vietnam|asia$/i.test(notes.trim())) {
  return `${notes.trim()} (YouTube)`;
 }
 return trimmed || 'Official Stream';
}

export function classifyStreamingLink(input: RawStreamingInput): StreamingLink | null {
 const url = VALID_URL(input.url);
 if (!url) return null;
 const rawName = (input.name || '').trim();
 if (!rawName) return null;

 const rawLang = (input.language || '').trim().toLowerCase();
 const notes = input.notes?.trim() || null;
 const key = canonicalPlatformKey(rawName, url, notes);
 const displayName = formatDisplayName(rawName, key, notes);
 const combo = `${rawName} ${notes ?? ''} ${url}`.toLowerCase();
 let host = '';
 try { host = new URL(url).hostname.toLowerCase(); } catch {}

 // 1. Explicit Vietnamese official channel or AniList Vietnamese language tag
 const isExplicitVi =
  rawLang === 'vietnamese' ||
  key === 'muse-vietnam' ||
  key === 'ani-one-vietnam' ||
  key === 'fpt-play' ||
  key === 'vieon' ||
  key === 'pops' ||
  /galaxy\s*play|vtvcab|kplus\.vn/i.test(combo) ||
  /\/vi(?:[-_]vn)?(?:\/|$|\?)/i.test(url) ||
  /\bvietnam(ese)?\b/i.test(notes ?? '');

 if (isExplicitVi) {
  return {
   name: displayName,
   url,
   language: 'vi',
   languageLabel: 'Vietsub',
   vietsubLikely: true,
   notes: notes && !displayName.toLowerCase().includes(notes.toLowerCase()) ? notes : null,
   color: VALID_COLOR(input.color),
   source: input.source,
  };
 }

 // 2. Explicit Japanese platform or Japanese-region link
 const isJapanesePlatform =
  rawLang === 'japanese' ||
  host.endsWith('.jp') ||
  ['abema', 'danime', 'unext', 'niconico', 'dmm', 'fanza', 'animefesta', 'bandai-channel', 'lemino', 'tver'].includes(key) ||
  /\b(fod|gyao|telasa|at-x|wowow|hikari\s*tv|animehodai|nhk|tv\s*tokyo|mbs|fuji\s*tv|rakuten\s*tv\s*jp)\b/i.test(combo) ||
  /\bjapan\b/i.test(notes ?? '');

 if (isJapanesePlatform) {
  return {
   name: displayName,
   url,
   language: 'ja',
   languageLabel: 'Tiếng Nhật',
   vietsubLikely: false,
   notes: notes && !displayName.toLowerCase().includes(notes.toLowerCase()) ? notes : null,
   color: VALID_COLOR(input.color),
   source: input.source,
  };
 }

 // 3. Explicit non-VI/EN/JA language or region-locked non-target platform
 const nonTargetByHostOrName =
  key === 'bilibili-cn' ||
  /gamer\.com\.tw|bahamut|myvideo\.net\.tw|friday\.tw|linetv|tencent|youku|acfun|mangotv|laftel|wavve|watcha|tving|naver|animedigitalnetwork|\badn\b|wakanim|akiba\s*pass|aniverse|shahid|vvvvid|animebox|jonu\s*play|anime\s*onegai|clarovideo/i.test(combo);

 if (nonTargetByHostOrName || (rawLang && rawLang !== 'english' && rawLang !== 'vietnamese' && rawLang !== 'japanese')) {
  const mappedLabel =
   NON_TARGET_LANGS[rawLang] ||
   (/gamer\.com\.tw|bahamut|bilibili\.com|youku|tencent|acfun|myvideo|friday/i.test(combo) ? 'Tiếng Trung' :
    /laftel|wavve|watcha|tving|naver/i.test(combo) ? 'Tiếng Hàn' :
    /shahid/i.test(combo) ? 'Tiếng Ả Rập' :
    /adn|animedigitalnetwork/i.test(combo) ? 'Tiếng Pháp' :
    rawLang ? rawLang.charAt(0).toUpperCase() + rawLang.slice(1) : 'Khác');
  return {
   name: displayName,
   url,
   language: 'other',
   languageLabel: mappedLabel,
   vietsubLikely: false,
   notes,
   color: VALID_COLOR(input.color),
   source: input.source,
  };
 }

 // 4. Major Vietnam / SEA multi-language official platforms (commonly carry Vietsub + Engsub)
 const isMultiLangVnPlatform = ['netflix', 'bilibili-tv', 'iqiyi', 'disneyplus', 'primevideo', 'wetv', 'viu', 'appletv'].includes(key);
 if (isMultiLangVnPlatform) {
  return {
   name: displayName,
   url,
   language: 'vi',
   languageLabel: 'Vietsub / Engsub',
   vietsubLikely: true,
   notes: notes && !displayName.toLowerCase().includes(notes.toLowerCase()) ? notes : null,
   color: VALID_COLOR(input.color),
   source: input.source,
  };
 }

 // 5. English / Global official platforms (Crunchyroll, Muse Asia, Ani-One Asia, HIDIVE, Hulu, YouTube EN...)
 const isEnglishPlatform =
  rawLang === 'english' ||
  ['crunchyroll', 'muse-asia', 'ani-one-asia', 'hidive', 'hulu', 'youtube', 'tubi', 'retrocrush'].includes(key) ||
  /\b(funimation|pluto\s*tv|adult\s*swim|vrv|animelab|midnight\s*pulp|shudder|contv|toku|oceanveil|starz|vimeo|hoopla|plex)\b/i.test(combo);

 if (isEnglishPlatform) {
  return {
   name: displayName,
   url,
   language: 'en',
   languageLabel: 'English',
   vietsubLikely: false,
   notes: notes && !displayName.toLowerCase().includes(notes.toLowerCase()) ? notes : null,
   color: VALID_COLOR(input.color),
   source: input.source,
  };
 }

 // Default fallback for unknown official sites (treat as English/Global if no foreign language tag)
 return {
  name: displayName,
  url,
  language: 'en',
  languageLabel: 'English / Global',
  vietsubLikely: false,
  notes,
  color: VALID_COLOR(input.color),
  source: input.source,
 };
}

function normalizeUrlForDedupe(raw: string): string {
 try {
  const u = new URL(raw);
  const host = u.hostname.toLowerCase().replace(/^www\./, '');
  const path = u.pathname.replace(/\/+$/, '');
  const keptParams = new URLSearchParams();
  for (const [k, v] of u.searchParams.entries()) {
   if (!/^utm_/i.test(k) && k !== 'ref' && k !== 'si') keptParams.append(k, v);
  }
  const qs = keptParams.toString();
  return `${host}${path}${qs ? '?' + qs : ''}`;
 } catch {
  return raw.toLowerCase();
 }
}

function streamingPriority(link: StreamingLink): number {
 if (link.language === 'vi' && link.languageLabel === 'Vietsub') return 0;
 if (link.language === 'vi' && link.vietsubLikely) return 1;
 if (link.language === 'en') return 2;
 if (link.language === 'ja') return 3;
 return 4;
}

export function mergeStreamingLinks(anilistLinks: StreamingLink[], jikanLinks: StreamingLink[]): StreamingLink[] {
 const seenUrls = new Set<string>();
 const seenPlatformBucket = new Set<string>();
 const merged: StreamingLink[] = [];

 // AniList links go first so their richer language/notes/color metadata wins on duplicates.
 for (const item of [...anilistLinks, ...jikanLinks]) {
  const normUrl = normalizeUrlForDedupe(item.url);
  if (seenUrls.has(normUrl)) continue;
  const key = canonicalPlatformKey(item.name, item.url, item.notes);
  const bucketKey = `${key}::${item.language}`;
  // Allow multiple distinct YouTube channels/playlists (e.g., Muse Vietnam + Muse Asia),
  // while deduplicating duplicate platform entries like Crunchyroll/Netflix from both APIs.
  if (key !== 'youtube' && seenPlatformBucket.has(bucketKey)) continue;
  seenUrls.add(normUrl);
  seenPlatformBucket.add(bucketKey);
  merged.push(item);
 }

 const preferred = merged.filter((x) => x.language === 'vi' || x.language === 'en' || x.language === 'ja');
 const finalList = preferred.length > 0 ? preferred : merged.slice(0, 6);

 return finalList.sort((a, b) => {
  const tierDiff = streamingPriority(a) - streamingPriority(b);
  if (tierDiff !== 0) return tierDiff;
  const rankA = PLATFORM_RANK[canonicalPlatformKey(a.name, a.url, a.notes)] ?? 99;
  const rankB = PLATFORM_RANK[canonicalPlatformKey(b.name, b.url, b.notes)] ?? 99;
  if (rankA !== rankB) return rankA - rankB;
  return a.name.localeCompare(b.name);
 });
}

export function parseJikanStreaming(items: unknown): StreamingLink[] {
 if (!Array.isArray(items)) return [];
 const out: StreamingLink[] = [];
 for (const item of items) {
  if (!item || typeof item !== 'object') continue;
  const name = typeof (item as any).name === 'string' ? (item as any).name : '';
  const url = typeof (item as any).url === 'string' ? (item as any).url : '';
  const classified = classifyStreamingLink({ name, url, source: 'MyAnimeList' });
  if (classified) out.push(classified);
 }
 return out;
}

export async function fetchAniListStreaming(malId: number): Promise<StreamingLink[]> {
 if (!Number.isInteger(malId) || malId <= 0) return [];
 const controller = new AbortController();
 const timeout = setTimeout(() => controller.abort(), ANILIST_TIMEOUT_MS);
 try {
  const query = `query ($idMal: Int) { Media(idMal: $idMal, type: ANIME) { idMal externalLinks { site url type language notes color isDisabled } } }`;
  const response = await fetch('https://graphql.anilist.co', {
   method: 'POST',
   signal: controller.signal,
   headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
   body: JSON.stringify({ query, variables: { idMal: malId } }),
  });
  if (!response.ok) return [];
  const payload = (await response.json()) as any;
  const media = payload?.data?.Media;
  if (!media || media.idMal !== malId || !Array.isArray(media.externalLinks)) return [];
  const out: StreamingLink[] = [];
  for (const link of media.externalLinks) {
   if (!link || link.type !== 'STREAMING' || link.isDisabled) continue;
   const classified = classifyStreamingLink({
    name: typeof link.site === 'string' ? link.site : '',
    url: typeof link.url === 'string' ? link.url : '',
    language: typeof link.language === 'string' ? link.language : null,
    notes: typeof link.notes === 'string' ? link.notes : null,
    color: typeof link.color === 'string' ? link.color : null,
    source: 'AniList',
   });
   if (classified) out.push(classified);
  }
  return out;
 } catch {
  return [];
 } finally {
  clearTimeout(timeout);
 }
}
