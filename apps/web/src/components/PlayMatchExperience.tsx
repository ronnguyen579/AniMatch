import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { toast } from 'sonner';
import {
  BookmarkPlus,
  Check,
  ChevronLeft,
  ChevronRight,
  Compass,
  Download,
  ExternalLink,
  Film,
  FolderPlus,
  Gamepad2,
  Heart,
  Info,
  Layers,
  Pin,
  PinOff,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  ThumbsUp,
  Trash2,
  X,
} from 'lucide-react';
import {
  DEFAULT_PLAY_TUNING,
  scorePlayInteractive,
  type PlayAction,
  type PlayBridgeResponse,
  type PlayInteractiveTuning,
  type PlayLengthBucket,
  type PlayNicheCollection,
  type PlayVnItem,
} from '@animatch/shared';
import { InlineConceptProgress } from './ConceptProgressBar';
import { PlayVnDetailModal } from './PlayVnDetailModal';

type PlayTrailerPayload = {
  id: string;
  title: string;
  trailerYoutubeId: string | null;
  trailerEmbedUrl: string | null;
  trailerSearchUrl: string;
  source: 'youtube-api' | 'youtube-search' | 'cache' | 'unavailable';
};

type VndbUserLabel = {
  id: number;
  label: string;
  count: number;
};

const POPULARITY_LABELS: Record<PlayVnItem['popularityTier'], string> = {
  mainstream: 'MAINSTREAM CLASSIC',
  cult: 'CULT FAVORITE',
  niche: 'DEEP NICHE GEM',
};

const LENGTH_BUCKETS: Array<{ id: PlayLengthBucket; label: string }> = [
  { id: 'any', label: 'Tất cả thời lượng' },
  { id: 'short', label: 'Ngắn (<10h)' },
  { id: 'medium', label: 'Vừa (10–30h)' },
  { id: 'long', label: 'Dài (30h+)' },
];

const PAGE_STEP = 24;

