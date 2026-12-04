import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { toast } from 'sonner';
import {
  BookmarkPlus,
  Building2,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Cpu,
  ExternalLink,
  Eye,
  EyeOff,
  Film,
  Gamepad2,
  Globe,
  HardDrive,
  Layers,
  Maximize2,
  MessageSquareQuote,
  Monitor,
  Pin,
  PinOff,
  Play,
  Send,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  Users,
  Volume2,
  X,
} from 'lucide-react';
import type {
  PlayAction,
  PlayNicheCollection,
  PlayReview,
  PlaySystemSpecLines,
  PlayVnDetail,
  PlayVnItem,
} from '@animatch/shared';
import { InlineConceptProgress } from './ConceptProgressBar';

type PlayTrailerPayload = {
  id: string;
  title: string;
  trailerYoutubeId: string | null;
  trailerEmbedUrl: string | null;
  trailerSearchUrl: string;
  source: string;
};

interface PlayVnDetailModalProps {
  vnId: string;
  previewItem?: PlayVnItem | null;
  apiFetch: <T>(path: string, opt?: RequestInit) => Promise<T>;
  savedAction?: PlayAction;
  isPinnedSeed: boolean;
  collections: PlayNicheCollection[];
  busy: boolean;
  onClose: () => void;
  onFeedback: (vn: PlayVnItem, action: PlayAction) => Promise<void>;
  onToggleSeed: (vn: PlayVnItem) => void;
  onSelectCollection: (collectionId: string) => void;
  onOpenRelatedVn: (relatedId: string) => void;
}

