import React, { useEffect, useState, useCallback, useMemo, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { Toaster, toast } from 'sonner';
import {
  Compass,
  BookMarked,
  Settings2,
  Search,
  ArrowRight,
  ArrowUpRight,
  RotateCcw,
  Check,
  BookmarkPlus,
  Flame,
  ChartColumn,
  ChevronLeft,
  ChevronRight,
  SlidersHorizontal,
  LogOut,
  RefreshCw,
  X,
  Star,
  Link2,
  Lock,
  Heart,
} from 'lucide-react';
import {
  getAnimeVisualStyles,
  isNsfwAnime,
  isNsfwTag,
  type Anime,
  type Profile,
  type Recommendation,
  type Action,
  type DiscoveryMode,
} from '@animatch/shared';
import { SwipeExperience, AnimeDetailScreen, type VibeData } from './components/SwipeExperience';
import {
  RichGenrePicker,
  SortSegmented,
  TagHoverTooltip,
  sortTags,
  useTagTooltip,
  type GenreOptionsData,
  type TagSortMode,
} from './components/GenreSelector';
import { MusubiPortal } from './components/MusubiPortal';
import { GlobalApiProgressBar, InlineConceptProgress } from './components/ConceptProgressBar';
import { trackApiCall } from './lib/apiProgress';
import './style.css';

const ROOT = '';
const getToken = () => localStorage.getItem('animatch_session');
const EASE_OUT_EXPO: [number, number, number, number] = [0.22, 1, 0.36, 1];

async function api<T>(path: string, opt: RequestInit = {}): Promise<T> {
  return trackApiCall(path, async () => {
    let res: Response;
    try {
      res = await fetch(ROOT + path, {
        ...opt,
        headers: {
          ...(opt.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
          ...(getToken() ? { Authorization: `Bearer ${getToken()}` } : {}),
          ...opt.headers,
        },
      });
    } catch (cause) {
      throw new Error(
        `Không kết nối được API (${path}). Kiểm tra terminal backend ở cổng 3001 và chỉ chạy frontend tại 5173. ${
          cause instanceof Error ? cause.message : String(cause)
        }`
      );
    }
    if (!res.ok) {
      let message = `${path}: API ${res.status} ${res.statusText}`;
      try {
        const body = await res.json();
        message = `${path}: ${body.error || message}${body.code ? ` (${body.code})` : ''}`;
      } catch {}
      if (res.status === 502 || res.status === 503 || res.status === 504)
        message = 'Backend chưa phản hồi qua Vite proxy (127.0.0.1:3001). Hãy khởi động API trước.';
      if (res.status === 401) message += ' — Phiên ẩn danh có thể đã hết hạn. Hãy tạo profile mới nếu cần.';
      throw new Error(message);
    }
    try {
      return (await res.json()) as T;
    } catch {
      throw new Error(`API ${path} trả dữ liệu không phải JSON. Có thể frontend đang trỏ sai server.`);
    }
  });
}

type Tab = 'discover' | 'swipe' | 'library' | 'profile' | 'benchmark';
type SortOption = 'default' | 'score' | 'popular' | 'newest' | 'title';
type OptionsData = GenreOptionsData;

const EMPTY_OPTIONS: OptionsData = {
  totalCount: 0,
  genres: [],
  nsfwGenres: [],
  nsfwCount: 0,
  themes: [],
  popularThemes: [],
  nsfwThemes: [],
  popularNsfwThemes: [],
  tagCounts: {},
  nsfwTagCounts: {},
  demographics: [],
  types: [],
  nsfwTypes: [],
  artstyles: [],
};
const score = (x: number | null) => (x === null ? 'N/A' : x.toFixed(2));
const DISCOVER_LIMIT = 32;
const modeLabel = (m: DiscoveryMode) => (m === 'eyecandy' ? 'Eye-Candy First' : m === 'content' ? 'Content First' : 'Lapsed User');

/** Gallery-style Poster: unobstructed artwork with clean typographic caption underneath. */
function Poster({ anime }: { anime: Anime }) {
  return (
    <div className="poster-card">
      <div className="poster-frame">
        {anime.imageUrl ? (
          <img className="poster-img" src={anime.imageUrl} alt="" loading="lazy" decoding="async" />
        ) : (
          <div className="poster-fallback">A</div>
        )}
        {isNsfwAnime(anime) && <span className="nsfw-badge">18+</span>}
      </div>
      <div className="poster-caption">
        <h3>{anime.title}</h3>
        <div className="poster-meta-row">
          <span className="poster-score-inline">
            <Star size={10} fill="currentColor" strokeWidth={1.5} /> {score(anime.score)}
          </span>
          <span>·</span>
          <span>{anime.year || 'N/A'}</span>
          <span>·</span>
          <span>{anime.type}</span>
        </div>
      </div>
    </div>
  );
}

function Logo({ onEasterEgg }: { onEasterEgg?: () => void }) {
  const [taps, setTaps] = useState(0);
  const [burstId, setBurstId] = useState(0);
  const timerRef = React.useRef<number | undefined>(undefined);

  useEffect(
    () => () => {
      if (timerRef.current !== undefined) window.clearTimeout(timerRef.current);
    },
    []
  );

  const handleTap = () => {
    setBurstId((b) => b + 1);
    if (timerRef.current !== undefined) window.clearTimeout(timerRef.current);
    const next = taps + 1;
    if (next >= 5 && onEasterEgg) {
      setTaps(0);
      onEasterEgg();
      return;
    }
    setTaps(next >= 5 ? 0 : next);
    timerRef.current = window.setTimeout(() => setTaps(0), 3500);
  };

  const chargeLevel = Math.min(4, taps);

  return (
    <button type="button" className={'brand brand-interactive charge-' + chargeLevel} onClick={handleTap} aria-label="AniMatch">
      <motion.div
        key={burstId}
        className="brand-mark"
        initial={burstId > 0 ? { scale: 0.9 } : false}
        animate={{ scale: 1 }}
        whileTap={{ scale: 0.92 }}
        transition={{ duration: 0.18, ease: EASE_OUT_EXPO }}
      >
        A
        {burstId > 0 && (
          <motion.i
            key={'ring-' + burstId}
            className="brand-spark-ring"
            initial={{ scale: 0.85, opacity: 0.85 }}
            animate={{ scale: 1.45, opacity: 0 }}
            transition={{ duration: 0.36, ease: EASE_OUT_EXPO }}
          />
        )}
      </motion.div>
      <div className="brand-wordmark">
        <strong>AniMatch</strong>
        <small>CURATED ARCHIVE</small>
      </div>
    </button>
  );
}

const LENGTHS = [
  ['all', 'All-length · Không giới hạn'],
  ['one', '1 tập · Movie / Special'],
  ['short', '2–12 tập · Mini / Short'],
  ['medium', '13–26 tập · Standard'],
  ['long', '27–52 tập · Long'],
  ['epic', '53+ tập · Extended'],
];

function LengthPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <label className="field length-picker">
      Độ dài anime mong muốn
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        {LENGTHS.map(([v, t]) => (
          <option key={v} value={v}>
            {t}
          </option>
        ))}
      </select>
      <small>Các tựa chưa rõ số tập chỉ hiển thị khi chọn All-length.</small>
    </label>
  );
}

