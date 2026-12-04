import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, animate, motion, useMotionValue, useTransform, type PanInfo } from 'motion/react';
import { BookmarkPlus, Check, ChevronDown, ExternalLink, Eye, Heart, Play, RotateCcw, Star, Tv, X } from 'lucide-react';
import { InlineConceptProgress } from './ConceptProgressBar';
import { trackApiCall } from '../lib/apiProgress';
import {
  formatVisualStyleTag,
  getAnimeVisualStyles,
  isHentaiAnime,
  isNsfwAnime,
  type Anime,
  type AnimeMedia,
  type StreamingLink,
  type Action,
  type Recommendation,
} from '@animatch/shared';

export type VibeAxis = { name: string; count: number; passes: number; score: number };
export type VibeData = {
  genres: VibeAxis[];
  themes: VibeAxis[];
  visual: VibeAxis[];
  visualCoverage?: number;
  lastLikeGenres: string[];
  lastAction?: string | null;
  likes: number;
  passes: number;
  total: number;
};

const cleanTitle = (s: string, isVisual = false) =>
  isVisual ? formatVisualStyleTag(s) : s.replace(/_/g, ' ').replace(/\s+/g, ' ').trim();
const EASE_OUT_EXPO: [number, number, number, number] = [0.22, 1, 0.36, 1];

