import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, animate, motion, useMotionValue, useTransform, type PanInfo } from 'motion/react';
import { toast } from 'sonner';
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
  Lock,
  MapPin,
  MessageSquareQuote,
  Music,
  RefreshCw,
  RotateCcw,
  Send,
  Sparkles,
  Star,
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
import { OtoMatchView, PlayMatchView, TabiMatchView } from './MusubiDomains';

const EASE_OUT_EXPO: [number, number, number, number] = [0.22, 1, 0.36, 1];

interface MusubiPortalProps {
  apiFetch: <T>(path: string, opt?: RequestInit) => Promise<T>;
  displayName: string;
  onExit: () => void;
}

function CfBreakdownPanel({ cf, compact = false }: { cf: YomiCfBreakdown; compact?: boolean }) {
  return (
    <div className={'cf-panel ' + (compact ? 'compact' : '')}>
      <div className="cf-panel-head">
        <span className="musubi-eyebrow" style={{ margin: 0 }}>
          COLLABORATIVE FILTERING · EXPLANATION
        </span>
        <span className="cf-method-pill">{cf.methodLabel}</span>
      </div>
      <p className="cf-detailed-text">{cf.detailedReason}</p>
      <div className="cf-meters">
        <div className="cf-meter-row">
          <span>
            <Users size={12} /> Community CF
          </span>
          <div className="cf-meter-track">
            <div className="cf-meter-fill community" style={{ width: `${Math.max(4, cf.communityCfScore)}%` }} />
          </div>
          <b>{cf.totalCommunityVotes > 0 ? `+${cf.totalCommunityVotes} votes (${cf.communityCfScore}%)` : `${cf.communityCfScore}%`}</b>
        </div>
        <div className="cf-meter-row">
          <span>
            <GitBranch size={12} /> Local User-KNN
          </span>
          <div className="cf-meter-track">
            <div className="cf-meter-fill knn" style={{ width: `${Math.max(4, cf.localKnnScore)}%` }} />
          </div>
          <b>
            {cf.localNeighborCount > 0
              ? `${cf.localNeighborCount} user (${Math.round(cf.localAvgSimilarity * 100)}%)`
              : 'Chưa đủ user local'}
          </b>
        </div>
        <div className="cf-meter-row">
          <span>
            <Sparkles size={12} /> Anime DNA Bridge
          </span>
          <div className="cf-meter-track">
            <div className="cf-meter-fill dna" style={{ width: `${Math.max(4, cf.dnaAlignmentScore)}%` }} />
          </div>
          <b>{cf.dnaAlignmentScore}%</b>
        </div>
      </div>
      {cf.evidence.length > 0 && (
        <ul className="cf-evidence-list">
          {cf.evidence.map((ev, idx) => (
            <li key={`${ev.kind}-${idx}`} className={`cf-ev kind-${ev.kind}`}>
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
  emptyText = 'Chưa có bài review nào được ghi nhận cho tác phẩm này. Hãy là người đầu tiên viết cảm nhận!',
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
        <article key={`${rev.source}-${rev.id}`} className={'review-card ' + (rev.source === 'Local' ? 'local' : '')}>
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
                  {rev.source === 'Local' ? 'AniMatch / Musubi Reader' : 'AniList Community'}
                  {rev.createdAt ? ` · ${rev.createdAt}` : ''}
                </small>
              </div>
            </div>
            <div className="review-badges">
              <span className="review-score-pill">{rev.score}/100</span>
              {rev.rating > 0 && (
                <span className="review-helpful">
                  <ThumbsUp size={10} /> {rev.rating}
                </span>
              )}
            </div>
          </header>
          <p className="review-summary">“{rev.summary}”</p>
          {rev.siteUrl && (
            <a className="review-link" href={rev.siteUrl} target="_blank" rel="noopener noreferrer">
              Đọc toàn bộ review trên AniList <ExternalLink size={11} />
            </a>
          )}
        </article>
      ))}
    </div>
  );
}

function YomiCard({ item, onSelect }: { item: YomiItem; onSelect: (item: YomiItem) => void }) {
  const isNovel = item.format === 'NOVEL';
  return (
    <motion.button
      type="button"
      className="yomi-card"
      whileHover={{ y: -4 }}
      whileTap={{ scale: 0.985 }}
      onClick={() => onSelect(item)}
    >
      <div className="yomi-poster">
        {item.imageUrl ? (
          <img src={item.imageUrl} alt={item.title} loading="lazy" decoding="async" />
        ) : (
          <div className="yomi-poster-fallback">
            <BookOpen size={34} />
          </div>
        )}
        <div className="yomi-scrim" />
        <div className="yomi-top-badges">
          <span className={'yomi-format ' + (isNovel ? 'novel' : 'manga')}>{item.formatLabel}</span>
          <span className="yomi-match">{item.matchScore}% CF</span>
        </div>
        {item.score !== null && (
          <span className="yomi-score">
            <Star size={10} fill="currentColor" /> {item.score.toFixed(1)}
          </span>
        )}
        <div className="yomi-overlay">
          {item.cf.totalCommunityVotes > 0 ? (
            <span className="yomi-source-chip">
              <Users size={11} /> +{item.cf.totalCommunityVotes} độc giả đề xuất
            </span>
          ) : item.sourceAnimeTitle ? (
            <span className="yomi-source-chip">
              <GitBranch size={11} /> Từ: {item.sourceAnimeTitle}
            </span>
          ) : null}
          <h4>{item.title}</h4>
          <span className="yomi-meta">
            {item.year ?? '—'}
            {item.volumes ? ` · ${item.volumes} vol` : ''}
            {item.chapters ? ` · ${item.chapters} ch` : ''}
            {item.reviews.length ? ` · 💬 ${item.reviews.length}` : ''}
          </span>
          <div className="yomi-tags">
            {(item.matchedTags.length ? item.matchedTags : item.genres).slice(0, 3).map((tag) => (
              <span key={tag} className="yomi-tag">
                {tag}
              </span>
            ))}
          </div>
        </div>
      </div>
    </motion.button>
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
                className={'streaming-card lang-' + link.language}
                href={link.url}
                target="_blank"
                rel="noopener noreferrer"
                title={`${link.name} · ${link.languageLabel} (Bản quyền chính thống)`}
              >
                <span className="streaming-dot" style={link.color ? { background: link.color } : undefined} />
                <span className="streaming-main">
                  <strong>{link.name}</strong>
                  <small>{link.notes ? `${link.notes} · Official` : 'Official Licensed'}</small>
                </span>
                <span className={'stream-lang ' + link.language}>{link.languageLabel}</span>
                <ExternalLink size={14} className="streaming-ext" />
              </a>
            ))}
          </div>
        </>
      ) : (
        <div className="streaming-empty">
          <BookOpen size={16} />
          <span>AniList chưa gắn link đọc trực tiếp cho bộ này — bạn có thể tìm nhanh trên các nhà phát hành bản quyền JP/EN bên dưới.</span>
        </div>
      )}
      <div className="streaming-quick">
        <span>Tìm nhanh trên trang bản quyền (JP → EN):</span>
        <div className="streaming-quick-links">
          {quickOfficial.map((q) => (
            <a key={q.label} href={q.href} target="_blank" rel="noopener noreferrer">
              {q.label} <ExternalLink size={12} />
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
      transition={{ duration: 0.18 }}
    >
      <motion.section
        className="yomi-modal"
        role="dialog"
        aria-modal="true"
        aria-label={`Chi tiết ${item.title}`}
        onClick={(e) => e.stopPropagation()}
        initial={{ opacity: 0, y: 24, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 16, scale: 0.98 }}
        transition={{ duration: 0.22, ease: EASE_OUT_EXPO }}
      >
        <header className="yomi-modal-head">
          <span>結び MUSUBI · YOMIMATCH ({item.formatLabel.toUpperCase()})</span>
          <button type="button" onClick={onClose} aria-label="Đóng chi tiết">
            <X size={16} /> Đóng
          </button>
        </header>
        <div className="yomi-modal-hero">
          <div className="yomi-modal-cover">
            {item.imageUrl ? (
              <img src={item.imageUrl} alt={item.title} />
            ) : (
              <div className="yomi-poster-fallback">
                <BookOpen size={42} />
              </div>
            )}
          </div>
          <div className="yomi-modal-copy">
            <span className="musubi-eyebrow">{item.cf.methodLabel.toUpperCase()}</span>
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
            <blockquote className="yomi-hook-quote">“{item.hook}”</blockquote>
            <a className="musubi-primary-btn" href={item.siteUrl} target="_blank" rel="noopener noreferrer">
              Mở trang chính thức trên AniList <ExternalLink size={15} />
            </a>
          </div>
        </div>

        <div className="yomi-modal-body">
          <CfBreakdownPanel cf={item.cf} />

          <div className="yomi-modal-section">
            <h3>
              <BookOpen size={16} /> Kênh đọc bản quyền chính thống (JP · EN)
            </h3>
            <OfficialReadingChannels item={item} />
          </div>

          <div className="yomi-modal-section">
            <h3>
              <MessageSquareQuote size={16} /> Reader Reviews ({item.reviews.length})
            </h3>
            <ReviewList reviews={item.reviews} />
            <form className="review-composer" onSubmit={(e) => void handleSubmit(e)}>
              <div className="review-composer-top">
                <strong>Viết review của bạn cho cộng đồng YomiMatch</strong>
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
                placeholder="Chia sẻ ngắn cảm nhận của bạn (nhịp truyện, chiều sâu nhân vật, artstyle, lý do nên đọc...)"
                value={revText}
                onChange={(e) => setRevText(e.target.value)}
                maxLength={1200}
              />
              <button
                type="submit"
                className="musubi-primary-btn"
                disabled={submitting || revText.trim().length < 6}
              >
                <Send size={14} /> {submitting ? 'Đang gửi…' : 'Đăng review'}
              </button>
            </form>
          </div>

          <div className="yomi-modal-section">
            <h3>Full Synopsis</h3>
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
        <div>
          <span className="musubi-eyebrow" style={{ marginBottom: 4 }}>
            LIVE YOMI TASTE DNA
          </span>
          <h3>
            Yomi Radar <span className="vibe-live">● LIVE</span>
          </h3>
        </div>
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
                transition={{ type: 'spring', stiffness: 460, damping: 34 }}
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
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18, ease: EASE_OUT_EXPO }}
          >
            <div className="vibe-ghost" style={{ color: '#fb7185' }}>
              結び
            </div>
            <p>
              Quẹt <strong>Muốn đọc</strong>, <strong>Đã đọc</strong> hoặc <strong>Skip</strong> vài bộ Manga/Light Novel — Yomi Radar sẽ vẽ gu đọc và tái xếp hạng deck ngay lập tức.
            </p>
          </motion.div>
        ) : (
          <motion.div
            key={`ychart-${tab}`}
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.98 }}
            transition={{ duration: 0.22, ease: EASE_OUT_EXPO }}
          >
            <svg
              viewBox="0 0 360 336"
              className="vibe-svg"
              role="img"
              aria-label={`yomi ${tab} radar: ${axes.map((a) => `${a.name}: ${a.score.toFixed(1)}`).join(', ')}`}
            >
              <defs>
                <radialGradient id="yomi-poly-fill" cx="50%" cy="50%" r="60%">
                  <stop offset="0%" stopColor="#fb7185" stopOpacity="0.52" />
                  <stop offset="100%" stopColor="#9f1239" stopOpacity="0.16" />
                </radialGradient>
              </defs>
              {[0.25, 0.5, 0.75, 1].map((t) => (
                <polygon
                  key={t}
                  points={ring(t)}
                  fill="none"
                  stroke="#4e3d52"
                  strokeWidth="1"
                  opacity={t === 1 ? 0.85 : 0.45}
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
                    stroke="#5a455d"
                    strokeDasharray={i % 2 === 0 ? undefined : '2 2'}
                  />
                );
              })}
              {n >= 3 ? (
                <motion.polygon
                  key={axes.map((a) => `${a.name}:${a.score}`).join('|')}
                  className="vibe-shape"
                  initial={{ opacity: 0.4, scale: 0.86 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ type: 'spring', stiffness: 280, damping: 24 }}
                  style={{ transformOrigin: `${cx}px ${cy}px` }}
                  points={points.map((x) => x.join(',')).join(' ')}
                  stroke="#fda4af"
                  strokeWidth="2.2"
                  fill="url(#yomi-poly-fill)"
                />
              ) : n === 2 ? (
                <line
                  stroke="#fda4af"
                  strokeWidth="3"
                  x1={points[0][0]}
                  y1={points[0][1]}
                  x2={points[1][0]}
                  y2={points[1][1]}
                />
              ) : null}
              {axes.map((a, i) => {
                const [x, y] = points[i];
                const [lx, ly] = xy(i, r + 14);
                const cos = Math.cos(angle(i));
                const anchor = cos > 0.25 ? 'start' : cos < -0.25 ? 'end' : 'middle';
                return (
                  <g key={a.name}>
                    <circle
                      className="vibe-dot"
                      cx={x}
                      cy={y}
                      r="4.8"
                      fill="#8ff5c6"
                      stroke="#13121f"
                      strokeWidth="1.5"
                    />
                    <text
                      x={lx}
                      y={ly}
                      fill="#f5e6ef"
                      textAnchor={anchor}
                      dominantBaseline="middle"
                      fontSize="9.5"
                      fontWeight="600"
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
                      <motion.div
                        className="radar-bar-fill theme"
                        initial={{ width: 0 }}
                        animate={{ width: `${pct}%` }}
                        transition={{ duration: 0.35, ease: EASE_OUT_EXPO }}
                      />
                    </div>
                    <span className="radar-bar-val">+{a.score.toFixed(1)}</span>
                  </div>
                );
              })}
            </div>
            <div className="vibe-foot">
              <span>
                ♥ {feedbackStats.wants} WANT · ✓ {feedbackStats.reads} READ · ✕ {feedbackStats.passes} SKIP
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
  onAction,
  onUndo,
  onOpenDetail,
}: {
  deck: YomiItem[];
  radar: YomiBridgeResponse['yomiRadar'];
  feedbackStats: YomiBridgeResponse['feedbackStats'];
  busy: boolean;
  onAction: (item: YomiItem, action: YomiAction) => Promise<void>;
  onUndo: () => Promise<void>;
  onOpenDetail: (item: YomiItem) => void;
}) {
  const card = deck[0];
  const [blindHook, setBlindHook] = useState(false);
  const [peekRevealed, setPeekRevealed] = useState(false);
  const locked = useRef(false);

  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const rotate = useTransform(x, [-260, 0, 260], [-14, 0, 14]);
  const wantOpacity = useTransform(x, [22, 100], [0, 1]);
  const passOpacity = useTransform(x, [-22, -100], [0, 1]);
  const readOpacity = useTransform(y, [-22, -100], [0, 1]);

  useEffect(() => {
    x.set(0);
    y.set(0);
    setPeekRevealed(false);
    locked.current = false;
  }, [card?.id, x, y]);

  const snapBack = useCallback(() => {
    animate(x, 0, { type: 'spring', stiffness: 460, damping: 30 });
    animate(y, 0, { type: 'spring', stiffness: 460, damping: 30 });
  }, [x, y]);

  const commit = useCallback(
    async (dir: 'left' | 'right' | 'up') => {
      if (!card || busy || locked.current) return;
      locked.current = true;
      const tx = dir === 'right' ? 440 : dir === 'left' ? -440 : 0;
      const ty = dir === 'up' ? -400 : 24;
      await Promise.all([
        animate(x, tx, { duration: 0.2, ease: EASE_OUT_EXPO }).finished,
        animate(y, ty, { duration: 0.2, ease: EASE_OUT_EXPO }).finished,
      ]);
      try {
        await onAction(card, dir === 'right' ? 'want' : dir === 'left' ? 'pass' : 'read');
      } finally {
        locked.current = false;
        x.set(0);
        y.set(0);
      }
    },
    [card, busy, onAction, x, y]
  );

  const handleDragEnd = useCallback(
    (_e: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
      if (busy || locked.current || !card) return;
      const { offset, velocity } = info;
      const absX = Math.abs(offset.x),
        absY = Math.abs(offset.y);
      if ((offset.x > 90 || velocity.x > 500) && absX > absY * 0.95) void commit('right');
      else if ((offset.x < -90 || velocity.x < -500) && absX > absY * 0.95) void commit('left');
      else if ((offset.y < -95 || velocity.y < -500) && absY > absX) void commit('up');
      else snapBack();
    },
    [busy, card, commit, snapBack]
  );

  const hideTitle = blindHook && !peekRevealed;
  const topReview = card?.reviews?.[0];

  if (!card) {
    return (
      <div className="yomi-empty-note" style={{ textAlign: 'center', padding: 36 }}>
        <strong>Bạn đã duyệt hết deck YomiMatch hiện tại!</strong>
        <p style={{ margin: '8px 0 14px' }}>
          Chuyển sang tab <b>Catalog &amp; Knowledge Graph</b> hoặc bấm Undo để xem lại các tác phẩm trước đó.
        </p>
        {feedbackStats.total > 0 && (
          <button type="button" className="quiet" onClick={() => void onUndo()} disabled={busy}>
            <RotateCcw size={14} /> Hoàn tác lượt vừa rồi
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
            className={'chip ' + (blindHook ? 'picked' : '')}
            onClick={() => setBlindHook((v) => !v)}
            title="Ẩn tên truyện để chọn thuần túy bằng Câu Hook & Review cộng đồng"
          >
            {blindHook ? <EyeOff size={13} /> : <Eye size={13} />} Blind Hook {blindHook ? 'ON' : 'OFF'}
          </button>
          <span className="muted" style={{ fontSize: 11 }}>
            Còn {deck.length} thẻ · ♥ {feedbackStats.wants} · ✓ {feedbackStats.reads} · ✕ {feedbackStats.passes}
          </span>
          <button
            type="button"
            className="quiet"
            style={{ padding: '7px 11px' }}
            disabled={busy || feedbackStats.total === 0}
            onClick={() => void onUndo()}
          >
            <RotateCcw size={13} /> Undo
          </button>
        </div>

        <div className="yomi-card-stage">
          {card.imageUrl && (
            <div
              className="yomi-card-ambient"
              style={{ backgroundImage: `url("${card.imageUrl.replaceAll('"', '%22')}")` }}
              aria-hidden="true"
            />
          )}
          <motion.div
            key={card.id}
            className="yomi-swipe-card"
            drag={!busy}
            dragElastic={0.82}
            dragMomentum={false}
            onDragEnd={handleDragEnd}
            initial={{ scale: 0.96, opacity: 0.6, y: 10 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            style={{ x, y, rotate, touchAction: 'none' }}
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
                  <BookOpen size={44} />
                </div>
              )}
              <div className="yomi-swipe-cover-scrim" />
              <div className="yomi-top-badges">
                <span className={'yomi-format ' + (card.format === 'NOVEL' ? 'novel' : 'manga')}>
                  {card.formatLabel}
                </span>
                <span className="yomi-match">{card.matchScore}% CF MATCH</span>
              </div>
              {card.score !== null && (
                <span className="yomi-score">
                  <Star size={10} fill="currentColor" /> {card.score.toFixed(2)}
                </span>
              )}
              <motion.span className="gesture-stamp stamp-like" style={{ opacity: wantOpacity }}>
                WANT ♥
              </motion.span>
              <motion.span className="gesture-stamp stamp-pass" style={{ opacity: passOpacity }}>
                SKIP ✕
              </motion.span>
              <motion.span className="gesture-stamp stamp-watched" style={{ opacity: readOpacity }}>
                READ ✓
              </motion.span>
            </div>

            <div className="yomi-swipe-body">
              <div className="yomi-swipe-title-row">
                {hideTitle ? (
                  <button type="button" className="blind-reveal-btn" onClick={() => setPeekRevealed(true)}>
                    🙈 Tên đang ẩn (Blind Hook) — bấm để lộ tên truyện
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

              <div className="yomi-hook-box">
                <span className="yomi-box-label">✦ 3-SECOND HOOK</span>
                <p>“{card.hook}”</p>
              </div>

              {topReview && (
                <div className="yomi-review-snippet">
                  <span className="yomi-box-label">
                    💬 TOP READER REVIEW · {topReview.score}/100 · {topReview.author}
                  </span>
                  <p>“{topReview.summary.slice(0, 175)}{topReview.summary.length > 175 ? '…' : ''}”</p>
                </div>
              )}

              <div className="yomi-tags" style={{ marginTop: 8 }}>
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
          </motion.div>
        </div>

        <div className="swipe-dock yomi-dock" role="group" aria-label="Thao tác nhanh YomiMatch">
          <motion.button whileTap={{ scale: 0.93 }} type="button" className="dock-btn pass" disabled={busy} onClick={() => void commit('left')}>
            <X size={19} />
            <span>Skip</span>
          </motion.button>
          <motion.button whileTap={{ scale: 0.93 }} type="button" className="dock-btn watched" disabled={busy} onClick={() => void commit('up')}>
            <Check size={18} />
            <span>Đã đọc</span>
          </motion.button>
          <motion.button whileTap={{ scale: 0.93 }} type="button" className="dock-btn details" disabled={busy} onClick={() => onOpenDetail(card)}>
            <MessageSquareQuote size={18} />
            <span>Reviews ({card.reviews.length})</span>
          </motion.button>
          <motion.button whileTap={{ scale: 0.93 }} type="button" className="dock-btn like" disabled={busy} onClick={() => void commit('right')}>
            <Heart size={18} />
            <span>Muốn đọc</span>
          </motion.button>
        </div>
      </div>

      {/* Right column: 1) Yomi Vibe Radar (TOP) -> 2) Detailed CF Explanation -> 3) Community Consensus Reviews (BOTTOM) */}
      <div className="yomi-swipe-right">
        <YomiVibeRadar radar={radar} feedbackStats={feedbackStats} />

        <CfBreakdownPanel cf={card.cf} />

        <section className="yomi-reviews-box">
          <div className="yomi-reviews-head">
            <div>
              <span className="musubi-eyebrow" style={{ margin: 0 }}>
                COMMUNITY CONSENSUS
              </span>
              <h4>💬 Reader Reviews ({card.reviews.length})</h4>
            </div>
            <button type="button" className="quiet" style={{ padding: '7px 12px' }} onClick={() => onOpenDetail(card)}>
              + Xem tất cả &amp; Viết review
            </button>
          </div>
          <ReviewList reviews={card.reviews} limit={2} />
        </section>
      </div>
    </div>
  );
}

/** Secret Musubi (結び) Cross-Domain Ecosystem Portal unlocked via 5 clicks on the A✦ logo. */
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

  const loadYomi = useCallback(
    async (silent = false, forceRefresh = false) => {
      if (!silent) setLoading(true);
      setError('');
      try {
        const res = await apiFetch<YomiBridgeResponse>(forceRefresh ? '/api/musubi/yomi?refresh=1' : '/api/musubi/yomi');
        setData(res);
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
    const timer = window.setTimeout(() => setRevealDone(true), 1750);
    return () => clearTimeout(timer);
  }, []);

  const selectedItem = useMemo(() => {
    if (selectedItemId === null || !data) return null;
    return [...data.deck, ...data.adaptations, ...data.coldStart].find((x) => x.id === selectedItemId) ?? null;
  }, [data, selectedItemId]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !selectedItem) onExit();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onExit, selectedItem]);

  const handleYomiAction = useCallback(
    async (item: YomiItem, action: YomiAction) => {
      setBusy(true);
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
        await loadYomi(true);
        if (action === 'want') toast.success(`Đã lưu "${item.title}" vào Reading List`);
        else if (action === 'read') toast.info(`Đã đánh dấu đã đọc "${item.title}"`);
      } catch (e) {
        toast.error(String(e));
      } finally {
        setBusy(false);
      }
    },
    [apiFetch, loadYomi]
  );

  const handleYomiUndo = useCallback(async () => {
    setBusy(true);
    try {
      await apiFetch('/api/musubi/yomi/undo', { method: 'POST', body: '{}' });
      await loadYomi(true);
      toast.info('Đã hoàn tác lượt YomiMatch gần nhất');
    } catch (e) {
      toast.error(String(e));
    } finally {
      setBusy(false);
    }
  }, [apiFetch, loadYomi]);

  const handleSubmitReview = useCallback(
    async (yomiId: number, score: number, summary: string) => {
      try {
        await apiFetch('/api/musubi/yomi/reviews', {
          method: 'POST',
          body: JSON.stringify({ yomiId, score, summary }),
        });
        await loadYomi(true);
        toast.success('Đã đăng bài review của bạn lên YomiMatch!');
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
    {
      id: 'oto' as const,
      name: 'OtoMatch',
      sub: 'Japanese Music · Vibe Bridge',
      icon: <Music size={18} />,
    },
    {
      id: 'play' as const,
      name: 'PlayMatch',
      sub: 'Visual Novels · VNDB',
      icon: <Gamepad2 size={18} />,
    },
    {
      id: 'tabi' as const,
      name: 'TabiMatch',
      sub: 'Seichi Junrei · Japan',
      icon: <MapPin size={18} />,
    },
  ];

  return (
    <motion.div
      className="musubi-shell"
      role="region"
      aria-label="Hệ sinh thái Musubi"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.25 }}
    >
      <AnimatePresence mode="wait">
        {!revealDone ? (
          <motion.div
            key="reveal"
            className="musubi-reveal"
            onClick={() => setRevealDone(true)}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, scale: 1.03 }}
            transition={{ duration: 0.35, ease: EASE_OUT_EXPO }}
          >
            <div className="musubi-reveal-glow" />
            <motion.div
              className="musubi-knot-emblem"
              initial={{ scale: 0.6, opacity: 0, rotate: -18 }}
              animate={{ scale: 1, opacity: 1, rotate: 0 }}
              transition={{ type: 'spring', stiffness: 260, damping: 20 }}
            >
              結び
            </motion.div>
            <motion.span
              className="musubi-reveal-eyebrow"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.22, duration: 0.35 }}
            >
              EASTER EGG UNLOCKED · CROSS-DOMAIN RESEARCH VISION
            </motion.span>
            <motion.h1
              className="musubi-reveal-title"
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.32, duration: 0.4, ease: EASE_OUT_EXPO }}
            >
              Project <em>Musubi.</em>
            </motion.h1>
            <motion.p
              className="musubi-reveal-quote"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.48, duration: 0.4 }}
            >
              “One taste. Every medium. Connected by culture.”
            </motion.p>
            <motion.div
              className="musubi-reveal-nodes"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.65, duration: 0.4 }}
            >
              <span className="rn-active">AniMatch</span>
              <span className="rn-thread" />
              <span className="rn-live">YomiMatch</span>
              <span className="rn-thread" />
              <span className="rn-live">OtoMatch</span>
              <span className="rn-live">PlayMatch</span>
              <span className="rn-live">TabiMatch</span>
            </motion.div>
          </motion.div>
        ) : (
          <motion.div
            key="hub"
            className="musubi-hub"
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.32, ease: EASE_OUT_EXPO }}
          >
            <header className="musubi-topbar">
              <div className="musubi-brand">
                <div className="musubi-mark">結び</div>
                <div>
                  <strong>
                    MUSU<span>BI</span>
                  </strong>
                  <small>ONE TASTE · EVERY MEDIUM · CONNECTED BY CULTURE</small>
                </div>
              </div>
              <div className="musubi-topbar-actions">
                <span className="musubi-user-pill">
                  <Sparkles size={13} /> DNA của {displayName}
                </span>
                <button type="button" className="quiet" onClick={() => void loadYomi(false, true)} disabled={loading}>
                  <RefreshCw size={15} /> Làm mới CF
                </button>
                <button type="button" className="musubi-exit-btn" onClick={onExit}>
                  <ArrowLeft size={15} /> Quay lại AniMatch &amp; Khóa lại
                </button>
              </div>
            </header>

            <div className="musubi-content">
              {/* 5-Domain Ecosystem Strip — All 5 Domains Live */}
              <section className="musubi-domains" aria-label="Hệ sinh thái 5 miền Musubi">
                <button
                  type="button"
                  className="domain-tile foundation"
                  onClick={onExit}
                  title="Quay lại AniMatch (Anime)"
                >
                  <div className="domain-tile-top">
                    <span className="domain-icon">
                      <Tv size={18} />
                    </span>
                    <span className="domain-status done">FOUNDATION</span>
                  </div>
                  <strong>AniMatch</strong>
                  <small>Anime · Source Taste DNA</small>
                </button>

                <button
                  type="button"
                  className={'domain-tile live ' + (activeDomain === 'yomi' ? 'active' : '')}
                  aria-current={activeDomain === 'yomi' ? 'page' : undefined}
                  onClick={() => setActiveDomain('yomi')}
                >
                  <div className="domain-tile-top">
                    <span className="domain-icon">
                      <BookOpen size={18} />
                    </span>
                    <span className="domain-status live">● LIVE CF</span>
                  </div>
                  <strong>YomiMatch</strong>
                  <small>Manga &amp; Light Novel</small>
                </button>

                {domainCards.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    className={'domain-tile live ' + (activeDomain === d.id ? 'active' : '')}
                    aria-current={activeDomain === d.id ? 'page' : undefined}
                    onClick={() => setActiveDomain(d.id)}
                  >
                    <div className="domain-tile-top">
                      <span className="domain-icon">{d.icon}</span>
                      <span className="domain-status live">● LIVE</span>
                    </div>
                    <strong>{d.name}</strong>
                    <small>{d.sub}</small>
                  </button>
                ))}
              </section>

              {/* Cross-Domain Taste DNA Bridge Banner */}
              <section className="musubi-bridge-card">
                <div className="bridge-side">
                  <span className="musubi-eyebrow">SOURCE DOMAIN · ANIMATCH</span>
                  <h3>Anime Taste DNA đang chuyển giao</h3>
                  <div className="bridge-tags">
                    {(data?.dna.topGenres ?? []).map((g) => (
                      <span key={'g:' + g} className="tag">
                        {g}
                      </span>
                    ))}
                    {(data?.dna.topThemes ?? []).slice(0, 4).map((t) => (
                      <span key={'t:' + t} className="tag tag-theme">
                        {t}
                      </span>
                    ))}
                    {(data?.dna.topVisual ?? []).slice(0, 3).map((v) => (
                      <span key={'v:' + v} className="tag tag-visual">
                        {formatVisualStyleTag(v)}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="bridge-knot-connector" aria-hidden="true">
                  <span className="bridge-line" />
                  <span className="bridge-node">結び</span>
                  <span className="bridge-line" />
                </div>
                <div className="bridge-side right">
                  <span className="musubi-eyebrow">TARGET DOMAIN · CROSS-DOMAIN CF</span>
                  <h3>Community CF + Reader Reviews</h3>
                  <p className="bridge-stats">
                    <strong>{data?.adaptations.length ?? 0}</strong> bản gốc ·{' '}
                    <strong>{data?.coldStart.length ?? 0}</strong> ứng viên CF ·{' '}
                    <strong>{data?.localNeighborsCount ?? 0}</strong> user cùng gu local · Nguồn:{' '}
                    <b>
                      {data?.source === 'anilist'
                        ? 'AniList CF + Reviews (Live)'
                        : data?.source === 'cache'
                        ? 'AniList CF (Cached)'
                        : data?.source === 'offline-fallback'
                        ? 'Offline Snapshot'
                        : 'Đang tải…'}
                    </b>
                  </p>
                </div>
              </section>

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
              {/* YomiMatch View Tabs + Format Filter */}
              <div className="yomi-controls">
                <div className="yomi-view-tabs" role="tablist" aria-label="Chế độ YomiMatch">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={viewMode === 'swipe'}
                    className={'yomi-vtab ' + (viewMode === 'swipe' ? 'active' : '')}
                    onClick={() => setViewMode('swipe')}
                  >
                    <Flame size={15} /> Swipe &amp; CF Stage ({deck.length})
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={viewMode === 'catalog'}
                    className={'yomi-vtab ' + (viewMode === 'catalog' ? 'active' : '')}
                    onClick={() => setViewMode('catalog')}
                  >
                    <LayoutGrid size={15} /> Catalog &amp; Knowledge Graph
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={viewMode === 'saved'}
                    className={'yomi-vtab ' + (viewMode === 'saved' ? 'active' : '')}
                    onClick={() => setViewMode('saved')}
                  >
                    <BookmarkCheck size={15} /> Reading List ({data?.saved.length ?? 0})
                  </button>
                </div>
                <div className="yomi-filter-pills" role="group" aria-label="Lọc định dạng YomiMatch">
                  {(['all', 'MANGA', 'NOVEL'] as const).map((f) => (
                    <button
                      key={f}
                      type="button"
                      className={'chip ' + (formatFilter === f ? 'picked' : '')}
                      onClick={() => setFormatFilter(f)}
                    >
                      {f === 'all' ? 'Tất cả' : f === 'MANGA' ? 'Manga' : 'Light Novel'}
                    </button>
                  ))}
                </div>
              </div>

              {loading ? (
                <div className="musubi-loading">
                  <Compass size={26} className="spin-slow" />
                  <p>Đang chạy Cross-Domain Collaborative Filtering &amp; tải Reader Reviews từ AniList…</p>
                </div>
              ) : viewMode === 'swipe' ? (
                <YomiSwipeStage
                  deck={deck}
                  radar={data?.yomiRadar ?? { genres: [], themes: [], formats: [] }}
                  feedbackStats={data?.feedbackStats ?? { wants: 0, passes: 0, reads: 0, total: 0 }}
                  busy={busy}
                  onAction={handleYomiAction}
                  onUndo={handleYomiUndo}
                  onOpenDetail={(item) => setSelectedItemId(item.id)}
                />
              ) : viewMode === 'saved' ? (
                <section className="yomi-section">
                  <div className="yomi-section-head">
                    <div>
                      <h3>
                        <BookmarkCheck size={17} /> Danh sách đọc YomiMatch ({data?.saved.length ?? 0})
                      </h3>
                      <p>Các bộ Manga &amp; Light Novel bạn đã chọn Muốn đọc hoặc Đã đọc (đồng thời làm tín hiệu User-KNN).</p>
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
                          <span className={'saved-status ' + s.action}>
                            {s.action === 'want' ? '♥ Muốn đọc' : '✓ Đã đọc'}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="yomi-empty-note">
                      Chưa có bộ nào trong Reading List. Hãy chuyển sang <b>Swipe &amp; CF Stage</b> và quẹt phải những cuốn bạn thích!
                    </div>
                  )}
                </section>
              ) : (
                <>
                  <section className="yomi-section">
                    <div className="yomi-section-head">
                      <div>
                        <h3>
                          <GitBranch size={17} /> Đọc tiếp từ Anime bạn đã thích (Knowledge Graph)
                        </h3>
                        <p>
                          Truy vết trực tiếp cạnh <code>SOURCE / ADAPTATION</code> kèm Reader Reviews từ AniList.
                        </p>
                      </div>
                      <span className="muted">{adaptations.length} TÁC PHẨM</span>
                    </div>
                    {adaptations.length > 0 ? (
                      <div className="yomi-grid">
                        {adaptations.map((item) => (
                          <YomiCard key={`src-${item.id}`} item={item} onSelect={(x) => setSelectedItemId(x.id)} />
                        ))}
                      </div>
                    ) : (
                      <div className="yomi-empty-note">
                        Không có bản Manga/Light Novel khớp bộ lọc hiện tại cho các Anime hạt giống.
                      </div>
                    )}
                  </section>

                  <section className="yomi-section">
                    <div className="yomi-section-head">
                      <div>
                        <h3>
                          <Users size={17} /> Collaborative Filtering &amp; Đề xuất cộng đồng
                        </h3>
                        <p>
                          Kết hợp số lượt bình chọn <code>recommendations</code> của cộng đồng AniList, Local User-KNN và Anime Taste DNA.
                        </p>
                      </div>
                      <span className="muted">{coldStart.length} GỢI Ý</span>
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
          <YomiDetailModal
            item={selectedItem}
            onClose={() => setSelectedItemId(null)}
            onSubmitReview={handleSubmitReview}
          />
        )}
      </AnimatePresence>
    </motion.div>
  );
}