function DiscoverHero({
  featured,
  totalAnime,
  totalGenresCount,
  onStartSwipe,
  onInspect,
}: {
  featured: Anime[];
  totalAnime: number;
  totalGenresCount: number;
  onStartSwipe: () => void;
  onInspect: (id: number) => void;
}) {
  const spotlight = featured[0];
  return (
    <section className="hero">
      <div className="hero-copy">
        <div className="hero-meta-line">
          {totalAnime > 0 ? totalAnime.toLocaleString() : '12,000+'} TÁC PHẨM · {totalGenresCount}+ THỂ LOẠI &amp; SUB-GENRES
        </div>
        <h1>
          Every great story starts with a <em>match.</em>
        </h1>
        <p>
          Khám phá thư viện anime tuyển chọn theo thể loại, mô típ, thời kỳ — hoặc chuyển sang Swipe để hệ thống tự học gu hình ảnh và nội dung của bạn.
        </p>
        <div className="hero-actions">
          <button className="primary" onClick={onStartSwipe}>
            Discover my matches <ArrowRight size={15} strokeWidth={1.5} />
          </button>
          {spotlight && (
            <button type="button" className="quiet" onClick={() => onInspect(spotlight.id)}>
              Xem nổi bật: {spotlight.title.slice(0, 26)}
              {spotlight.title.length > 26 ? '…' : ''}
            </button>
          )}
        </div>
      </div>

      {spotlight && (
        <button type="button" className="hero-spotlight" onClick={() => onInspect(spotlight.id)} aria-label={`Xem chi tiết ${spotlight.title}`}>
          <div className="hero-spotlight-media">
            {spotlight.imageUrl ? (
              <img src={spotlight.imageUrl} alt={spotlight.title} />
            ) : (
              <div className="poster-fallback">A</div>
            )}
          </div>
          <div className="hero-spotlight-copy">
            <span className="hero-spotlight-label">Spotlight</span>
            <strong>{spotlight.title}</strong>
            <span className="hero-spotlight-meta">
              ★ {score(spotlight.score)} · {spotlight.year ?? '—'} · {spotlight.type}
            </span>
            <span className="hero-spotlight-cta">
              Mở hồ sơ tác phẩm <ArrowUpRight size={13} strokeWidth={1.5} />
            </span>
          </div>
        </button>
      )}
    </section>
  );
}

