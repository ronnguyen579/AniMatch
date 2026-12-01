import {
 getAnimeVisualStyles,
 formatVisualStyleTag,
 type Action,
 type Anime,
 type Profile,
 type ReadingLink,
 type YomiAction,
 type YomiBridgeResponse,
 type YomiCfBreakdown,
 type YomiCfEvidence,
 type YomiFormat,
 type YomiItem,
 type YomiRadarAxis,
 type YomiReview,
} from '@animatch/shared';
import { extractOfficialReadingLinks } from './readingLinks.js';

const ANILIST_ENDPOINT = 'https://graphql.anilist.co';

export interface MusubiDb {
 query(sql: string, params?: unknown[]): Promise<{ rows: any[]; rowCount?: number | null }>;
}

export interface YomiFeedbackRow {
 id?: number;
 profileId: string;
 yomiId: number;
 action: YomiAction;
 format: YomiFormat;
 title: string;
 genres: string[];
 themes: string[];
 imageUrl?: string;
}

export interface YomiSeedInput {
 profile: Profile;
 seedAnime: Anime[];
 topGenres: string[];
 topThemes: string[];
 topVisual: string[];
 forceRefresh?: boolean;
 userYomiFeedback?: YomiFeedbackRow[];
 localReviewsByYomi?: Map<number, YomiReview[]>;
 allAnimeInteractions?: Array<{ profileId: string; animeId: number; action: Action }>;
 allYomiFeedback?: YomiFeedbackRow[];
}

const VALID_ANILIST_GENRES = new Set([
 'Action', 'Adventure', 'Comedy', 'Drama', 'Ecchi', 'Fantasy', 'Horror',
 'Mahou Shoujo', 'Mecha', 'Music', 'Mystery', 'Psychological', 'Romance',
 'Sci-Fi', 'Slice of Life', 'Sports', 'Supernatural', 'Thriller',
]);

function normalizeYomiFormat(raw?: string | null): { format: YomiFormat; label: string } {
 const f = String(raw ?? '').toUpperCase();
 if (f === 'NOVEL') return { format: 'NOVEL', label: 'Light Novel' };
 if (f === 'ONE_SHOT') return { format: 'ONE_SHOT', label: 'One-Shot' };
 if (f === 'MANGA') return { format: 'MANGA', label: 'Manga' };
 return { format: 'OTHER', label: f || 'Manga' };
}

function cleanHtml(raw?: string | null): string {
 return String(raw ?? '')
  .replace(/<br\s*\/?>/gi, '\n')
  .replace(/<[^>]+>/g, '')
  .replace(/&quot;/g, '"')
  .replace(/&amp;/g, '&')
  .replace(/&#039;|&apos;/g, "'")
  .replace(/&mdash;/g, '—')
  .replace(/\n{3,}/g, '\n\n')
  .trim();
}

/** Extract a punchy 1-2 sentence reading hook (~220 chars) from a synopsis. */
export function extractPremiseHook(synopsis: string): string {
 const cleaned = synopsis
  .replace(/\(Source:[^)]+\)/gi, '')
  .replace(/\bNote:[\s\S]*$/i, '')
  .replace(/\s+/g, ' ')
  .trim();
 if (!cleaned) return 'Khám phá tiền đề câu chuyện và đánh giá độc giả ngay bên trong.';
 const sentences = cleaned.match(/[^.!?]+[.!?]+/g) ?? [cleaned];
 let hook = sentences[0].trim();
 if (hook.length < 115 && sentences[1]) {
  const two = `${hook} ${sentences[1].trim()}`;
  if (two.length <= 240) hook = two;
 }
 if (hook.length > 240) hook = hook.slice(0, 236).replace(/\s+\S*$/, '') + '…';
 return hook;
}

/** Fallback synopsis lookup for Manga / Adult / Hentai Manga missing description on AniList:
 *  1) Jikan / MyAnimeList (/v4/manga/{idMal})
 *  2) MangaUpdates public JSON API v1 (strong adult/hentai manga description coverage)
 *  3) Structured metadata fallback when no database has a written synopsis. */
export async function fetchFallbackMangaSynopsis(
 idMal: number | null,
 title: string,
 meta: { formatLabel: string; year: number | null; chapters: number | null; volumes: number | null; genres: string[]; themes: string[] },
): Promise<string> {
 const tryFetchJson = async (url: string, init?: RequestInit, timeoutMs = 4000): Promise<any> => {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
   const res = await fetch(url, { ...init, signal: ctrl.signal });
   if (!res.ok) return null;
   return await res.json();
  } catch {
   return null;
  } finally {
   clearTimeout(timer);
  }
 };

 if (idMal && Number.isInteger(idMal) && idMal > 0) {
  const jikan = await tryFetchJson(`https://api.jikan.moe/v4/manga/${idMal}`);
  const syn = cleanHtml(jikan?.data?.synopsis);
  if (syn.length >= 25) return syn;
 }

 const cleanTitle = title.trim();
 if (cleanTitle.length >= 2) {
  const mu = await tryFetchJson('https://api.mangaupdates.com/v1/series/search', {
   method: 'POST',
   headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
   body: JSON.stringify({ search: cleanTitle, perpage: 3 }),
  });
  const results = Array.isArray(mu?.results) ? mu.results : [];
  const lower = cleanTitle.toLowerCase();
  const best =
   results.find((r: any) => String(r?.record?.title || '').toLowerCase() === lower && cleanHtml(r?.record?.description).length >= 25) ||
   results.find((r: any) => cleanHtml(r?.record?.description).length >= 25);
  const muDesc = cleanHtml(best?.record?.description);
  if (muDesc.length >= 25) return muDesc;
 }

 // Honest structured metadata fallback when external databases have no synopsis
 const bits: string[] = [];
 if (meta.year) bits.push(String(meta.year));
 if (meta.volumes) bits.push(`${meta.volumes} tập`);
 if (meta.chapters) bits.push(`${meta.chapters} chương`);
 const tags = [...new Set([...meta.genres, ...meta.themes])].slice(0, 6);
 const head = `${meta.formatLabel}${bits.length ? ` (${bits.join(' · ')})` : ''}`;
 return tags.length
  ? `${head} chưa có mô tả gốc trên AniList/MAL; nội dung xoay quanh các nhãn ${tags.join(', ')}.`
  : `${head} hiện chưa có synopsis trên AniList/MAL.`;
}

function normalizeStatus(raw?: string | null): string {
 const map: Record<string, string> = {
  FINISHED: 'Completed',
  RELEASING: 'Publishing',
  HIATUS: 'Hiatus',
  CANCELLED: 'Cancelled',
  NOT_YET_RELEASED: 'Upcoming',
 };
 return map[String(raw ?? '').toUpperCase()] ?? String(raw ?? '');
}

let anilistCooldownUntil = 0;

async function queryAniList(query: string, variables: Record<string, unknown>, timeoutMs = 15000): Promise<any> {
 if (Date.now() < anilistCooldownUntil) {
  const waitSec = Math.ceil((anilistCooldownUntil - Date.now()) / 1000);
  throw new Error(`AniList đang giới hạn tần suất (cooldown ${waitSec}s)`);
 }
 for (let attempt = 0; attempt < 2; attempt++) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
   const res = await fetch(ANILIST_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ query, variables }),
    signal: ctrl.signal,
   });
   if (res.status === 429) {
    const retryAfter = Number(res.headers.get('retry-after') || 0);
    if (attempt === 0 && retryAfter > 0 && retryAfter <= 2) {
     await new Promise(r => setTimeout(r, retryAfter * 1000));
     continue;
    }
    const cooldownMs = Math.min(60_000, Math.max(15_000, (retryAfter || 20) * 1000));
    anilistCooldownUntil = Date.now() + cooldownMs;
    throw new Error(`AniList HTTP 429 (thử lại sau ${Math.ceil(cooldownMs / 1000)}s)`);
   }
   if (!res.ok) throw new Error(`AniList HTTP ${res.status}`);
   const payload = await res.json() as { data?: any; errors?: Array<{ message?: string }> };
   if (!payload?.data) throw new Error(payload?.errors?.[0]?.message || 'Empty AniList response');
   return payload.data;
  } finally {
   clearTimeout(timer);
  }
 }
 throw new Error('AniList HTTP 429');
}