function renderSpecCard(title: string, spec: PlaySystemSpecLines) {
  const rows: Array<[string, string | undefined]> = [
    ['Hệ điều hành (OS)', spec.os],
    ['Vi xử lý (CPU)', spec.processor],
    ['RAM (Memory)', spec.memory],
    ['Đồ họa (GPU)', spec.graphics],
    ['DirectX', spec.directx],
    ['Ổ cứng (Storage)', spec.storage],
    ['Âm thanh', spec.sound],
    ['Ghi chú', spec.notes],
  ].filter((x): x is [string, string] => Boolean(x[1]));

  return (
    <div className="play-spec-card">
      <h4>{title}</h4>
      {rows.length > 0 ? (
        <dl className="play-spec-dl">
          {rows.map(([k, v]) => (
            <React.Fragment key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </React.Fragment>
          ))}
        </dl>
      ) : (
        <ul className="play-spec-raw-list">
          {spec.rawLines.map((line, i) => (
            <li key={i}>{line}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function PlayVnDetailModal({
  vnId,
  previewItem,
  apiFetch,
  savedAction,
  isPinnedSeed,
  collections,
  busy,
  onClose,
  onFeedback,
  onToggleSeed,
  onSelectCollection,
  onOpenRelatedVn,
}: PlayVnDetailModalProps) {
  const [detail, setDetail] = useState<PlayVnDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Gallery state
  const [shotIdx, setShotIdx] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [showTrailer, setShowTrailer] = useState(false);
  const [trailer, setTrailer] = useState<PlayTrailerPayload | null>(null);
  const [trailerLoading, setTrailerLoading] = useState(false);

  // Reviews state (relocated inside Detail Modal)
  const [showAllReviews, setShowAllReviews] = useState(false);
  const [revealedSpoilers, setRevealedSpoilers] = useState<Record<string, boolean>>({});
  const [showSpoilerTags, setShowSpoilerTags] = useState(false);
  const [reviewFormOpen, setReviewFormOpen] = useState(false);
  const [revRecommended, setRevRecommended] = useState(true);
  const [revScore, setRevScore] = useState(85);
  const [revHours, setRevHours] = useState('25');
  const [revStory, setRevStory] = useState(5);
  const [revArt, setRevArt] = useState(4);
  const [revOst, setRevOst] = useState(4);
  const [revPacing, setRevPacing] = useState(4);
  const [revSpoiler, setRevSpoiler] = useState(false);
  const [revSummary, setRevSummary] = useState('');
  const [revSubmitting, setRevSubmitting] = useState(false);

  // Load real detailed dossier from `/api/musubi/play/:vnId/detail`
  useEffect(() => {
    let live = true;
    setLoading(true);
    setError(null);
    setDetail(null);
    setShotIdx(0);
    setLightboxOpen(false);
    setShowTrailer(false);
    setTrailer(null);
    setShowAllReviews(false);
    setReviewFormOpen(false);

    const params = new URLSearchParams();
    if (previewItem?.steamAppId) params.set('steamAppId', String(previewItem.steamAppId));
    const qs = params.toString();

    apiFetch<PlayVnDetail>(`/api/musubi/play/${encodeURIComponent(vnId)}/detail${qs ? `?${qs}` : ''}`)
      .then((res) => {
        if (live) setDetail(res);
      })
      .catch((e) => {
        if (live) setError(String(e));
      })
      .finally(() => {
        if (live) setLoading(false);
      });

    return () => {
      live = false;
    };
  }, [apiFetch, vnId, previewItem?.steamAppId]);

  // Lock background scroll while modal is open
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  const gallery = useMemo(() => {
    const shots = detail?.screenshots ?? previewItem?.screenshots ?? [];
    const list: Array<{ url: string; thumbnail: string }> = [];
    for (const s of shots) {
      if (s?.url && !list.some((x) => x.url === s.url)) list.push(s);
    }
    const fallbackHero = detail?.heroImageUrl || previewItem?.heroImageUrl || detail?.imageUrl || previewItem?.imageUrl;
    if (list.length === 0 && fallbackHero) {
      list.push({ url: fallbackHero, thumbnail: fallbackHero });
    }
    return list;
  }, [detail, previewItem]);

  const goPrevShot = useCallback(() => {
    if (gallery.length <= 1) return;
    setShowTrailer(false);
    setShotIdx((i) => (i - 1 + gallery.length) % gallery.length);
  }, [gallery.length]);

  const goNextShot = useCallback(() => {
    if (gallery.length <= 1) return;
    setShowTrailer(false);
    setShotIdx((i) => (i + 1) % gallery.length);
  }, [gallery.length]);

  // Keyboard navigation: ESC closes lightbox or modal, Left/Right arrows flip gallery
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput = target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName);
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        if (lightboxOpen) setLightboxOpen(false);
        else onClose();
      } else if (!inInput && e.key === 'ArrowLeft') {
        e.preventDefault();
        goPrevShot();
      } else if (!inInput && e.key === 'ArrowRight') {
        e.preventDefault();
        goNextShot();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [lightboxOpen, onClose, goPrevShot, goNextShot]);

  const openTrailer = useCallback(async () => {
    const title = detail?.title || previewItem?.title;
    if (!title) return;
    setShowTrailer(true);
    if (previewItem?.trailerEmbedUrl || trailer) return;
    setTrailerLoading(true);
    try {
      const params = new URLSearchParams({ id: vnId, title });
      const year = detail?.year ?? previewItem?.year;
      if (year) params.set('year', String(year));
      const res = await apiFetch<PlayTrailerPayload>(`/api/musubi/play/trailer?${params.toString()}`);
      setTrailer(res);
    } catch {
      // Fallback YouTube link
    } finally {
      setTrailerLoading(false);
    }
  }, [apiFetch, detail?.title, detail?.year, previewItem?.title, previewItem?.trailerEmbedUrl, previewItem?.year, trailer, vnId]);

  const submitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (revSummary.trim().length < 6) {
      toast.error('Nội dung review cần tối thiểu 6 ký tự.');
      return;
    }
    setRevSubmitting(true);
    try {
      const hoursNum = revHours.trim() ? Math.max(0, Math.min(2000, Math.round(Number(revHours)))) : null;
      const res = await apiFetch<{ ok: boolean; review: PlayReview }>('/api/musubi/play/reviews', {
        method: 'POST',
        body: JSON.stringify({
          vnId,
          recommended: revRecommended,
          score: revScore,
          hoursPlayed: Number.isFinite(hoursNum) ? hoursNum : null,
          axes: { story: revStory, art: revArt, ost: revOst, pacing: revPacing },
          summary: revSummary.trim(),
          hasSpoiler: revSpoiler,
        }),
      });
      setDetail((prev) => {
        if (!prev) return prev;
        const nextList = [res.review, ...prev.reviews];
        const pos = nextList.filter((r) => r.recommended).length;
        return {
          ...prev,
          reviews: nextList,
          totalAvailableReviews: prev.totalAvailableReviews + 1,
          reviewSummary: {
            positiveRatio: Math.round((pos / nextList.length) * 100),
            totalCount: nextList.length,
            highlights: nextList
              .filter((r) => !r.hasSpoiler)
              .slice(0, 2)
              .map((r) => r.summary.slice(0, 145)),
          },
        };
      });
      setRevSummary('');
      setRevSpoiler(false);
      setReviewFormOpen(false);
      toast.success(`Đã đăng review cho "${detail?.title || previewItem?.title || vnId}"`);
    } catch (err) {
      toast.error(String(err));
    } finally {
      setRevSubmitting(false);
    }
  };

  const title = detail?.title || previewItem?.title || vnId;
  const titleOriginal = detail?.titleOriginal || previewItem?.titleOriginal;
  const activeShot = gallery[shotIdx] ?? gallery[0] ?? null;
  const trailerEmbed = previewItem?.trailerEmbedUrl || trailer?.trailerEmbedUrl || null;
  const trailerSearchUrl =
    previewItem?.trailerSearchUrl ||
    trailer?.trailerSearchUrl ||
    `https://www.youtube.com/results?search_query=${encodeURIComponent(`${title} visual novel official trailer OP`)}`;

  const reviews = detail?.reviews ?? previewItem?.reviews ?? [];
  const totalReviews = detail?.totalAvailableReviews ?? reviews.length;
  const reviewSummary = detail?.reviewSummary ?? previewItem?.reviewSummary;
  const visibleReviews = showAllReviews ? reviews : reviews.slice(0, 8);

  const visibleTags = (detail?.tags ?? []).filter((t) => showSpoilerTags || t.spoiler === 0);
  const spoilerTagCount = (detail?.tags ?? []).filter((t) => t.spoiler > 0).length;
  const containingCollections = collections.filter((c) => c.itemIds.includes(vnId));

  const avgHoursText =
    detail?.lengthMinutes && detail.lengthMinutes > 0
      ? `${(detail.lengthMinutes / 60).toFixed(1)} giờ${detail.lengthVotes ? ` (${detail.lengthVotes.toLocaleString()} lượt đo VNDB)` : ''}`
      : null;

  return (
    <motion.div
      className="play-detail-backdrop"
      role="presentation"
      onClick={onClose}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18 }}
    >
      <motion.article
        className="play-detail-sheet"
        role="dialog"
        aria-modal="true"
        aria-label={`Chi tiết Visual Novel ${title}`}
        onClick={(e) => e.stopPropagation()}
        initial={{ opacity: 0, y: 20, scale: 0.99 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 16, scale: 0.99 }}
        transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
      >
        {/* Sticky Top Bar */}
        <header className="play-detail-topbar">
          <div className="play-detail-crumb">
            <span>MUSUBI · PLAYMATCH DOSSIER</span>
            <span>/</span>
            <strong>{title}</strong>
          </div>
          <div className="play-detail-top-actions">
            {previewItem && (
              <>
                <button
                  type="button"
                  className={'primary ' + (savedAction === 'want' ? 'is-saved' : '')}
                  disabled={busy}
                  onClick={() => void onFeedback(previewItem, 'want')}
                >
                  <BookmarkPlus size={14} strokeWidth={1.5} />
                  {savedAction === 'want' ? 'Trong Wishlist' : 'Wishlist'}
                </button>
                <button
                  type="button"
                  className={'quiet ' + (savedAction === 'played' ? 'is-active' : '')}
                  disabled={busy}
                  onClick={() => void onFeedback(previewItem, 'played')}
                >
                  <Check size={14} strokeWidth={1.5} />
                  {savedAction === 'played' ? 'Đã chơi' : 'Đã chơi'}
                </button>
                <button
                  type="button"
                  className={'quiet ' + (isPinnedSeed ? 'is-pinned' : '')}
                  onClick={() => onToggleSeed(previewItem)}
                >
                  {isPinnedSeed ? <PinOff size={14} /> : <Pin size={14} />}
                  {isPinnedSeed ? 'Bỏ ghim' : 'Ghim mẫu'}
                </button>
              </>
            )}
            <button type="button" className="quiet" onClick={onClose} aria-label="Đóng chi tiết">
              <X size={15} strokeWidth={1.6} /> Đóng
            </button>
          </div>
        </header>

        <div className="play-detail-scroll">
          {/* ===============================================================
              1. WIDESCREEN 16:9 SCREENSHOT GALLERY (with Next/Prev + Trailer)
             =============================================================== */}
          <section className="play-gallery-stage" aria-label="Thư viện ảnh Screenshot 16:9">
            <div className="play-gallery-viewport">
              {showTrailer ? (
                <div className="play-hero-trailer-wrap">
                  {trailerLoading && !trailerEmbed ? (
                    <div className="play-hero-trailer-fallback">
                      <InlineConceptProgress gerund="Tracing" caption="Đang tìm Official Trailer / OP trên YouTube…" compact />
                    </div>
                  ) : trailerEmbed ? (
                    <iframe
                      src={trailerEmbed}
                      title={`${title} official trailer`}
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                    />
                  ) : (
                    <div className="play-hero-trailer-fallback">
                      <Film size={28} strokeWidth={1.3} />
                      <p>Chưa nhúng được trailer tự động cho tác phẩm này.</p>
                      <a href={trailerSearchUrl} target="_blank" rel="noopener noreferrer" className="primary">
                        Mở Trailer trên YouTube <ExternalLink size={13} />
                      </a>
                    </div>
                  )}
                  <button type="button" className="play-hero-close-trailer" onClick={() => setShowTrailer(false)}>
                    <X size={14} /> Quay lại Gallery ảnh
                  </button>
                </div>
              ) : (
                <>
                  {activeShot ? (
                    <motion.img
                      key={activeShot.url}
                      src={activeShot.url}
                      alt={`${title} screenshot ${shotIdx + 1}`}
                      className="play-gallery-main-img"
                      initial={{ opacity: 0.35 }}
                      animate={{ opacity: 1 }}
                      transition={{ duration: 0.24 }}
                    />
                  ) : (
                    <div className="play-hero-fallback">
                      <Gamepad2 size={54} strokeWidth={1.15} />
                    </div>
                  )}

                  {/* Prev / Next Gallery Arrows */}
                  {gallery.length > 1 && (
                    <>
                      <button
                        type="button"
                        className="play-gallery-nav prev"
                        onClick={goPrevShot}
                        aria-label="Ảnh screenshot trước"
                        title="Ảnh trước (←)"
                      >
                        <ChevronLeft size={24} strokeWidth={1.6} />
                      </button>
                      <button
                        type="button"
                        className="play-gallery-nav next"
                        onClick={goNextShot}
                        aria-label="Ảnh screenshot tiếp theo"
                        title="Ảnh tiếp theo (→)"
                      >
                        <ChevronRight size={24} strokeWidth={1.6} />
                      </button>
                    </>
                  )}

                  {/* Gallery Controls Overlay */}
                  <div className="play-gallery-overlay-bar">
                    <span className="play-gallery-counter">
                      {gallery.length > 0 ? `SCREENSHOT ${shotIdx + 1} / ${gallery.length}` : 'NO SCREENSHOTS'}
                    </span>
                    <div className="play-gallery-overlay-btns">
                      <button type="button" className="play-gallery-pill-btn" onClick={() => void openTrailer()}>
                        <Play size={13} /> Trailer
                      </button>
                      {activeShot && (
                        <button
                          type="button"
                          className="play-gallery-pill-btn"
                          onClick={() => setLightboxOpen(true)}
                          title="Phóng to toàn màn hình"
                        >
                          <Maximize2 size={13} /> Phóng to
                        </button>
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Thumbnail Strip */}
            {gallery.length > 1 && (
              <div className="play-gallery-strip" role="listbox" aria-label="Danh sách ảnh CG">
                {gallery.map((shot, idx) => (
                  <button
                    key={shot.url}
                    type="button"
                    role="option"
                    aria-selected={!showTrailer && shotIdx === idx}
                    className={'play-gallery-thumb ' + (!showTrailer && shotIdx === idx ? 'active' : '')}
                    onClick={() => {
                      setShowTrailer(false);
                      setShotIdx(idx);
                    }}
                  >
                    <img src={shot.thumbnail || shot.url} alt={`${title} thumb ${idx + 1}`} loading="lazy" />
                  </button>
                ))}
              </div>
            )}
          </section>

          {/* Header Summary Block */}
          <section className="play-detail-header-block">
            <div className="play-detail-title-col">
              <div className="play-hero-badges-left" style={{ marginBottom: 8 }}>
                {previewItem && <span className="play-badge-match">{previewItem.matchScore}% DNA MATCH</span>}
                {(detail?.score ?? previewItem?.score) !== null && (
                  <span className="play-badge-score">★ {(detail?.score ?? previewItem?.score)?.toFixed(2)} / 10</span>
                )}
                <span className="play-badge-meta">
                  {(detail?.voteCount ?? previewItem?.voteCount ?? 0).toLocaleString()} VNDB VOTES
                </span>
                <span className="play-badge-meta">{detail?.lengthLabel || previewItem?.lengthLabel}</span>
                {detail?.systemRequirements.steamReviewPercent && (
                  <span className="play-badge-sentiment">
                    Steam: {detail.systemRequirements.steamReviewPercent}% Tích cực
                  </span>
                )}
              </div>
              <h1>{title}</h1>
              {titleOriginal && titleOriginal !== title && <p className="play-detail-native">{titleOriginal}</p>}
              {detail?.aliases && detail.aliases.length > 0 && (
                <p className="play-detail-aliases">Tên khác: {detail.aliases.join(' · ')}</p>
              )}
            </div>
            <div className="play-detail-links-col">
              <a
                className="primary"
                href={detail?.vndbUrl || `https://vndb.org/${vnId}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                Trang VNDB <ExternalLink size={13} />
              </a>
              {(detail?.storeUrl || previewItem?.storeUrl) && (
                <a
                  className="quiet"
                  href={detail?.storeUrl || previewItem?.storeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Cửa hàng / Store <ExternalLink size={13} />
                </a>
              )}
              <a
                className="quiet"
                href={`https://vndb.org/${vnId}/reviews`}
                target="_blank"
                rel="noopener noreferrer"
              >
                Reviews gốc trên VNDB <ExternalLink size={13} />
              </a>
            </div>
          </section>

          {loading && (
            <div className="play-detail-loading-banner">
              <InlineConceptProgress
                gerund="Tracing"
                caption="Đang tải đầy đủ nhà phát hành, cấu hình hệ thống, đội ngũ sản xuất, ảnh CG & reviews thật…"
              />
            </div>
          )}

          {error && <div className="musubi-warning">{error}</div>}

          {/* ===============================================================
              2. TWO-COLUMN DOSSIER BODY
             =============================================================== */}
          <div className="play-detail-grid">
            {/* LEFT MAIN COLUMN: Synopsis, System Requirements, Relocated Player Reviews */}
            <div className="play-detail-main-col">
              {/* Synopsis */}
              <section className="play-detail-card">
                <h3>Cốt truyện (Synopsis)</h3>
                <p className="play-detail-synopsis">
                  {detail?.synopsis || previewItem?.synopsis || 'Chưa có mô tả chi tiết cho tác phẩm này trên VNDB.'}
                </p>
              </section>

              {/* System Requirements (Minimum + Recommended + Real SteamCMD/VNDB Tech Specs) */}
              {detail && (
                <section className="play-detail-card">
                  <div className="play-detail-card-head">
                    <div>
                      <span className="kicker">SYSTEM REQUIREMENTS &amp; TECHNICAL SPECS</span>
                      <h3>
                        <Cpu size={17} strokeWidth={1.5} /> Cấu hình tối thiểu &amp; Cấu hình khuyến nghị
                      </h3>
                    </div>
                    <span className="mono play-source-chip">
                      NGUỒN:{' '}
                      {detail.systemRequirements.source === 'steam-store'
                        ? 'STEAM STORE'
                        : detail.systemRequirements.source === 'steamcmd+vndb'
                          ? 'STEAMCMD + VNDB'
                          : 'VNDB RELEASES'}
                    </span>
                  </div>

                  {/* Verified Technical Metrics Strip (Always real from SteamCMD / VNDB) */}
                  <div className="play-tech-pills-grid">
                    {detail.systemRequirements.osList.length > 0 && (
                      <div className="play-tech-box">
                        <Monitor size={15} strokeWidth={1.5} />
                        <div>
                          <small>Hệ điều hành</small>
                          <strong>{detail.systemRequirements.osList.join(' / ')}</strong>
                        </div>
                      </div>
                    )}
                    {detail.systemRequirements.installSizeGb !== null && (
                      <div className="play-tech-box">
                        <HardDrive size={15} strokeWidth={1.5} />
                        <div>
                          <small>Dung lượng cài đặt (Steam Depot)</small>
                          <strong>{detail.systemRequirements.installSizeGb} GB</strong>
                        </div>
                      </div>
                    )}
                    {detail.engines.length > 0 && (
                      <div className="play-tech-box">
                        <Cpu size={15} strokeWidth={1.5} />
                        <div>
                          <small>Game Engine (VNDB)</small>
                          <strong>{detail.engines.join(', ')}</strong>
                        </div>
                      </div>
                    )}
                    {detail.voicedLabel && (
                      <div className="play-tech-box">
                        <Volume2 size={15} strokeWidth={1.5} />
                        <div>
                          <small>Lồng tiếng (Voice)</small>
                          <strong>{detail.voicedLabel}</strong>
                        </div>
                      </div>
                    )}
                    {detail.systemRequirements.controllerSupport && (
                      <div className="play-tech-box">
                        <Gamepad2 size={15} strokeWidth={1.5} />
                        <div>
                          <small>Tay cầm (Controller)</small>
                          <strong>{detail.systemRequirements.controllerSupport}</strong>
                        </div>
                      </div>
                    )}
                    {detail.systemRequirements.steamDeckStatus && (
                      <div className="play-tech-box">
                        <Sparkles size={15} strokeWidth={1.5} />
                        <div>
                          <small>Steam Deck</small>
                          <strong>{detail.systemRequirements.steamDeckStatus}</strong>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Minimum & Recommended Cards (when Steam Store responds) */}
                  {(detail.systemRequirements.minimum || detail.systemRequirements.recommended) && (
                    <div className="play-specs-columns">
                      {detail.systemRequirements.minimum &&
                        renderSpecCard('Cấu hình tối thiểu (Minimum)', detail.systemRequirements.minimum)}
                      {detail.systemRequirements.recommended &&
                        renderSpecCard('Cấu hình khuyến nghị (Recommended)', detail.systemRequirements.recommended)}
                    </div>
                  )}

                  {detail.systemRequirements.note && (
                    <p className="play-spec-honest-note">{detail.systemRequirements.note}</p>
                  )}
                </section>
              )}

              {/* RELOCATED PLAYER REVIEWS SECTION (Real VNDB + Steam + Community Reviews) */}
              <section className="play-detail-card">
                <div className="play-detail-card-head">
                  <div>
                    <span className="kicker">REAL PLAYER REVIEWS · VNDB &amp; COMMUNITY</span>
                    <h3>
                      <MessageSquareQuote size={17} strokeWidth={1.5} /> Đánh giá từ người chơi ({totalReviews})
                    </h3>
                  </div>
                  <button type="button" className="quiet" onClick={() => setReviewFormOpen((v) => !v)}>
                    <MessageSquareQuote size={14} strokeWidth={1.5} />
                    {reviewFormOpen ? 'Đóng form' : 'Viết review'}
                  </button>
                </div>

                {reviewSummary && reviewSummary.positiveRatio !== null && reviews.length > 0 && (
                  <div className="play-sentiment-box">
                    <div className="play-sentiment-top">
                      <strong>
                        {reviewSummary.positiveRatio >= 85
                          ? 'Overwhelmingly Positive'
                          : reviewSummary.positiveRatio >= 70
                            ? 'Very Positive'
                            : reviewSummary.positiveRatio >= 50
                              ? 'Mixed Impressions'
                              : 'Critical Reception'}
                      </strong>
                      <span className="mono">
                        {reviewSummary.positiveRatio}% TÍCH CỰC · HIỂN THỊ {reviews.length} / {totalReviews} REVIEWS THẬT
                      </span>
                    </div>
                    <div className="play-sentiment-bar">
                      <div className="play-sentiment-fill" style={{ width: `${reviewSummary.positiveRatio}%` }} />
                    </div>
                    {reviewSummary.highlights.length > 0 && (
                      <div className="play-review-highlights">
                        {reviewSummary.highlights.map((h, i) => (
                          <p key={i}>“{h}”</p>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                <AnimatePresence>
                  {reviewFormOpen && (
                    <motion.form
                      className="play-review-form"
                      onSubmit={submitReview}
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                    >
                      <div className="play-review-form-top">
                        <div className="play-rec-toggle">
                          <button
                            type="button"
                            className={'chip mini ' + (revRecommended ? 'picked' : '')}
                            onClick={() => setRevRecommended(true)}
                          >
                            <ThumbsUp size={12} /> Khuyên chơi
                          </button>
                          <button
                            type="button"
                            className={'chip mini ' + (!revRecommended ? 'picked' : '')}
                            onClick={() => setRevRecommended(false)}
                          >
                            <ThumbsDown size={12} /> Không hợp gu
                          </button>
                        </div>
                        <label className="play-inline-field">
                          Điểm (1–100)
                          <input
                            type="number"
                            min={1}
                            max={100}
                            value={revScore}
                            onChange={(e) => setRevScore(Number(e.target.value))}
                          />
                        </label>
                        <label className="play-inline-field">
                          Giờ chơi
                          <input
                            type="number"
                            min={0}
                            max={2000}
                            value={revHours}
                            onChange={(e) => setRevHours(e.target.value)}
                          />
                        </label>
                      </div>

                      <div className="play-axes-inputs">
                        {(
                          [
                            ['Story / Route', revStory, setRevStory],
                            ['Art & CG', revArt, setRevArt],
                            ['OST / Voice', revOst, setRevOst],
                            ['Pacing', revPacing, setRevPacing],
                          ] as const
                        ).map(([label, val, setter]) => (
                          <label key={label} className="play-axis-slider">
                            <span>
                              {label} <b>{val}/5</b>
                            </span>
                            <input
                              type="range"
                              min={1}
                              max={5}
                              value={val}
                              onChange={(e) => setter(Number(e.target.value))}
                            />
                          </label>
                        ))}
                      </div>

                      <textarea
                        rows={3}
                        placeholder={`Cảm nhận thật của bạn về ${title} (route, không khí, âm nhạc, nhịp độ)…`}
                        value={revSummary}
                        onChange={(e) => setRevSummary(e.target.value)}
                      />

                      <div className="play-review-form-foot">
                        <label className="play-spoiler-check">
                          <input
                            type="checkbox"
                            checked={revSpoiler}
                            onChange={(e) => setRevSpoiler(e.target.checked)}
                          />
                          <span>Đánh dấu có Spoiler (tự động che mờ)</span>
                        </label>
                        <button type="submit" className="primary" disabled={revSubmitting}>
                          <Send size={13} strokeWidth={1.5} /> {revSubmitting ? 'Weaving…' : 'Đăng review'}
                        </button>
                      </div>
                    </motion.form>
                  )}
                </AnimatePresence>

                {!loading && reviews.length === 0 ? (
                  <div className="play-cross-empty">
                    <p>
                      Chưa có bài đánh giá thật nào cho <b>{title}</b> trên VNDB hoặc cộng đồng AniMatch. Hãy là người
                      đầu tiên viết review!
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="play-reviews-list">
                      {visibleReviews.map((rev) => {
                        const isHiddenSpoiler = Boolean(rev.hasSpoiler && !revealedSpoilers[rev.id]);
                        return (
                          <article key={rev.id} className="play-review-card">
                            <div className="play-review-card-head">
                              <div className="play-review-author">
                                <span className={'play-rec-stamp ' + (rev.recommended ? 'pos' : 'neg')}>
                                  {rev.recommended ? <ThumbsUp size={12} /> : <ThumbsDown size={12} />}
                                  {rev.recommended ? 'Recommended' : 'Critical'}
                                </span>
                                <strong>{rev.author}</strong>
                                <span className="play-review-source">
                                  {rev.source}
                                  {rev.reviewLength ? ` · ${rev.reviewLength}` : ''}
                                </span>
                                {rev.createdAt && <span className="play-card-year">{rev.createdAt}</span>}
                              </div>
                              <div className="play-review-meta-right">
                                {rev.helpfulCount !== undefined && <span>{rev.helpfulCount} pts</span>}
                                {rev.hoursPlayed ? <span>{rev.hoursPlayed}h played</span> : null}
                                <b>{(rev.score / 10).toFixed(1)}/10</b>
                              </div>
                            </div>

                            {rev.axes && (
                              <div className="play-review-axes-strip">
                                <span>Story {rev.axes.story}/5</span>
                                <span>Art &amp; CG {rev.axes.art}/5</span>
                                <span>OST {rev.axes.ost}/5</span>
                                <span>Pacing {rev.axes.pacing}/5</span>
                              </div>
                            )}

                            {isHiddenSpoiler ? (
                              <div className="play-spoiler-gate">
                                <p className="play-spoiler-blur" aria-hidden="true">
                                  {rev.summary}
                                </p>
                                <button
                                  type="button"
                                  className="quiet"
                                  onClick={() => setRevealedSpoilers((p) => ({ ...p, [rev.id]: true }))}
                                >
                                  <Eye size={13} /> Nội dung có Spoiler — bấm để xem
                                </button>
                              </div>
                            ) : (
                              <p className="play-review-body">
                                {rev.summary}
                                {rev.hasSpoiler && (
                                  <button
                                    type="button"
                                    className="play-hide-spoiler-btn"
                                    onClick={() => setRevealedSpoilers((p) => ({ ...p, [rev.id]: false }))}
                                  >
                                    <EyeOff size={12} /> Ẩn spoiler
                                  </button>
                                )}
                              </p>
                            )}

                            {rev.sourceUrl && (
                              <div className="play-review-link-row">
                                <a href={rev.sourceUrl} target="_blank" rel="noopener noreferrer">
                                  Đọc bài gốc trên {rev.source} <ExternalLink size={11} />
                                </a>
                              </div>
                            )}
                          </article>
                        );
                      })}
                    </div>

                    {reviews.length > 8 && (
                      <button type="button" className="quiet" onClick={() => setShowAllReviews((v) => !v)}>
                        {showAllReviews
                          ? 'Thu gọn danh sách review'
                          : `Xem toàn bộ ${reviews.length} review thật đang tải (trên tổng ${totalReviews})`}
                      </button>
                    )}
                  </>
                )}
              </section>
            </div>

            {/* RIGHT SIDEBAR: Publisher, Developer, Metadata, Staff, Relations, Releases, Tags */}
            <aside className="play-detail-side-col">
              {/* Fact Sheet: Publisher, Developer, Playtime, Languages, Releases */}
              <section className="play-detail-card">
                <h3>
                  <Building2 size={16} strokeWidth={1.5} /> Phát hành &amp; Thông số
                </h3>
                <dl className="play-meta-dl">
                  <dt>Nhà phát hành (Publisher)</dt>
                  <dd>{detail?.publishers.length ? detail.publishers.join(', ') : 'Chưa ghi nhận trên VNDB'}</dd>

                  <dt>Nhà phát triển (Developer)</dt>
                  <dd>
                    {detail?.developers.length
                      ? detail.developers.join(', ')
                      : previewItem?.developers?.length
                        ? previewItem.developers.join(', ')
                        : 'Chưa ghi nhận'}
                  </dd>

                  {detail?.franchise && (
                    <>
                      <dt>Series / Franchise</dt>
                      <dd>{detail.franchise}</dd>
                    </>
                  )}

                  <dt>Ngày phát hành gốc</dt>
                  <dd>{detail?.released || previewItem?.year || '—'}</dd>

                  <dt>
                    <Clock size={12} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                    Thời lượng đọc
                  </dt>
                  <dd>{avgHoursText || detail?.lengthLabel || previewItem?.lengthLabel}</dd>

                  <dt>Nền tảng (Platforms)</dt>
                  <dd>{(detail?.platforms ?? previewItem?.platforms ?? []).join(' · ') || '—'}</dd>

                  <dt>
                    <Globe size={12} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                    Ngôn ngữ hỗ trợ
                  </dt>
                  <dd>
                    {detail?.languages.length ? (
                      <span className="play-lang-list">
                        {detail.languages.map((l) => (
                          <span key={l} className={'play-lang-pill ' + (l === 'VI' ? 'is-vi' : '')}>
                            {l}
                          </span>
                        ))}
                      </span>
                    ) : (
                      detail?.olang || '—'
                    )}
                  </dd>

                  {detail?.minAge !== null && detail?.minAge !== undefined && (
                    <>
                      <dt>Độ tuổi khuyến nghị</dt>
                      <dd>{detail.minAge === 0 ? 'All Ages' : `${detail.minAge}+`}</dd>
                    </>
                  )}

                  {detail?.freeware && (
                    <>
                      <dt>Hình thức</dt>
                      <dd>Freeware / Miễn phí</dd>
                    </>
                  )}
                </dl>
              </section>

              {/* Key Staff */}
              {detail && detail.staff.length > 0 && (
                <section className="play-detail-card">
                  <h3>
                    <Users size={16} strokeWidth={1.5} /> Đội ngũ sản xuất (Staff)
                  </h3>
                  <div className="play-staff-list">
                    {detail.staff.map((st, idx) => (
                      <div key={`${st.name}-${st.role}-${idx}`} className="play-staff-row">
                        <div>
                          <strong>{st.name}</strong>
                          {st.original && <small> ({st.original})</small>}
                        </div>
                        <span className="play-staff-role">{st.note ? `${st.role} · ${st.note}` : st.role}</span>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* Relations */}
              {detail && detail.relations.length > 0 && (
                <section className="play-detail-card">
                  <h3>Tác phẩm liên quan (Relations)</h3>
                  <div className="play-relations-list">
                    {detail.relations.map((rel) => (
                      <button
                        key={`${rel.id}-${rel.relation}`}
                        type="button"
                        className="play-relation-row"
                        onClick={() => onOpenRelatedVn(rel.id)}
                      >
                        <span className="play-relation-badge">{rel.relation}</span>
                        <strong>{rel.title}</strong>
                      </button>
                    ))}
                  </div>
                </section>
              )}

              {/* Official Releases */}
              {detail && detail.releases.length > 0 && (
                <section className="play-detail-card">
                  <h3>Bản phát hành chính thức ({detail.releases.length})</h3>
                  <div className="play-releases-list">
                    {detail.releases.slice(0, 6).map((rel) => (
                      <div key={rel.id} className="play-release-row">
                        <div>
                          <strong>{rel.title}</strong>
                          <small>
                            {rel.released ?? '—'} · {rel.platforms.join(', ')}
                            {rel.languages.length ? ` · [${rel.languages.join('/').toUpperCase()}]` : ''}
                            {rel.publishers.length ? ` · ${rel.publishers.join(', ')}` : ''}
                          </small>
                        </div>
                        {rel.storeUrl && (
                          <a href={rel.storeUrl} target="_blank" rel="noopener noreferrer" title="Mở liên kết cửa hàng">
                            <ExternalLink size={13} />
                          </a>
                        )}
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* Detailed VNDB Tags */}
              {detail && detail.tags.length > 0 && (
                <section className="play-detail-card">
                  <div className="play-detail-card-head">
                    <h3>Tags chi tiết ({visibleTags.length})</h3>
                    {spoilerTagCount > 0 && (
                      <button
                        type="button"
                        className="quiet"
                        style={{ padding: '4px 8px', fontSize: 10.5 }}
                        onClick={() => setShowSpoilerTags((v) => !v)}
                      >
                        {showSpoilerTags ? 'Ẩn tag spoiler' : `+${spoilerTagCount} spoiler`}
                      </button>
                    )}
                  </div>
                  <div className="play-card-tags">
                    {visibleTags.map((t) => (
                      <span
                        key={t.name}
                        className={'tag ' + (t.spoiler > 0 ? 'tag-spoiler' : 'tag-theme')}
                        title={`VNDB tag rating: ${t.rating}/3`}
                      >
                        {t.name}
                      </span>
                    ))}
                  </div>
                </section>
              )}

              {/* Appears in Real Niche Collections */}
              {containingCollections.length > 0 && (
                <section className="play-detail-card">
                  <h3>
                    <Layers size={15} strokeWidth={1.5} /> Nằm trong Niche Collections
                  </h3>
                  <div className="play-appears-pills">
                    {containingCollections.map((col) => (
                      <button
                        key={col.id}
                        type="button"
                        className="play-collection-pill"
                        onClick={() => {
                          onSelectCollection(col.id);
                          onClose();
                        }}
                      >
                        <strong>{col.title}</strong>
                        <span>
                          {col.itemIds.length} VN · {col.curator}
                        </span>
                      </button>
                    ))}
                  </div>
                </section>
              )}

              {/* External Links */}
              {detail && detail.extlinks.length > 0 && (
                <section className="play-detail-card">
                  <h3>Liên kết ngoài</h3>
                  <div className="play-extlinks-list">
                    {detail.extlinks.map((l) => (
                      <a key={l.url} href={l.url} target="_blank" rel="noopener noreferrer">
                        {l.label} <ExternalLink size={11} />
                      </a>
                    ))}
                  </div>
                </section>
              )}
            </aside>
          </div>
        </div>

        {/* Fullscreen Screenshot Lightbox with Prev / Next */}
        <AnimatePresence>
          {lightboxOpen && activeShot && (
            <motion.div
              className="play-detail-lightbox"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setLightboxOpen(false)}
            >
              <button
                type="button"
                className="play-lightbox-close"
                onClick={() => setLightboxOpen(false)}
                aria-label="Đóng phóng to"
              >
                <X size={18} />
              </button>
              {gallery.length > 1 && (
                <>
                  <button
                    type="button"
                    className="play-gallery-nav prev"
                    onClick={(e) => {
                      e.stopPropagation();
                      goPrevShot();
                    }}
                    aria-label="Ảnh trước"
                  >
                    <ChevronLeft size={28} />
                  </button>
                  <button
                    type="button"
                    className="play-gallery-nav next"
                    onClick={(e) => {
                      e.stopPropagation();
                      goNextShot();
                    }}
                    aria-label="Ảnh tiếp theo"
                  >
                    <ChevronRight size={28} />
                  </button>
                </>
              )}
              <img
                src={activeShot.url}
                alt={`${title} screenshot full ${shotIdx + 1}`}
                onClick={(e) => e.stopPropagation()}
              />
              <span className="play-lightbox-caption">
                {title} · {shotIdx + 1} / {gallery.length}
              </span>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.article>
    </motion.div>
  );
}