function Intro({
  options,
  onCreate,
  busy,
}: {
  options: OptionsData;
  onCreate: (p: Omit<Profile, 'id'> & { watchedAnimeIds?: number[] }) => void;
  busy: boolean;
}) {
  const [name, setName] = useState('Anime Explorer');
  const [mode, setMode] = useState<DiscoveryMode>('content');
  const [genres, setGenres] = useState<string[]>([]);
  const [themes, setThemes] = useState<string[]>([]);
  const [demographics, setDemographics] = useState<string[]>([]);
  const [pastGenres, setPastGenres] = useState<string[]>([]);
  const [exploreGenres, setExploreGenres] = useState<string[]>([]);
  const [length, setLength] = useState('all');
  const [nsfwEnabled, setNsfwEnabled] = useState(false);
  const [search, setSearch] = useState('');
  const [found, setFound] = useState<{ id: number; title: string; year: number | null; imageUrl: string; genres: string[] }[]>([]);
  const [watched, setWatched] = useState<typeof found>([]);

  useEffect(() => {
    if (mode !== 'lapsed' || search.trim().length < 2) {
      setFound([]);
      return;
    }
    let active = true;
    const t = setTimeout(() => {
      api<{ items: typeof found }>(`/api/onboarding/anime?q=${encodeURIComponent(search)}`)
        .then((x) => {
          if (active) setFound(x.items);
        })
        .catch(() => {});
    }, 220);
    return () => {
      active = false;
      clearTimeout(t);
    };
  }, [mode, search]);

  const toggle = (v: string[], setter: (value: string[]) => void, x: string) =>
    setter(v.includes(x) ? v.filter((t) => t !== x) : [...v, x]);
  const availableGenres = useMemo(
    () => (nsfwEnabled ? [...new Set([...options.genres, ...(options.nsfwGenres ?? [])])].sort() : options.genres),
    [options.genres, options.nsfwGenres, nsfwEnabled]
  );
  const nsfwThemeSet = useMemo(() => new Set(options.nsfwThemes ?? []), [options.nsfwThemes]);

  const onSwitchNsfw = () => {
    const next = !nsfwEnabled;
    if (next && !confirm('Cảnh báo nội dung 18+: Xác nhận bạn đủ 18 tuổi để bật NSFW Mode (Hentai / Erotica / Ecchi) ngay từ bước khởi tạo?')) return;
    setNsfwEnabled(next);
    if (!next) {
      setGenres((old) => old.filter((x) => !isNsfwTag(x)));
      setPastGenres((old) => old.filter((x) => !isNsfwTag(x)));
      setExploreGenres((old) => old.filter((x) => !isNsfwTag(x)));
      setThemes((old) => old.filter((x) => !isNsfwTag(x) && !nsfwThemeSet.has(x)));
    }
  };

  const modes: { id: DiscoveryMode; name: string; desc: string }[] = [
    { id: 'eyecandy', name: 'Eye-Candy First', desc: 'Không cần chọn thể loại. Quẹt trực tiếp để hệ thống học gu thị giác bằng SigLIP.' },
    { id: 'content', name: 'Content First', desc: 'Chọn từ 60+ thể loại & sub-genre cùng Demographics để xây deck khởi đầu chuẩn xác.' },
    { id: 'lapsed', name: 'Lapsed User', desc: 'Nhập các bộ từng xem, gu trước đây và thể loại mới bạn muốn khám phá lại.' },
  ];

  const chips = (all: string[], value: string[], set: (x: string[]) => void) => (
    <div className="chipset selectable-chips">
      {all.map((x) => (
        <button key={x} type="button" className={'chip ' + (value.includes(x) ? 'picked' : '')} onClick={() => toggle(value, set, x)}>
          {x}
        </button>
      ))}
    </div>
  );

  return (
    <div className="intro">
      <header>
        <Logo />
        <span className="mono muted" style={{ fontSize: 11, letterSpacing: '0.1em' }}>
          PERSONALIZED ANIME DISCOVERY
        </span>
      </header>
      <motion.div
        className="new-intro"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.24, ease: EASE_OUT_EXPO }}
      >
        <div className="intro-top">
          <h1>
            Discover your <em>anime DNA.</em>
          </h1>
          <p>Chọn phương thức để AniMatch học gu thưởng thức của bạn — kết hợp nội dung, mô típ và ngôn ngữ hình ảnh.</p>
        </div>

        <div className="mode-grid">
          {modes.map((x) => (
            <button
              type="button"
              key={x.id}
              className={'mode-option ' + (mode === x.id ? 'chosen' : '')}
              onClick={() => {
                setMode(x.id);
                if (x.id === 'eyecandy' && !busy)
                  onCreate({
                    displayName: name,
                    mode: 'eyecandy',
                    genres: [],
                    themes: [],
                    demographics: [],
                    artstyles: [],
                    pastGenres: [],
                    exploreGenres: [],
                    lengthPreference: 'all',
                    watchedAnimeIds: [],
                    nsfwEnabled: false,
                  });
              }}
            >
              <div className="mode-option-head">
                <strong>{x.name}</strong>
                <span className="mode-check">{mode === x.id ? 'SELECTED' : '—'}</span>
              </div>
              <span>{x.desc}</span>
            </button>
          ))}
        </div>

        <AnimatePresence mode="wait">
          {mode !== 'eyecandy' && (
            <motion.form
              key={mode}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18, ease: EASE_OUT_EXPO }}
              className="taste-form mode-setup"
              onSubmit={(e) => {
                e.preventDefault();
                onCreate({
                  displayName: name,
                  mode,
                  genres: mode === 'content' ? genres : [],
                  themes,
                  demographics,
                  artstyles: [],
                  pastGenres: mode === 'lapsed' ? pastGenres : [],
                  exploreGenres: mode === 'lapsed' ? exploreGenres : [],
                  watchedAnimeIds: mode === 'lapsed' ? watched.map((a) => a.id) : [],
                  lengthPreference: length,
                  nsfwEnabled,
                });
              }}
            >
              <div className="setup-head">
                <div>
                  <h2>{mode === 'content' ? 'What stories are your type?' : 'Your past meets new discoveries.'}</h2>
                  <p>
                    {mode === 'content'
                      ? 'Chọn tự do theo 6 nhóm thể loại — hệ thống kết hợp cả Genre chính lẫn Sub-Genre cho deck khởi đầu.'
                      : 'Nhập các bộ đã xem, gu trước đây và các thể loại bạn muốn thử sức.'}
                  </p>
                </div>
                <label className="field">
                  Tên hiển thị
                  <input value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
                </label>
              </div>

              {(options.nsfwCount ?? 0) > 0 && (
                <div className="nsfw-panel compact">
                  <div>
                    <b>18+ NSFW MODE (TÙY CHỌN)</b>
                    <p>Mở khóa nhóm thể loại &amp; Themes 18+ ({options.nsfwCount} bộ trong database) ngay từ lúc thiết lập.</p>
                  </div>
                  <button
                    type="button"
                    className={'nsfw-toggle ' + (nsfwEnabled ? 'on' : '')}
                    onClick={onSwitchNsfw}
                    aria-pressed={nsfwEnabled}
                  >
                    <span className="nsfw-pill" />
                    <span>{nsfwEnabled ? '18+ ON' : '18+ OFF'}</span>
                  </button>
                </div>
              )}

              {mode === 'content' && (
                <>
                  <RichGenrePicker
                    options={options}
                    selectedGenres={genres}
                    selectedThemes={themes}
                    onChangeGenres={setGenres}
                    onChangeThemes={setThemes}
                    nsfwEnabled={nsfwEnabled}
                  />
                  {options.demographics.length > 0 && (
                    <div className="tag-picker">
                      <div className="tag-picker-title">
                        <b>DEMOGRAPHICS · {demographics.length} SELECTED</b>
                        <span>NHÓM ĐỐI TƯỢNG</span>
                      </div>
                      {chips(options.demographics, demographics, setDemographics)}
                    </div>
                  )}
                </>
              )}

              {mode === 'lapsed' && (
                <div className="lapsed-setup">
                  <div className="tag-picker">
                    <div className="tag-picker-title">
                      <b>ANIME ĐÃ XEM TRƯỚC ĐÂY ({watched.length})</b>
                    </div>
                    <input placeholder="Tìm tên anime đã xem…" value={search} onChange={(e) => setSearch(e.target.value)} />
                    <div className="lapsed-search-results">
                      {found
                        .filter((x) => !watched.some((w) => w.id === x.id))
                        .map((a) => (
                          <button
                            type="button"
                            key={a.id}
                            onClick={() => {
                              setWatched((old) => [...old, a]);
                              setSearch('');
                              setFound([]);
                            }}
                          >
                            + {a.title} <small className="muted">{a.year ?? ''}</small>
                          </button>
                        ))}
                    </div>
                    <div className="selected-anime">
                      {watched.map((a) => (
                        <button type="button" key={a.id} onClick={() => setWatched((old) => old.filter((w) => w.id !== a.id))}>
                          {a.title} ×
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="tag-picker">
                    <div className="tag-picker-title">
                      <b>THỂ LOẠI THÍCH TRONG QUÁ KHỨ</b>
                      <span>{pastGenres.length} SELECTED</span>
                    </div>
                    {chips(availableGenres, pastGenres, setPastGenres)}
                  </div>
                  <div className="tag-picker">
                    <div className="tag-picker-title">
                      <b>THỂ LOẠI MUỐN THỬ SỨC</b>
                      <span>{exploreGenres.length} SELECTED</span>
                    </div>
                    {chips(availableGenres, exploreGenres, setExploreGenres)}
                  </div>
                  <div className="lapsed-full">
                    <RichGenrePicker
                      options={options}
                      selectedGenres={exploreGenres}
                      selectedThemes={themes}
                      onChangeGenres={setExploreGenres}
                      onChangeThemes={setThemes}
                      nsfwEnabled={nsfwEnabled}
                      title="SUB-GENRES & MÔ TÍP QUAN TÂM"
                      subtitle="Chọn thêm các chủ đề cụ thể như Isekai, Cyberpunk, Historical, CGDCT…"
                      showDeepThemes={false}
                    />
                  </div>
                  {options.demographics.length > 0 && (
                    <div className="tag-picker lapsed-full">
                      <div className="tag-picker-title">
                        <b>DEMOGRAPHICS · {demographics.length} SELECTED</b>
                        <span>TÙY CHỌN</span>
                      </div>
                      {chips(options.demographics, demographics, setDemographics)}
                    </div>
                  )}
                </div>
              )}

              <LengthPicker value={length} onChange={setLength} />
              <div className="start-row">
                <span>
                  ACTIVE MODE · <b>{modes.find((x) => x.id === mode)?.name}</b>
                </span>
                <button disabled={busy} className="primary" type="submit">
                  {busy ? 'Calibrating…' : 'Start swiping'} <ArrowRight size={15} strokeWidth={1.5} />
                </button>
              </div>
            </motion.form>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
}

type FranchiseGateInfo = {
  animeId: number;
  title: string;
  source: string;
  warning: string | null;
  locked: boolean;
  prequels: { idMal: number | null; title: string; watched: boolean }[];
  datasetPrerequisites: { idMal: number | null; title: string; watched: boolean }[];
};

function FranchiseNotice({ animeId, onChanged }: { animeId: number; onChanged: () => void }) {
  const [data, setData] = useState<FranchiseGateInfo | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const reload = useCallback(() => {
    api<FranchiseGateInfo>(`/api/franchise/${animeId}`)
      .then(setData)
      .catch((e) => setError(String(e)));
  }, [animeId]);
  useEffect(reload, [reload]);
  const mustWatch = [...(data?.prequels || []), ...(data?.datasetPrerequisites || [])].filter(
    (v, i, all) => !v.watched && all.findIndex((x) => x.idMal === v.idMal) === i
  );
  async function markWatched(entry: { idMal: number | null; title: string }) {
    if (!entry.idMal) return;
    setBusy(true);
    try {
      await api('/api/franchise/external-watched', { method: 'POST', body: JSON.stringify({ malId: entry.idMal, title: entry.title }) });
      toast.success(`Đã đánh dấu đã xem: ${entry.title}`);
      reload();
      onChanged();
      setError('');
    } catch (e) {
      setError(String(e));
      toast.error(String(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="franchise-notice">
      <h3>
        <Link2 size={16} strokeWidth={1.5} /> AniList Franchise Graph
      </h3>
      {!data ? (
        <InlineConceptProgress gerund="Tracing" caption="Đang đối chiếu quan hệ PREQUEL từ AniList…" compact />
      ) : (
        <>
          <p className="muted">
            Nguồn: {data.source === 'anilist' ? 'AniList GraphQL + dataset' : 'Dataset'} ·{' '}
            {data.locked ? 'Chưa đủ điều kiện phần trước' : 'Đã mở khóa theo quan hệ hiện có'}
          </p>
          {data.warning && <p className="muted">{data.warning}</p>}
          {mustWatch.map((x) => (
            <div className="franchise-prereq" key={x.idMal ?? x.title}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                <Lock size={13} strokeWidth={1.5} /> {x.title}
              </span>
              {x.idMal && (
                <button type="button" className="quiet" disabled={busy} onClick={() => void markWatched(x)}>
                  Đã xem phần này
                </button>
              )}
            </div>
          ))}
        </>
      )}
      {error && <p className="muted">{error}</p>}
    </section>
  );
}

type TonightResult = {
  anime: Anime | null;
  eligibleCount: number;
  date: string;
  reason: string;
  factors?: {
    mode: string;
    weights: { genre: number; theme: number; visual: number };
    channels: { name: string; weight: number; value: number | null }[];
    quality: number;
    discovery: number;
  } | null;
};

function PickTonight({ onBookmark }: { onBookmark: (id: number) => Promise<void> }) {
  const [pick, setPick] = useState<TonightResult | null>(null);
  const [reroll, setReroll] = useState(0);
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    let live = true;
    setLoading(true);
    api<TonightResult>(`/api/library/pick-tonight?reroll=${reroll}`)
      .then((d) => {
        if (live) setPick(d);
      })
      .catch((e) => {
        if (live) toast.error(String(e));
      })
      .finally(() => {
        if (live) setLoading(false);
      });
    return () => {
      live = false;
    };
  }, [reroll]);

  const save = async () => {
    if (!pick?.anime) return;
    setLoading(true);
    try {
      await onBookmark(pick.anime.id);
      setReroll((n) => n + 1);
    } catch (e) {
      toast.error(String(e));
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="tonight-pick">
      <div className="tonight-copy">
        <span className="kicker">CURATOR SELECTION</span>
        <h2>Pick 1 Tonight</h2>
        <p>Gợi ý một tác phẩm từ danh sách đã Like nhưng chưa nằm trong Watchlist, ưu tiên điểm số và gu cá nhân.</p>
        {loading && !pick ? (
          <InlineConceptProgress gerund="Curating" caption="Đang tuyển chọn tác phẩm phù hợp nhất cho tối nay…" compact />
        ) : pick?.anime ? (
          <>
            <h3>{pick.anime.title}</h3>
            <p className="mono" style={{ fontSize: 12 }}>
              ★ {pick.anime.score?.toFixed(2) ?? 'N/A'} · {pick.anime.type} · {pick.anime.episodes ?? '?'} tập · {pick.eligibleCount} ứng viên
            </p>
            <details className="tonight-why" open>
              <summary>Lý do lựa chọn</summary>
              <p>{pick.reason}</p>
              {pick.factors && (
                <p className="muted">
                  Mode: {pick.factors.mode} · Genre {Math.round(pick.factors.weights.genre * 100)}% · Themes{' '}
                  {Math.round(pick.factors.weights.theme * 100)}% · Visual {Math.round(pick.factors.weights.visual * 100)}%.
                </p>
              )}
            </details>
            <div className="tonight-actions">
              <button className="primary" disabled={loading} onClick={() => void save()}>
                <BookmarkPlus size={15} strokeWidth={1.5} /> Add to Watchlist
              </button>
              <button className="quiet" disabled={loading || pick.eligibleCount < 2} onClick={() => setReroll((n) => n + 1)}>
                <RotateCcw size={14} strokeWidth={1.5} /> Pick another
              </button>
            </div>
          </>
        ) : (
          <p>Hãy Like vài anime chưa nằm trong Watchlist để bắt đầu.</p>
        )}
      </div>
      {pick?.anime?.imageUrl && <img className="tonight-cover" alt={pick.anime.title} src={pick.anime.imageUrl} />}
    </section>
  );
}

function applyOptimisticAxes(
  axes: VibeData['genres'],
  tags: string[],
  action: Action
): VibeData['genres'] {
  const delta = action === 'like' ? 1.0 : action === 'watched' ? 0.2 : -0.75;
  const map = new Map(axes.map((a) => [a.name, { ...a }]));
  for (const tag of new Set(tags)) {
    const cur = map.get(tag) ?? { name: tag, count: 0, passes: 0, score: 0 };
    const nextScore = Number((cur.score + delta).toFixed(2));
    map.set(tag, {
      name: tag,
      count: cur.count + (action === 'like' ? 1 : 0),
      passes: cur.passes + (action === 'pass' ? 1 : 0),
      score: nextScore,
    });
  }
  return [...map.values()]
    .filter((a) => a.score > 0.05)
    .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name))
    .slice(0, 12);
}

function applyOptimisticVibe(prev: VibeData, anime: Anime | undefined, action: Action): VibeData {
  if (!anime) {
    return {
      ...prev,
      likes: prev.likes + (action === 'like' ? 1 : 0),
      passes: prev.passes + (action === 'pass' ? 1 : 0),
      total: prev.total + 1,
      lastAction: action,
    };
  }
  const visTags = getAnimeVisualStyles(anime);
  return {
    ...prev,
    genres: applyOptimisticAxes(prev.genres, anime.genres, action),
    themes: applyOptimisticAxes(prev.themes, anime.themes, action),
    visual: applyOptimisticAxes(prev.visual, visTags, action),
    visualCoverage:
      (prev.visualCoverage ?? 0) + ((action === 'like' || action === 'pass') && visTags.length > 0 ? 1 : 0),
    lastLikeGenres: action === 'like' ? anime.genres : prev.lastLikeGenres,
    likes: prev.likes + (action === 'like' ? 1 : 0),
    passes: prev.passes + (action === 'pass' ? 1 : 0),
    total: prev.total + 1,
    lastAction: action,
  };
}

const DECK_SIZE = 14;

function App() {
  const [tab, setTab] = useState<Tab>('discover');
  const [profile, setProfile] = useState<Profile | null>(null);
  const [options, setOptions] = useState<OptionsData>(EMPTY_OPTIONS);
  const [deck, setDeck] = useState<Recommendation[]>([]);
  const [history, setHistory] = useState<any[]>([]);
  const [library, setLibrary] = useState<any>(null);
  const [busy, setBusy] = useState(false);

  const [search, setSearch] = useState('');
  const [genreFilter, setGenreFilter] = useState('');
  const [themeFilter, setThemeFilter] = useState('');
  const [demographicFilter, setDemographicFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [yearFilter, setYearFilter] = useState('');
  const [sortFilter, setSortFilter] = useState<SortOption>('default');
  const [catalogPage, setCatalogPage] = useState(1);
  const [catalogTotal, setCatalogTotal] = useState(0);
  const [catalog, setCatalog] = useState<Anime[]>([]);

  const [expanded, setExpanded] = useState<number | null>(null);
  const [musubiOpen, setMusubiOpen] = useState(false);
  const [vibe, setVibe] = useState<VibeData>({ genres: [], themes: [], visual: [], lastLikeGenres: [], likes: 0, passes: 0, total: 0 });
  const [pivot, setPivot] = useState<{ active: boolean; reason: string | null }>({ active: false, reason: null });

  const swipedIdsRef = useRef<Set<number>>(new Set());
  const syncChainRef = useRef<Promise<void>>(Promise.resolve());
  const syncEpochRef = useRef(0);
  const pendingSwipesRef = useRef(0);

  const refresh = useCallback(async () => {
    if (!getToken()) return;
    syncEpochRef.current += 1;
    setBusy(true);
    try {
      await syncChainRef.current.catch(() => {});
      swipedIdsRef.current.clear();
      const [p, r, l, v] = await Promise.all([
        api<{ profile: Profile; history: any[] }>('/api/profile'),
        api<{ items: Recommendation[]; pivot: { active: boolean; reason: string | null } }>(`/api/recommendations?size=${DECK_SIZE}`),
        api<any>('/api/library'),
        api<VibeData>('/api/vibe'),
      ]);
      setProfile(p.profile);
      setHistory(p.history);
      setDeck(r.items);
      setPivot(r.pivot ?? { active: false, reason: null });
      setLibrary(l);
      setVibe(v);
    } catch (e) {
      toast.error(String(e));
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    if (tab !== 'library' || !profile) return;
    let active = true;
    void syncChainRef.current
      .catch(() => {})
      .then(() => api<any>('/api/library'))
      .then((l) => {
        if (active) setLibrary(l);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [tab, profile?.id]);

  useEffect(() => {
    let active = true,
      timer: number | undefined;
    const loadOptions = (attempt = 0) => {
      api<OptionsData>('/api/options')
        .then((data) => {
          if (!active) return;
          setOptions(data);
          if (getToken()) void refresh();
        })
        .catch((e) => {
          if (!active) return;
          if (attempt < 10) {
            timer = window.setTimeout(() => loadOptions(attempt + 1), 800);
            return;
          }
          toast.error('Không tải được danh sách tag từ /api/options: ' + String(e));
        });
    };
    loadOptions();
    return () => {
      active = false;
      if (timer !== undefined) clearTimeout(timer);
    };
  }, [refresh]);

  useEffect(() => {
    setCatalogPage(1);
  }, [search, genreFilter, themeFilter, demographicFilter, typeFilter, yearFilter, sortFilter, profile?.nsfwEnabled]);

  useEffect(() => {
    if (tab !== 'discover' || !profile) return;
    let active = true;
    const params = new URLSearchParams({ limit: String(DISCOVER_LIMIT), page: String(catalogPage) });
    if (search.trim()) params.set('q', search.trim());
    if (genreFilter) params.set('genre', genreFilter);
    if (themeFilter) params.set('theme', themeFilter);
    if (demographicFilter) params.set('demographic', demographicFilter);
    if (typeFilter) params.set('type', typeFilter);
    if (yearFilter) params.set('year', yearFilter);
    if (sortFilter !== 'default') params.set('sort', sortFilter);
    api<{ total: number; items: Anime[] }>('/api/anime?' + params.toString())
      .then((r) => {
        if (active) {
          setCatalog(r.items);
          setCatalogTotal(r.total);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [search, genreFilter, themeFilter, demographicFilter, typeFilter, yearFilter, sortFilter, catalogPage, tab, profile?.id, profile?.nsfwEnabled]);

  const nsfwThemeSet = useMemo(() => new Set(options.nsfwThemes ?? []), [options.nsfwThemes]);

  const create = async (p: Omit<Profile, 'id'>) => {
    setBusy(true);
    try {
      const r = await api<{ token: string; profile: Profile }>('/api/profile', { method: 'POST', body: JSON.stringify(p) });
      localStorage.setItem('animatch_session', r.token);
      setProfile(r.profile);
      await refresh();
      setTab('swipe');
      toast.success(`Chào ${r.profile.displayName}! Deck cá nhân hóa đã sẵn sàng.`);
    } catch (e) {
      toast.error(String(e));
    } finally {
      setBusy(false);
    }
  };

  const deckRef = useRef<Recommendation[]>([]);
  deckRef.current = deck;

  /** 0ms Optimistic Swipe: advance card & update Vibe Radar immediately, persist & soft-rerank in background. */
  const act = useCallback(
    async (animeId: number, action: Action) => {
      const epoch = syncEpochRef.current;
      const swipedAnime = deckRef.current.find((r) => r.anime.id === animeId)?.anime;
      swipedIdsRef.current.add(animeId);
      setDeck((prev) => prev.filter((r) => r.anime.id !== animeId));
      setHistory((prev) => [...prev, { id: Date.now(), animeId, action, createdAt: new Date().toISOString() }]);
      setVibe((prev) => applyOptimisticVibe(prev, swipedAnime, action));

      pendingSwipesRef.current += 1;
      syncChainRef.current = syncChainRef.current
        .catch(() => {})
        .then(async () => {
          try {
            const res = await api<{ ok: boolean; unlocked?: Array<{ id: number; title: string }> }>('/api/feedback', {
              method: 'POST',
              body: JSON.stringify({ animeId, action }),
            });
            if (action === 'watched' && res.unlocked?.length) {
              const list =
                res.unlocked.slice(0, 3).map((x) => x.title).join(', ') +
                (res.unlocked.length > 3 ? ` (+${res.unlocked.length - 3})` : '');
              toast.success(`Đã mở khóa & nạp vào deck: ${list}`, { duration: 6500 });
            }
          } catch (e) {
            swipedIdsRef.current.delete(animeId);
            toast.error(String(e));
            void refresh();
            return;
          } finally {
            pendingSwipesRef.current = Math.max(0, pendingSwipesRef.current - 1);
          }

          if (epoch !== syncEpochRef.current) return;
          // Coalesce re-rank fetches when user swipes rapidly; always fetch on the last queued swipe.
          if (pendingSwipesRef.current > 0) return;

          try {
            const [r, v] = await Promise.all([
              api<{ items: Recommendation[]; pivot: { active: boolean; reason: string | null } }>(`/api/recommendations?size=${DECK_SIZE}`),
              api<VibeData>('/api/vibe'),
            ]);
            if (epoch !== syncEpochRef.current) return;
            setVibe(v);
            setPivot(r.pivot ?? { active: false, reason: null });
            // Soft re-rank: preserve deck[0] currently visible under the user's hand, refresh tail seamlessly.
            setDeck((prev) => {
              const top = prev[0] && !swipedIdsRef.current.has(prev[0].anime.id) ? prev[0] : null;
              const fresh = r.items.filter(
                (item) => !swipedIdsRef.current.has(item.anime.id) && item.anime.id !== top?.anime.id
              );
              return top ? [top, ...fresh] : fresh;
            });
          } catch {}
        });
    },
    [refresh]
  );

  const undo = async () => {
    syncEpochRef.current += 1;
    setBusy(true);
    try {
      await syncChainRef.current.catch(() => {});
      swipedIdsRef.current.clear();
      await api('/api/feedback/undo', { method: 'POST' });
      const [p, r, v] = await Promise.all([
        api<{ profile: Profile; history: any[] }>('/api/profile'),
        api<{ items: Recommendation[]; pivot: { active: boolean; reason: string | null } }>(`/api/recommendations?size=${DECK_SIZE}`),
        api<VibeData>('/api/vibe'),
      ]);
      setProfile(p.profile);
      setHistory(p.history);
      setDeck(r.items);
      setPivot(r.pivot ?? { active: false, reason: null });
      setVibe(v);
      toast.info('Đã hoàn tác lượt quẹt gần nhất');
    } catch (e) {
      toast.error(String(e));
    } finally {
      setBusy(false);
    }
  };

  const bookmark = async (id: number) => {
    try {
      await api('/api/watchlist/' + id, { method: 'POST', body: '{}' });
      toast.success('Đã thêm vào Watchlist');
      api<any>('/api/library').then(setLibrary).catch(() => {});
    } catch (e) {
      toast.error(String(e));
    }
  };

  const libraryTransition = async (id: number, to: 'requeue' | 'like' | 'pass' | 'watched') => {
    setBusy(true);
    try {
      await api(`/api/library/${id}/transition`, { method: 'POST', body: JSON.stringify({ to }) });
      await refresh();
      toast.info(to === 'requeue' ? 'Đã đưa lại vào hàng chờ Swipe' : `Đã chuyển sang ${to}`);
    } catch (e) {
      toast.error(String(e));
    } finally {
      setBusy(false);
    }
  };

  const removeBookmark = async (id: number) => {
    try {
      await api(`/api/watchlist/${id}`, { method: 'DELETE' });
      await refresh();
      toast.info('Đã gỡ khỏi Watchlist');
    } catch (e) {
      toast.error(String(e));
    }
  };

  const saveProfile = async (next: Profile, silent = false) => {
    setBusy(true);
    try {
      await api('/api/profile', { method: 'PUT', body: JSON.stringify(next) });
      if (!next.nsfwEnabled) {
        if (isNsfwTag(genreFilter)) setGenreFilter('');
        if (isNsfwTag(themeFilter) || nsfwThemeSet.has(themeFilter)) setThemeFilter('');
      }
      await refresh();
      if (!silent) toast.success('Đã lưu sở thích · Deck mới đã cập nhật');
    } catch (e) {
      toast.error(String(e));
    } finally {
      setBusy(false);
    }
  };

  const applyNsfwChange = (next: boolean) => {
    if (!profile) return;
    const stripGenres = (xs?: string[]) => (next ? xs ?? [] : (xs ?? []).filter((x) => !isNsfwTag(x)));
    const stripThemes = (xs?: string[]) => (next ? xs ?? [] : (xs ?? []).filter((x) => !isNsfwTag(x) && !nsfwThemeSet.has(x)));
    void saveProfile(
      {
        ...profile,
        nsfwEnabled: next,
        genres: stripGenres(profile.genres),
        themes: stripThemes(profile.themes),
        pastGenres: stripGenres(profile.pastGenres),
        exploreGenres: stripGenres(profile.exploreGenres),
      },
      true
    ).then(() => {
      toast.info(next ? 'Đã bật 18+ NSFW Mode · Mở khóa Genres, Themes & Visual Radar 18+' : 'Đã tắt 18+ NSFW Mode');
    });
  };

  const toggleNsfw = () => {
    if (!profile || busy) return;
    const next = !profile.nsfwEnabled;
    if (next && !confirm('Cảnh báo nội dung 18+: Xác nhận bạn đủ 18 tuổi để bật NSFW Mode và nạp dữ liệu Hentai / Erotica / Ecchi?')) return;
    applyNsfwChange(next);
  };

  const toaster = (
    <Toaster theme="dark" position="bottom-right" closeButton toastOptions={{ className: 'animatch-sonner-toast' }} />
  );
  if (!profile)
    return (
      <MotionConfig reducedMotion="user">
        <GlobalApiProgressBar />
        <Intro options={options} onCreate={create} busy={busy} />
        {toaster}
      </MotionConfig>
    );

  const visibleGenres = profile.nsfwEnabled
    ? [...new Set([...options.genres, ...(options.nsfwGenres ?? [])])].sort()
    : options.genres;
  const visibleThemes = profile.nsfwEnabled
    ? [...new Set([...options.themes, ...(options.nsfwThemes ?? [])])].sort((a, b) => a.localeCompare(b))
    : options.themes;
  const popularSubGenres = (options.popularThemes ?? []).filter((t) => !visibleGenres.includes(t)).slice(0, 20);
  const counts = profile.nsfwEnabled ? options.nsfwTagCounts ?? options.tagCounts ?? {} : options.tagCounts ?? {};
  const popularDiscoverThemes = profile.nsfwEnabled
    ? [...(options.popularNsfwThemes ?? []).slice(0, 10), ...(options.popularThemes ?? []).slice(0, 6)]
        .filter((v, i, a) => a.indexOf(v) === i)
        .slice(0, 12)
    : (options.popularThemes ?? options.themes).slice(0, 12);
  const visibleTypes = profile.nsfwEnabled
    ? options.nsfwTypes?.length
      ? options.nsfwTypes
      : ['TV', 'Movie', 'OVA', 'ONA', 'Special', 'TV Short']
    : options.types?.length
    ? options.types
    : ['TV', 'Movie'];
  const maxYear = Math.min(new Date().getFullYear() + 1, options.years?.max ?? new Date().getFullYear());
  const recentYears = Array.from({ length: 7 }, (_, i) => maxYear - i).filter((y) => y >= 2018);
  const hasActiveFilters = Boolean(
    search.trim() || genreFilter || themeFilter || demographicFilter || typeFilter || yearFilter || sortFilter !== 'default'
  );
  const clearDiscoverFilters = () => {
    setSearch('');
    setGenreFilter('');
    setThemeFilter('');
    setDemographicFilter('');
    setTypeFilter('');
    setYearFilter('');
    setSortFilter('default');
    setCatalogPage(1);
  };
  const totalPages = Math.max(1, Math.ceil(catalogTotal / DISCOVER_LIMIT));
  const heroFeatured = deck.length >= 3 ? deck.slice(0, 3).map((d) => d.anime) : catalog.slice(0, 3);

  const expandedAnime =
    expanded !== null
      ? [
          ...catalog,
          ...deck.map((x) => x.anime),
          ...(library?.liked || []),
          ...(library?.passed || []),
          ...(library?.watched || []),
          ...(library?.watchlist || []),
        ].find((x) => x.id === expanded)
      : null;

  const nav: [Tab, React.ReactNode, string][] = [
    ['discover', <Compass size={16} strokeWidth={1.5} />, 'Discover'],
    ['swipe', <Flame size={16} strokeWidth={1.5} />, 'Swipe Mode'],
    ['library', <BookMarked size={16} strokeWidth={1.5} />, 'My Library'],
    ['profile', <Settings2 size={16} strokeWidth={1.5} />, 'Preferences'],
    ['benchmark', <ChartColumn size={16} strokeWidth={1.5} />, 'Benchmark'],
  ];

  return (
    <MotionConfig reducedMotion="user">
      <GlobalApiProgressBar />
      <div className="layout">
        <aside className="sidebar">
          <Logo onEasterEgg={() => setMusubiOpen(true)} />
          <nav>
            {nav.map(([k, icon, label]) => (
              <button
                key={k}
                type="button"
                aria-label={label}
                title={label}
                className={'nav-button ' + (tab === k ? 'active' : '')}
                onClick={() => setTab(k)}
              >
                <div className="nav-content">
                  {icon}
                  <span className="nav-label-text">{label}</span>
                </div>
                {tab === k && (
                  <motion.div
                    layoutId="sidebar-nav-indicator"
                    className="nav-indicator"
                    transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                  />
                )}
              </button>
            ))}
          </nav>
          <div className="sidebar-bottom">
            <div className="sidebar-stats">
              <div>
                <b>{history.length}</b>
                <span>SWIPES</span>
              </div>
              <div>
                <b>{library?.liked?.length ?? 0}</b>
                <span>LIKED</span>
              </div>
              <div>
                <b>{library?.watchlist?.length ?? 0}</b>
                <span>SAVED</span>
              </div>
            </div>
            <button className="profile-button" onClick={() => setTab('profile')}>
              <div className="avatar">{profile.displayName.slice(0, 1).toUpperCase()}</div>
              <div>
                <b>{profile.displayName}</b>
                <small>{modeLabel(profile.mode).toUpperCase()}</small>
              </div>
              <ChevronRight size={15} strokeWidth={1.5} />
            </button>
          </div>
        </aside>

        <main>
          <div className="topbar">
            <div className="breadcrumb">
              ANIMATCH <span>/</span> {tab.toUpperCase()}
            </div>
            <div className="topbar-right">
              <span className="topbar-mode">{modeLabel(profile.mode)}</span>
              <button
                type="button"
                className={'nsfw-toggle ' + (profile.nsfwEnabled ? 'on' : '')}
                disabled={busy}
                onClick={toggleNsfw}
                aria-pressed={Boolean(profile.nsfwEnabled)}
                title="Bật/tắt chế độ NSFW (18+)"
              >
                <span className="nsfw-pill" />
                <span>18+ NSFW {profile.nsfwEnabled ? 'ON' : 'OFF'}</span>
              </button>
            </div>
          </div>

          <div className="page">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={tab}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.16, ease: EASE_OUT_EXPO }}
              >
                {tab === 'discover' && (
                  <>
                    <DiscoverHero
                      featured={heroFeatured}
                      totalAnime={(options.totalCount ?? 0) + (profile.nsfwEnabled ? options.nsfwCount ?? 0 : 0)}
                      totalGenresCount={visibleGenres.length + popularSubGenres.length}
                      onStartSwipe={() => setTab('swipe')}
                      onInspect={(id) => setExpanded(id)}
                    />
                    <div className="section-head">
                      <h2>Browse Anime</h2>
                      <span className="section-count">
                        {catalogTotal.toLocaleString()} RESULTS{totalPages > 1 ? ` · PAGE ${catalogPage}/${totalPages}` : ''}
                      </span>
                    </div>
                    <div className="discover-filters">
                      <div className="filters-top">
                        <label className="filter-search">
                          <Search size={15} strokeWidth={1.5} />
                          <input placeholder="Search anime titles..." value={search} onChange={(e) => setSearch(e.target.value)} />
                        </label>
                        <label className="filter-select compact">
                          <SlidersHorizontal size={14} strokeWidth={1.5} />
                          <select aria-label="Sort order" value={sortFilter} onChange={(e) => setSortFilter(e.target.value as SortOption)}>
                            <option value="default">Catalog order</option>
                            <option value="score">Top rated (★)</option>
                            <option value="popular">Most popular</option>
                            <option value="newest">Newest first</option>
                            <option value="title">Title A → Z</option>
                          </select>
                        </label>
                        {hasActiveFilters && (
                          <button type="button" className="quiet clear-filters" onClick={clearDiscoverFilters}>
                            <X size={14} strokeWidth={1.5} /> Reset
                          </button>
                        )}
                      </div>
                      <div className="filters-grid">
                        <label className="filter-select">
                          <select aria-label="Filter by genre" value={genreFilter} onChange={(e) => setGenreFilter(e.target.value)}>
                            <option value="">All genres &amp; sub-genres ({visibleGenres.length + popularSubGenres.length})</option>
                            <optgroup label="Core Genres">
                              {visibleGenres.map((g) => (
                                <option key={'g:' + g} value={g}>
                                  {g}
                                  {counts[g] ? ` (${counts[g]})` : ''}
                                </option>
                              ))}
                            </optgroup>
                            {popularSubGenres.length > 0 && (
                              <optgroup label="Popular Sub-Genres">
                                {popularSubGenres.map((t) => (
                                  <option key={'sg:' + t} value={t}>
                                    {t}
                                    {counts[t] ? ` (${counts[t]})` : ''}
                                  </option>
                                ))}
                              </optgroup>
                            )}
                          </select>
                        </label>
                        <label className="filter-select">
                          <select aria-label="Filter by theme" value={themeFilter} onChange={(e) => setThemeFilter(e.target.value)}>
                            <option value="">All themes ({visibleThemes.length})</option>
                            {(options.popularThemes?.length ?? 0) > 0 && (
                              <optgroup label="Popular Themes">
                                {(options.popularThemes ?? []).slice(0, 24).map((t) => (
                                  <option key={'pop:' + t} value={t}>
                                    {t}
                                    {counts[t] ? ` (${counts[t]})` : ''}
                                  </option>
                                ))}
                              </optgroup>
                            )}
                            {profile.nsfwEnabled && (options.popularNsfwThemes?.length ?? 0) > 0 && (
                              <optgroup label="18+ Popular Themes">
                                {(options.popularNsfwThemes ?? []).slice(0, 24).map((t) => (
                                  <option key={'npop:' + t} value={t}>
                                    {t}
                                    {counts[t] ? ` (${counts[t]})` : ''}
                                  </option>
                                ))}
                              </optgroup>
                            )}
                            <optgroup label="All Themes (A–Z)">
                              {visibleThemes.map((t) => (
                                <option key={'all:' + t} value={t}>
                                  {t}
                                </option>
                              ))}
                            </optgroup>
                          </select>
                        </label>
                        <label className="filter-select">
                          <select aria-label="Filter by demographic" value={demographicFilter} onChange={(e) => setDemographicFilter(e.target.value)}>
                            <option value="">All demographics</option>
                            {options.demographics.map((d) => (
                              <option key={d} value={d}>
                                {d}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label className="filter-select">
                          <select aria-label="Filter by type" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
                            <option value="">All types</option>
                            {visibleTypes.map((t) => (
                              <option key={t} value={t}>
                                {t}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label className="filter-select">
                          <select aria-label="Filter by year" value={yearFilter} onChange={(e) => setYearFilter(e.target.value)}>
                            <option value="">All years</option>
                            <optgroup label="By Decade">
                              <option value="2020s">2020s (2020–2029)</option>
                              <option value="2010s">2010s (2010–2019)</option>
                              <option value="2000s">2000s (2000–2009)</option>
                              <option value="1990s">1990s (1990–1999)</option>
                              <option value="classic">Classic (&lt;1990)</option>
                            </optgroup>
                            <optgroup label="Recent Years">
                              {recentYears.map((y) => (
                                <option key={y} value={String(y)}>
                                  {y}
                                </option>
                              ))}
                            </optgroup>
                          </select>
                        </label>
                      </div>
                      {popularDiscoverThemes.length > 0 && (
                        <div className="quick-themes">
                          <span className="quick-themes-label">{profile.nsfwEnabled ? '18+ / THEMES:' : 'SUB-GENRES:'}</span>
                          {popularDiscoverThemes.map((t) => (
                            <button
                              key={t}
                              type="button"
                              className={'chip mini ' + (themeFilter === t ? 'picked' : '')}
                              onClick={() => setThemeFilter((cur) => (cur === t ? '' : t))}
                            >
                              {t}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                    {catalog.length > 0 ? (
                      <div className="anime-grid">
                        {catalog.map((a) => (
                          <button className="anime-tile" key={a.id} onClick={() => setExpanded(a.id)}>
                            <Poster anime={a} />
                          </button>
                        ))}
                      </div>
                    ) : (
                      <div className="empty">Không tìm thấy anime phù hợp với bộ lọc hiện tại.</div>
                    )}
                    {totalPages > 1 && (
                      <div className="pagination-bar">
                        <button type="button" className="quiet" disabled={catalogPage <= 1} onClick={() => setCatalogPage((p) => Math.max(1, p - 1))}>
                          <ChevronLeft size={14} strokeWidth={1.5} /> Prev
                        </button>
                        <span className="muted">
                          Trang {catalogPage} / {totalPages} ({catalogTotal.toLocaleString()} anime)
                        </span>
                        <button
                          type="button"
                          className="quiet"
                          disabled={catalogPage >= totalPages}
                          onClick={() => setCatalogPage((p) => Math.min(totalPages, p + 1))}
                        >
                          Next <ChevronRight size={14} strokeWidth={1.5} />
                        </button>
                      </div>
                    )}
                  </>
                )}

                {tab === 'swipe' && (
                  <SwipeExperience
                    deck={deck}
                    vibe={vibe}
                    pivot={pivot}
                    busy={busy}
                    onAction={act}
                    onUndo={undo}
                    onBookmark={bookmark}
                    historyCount={history.length}
                    renderFranchise={(id) => <FranchiseNotice animeId={id} onChanged={() => void refresh()} />}
                  />
                )}

                {tab === 'library' && (
                  <>
                    <div className="section-head">
                      <h1>My Library.</h1>
                      <button className="quiet" onClick={refresh}>
                        <RefreshCw size={14} strokeWidth={1.5} /> Refresh
                      </button>
                    </div>
                    <div className="stats">
                      <div>
                        <b>{history.length}</b>
                        <span>SWIPES</span>
                      </div>
                      <div>
                        <b>{library?.liked?.length ?? 0}</b>
                        <span>LIKED</span>
                      </div>
                      <div>
                        <b>{library?.watched?.length ?? 0}</b>
                        <span>WATCHED</span>
                      </div>
                      <div>
                        <b>{library?.watchlist?.length ?? 0}</b>
                        <span>WATCHLIST</span>
                      </div>
                    </div>
                    <PickTonight onBookmark={bookmark} />
                    {(['liked', 'passed', 'watched', 'watchlist'] as const).map((k) => (
                      <section key={k} className="library-section">
                        <h2>
                          {k === 'liked' ? (
                            <>
                              <Heart size={18} strokeWidth={1.5} /> Liked Anime
                            </>
                          ) : k === 'passed' ? (
                            <>
                              <X size={18} strokeWidth={1.5} /> Passed Anime
                            </>
                          ) : k === 'watched' ? (
                            <>
                              <Check size={18} strokeWidth={1.5} /> Watched Anime
                            </>
                          ) : (
                            <>
                              <BookMarked size={18} strokeWidth={1.5} /> Watchlist
                            </>
                          )}
                        </h2>
                        <div className="anime-grid">
                          {(library?.[k] ?? []).filter(Boolean).map((a: Anime) => (
                            <div className="library-item" key={a.id}>
                              <button className="anime-tile" onClick={() => setExpanded(a.id)}>
                                <Poster anime={a} />
                              </button>
                              <div className="library-tools">
                                {k === 'watchlist' ? (
                                  <button onClick={() => void removeBookmark(a.id)}>Remove</button>
                                ) : (
                                  <>
                                    <button disabled={busy} onClick={() => void libraryTransition(a.id, 'requeue')}>
                                      Back to deck
                                    </button>
                                    {k !== 'passed' && (
                                      <button disabled={busy} onClick={() => void libraryTransition(a.id, 'pass')}>
                                        Pass
                                      </button>
                                    )}
                                    {k === 'passed' && (
                                      <button disabled={busy} onClick={() => void libraryTransition(a.id, 'like')}>
                                        Like
                                      </button>
                                    )}
                                  </>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                        {!library?.[k]?.length && <p className="muted">Chưa có anime nào.</p>}
                      </section>
                    ))}
                  </>
                )}

                {tab === 'profile' && (
                  <ProfileEditor
                    profile={profile}
                    options={options}
                    save={saveProfile}
                    reset={() => {
                      localStorage.removeItem('animatch_session');
                      location.reload();
                    }}
                    busy={busy}
                  />
                )}

                {tab === 'benchmark' && (
                  <>
                    <h1>Benchmark Suite.</h1>
                    <p className="muted">Benchmark chuyên sâu chạy độc lập bằng Node.js, không ảnh hưởng tới profile của bạn.</p>
                    <div className="benchmark-grid">
                      {[
                        ['Eye-Candy First', 'Ưu tiên thẩm mỹ, phong cách hình ảnh và đặc trưng thị giác.'],
                        ['Content First', 'Ưu tiên thể loại, mô típ và chiều sâu nội dung.'],
                        ['Lapsed User', 'Giả lập người dùng quay lại khám phá sau thời gian dài.'],
                      ].map(([a, b]) => (
                        <div className="benchmark-box" key={a}>
                          <h2>{a}</h2>
                          <p>{b}</p>
                        </div>
                      ))}
                    </div>
                    <div className="why">
                      <b>Chạy bằng CLI</b>
                      <pre>npm run benchmark</pre>
                      <p>
                        Kết quả nhật ký tuần tự được xuất dạng CSV trong thư mục benchmarks/results. Đây là phản hồi synthetic, không phải hành vi người dùng thật.
                      </p>
                    </div>
                  </>
                )}
              </motion.div>
            </AnimatePresence>
          </div>
        </main>

        <AnimatePresence>
          {expandedAnime && (
            <AnimeDetailScreen
              key={expandedAnime.id}
              anime={expandedAnime}
              explanation={deck.find((x) => x.anime.id === expandedAnime.id)?.explanation}
              onClose={() => setExpanded(null)}
              onBookmark={() => void bookmark(expandedAnime.id)}
              franchise={<FranchiseNotice animeId={expandedAnime.id} onChanged={() => void refresh()} />}
            />
          )}
        </AnimatePresence>

        <AnimatePresence>
          {musubiOpen && (
            <MusubiPortal key="musubi-portal" apiFetch={api} displayName={profile.displayName} onExit={() => setMusubiOpen(false)} />
          )}
        </AnimatePresence>
        {toaster}
      </div>
    </MotionConfig>
  );
}

function ProfileEditor({
  profile,
  options,
  save,
  reset,
  busy,
}: {
  profile: Profile;
  options: OptionsData;
  save: (p: Profile) => void;
  reset: () => void;
  busy: boolean;
}) {
  const [name, setName] = useState(profile.displayName);
  const [g, setG] = useState(profile.genres);
  const [themes, setThemes] = useState(profile.themes);
  const [demographics, setDemographics] = useState(profile.demographics || []);
  const [mode, setMode] = useState<DiscoveryMode>(profile.mode);
  const [length, setLength] = useState(profile.lengthPreference ?? 'all');
  const [nsfw, setNsfw] = useState(Boolean(profile.nsfwEnabled));
  const [demoSort, setDemoSort] = useState<TagSortMode>('count');
  const demoTooltip = useTagTooltip();
  const nsfwThemeSet = useMemo(() => new Set(options.nsfwThemes ?? []), [options.nsfwThemes]);
  const demoCounts = options.demographicCounts ?? options.tagCounts ?? {};
  const sortedDemographics = useMemo(
    () => sortTags(options.demographics, demoSort, demoCounts),
    [options.demographics, demoSort, demoCounts]
  );

  useEffect(() => {
    setNsfw(Boolean(profile.nsfwEnabled));
    setG(profile.genres);
    setThemes(profile.themes);
    setDemographics(profile.demographics || []);
  }, [profile.nsfwEnabled, profile.genres, profile.themes, profile.demographics]);

  const tog = (items: string[], set: (v: string[]) => void, s: string) =>
    set(items.includes(s) ? items.filter((x) => x !== s) : [...items, s]);

  const onSwitchNsfw = () => {
    const next = !nsfw;
    if (next && !confirm('Cảnh báo nội dung 18+: Xác nhận bạn đủ 18 tuổi để bật NSFW Mode?')) return;
    setNsfw(next);
    if (!next) {
      setG((old) => old.filter((x) => !isNsfwTag(x)));
      setThemes((old) => old.filter((x) => !isNsfwTag(x) && !nsfwThemeSet.has(x)));
    }
  };

  return (
    <div className="preferences">
      <h1>Fine-tune your taste.</h1>
      <p>Chọn từ 60+ thể loại &amp; sub-genre, cùng Demographics và chế độ gợi ý. Thay đổi áp dụng ngay cho các deck tiếp theo.</p>
      <label className="field">
        Tên hiển thị
        <input value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      <div className="nsfw-panel">
        <div>
          <b>NSFW MODE (18+)</b>
          <p>
            Khi tắt, toàn bộ anime Hentai / Erotica / Ecchi và Themes 18+ bị ẩn. Khi bật, dữ liệu 18+ ({options.nsfwCount ?? 0} bộ) sẽ được mở khóa.
          </p>
        </div>
        <button type="button" className={'nsfw-toggle ' + (nsfw ? 'on' : '')} onClick={onSwitchNsfw} aria-pressed={nsfw}>
          <span className="nsfw-pill" />
          <span>{nsfw ? 'ĐANG BẬT' : 'ĐANG TẮT'}</span>
        </button>
      </div>

      <RichGenrePicker
        options={options}
        selectedGenres={g}
        selectedThemes={themes}
        onChangeGenres={setG}
        onChangeThemes={setThemes}
        nsfwEnabled={nsfw}
      />

      <div className="pref-section-card">
        <div className="pref-section-head">
          <h3>DEMOGRAPHICS · {demographics.length} SELECTED</h3>
          <SortSegmented value={demoSort} onChange={setDemoSort} label="Sắp xếp Demographics" />
        </div>
        <div className="chipset">
          {sortedDemographics.map((x) => {
            const cnt = demoCounts[x];
            return (
              <button
                type="button"
                className={'chip ' + (demographics.includes(x) ? 'picked' : '')}
                key={x}
                onClick={() => tog(demographics, setDemographics, x)}
                {...demoTooltip.bind(x)}
              >
                {x}
                {cnt ? <em className="chip-num">{cnt >= 1000 ? `${(cnt / 1000).toFixed(1)}k` : cnt}</em> : null}
              </button>
            );
          })}
        </div>
        <TagHoverTooltip tip={demoTooltip.tip} />
      </div>

      <div className="pref-section-card">
        <h3>DISCOVERY MODE</h3>
        <div className="chipset">
          {(['eyecandy', 'content', 'lapsed'] as DiscoveryMode[]).map((x) => (
            <button type="button" className={'chip ' + (mode === x ? 'picked' : '')} key={x} onClick={() => setMode(x)}>
              {modeLabel(x)}
            </button>
          ))}
        </div>
        <LengthPicker value={length} onChange={setLength} />
        <p className="muted" style={{ marginBottom: 0 }}>
          Visual Vibe (Style, Palette, Lighting, Tone, Era) được học tự động từ SigLIP &amp; poster sau mỗi lượt tương tác.
        </p>
      </div>

      <div className="action-row">
        <button
          className="primary"
          disabled={busy}
          onClick={() =>
            save({
              ...profile,
              displayName: name,
              mode,
              genres: nsfw ? g : g.filter((x) => !isNsfwTag(x)),
              themes: nsfw ? themes : themes.filter((x) => !isNsfwTag(x) && !nsfwThemeSet.has(x)),
              demographics,
              artstyles: profile.artstyles ?? [],
              lengthPreference: length,
              nsfwEnabled: nsfw,
            })
          }
        >
          Save preferences <Check size={15} strokeWidth={1.5} />
        </button>
        <button
          className="quiet"
          onClick={() => {
            if (confirm('Đổi phiên ẩn danh? Lịch sử cũ sẽ không còn truy cập được nếu mất token.')) reset();
          }}
        >
          <LogOut size={14} strokeWidth={1.5} /> New profile
        </button>
      </div>
    </div>
  );
}

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