/** Compute Local Cross-Domain User-KNN Collaborative Filtering from AniMatch history -> YomiMatch reads/wants. */
export function computeLocalCrossDomainKnn(
 currentProfileId: string,
 allAnimeInteractions: Array<{ profileId: string; animeId: number; action: Action }>,
 allYomiFeedback: YomiFeedbackRow[],
): {
 neighborCount: number;
 byYomiId: Map<number, { score: number; neighborCount: number; avgSimilarity: number }>;
} {
 const animeVecs = new Map<string, Map<number, number>>();
 for (const row of allAnimeInteractions) {
  let vec = animeVecs.get(row.profileId);
  if (!vec) {
   vec = new Map();
   animeVecs.set(row.profileId, vec);
  }
  const w = row.action === 'like' ? 1.0 : row.action === 'watched' ? 0.55 : -0.75;
  vec.set(row.animeId, w);
 }

 const targetVec = animeVecs.get(currentProfileId);
 if (!targetVec || targetVec.size === 0) {
  return { neighborCount: 0, byYomiId: new Map() };
 }
 let targetNormSq = 0;
 for (const v of targetVec.values()) targetNormSq += v * v;
 const targetNorm = Math.sqrt(targetNormSq);
 if (targetNorm <= 1e-9) return { neighborCount: 0, byYomiId: new Map() };

 const neighborSims = new Map<string, number>();
 for (const [pid, vec] of animeVecs) {
  if (pid === currentProfileId || vec.size === 0) continue;
  let dot = 0;
  let normSq = 0;
  for (const [aid, w] of vec) {
   normSq += w * w;
   const tw = targetVec.get(aid);
   if (tw !== undefined) dot += w * tw;
  }
  const denom = targetNorm * Math.sqrt(normSq);
  if (denom > 1e-9) {
   const sim = dot / denom;
   if (sim >= 0.15) neighborSims.set(pid, sim);
  }
 }

 const latestYomiByUser = new Map<string, Map<number, YomiFeedbackRow>>();
 for (const fb of allYomiFeedback) {
  if (!neighborSims.has(fb.profileId)) continue;
  let m = latestYomiByUser.get(fb.profileId);
  if (!m) {
   m = new Map();
   latestYomiByUser.set(fb.profileId, m);
  }
  m.set(fb.yomiId, fb);
 }

 const agg = new Map<number, { weightedSum: number; simSum: number; count: number }>();
 for (const [pid, items] of latestYomiByUser) {
  const sim = neighborSims.get(pid) ?? 0;
  for (const fb of items.values()) {
   const polarity = fb.action === 'want' ? 1.0 : fb.action === 'read' ? 0.65 : -0.7;
   const cur = agg.get(fb.yomiId) ?? { weightedSum: 0, simSum: 0, count: 0 };
   cur.weightedSum += sim * polarity;
   if (polarity > 0) {
    cur.simSum += sim;
    cur.count += 1;
   }
   agg.set(fb.yomiId, cur);
  }
 }

 const byYomiId = new Map<number, { score: number; neighborCount: number; avgSimilarity: number }>();
 for (const [yid, info] of agg) {
  if (info.weightedSum <= 0 || info.count === 0) continue;
  const avgSimilarity = info.simSum / info.count;
  const normalized = Math.min(1, 1 - Math.exp(-info.weightedSum * 1.1));
  byYomiId.set(yid, {
   score: Math.round(normalized * 100),
   neighborCount: info.count,
   avgSimilarity: Number(avgSimilarity.toFixed(2)),
  });
 }

 return { neighborCount: neighborSims.size, byYomiId };
}

export interface CfContext {
 sourceAnimeTitle?: string;
 relationType?: string;
 communitySources?: Array<{ fromTitle: string; fromAnimeTitle?: string; fromYomiWant?: boolean; votes: number }>;
 localKnn?: { score: number; neighborCount: number; avgSimilarity: number };
 preferredFormats?: YomiFormat[];
 yomiFeedbackBoost?: number; // [-1, 1] from live YomiMatch swipes
}

/** Build detailed, transparent Cross-Domain Collaborative Filtering breakdown + explanation. */
export function scoreYomiCandidate(
 node: { genres: string[]; themes: string[]; score: number | null; format: YomiFormat; reviews?: YomiReview[] },
 topGenres: string[],
 topThemes: string[],
 topVisual: string[],
 ctx: CfContext = {},
): { matchScore: number; matchedTags: string[]; explanation: string; cf: YomiCfBreakdown } {
 const genreSet = new Set(topGenres.map(g => g.toLowerCase()));
 const themeSet = new Set(topThemes.map(t => t.toLowerCase()));
 const matchedGenres = node.genres.filter(g => genreSet.has(g.toLowerCase()));
 const matchedThemes = node.themes.filter(t => themeSet.has(t.toLowerCase()));
 const matchedTags = [...new Set([...matchedGenres, ...matchedThemes])].slice(0, 5);

 const gRatio = topGenres.length ? Math.min(1, matchedGenres.length / Math.min(3, topGenres.length)) : 0.45;
 const tRatio = topThemes.length ? Math.min(1, matchedThemes.length / Math.min(3, topThemes.length)) : 0.35;
 const quality = node.score !== null ? Math.max(0, Math.min(1, (node.score - 5.5) / 4)) : 0.55;
 const dnaAlignmentScore = Math.max(35, Math.min(99, Math.round((0.52 * gRatio + 0.33 * tRatio + 0.15 * quality) * 100)));

 const communitySources = (ctx.communitySources ?? []).filter(s => s.votes > 0).sort((a, b) => b.votes - a.votes);
 const totalCommunityVotes = communitySources.reduce((s, x) => s + x.votes, 0);
 // Smooth log-scale community CF score: 5 votes ~52%, 25 votes ~74%, 100+ votes ~92%+
 const communityCfScore = totalCommunityVotes > 0
  ? Math.max(45, Math.min(99, Math.round(32 + 14.5 * Math.log(totalCommunityVotes + 1))))
  : ctx.sourceAnimeTitle
   ? Math.max(76, Math.min(96, Math.round(78 + 16 * quality)))
   : 0;

 const localKnnScore = ctx.localKnn?.score ?? 0;
 const localNeighborCount = ctx.localKnn?.neighborCount ?? 0;
 const localAvgSimilarity = ctx.localKnn?.avgSimilarity ?? 0;

 const evidence: YomiCfEvidence[] = [];
 const reasonParts: string[] = [];

 if (ctx.sourceAnimeTitle) {
  const medium = node.format === 'NOVEL' ? 'Light Novel' : 'Manga';
  evidence.push({
   kind: 'source',
   label: `Bản gốc từ Anime: ${ctx.sourceAnimeTitle}`,
   detail: `Cạnh ${ctx.relationType || 'SOURCE'} trên AniList Knowledge Graph`,
  });
  reasonParts.push(`Bản ${medium} gốc chuyển thể của Anime "${ctx.sourceAnimeTitle}" mà bạn yêu thích`);
 }

 if (communitySources.length > 0) {
  const topSrc = communitySources[0];
  const viaNote = topSrc.fromYomiWant
   ? `${topSrc.fromTitle} (bạn vừa chọn Muốn đọc)`
   : topSrc.fromAnimeTitle && topSrc.fromAnimeTitle !== topSrc.fromTitle
    ? `${topSrc.fromTitle} (từ Anime ${topSrc.fromAnimeTitle})`
    : topSrc.fromTitle;
  evidence.push({
   kind: 'community-cf',
   label: `+${totalCommunityVotes} độc giả AniList cùng đề xuất`,
   detail: `${topSrc.votes} người đọc "${viaNote}" bình chọn nên đọc tiếp cuốn này`,
   weight: communityCfScore,
  });
  reasonParts.push(`Community CF: +${totalCommunityVotes} độc giả AniList đọc "${viaNote}" đồng đề xuất cuốn này`);
 }

 if (localNeighborCount > 0) {
  const simPct = Math.round(localAvgSimilarity * 100);
  evidence.push({
   kind: 'user-knn',
   label: `${localNeighborCount} user cùng gu Anime (${simPct}%)`,
   detail: `${localNeighborCount} hồ sơ AniMatch có độ tương đồng ${simPct}% cũng lưu tác phẩm này`,
   weight: localKnnScore,
  });
  reasonParts.push(`Local User-KNN: ${localNeighborCount} người dùng có gu Anime tương đồng ${simPct}% cũng đã chọn đọc`);
 }

 if (matchedTags.length > 0) {
  const formatMatch = ctx.preferredFormats?.includes(node.format);
  const mediumLabel = node.format === 'NOVEL' ? 'Light Novel' : 'Manga';
  evidence.push({
   kind: 'dna',
   label: `Khớp DNA: ${matchedTags.slice(0, 3).join(' · ')}${formatMatch ? ` · ${mediumLabel}` : ''}`,
   detail: formatMatch
    ? `Cùng định dạng ${mediumLabel} và thể loại/mô típ từ bản gốc các Anime bạn thích`
    : topVisual.length ? `Cùng không khí ${formatVisualStyleTag(topVisual[0])}` : 'Chuyển giao trực tiếp từ Anime Taste DNA',
   weight: dnaAlignmentScore,
  });
  reasonParts.push(`Taste DNA Bridge khớp ${matchedTags.slice(0, 3).join(', ')}${formatMatch ? ` (đúng định dạng ${mediumLabel})` : ''}`);
 }

 const reviewCount = node.reviews?.length ?? 0;
 if (reviewCount > 0) {
  const avgRev = Math.round(node.reviews!.reduce((s, r) => s + r.score, 0) / reviewCount);
  reasonParts.push(`điểm review độc giả trung bình ${avgRev}/100 (${reviewCount} bài đánh giá)`);
 }

 // Determine primary CF method label
 let method: YomiCfBreakdown['method'] = 'hybrid-cf';
 let methodLabel = 'Hybrid Cross-Domain CF';
 if (ctx.sourceAnimeTitle && totalCommunityVotes === 0 && localNeighborCount === 0) {
  method = 'knowledge-graph';
  methodLabel = 'Knowledge Graph · SOURCE';
 } else if (localNeighborCount > 0 && totalCommunityVotes > 0) {
  method = 'hybrid-cf';
  methodLabel = 'Hybrid Community + Local User-KNN';
 } else if (localNeighborCount > 0) {
  method = 'user-knn';
  methodLabel = 'Local Cross-Domain User-KNN';
 } else if (totalCommunityVotes > 0) {
  method = 'community-cf';
  methodLabel = 'Community Item-to-Item CF';
 } else {
  method = 'hybrid-cf';
  methodLabel = 'Taste DNA Cross-Domain Bridge';
 }

 // Final unified score combining CF signals, DNA alignment, quality, and live Yomi feedback
 const cfBlend = totalCommunityVotes > 0 || localKnnScore > 0
  ? Math.max(communityCfScore, localKnnScore, 0.6 * communityCfScore + 0.4 * localKnnScore) / 100
  : ctx.sourceAnimeTitle ? 0.86 : dnaAlignmentScore / 100;
 const formatBonus = ctx.preferredFormats?.includes(node.format) ? 0.05 : 0;
 const feedbackDelta = (ctx.yomiFeedbackBoost ?? 0) * 0.14;
 const raw = 0.48 * cfBlend + 0.34 * (dnaAlignmentScore / 100) + 0.18 * quality + formatBonus + feedbackDelta;
 const matchScore = Math.max(58, Math.min(99, Math.round(raw * 100)));

 const detailedReason = reasonParts.length > 0
  ? `${reasonParts.join(' · ')}.`
  : `Gợi ý nổi bật phù hợp hồ sơ Anime Taste DNA của bạn (★ ${node.score?.toFixed(1) ?? 'N/A'}/10).`;

 const cf: YomiCfBreakdown = {
  method,
  methodLabel,
  communityCfScore,
  localKnnScore,
  dnaAlignmentScore,
  totalCommunityVotes,
  localNeighborCount,
  localAvgSimilarity,
  evidence,
  detailedReason,
 };

 return { matchScore, matchedTags, explanation: detailedReason, cf };
}