export function PlayMatchExperience({
  apiFetch,
}: {
  apiFetch: <T>(path: string, opt?: RequestInit) => Promise<T>;
}) {
  const [data, setData] = useState<PlayBridgeResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncingDb, setSyncingDb] = useState(false);
  const [busy, setBusy] = useState(false);

  // Steam-style Interactive Recommender tuning state (0ms live re-rank)
  const [tuning, setTuning] = useState<PlayInteractiveTuning>(DEFAULT_PLAY_TUNING);
  const [genreFilter, setGenreFilter] = useState<string>('');
  const [originFilter, setOriginFilter] = useState<'all' | 'vi' | 'indie'>('all');
  const [visibleCount, setVisibleCount] = useState(PAGE_STEP);

  // Spotlight Hero + Detail Dossier Modal state
  const [spotlightId, setSpotlightId] = useState<string | null>(null);
  const [detailVnId, setDetailVnId] = useState<string | null>(null);
  const [activeShotIdx, setActiveShotIdx] = useState(0);
  const [showTrailer, setShowTrailer] = useState(false);

  // Trailer cache per VN
  const [trailerCache, setTrailerCache] = useState<Record<string, PlayTrailerPayload>>({});
  const [trailerLoading, setTrailerLoading] = useState(false);

  // Real Niche Collection creator & shelf picker
  const [createShelfOpen, setCreateShelfOpen] = useState(false);
  const [shelfTitle, setShelfTitle] = useState('');
  const [shelfDesc, setShelfDesc] = useState('');
  const [shelfTagsRaw, setShelfTagsRaw] = useState('');
  const [shelfPickIds, setShelfPickIds] = useState<string[]>([]);
  const [shelfSearch, setShelfSearch] = useState('');
  const [shelfSubmitting, setShelfSubmitting] = useState(false);
  const [shelfMenuVnId, setShelfMenuVnId] = useState<string | null>(null);

  // Import Real Public VNDB User Shelf modal
  const [importVndbOpen, setImportVndbOpen] = useState(false);
  const [vndbUserInput, setVndbUserInput] = useState('');
  const [vndbLabels, setVndbLabels] = useState<VndbUserLabel[]>([]);
  const [vndbLookupBusy, setVndbLookupBusy] = useState(false);
  const [vndbImportingId, setVndbImportingId] = useState<number | null>(null);

  // Active sub-view filter: 'discover' | 'shelves' | 'saved'
  const [subTab, setSubTab] = useState<'discover' | 'shelves' | 'saved'>('discover');
  const [searchQuery, setSearchQuery] = useState('');

  const spotlightRef = useRef<HTMLDivElement | null>(null);

  const load = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      try {
        const res = await apiFetch<PlayBridgeResponse>('/api/musubi/play');
        setData(res);
      } catch (e) {
        toast.error(String(e));
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [apiFetch]
  );

  useEffect(() => {
    void load(false);
  }, [load]);

  const savedById = useMemo(() => {
    const m = new Map<string, PlayAction>();
    for (const s of data?.saved ?? []) m.set(s.id, s.action);
    return m;
  }, [data?.saved]);

  const topCatalogGenres = useMemo(() => {
    const counts = new Map<string, number>();
    for (const it of data?.allItems ?? []) {
      for (const g of it.genres ?? []) counts.set(g, (counts.get(g) ?? 0) + 1);
    }
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 12)
      .map(([name, count]) => ({ name, count }));
  }, [data?.allItems]);

  const interactive = useMemo(() => {
    if (!data) return { items: [] as PlayVnItem[], collections: [] as PlayNicheCollection[] };
    const tagWeights: Record<string, number> = {};
    for (const ax of data.radar?.genres ?? []) tagWeights[ax.name] = ax.score;
    const lenWeights: Record<string, number> = {};
    for (const ax of data.radar?.lengths ?? []) lenWeights[ax.name] = ax.score;
    const savedPositiveIds = (data.saved ?? []).map((s) => s.id);
    const result = scorePlayInteractive(
      data.allItems ?? [],
      data.collections ?? [],
      {
        topGenres: data.dna?.topGenres ?? [],
        topThemes: data.dna?.topThemes ?? [],
        savedPositiveIds,
        feedbackTagWeights: tagWeights,
        feedbackLengthWeights: lenWeights,
      },
      tuning
    );
    const q = searchQuery.trim().toLowerCase();
    const items = result.items.filter((it) => {
      if (genreFilter && !it.genres.includes(genreFilter) && !it.themes.includes(genreFilter)) return false;
      if (originFilter === 'vi' && !it.hasVietnamese) return false;
      if (originFilter === 'indie' && (!it.olang || it.olang === 'ja')) return false;
      if (q) {
        const hit =
          it.title.toLowerCase().includes(q) ||
          (it.titleOriginal ?? '').toLowerCase().includes(q) ||
          (it.developers ?? []).some((d) => d.toLowerCase().includes(q)) ||
          it.genres.some((g) => g.toLowerCase().includes(q)) ||
          it.themes.some((t) => t.toLowerCase().includes(q));
        if (!hit) return false;
      }
      return true;
    });
    return { items, collections: result.collections };
  }, [data, tuning, searchQuery, genreFilter, originFilter]);

  useEffect(() => {
    setVisibleCount(PAGE_STEP);
  }, [tuning, searchQuery, genreFilter, originFilter]);

  const itemById = useMemo(() => {
    const m = new Map<string, PlayVnItem>();
    for (const it of interactive.items) m.set(it.id, it);
    for (const it of data?.allItems ?? []) if (!m.has(it.id)) m.set(it.id, it);
    return m;
  }, [interactive.items, data?.allItems]);

  const spotlight: PlayVnItem | null = useMemo(() => {
    if (spotlightId && itemById.has(spotlightId)) return itemById.get(spotlightId) ?? null;
    return interactive.items[0] ?? data?.allItems?.[0] ?? null;
  }, [spotlightId, itemById, interactive.items, data?.allItems]);

  const shelfPickerPool = useMemo(() => {
    const q = shelfSearch.trim().toLowerCase();
    const list = data?.allItems ?? [];
    if (!q) return list.slice(0, 40);
    return list
      .filter((x) => x.title.toLowerCase().includes(q) || (x.genres ?? []).some((g) => g.toLowerCase().includes(q)))
      .slice(0, 40);
  }, [data?.allItems, shelfSearch]);

  useEffect(() => {
    setActiveShotIdx(0);
    setShowTrailer(false);
  }, [spotlight?.id]);

  const openTrailer = useCallback(async () => {
    if (!spotlight) return;
    setShowTrailer(true);
    if (spotlight.trailerEmbedUrl || trailerCache[spotlight.id]) return;
    setTrailerLoading(true);
    try {
      const params = new URLSearchParams({ id: spotlight.id, title: spotlight.title });
      if (spotlight.year) params.set('year', String(spotlight.year));
      const res = await apiFetch<PlayTrailerPayload>(`/api/musubi/play/trailer?${params.toString()}`);
      setTrailerCache((prev) => ({ ...prev, [spotlight.id]: res }));
    } catch {
      // Fallback link inside frame
    } finally {
      setTrailerLoading(false);
    }
  }, [apiFetch, spotlight, trailerCache]);

  const handleFeedback = useCallback(
    async (vn: PlayVnItem, action: PlayAction) => {
      setBusy(true);
      try {
        await apiFetch('/api/musubi/play/feedback', {
          method: 'POST',
          body: JSON.stringify({
            itemId: vn.id,
            action,
            title: vn.title,
            tags: [...vn.genres, ...vn.themes].slice(0, 6),
            meta: { lengthLabel: vn.lengthLabel },
          }),
        });
        toast.success(
          action === 'want'
            ? `Đã thêm "${vn.title}" vào Wishlist PlayMatch`
            : action === 'played'
              ? `Đã đánh dấu Đã chơi "${vn.title}" — cập nhật gợi ý chéo`
              : `Đã ẩn bớt "${vn.title}"`
        );
        await load(true);
      } catch (e) {
        toast.error(String(e));
      } finally {
        setBusy(false);
      }
    },
    [apiFetch, load]
  );

  const toggleSeed = useCallback((vn: PlayVnItem) => {
    setTuning((prev) => {
      const exists = prev.seedIds.includes(vn.id);
      if (exists) {
        return { ...prev, seedIds: prev.seedIds.filter((x) => x !== vn.id) };
      }
      const next = [...prev.seedIds, vn.id].slice(-3);
      toast.info(`Đã ghim "${vn.title}" làm mỏ neo — danh sách tự điều chỉnh tức thì`);
      return { ...prev, seedIds: next };
    });
  }, []);

  const openDetailModal = useCallback((vnId: string) => {
    setSpotlightId(vnId);
    setDetailVnId(vnId);
  }, []);

  const syncDeepVndb = async () => {
    setSyncingDb(true);
    try {
      const res = await apiFetch<{ ok: boolean; synced: number; withStoreLinks: number }>('/api/musubi/play/sync', {
        method: 'POST',
        body: '{}',
      });
      toast.success(`Đã đồng bộ ${res.synced} Visual Novel thật từ VNDB (${res.withStoreLinks} có link Steam/itch.io).`);
      await load(true);
    } catch (e) {
      toast.error(String(e));
    } finally {
      setSyncingDb(false);
    }
  };

  const createNicheShelf = async (e: React.FormEvent) => {
    e.preventDefault();
    if (shelfTitle.trim().length < 2) {
      toast.error('Tên bộ sưu tập cần tối thiểu 2 ký tự.');
      return;
    }
    setShelfSubmitting(true);
    try {
      const nicheTags = shelfTagsRaw
        .split(/[,·|]/)
        .map((x) => x.trim())
        .filter(Boolean)
        .slice(0, 6);
      const initialIds = shelfPickIds.length > 0 ? shelfPickIds : spotlight ? [spotlight.id] : [];
      const res = await apiFetch<{ ok: boolean; collection: PlayNicheCollection }>('/api/musubi/play/collections', {
        method: 'POST',
        body: JSON.stringify({
          title: shelfTitle.trim(),
          description: shelfDesc.trim(),
          nicheTags,
          itemIds: initialIds,
        }),
      });
      setData((prev) => (prev ? { ...prev, collections: [res.collection, ...prev.collections] } : prev));
      setShelfTitle('');
      setShelfDesc('');
      setShelfTagsRaw('');
      setShelfPickIds([]);
      setShelfSearch('');
      setCreateShelfOpen(false);
      toast.success(`Đã tạo bộ sưu tập niche "${res.collection.title}" — lưu thật vào PostgreSQL!`);
    } catch (err) {
      toast.error(String(err));
    } finally {
      setShelfSubmitting(false);
    }
  };

  const lookupVndbUser = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = vndbUserInput.trim().toLowerCase();
    if (!/^u\d+$/.test(clean)) {
      toast.error('Nhập đúng mã tài khoản VNDB, ví dụ: u168719 hoặc u2');
      return;
    }
    setVndbLookupBusy(true);
    setVndbLabels([]);
    try {
      const res = await apiFetch<{ userId: string; labels: VndbUserLabel[] }>(
        `/api/musubi/play/vndb-user/${encodeURIComponent(clean)}/labels`
      );
      setVndbLabels(res.labels);
      if (res.labels.length === 0) {
        toast.info(`Tài khoản VNDB ${clean} không có danh sách công khai nào.`);
      }
    } catch (err) {
      toast.error(String(err));
    } finally {
      setVndbLookupBusy(false);
    }
  };

  const importVndbShelf = async (label: VndbUserLabel) => {
    const clean = vndbUserInput.trim().toLowerCase();
    setVndbImportingId(label.id);
    try {
      const res = await apiFetch<{ ok: boolean; importedVns: number; collection: PlayNicheCollection }>(
        '/api/musubi/play/collections/import-vndb',
        {
          method: 'POST',
          body: JSON.stringify({
            userId: clean,
            labelId: label.id,
            labelName: label.label,
          }),
        }
      );
      toast.success(`Đã nhập danh sách thật "${res.collection.title}" (${res.collection.itemIds.length} VN) từ VNDB!`);
      setImportVndbOpen(false);
      await load(true);
    } catch (err) {
      toast.error(String(err));
    } finally {
      setVndbImportingId(null);
    }
  };

  const toggleItemInShelf = async (collectionId: string, vnId: string) => {
    try {
      const res = await apiFetch<{ ok: boolean; added: boolean; collection: PlayNicheCollection }>(
        `/api/musubi/play/collections/${encodeURIComponent(collectionId)}/items`,
        {
          method: 'POST',
          body: JSON.stringify({ vnId, mode: 'toggle' }),
        }
      );
      setData((prev) =>
        prev
          ? {
              ...prev,
              collections: prev.collections.map((c) => (c.id === collectionId ? res.collection : c)),
            }
          : prev
      );
      toast.success(res.added ? `Đã thêm vào "${res.collection.title}"` : `Đã gỡ khỏi "${res.collection.title}"`);
    } catch (err) {
      toast.error(String(err));
    }
  };

  const deleteShelf = async (collectionId: string) => {
    try {
      await apiFetch(`/api/musubi/play/collections/${encodeURIComponent(collectionId)}`, { method: 'DELETE' });
      setData((prev) =>
        prev ? { ...prev, collections: prev.collections.filter((c) => c.id !== collectionId) } : prev
      );
      setTuning((prev) => (prev.collectionId === collectionId ? { ...prev, collectionId: null } : prev));
      toast.info('Đã xóa bộ sưu tập niche');
    } catch (err) {
      toast.error(String(err));
    }
  };

  if (loading) {
    return (
      <div className="musubi-loading">
        <Compass size={22} strokeWidth={1.5} className="spin-slow" />
        <InlineConceptProgress
          gerund="Weaving"
          caption="Đang tải cơ sở dữ liệu Visual Novel thật từ PostgreSQL & VNDB…"
        />
      </div>
    );
  }

  const userOwnedShelves = interactive.collections.filter((c) => c.isUserOwned);
  const spotlightCollections = spotlight
    ? interactive.collections.filter((c) => c.itemIds.includes(spotlight.id))
    : [];
  const activeCollectionObj = tuning.collectionId
    ? interactive.collections.find((c) => c.id === tuning.collectionId) ?? null
    : null;

  const spotlightGallery = spotlight
    ? (() => {
        const list: Array<{ url: string; thumbnail: string }> = [];
        for (const s of spotlight.screenshots) {
          if (s.url && !list.some((x) => x.url === s.url)) list.push(s);
        }
        if (list.length === 0 && spotlight.heroImageUrl) {
          list.push({ url: spotlight.heroImageUrl, thumbnail: spotlight.heroImageUrl });
        }
        return list;
      })()
    : [];

  const activeHeroUrl = spotlightGallery[activeShotIdx]?.url || spotlight?.heroImageUrl || spotlight?.imageUrl || '';
  const activeTrailer = spotlight ? trailerCache[spotlight.id] : undefined;
  const activeTrailerEmbed = spotlight?.trailerEmbedUrl || activeTrailer?.trailerEmbedUrl || null;

  const crossRecommendedItems = interactive.items
    .filter((it) => it.crossCollectionBoost && it.id !== spotlight?.id)
    .slice(0, 6);

  const displayedGridItems = interactive.items.slice(0, visibleCount);
  const remainingCount = Math.max(0, interactive.items.length - displayedGridItems.length);

  const isDefaultTuning =
    tuning.nicheLevel === DEFAULT_PLAY_TUNING.nicheLevel &&
    tuning.recencyLevel === DEFAULT_PLAY_TUNING.recencyLevel &&
    tuning.lengthBucket === DEFAULT_PLAY_TUNING.lengthBucket &&
    tuning.dnaWeight === DEFAULT_PLAY_TUNING.dnaWeight &&
    tuning.seedIds.length === 0 &&
    tuning.collectionId === null &&
    !genreFilter &&
    originFilter === 'all' &&
    !searchQuery.trim();

  return (
    <div className="play-interactive-shell">
      {/* Top Sub-Navigation & Real Database Telemetry */}
      <div className="play-topbar">
        <div className="play-subtabs" role="tablist" aria-label="PlayMatch views">
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'discover'}
            className={'play-subtab ' + (subTab === 'discover' ? 'active' : '')}
            onClick={() => setSubTab('discover')}
          >
            <SlidersHorizontal size={14} strokeWidth={1.5} /> Interactive Recommender ({interactive.items.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'shelves'}
            className={'play-subtab ' + (subTab === 'shelves' ? 'active' : '')}
            onClick={() => setSubTab('shelves')}
          >
            <Layers size={14} strokeWidth={1.5} /> Niche Collections thật ({interactive.collections.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'saved'}
            className={'play-subtab ' + (subTab === 'saved' ? 'active' : '')}
            onClick={() => setSubTab('saved')}
          >
            <Heart size={14} strokeWidth={1.5} /> Thư viện VN ({data?.saved.length ?? 0})
          </button>
        </div>
        <div className="play-topbar-actions">
          <button type="button" className="quiet" disabled={syncingDb} onClick={() => void syncDeepVndb()}>
            <RefreshCw size={13} strokeWidth={1.5} className={syncingDb ? 'spin-slow' : ''} />
            {syncingDb ? 'Weaving VNDB…' : 'Đồng bộ sâu VNDB'}
          </button>
          <button type="button" className="quiet" onClick={() => setImportVndbOpen(true)}>
            <Download size={14} strokeWidth={1.5} /> Nhập Shelf VNDB
          </button>
          <button
            type="button"
            className="quiet"
            onClick={() => {
              if (spotlight && !shelfPickIds.includes(spotlight.id)) {
                setShelfPickIds([spotlight.id]);
              }
              setCreateShelfOpen(true);
            }}
          >
            <FolderPlus size={14} strokeWidth={1.5} /> Tạo Niche Shelf
          </button>
        </div>
      </div>

      {/* Real Catalog Telemetry Strip */}
      {data?.catalogStats && data.catalogStats.totalCount > 0 && (
        <div className="play-db-telemetry">
          <span className="mono">
            DB THẬT ({data.source.toUpperCase()}): <b>{data.catalogStats.totalCount}</b> VISUAL NOVELS
          </span>
          <span>
            {data.catalogStats.mainstreamCount} Mainstream · {data.catalogStats.cultCount} Cult ·{' '}
            {data.catalogStats.nicheCount} Deep Niche · {data.catalogStats.indieNonJpCount} Non-JP / OELVN ·{' '}
            {data.catalogStats.vietnameseCount} Có bản dịch Việt
          </span>
        </div>
      )}

      {data?.warning && <div className="musubi-warning">{data.warning}</div>}

      {/* ===================================================================
          1. WIDESCREEN 16:9 HERO SPOTLIGHT STAGE (with Prev/Next CG & Open Dossier)
         =================================================================== */}
      {subTab === 'discover' && spotlight && (
        <section className="play-hero-stage" ref={spotlightRef}>
          <div className="play-hero-canvas">
            {showTrailer ? (
              <div className="play-hero-trailer-wrap">
                {trailerLoading && !activeTrailerEmbed ? (
                  <div className="play-hero-trailer-fallback">
                    <InlineConceptProgress gerund="Tracing" caption="Đang tìm Official Trailer / OP trên YouTube…" compact />
                  </div>
                ) : activeTrailerEmbed ? (
                  <iframe
                    src={activeTrailerEmbed}
                    title={`${spotlight.title} official trailer`}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                  />
                ) : (
                  <div className="play-hero-trailer-fallback">
                    <Film size={28} strokeWidth={1.3} />
                    <p>Chưa nhúng được trailer tự động cho tác phẩm này.</p>
                    <a
                      href={spotlight.trailerSearchUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="primary"
                    >
                      Mở Trailer trên YouTube <ExternalLink size={13} strokeWidth={1.5} />
                    </a>
                  </div>
                )}
                <button type="button" className="play-hero-close-trailer" onClick={() => setShowTrailer(false)}>
                  <X size={14} strokeWidth={1.6} /> Quay lại CG 16:9
                </button>
              </div>
            ) : (
              <>
                {activeHeroUrl ? (
                  <motion.img
                    key={`${spotlight.id}-${activeShotIdx}`}
                    src={activeHeroUrl}
                    alt={`${spotlight.title} landscape CG`}
                    className="play-hero-img"
                    initial={{ opacity: 0.35, scale: 1.015 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
                  />
                ) : (
                  <div className="play-hero-fallback">
                    <Gamepad2 size={54} strokeWidth={1.15} />
                  </div>
                )}
                <div className="play-hero-scrim" />

                {/* Hero Gallery Prev / Next Arrows */}
                {spotlightGallery.length > 1 && (
                  <>
                    <button
                      type="button"
                      className="play-gallery-nav prev"
                      aria-label="CG trước"
                      onClick={() => setActiveShotIdx((i) => (i - 1 + spotlightGallery.length) % spotlightGallery.length)}
                    >
                      <ChevronLeft size={22} strokeWidth={1.6} />
                    </button>
                    <button
                      type="button"
                      className="play-gallery-nav next"
                      aria-label="CG tiếp theo"
                      onClick={() => setActiveShotIdx((i) => (i + 1) % spotlightGallery.length)}
                    >
                      <ChevronRight size={22} strokeWidth={1.6} />
                    </button>
                  </>
                )}

                {/* Top Telemetry Badges */}
                <div className="play-hero-top-row">
                  <div className="play-hero-badges-left">
                    <span className="play-badge-match">{spotlight.matchScore}% MATCH</span>
                    <span className={`play-badge-tier tier-${spotlight.popularityTier}`}>
                      {POPULARITY_LABELS[spotlight.popularityTier]}
                    </span>
                    <span className="play-badge-meta">
                      {spotlight.lengthLabel} · {spotlight.year ?? '—'}
                    </span>
                    {spotlight.hasVietnamese && <span className="play-badge-sentiment">VIETSUB / VI</span>}
                  </div>
                  <div className="play-hero-badges-right">
                    {spotlight.score !== null && (
                      <span className="play-badge-score">★ {spotlight.score.toFixed(2)} / 10</span>
                    )}
                    {spotlight.reviewSummary.positiveRatio !== null && (
                      <span className="play-badge-sentiment">
                        <ThumbsUp size={11} strokeWidth={1.8} /> {spotlight.reviewSummary.positiveRatio}% (
                        {spotlight.reviewSummary.totalCount} rev)
                      </span>
                    )}
                  </div>
                </div>

                {/* Bottom Overlay Info & Actions */}
                <div className="play-hero-bottom">
                  <div className="play-hero-copy">
                    <div className="play-hero-eyebrow">
                      <span>{spotlight.platforms.join(' · ')}</span>
                      <span>{spotlight.voteCount.toLocaleString()} VNDB VOTES</span>
                      {spotlight.developers && spotlight.developers.length > 0 && (
                        <span>{spotlight.developers.join(', ')}</span>
                      )}
                      {spotlight.crossCollectionBoost && (
                        <span className="play-cross-pill">
                          <Sparkles size={11} strokeWidth={1.6} /> Gợi ý chéo: {spotlight.crossCollectionBoost.viaCollections[0]}
                        </span>
                      )}
                    </div>
                    <h2
                      className="play-hero-title play-hero-title-clickable"
                      onClick={() => openDetailModal(spotlight.id)}
                      title="Bấm để xem chi tiết, cấu hình & reviews"
                    >
                      {spotlight.title}
                    </h2>
                    {spotlight.titleOriginal && spotlight.titleOriginal !== spotlight.title && (
                      <p className="play-hero-subtitle">{spotlight.titleOriginal}</p>
                    )}
                    <p className="play-hero-hook">“{spotlight.hook}”</p>
                    <div className="play-hero-tags">
                      {spotlight.genres.map((g) => (
                        <span key={g} className="tag">
                          {g}
                        </span>
                      ))}
                      {spotlight.themes.slice(0, 5).map((t) => (
                        <span key={t} className="tag tag-theme">
                          {t}
                        </span>
                      ))}
                    </div>
                    <p className="play-hero-explain">{spotlight.explanation}</p>
                  </div>

                  <div className="play-hero-actions">
                    <button
                      type="button"
                      className="primary"
                      onClick={() => openDetailModal(spotlight.id)}
                    >
                      <Info size={15} strokeWidth={1.6} /> Chi tiết, Cấu hình &amp; Reviews
                    </button>
                    <button
                      type="button"
                      className={'quiet ' + (savedById.get(spotlight.id) === 'want' ? 'is-active' : '')}
                      disabled={busy}
                      onClick={() => void handleFeedback(spotlight, 'want')}
                    >
                      <BookmarkPlus size={14} strokeWidth={1.5} />
                      {savedById.get(spotlight.id) === 'want' ? 'Trong Wishlist' : 'Wishlist'}
                    </button>
                    <button
                      type="button"
                      className={'quiet ' + (savedById.get(spotlight.id) === 'played' ? 'is-active' : '')}
                      disabled={busy}
                      onClick={() => void handleFeedback(spotlight, 'played')}
                    >
                      <Check size={14} strokeWidth={1.5} />
                      {savedById.get(spotlight.id) === 'played' ? 'Đã chơi' : 'Đã chơi'}
                    </button>
                    <button
                      type="button"
                      className={'quiet ' + (tuning.seedIds.includes(spotlight.id) ? 'is-pinned' : '')}
                      onClick={() => toggleSeed(spotlight)}
                    >
                      {tuning.seedIds.includes(spotlight.id) ? (
                        <>
                          <PinOff size={14} strokeWidth={1.5} /> Bỏ ghim
                        </>
                      ) : (
                        <>
                          <Pin size={14} strokeWidth={1.5} /> Ghim mẫu
                        </>
                      )}
                    </button>
                    <button type="button" className="quiet" onClick={() => void openTrailer()}>
                      <Play size={14} strokeWidth={1.5} /> Trailer
                    </button>
                    <div className="play-shelf-popover-anchor">
                      <button
                        type="button"
                        className="quiet"
                        onClick={() => setShelfMenuVnId((cur) => (cur === spotlight.id ? null : spotlight.id))}
                      >
                        <Plus size={14} strokeWidth={1.5} /> Shelf
                      </button>
                      {shelfMenuVnId === spotlight.id && (
                        <div className="play-shelf-popover">
                          <div className="play-shelf-popover-head">
                            <span>Bộ sưu tập niche của bạn</span>
                            <button type="button" onClick={() => setShelfMenuVnId(null)} aria-label="Đóng">
                              <X size={13} />
                            </button>
                          </div>
                          {userOwnedShelves.length === 0 ? (
                            <p className="muted" style={{ fontSize: 12, margin: '6px 0 8px' }}>
                              Bạn chưa có bộ sưu tập niche nào.
                            </p>
                          ) : (
                            <div className="play-shelf-popover-list">
                              {userOwnedShelves.map((col) => {
                                const has = col.itemIds.includes(spotlight.id);
                                return (
                                  <button
                                    key={col.id}
                                    type="button"
                                    className={'play-shelf-popover-item ' + (has ? 'is-in' : '')}
                                    onClick={() => void toggleItemInShelf(col.id, spotlight.id)}
                                  >
                                    <span>{col.title}</span>
                                    {has ? <Check size={13} /> : <Plus size={13} />}
                                  </button>
                                );
                              })}
                            </div>
                          )}
                          <button
                            type="button"
                            className="quiet play-shelf-popover-create"
                            onClick={() => {
                              setShelfMenuVnId(null);
                              setShelfPickIds([spotlight.id]);
                              setCreateShelfOpen(true);
                            }}
                          >
                            <FolderPlus size={13} /> Tạo bộ sưu tập mới với game này
                          </button>
                        </div>
                      )}
                    </div>
                    <div className="play-hero-ext-links">
                      <a href={spotlight.vndbUrl} target="_blank" rel="noopener noreferrer">
                        VNDB <ExternalLink size={12} strokeWidth={1.5} />
                      </a>
                      {spotlight.storeUrl && (
                        <a href={spotlight.storeUrl} target="_blank" rel="noopener noreferrer">
                          Store <ExternalLink size={12} strokeWidth={1.5} />
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>

          {/* 16:9 CG Screenshot Filmstrip + Real Collections Strip */}
          {(spotlightGallery.length > 1 || spotlightCollections.length > 0) && (
            <div className="play-hero-footer-strip">
              {spotlightGallery.length > 1 && (
                <div className="play-cg-filmstrip" aria-label="Chọn ảnh CG màn hình ngang">
                  {spotlightGallery.map((shot, idx) => (
                    <button
                      key={shot.url}
                      type="button"
                      className={'play-cg-thumb ' + (!showTrailer && activeShotIdx === idx ? 'active' : '')}
                      onClick={() => {
                        setShowTrailer(false);
                        setActiveShotIdx(idx);
                      }}
                    >
                      <img src={shot.thumbnail || shot.url} alt={`${spotlight.title} CG ${idx + 1}`} loading="lazy" />
                    </button>
                  ))}
                </div>
              )}

              {spotlightCollections.length > 0 && (
                <div className="play-appears-in">
                  <span className="play-appears-label">
                    <Layers size={12} strokeWidth={1.5} /> Nằm trong bộ sưu tập cộng đồng thật:
                  </span>
                  <div className="play-appears-pills">
                    {spotlightCollections.map((col) => (
                      <button
                        key={col.id}
                        type="button"
                        className={'play-collection-pill ' + (tuning.collectionId === col.id ? 'active' : '')}
                        onClick={() =>
                          setTuning((prev) => ({
                            ...prev,
                            collectionId: prev.collectionId === col.id ? null : col.id,
                          }))
                        }
                        title={`${col.description} (${col.itemIds.length} VN)`}
                      >
                        <strong>{col.title}</strong>
                        <span>
                          {col.itemIds.length} VN · {col.curator}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* ===================================================================
          2. STEAM-STYLE INTERACTIVE RECOMMENDATION CONSOLE (Live Sliders + Genre Filters)
         =================================================================== */}
      {subTab === 'discover' && (
        <section className="play-steam-console" aria-label="Interactive Recommendation Controls">
          <div className="play-console-head">
            <div>
              <span className="kicker">STEAM INTERACTIVE RECOMMENDER</span>
              <h3>Điều chỉnh khẩu vị Visual Novel trực tiếp</h3>
            </div>
            <div className="play-console-head-right">
              <input
                type="search"
                className="play-search-input"
                placeholder="Tìm tên VN, studio, tag niche…"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              {!isDefaultTuning && (
                <button
                  type="button"
                  className="quiet"
                  onClick={() => {
                    setTuning(DEFAULT_PLAY_TUNING);
                    setGenreFilter('');
                    setOriginFilter('all');
                    setSearchQuery('');
                  }}
                >
                  <RotateCcw size={13} strokeWidth={1.5} /> Đặt lại
                </button>
              )}
            </div>
          </div>

          <div className="play-sliders-grid">
            <label className="play-slider-card">
              <div className="play-slider-meta">
                <span>POPULAR ↔ NICHE</span>
                <strong>
                  {tuning.nicheLevel <= 30
                    ? 'Popular Classics'
                    : tuning.nicheLevel >= 68
                      ? 'Deep Niche Gems'
                      : 'Cân bằng'}
                  <em>{tuning.nicheLevel}%</em>
                </strong>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={tuning.nicheLevel}
                onChange={(e) => setTuning((p) => ({ ...p, nicheLevel: Number(e.target.value) }))}
              />
              <div className="play-slider-ends">
                <span>Phổ biến</span>
                <span>Ẩn dật / Niche</span>
              </div>
            </label>

            <label className="play-slider-card">
              <div className="play-slider-meta">
                <span>CLASSIC ↔ RECENT</span>
                <strong>
                  {tuning.recencyLevel <= 30
                    ? 'Kinh điển (2000s)'
                    : tuning.recencyLevel >= 70
                      ? 'Hiện đại (2020+)'
                      : 'Đa thời kỳ'}
                  <em>{tuning.recencyLevel}%</em>
                </strong>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={tuning.recencyLevel}
                onChange={(e) => setTuning((p) => ({ ...p, recencyLevel: Number(e.target.value) }))}
              />
              <div className="play-slider-ends">
                <span>Kinh điển</span>
                <span>Mới phát hành</span>
              </div>
            </label>

            <label className="play-slider-card">
              <div className="play-slider-meta">
                <span>SHELVES &amp; VN ↔ ANIME DNA</span>
                <strong>
                  {tuning.dnaWeight <= 35
                    ? 'Ưu tiên Shelf & Seed'
                    : tuning.dnaWeight >= 72
                      ? 'Bám sát Anime DNA'
                      : 'Lai 50/50'}
                  <em>{tuning.dnaWeight}%</em>
                </strong>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={tuning.dnaWeight}
                onChange={(e) => setTuning((p) => ({ ...p, dnaWeight: Number(e.target.value) }))}
              />
              <div className="play-slider-ends">
                <span>Niche Shelves</span>
                <span>Anime DNA</span>
              </div>
            </label>
          </div>

          <div className="play-filter-strip">
            <div className="play-length-pills" role="group" aria-label="Lọc thời lượng">
              {LENGTH_BUCKETS.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  className={'chip mini ' + (tuning.lengthBucket === b.id ? 'picked' : '')}
                  onClick={() => setTuning((p) => ({ ...p, lengthBucket: b.id }))}
                >
                  {b.label}
                </button>
              ))}
              <button
                type="button"
                className={'chip mini ' + (originFilter === 'vi' ? 'picked' : '')}
                onClick={() => setOriginFilter((cur) => (cur === 'vi' ? 'all' : 'vi'))}
              >
                Có tiếng Việt ({data?.catalogStats?.vietnameseCount ?? 0})
              </button>
              <button
                type="button"
                className={'chip mini ' + (originFilter === 'indie' ? 'picked' : '')}
                onClick={() => setOriginFilter((cur) => (cur === 'indie' ? 'all' : 'indie'))}
              >
                OELVN / Non-JP ({data?.catalogStats?.indieNonJpCount ?? 0})
              </button>
            </div>

            {topCatalogGenres.length > 0 && (
              <div className="play-genre-pills" role="group" aria-label="Lọc thể loại Visual Novel">
                <button
                  type="button"
                  className={'chip mini ' + (!genreFilter ? 'picked' : '')}
                  onClick={() => setGenreFilter('')}
                >
                  Tất cả thể loại
                </button>
                {topCatalogGenres.map((g) => (
                  <button
                    key={g.name}
                    type="button"
                    className={'chip mini ' + (genreFilter === g.name ? 'picked' : '')}
                    onClick={() => setGenreFilter((cur) => (cur === g.name ? '' : g.name))}
                  >
                    {g.name} <em>{g.count}</em>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="play-console-bottom">
            <div className="play-seed-bar">
              {activeCollectionObj && (
                <span className="play-active-chip is-shelf">
                  <Layers size={12} /> Shelf: {activeCollectionObj.title}
                  <button
                    type="button"
                    aria-label="Bỏ lọc bộ sưu tập"
                    onClick={() => setTuning((p) => ({ ...p, collectionId: null }))}
                  >
                    <X size={12} />
                  </button>
                </span>
              )}
              {tuning.seedIds.length > 0 ? (
                tuning.seedIds.map((sid) => {
                  const seedItem = itemById.get(sid);
                  if (!seedItem) return null;
                  return (
                    <span key={sid} className="play-active-chip">
                      <Pin size={11} /> Vì bạn thích: {seedItem.title}
                      <button
                        type="button"
                        aria-label={`Bỏ ghim ${seedItem.title}`}
                        onClick={() => toggleSeed(seedItem)}
                      >
                        <X size={12} />
                      </button>
                    </span>
                  );
                })
              ) : (
                <span className="play-seed-hint">
                  Mẹo: Bấm vào bất kỳ thẻ game nào để xem <b>Chi tiết, Nhà phát hành, Cấu hình, Gallery CG &amp; Reviews thật</b>.
                </span>
              )}
            </div>
          </div>
        </section>
      )}

      {/* ===================================================================
          3. LANDSCAPE 16:9 DISCOVERY GRID (Click any card -> Full Detail Dossier)
         =================================================================== */}
      {subTab === 'discover' && (
        <section className="play-landscape-section">
          <div className="play-section-head">
            <div>
              <h3>
                {activeCollectionObj
                  ? `Bộ sưu tập: ${activeCollectionObj.title}`
                  : 'Gợi ý Visual Novel theo thời gian thực'}
              </h3>
              <p>
                {activeCollectionObj
                  ? `${activeCollectionObj.description} · Tuyển chọn bởi ${activeCollectionObj.curator}`
                  : 'Click vào từng Visual Novel để mở trang chi tiết (Nhà phát hành, Cấu hình tối thiểu/khuyến nghị, Gallery ảnh & Reviews).'}
              </p>
            </div>
            <span className="mono play-count-badge">
              HIỂN THỊ {displayedGridItems.length} / {interactive.items.length} VN
            </span>
          </div>

          {displayedGridItems.length === 0 ? (
            <div className="musubi-empty">
              <p>
                {data?.allItems.length === 0
                  ? 'Chưa có Visual Novel trong cơ sở dữ liệu. Bấm "Đồng bộ sâu VNDB" ở góc trên để nạp dữ liệu thật.'
                  : 'Không có Visual Novel nào khớp bộ lọc hiện tại. Hãy nới lỏng thể loại hoặc đặt lại thanh trượt.'}
              </p>
            </div>
          ) : (
            <>
              <div className="play-landscape-grid">
                {displayedGridItems.map((vn) => {
                  const isSelected = spotlight?.id === vn.id;
                  const isSeed = tuning.seedIds.includes(vn.id);
                  const savedState = savedById.get(vn.id);
                  const cardImg = vn.heroImageUrl || vn.imageUrl;
                  const secondaryImg = vn.screenshots[1]?.url || null;
                  return (
                    <article
                      key={vn.id}
                      className={'play-landscape-card ' + (isSelected ? 'is-spotlight' : '')}
                      onClick={() => openDetailModal(vn.id)}
                    >
                      <div className="play-landscape-media">
                        {cardImg ? (
                          <>
                            <img
                              src={cardImg}
                              alt={vn.title}
                              className="play-card-img-primary"
                              loading="lazy"
                            />
                            {secondaryImg && (
                              <img
                                src={secondaryImg}
                                alt=""
                                aria-hidden="true"
                                className="play-card-img-hover"
                                loading="lazy"
                              />
                            )}
                          </>
                        ) : (
                          <div className="play-hero-fallback">
                            <Gamepad2 size={34} strokeWidth={1.2} />
                          </div>
                        )}
                        <div className="play-landscape-media-scrim" />
                        <div className="play-card-top-badges">
                          <span className="play-card-match">{vn.matchScore}%</span>
                          <span className={`play-card-tier tier-${vn.popularityTier}`}>
                            {vn.popularityTier === 'niche'
                              ? 'NICHE'
                              : vn.popularityTier === 'cult'
                                ? 'CULT'
                                : 'CLASSIC'}
                          </span>
                        </div>
                        <div className="play-card-bottom-meta">
                          <span>{vn.lengthLabel}</span>
                          {vn.score !== null && <strong>★ {vn.score.toFixed(1)}</strong>}
                        </div>
                      </div>

                      <div className="play-landscape-body">
                        <div className="play-card-title-row">
                          <h4>{vn.title}</h4>
                          <span className="play-card-year">{vn.year ?? '—'}</span>
                        </div>
                        <p className="play-card-hook">{vn.hook}</p>

                        {vn.crossCollectionBoost && (
                          <div className="play-card-cross-tag">
                            <Sparkles size={11} strokeWidth={1.6} />
                            <span>Gợi ý chéo: {vn.crossCollectionBoost.viaCollections[0]}</span>
                          </div>
                        )}

                        <div className="play-card-tags">
                          {vn.genres.slice(0, 2).map((g) => (
                            <span key={g} className="tag">
                              {g}
                            </span>
                          ))}
                          {vn.themes.slice(0, 2).map((t) => (
                            <span key={t} className="tag tag-theme">
                              {t}
                            </span>
                          ))}
                        </div>

                        <div className="play-card-footer" onClick={(e) => e.stopPropagation()}>
                          <span className="play-card-sentiment">
                            {vn.reviewSummary.positiveRatio !== null ? (
                              <>
                                <ThumbsUp size={11} strokeWidth={1.7} /> {vn.reviewSummary.positiveRatio}% (
                                {vn.reviewSummary.totalCount} rev)
                              </>
                            ) : (
                              <span>{vn.voteCount.toLocaleString()} votes VNDB</span>
                            )}
                          </span>
                          <div className="play-card-mini-actions">
                            <button
                              type="button"
                              className={'play-icon-btn ' + (isSeed ? 'active' : '')}
                              title={isSeed ? 'Bỏ ghim làm mẫu' : 'Ghim làm mẫu tương đồng'}
                              onClick={() => toggleSeed(vn)}
                            >
                              <Pin size={13} strokeWidth={1.6} />
                            </button>
                            <button
                              type="button"
                              className={'play-icon-btn ' + (savedState === 'want' ? 'active' : '')}
                              title="Thêm vào Wishlist"
                              disabled={busy}
                              onClick={() => void handleFeedback(vn, 'want')}
                            >
                              <Heart size={13} strokeWidth={1.6} />
                            </button>
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>

              {remainingCount > 0 && (
                <div className="play-load-more-row">
                  <button
                    type="button"
                    className="quiet"
                    onClick={() => setVisibleCount((c) => c + PAGE_STEP)}
                  >
                    Hiển thị thêm {Math.min(PAGE_STEP, remainingCount)} Visual Novel (còn {remainingCount})
                  </button>
                </div>
              )}
            </>
          )}
        </section>
      )}

      {/* ===================================================================
          4. REAL NICHE COLLECTION CROSS-POLLINATION BAND (Discover Bottom)
         =================================================================== */}
      {subTab === 'discover' && (
        <section className="play-cross-panel">
          <div className="play-panel-head">
            <div>
              <span className="kicker">REAL NICHE SHELF GRAPH</span>
              <h3>Gợi ý chéo từ bộ sưu tập Niche thật</h3>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button type="button" className="quiet" onClick={() => setImportVndbOpen(true)}>
                <Download size={13} /> Nhập từ VNDB User
              </button>
              <button type="button" className="quiet" onClick={() => setSubTab('shelves')}>
                Quản lý ({interactive.collections.length})
              </button>
            </div>
          </div>
          <p className="play-cross-intro">
            Đồ thị gợi ý chéo chỉ chạy trên <b>bộ sưu tập niche thật</b> do người chơi tạo trong AniMatch hoặc nhập trực
            tiếp từ danh sách công khai trên VNDB (<code>u...</code>) — không tạo shelf ảo.
          </p>

          {interactive.collections.length === 0 ? (
            <div className="play-cross-empty">
              <p style={{ marginBottom: 10 }}>
                Chưa có bộ sưu tập niche thật nào trong cơ sở dữ liệu. Tạo bộ sưu tập đầu tiên hoặc nhập trực tiếp từ
                VNDB User để bắt đầu gợi ý chéo!
              </p>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button type="button" className="primary" onClick={() => setCreateShelfOpen(true)}>
                  <FolderPlus size={13} /> Tạo Niche Shelf
                </button>
                <button type="button" className="quiet" onClick={() => setImportVndbOpen(true)}>
                  <Download size={13} /> Nhập từ VNDB User
                </button>
              </div>
            </div>
          ) : (
            <div className="play-cross-wide-grid">
              <div className="play-cross-list">
                {crossRecommendedItems.length > 0 ? (
                  crossRecommendedItems.map((vn) => (
                    <button
                      key={vn.id}
                      type="button"
                      className="play-cross-row"
                      onClick={() => openDetailModal(vn.id)}
                    >
                      <div className="play-cross-thumb">
                        {vn.heroImageUrl ? (
                          <img src={vn.heroImageUrl} alt={vn.title} loading="lazy" />
                        ) : (
                          <Gamepad2 size={18} />
                        )}
                      </div>
                      <div className="play-cross-info">
                        <strong>{vn.title}</strong>
                        <span className="play-cross-via">
                          <Sparkles size={11} /> Qua: {vn.crossCollectionBoost?.viaCollections.join(' · ')}
                        </span>
                        <small>
                          {vn.lengthLabel} · {vn.voteCount} votes · {vn.matchScore}% match
                        </small>
                      </div>
                    </button>
                  ))
                ) : (
                  <div className="play-cross-empty">
                    <p>
                      Hãy <b>Ghim làm mẫu</b> hoặc bấm <b>Wishlist / Đã chơi</b> một VN có mặt trong các bộ sưu tập thật
                      bên cạnh để kích hoạt gợi ý chéo.
                    </p>
                  </div>
                )}
              </div>

              <div className="play-top-shelves-mini" style={{ borderTop: 0, paddingTop: 0 }}>
                <h4>Bộ sưu tập Niche thật hiện có</h4>
                {interactive.collections.slice(0, 5).map((col) => (
                  <div key={col.id} className="play-mini-shelf">
                    <div>
                      <strong>{col.title}</strong>
                      <small>
                        {col.curatorTag} · {col.curator} · {col.itemIds.length} VN
                        {col.overlapCount ? ` · ${col.overlapCount} trùng gu` : ''}
                      </small>
                    </div>
                    <button
                      type="button"
                      className="quiet"
                      onClick={() =>
                        setTuning((p) => ({ ...p, collectionId: p.collectionId === col.id ? null : col.id }))
                      }
                    >
                      {tuning.collectionId === col.id ? 'Đang lọc' : 'Khám phá'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* ===================================================================
          5. REAL NICHE COLLECTIONS DIRECTORY TAB
         =================================================================== */}
      {subTab === 'shelves' && (
        <section className="play-shelves-directory">
          <div className="play-section-head">
            <div>
              <span className="kicker">REAL NICHE SHELF GRAPH</span>
              <h3>Bộ sưu tập Niche thật &amp; Gợi ý chéo cộng đồng</h3>
              <p>
                100% bộ sưu tập tại đây là thật: do người dùng AniMatch tự tuyển chọn hoặc nhập trực tiếp từ danh sách
                công khai của người dùng VNDB.
              </p>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button type="button" className="quiet" onClick={() => setImportVndbOpen(true)}>
                <Download size={14} strokeWidth={1.5} /> Nhập danh sách từ VNDB User
              </button>
              <button type="button" className="primary" onClick={() => setCreateShelfOpen(true)}>
                <FolderPlus size={14} strokeWidth={1.5} /> Tạo bộ sưu tập niche
              </button>
            </div>
          </div>

          {interactive.collections.length === 0 ? (
            <div className="musubi-empty">
              <p style={{ marginBottom: 14 }}>
                Chưa có bộ sưu tập niche thật nào được lưu trong hệ thống. Bạn có thể tự tạo bộ sưu tập theo ngách gu
                riêng hoặc nhập trực tiếp danh sách công khai của một người chơi trên VNDB (ví dụ <code>u168719</code>).
              </p>
              <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
                <button type="button" className="primary" onClick={() => setCreateShelfOpen(true)}>
                  <FolderPlus size={14} /> Tạo bộ sưu tập đầu tiên
                </button>
                <button type="button" className="quiet" onClick={() => setImportVndbOpen(true)}>
                  <Download size={14} /> Nhập từ VNDB User
                </button>
              </div>
            </div>
          ) : (
            <div className="play-shelves-grid">
              {interactive.collections.map((col) => {
                const previewItems = col.itemIds
                  .map((id) => itemById.get(id))
                  .filter((x): x is PlayVnItem => Boolean(x))
                  .slice(0, 4);
                return (
                  <article key={col.id} className="play-shelf-card">
                    <div className="play-shelf-mosaic">
                      {previewItems.map((it) => (
                        <div key={it.id} className="play-shelf-mosaic-cell">
                          {it.heroImageUrl ? (
                            <img src={it.heroImageUrl} alt={it.title} loading="lazy" />
                          ) : (
                            <Gamepad2 size={18} />
                          )}
                        </div>
                      ))}
                    </div>
                    <div className="play-shelf-card-body">
                      <div className="play-shelf-meta-top">
                        <span className={'play-shelf-badge ' + (col.isUserOwned ? 'own' : '')}>
                          {col.curatorTag}
                        </span>
                        <span className="mono">
                          {col.matchScore ?? 75}% DNA
                          {col.overlapCount ? ` · ${col.overlapCount} chung` : ''}
                        </span>
                      </div>
                      <h4>{col.title}</h4>
                      <p className="play-shelf-curator">
                        Tuyển chọn bởi {col.curator} · {col.itemIds.length} Visual Novels
                        {col.sourceUrl && (
                          <>
                            {' '}
                            ·{' '}
                            <a href={col.sourceUrl} target="_blank" rel="noopener noreferrer">
                              Nguồn VNDB ↗
                            </a>
                          </>
                        )}
                      </p>
                      {col.description && <p className="play-shelf-desc">{col.description}</p>}
                      <div className="play-card-tags">
                        {col.nicheTags.map((t) => (
                          <span key={t} className="tag tag-theme">
                            {t}
                          </span>
                        ))}
                      </div>
                      <div className="play-shelf-card-actions">
                        <button
                          type="button"
                          className="primary"
                          onClick={() => {
                            setTuning((p) => ({ ...p, collectionId: col.id }));
                            setSubTab('discover');
                          }}
                        >
                          Mở bộ sưu tập này
                        </button>
                        {col.isUserOwned && (
                          <button
                            type="button"
                            className="quiet"
                            title="Xóa bộ sưu tập"
                            onClick={() => void deleteShelf(col.id)}
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* ===================================================================
          6. SAVED VN LIBRARY TAB
         =================================================================== */}
      {subTab === 'saved' && (
        <section className="play-saved-section">
          <div className="play-section-head">
            <div>
              <h3>Thư viện PlayMatch ({data?.saved.length ?? 0})</h3>
              <p>Các Visual Novel bạn đã Wishlist hoặc Đã chơi — bấm vào thẻ để mở trang chi tiết &amp; reviews.</p>
            </div>
          </div>
          {(data?.saved.length ?? 0) === 0 ? (
            <div className="musubi-empty">
              <p>Chưa có Visual Novel nào trong thư viện. Hãy bấm Wishlist hoặc Đã chơi ở màn hình Interactive Recommender.</p>
            </div>
          ) : (
            <div className="play-landscape-grid">
              {(data?.saved ?? []).map((s) => {
                const full = itemById.get(s.id);
                return (
                  <article
                    key={s.id}
                    className="play-landscape-card"
                    onClick={() => openDetailModal(s.id)}
                  >
                    <div className="play-landscape-media">
                      {full?.heroImageUrl ? (
                        <img src={full.heroImageUrl} alt={s.title} className="play-card-img-primary" loading="lazy" />
                      ) : (
                        <div className="play-hero-fallback">
                          <Gamepad2 size={32} />
                        </div>
                      )}
                      <div className="play-landscape-media-scrim" />
                      <div className="play-card-top-badges">
                        <span className="play-card-match">{s.action === 'played' ? 'ĐÃ CHƠI' : 'WISHLIST'}</span>
                      </div>
                    </div>
                    <div className="play-landscape-body">
                      <h4>{s.title}</h4>
                      <span className="play-card-year">{s.lengthLabel}</span>
                      <div className="play-card-tags">
                        {s.genres.slice(0, 3).map((g) => (
                          <span key={g} className="tag">
                            {g}
                          </span>
                        ))}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* ===================================================================
          FULL DETAIL DOSSIER MODAL (Gallery Prev/Next, Publisher, Specs, Reviews)
         =================================================================== */}
      <AnimatePresence>
        {detailVnId && (
          <PlayVnDetailModal
            key={detailVnId}
            vnId={detailVnId}
            previewItem={itemById.get(detailVnId) ?? null}
            apiFetch={apiFetch}
            savedAction={savedById.get(detailVnId)}
            isPinnedSeed={tuning.seedIds.includes(detailVnId)}
            collections={interactive.collections}
            busy={busy}
            onClose={() => setDetailVnId(null)}
            onFeedback={handleFeedback}
            onToggleSeed={toggleSeed}
            onSelectCollection={(colId) => {
              setTuning((p) => ({ ...p, collectionId: colId }));
              setSubTab('discover');
            }}
            onOpenRelatedVn={(relId) => setDetailVnId(relId)}
          />
        )}
      </AnimatePresence>

      {/* ===================================================================
          MODAL: CREATE REAL USER NICHE COLLECTION SHELF
         =================================================================== */}
      <AnimatePresence>
        {createShelfOpen && (
          <motion.div
            className="yomi-modal-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setCreateShelfOpen(false)}
          >
            <motion.form
              className="play-create-shelf-modal"
              initial={{ opacity: 0, y: 18, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.98 }}
              onClick={(e) => e.stopPropagation()}
              onSubmit={createNicheShelf}
            >
              <div className="play-modal-head">
                <div>
                  <span className="kicker">REAL COMMUNITY CURATION</span>
                  <h3>Tạo bộ sưu tập Niche mới</h3>
                </div>
                <button type="button" className="yomi-modal-close" onClick={() => setCreateShelfOpen(false)}>
                  <X size={16} />
                </button>
              </div>
              <label className="play-field">
                Tên bộ sưu tập niche
                <input
                  required
                  maxLength={80}
                  placeholder="VD: Denpa & Unreliable Narrator 2000s"
                  value={shelfTitle}
                  onChange={(e) => setShelfTitle(e.target.value)}
                />
              </label>
              <label className="play-field">
                Mô tả gu của bộ sưu tập
                <textarea
                  rows={2}
                  maxLength={260}
                  placeholder="Vì sao những Visual Novel này thuộc cùng một mạch cảm xúc?"
                  value={shelfDesc}
                  onChange={(e) => setShelfDesc(e.target.value)}
                />
              </label>
              <label className="play-field">
                Tag ngách (ngăn cách bằng dấu phẩy)
                <input
                  placeholder="VD: Denpa, Locked Room, Slow-burn, Gothic"
                  value={shelfTagsRaw}
                  onChange={(e) => setShelfTagsRaw(e.target.value)}
                />
              </label>
              <div className="play-field">
                <span>Chọn Visual Novel từ kho thật ({shelfPickIds.length} đã chọn)</span>
                <input
                  type="search"
                  placeholder="Tìm nhanh trong toàn bộ database VN…"
                  value={shelfSearch}
                  onChange={(e) => setShelfSearch(e.target.value)}
                />
                <div className="play-shelf-picker-grid">
                  {shelfPickerPool.map((vn) => {
                    const picked = shelfPickIds.includes(vn.id);
                    return (
                      <button
                        key={vn.id}
                        type="button"
                        className={'play-shelf-pick-chip ' + (picked ? 'picked' : '')}
                        onClick={() =>
                          setShelfPickIds((prev) =>
                            prev.includes(vn.id) ? prev.filter((x) => x !== vn.id) : [...prev, vn.id]
                          )
                        }
                      >
                        <span>{vn.title}</span>
                        {picked ? <Check size={12} /> : <Plus size={12} />}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="play-modal-actions">
                <button type="button" className="quiet" onClick={() => setCreateShelfOpen(false)}>
                  Hủy
                </button>
                <button type="submit" className="primary" disabled={shelfSubmitting}>
                  <FolderPlus size={14} /> {shelfSubmitting ? 'Weaving…' : 'Lưu bộ sưu tập Niche'}
                </button>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ===================================================================
          MODAL: IMPORT REAL PUBLIC VNDB USER CUSTOM SHELF
         =================================================================== */}
      <AnimatePresence>
        {importVndbOpen && (
          <motion.div
            className="yomi-modal-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setImportVndbOpen(false)}
          >
            <motion.div
              className="play-create-shelf-modal"
              initial={{ opacity: 0, y: 18, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.98 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="play-modal-head">
                <div>
                  <span className="kicker">VNDB PUBLIC USER LISTS</span>
                  <h3>Nhập bộ sưu tập thật từ tài khoản VNDB</h3>
                </div>
                <button type="button" className="yomi-modal-close" onClick={() => setImportVndbOpen(false)}>
                  <X size={16} />
                </button>
              </div>
              <p className="play-cross-intro">
                Nhập mã tài khoản VNDB công khai bất kỳ (ví dụ <code>u168719</code>, <code>u167752</code> hoặc tài khoản
                VNDB của chính bạn) để đọc các danh sách/nhãn công khai thật từ VNDB Kana API và đưa vào đồ thị gợi ý chéo.
              </p>
              <form className="play-vndb-lookup-row" onSubmit={lookupVndbUser}>
                <input
                  required
                  placeholder="Nhập VNDB User ID (vd: u168719)"
                  value={vndbUserInput}
                  onChange={(e) => setVndbUserInput(e.target.value)}
                />
                <button type="submit" className="primary" disabled={vndbLookupBusy}>
                  {vndbLookupBusy ? 'Tracing…' : 'Tra danh sách công khai'}
                </button>
              </form>

              {vndbLabels.length > 0 && (
                <div className="play-vndb-labels-list">
                  {vndbLabels.map((lbl) => (
                    <div key={lbl.id} className="play-mini-shelf">
                      <div>
                        <strong>{lbl.label}</strong>
                        <small>
                          {lbl.id >= 10 ? 'Custom Niche Label' : 'Standard List'} · {lbl.count} VN công khai
                        </small>
                      </div>
                      <button
                        type="button"
                        className="primary"
                        disabled={vndbImportingId !== null}
                        onClick={() => void importVndbShelf(lbl)}
                      >
                        {vndbImportingId === lbl.id ? 'Weaving…' : 'Nhập Shelf này'}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
