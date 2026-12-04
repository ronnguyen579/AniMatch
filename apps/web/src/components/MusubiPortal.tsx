import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { toast } from 'sonner';
import { InlineConceptProgress } from './ConceptProgressBar';
import {
  ArrowLeft,
  BookmarkCheck,
  BookOpen,
  Check,
  Compass,
  ExternalLink,
  Eye,
  EyeOff,
  Flame,
  Gamepad2,
  GitBranch,
  Heart,
  LayoutGrid,
  MapPin,
  MessageSquareQuote,
  Music,
  RefreshCw,
  RotateCcw,
  Send,
  Sparkles,
  ThumbsUp,
  Tv,
  Users,
  X,
} from 'lucide-react';
import {
  formatVisualStyleTag,
  type ReadingLink,
  type YomiAction,
  type YomiBridgeResponse,
  type YomiCfBreakdown,
  type YomiItem,
  type YomiReview,
} from '@animatch/shared';
import { PlayMatchView, TabiMatchView } from './MusubiDomains';
import { OtoMatchOrbit as OtoMatchView } from './OtoMatchOrbit';
import {
  MusubiSwipeCardStack,
  applyOptimisticRadarAxes,
  stopSwipeDrag,
  useMusubiSwipe,
  type SwipeDirection,
} from './MusubiSwipeDeck';

const EASE_OUT_EXPO: [number, number, number, number] = [0.22, 1, 0.36, 1];

interface MusubiPortalProps {
  apiFetch: <T>(path: string, opt?: RequestInit) => Promise<T>;
  displayName: string;
  onExit: () => void;
}