function mapAniListReviews(rawReviews: any): YomiReview[] {
 const nodes = Array.isArray(rawReviews?.nodes) ? rawReviews.nodes : [];
 return nodes
  .filter((r: any) => r && typeof r.summary === 'string' && r.summary.trim().length > 0)
  .map((r: any): YomiReview => ({
   id: Number(r.id) || Math.floor(Math.random() * 1e9),
   author: String(r.user?.name || 'AniList Reader'),
   authorAvatar: r.user?.avatar?.medium || null,
   score: Number.isFinite(Number(r.score)) ? Math.max(1, Math.min(100, Number(r.score))) : 80,
   rating: Number.isFinite(Number(r.rating)) ? Number(r.rating) : 0,
   ratingAmount: Number.isFinite(Number(r.ratingAmount)) ? Number(r.ratingAmount) : 0,
   summary: cleanHtml(r.summary),
   siteUrl: typeof r.siteUrl === 'string' ? r.siteUrl : undefined,
   source: 'AniList',
   createdAt: r.createdAt ? new Date(Number(r.createdAt) * 1000).toISOString().slice(0, 10) : undefined,
  }));
}

function mapAniListNode(
 m: any,
 bridgeKind: 'source' | 'community-cf' | 'cold-start',
 topGenres: string[],
 topThemes: string[],
 topVisual: string[],
 ctx: CfContext = {},
 linkMeta?: { sourceAnimeId?: number; sourceAnimeTitle?: string; relationType?: string },
): YomiItem | null {
 const id = Number(m?.id);
 if (!Number.isInteger(id) || id <= 0) return null;
 const { format, label } = normalizeYomiFormat(m?.format);
 const genres = Array.isArray(m?.genres) ? m.genres.filter((x: unknown): x is string => typeof x === 'string') : [];
 const themes = Array.isArray(m?.tags)
  ? m.tags
     .filter((t: any) => t && typeof t.name === 'string' && !t.isMediaSpoiler && !t.isGeneralSpoiler && Number(t.rank ?? 0) >= 50)
     .sort((a: any, b: any) => Number(b.rank ?? 0) - Number(a.rank ?? 0))
     .slice(0, 8)
     .map((t: any) => t.name)
  : [];
 const score = Number.isFinite(Number(m?.averageScore)) && Number(m.averageScore) > 0
  ? Number((Number(m.averageScore) / 10).toFixed(2))
  : null;
 const synopsis = cleanHtml(m?.description);
 const reviews = mapAniListReviews(m?.reviews);
 const readingLinks = extractOfficialReadingLinks(m?.externalLinks);
 const scored = scoreYomiCandidate({ genres, themes, score, format, reviews }, topGenres, topThemes, topVisual, ctx);
 return {
  id,
  title: String(m?.title?.english || m?.title?.romaji || 'Untitled'),
  titleEnglish: String(m?.title?.english || ''),
  titleNative: String(m?.title?.native || ''),
  format,
  formatLabel: label,
  status: normalizeStatus(m?.status),
  chapters: Number.isInteger(m?.chapters) ? m.chapters : null,
  volumes: Number.isInteger(m?.volumes) ? m.volumes : null,
  year: Number.isInteger(m?.startDate?.year) ? m.startDate.year : null,
  score,
  popularity: Number.isInteger(m?.popularity) ? m.popularity : null,
  genres,
  themes,
  hook: extractPremiseHook(synopsis),
  synopsis,
  imageUrl: String(m?.coverImage?.extraLarge || m?.coverImage?.large || ''),
  bannerUrl: String(m?.bannerImage || ''),
  siteUrl: String(m?.siteUrl || `https://anilist.co/manga/${id}`),
  matchScore: scored.matchScore,
  bridgeKind,
  sourceAnimeId: linkMeta?.sourceAnimeId,
  sourceAnimeTitle: linkMeta?.sourceAnimeTitle,
  relationType: linkMeta?.relationType,
  matchedTags: scored.matchedTags,
  explanation: scored.explanation,
  cf: scored.cf,
  reviews,
  readingLinks,
  isAdult: Boolean(m?.isAdult),
 };
}