export function VibeRadar({ vibe }: { vibe: VibeData }) {
  const [tab, setTab] = useState<'genres' | 'themes' | 'visual'>('genres');
  const axes = (tab === 'genres' ? vibe.genres : tab === 'themes' ? vibe.themes : vibe.visual)
    .filter((a) => a.score > 0.05)
    .slice(0, 10);
  const n = axes.length,
    cx = 180,
    cy = 168,
    r = 98;
  const max = Math.max(1, ...axes.map((a) => Math.abs(a.score)));
  const angle = (i: number) => -Math.PI / 2 + (2 * Math.PI * i) / Math.max(3, n);
  const xy = (i: number, rad: number) => {
    const a = angle(i);
    return [cx + Math.cos(a) * rad, cy + Math.sin(a) * rad];
  };
  const points = axes.map((a, i) => xy(i, (Math.max(0, a.score) / max) * r));
  const ring = (scale: number) =>
    Array.from({ length: Math.max(3, n) }, (_, i) => xy(i, r * scale).join(',')).join(' ');
  const tabs: Array<['genres' | 'themes' | 'visual', string]> = [
    ['genres', 'Genre Radar'],
    ['themes', 'Theme Radar'],
    ['visual', 'Visual Radar'],
  ];

  return (
    <section className="vibe-card">
      <div className="vibe-header">
        <h3>Vibe Radar</h3>
        <span className="vibe-count">
          {n} {tab === 'genres' ? 'GENRES' : tab === 'themes' ? 'THEMES' : 'STYLES'}
        </span>
      </div>
      <div className="radar-tabs" role="tablist" aria-label="Loại biểu đồ Vibe Radar">
        {tabs.map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            className={tab === key ? 'active' : ''}
            onClick={() => setTab(key)}
          >
            {tab === key && (
              <motion.span
                layoutId="radar-tab-pill"
                className="radar-tab-pill"
                transition={{ type: 'spring', stiffness: 460, damping: 36 }}
              />
            )}
            <span className="radar-tab-label">{label}</span>
          </button>
        ))}
      </div>
      <AnimatePresence mode="wait" initial={false}>
        {n === 0 ? (
          <motion.div
            key={`empty-${tab}`}
            className="vibe-empty"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18, ease: EASE_OUT_EXPO }}
          >
            <div className="vibe-ghost">—</div>
            <p>
              {tab === 'visual'
                ? `Chưa đủ metadata artstyle để vẽ Radar (${vibe.visualCoverage ?? 0} anime có style tag). Hãy Like vài anime để kích hoạt.`
                : tab === 'themes'
                ? 'Theme Radar được học tự động từ các lượt Like và Pass theo mô típ.'
                : 'Mỗi lượt Like hoặc Pass sẽ phác họa dần bản đồ thể loại của bạn.'}
            </p>
          </motion.div>
        ) : (
          <motion.div
            key={`chart-${tab}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2, ease: EASE_OUT_EXPO }}
          >
            <svg
              viewBox="0 0 360 336"
              className="vibe-svg"
              role="img"
              aria-label={`${tab} radar: ${axes.map((a) => a.name + ': ' + a.score.toFixed(1)).join(', ')}`}
            >
              {[0.25, 0.5, 0.75, 1].map((t) => (
                <polygon
                  key={t}
                  points={ring(t)}
                  fill="none"
                  stroke="rgba(244,242,236,0.12)"
                  strokeWidth="0.75"
                />
              ))}
              {axes.map((a, i) => {
                const [x, y] = xy(i, r);
                return (
                  <line
                    key={a.name}
                    x1={cx}
                    y1={cy}
                    x2={x}
                    y2={y}
                    stroke="rgba(244,242,236,0.09)"
                    strokeWidth="0.75"
                  />
                );
              })}
              {n >= 3 ? (
                <motion.polygon
                  key={axes.map((a) => `${a.name}:${a.score}`).join('|')}
                  initial={{ opacity: 0.4, scale: 0.88 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ type: 'spring', stiffness: 280, damping: 26 }}
                  style={{ transformOrigin: `${cx}px ${cy}px` }}
                  points={points.map((x) => x.join(',')).join(' ')}
                  stroke="#c9b795"
                  strokeWidth="1.5"
                  fill="rgba(201,183,149,0.15)"
                />
              ) : n === 2 ? (
                <line
                  stroke="#c9b795"
                  strokeWidth="2"
                  x1={points[0][0]}
                  y1={points[0][1]}
                  x2={points[1][0]}
                  y2={points[1][1]}
                />
              ) : null}
              {axes.map((a, i) => {
                const [x, y] = points[i],
                  [lx, ly] = xy(i, r + 14),
                  cos = Math.cos(angle(i)),
                  anchor = cos > 0.25 ? 'start' : cos < -0.25 ? 'end' : 'middle';
                return (
                  <g key={a.name}>
                    <rect
                      x={x - 2.5}
                      y={y - 2.5}
                      width="5"
                      height="5"
                      fill={a.score < 0 ? '#c86d73' : '#f4f2ec'}
                    />
                    <text
                      x={lx}
                      y={ly}
                      fill="#9c9992"
                      textAnchor={anchor}
                      dominantBaseline="middle"
                      fontSize="9.5"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {cleanTitle(a.name, tab === 'visual').slice(0, 18)}
                    </text>
                  </g>
                );
              })}
            </svg>
            <div className="radar-bars">
              {axes.slice(0, 5).map((a) => {
                const pct = Math.max(8, Math.min(100, Math.round((Math.max(0, a.score) / max) * 100)));
                return (
                  <div className="radar-bar-row" key={a.name}>
                    <span className="radar-bar-name">{cleanTitle(a.name, tab === 'visual')}</span>
                    <div className="radar-bar-track">
                      <motion.div
                        className="radar-bar-fill"
                        initial={{ width: 0 }}
                        animate={{ width: `${pct}%` }}
                        transition={{ duration: 0.32, ease: EASE_OUT_EXPO }}
                      />
                    </div>
                    <span className="radar-bar-val">+{a.score.toFixed(1)}</span>
                  </div>
                );
              })}
            </div>
            <div className="vibe-foot">
              <span>
                {vibe.likes} LIKES · {vibe.passes} PASSES
              </span>
              <span>
                {vibe.lastAction === 'pass'
                  ? 'UPDATED BY PASS'
                  : vibe.lastAction === 'like'
                  ? 'UPDATED BY LIKE'
                  : 'LIVE PROFILE'}
              </span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}

export function Trailer({
  animeId,
  media: preloadedMedia,
  loading: preloadedLoading,
}: {
  animeId: number;
  media?: AnimeMedia | null;
  loading?: boolean;
}) {
  const managed = preloadedMedia !== undefined || preloadedLoading !== undefined;
  const [fetchedMedia, setFetchedMedia] = useState<AnimeMedia | null>(null);
  const [fetchedLoading, setFetchedLoading] = useState(!managed);
  useEffect(() => {
    if (managed) return;
    let live = true;
    setFetchedMedia(null);
    setFetchedLoading(true);
    trackApiCall(`/api/anime/${animeId}/media`, () =>
      fetch(`/api/anime/${animeId}/media`).then((r) => (r.ok ? r.json() : null))
    )
      .then((d) => {
        if (live) setFetchedMedia(d);
      })
      .catch(() => {})
      .finally(() => {
        if (live) setFetchedLoading(false);
      });
    return () => {
      live = false;
    };
  }, [animeId, managed]);
  const media = managed ? preloadedMedia ?? null : fetchedMedia;
  const loading = managed ? Boolean(preloadedLoading) : fetchedLoading;
  const id = media?.trailerYoutubeId;
  return (
    <div className="trailer-section">
      <div className="trailer-title">
        <Play size={14} strokeWidth={1.5} />
        <b>YOUTUBE TRAILER</b>
      </div>
      {loading ? (
        <InlineConceptProgress gerund="Tracing" caption="Đang tìm trailer…" compact />
      ) : id ? (
        <>
          <div className="trailer-frame">
            <iframe
              key={id}
              loading="lazy"
              src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?rel=0`}
              title={media?.trailerTitle || 'Anime trailer'}
              allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture"
              referrerPolicy="strict-origin-when-cross-origin"
              allowFullScreen
            />
          </div>
          <p className="muted" style={{ fontSize: 11.5, marginTop: 8 }}>
            Nguồn: {media?.trailerSource || 'Jikan'} · Phát trực tiếp trong trang.
          </p>
        </>
      ) : (
        <div className="trailer-unavailable">
          Không tìm thấy trailer nhúng. Hãy cấu hình YOUTUBE_API_KEY ở backend hoặc{' '}
          <a
            href={`https://www.youtube.com/results?search_query=${encodeURIComponent('anime ' + animeId + ' official trailer')}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            tìm trên YouTube <ExternalLink size={12} strokeWidth={1.5} />
          </a>
        </div>
      )}
    </div>
  );
}

function StreamingChannels({
  anime,
  links,
  loading,
}: {
  anime: Anime;
  links: StreamingLink[];
  loading: boolean;
}) {
  const searchTitle = (anime.titleEnglish || anime.title).trim();
  const quickLinks = useMemo(
    () => [
      { label: 'Muse Vietnam', href: `https://www.youtube.com/results?search_query=${encodeURIComponent('Muse Vietnam ' + searchTitle)}` },
      { label: 'Ani-One Vietnam', href: `https://www.youtube.com/results?search_query=${encodeURIComponent('Ani-One Vietnam ' + searchTitle)}` },
      { label: 'Bilibili', href: `https://www.bilibili.tv/vi/search-result?q=${encodeURIComponent(searchTitle)}` },
      { label: 'Netflix', href: `https://www.netflix.com/search?q=${encodeURIComponent(searchTitle)}` },
      { label: 'Crunchyroll', href: `https://www.crunchyroll.com/search?q=${encodeURIComponent(searchTitle)}` },
    ],
    [searchTitle]
  );
  const badgeClass = (link: StreamingLink) => {
    if (link.language === 'vi' && link.languageLabel === 'Vietsub') return 'vi';
    if (link.language === 'vi' && link.vietsubLikely) return 'vi-multi';
    if (link.language === 'en') return 'en';
    if (link.language === 'ja') return 'ja';
    return 'other';
  };
  return (
    <div className="streaming-section">
      {loading ? (
        <InlineConceptProgress gerund="Tracing" caption="Đang tìm kênh phát sóng chính thống từ AniList & MyAnimeList…" compact />
      ) : links.length > 0 ? (
        <>
          <p className="streaming-note">
            Ưu tiên <strong>Vietsub</strong> → <strong>English</strong> → <strong>Tiếng Nhật</strong> · Liên kết bản quyền từ AniList &amp; MyAnimeList.
          </p>
          <div className="streaming-grid">
            {links.map((link) => (
              <a
                key={`${link.url}-${link.language}`}
                className="streaming-card"
                href={link.url}
                target="_blank"
                rel="noopener noreferrer"
                title={`${link.name} · ${link.languageLabel} (Nguồn: ${link.source})`}
              >
                <span className="streaming-dot" />
                <span className="streaming-main">
                  <strong>{link.name}</strong>
                  <small>{link.notes ? `${link.notes} · ${link.source}` : link.source}</small>
                </span>
                <span className={'stream-lang ' + badgeClass(link)}>{link.languageLabel}</span>
                <ExternalLink size={13} strokeWidth={1.5} className="streaming-ext" />
              </a>
            ))}
          </div>
        </>
      ) : (
        <div className="streaming-empty">
          <Tv size={15} strokeWidth={1.5} />
          <span>Chưa có liên kết phát sóng chính thống được ghi nhận cho tác phẩm này.</span>
        </div>
      )}
      {!isNsfwAnime(anime) && (
        <div className="streaming-quick">
          <span>Tìm nhanh:</span>
          <div className="streaming-quick-links">
            {quickLinks.map((q) => (
              <a key={q.label} href={q.href} target="_blank" rel="noopener noreferrer">
                {q.label} <ExternalLink size={11} strokeWidth={1.5} />
              </a>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/** Full-viewport, architectural monograph detail sheet. */
export function AnimeDetailScreen({
  anime,
  explanation,
  onClose,
  onBookmark,
  franchise,
}: {
  anime: Anime;
  explanation?: string;
  onClose: () => void;
  onBookmark?: () => void;
  franchise?: React.ReactNode;
}) {
  const [media, setMedia] = useState<AnimeMedia | null>(null);
  const [mediaLoading, setMediaLoading] = useState(true);
  useEffect(() => {
    let live = true;
    setMedia(null);
    setMediaLoading(true);
    trackApiCall(`/api/anime/${anime.id}/media`, () =>
      fetch(`/api/anime/${anime.id}/media`).then((r) => (r.ok ? r.json() : null))
    )
      .then((d) => {
        if (live) setMedia(d);
      })
      .catch(() => {})
      .finally(() => {
        if (live) setMediaLoading(false);
      });
    return () => {
      live = false;
    };
  }, [anime.id]);

  useEffect(() => {
    const before = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handle = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handle);
    return () => {
      document.body.style.overflow = before;
      window.removeEventListener('keydown', handle);
    };
  }, [onClose]);

  const visTags = useMemo(() => getAnimeVisualStyles(anime), [anime]);
  return (
    <motion.div
      className="anime-detail-backdrop"
      role="presentation"
      onClick={onClose}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.16 }}
    >
      <motion.section
        className="anime-detail-screen"
        role="dialog"
        aria-modal="true"
        aria-label={`Chi tiết anime ${anime.title}`}
        onClick={(e) => e.stopPropagation()}
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 12 }}
        transition={{ duration: 0.2, ease: EASE_OUT_EXPO }}
      >
        <header className="anime-detail-topbar">
          <span>ANIMATCH · ANIME PROFILE</span>
          <button type="button" className="quiet" onClick={onClose} aria-label="Đóng chi tiết">
            <X size={14} strokeWidth={1.5} /> Đóng
          </button>
        </header>
        <div className="anime-detail-hero">
          <div className="anime-detail-poster">
            {anime.imageUrl ? (
              <img src={anime.imageUrl} alt={`Poster ${anime.title}`} />
            ) : (
              <div className="no-poster">A</div>
            )}
          </div>
          <div className="anime-detail-head">
            <h1>{anime.title}</h1>
            {anime.titleEnglish && anime.titleEnglish !== anime.title && <p>{anime.titleEnglish}</p>}
            <div className="anime-detail-facts">
              <span className="fact-score">★ {anime.score?.toFixed(2) ?? 'N/A'}</span>
              <span>{anime.type || 'Anime'}</span>
              <span>{anime.episodes ?? '?'} tập</span>
              <span>{anime.year ?? '—'}</span>
              {anime.demographics.map((d) => (
                <span key={d}>{d}</span>
              ))}
            </div>
            <div className="genres">
              {anime.genres.map((g) => (
                <span className="tag" key={g}>
                  {g}
                </span>
              ))}
              {anime.themes.slice(0, 6).map((t) => (
                <span className="tag tag-theme" key={t}>
                  {t}
                </span>
              ))}
            </div>
            {onBookmark && (
              <button className="primary" type="button" onClick={onBookmark}>
                <BookmarkPlus size={15} strokeWidth={1.5} /> Add to Watchlist
              </button>
            )}
          </div>
        </div>
        <div className="anime-detail-sections">
          <section>
            <h2>Lý do được đề xuất</h2>
            <p>{explanation || 'Thông tin giải thích cá nhân hóa chưa có cho anime này.'}</p>
          </section>
          <section>
            <h2>Synopsis</h2>
            <p className="full-synopsis">{anime.synopsis?.trim() || 'Chưa có synopsis cho anime này.'}</p>
          </section>
          <section>
            <h2>Thông tin sản xuất</h2>
            <dl className="anime-detail-metadata">
              <div>
                <dt>Studio</dt>
                <dd>{anime.studios.length ? anime.studios.join(', ') : 'Chưa có thông tin'}</dd>
              </div>
              <div>
                <dt>Type</dt>
                <dd>{anime.type || '—'}</dd>
              </div>
              <div>
                <dt>Episodes</dt>
                <dd>{anime.episodes ?? 'Chưa xác định'}</dd>
              </div>
              <div>
                <dt>Status</dt>
                <dd>{anime.status || '—'}</dd>
              </div>
              <div>
                <dt>Aired</dt>
                <dd>{anime.airedFrom || '—'}</dd>
              </div>
              <div>
                <dt>Demographics</dt>
                <dd>{anime.demographics.length ? anime.demographics.join(', ') : '—'}</dd>
              </div>
              <div>
                <dt>Genres</dt>
                <dd>{anime.genres.length ? anime.genres.join(', ') : '—'}</dd>
              </div>
              <div>
                <dt>Themes</dt>
                <dd>{anime.themes.length ? anime.themes.join(', ') : '—'}</dd>
              </div>
              <div className="metadata-wide">
                <dt>Visual Style &amp; Palette</dt>
                <dd>
                  {visTags.length ? (
                    <div className="genres">
                      {visTags.map((v) => (
                        <span className="tag tag-visual" key={v}>
                          {formatVisualStyleTag(v)}
                        </span>
                      ))}
                    </div>
                  ) : (
                    'Chưa có visual metadata'
                  )}
                </dd>
              </div>
            </dl>
          </section>
          <section>
            <h2>Kênh xem chính thống</h2>
            <StreamingChannels anime={anime} links={media?.streamingLinks ?? []} loading={mediaLoading} />
          </section>
          {!isHentaiAnime(anime) && (
            <section>
              <h2>Trailer</h2>
              <Trailer animeId={anime.id} media={media} loading={mediaLoading} />
            </section>
          )}
          {franchise && <section>{franchise}</section>}
        </div>
      </motion.section>
    </motion.div>
  );
}

const upgradeMalImage = (url?: string | null) =>
  url
    ? url.replace(/^https:\/\/(?:cdn\.)?myanimelist\.net(\/images\/anime\/\d+\/\d+)t?\.(jpg|webp)$/i, 'https://cdn.myanimelist.net$1l.$2')
    : '';

export function SwipeExperience({
  deck,
  vibe,
  pivot,
  busy,
  onAction,
  onUndo,
  onBookmark,
  historyCount,
  renderFranchise,
}: {
  deck: Recommendation[];
  vibe: VibeData;
  pivot: { active: boolean; reason: string | null };
  busy: boolean;
  onAction: (id: number, action: Action) => Promise<void>;
  onUndo: () => Promise<void>;
  onBookmark: (id: number) => Promise<void>;
  historyCount: number;
  renderFranchise?: (id: number) => React.ReactNode;
}) {
  const card = deck[0]?.anime;
  const nextCard = deck[1]?.anime;
  const upNext = deck.slice(1, 4);
  const [fallbackRaw, setFallbackRaw] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const locked = useRef(false);

  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const rotate = useTransform(x, [-280, 0, 280], [-14, 0, 14]);
  const cardOpacity = useTransform(x, [-460, -220, 0, 220, 460], [0.2, 1, 1, 1, 0.2]);
  const likeOpacity = useTransform(x, [20, 105], [0, 1]);
  const passOpacity = useTransform(x, [-20, -105], [0, 1]);
  const watchedOpacity = useTransform(y, [-24, -105], [0, 1]);
  const detailsHintOpacity = useTransform(y, [28, 100], [0, 1]);
  const dragProgress = useTransform([x, y], ([latestX, latestY]: number[]) => Math.min(1, Math.hypot(latestX, latestY) / 160));
  const backCardScale = useTransform(dragProgress, [0, 1], [0.96, 1]);
  const backCardOpacity = useTransform(dragProgress, [0, 1], [0.45, 0.88]);

  const baseImage = card?.imageUrl ? (fallbackRaw ? card.imageUrl : upgradeMalImage(card.imageUrl)) : '';
  const activeImage = baseImage;
  const nextImage = nextCard?.imageUrl ? upgradeMalImage(nextCard.imageUrl) : '';
  const cardVisualTags = useMemo(() => (card ? getAnimeVisualStyles(card).slice(0, 2) : []), [card]);
  const matchPct = deck[0] ? Math.max(50, Math.min(99, Math.round(((deck[0].relevance + 1) / 2) * 100))) : 0;

  // Preload & GPU-decode next 3 posters ahead of the user so card transitions are instantaneous.
  const preloadKey = deck
    .slice(1, 4)
    .map((r) => r.anime.id)
    .join(',');
  useEffect(() => {
    for (const rec of deck.slice(1, 4)) {
      const url = upgradeMalImage(rec.anime.imageUrl);
      if (!url) continue;
      const img = new Image();
      img.decoding = 'async';
      img.src = url;
      if (typeof img.decode === 'function') {
        img.decode().catch(() => {});
      }
    }
  }, [preloadKey]);

  useEffect(() => {
    setFallbackRaw(false);
    x.set(0);
    y.set(0);
    setDetailsOpen(false);
    locked.current = false;
  }, [card?.id, x, y]);

  const snapBack = useCallback(() => {
    animate(x, 0, { type: 'spring', stiffness: 520, damping: 34 });
    animate(y, 0, { type: 'spring', stiffness: 520, damping: 34 });
  }, [x, y]);

  const commit = useCallback(
    async (direction: 'left' | 'right' | 'up') => {
      if (!card || locked.current) return;
      locked.current = true;
      const committedId = card.id;
      const action: Action = direction === 'left' ? 'pass' : direction === 'right' ? 'like' : 'watched';
      const tx = direction === 'right' ? 460 : direction === 'left' ? -460 : 0;
      const ty = direction === 'up' ? -420 : 28;
      await Promise.all([
        animate(x, tx, { duration: 0.145, ease: EASE_OUT_EXPO }).finished,
        animate(y, ty, { duration: 0.145, ease: EASE_OUT_EXPO }).finished,
      ]);
      // Pop card optimistically (0ms network wait) and reset motion values immediately for the next card.
      void onAction(committedId, action);
      x.set(0);
      y.set(0);
      locked.current = false;
    },
    [card, onAction, x, y]
  );

  const handleDragEnd = useCallback(
    (_e: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
      if (locked.current || !card) return;
      const { offset, velocity } = info;
      const absX = Math.abs(offset.x),
        absY = Math.abs(offset.y);
      const swipeRight = (offset.x > 95 || velocity.x > 520) && absX > absY * 0.95;
      const swipeLeft = (offset.x < -95 || velocity.x < -520) && absX > absY * 0.95;
      const swipeUp = (offset.y < -105 || velocity.y < -520) && absY > absX;
      const swipeDown = (offset.y > 95 || velocity.y > 520) && absY > absX;
      if (swipeRight) void commit('right');
      else if (swipeLeft) void commit('left');
      else if (swipeUp) void commit('up');
      else if (swipeDown) {
        snapBack();
        setDetailsOpen(true);
      } else snapBack();
    },
    [busy, card, commit, snapBack]
  );

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (
        detailsOpen ||
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement ||
        e.repeat
      )
        return;
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        void commit('left');
      }
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        void commit('right');
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        void commit('up');
      }
      if (e.key === 'ArrowDown' && card) {
        e.preventDefault();
        setDetailsOpen(true);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [card, commit, detailsOpen]);

  return (
    <div className="swipe-experience">
      <div className="swipe-header">
        <div className="swipe-topline">
          <div>
            <h2>
              Discover your next <em>obsession.</em>
            </h2>
            <p>
              <strong>Phải</strong> để Like · <strong>Trái</strong> để Pass · <strong>Lên</strong> để Watched ·{' '}
              <strong>Xuống</strong> để xem chi tiết
            </p>
          </div>
          <button className="quiet" onClick={() => void onUndo()} disabled={busy || historyCount === 0}>
            <RotateCcw size={14} strokeWidth={1.5} /> Undo
          </button>
        </div>
        <AnimatePresence>
          {pivot.active && (
            <motion.div
              className="pivot-banner"
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18 }}
            >
              Auto-Pivot Active · {pivot.reason} · MMR đang cân bằng giữa mới lạ và độ phù hợp.
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="swipe-stage">
        {card ? (
          <>
            <div className="card-stack">
              <motion.div className="stack-card stack-back" style={{ scale: backCardScale, opacity: backCardOpacity }}>
                {nextImage && <img src={nextImage} alt="" aria-hidden="true" draggable={false} />}
              </motion.div>
              <motion.div
                key={card.id}
                className="gesture-card"
                role="group"
                aria-label={`Anime ${card.title}, kéo sang phải để Like, trái để Pass, lên để đã xem`}
                drag={!detailsOpen}
                dragElastic={0.82}
                dragMomentum={false}
                onDragEnd={handleDragEnd}
                initial={{ scale: 0.97, opacity: 0.78 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ duration: 0.16, ease: EASE_OUT_EXPO }}
                style={{ x, y, rotate, opacity: cardOpacity, touchAction: 'none' }}
              >
                {activeImage ? (
                  <img
                    key={card.id}
                    draggable={false}
                    src={activeImage}
                    alt={`Poster ${card.title}`}
                    loading="eager"
                    decoding="async"
                    onError={() => {
                      if (!fallbackRaw && card.imageUrl && baseImage !== card.imageUrl) setFallbackRaw(true);
                    }}
                  />
                ) : (
                  <div className="no-poster">A</div>
                )}
                <div className="card-top-badges">
                  <span className="mono-badge score">
                    <Star size={10} fill="currentColor" strokeWidth={1.5} /> {card.score?.toFixed(2) ?? 'N/A'}
                  </span>
                  <span className="mono-badge">{matchPct}% MATCH</span>
                  {isNsfwAnime(card) && <span className="mono-badge nsfw">18+</span>}
                </div>
                <div className="gesture-gradient" />
                <motion.span className="gesture-stamp stamp-like" style={{ opacity: likeOpacity }}>
                  LIKE
                </motion.span>
                <motion.span className="gesture-stamp stamp-pass" style={{ opacity: passOpacity }}>
                  PASS
                </motion.span>
                <motion.span className="gesture-stamp stamp-watched" style={{ opacity: watchedOpacity }}>
                  WATCHED
                </motion.span>
                <motion.span className="gesture-stamp stamp-details" style={{ opacity: detailsHintOpacity }}>
                  DETAILS
                </motion.span>
                <div className="gesture-caption">
                  <span className="meta">
                    {card.type} · {card.year || 'N/A'} · {card.episodes ? `${card.episodes} tập` : '—'}
                    {card.studios[0] ? ` · ${card.studios[0]}` : ''}
                  </span>
                  <h2>{card.title}</h2>
                  <div className="genres">
                    {card.genres.slice(0, 3).map((g) => (
                      <span className="tag" key={g}>
                        {g}
                      </span>
                    ))}
                    {card.themes.slice(0, 2).map((t) => (
                      <span className="tag tag-theme" key={'t:' + t}>
                        {t}
                      </span>
                    ))}
                    {cardVisualTags.map((v) => (
                      <span className="tag tag-visual" key={'v:' + v}>
                        {formatVisualStyleTag(v)}
                      </span>
                    ))}
                  </div>
                </div>
              </motion.div>
            </div>

            <div className="swipe-dock" role="group" aria-label="Hành động nhanh cho thẻ hiện tại">
              <button
                type="button"
                className="dock-btn pass"
                onClick={() => void commit('left')}
                title="Pass (Phím ←)"
              >
                <X size={18} strokeWidth={1.5} />
                <span>Pass</span>
                <kbd>←</kbd>
              </button>
              <button
                type="button"
                className="dock-btn watched"
                onClick={() => void commit('up')}
                title="Đã xem (Phím ↑)"
              >
                <Check size={17} strokeWidth={1.5} />
                <span>Watched</span>
                <kbd>↑</kbd>
              </button>
              <button
                type="button"
                className="dock-btn details"
                onClick={() => setDetailsOpen(true)}
                title="Xem chi tiết (Phím ↓)"
              >
                <ChevronDown size={17} strokeWidth={1.5} />
                <span>Details</span>
                <kbd>↓</kbd>
              </button>
              <button
                type="button"
                className="dock-btn like"
                onClick={() => void commit('right')}
                title="Like (Phím →)"
              >
                <Heart size={17} strokeWidth={1.5} />
                <span>Like</span>
                <kbd>→</kbd>
              </button>
            </div>

            <div className="card-subinfo">
              <span className="match-pill">
                RELEVANCE · <b>{deck[0].relevance.toFixed(3)}</b>
              </span>
              <div style={{ display: 'flex', gap: 8 }}>
                <button type="button" className="quiet" onClick={() => setDetailsOpen(true)}>
                  <Eye size={13} strokeWidth={1.5} /> Xem chi tiết
                </button>
                <button onClick={() => void onBookmark(card.id)} className="quiet" disabled={busy}>
                  <BookmarkPlus size={14} strokeWidth={1.5} /> Watchlist
                </button>
              </div>
            </div>
          </>
        ) : (
          <div className="vibe-empty">Không còn anime phù hợp. Hãy cập nhật sở thích hoặc thử lại.</div>
        )}
      </div>

      <div className="swipe-insights">
        <VibeRadar vibe={vibe} />
        {upNext.length > 0 && (
          <section className="up-next-card">
            <div className="up-next-head">
              <h4>Up Next</h4>
              <small>{deck.length} READY</small>
            </div>
            <div className="up-next-list">
              {upNext.map((rec) => (
                <div className="up-next-row" key={rec.anime.id}>
                  {rec.anime.imageUrl ? (
                    <img src={upgradeMalImage(rec.anime.imageUrl)} alt="" className="up-next-thumb" />
                  ) : (
                    <div className="up-next-thumb placeholder">A</div>
                  )}
                  <div className="up-next-copy">
                    <strong>{rec.anime.title}</strong>
                    <small>
                      {rec.anime.genres.slice(0, 2).join(' · ')}
                      {rec.anime.year ? ` · ${rec.anime.year}` : ''}
                    </small>
                  </div>
                  <span className="up-next-score">★ {rec.anime.score?.toFixed(1) ?? '—'}</span>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>

      <AnimatePresence>
        {card && detailsOpen && (
          <AnimeDetailScreen
            key={card.id}
            anime={card}
            explanation={deck[0].explanation}
            onClose={() => setDetailsOpen(false)}
            onBookmark={() => void onBookmark(card.id)}
            franchise={renderFranchise?.(card.id)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