function CfBreakdownPanel({ cf }: { cf: YomiCfBreakdown }) {
  return (
    <div className="cf-panel">
      <div className="cf-panel-head">
        <h4>Collaborative Filtering</h4>
        <span className="cf-method-label">{cf.methodLabel}</span>
      </div>
      <p className="cf-detailed-text">{cf.detailedReason}</p>
      <div className="cf-meters">
        <div className="cf-meter-row">
          <span>
            <Users size={12} strokeWidth={1.5} /> Community CF
          </span>
          <div className="cf-meter-track">
            <div className="cf-meter-fill community" style={{ width: `${Math.max(4, cf.communityCfScore)}%` }} />
          </div>
          <b>{cf.totalCommunityVotes > 0 ? `+${cf.totalCommunityVotes} votes (${cf.communityCfScore}%)` : `${cf.communityCfScore}%`}</b>
        </div>
        <div className="cf-meter-row">
          <span>
            <GitBranch size={12} strokeWidth={1.5} /> Local User-KNN
          </span>
          <div className="cf-meter-track">
            <div className="cf-meter-fill" style={{ width: `${Math.max(4, cf.localKnnScore)}%` }} />
          </div>
          <b>
            {cf.localNeighborCount > 0
              ? `${cf.localNeighborCount} user (${Math.round(cf.localAvgSimilarity * 100)}%)`
              : 'Chưa đủ user local'}
          </b>
        </div>
        <div className="cf-meter-row">
          <span>
            <Sparkles size={12} strokeWidth={1.5} /> Anime DNA Bridge
          </span>
          <div className="cf-meter-track">
            <div className="cf-meter-fill" style={{ width: `${Math.max(4, cf.dnaAlignmentScore)}%` }} />
          </div>
          <b>{cf.dnaAlignmentScore}%</b>
        </div>
      </div>
      {cf.evidence.length > 0 && (
        <ul className="cf-evidence-list">
          {cf.evidence.map((ev, idx) => (
            <li key={`${ev.kind}-${idx}`} className="cf-ev">
              <strong>{ev.label}</strong>
              <small>{ev.detail}</small>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function ReviewList({
  reviews,
  limit,
  emptyText = 'Chưa có bài review nào cho tác phẩm này. Hãy là người đầu tiên chia sẻ cảm nhận.',
}: {
  reviews: YomiReview[];
  limit?: number;
  emptyText?: string;
}) {
  const shown = limit ? reviews.slice(0, limit) : reviews;
  if (!shown.length) return <p className="yomi-empty-review">{emptyText}</p>;
  return (
    <div className="review-list">
      {shown.map((rev) => (
        <article key={`${rev.source}-${rev.id}`} className="review-card">
          <header className="review-card-head">
            <div className="review-author">
              {rev.authorAvatar ? (
                <img src={rev.authorAvatar} alt="" className="review-avatar" />
              ) : (
                <span className="review-avatar fallback">{rev.author.slice(0, 1).toUpperCase()}</span>
              )}
              <div>
                <strong>{rev.author}</strong>
                <small>
                  {rev.source === 'Local' ? 'Musubi Reader' : 'AniList Community'}
                  {rev.createdAt ? ` · ${rev.createdAt}` : ''}
                </small>
              </div>
            </div>
            <div className="review-badges">
              <span className="review-score-pill">{rev.score}/100</span>
              {rev.rating > 0 && (
                <span className="review-helpful">
                  <ThumbsUp size={10} strokeWidth={1.5} /> {rev.rating}
                </span>
              )}
            </div>
          </header>
          <p className="review-summary">“{rev.summary}”</p>
          {rev.siteUrl && (
            <a className="review-link" href={rev.siteUrl} target="_blank" rel="noopener noreferrer">
              Đọc toàn bộ trên AniList <ExternalLink size={11} strokeWidth={1.5} />
            </a>
          )}
        </article>
      ))}
    </div>
  );
}

/** Gallery-style Manga / Light Novel Card — clean cover, caption below. */
function YomiCard({ item, onSelect }: { item: YomiItem; onSelect: (item: YomiItem) => void }) {
  const isNovel = item.format === 'NOVEL';
  return (
    <button type="button" className="yomi-card" onClick={() => onSelect(item)}>
      <div className="yomi-poster">
        {item.imageUrl ? (
          <img src={item.imageUrl} alt={item.title} loading="lazy" decoding="async" />
        ) : (
          <div className="yomi-poster-fallback">
            <BookOpen size={28} strokeWidth={1.25} />
          </div>
        )}
        <div className="yomi-top-badges">
          <span className={'yomi-format ' + (isNovel ? 'novel' : 'manga')}>{item.formatLabel}</span>
          <span className="yomi-match">{item.matchScore}%</span>
        </div>
      </div>
      <div className="yomi-card-caption">
        <h4>{item.title}</h4>
        <span className="yomi-card-sub">
          {item.score !== null ? `★ ${item.score.toFixed(1)} · ` : ''}
          {item.year ?? '—'}
          {item.volumes ? ` · ${item.volumes} vol` : ''}
        </span>
        {item.cf.totalCommunityVotes > 0 ? (
          <span className="yomi-card-source">+{item.cf.totalCommunityVotes} độc giả đề xuất</span>
        ) : item.sourceAnimeTitle ? (
          <span className="yomi-card-source">Từ: {item.sourceAnimeTitle}</span>
        ) : null}
      </div>
    </button>
  );
}

function OfficialReadingChannels({ item }: { item: YomiItem }) {
  const links: ReadingLink[] = Array.isArray(item.readingLinks) ? item.readingLinks : [];
  const jpQuery = (item.titleNative || item.title).trim();
  const enQuery = (item.titleEnglish || item.title).trim();
  const isNovel = item.format === 'NOVEL';

  const quickOfficial = useMemo(() => {
    if (item.isAdult) {
      return [
        { label: 'DLsite (JP)', lang: 'ja', href: `https://www.dlsite.com/maniax/fsr/=/keyword/${encodeURIComponent(jpQuery)}` },
        { label: 'FANZA Books (JP)', lang: 'ja', href: `https://book.dmm.co.jp/search/?searchstr=${encodeURIComponent(jpQuery)}` },
        { label: 'FAKKU (EN)', lang: 'en', href: `https://www.fakku.net/search/${encodeURIComponent(enQuery)}` },
      ];
    }
    return isNovel
      ? [
          { label: 'BOOK☆WALKER JP', lang: 'ja', href: `https://bookwalker.jp/search/?word=${encodeURIComponent(jpQuery)}` },
          { label: 'Kindle JP', lang: 'ja', href: `https://www.amazon.co.jp/s?k=${encodeURIComponent(jpQuery)}&i=digital-text` },
          { label: 'J-Novel Club (EN)', lang: 'en', href: `https://j-novel.club/series?search=${encodeURIComponent(enQuery)}` },
          { label: 'BOOK☆WALKER Global (EN)', lang: 'en', href: `https://global.bookwalker.jp/search/?word=${encodeURIComponent(enQuery)}` },
          { label: 'Yen Press (EN)', lang: 'en', href: `https://yenpress.com/search?q=${encodeURIComponent(enQuery)}` },
        ]
      : [
          { label: 'BOOK☆WALKER JP', lang: 'ja', href: `https://bookwalker.jp/search/?word=${encodeURIComponent(jpQuery)}` },
          { label: 'Shonen Jump+ (JP)', lang: 'ja', href: `https://shonenjumpplus.com/search?q=${encodeURIComponent(jpQuery)}` },
          { label: 'MANGA Plus (EN)', lang: 'en', href: `https://mangaplus.shueisha.co.jp/search_result?keyword=${encodeURIComponent(enQuery)}` },
          { label: 'VIZ Media (EN)', lang: 'en', href: `https://www.viz.com/search?search=${encodeURIComponent(enQuery)}` },
          { label: 'BOOK☆WALKER Global (EN)', lang: 'en', href: `https://global.bookwalker.jp/search/?word=${encodeURIComponent(enQuery)}` },
        ];
  }, [item.isAdult, isNovel, jpQuery, enQuery]);

  return (
    <div className="streaming-section">
      {links.length > 0 ? (
        <>
          <p className="streaming-note">
            Ưu tiên <strong>Tiếng Nhật (Official JP)</strong> → <strong>English (Official EN)</strong> · Chỉ hiển thị kênh phát hành bản quyền chính thống.
          </p>
          <div className="streaming-grid">
            {links.map((link) => (
              <a
                key={`${link.url}-${link.language}`}
                className="streaming-card"
                href={link.url}
                target="_blank"
                rel="noopener noreferrer"
                title={`${link.name} · ${link.languageLabel} (Bản quyền chính thống)`}
              >
                <span className="streaming-dot" />
                <span className="streaming-main">
                  <strong>{link.name}</strong>
                  <small>{link.notes ? `${link.notes} · Official` : 'Official Licensed'}</small>
                </span>
                <span className={'stream-lang ' + link.language}>{link.languageLabel}</span>
                <ExternalLink size={13} strokeWidth={1.5} className="streaming-ext" />
              </a>
            ))}
          </div>
        </>
      ) : (
        <div className="streaming-empty">
          <BookOpen size={15} strokeWidth={1.5} />
          <span>AniList chưa gắn link đọc trực tiếp cho bộ này — tìm nhanh trên các nhà phát hành bản quyền JP/EN bên dưới.</span>
        </div>
      )}
      <div className="streaming-quick">
        <span>Tìm nhanh (JP → EN):</span>
        <div className="streaming-quick-links">
          {quickOfficial.map((q) => (
            <a key={q.label} href={q.href} target="_blank" rel="noopener noreferrer">
              {q.label} <ExternalLink size={11} strokeWidth={1.5} />
            </a>
          ))}
        </div>
      </div>
    </div>
  );
}

function YomiDetailModal({
  item,
  onClose,
  onSubmitReview,
}: {
  item: YomiItem;
  onClose: () => void;
  onSubmitReview: (yomiId: number, score: number, summary: string) => Promise<void>;
}) {
  const [revScore, setRevScore] = useState(88);
  const [revText, setRevText] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (revText.trim().length < 6 || submitting) return;
    setSubmitting(true);
    try {
      await onSubmitReview(item.id, revScore, revText.trim());
      setRevText('');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <motion.div
      className="yomi-modal-backdrop"
      role="presentation"
      onClick={onClose}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.16 }}
    >
      <motion.section
        className="yomi-modal"
        role="dialog"
        aria-modal="true"
        aria-label={`Chi tiết ${item.title}`}
        onClick={(e) => e.stopPropagation()}
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 12 }}
        transition={{ duration: 0.2, ease: EASE_OUT_EXPO }}
      >
        <header className="yomi-modal-head">
          <span>結び MUSUBI · YOMIMATCH · {item.formatLabel.toUpperCase()}</span>
          <button type="button" className="quiet" onClick={onClose} aria-label="Đóng chi tiết">
            <X size={14} strokeWidth={1.5} /> Đóng
          </button>
        </header>
        <div className="yomi-modal-hero">
          <div className="yomi-modal-cover">
            {item.imageUrl ? (
              <img src={item.imageUrl} alt={item.title} />
            ) : (
              <div className="yomi-poster-fallback">
                <BookOpen size={36} strokeWidth={1.25} />
              </div>
            )}
          </div>
          <div className="yomi-modal-copy">
            <h2>{item.title}</h2>
            {item.titleNative && <p className="yomi-native">{item.titleNative}</p>}
            <div className="yomi-facts">
              <span className="yomi-fact-match">{item.matchScore}% CF MATCH</span>
              {item.score !== null && <span className="yomi-fact-score">★ {item.score.toFixed(2)}</span>}
              <span>{item.formatLabel}</span>
              {item.year && <span>{item.year}</span>}
              {item.volumes && <span>{item.volumes} tập</span>}
              {item.chapters && <span>{item.chapters} chương</span>}
            </div>
            <blockquote className="editorial-quote">
              <p>“{item.hook}”</p>
            </blockquote>
            <a className="musubi-primary-btn" href={item.siteUrl} target="_blank" rel="noopener noreferrer">
              Mở trang chính thức trên AniList <ExternalLink size={14} strokeWidth={1.5} />
            </a>
          </div>
        </div>

        <div className="yomi-modal-body">
          <CfBreakdownPanel cf={item.cf} />

          <div className="yomi-modal-section">
            <h3>
              <BookOpen size={16} strokeWidth={1.5} /> Kênh đọc bản quyền chính thống (JP · EN)
            </h3>
            <OfficialReadingChannels item={item} />
          </div>

          <div className="yomi-modal-section">
            <h3>
              <MessageSquareQuote size={16} strokeWidth={1.5} /> Reader Reviews ({item.reviews.length})
            </h3>
            <ReviewList reviews={item.reviews} />
            <form className="review-composer" onSubmit={(e) => void handleSubmit(e)}>
              <div className="review-composer-top">
                <strong>Viết cảm nhận của bạn</strong>
                <label className="review-score-input">
                  Điểm: <b>{revScore}/100</b>
                  <input
                    type="range"
                    min={10}
                    max={100}
                    step={1}
                    value={revScore}
                    onChange={(e) => setRevScore(Number(e.target.value))}
                  />
                </label>
              </div>
              <textarea
                rows={3}
                placeholder="Chia sẻ ngắn cảm nhận của bạn (nhịp truyện, chiều sâu nhân vật, mỹ thuật, lý do nên đọc...)"
                value={revText}
                onChange={(e) => setRevText(e.target.value)}
                maxLength={1200}
              />
              <div>
                <button type="submit" className="musubi-primary-btn" style={{ marginTop: 0 }} disabled={submitting || revText.trim().length < 6}>
                  <Send size={13} strokeWidth={1.5} /> {submitting ? 'Đang gửi…' : 'Đăng review'}
                </button>
              </div>
            </form>
          </div>

          <div className="yomi-modal-section">
            <h3>Synopsis</h3>
            <p className="full-synopsis">{item.synopsis || 'Chưa có mô tả cho tác phẩm này.'}</p>
            <div className="yomi-modal-tags-wrap">
              {item.genres.map((g) => (
                <span key={g} className="tag">
                  {g}
                </span>
              ))}
              {item.themes.slice(0, 8).map((t) => (
                <span key={t} className="tag tag-theme">
                  {t}
                </span>
              ))}
            </div>
          </div>
        </div>
      </motion.section>
    </motion.div>
  );
}

function YomiVibeRadar({
  radar,
  feedbackStats,
}: {
  radar: YomiBridgeResponse['yomiRadar'];
  feedbackStats: YomiBridgeResponse['feedbackStats'];
}) {
  const [tab, setTab] = useState<'genres' | 'themes' | 'formats'>('genres');
  const axes = (tab === 'genres' ? radar.genres : tab === 'themes' ? radar.themes : radar.formats)
    .filter((a) => a.score > 0.05)
    .slice(0, 10);
  const n = axes.length;
  const cx = 180;
  const cy = 168;
  const r = 98;
  const max = Math.max(1, ...axes.map((a) => Math.abs(a.score)));
  const angle = (i: number) => -Math.PI / 2 + (2 * Math.PI * i) / Math.max(3, n);
  const xy = (i: number, rad: number) => {
    const a = angle(i);
    return [cx + Math.cos(a) * rad, cy + Math.sin(a) * rad];
  };
  const points = axes.map((a, i) => xy(i, (Math.max(0, a.score) / max) * r));
  const ring = (scale: number) =>
    Array.from({ length: Math.max(3, n) }, (_, i) => xy(i, r * scale).join(',')).join(' ');
  const tabs: Array<['genres' | 'themes' | 'formats', string]> = [
    ['genres', 'Genre Radar'],
    ['themes', 'Theme Radar'],
    ['formats', 'Format Radar'],
  ];

  return (
    <section className="vibe-card yomi-vibe-radar">
      <div className="vibe-header">
        <h3>Yomi Radar</h3>
        <span className="vibe-count">
          {n} {tab === 'genres' ? 'GENRES' : tab === 'themes' ? 'THEMES' : 'FORMATS'}
        </span>
      </div>
      <div className="radar-tabs" role="tablist" aria-label="Loại biểu đồ Yomi Radar">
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
                layoutId="yomi-radar-tab-pill"
                className="radar-tab-pill yomi-pill"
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
            key={`yempty-${tab}`}
            className="vibe-empty"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
          >
            <div className="vibe-ghost" style={{ fontFamily: 'var(--font-jp)' }}>
              結び
            </div>
            <p>Quẹt Muốn đọc, Đã đọc hoặc Skip vài bộ Manga / Light Novel để Yomi Radar phác họa gu đọc của bạn.</p>
          </motion.div>
        ) : (
          <motion.div key={`ychart-${tab}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}>
            <svg
              viewBox="0 0 360 336"
              className="vibe-svg"
              role="img"
              aria-label={`yomi ${tab} radar: ${axes.map((a) => `${a.name}: ${a.score.toFixed(1)}`).join(', ')}`}
            >
              {[0.25, 0.5, 0.75, 1].map((t) => (
                <polygon key={t} points={ring(t)} fill="none" stroke="rgba(244,242,236,0.12)" strokeWidth="0.75" />
              ))}
              {axes.map((a, i) => {
                const [x, y] = xy(i, r);
                return <line key={a.name} x1={cx} y1={cy} x2={x} y2={y} stroke="rgba(244,242,236,0.09)" strokeWidth="0.75" />;
              })}
              {n >= 3 ? (
                <motion.polygon
                  key={axes.map((a) => `${a.name}:${a.score}`).join('|')}
                  initial={{ opacity: 0.4, scale: 0.88 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ type: 'spring', stiffness: 280, damping: 26 }}
                  style={{ transformOrigin: `${cx}px ${cy}px` }}
                  points={points.map((x) => x.join(',')).join(' ')}
                  stroke="#c83e37"
                  strokeWidth="1.5"
                  fill="rgba(200,62,55,0.16)"
                />
              ) : n === 2 ? (
                <line stroke="#c83e37" strokeWidth="2" x1={points[0][0]} y1={points[0][1]} x2={points[1][0]} y2={points[1][1]} />
              ) : null}
              {axes.map((a, i) => {
                const [x, y] = points[i];
                const [lx, ly] = xy(i, r + 14);
                const cos = Math.cos(angle(i));
                const anchor = cos > 0.25 ? 'start' : cos < -0.25 ? 'end' : 'middle';
                return (
                  <g key={a.name}>
                    <rect x={x - 2.5} y={y - 2.5} width="5" height="5" fill="#f4f2ec" />
                    <text
                      x={lx}
                      y={ly}
                      fill="#9c9992"
                      textAnchor={anchor}
                      dominantBaseline="middle"
                      fontSize="9.5"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {a.name.slice(0, 18)}
                    </text>
                  </g>
                );
              })}
            </svg>
            <div className="radar-bars">
              {axes.slice(0, 5).map((a) => {
                const pct = Math.max(10, Math.min(100, Math.round((Math.max(0, a.score) / max) * 100)));
                return (
                  <div className="radar-bar-row" key={a.name}>
                    <span className="radar-bar-name">{a.name}</span>
                    <div className="radar-bar-track">
                      <div className="radar-bar-fill" style={{ width: `${pct}%` }} />
                    </div>
                    <span className="radar-bar-val">+{a.score.toFixed(1)}</span>
                  </div>
                );
              })}
            </div>
            <div className="vibe-foot">
              <span>
                {feedbackStats.wants} WANT · {feedbackStats.reads} READ · {feedbackStats.passes} SKIP
              </span>
              <span>LIVE RE-RANKING</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}

function YomiSwipeStage({
  deck,
  radar,
  feedbackStats,
  busy,
  modalOpen,
  onAction,
  onUndo,
  onOpenDetail,
}: {
  deck: YomiItem[];
  radar: YomiBridgeResponse['yomiRadar'];
  feedbackStats: YomiBridgeResponse['feedbackStats'];
  busy: boolean;
  modalOpen: boolean;
  onAction: (item: YomiItem, action: YomiAction) => Promise<void>;
  onUndo: () => Promise<void>;
  onOpenDetail: (item: YomiItem) => void;
}) {
  const card = deck[0];
  const nextCard = deck[1];
  const [blindHook, setBlindHook] = useState(false);
  const [peekRevealed, setPeekRevealed] = useState(false);

  // Preload & decode next 3 Yomi cover images so swipes transition at 0ms.
  const preloadKey = deck
    .slice(1, 4)
    .map((x) => x.id)
    .join(',');
  useEffect(() => {
    for (const next of deck.slice(1, 4)) {
      if (!next.imageUrl) continue;
      const img = new Image();
      img.decoding = 'async';
      img.src = next.imageUrl;
      if (typeof img.decode === 'function') img.decode().catch(() => {});
    }
  }, [preloadKey]);

  useEffect(() => {
    setPeekRevealed(false);
  }, [card?.id]);

  const handleSwipe = useCallback(
    (committed: YomiItem, dir: SwipeDirection) => {
      const action: YomiAction = dir === 'right' ? 'want' : dir === 'left' ? 'pass' : 'read';
      void onAction(committed, action);
    },
    [onAction]
  );

  const swipe = useMusubiSwipe({
    item: card,
    itemKey: card?.id,
    disabled: modalOpen,
    onSwipe: handleSwipe,
    onSwipeDown: onOpenDetail,
  });

  const hideTitle = blindHook && !peekRevealed;
  const topReview = card?.reviews?.[0];

  if (!card) {
    return (
      <div className="yomi-empty-note" style={{ textAlign: 'center', padding: 36 }}>
        <strong>Bạn đã duyệt hết deck YomiMatch hiện tại.</strong>
        <p style={{ margin: '8px 0 16px' }}>Chuyển sang tab Catalog &amp; Knowledge Graph hoặc bấm Undo để xem lại.</p>
        {feedbackStats.total > 0 && (
          <button type="button" className="quiet" onClick={() => void onUndo()} disabled={busy}>
            <RotateCcw size={13} strokeWidth={1.5} /> Hoàn tác lượt vừa rồi
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="yomi-swipe-layout">
      <div className="yomi-swipe-left">
        <div className="yomi-stage-bar">
          <button
            type="button"
            className={'chip mini ' + (blindHook ? 'picked' : '')}
            onClick={() => setBlindHook((v) => !v)}
            title="Ẩn tên truyện để chọn thuần túy bằng Câu Hook & Review"
          >
            {blindHook ? <EyeOff size={12} strokeWidth={1.5} /> : <Eye size={12} strokeWidth={1.5} />} Blind Hook {blindHook ? 'ON' : 'OFF'}
          </button>
          <span className="mono muted" style={{ fontSize: 10.5 }}>
            {deck.length} THẺ · {feedbackStats.wants} WANT · {feedbackStats.reads} READ
          </span>
          <button
            type="button"
            className="quiet"
            style={{ padding: '6px 11px' }}
            disabled={busy || feedbackStats.total === 0}
            onClick={() => void onUndo()}
          >
            <RotateCcw size={13} strokeWidth={1.5} /> Undo
          </button>
        </div>

        <MusubiSwipeCardStack
          cardKey={card.id}
          className="yomi-swipe-card"
          ariaLabel={`YomiMatch ${card.title}, kéo phải để Muốn đọc, trái để Skip, lên để Đã đọc, xuống để xem chi tiết`}
          disabled={modalOpen}
          swipe={swipe}
          stamps={{ right: 'WANT', left: 'SKIP', up: 'READ', down: 'INFO' }}
          backCard={
            nextCard ? (
              <div className="yomi-swipe-card musubi-back-preview">
                <div className="yomi-swipe-cover-band">
                  {nextCard.imageUrl ? (
                    <img src={nextCard.imageUrl} alt="" draggable={false} />
                  ) : (
                    <div className="yomi-poster-fallback">
                      <BookOpen size={36} strokeWidth={1.25} />
                    </div>
                  )}
                  <div className="yomi-swipe-cover-scrim" />
                </div>
                <div className="yomi-swipe-body">
                  <h3>{nextCard.title}</h3>
                  <span className="yomi-meta">{nextCard.formatLabel} · {nextCard.matchScore}% CF</span>
                </div>
              </div>
            ) : undefined
          }
        >
          <div className="yomi-swipe-cover-band">
            {card.imageUrl ? (
              <img
                src={card.imageUrl}
                alt={hideTitle ? 'Bìa truyện ẩn tên' : card.title}
                draggable={false}
                className={hideTitle ? 'blind-blur' : ''}
              />
            ) : (
              <div className="yomi-poster-fallback">
                <BookOpen size={38} strokeWidth={1.25} />
              </div>
            )}
            <div className="yomi-swipe-cover-scrim" />
            <div className="yomi-top-badges">
              <span className={'yomi-format ' + (card.format === 'NOVEL' ? 'novel' : 'manga')}>{card.formatLabel}</span>
              <span className="yomi-match">
                {card.matchScore}% CF{card.score !== null ? ` · ★ ${card.score.toFixed(1)}` : ''}
              </span>
            </div>
          </div>

          <div className="yomi-swipe-body">
            <div>
              {hideTitle ? (
                <button type="button" className="blind-reveal-btn" onClick={() => setPeekRevealed(true)} {...stopSwipeDrag}>
                  Tên đang ẩn (Blind Hook) — bấm để hiển thị
                </button>
              ) : (
                <h3>{card.title}</h3>
              )}
              <span className="yomi-meta">
                {card.year ?? '—'}
                {card.volumes ? ` · ${card.volumes} tập` : ''}
                {card.chapters ? ` · ${card.chapters} chương` : ''}
                {card.status ? ` · ${card.status}` : ''}
              </span>
            </div>

            <blockquote className="editorial-quote">
              <span className="editorial-quote-label">3-Second Hook</span>
              <p>“{card.hook}”</p>
            </blockquote>

            {topReview && (
              <div className="editorial-note">
                <span className="editorial-quote-label">
                  Top Reader Review · {topReview.score}/100 · {topReview.author}
                </span>
                <p>
                  “{topReview.summary.slice(0, 175)}
                  {topReview.summary.length > 175 ? '…' : ''}”
                </p>
              </div>
            )}

            <div className="yomi-tags">
              {card.genres.slice(0, 3).map((g) => (
                <span key={g} className="tag">
                  {g}
                </span>
              ))}
              {card.themes.slice(0, 2).map((t) => (
                <span key={t} className="tag tag-theme">
                  {t}
                </span>
              ))}
            </div>
          </div>
        </MusubiSwipeCardStack>

        <div className="swipe-dock yomi-dock" role="group" aria-label="Thao tác nhanh YomiMatch">
          <button type="button" className="dock-btn pass" onClick={() => void swipe.commit('left')}>
            <X size={17} strokeWidth={1.5} />
            <span>Skip</span>
            <kbd>←</kbd>
          </button>
          <button type="button" className="dock-btn watched" onClick={() => void swipe.commit('up')}>
            <Check size={17} strokeWidth={1.5} />
            <span>Đã đọc</span>
            <kbd>↑</kbd>
          </button>
          <button type="button" className="dock-btn details" onClick={() => onOpenDetail(card)}>
            <MessageSquareQuote size={16} strokeWidth={1.5} />
            <span>Reviews ({card.reviews.length})</span>
            <kbd>↓</kbd>
          </button>
          <button type="button" className="dock-btn like" onClick={() => void swipe.commit('right')}>
            <Heart size={16} strokeWidth={1.5} />
            <span>Muốn đọc</span>
            <kbd>→</kbd>
          </button>
        </div>
      </div>

      {/* Preserved vertical order: 1) Yomi Radar -> 2) CF Explanation -> 3) Community Consensus */}
      <div className="yomi-swipe-right">
        <YomiVibeRadar radar={radar} feedbackStats={feedbackStats} />
        <CfBreakdownPanel cf={card.cf} />
        <section className="yomi-reviews-box">
          <div className="yomi-reviews-head">
            <h4>Reader Reviews ({card.reviews.length})</h4>
            <button type="button" className="quiet" style={{ padding: '6px 12px' }} onClick={() => onOpenDetail(card)}>
              Xem tất cả &amp; Viết review
            </button>
          </div>
          <ReviewList reviews={card.reviews} limit={2} />
        </section>
      </div>
    </div>
  );
}

/** Secret Musubi (結び) Cross-Domain Ecosystem Portal unlocked via 5 clicks on the A logo. */
export function MusubiPortal({ apiFetch, displayName, onExit }: MusubiPortalProps) {
  const [revealDone, setRevealDone] = useState(false);
  const [activeDomain, setActiveDomain] = useState<'yomi' | 'oto' | 'play' | 'tabi'>('yomi');
  const [data, setData] = useState<YomiBridgeResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [viewMode, setViewMode] = useState<'swipe' | 'catalog' | 'saved'>('swipe');
  const [formatFilter, setFormatFilter] = useState<'all' | 'MANGA' | 'NOVEL'>('all');
  const [selectedItemId, setSelectedItemId] = useState<number | null>(null);

  const swipedYomiIdsRef = useRef<Set<number>>(new Set());
  const yomiSyncChainRef = useRef<Promise<void>>(Promise.resolve());
  const yomiEpochRef = useRef(0);
  const yomiPendingRef = useRef(0);

  const loadYomi = useCallback(
    async (silent = false, forceRefresh = false) => {
      if (!silent) {
        yomiEpochRef.current += 1;
        swipedYomiIdsRef.current.clear();
        setLoading(true);
      }
      setError('');
      try {
        const res = await apiFetch<YomiBridgeResponse>(forceRefresh ? '/api/musubi/yomi?refresh=1' : '/api/musubi/yomi');
        if (silent) {
          setData((prev) => {
            if (!prev) return res;
            const currentTop = prev.deck[0] && !swipedYomiIdsRef.current.has(prev.deck[0].id) ? prev.deck[0] : null;
            const freshDeck = res.deck.filter(
              (item) => !swipedYomiIdsRef.current.has(item.id) && item.id !== currentTop?.id
            );
            return { ...res, deck: currentTop ? [currentTop, ...freshDeck] : freshDeck };
          });
        } else {
          setData(res);
        }
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [apiFetch]
  );

  useEffect(() => {
    void loadYomi();
  }, [loadYomi]);

  useEffect(() => {
    const timer = window.setTimeout(() => setRevealDone(true), 1600);
    return () => clearTimeout(timer);
  }, []);

  const selectedItem = useMemo(() => {
    if (selectedItemId === null || !data) return null;
    return [...data.deck, ...data.adaptations, ...data.coldStart].find((x) => x.id === selectedItemId) ?? null;
  }, [data, selectedItemId]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented && !selectedItem && !document.querySelector('[role="dialog"]')) {
        onExit();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onExit, selectedItem]);

  /** 0ms Optimistic Yomi Swipe: pop card immediately, persist & soft-rerank in background. */
  const handleYomiAction = useCallback(
    async (item: YomiItem, action: YomiAction) => {
      const epoch = yomiEpochRef.current;
      swipedYomiIdsRef.current.add(item.id);
      if (action === 'want') toast.success(`Đã lưu "${item.title}" vào Reading List`);
      else if (action === 'read') toast.info(`Đã đánh dấu đã đọc "${item.title}"`);

      setData((prev) => {
        if (!prev) return prev;
        const nextSaved =
          action === 'want' || action === 'read'
            ? [
                {
                  yomiId: item.id,
                  action,
                  format: item.format,
                  title: item.title,
                  genres: item.genres,
                  themes: item.themes,
                  imageUrl: item.imageUrl,
                },
                ...prev.saved.filter((s) => s.yomiId !== item.id),
              ]
            : prev.saved;
        const delta = action === 'want' ? 1.25 : action === 'read' ? 0.65 : -0.85;
        return {
          ...prev,
          deck: prev.deck.filter((d) => d.id !== item.id),
          saved: nextSaved,
          yomiRadar: {
            genres: applyOptimisticRadarAxes(prev.yomiRadar.genres, item.genres, delta, 8),
            themes: applyOptimisticRadarAxes(prev.yomiRadar.themes, item.themes, delta * 0.85, 8),
            formats: applyOptimisticRadarAxes(prev.yomiRadar.formats, [item.formatLabel], delta * 0.8, 5),
          },
          feedbackStats: {
            wants: prev.feedbackStats.wants + (action === 'want' ? 1 : 0),
            reads: prev.feedbackStats.reads + (action === 'read' ? 1 : 0),
            passes: prev.feedbackStats.passes + (action === 'pass' ? 1 : 0),
            total: prev.feedbackStats.total + 1,
          },
        };
      });

      yomiPendingRef.current += 1;
      yomiSyncChainRef.current = yomiSyncChainRef.current
        .catch(() => {})
        .then(async () => {
          try {
            await apiFetch('/api/musubi/yomi/feedback', {
              method: 'POST',
              body: JSON.stringify({
                yomiId: item.id,
                action,
                format: item.format,
                title: item.title,
                genres: item.genres,
                themes: item.themes,
                imageUrl: item.imageUrl,
              }),
            });
          } catch (e) {
            swipedYomiIdsRef.current.delete(item.id);
            toast.error(String(e));
            void loadYomi(false);
            return;
          } finally {
            yomiPendingRef.current = Math.max(0, yomiPendingRef.current - 1);
          }
          if (epoch !== yomiEpochRef.current || yomiPendingRef.current > 0) return;
          await loadYomi(true);
        });
    },
    [apiFetch, loadYomi]
  );

  const handleYomiUndo = useCallback(async () => {
    yomiEpochRef.current += 1;
    setBusy(true);
    try {
      await yomiSyncChainRef.current.catch(() => {});
      swipedYomiIdsRef.current.clear();
      await apiFetch('/api/musubi/yomi/undo', { method: 'POST', body: '{}' });
      const res = await apiFetch<YomiBridgeResponse>('/api/musubi/yomi');
      setData(res);
      toast.info('Đã hoàn tác lượt YomiMatch gần nhất');
    } catch (e) {
      toast.error(String(e));
    } finally {
      setBusy(false);
    }
  }, [apiFetch]);

  const handleSubmitReview = useCallback(
    async (yomiId: number, score: number, summary: string) => {
      try {
        await apiFetch('/api/musubi/yomi/reviews', {
          method: 'POST',
          body: JSON.stringify({ yomiId, score, summary }),
        });
        await loadYomi(true);
        toast.success('Đã đăng bài review của bạn lên YomiMatch.');
      } catch (e) {
        toast.error(String(e));
        throw e;
      }
    },
    [apiFetch, loadYomi]
  );

  const filterList = useCallback(
    (items: YomiItem[]) => {
      if (formatFilter === 'all') return items;
      return items.filter((x) => x.format === formatFilter);
    },
    [formatFilter]
  );

  const deck = useMemo(() => filterList(data?.deck ?? []), [data?.deck, filterList]);
  const adaptations = useMemo(() => filterList(data?.adaptations ?? []), [data?.adaptations, filterList]);
  const coldStart = useMemo(() => filterList(data?.coldStart ?? []), [data?.coldStart, filterList]);

  const domainCards = [
    { id: 'oto' as const, name: 'OtoMatch', sub: 'Japanese Music', icon: <Music size={15} strokeWidth={1.5} /> },
    { id: 'play' as const, name: 'PlayMatch', sub: 'Visual Novels', icon: <Gamepad2 size={15} strokeWidth={1.5} /> },
    { id: 'tabi' as const, name: 'TabiMatch', sub: 'Seichi Junrei', icon: <MapPin size={15} strokeWidth={1.5} /> },
  ];

  const dnaSummary = useMemo(() => {
    const parts = [
      ...(data?.dna.topGenres ?? []).slice(0, 3),
      ...(data?.dna.topThemes ?? []).slice(0, 2),
      ...(data?.dna.topVisual ?? []).slice(0, 2).map((v) => formatVisualStyleTag(v)),
    ];
    return parts.join(' · ');
  }, [data?.dna]);

  return (
    <motion.div
      className="musubi-shell"
      role="region"
      aria-label="Hệ sinh thái Musubi"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
    >
      <AnimatePresence mode="wait">
        {!revealDone ? (
          <motion.div
            key="reveal"
            className="musubi-reveal"
            onClick={() => setRevealDone(true)}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.28, ease: EASE_OUT_EXPO }}
          >
            <motion.div
              className="musubi-kanji"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, ease: EASE_OUT_EXPO }}
            >
              結び
            </motion.div>
            <motion.div
              className="musubi-thread"
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ delay: 0.16, duration: 0.5, ease: EASE_OUT_EXPO }}
            />
            <motion.h1
              className="musubi-reveal-title"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.26, duration: 0.36, ease: EASE_OUT_EXPO }}
            >
              Project Musubi
            </motion.h1>
            <motion.p
              className="musubi-reveal-quote"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.38, duration: 0.36 }}
            >
              “One taste. Every medium. Connected by culture.”
            </motion.p>
            <motion.div
              className="musubi-reveal-nodes"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.48, duration: 0.36 }}
            >
              <span>AniMatch</span>
              <span className="musubi-reveal-sep" />
              <span className="current">YomiMatch</span>
              <span className="musubi-reveal-sep" />
              <span className="current">OtoMatch</span>
              <span className="musubi-reveal-sep" />
              <span className="current">PlayMatch</span>
              <span className="musubi-reveal-sep" />
              <span className="current">TabiMatch</span>
            </motion.div>
          </motion.div>
        ) : (
          <motion.div
            key="hub"
            className="musubi-hub"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.24, ease: EASE_OUT_EXPO }}
          >
            <header className="musubi-topbar">
              <div className="musubi-brand">
                <div className="musubi-mark">結び</div>
                <strong>
                  MUSU<span>BI</span>
                </strong>
              </div>
              <div className="musubi-topbar-actions">
                <span className="musubi-user-tag">{displayName}</span>
                <button type="button" className="quiet" onClick={() => void loadYomi(false, true)} disabled={loading}>
                  <RefreshCw size={13} strokeWidth={1.5} /> Làm mới CF
                </button>
                <button type="button" className="musubi-exit-btn" onClick={onExit}>
                  <ArrowLeft size={14} strokeWidth={1.5} /> Quay lại AniMatch
                </button>
              </div>
            </header>

            <nav className="musubi-domain-bar" aria-label="Hệ sinh thái 5 miền Musubi">
              <div className="musubi-domains">
                <button type="button" className="domain-tile" onClick={onExit} title="Quay lại AniMatch (Anime)">
                  <span className="domain-icon">
                    <Tv size={15} strokeWidth={1.5} />
                  </span>
                  <span className="domain-copy">
                    <strong>AniMatch</strong>
                    <small>Source DNA</small>
                  </span>
                </button>

                <button
                  type="button"
                  className={'domain-tile ' + (activeDomain === 'yomi' ? 'active' : '')}
                  aria-current={activeDomain === 'yomi' ? 'page' : undefined}
                  onClick={() => setActiveDomain('yomi')}
                >
                  <span className="domain-icon">
                    <BookOpen size={15} strokeWidth={1.5} />
                  </span>
                  <span className="domain-copy">
                    <strong>YomiMatch</strong>
                    <small>Manga &amp; Light Novel</small>
                  </span>
                </button>

                {domainCards.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    className={'domain-tile ' + (activeDomain === d.id ? 'active' : '')}
                    aria-current={activeDomain === d.id ? 'page' : undefined}
                    onClick={() => setActiveDomain(d.id)}
                  >
                    <span className="domain-icon">{d.icon}</span>
                    <span className="domain-copy">
                      <strong>{d.name}</strong>
                      <small>{d.sub}</small>
                    </span>
                  </button>
                ))}
              </div>
            </nav>

            <div className="musubi-content">
              {/* Single-Line Context Bar: Keeps primary media above the fold */}
              <div className="musubi-context-bar">
                <div className="musubi-context-left">
                  <span className="musubi-context-label">Anime DNA →</span>
                  <span className="musubi-context-tags">{dnaSummary || 'Đang đồng bộ hồ sơ gu…'}</span>
                </div>
                <div className="musubi-context-right">
                  <span>
                    <strong>{data?.adaptations.length ?? 0}</strong> bản gốc
                  </span>
                  <span>
                    <strong>{data?.coldStart.length ?? 0}</strong> CF
                  </span>
                  <span>
                    {data?.source === 'anilist'
                      ? 'AniList Live'
                      : data?.source === 'cache'
                      ? 'Cached'
                      : data?.source === 'offline-fallback'
                      ? 'Offline'
                      : 'Weaving'}
                  </span>
                </div>
              </div>

              {data?.warning && <div className="musubi-warning">{data.warning}</div>}
              {error && <div className="musubi-warning">{error}</div>}

              {activeDomain === 'oto' ? (
                <OtoMatchView apiFetch={apiFetch} />
              ) : activeDomain === 'play' ? (
                <PlayMatchView apiFetch={apiFetch} />
              ) : activeDomain === 'tabi' ? (
                <TabiMatchView apiFetch={apiFetch} />
              ) : (
                <>
                  <div className="yomi-controls">
                    <div className="yomi-view-tabs" role="tablist" aria-label="Chế độ YomiMatch">
                      <button
                        type="button"
                        role="tab"
                        aria-selected={viewMode === 'swipe'}
                        className={'yomi-vtab ' + (viewMode === 'swipe' ? 'active' : '')}
                        onClick={() => setViewMode('swipe')}
                      >
                        <Flame size={14} strokeWidth={1.5} /> Swipe &amp; CF Stage ({deck.length})
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={viewMode === 'catalog'}
                        className={'yomi-vtab ' + (viewMode === 'catalog' ? 'active' : '')}
                        onClick={() => setViewMode('catalog')}
                      >
                        <LayoutGrid size={14} strokeWidth={1.5} /> Catalog &amp; Knowledge Graph
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={viewMode === 'saved'}
                        className={'yomi-vtab ' + (viewMode === 'saved' ? 'active' : '')}
                        onClick={() => setViewMode('saved')}
                      >
                        <BookmarkCheck size={14} strokeWidth={1.5} /> Reading List ({data?.saved.length ?? 0})
                      </button>
                    </div>
                    <div className="yomi-filter-pills" role="group" aria-label="Lọc định dạng YomiMatch">
                      {(['all', 'MANGA', 'NOVEL'] as const).map((f) => (
                        <button
                          key={f}
                          type="button"
                          className={'chip mini ' + (formatFilter === f ? 'picked' : '')}
                          onClick={() => setFormatFilter(f)}
                        >
                          {f === 'all' ? 'Tất cả' : f === 'MANGA' ? 'Manga' : 'Light Novel'}
                        </button>
                      ))}
                    </div>
                  </div>

                  {loading ? (
                    <div className="musubi-loading">
                      <Compass size={22} strokeWidth={1.5} className="spin-slow" />
                      <InlineConceptProgress
                        gerund="Weaving"
                        caption="Đang chạy Cross-Domain Collaborative Filtering & tải Reader Reviews từ AniList…"
                      />
                    </div>
                  ) : viewMode === 'swipe' ? (
                    <YomiSwipeStage
                      deck={deck}
                      radar={data?.yomiRadar ?? { genres: [], themes: [], formats: [] }}
                      feedbackStats={data?.feedbackStats ?? { wants: 0, passes: 0, reads: 0, total: 0 }}
                      busy={busy}
                      modalOpen={selectedItem !== null}
                      onAction={handleYomiAction}
                      onUndo={handleYomiUndo}
                      onOpenDetail={(item) => setSelectedItemId(item.id)}
                    />
                  ) : viewMode === 'saved' ? (
                    <section className="yomi-section">
                      <div className="yomi-section-head">
                        <div>
                          <h3>Danh sách đọc ({data?.saved.length ?? 0})</h3>
                          <p>Các bộ Manga &amp; Light Novel bạn đã chọn Muốn đọc hoặc Đã đọc (làm tín hiệu User-KNN).</p>
                        </div>
                      </div>
                      {(data?.saved ?? []).length > 0 ? (
                        <div className="saved-yomi-list">
                          {(data?.saved ?? []).map((s) => (
                            <div key={`${s.action}-${s.yomiId}`} className="saved-yomi-row">
                              <span className={'yomi-format ' + (s.format === 'NOVEL' ? 'novel' : 'manga')}>
                                {s.format === 'NOVEL' ? 'Light Novel' : 'Manga'}
                              </span>
                              <strong>{s.title}</strong>
                              <span className="muted">{s.genres.slice(0, 3).join(' · ')}</span>
                              <span className={'saved-status ' + s.action}>{s.action === 'want' ? 'Muốn đọc' : 'Đã đọc'}</span>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="yomi-empty-note">Chưa có bộ nào trong Reading List. Hãy quẹt phải ở mục Swipe để lưu.</div>
                      )}
                    </section>
                  ) : (
                    <>
                      <section className="yomi-section">
                        <div className="yomi-section-head">
                          <div>
                            <h3>Đọc tiếp từ Anime đã thích (Knowledge Graph)</h3>
                            <p>
                              Truy vết trực tiếp cạnh <code>SOURCE / ADAPTATION</code> kèm Reader Reviews từ AniList.
                            </p>
                          </div>
                          <span className="mono muted" style={{ fontSize: 11 }}>
                            {adaptations.length} TÁC PHẨM
                          </span>
                        </div>
                        {adaptations.length > 0 ? (
                          <div className="yomi-grid">
                            {adaptations.map((item) => (
                              <YomiCard key={`src-${item.id}`} item={item} onSelect={(x) => setSelectedItemId(x.id)} />
                            ))}
                          </div>
                        ) : (
                          <div className="yomi-empty-note">Không có bản Manga/Light Novel khớp bộ lọc hiện tại.</div>
                        )}
                      </section>

                      <section className="yomi-section">
                        <div className="yomi-section-head">
                          <div>
                            <h3>Collaborative Filtering &amp; Đề xuất cộng đồng</h3>
                            <p>
                              Kết hợp bình chọn <code>recommendations</code> của cộng đồng AniList, Local User-KNN và Anime Taste DNA.
                            </p>
                          </div>
                          <span className="mono muted" style={{ fontSize: 11 }}>
                            {coldStart.length} GỢI Ý
                          </span>
                        </div>
                        {coldStart.length > 0 ? (
                          <div className="yomi-grid">
                            {coldStart.map((item) => (
                              <YomiCard key={`cold-${item.id}`} item={item} onSelect={(x) => setSelectedItemId(x.id)} />
                            ))}
                          </div>
                        ) : (
                          <div className="yomi-empty-note">Không có gợi ý khớp bộ lọc hiện tại.</div>
                        )}
                      </section>
                    </>
                  )}
                </>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {selectedItem && (
          <YomiDetailModal item={selectedItem} onClose={() => setSelectedItemId(null)} onSubmitReview={handleSubmitReview} />
        )}
      </AnimatePresence>
    </motion.div>
  );
}