/** Curated offline fallback with real-style CF votes, premise hooks, and reader reviews for stage safety. */
const OFFLINE_YOMI_FALLBACK: Array<{
 id: number; title: string; format: YomiFormat; year: number; score: number; chapters: number | null; volumes: number | null;
 status: string; genres: string[]; themes: string[]; hook: string; synopsis: string; siteUrl: string;
 relatedAnimeMalIds?: number[]; cfFrom?: string; cfVotes?: number;
 reviews: YomiReview[];
}> = [
 {
  id: 118586, title: "Frieren: Beyond Journey's End", format: 'MANGA', year: 2020, score: 8.8, chapters: 138, volumes: 13, status: 'Publishing',
  genres: ['Adventure', 'Drama', 'Fantasy'], themes: ['Magic', 'Iyashikei', 'Coming of Age'],
  hook: 'Ma Vương đã bị đánh bại ngay ở chương 1. Hành trình thực sự chỉ bắt đầu khi những người bạn đồng hành già đi, còn nàng pháp sư bất tử mới học cách hiểu trái tim con người.',
  synopsis: 'After a ten-year quest to defeat the Demon King, the elven mage Frieren embarks on a quiet journey to understand humanity and memories.',
  siteUrl: 'https://anilist.co/manga/118586', relatedAnimeMalIds: [52991], cfFrom: 'Dungeon Meshi', cfVotes: 164,
  reviews: [
   { id: 9001, author: 'KuroganeReads', score: 94, rating: 128, ratingAmount: 135, summary: 'Một trong những bộ fantasy giàu cảm xúc nhất thập kỷ — nhịp kể chậm rãi, đầy hoài niệm nhưng mỗi trận đấu phép thuật đều sắc nét và có chiều sâu.', source: 'AniList', createdAt: '2024-06-12' },
   { id: 9002, author: 'SoraNote', score: 89, rating: 64, ratingAmount: 71, summary: 'Nếu bạn thích cách anime giữ nhịp trầm lắng, bản manga gốc còn tinh tế hơn ở những khoảng lặng giữa các khung tranh.', source: 'AniList', createdAt: '2024-09-03' },
  ],
 },
 {
  id: 98263, title: 'Witch Hat Atelier', format: 'MANGA', year: 2016, score: 8.7, chapters: 84, volumes: 13, status: 'Publishing',
  genres: ['Adventure', 'Drama', 'Fantasy'], themes: ['Magic', 'Coming of Age', 'Seinen'],
  hook: 'Phép thuật không phải thiên bẩm — bất kỳ ai cũng có thể vẽ nên kỳ tích bằng mực và bút. Nhưng một sai lầm ngây thơ biến mẹ cô bé thành tượng đá đã mở ra bí mật cấm kỵ.',
  synopsis: 'Coco learns that magic is drawn rather than inherited, and accidentally casts a forbidden spell that petrifies her mother.',
  siteUrl: 'https://anilist.co/manga/98263', cfFrom: "Frieren: Beyond Journey's End", cfVotes: 192,
  reviews: [
   { id: 9003, author: 'InkAndPanel', score: 96, rating: 210, ratingAmount: 218, summary: 'Bố cục khung tranh và nét vẽ mực thủ công thuộc hàng kiệt tác. Hệ thống phép thuật vẽ vòng tròn cực kỳ thông minh và nhất quán.', source: 'AniList', createdAt: '2024-05-18' },
  ],
 },
 {
  id: 30002, title: 'Berserk', format: 'MANGA', year: 1989, score: 9.3, chapters: 376, volumes: 42, status: 'Publishing',
  genres: ['Action', 'Adventure', 'Drama', 'Fantasy', 'Horror', 'Psychological'], themes: ['Demons', 'Gore', 'Anti-Hero', 'Dark Fantasy'],
  hook: 'Bị chính người bạn thân nhất hiến tế giữa Nhật Thực đẫm máu, kiếm sĩ áo đen mang thanh đại kiếm sắt lang thang săn lùng lũ quỷ giữa thế giới trung cổ tàn khốc.',
  synopsis: 'Guts, the Black Swordsman, wanders a brutal medieval world haunted by demonic forces and the betrayal of his former friend.',
  siteUrl: 'https://anilist.co/manga/30002', relatedAnimeMalIds: [33], cfFrom: 'Vinland Saga', cfVotes: 285,
  reviews: [
   { id: 9004, author: 'EclipseArchivist', score: 98, rating: 412, ratingAmount: 430, summary: 'Đỉnh cao tuyệt đối của Dark Fantasy. Chiều sâu tâm lý của Guts và nét vẽ chi tiết đến từng đường gạch bóng khiến không bản anime nào lột tả hết được.', source: 'AniList', createdAt: '2024-02-20' },
  ],
 },
 {
  id: 30656, title: 'Vagabond', format: 'MANGA', year: 1998, score: 9.2, chapters: 327, volumes: 37, status: 'Hiatus',
  genres: ['Action', 'Adventure', 'Drama'], themes: ['Samurai', 'Historical', 'Swordplay', 'Philosophy'],
  hook: 'Từ một gã thanh niên hoang dã khao khát danh xưng "thiên hạ vô song", Miyamoto Musashi dần nhận ra kẻ thù khó đánh bại nhất nằm ngay trong tâm trí mình.',
  synopsis: "A meditative, sumi-ink retelling of legendary swordsman Miyamoto Musashi's quest for enlightenment through the blade.",
  siteUrl: 'https://anilist.co/manga/30656', cfFrom: 'Vinland Saga', cfVotes: 238,
  reviews: [
   { id: 9005, author: 'SumiBrush', score: 97, rating: 305, ratingAmount: 314, summary: 'Mỗi trang truyện như một bức tranh thủy mặc thực thụ. Hành trình trưởng thành của Musashi chạm tới triết lý sống sâu sắc hiếm thấy.', source: 'AniList', createdAt: '2024-04-09' },
  ],
 },
 {
  id: 30642, title: 'Vinland Saga', format: 'MANGA', year: 2005, score: 9.0, chapters: 215, volumes: 28, status: 'Publishing',
  genres: ['Action', 'Adventure', 'Drama'], themes: ['Historical', 'Military', 'Revenge'],
  hook: 'Lớn lên với lưỡi dao báo thù cho cha, Thorfinn mất cả tuổi trẻ trên chiến trường Viking để rồi đối mặt câu hỏi: một "chiến binh thực thụ" có thực sự cần đến kiếm?',
  synopsis: 'Raised on tales of Vinland, young Thorfinn searches for vengeance and ultimately discovers what it means to be a true warrior.',
  siteUrl: 'https://anilist.co/manga/30642', relatedAnimeMalIds: [37521], cfFrom: 'Berserk', cfVotes: 214,
  reviews: [
   { id: 9006, author: 'NorthSeaReader', score: 93, rating: 175, ratingAmount: 184, summary: 'Chuyển biến nhân vật xuất sắc bậc nhất dòng Seinen — từ hành động máu lửa chuyển hóa sang suy tư nhân bản đầy ám ảnh.', source: 'AniList', createdAt: '2024-07-22' },
  ],
 },
 {
  id: 30001, title: 'Monster', format: 'MANGA', year: 1994, score: 9.1, chapters: 162, volumes: 18, status: 'Completed',
  genres: ['Drama', 'Mystery', 'Psychological', 'Thriller'], themes: ['Detective', 'Adult Cast', 'Conspiracy'],
  hook: 'Một bác sĩ thiên tài từ bỏ danh vọng để cứu sống một cậu bé bị bắn vào đầu. 9 năm sau, ông phát hiện đứa trẻ mình cứu năm nào đã trở thành kẻ sát nhân hoàn hảo nhất.',
  synopsis: "A brilliant neurosurgeon saves a young boy's life, only to discover years later that the child has grown into a charismatic sociopath.",
  siteUrl: 'https://anilist.co/manga/30001', relatedAnimeMalIds: [19], cfFrom: 'Pluto', cfVotes: 179,
  reviews: [
   { id: 9007, author: 'UrasawaFan', score: 95, rating: 221, ratingAmount: 230, summary: 'Căng thẳng như tiểu thuyết trinh thám châu Âu. Johan Liebert là một trong những phản diện đáng sợ nhất từng được viết ra.', source: 'AniList', createdAt: '2024-03-14' },
  ],
 },
 {
  id: 100448, title: '86--EIGHTY-SIX', format: 'NOVEL', year: 2017, score: 8.7, chapters: null, volumes: 13, status: 'Publishing',
  genres: ['Action', 'Drama', 'Mecha', 'Sci-Fi'], themes: ['Military', 'Dystopian', 'War'],
  hook: 'Đất nước tự hào tuyên bố cuộc chiến không có thương vong — bởi những người trẻ đang cầm lái cỗ máy chiến đấu ngoài tiền tuyến đã bị xóa tên khỏi danh sách con người.',
  synopsis: "Behind the Republic's claim of bloodless drone warfare fight the forgotten Eighty-Six—young pilots pushed to the front lines.",
  siteUrl: 'https://anilist.co/manga/100448', relatedAnimeMalIds: [41457], cfFrom: 'Code Geass', cfVotes: 136,
  reviews: [
   { id: 9008, author: 'SpearheadLN', score: 91, rating: 96, ratingAmount: 102, summary: 'Bản Light Novel khắc họa nội tâm của Shin và Lena sâu sắc hơn anime rất nhiều, đặc biệt từ tập 4 trở đi khi chiến sự mở rộng.', source: 'AniList', createdAt: '2024-08-05' },
  ],
 },
 {
  id: 85737, title: 'Re:ZERO -Starting Life in Another World-', format: 'NOVEL', year: 2014, score: 8.6, chapters: null, volumes: 39, status: 'Publishing',
  genres: ['Action', 'Adventure', 'Drama', 'Fantasy', 'Psychological', 'Thriller'], themes: ['Isekai', 'Time Travel', 'Magic'],
  hook: 'Không phép thuật tối thượng, không thanh kiếm huyền thoại — năng lực duy nhất của cậu là phải chết đi một cách đau đớn để quay ngược thời gian tìm cách sống sót.',
  synopsis: 'Transported to a fantasy realm with the agonizing ability to Return by Death, Subaru Natsuki struggles to protect the people he cares about.',
  siteUrl: 'https://anilist.co/manga/85737', relatedAnimeMalIds: [31240], cfFrom: 'Steins;Gate', cfVotes: 148,
  reviews: [
   { id: 9009, author: 'ReturnByInk', score: 92, rating: 112, ratingAmount: 120, summary: 'Light Novel giữ lại hàng loạt manh mối và độc thoại tâm lý cực căng mà anime buộc phải cắt bớt vì thời lượng.', source: 'AniList', createdAt: '2024-06-30' },
  ],
 },
 {
  id: 100664, title: 'The Apothecary Diaries', format: 'NOVEL', year: 2014, score: 8.7, chapters: null, volumes: 15, status: 'Publishing',
  genres: ['Drama', 'Mystery'], themes: ['Historical', 'Detective', 'Workplace'],
  hook: 'Một cô gái mê độc dược bị bán vào hậu cung hoàng đế, rồi từng bước phanh phui hàng loạt âm mưu đầu độc tinh vi bằng óc quan sát sắc lẹm.',
  synopsis: 'An eccentric apothecary with an obsession for poisons unravels courtly conspiracies inside the imperial inner palace.',
  siteUrl: 'https://anilist.co/manga/100664', relatedAnimeMalIds: [54492], cfFrom: 'Hyouka', cfVotes: 118,
  reviews: [
   { id: 9010, author: 'MaomaoBrew', score: 90, rating: 88, ratingAmount: 93, summary: 'Văn phong duyên dáng, các vụ án nhỏ ghép lại thành bức tranh cung đấu lớn cực cuốn. Đọc cực kỳ giải trí mà vẫn thông minh.', source: 'AniList', createdAt: '2024-10-01' },
  ],
 },
 {
  id: 105778, title: 'Chainsaw Man', format: 'MANGA', year: 2018, score: 8.6, chapters: 180, volumes: 18, status: 'Publishing',
  genres: ['Action', 'Comedy', 'Drama', 'Horror', 'Supernatural'], themes: ['Demons', 'Gore', 'Urban Fantasy'],
  hook: 'Bị băng yakuza phản bội và chém gục, cậu thiếu niên nghèo hợp nhất với chú chó quỷ cưa máy để bước vào thế giới săn quỷ hỗn loạn không ai được đảm bảo sống sót.',
  synopsis: 'Denji merges with his chainsaw devil Pochita to survive debt and hunt devils for Public Safety in a chaotic modern Japan.',
  siteUrl: 'https://anilist.co/manga/105778', relatedAnimeMalIds: [44511], cfFrom: 'Jujutsu Kaisen', cfVotes: 205,
  reviews: [
   { id: 9011, author: 'CinemaPanel', score: 89, rating: 160, ratingAmount: 174, summary: 'Fujimoto kể chuyện bằng nhịp điệu điện ảnh điên rồ, bất ngờ và giàu cảm xúc ẩn sau lớp vỏ hành động hỗn loạn.', source: 'AniList', createdAt: '2024-05-02' },
  ],
 },
];

/** Build live Yomi Radar + Rocchio preference deltas from the user's YomiMatch swipe feedback. */
export function buildYomiAdaptationState(feedback: YomiFeedbackRow[]): {
 seenIds: Set<number>;
 genreW: Map<string, number>;
 themeW: Map<string, number>;
 formatW: Map<string, number>;
 stats: { wants: number; passes: number; reads: number; total: number };
 radar: { genres: YomiRadarAxis[]; themes: YomiRadarAxis[]; formats: YomiRadarAxis[] };
 saved: YomiBridgeResponse['saved'];
} {
 const latest = new Map<number, YomiFeedbackRow>();
 for (const f of feedback) {
  latest.delete(f.yomiId);
  latest.set(f.yomiId, f);
 }
 const genreW = new Map<string, number>();
 const themeW = new Map<string, number>();
 const formatW = new Map<string, number>();
 const gCount = new Map<string, number>();
 const tCount = new Map<string, number>();
 const fCount = new Map<string, number>();
 const bump = (m: Map<string, number>, c: Map<string, number>, k: string, v: number) => {
  m.set(k, (m.get(k) ?? 0) + v);
  if (v > 0) c.set(k, (c.get(k) ?? 0) + 1);
 };

 let wants = 0, passes = 0, reads = 0;
 const saved: YomiBridgeResponse['saved'] = [];
 for (const fb of latest.values()) {
  if (fb.action === 'want') wants++;
  else if (fb.action === 'pass') passes++;
  else reads++;

  const delta = fb.action === 'want' ? 1.2 : fb.action === 'read' ? 0.55 : -0.95;
  for (const g of new Set(fb.genres)) bump(genreW, gCount, g, delta);
  for (const t of new Set(fb.themes)) bump(themeW, tCount, t, delta);
  const fLabel = fb.format === 'NOVEL' ? 'Light Novel' : 'Manga';
  bump(formatW, fCount, fLabel, delta * 0.8);

  if (fb.action === 'want' || fb.action === 'read') {
   saved.unshift({
    yomiId: fb.yomiId,
    action: fb.action,
    title: fb.title,
    format: fb.format,
    genres: fb.genres,
    themes: fb.themes,
    imageUrl: fb.imageUrl,
   });
  }
 }

 const toAxes = (m: Map<string, number>, c: Map<string, number>, limit: number): YomiRadarAxis[] =>
  [...m.entries()]
   .filter(([, score]) => score > 0.05)
   .map(([name, score]) => ({ name, score: Number(score.toFixed(2)), count: c.get(name) ?? 0 }))
   .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name))
   .slice(0, limit);

 return {
  seenIds: new Set(latest.keys()),
  genreW,
  themeW,
  formatW,
  stats: { wants, passes, reads, total: feedback.length },
  radar: {
   genres: toAxes(genreW, gCount, 8),
   themes: toAxes(themeW, tCount, 8),
   formats: toAxes(formatW, fCount, 4),
  },
  saved,
 };
}

function computeYomiFeedbackAffinity(
 item: Pick<YomiItem, 'genres' | 'themes' | 'format'>,
 state: ReturnType<typeof buildYomiAdaptationState>,
): number {
 if (state.stats.total === 0) return 0;
 const scoreMap = (m: Map<string, number>, keys: string[]) => {
  if (!m.size || !keys.length) return 0;
  let normSq = 0;
  for (const v of m.values()) normSq += v * v;
  const norm = Math.sqrt(normSq);
  if (norm <= 1e-9) return 0;
  const sum = keys.reduce((acc, k) => acc + (m.get(k) ?? 0), 0);
  return Math.max(-1, Math.min(1, sum / (norm * Math.sqrt(keys.length))));
 };
 const g = scoreMap(state.genreW, item.genres);
 const t = scoreMap(state.themeW, item.themes);
 const fLabel = item.format === 'NOVEL' ? 'Light Novel' : 'Manga';
 const f = scoreMap(state.formatW, [fLabel]);
 return Math.max(-1, Math.min(1, 0.48 * g + 0.37 * t + 0.15 * f));
}

function applyPersonalizationOverlay(
 base: { source: YomiBridgeResponse['source']; warning: string | null; adaptations: YomiItem[]; coldStart: YomiItem[] },
 input: YomiSeedInput,
): YomiBridgeResponse {
 const knn = computeLocalCrossDomainKnn(
  input.profile.id,
  input.allAnimeInteractions ?? [],
  input.allYomiFeedback ?? [],
 );
 const adaptState = buildYomiAdaptationState(input.userYomiFeedback ?? []);
 const localReviews = input.localReviewsByYomi ?? new Map<number, YomiReview[]>();

 // Derive implicit genres/themes/formats from the user's liked anime source Manga/LN
 // so the Swipe deck discovers *other* works sharing those reading signals (while excluding direct adaptations).
 const adaptationIds = new Set(base.adaptations.map(a => a.id));
 const derivedGenreCounts = new Map<string, number>();
 const derivedThemeCounts = new Map<string, number>();
 const derivedFormatCounts = new Map<YomiFormat, number>();
 for (const g of input.topGenres) derivedGenreCounts.set(g, (derivedGenreCounts.get(g) ?? 0) + 2);
 for (const t of input.topThemes) derivedThemeCounts.set(t, (derivedThemeCounts.get(t) ?? 0) + 2);
 for (const src of base.adaptations) {
  for (const g of src.genres) derivedGenreCounts.set(g, (derivedGenreCounts.get(g) ?? 0) + 1.5);
  for (const t of src.themes) derivedThemeCounts.set(t, (derivedThemeCounts.get(t) ?? 0) + 1.5);
  derivedFormatCounts.set(src.format, (derivedFormatCounts.get(src.format) ?? 0) + 1);
 }
 // User's explicit YomiMatch Want/Read swipes strongly shape their reading taste DNA!
 for (const [g, w] of adaptState.genreW) if (w > 0) derivedGenreCounts.set(g, (derivedGenreCounts.get(g) ?? 0) + w * 2.2);
 for (const [t, w] of adaptState.themeW) if (w > 0) derivedThemeCounts.set(t, (derivedThemeCounts.get(t) ?? 0) + w * 2.2);
 for (const [fLabel, w] of adaptState.formatW) {
  if (w > 0) {
   const fmt: YomiFormat = fLabel === 'Light Novel' ? 'NOVEL' : 'MANGA';
   derivedFormatCounts.set(fmt, (derivedFormatCounts.get(fmt) ?? 0) + w * 2.0);
  }
 }
 const enrichedTopGenres = [...derivedGenreCounts.entries()].sort((a, b) => b[1] - a[1]).map(([k]) => k).slice(0, 8);
 const enrichedTopThemes = [...derivedThemeCounts.entries()].sort((a, b) => b[1] - a[1]).map(([k]) => k).slice(0, 8);
 const preferredFormats = [...derivedFormatCounts.entries()].sort((a, b) => b[1] - a[1]).map(([f]) => f).slice(0, 2);

 const enrich = (item: YomiItem): YomiItem => {
  const mergedReviews = [...(localReviews.get(item.id) ?? []), ...item.reviews];
  const localKnn = knn.byYomiId.get(item.id);
  const yomiFeedbackBoost = computeYomiFeedbackAffinity(item, adaptState);
  const existingCommunityVotes = item.cf.totalCommunityVotes;
  const existingCommunitySources = existingCommunityVotes > 0
   ? [{ fromTitle: item.sourceAnimeTitle || item.cf.evidence.find(e => e.kind === 'community-cf')?.detail || 'cộng đồng đọc', votes: existingCommunityVotes }]
   : [];
  const rescored = scoreYomiCandidate(
   { genres: item.genres, themes: item.themes, score: item.score, format: item.format, reviews: mergedReviews },
   enrichedTopGenres,
   enrichedTopThemes,
   input.topVisual,
   {
    sourceAnimeTitle: item.sourceAnimeTitle,
    relationType: item.relationType,
    communitySources: existingCommunitySources,
    localKnn,
    preferredFormats,
    yomiFeedbackBoost,
   },
  );
  // Preserve original rich community evidence detail when available
  const origCommEv = item.cf.evidence.find(e => e.kind === 'community-cf');
  if (origCommEv) {
   const idx = rescored.cf.evidence.findIndex(e => e.kind === 'community-cf');
   if (idx >= 0) rescored.cf.evidence[idx] = origCommEv;
  }
  return {
   ...item,
   matchScore: rescored.matchScore,
   matchedTags: rescored.matchedTags,
   explanation: rescored.explanation,
   cf: rescored.cf,
   reviews: mergedReviews,
   readingLinks: Array.isArray(item.readingLinks) ? item.readingLinks : [],
  };
 };

 const adaptations = base.adaptations.map(enrich).sort((a, b) => b.matchScore - a.matchScore);
 const coldStart = base.coldStart.map(enrich).sort((a, b) => b.matchScore - a.matchScore || b.cf.totalCommunityVotes - a.cf.totalCommunityVotes);

 // Swipe Deck strictly excludes direct anime adaptations (SOURCE/ADAPTATION) and recommends OTHER works
 // guided by the adaptations' genres/themes/format + Community CF + Local User-KNN + live Yomi swipes.
 const seenDeck = new Set<number>();
 const deck = coldStart
  .filter(item => {
   if (adaptationIds.has(item.id) || adaptState.seenIds.has(item.id) || seenDeck.has(item.id)) return false;
   seenDeck.add(item.id);
   return true;
  })
  .sort((a, b) => b.matchScore - a.matchScore || b.cf.totalCommunityVotes - a.cf.totalCommunityVotes);

 return {
  source: base.source,
  warning: base.warning,
  dna: {
   topGenres: enrichedTopGenres.slice(0, 6),
   topThemes: enrichedTopThemes.slice(0, 6),
   topVisual: input.topVisual.slice(0, 5),
   seedAnimeCount: input.seedAnime.length,
   mode: input.profile.mode,
  },
  localNeighborsCount: knn.neighborCount,
  feedbackStats: adaptState.stats,
  yomiRadar: adaptState.radar,
  deck,
  adaptations,
  coldStart,
  saved: adaptState.saved,
 };
}

export function buildOfflineYomiFallback(input: YomiSeedInput, warning: string): YomiBridgeResponse {
 const seedById = new Map(input.seedAnime.map(a => [a.id, a]));
 const adaptations: YomiItem[] = [];
 const coldStart: YomiItem[] = [];
 for (const row of OFFLINE_YOMI_FALLBACK) {
  const { format, label } = normalizeYomiFormat(row.format);
  const linkedAnime = row.relatedAnimeMalIds?.map(id => seedById.get(id)).find(Boolean);
  const communitySources = row.cfFrom && row.cfVotes ? [{ fromTitle: row.cfFrom, votes: row.cfVotes }] : [];
  const scored = scoreYomiCandidate(
   { genres: row.genres, themes: row.themes, score: row.score, format, reviews: row.reviews },
   input.topGenres,
   input.topThemes,
   input.topVisual,
   { sourceAnimeTitle: linkedAnime?.title, relationType: linkedAnime ? 'SOURCE' : undefined, communitySources },
  );
  const item: YomiItem = {
   id: row.id,
   title: row.title,
   titleEnglish: row.title,
   format,
   formatLabel: label,
   status: row.status,
   chapters: row.chapters,
   volumes: row.volumes,
   year: row.year,
   score: row.score,
   popularity: null,
   genres: row.genres,
   themes: row.themes,
   hook: row.hook,
   synopsis: row.synopsis,
   imageUrl: linkedAnime?.imageUrl || '',
   siteUrl: row.siteUrl,
   matchScore: scored.matchScore,
   bridgeKind: linkedAnime ? 'source' : communitySources.length ? 'community-cf' : 'cold-start',
   sourceAnimeId: linkedAnime?.id,
   sourceAnimeTitle: linkedAnime?.title,
   relationType: linkedAnime ? 'SOURCE' : undefined,
   matchedTags: scored.matchedTags,
   explanation: scored.explanation,
   cf: scored.cf,
   reviews: row.reviews,
   readingLinks: [
    { name: 'BOOK☆WALKER JP', url: `https://bookwalker.jp/search/?word=${encodeURIComponent(row.title)}`, language: 'ja', languageLabel: 'Tiếng Nhật', source: 'AniList' },
    { name: format === 'NOVEL' ? 'BOOK☆WALKER Global' : 'VIZ / Official EN', url: format === 'NOVEL' ? `https://global.bookwalker.jp/search/?word=${encodeURIComponent(row.title)}` : `https://www.viz.com/search?search=${encodeURIComponent(row.title)}`, language: 'en', languageLabel: 'English', source: 'AniList' },
   ],
   isAdult: false,
  };
  if (linkedAnime) adaptations.push(item);
  else coldStart.push(item);
 }
 return applyPersonalizationOverlay({ source: 'offline-fallback', warning, adaptations, coldStart }, input);
}

const MANGA_FIELDS = `
 id idMal type format status chapters volumes averageScore popularity siteUrl isAdult
 startDate { year }
 title { romaji english native }
 genres
 tags { name rank isMediaSpoiler isGeneralSpoiler }
 coverImage { extraLarge large }
 description(asHtml: false)
 externalLinks { site url type language color notes isDisabled }
 reviews(sort: RATING_DESC, perPage: 2) {
  nodes {
   id summary score rating ratingAmount siteUrl createdAt
   user { name avatar { medium } }
  }
 }
`;

/** Build live YomiMatch recommendations with Want-seeded Community CF, Reader Reviews, Local User-KNN,
 *  official JP/EN reading links, and continuous unseen deck expansion. */
export async function buildYomiBridge(db: MusubiDb | null, input: YomiSeedInput): Promise<YomiBridgeResponse> {
 const seedIds = input.seedAnime.slice(0, 3).map(a => a.id);
 const adaptPre = buildYomiAdaptationState(input.userYomiFeedback ?? []);
 // Use user's latest Want/Read YomiMatch swipes as live Manga-to-Manga CF seeds!
 const recentPositiveYomi = adaptPre.saved.slice(0, 3);
 const wantSeedIds = recentPositiveYomi.map(s => s.yomiId);
 const seenYomiIds = [...adaptPre.seenIds];

 // Blend user's live Yomi Want genres/themes WITH AniMatch genres/themes
 const yomiTopGenres = adaptPre.radar.genres.map(g => g.name).filter(g => VALID_ANILIST_GENRES.has(g));
 const yomiTopThemes = adaptPre.radar.themes.map(t => t.name);
 const animeQueryGenres = input.topGenres.filter(g => VALID_ANILIST_GENRES.has(g));
 const queryGenres = [...new Set([...yomiTopGenres.slice(0, 3), ...animeQueryGenres])].slice(0, 4);

 const tasteSig = JSON.stringify({
  s: [...seedIds].sort((a, b) => a - b),
  g: queryGenres,
  t: input.topThemes.slice(0, 4),
  n: Boolean(input.profile.nsfwEnabled),
 });
 const poolCacheKey = `pool:${input.profile.id}:${tasteSig}`;
 const exactCacheKey = JSON.stringify({
  v: 4,
  s: [...seedIds].sort((a, b) => a - b),
  w: [...wantSeedIds].sort((a, b) => a - b),
  b: Math.floor(seenYomiIds.length / 10),
  g: queryGenres,
  t: [...yomiTopThemes.slice(0, 3), ...input.topThemes.slice(0, 3)],
  n: Boolean(input.profile.nsfwEnabled),
 });

 let latestCachedPool: { adaptations: YomiItem[]; coldStart: YomiItem[] } | null = null;
 if (db) {
  try {
   if (!input.forceRefresh) {
    // 1) Check exact cache first
    const exact = await db.query(
     "SELECT payload FROM musubi_yomi_cache WHERE cache_key=$1 AND fetched_at > now() - interval '24 hours'",
     [exactCacheKey],
    );
    if (exact.rows[0]?.payload) {
     const raw = exact.rows[0].payload as { adaptations: YomiItem[]; coldStart: YomiItem[] };
     if (Array.isArray(raw.adaptations) && Array.isArray(raw.coldStart)) {
      return applyPersonalizationOverlay({ source: 'cache', warning: null, adaptations: raw.adaptations, coldStart: raw.coldStart }, input);
     }
    }
    // 2) Check rolling pool strictly for THIS profile + taste signature (never leak across profiles)
    const rolling = await db.query(
     "SELECT payload FROM musubi_yomi_cache WHERE cache_key=$1 AND fetched_at > now() - interval '24 hours'",
     [poolCacheKey],
    );
    if (rolling.rows[0]?.payload) {
     const raw = rolling.rows[0].payload as { adaptations: YomiItem[]; coldStart: YomiItem[] };
     if (Array.isArray(raw.adaptations) && Array.isArray(raw.coldStart)) {
      latestCachedPool = raw;
      const adaptationIds = new Set(raw.adaptations.map(a => a.id));
      const unseenCount = raw.coldStart.filter(c => !adaptationIds.has(c.id) && !adaptPre.seenIds.has(c.id)).length;
      if (unseenCount >= 8) {
       return applyPersonalizationOverlay({ source: 'cache', warning: null, adaptations: raw.adaptations, coldStart: raw.coldStart }, input);
      }
     }
    }
   }
  } catch {
   // Cache optional in unit tests
  }
 }

 try {
  const adaptations: YomiItem[] = [];
  const communityCfCandidates = new Map<number, { node: any; sources: Array<{ fromTitle: string; fromAnimeTitle?: string; fromYomiWant?: boolean; votes: number }> }>();
  const seenAdaptationIds = new Set<number>();
  const idMalByYomi = new Map<number, number | null>();

  // 1) Build 2-Hop Anime->Manga Graph + Live Yomi Want->Manga Community CF query
  const aliasParts: string[] = [];
  for (let i = 0; i < seedIds.length; i++) {
   aliasParts.push(`a${i}: Media(idMal: ${seedIds[i]}, type: ANIME) {
    idMal
    relations {
     edges {
      relationType
      node {
       ${MANGA_FIELDS}
       recommendations(sort: RATING_DESC, perPage: 4) {
        nodes {
         rating
         mediaRecommendation {
          ${MANGA_FIELDS}
         }
        }
       }
      }
     }
    }
   }`);
  }
  for (let j = 0; j < wantSeedIds.length; j++) {
   aliasParts.push(`y${j}: Media(id: ${wantSeedIds[j]}, type: MANGA) {
    id
    title { romaji english }
    recommendations(sort: RATING_DESC, perPage: 6) {
     nodes {
      rating
      mediaRecommendation {
       ${MANGA_FIELDS}
      }
     }
    }
   }`);
  }

  // 2) Broad Genre/Theme/Format discovery pool excluding already-swiped & adaptation IDs
  const excludeIds = [...new Set([...seenYomiIds, ...seedIds])].slice(-120);
  const coldQuery = `query ($genres: [String], $isAdult: Boolean, $excludeIds: [Int]) {
   manga: Page(page: 1, perPage: 20) {
    media(type: MANGA, format_in: [MANGA], genre_in: $genres, id_not_in: $excludeIds, isAdult: $isAdult, sort: [SCORE_DESC, POPULARITY_DESC]) {
     ${MANGA_FIELDS}
    }
   }
   novels: Page(page: 1, perPage: 12) {
    media(type: MANGA, format_in: [NOVEL], genre_in: $genres, id_not_in: $excludeIds, isAdult: $isAdult, sort: [SCORE_DESC, POPULARITY_DESC]) {
     ${MANGA_FIELDS}
    }
   }
  }`;
  const coldVars: Record<string, unknown> = {
   genres: queryGenres.length ? queryGenres : ['Action', 'Fantasy', 'Drama'],
   isAdult: Boolean(input.profile.nsfwEnabled) ? undefined : false,
   excludeIds: excludeIds.length ? excludeIds : undefined,
  };

  // Run 2-Hop CF query and Broad Discovery query in parallel so one slow query never blocks the other
  const [relSettled, coldSettled] = await Promise.allSettled([
   aliasParts.length > 0 ? queryAniList(`query { ${aliasParts.join('\n')} }`, {}) : Promise.resolve(null),
   queryAniList(coldQuery, coldVars),
  ]);

  const relData = relSettled.status === 'fulfilled' ? relSettled.value : null;
  const coldData = coldSettled.status === 'fulfilled' ? coldSettled.value : null;

  if (!relData && !coldData) {
   const errReason =
    (relSettled.status === 'rejected' ? relSettled.reason : null) ||
    (coldSettled.status === 'rejected' ? coldSettled.reason : null);
   throw errReason instanceof Error ? errReason : new Error(String(errReason || 'AniList unreachable'));
  }

  if (relData) {
   const animeById = new Map(input.seedAnime.map(a => [a.id, a]));
   for (let i = 0; i < seedIds.length; i++) {
    const malId = seedIds[i];
    const sourceAnime = animeById.get(malId);
    const edges = relData?.[`a${i}`]?.relations?.edges;
    if (!Array.isArray(edges) || !sourceAnime) continue;
    for (const edge of edges) {
     const relType = String(edge?.relationType ?? '');
     const node = edge?.node;
     if (!node || node.type !== 'MANGA') continue;
     if (relType !== 'SOURCE' && relType !== 'ADAPTATION') continue;
     const sourceMangaTitle = String(node?.title?.english || node?.title?.romaji || sourceAnime.title);
     const item = mapAniListNode(
      node,
      'source',
      input.topGenres,
      input.topThemes,
      input.topVisual,
      { sourceAnimeTitle: sourceAnime.title, relationType: relType },
      { sourceAnimeId: sourceAnime.id, sourceAnimeTitle: sourceAnime.title, relationType: relType },
     );
     if (item && !seenAdaptationIds.has(item.id)) {
      seenAdaptationIds.add(item.id);
      idMalByYomi.set(item.id, Number.isInteger(node?.idMal) ? Number(node.idMal) : null);
      adaptations.push(item);
     }
     const recNodes = Array.isArray(node?.recommendations?.nodes) ? node.recommendations.nodes : [];
     for (const rec of recNodes) {
      const votes = Number(rec?.rating ?? 0);
      const target = rec?.mediaRecommendation;
      const targetId = Number(target?.id);
      if (!target || target.type !== 'MANGA' || !Number.isInteger(targetId) || targetId <= 0 || votes <= 0) continue;
      if (seenAdaptationIds.has(targetId) || adaptPre.seenIds.has(targetId)) continue;
      const entry = communityCfCandidates.get(targetId) ?? { node: target, sources: [] };
      entry.sources.push({ fromTitle: sourceMangaTitle, fromAnimeTitle: sourceAnime.title, votes });
      communityCfCandidates.set(targetId, entry);
     }
    }
   }

   for (let j = 0; j < wantSeedIds.length; j++) {
    const yNode = relData?.[`y${j}`];
    const fromTitle = String(yNode?.title?.english || yNode?.title?.romaji || recentPositiveYomi[j]?.title || 'Bộ bạn chọn');
    const recNodes = Array.isArray(yNode?.recommendations?.nodes) ? yNode.recommendations.nodes : [];
    for (const rec of recNodes) {
     const votes = Number(rec?.rating ?? 0);
     const target = rec?.mediaRecommendation;
     const targetId = Number(target?.id);
     if (!target || target.type !== 'MANGA' || !Number.isInteger(targetId) || targetId <= 0 || votes <= 0) continue;
     if (seenAdaptationIds.has(targetId) || adaptPre.seenIds.has(targetId)) continue;
     const entry = communityCfCandidates.get(targetId) ?? { node: target, sources: [] };
     entry.sources.push({ fromTitle, fromYomiWant: true, votes });
     communityCfCandidates.set(targetId, entry);
    }
   }
  }

  const adaptedGenres = [...new Set(adaptations.flatMap(a => a.genres).filter(g => VALID_ANILIST_GENRES.has(g)))];
  const adaptedThemes = [...new Set([...yomiTopThemes, ...adaptations.flatMap(a => a.themes)])].slice(0, 8);

  const coldStart: YomiItem[] = [];
  const seenColdIds = new Set<number>([...seenAdaptationIds, ...adaptPre.seenIds]);

  const effectiveGenres = [...new Set([...yomiTopGenres, ...input.topGenres, ...adaptedGenres])];
  const effectiveThemes = [...new Set([...yomiTopThemes, ...input.topThemes, ...adaptedThemes])];

  // Prioritize real Community CF neighbors (both Want-seeded & Anime-source 2-hop) first!
  for (const [id, entry] of communityCfCandidates) {
   if (seenColdIds.has(id)) continue;
   const item = mapAniListNode(
    entry.node,
    'community-cf',
    effectiveGenres,
    effectiveThemes,
    input.topVisual,
    { communitySources: entry.sources },
   );
   if (item) {
    seenColdIds.add(id);
    idMalByYomi.set(id, Number.isInteger(entry.node?.idMal) ? Number(entry.node.idMal) : null);
    coldStart.push(item);
   }
  }

  const rawCold = [
   ...(Array.isArray(coldData?.manga?.media) ? coldData.manga.media : []),
   ...(Array.isArray(coldData?.novels?.media) ? coldData.novels.media : []),
  ];
  for (const m of rawCold) {
   const id = Number(m?.id);
   if (!Number.isInteger(id) || seenColdIds.has(id)) continue;
   const item = mapAniListNode(m, 'cold-start', effectiveGenres, effectiveThemes, input.topVisual);
   if (item) {
    seenColdIds.add(id);
    idMalByYomi.set(id, Number.isInteger(m?.idMal) ? Number(m.idMal) : null);
    coldStart.push(item);
   }
  }

  // Enrich missing synopses (especially Adult / Hentai Manga) via Jikan MAL + MangaUpdates API v1
  const missingSynItems = [...adaptations, ...coldStart].filter(item => item.synopsis.trim().length < 25).slice(0, 6);
  if (missingSynItems.length > 0) {
   await Promise.all(
    missingSynItems.map(async item => {
     const enriched = await fetchFallbackMangaSynopsis(idMalByYomi.get(item.id) ?? null, item.title, {
      formatLabel: item.formatLabel,
      year: item.year,
      chapters: item.chapters,
      volumes: item.volumes,
      genres: item.genres,
      themes: item.themes,
     });
     if (enriched) {
      item.synopsis = enriched;
      item.hook = extractPremiseHook(enriched);
     }
    }),
   );
  }

  // Merge with existing rolling pool so already-fetched recommendations are never lost
  const mergedAdaptations = [...adaptations];
  const mergedCold = [...coldStart];
  if (latestCachedPool) {
   const seenA = new Set(mergedAdaptations.map(a => a.id));
   for (const a of latestCachedPool.adaptations) if (!seenA.has(a.id)) { seenA.add(a.id); mergedAdaptations.push(a); }
   const seenC = new Set(mergedCold.map(c => c.id));
   for (const c of latestCachedPool.coldStart) if (!seenC.has(c.id)) { seenC.add(c.id); mergedCold.push(c); }
  }

  const basePayload = {
   adaptations: mergedAdaptations.slice(0, 16),
   coldStart: mergedCold.slice(0, 80),
  };

  if (db && (basePayload.adaptations.length > 0 || basePayload.coldStart.length > 0)) {
   try {
    await Promise.all([
     db.query(
      'INSERT INTO musubi_yomi_cache(cache_key, payload, fetched_at) VALUES ($1, $2::jsonb, now()) ON CONFLICT (cache_key) DO UPDATE SET payload=excluded.payload, fetched_at=excluded.fetched_at',
      [exactCacheKey, JSON.stringify(basePayload)],
     ),
     db.query(
      'INSERT INTO musubi_yomi_cache(cache_key, payload, fetched_at) VALUES ($1, $2::jsonb, now()) ON CONFLICT (cache_key) DO UPDATE SET payload=excluded.payload, fetched_at=excluded.fetched_at',
      [poolCacheKey, JSON.stringify(basePayload)],
     ),
    ]);
   } catch {}
  }

  return applyPersonalizationOverlay({ source: 'anilist', warning: null, ...basePayload }, input);
 } catch (err) {
  const msg = err instanceof Error ? err.message : String(err);
  if (latestCachedPool && (latestCachedPool.adaptations.length > 0 || latestCachedPool.coldStart.length > 0)) {
   return applyPersonalizationOverlay(
    {
     source: 'cache',
     warning: `${msg} — đang dùng dữ liệu AniList thật đã lưu trong cache (vẫn hỗ trợ re-rank tức thì).`,
     adaptations: latestCachedPool.adaptations,
     coldStart: latestCachedPool.coldStart,
    },
    input,
   );
  }
  return buildOfflineYomiFallback(input, `AniList tạm thời không phản hồi (${msg}) — đang dùng dữ liệu CF + Review dự phòng offline.`);
 }
}

/** Extract top Anime Taste DNA axes from profile + history to bridge into YomiMatch. */
export function extractAnimeTasteDna(
 profile: Profile,
 history: Array<{ animeId: number; action: Action }>,
 byId: Map<number, Anime>,
): { seedAnime: Anime[]; topGenres: string[]; topThemes: string[]; topVisual: string[] } {
 const latest = new Map<number, { animeId: number; action: Action }>();
 for (const h of history) {
  latest.delete(h.animeId);
  latest.set(h.animeId, h);
 }
 const gScore = new Map<string, number>();
 const tScore = new Map<string, number>();
 const vScore = new Map<string, number>();
 const bump = (m: Map<string, number>, k: string, v: number) => m.set(k, (m.get(k) ?? 0) + v);

 for (const g of profile.genres) bump(gScore, g, 1.5);
 for (const t of profile.themes) bump(tScore, t, 1.5);

 const seedAnime: Anime[] = [];
 const ordered = [...latest.values()].reverse();
 for (const item of ordered) {
  const anime = byId.get(item.animeId);
  if (!anime) continue;
  const w = item.action === 'like' ? 1.4 : item.action === 'watched' ? 0.8 : -0.7;
  if (item.action === 'like' || item.action === 'watched') seedAnime.push(anime);
  for (const g of new Set(anime.genres)) bump(gScore, g, w);
  for (const t of new Set(anime.themes)) bump(tScore, t, w);
  for (const v of new Set(getAnimeVisualStyles(anime))) bump(vScore, v, w);
 }

 const top = (m: Map<string, number>, limit: number) =>
  [...m.entries()]
   .filter(([, v]) => v > 0.1)
   .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
   .slice(0, limit)
   .map(([k]) => k);

 return {
  seedAnime: seedAnime.slice(0, 8),
  topGenres: top(gScore, 6),
  topThemes: top(tScore, 6),
  topVisual: top(vScore, 5),
 };
}
