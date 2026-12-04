import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { toast } from 'sonner';
import {
  BookText,
  Compass,
  Disc3,
  ExternalLink,
  Headphones,
  Heart,
  Infinity as InfinityIcon,
  ListMusic,
  Music,
  Pause,
  Play,
  RefreshCw,
  Sparkles,
  Volume2,
  X,
  Youtube,
  Zap,
} from 'lucide-react';
import {
  computeMusicalCuePoints,
  computeTransitionPlan,
  pickOrbitSatellites,
  type OtoBridgeResponse,
  type OtoTrack,
  type OtoTransitionPlan,
} from '@animatch/shared';
import {
  OtoAudioEngine,
  type OtoTransitionMode,
  type OtoVisualFrame,
} from '../lib/otoAudioEngine';
import { InlineConceptProgress } from './ConceptProgressBar';

interface OtoLyricsPayload {
  id: string;
  isInstrumental: boolean;
  lyrics: string | null;
  lyricsSource: string | null;
  songMeaning: string | null;
}

const RING_SIZE = 400;
const CX = RING_SIZE / 2;
const CY = RING_SIZE / 2;
const RING_R = 148;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_R;

function polarToCartesian(cx: number, cy: number, r: number, progress01: number): { x: number; y: number } {
  const angleRad = (progress01 * 360 - 90) * (Math.PI / 180);
  return {
    x: cx + r * Math.cos(angleRad),
    y: cy + r * Math.sin(angleRad),
  };
}

function describeArc(cx: number, cy: number, r: number, startP: number, endP: number): string {
  const s = ((startP % 1) + 1) % 1;
  const e = ((endP % 1) + 1) % 1;
  const span = e >= s ? e - s : 1 - s + e;
  if (span <= 0.002) return '';
  const start = polarToCartesian(cx, cy, r, s);
  const end = polarToCartesian(cx, cy, r, e);
  const largeArc = span > 0.5 ? 1 : 0;
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 ${largeArc} 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

function formatSec(s: number): string {
  const clamped = Math.max(0, Math.floor(s));
  const m = Math.floor(clamped / 60);
  const rem = clamped % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export function OtoMatchOrbit({
  apiFetch,
}: {
  apiFetch: <T>(path: string, opt?: RequestInit) => Promise<T>;
}) {
  const [data, setData] = useState<OtoBridgeResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTrackId, setActiveTrackId] = useState<string | null>(null);
  const [transitionMode, setTransitionMode] = useState<OtoTransitionMode>('wait');
  const [volume, setVolume] = useState(0.85);
  const [linerTab, setLinerTab] = useState<'meaning' | 'lyrics' | 'mixtape'>('meaning');
  const [showYoutube, setShowYoutube] = useState(false);
  const [catalogOpen, setCatalogOpen] = useState(false);
  const [catalogGenre, setCatalogGenre] = useState('');
  const [catalogSearch, setCatalogSearch] = useState('');
  const [syncingOtoDb, setSyncingOtoDb] = useState(false);
  const [discoverQuery, setDiscoverQuery] = useState('');
  const [discoverBusy, setDiscoverBusy] = useState(false);
  const [extraTracks, setExtraTracks] = useState<OtoTrack[]>([]);
  const [hydratedPreviews, setHydratedPreviews] = useState<
    Record<string, { previewUrl: string | null; streamUrl: string | null; artworkUrl: string; appleMusicUrl?: string }>
  >({});

  const [lyricsCache, setLyricsCache] = useState<Record<string, OtoLyricsPayload>>({});
  const [lyricsLoading, setLyricsLoading] = useState(false);
  const [sessionTrail, setSessionTrail] = useState<Array<{ track: OtoTrack; transitionNote?: string }>>([]);
  const [frame, setFrame] = useState<OtoVisualFrame>({
    phase: 'idle',
    playing: false,
    trackId: null,
    currentTime: 0,
    duration: 30,
    progress: 0,
    loopCount: 0,
    cueLayout: null,
    energyProfile: [],
    fftBins: new Array(48).fill(0),
    armedTrack: null,
    armedPlan: null,
    targetCueSec: null,
    countdownSec: null,
    smartSkipOffer: null,
    crossfadeProgress: 0,
    lastJumpArc: null,
  });

  const engineRef = useRef<OtoAudioEngine | null>(null);
  const requestedLyricsRef = useRef<Set<string>>(new Set());
  const requestedPreviewRef = useRef<Set<string>>(new Set());
  const listenedMarkedRef = useRef<Set<string>>(new Set());
  const pendingPlanNoteRef = useRef<string | undefined>(undefined);

  const load = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      try {
        const res = await apiFetch<OtoBridgeResponse>('/api/musubi/oto');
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

  const allTracks = useMemo(() => {
    const merged: OtoTrack[] = [];
    const seen = new Set<string>();
    for (const raw of [...(data?.allTracks ?? []), ...extraTracks]) {
      if (seen.has(raw.id)) continue;
      seen.add(raw.id);
      const patch = hydratedPreviews[raw.id];
      merged.push(
        patch
          ? {
              ...raw,
              previewUrl: patch.previewUrl ?? raw.previewUrl,
              streamUrl: patch.streamUrl ?? raw.streamUrl,
              artworkUrl: patch.artworkUrl || raw.artworkUrl,
              appleMusicUrl: patch.appleMusicUrl || raw.appleMusicUrl,
            }
          : raw
      );
    }
    return merged;
  }, [data?.allTracks, extraTracks, hydratedPreviews]);

  const catalogGenres = useMemo(() => {
    const counts = new Map<string, number>();
    for (const t of allTracks) {
      for (const g of t.musicGenres) counts.set(g, (counts.get(g) ?? 0) + 1);
    }
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([name, count]) => ({ name, count }));
  }, [allTracks]);

  const filteredCatalog = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase();
    return allTracks.filter((t) => {
      if (catalogGenre && !t.musicGenres.includes(catalogGenre)) return false;
      if (q) {
        return (
          t.title.toLowerCase().includes(q) ||
          t.artist.toLowerCase().includes(q) ||
          t.album.toLowerCase().includes(q) ||
          t.musicGenres.some((g) => g.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [allTracks, catalogGenre, catalogSearch]);

  const hydratePreview = useCallback(
    async (track: OtoTrack): Promise<OtoTrack> => {
      if (track.streamUrl || track.previewUrl) return track;
      if (hydratedPreviews[track.id]) {
        const p = hydratedPreviews[track.id];
        return {
          ...track,
          previewUrl: p.previewUrl ?? track.previewUrl,
          streamUrl: p.streamUrl ?? track.streamUrl,
          artworkUrl: p.artworkUrl || track.artworkUrl,
          appleMusicUrl: p.appleMusicUrl || track.appleMusicUrl,
        };
      }
      if (requestedPreviewRef.current.has(track.id)) return track;
      requestedPreviewRef.current.add(track.id);
      try {
        const res = await apiFetch<{
          id: string;
          previewUrl: string | null;
          streamUrl: string | null;
          artworkUrl: string;
          appleMusicUrl?: string;
        }>(`/api/musubi/oto/${encodeURIComponent(track.id)}/preview`);
        setHydratedPreviews((prev) => ({ ...prev, [track.id]: res }));
        return {
          ...track,
          previewUrl: res.previewUrl ?? track.previewUrl,
          streamUrl: res.streamUrl ?? track.streamUrl,
          artworkUrl: res.artworkUrl || track.artworkUrl,
          appleMusicUrl: res.appleMusicUrl || track.appleMusicUrl,
        };
      } catch {
        return track;
      }
    },
    [apiFetch, hydratedPreviews]
  );

  const currentTrack: OtoTrack | null = useMemo(() => {
    if (activeTrackId) {
      const hit = allTracks.find((t) => t.id === activeTrackId);
      if (hit) return hit;
    }
    // Prefer the highest-match playable track with real preview audio
    return (
      allTracks.find((t) => Boolean(t.streamUrl || t.previewUrl)) ??
      allTracks[0] ??
      null
    );
  }, [activeTrackId, allTracks]);

  // Seed initial track into Session Tape Trail
  useEffect(() => {
    if (!currentTrack) return;
    setSessionTrail((prev) => {
      if (prev.length === 0) return [{ track: currentTrack }];
      return prev;
    });
  }, [currentTrack]);

  // Initialize Dual-Deck Web Audio Engine once
  useEffect(() => {
    const engine = new OtoAudioEngine({
      onTrackChange: (track, viaTransition) => {
        setActiveTrackId(track.id);
        setShowYoutube(false);
        const note = viaTransition ? pendingPlanNoteRef.current : undefined;
        pendingPlanNoteRef.current = undefined;
        setSessionTrail((prev) => {
          if (prev[prev.length - 1]?.track.id === track.id) return prev;
          return [...prev.slice(-14), { track, transitionNote: note }];
        });
        if (viaTransition) {
          toast.success(`Chuyển mượt sang "${track.title}" (${track.bpm} BPM)`);
        }
      },
      onError: (msg) => toast.info(msg),
    });
    engineRef.current = engine;

    let rafId = 0;
    const loopRaf = () => {
      setFrame(engine.getVisualFrame());
      rafId = window.requestAnimationFrame(loopRaf);
    };
    rafId = window.requestAnimationFrame(loopRaf);

    return () => {
      window.cancelAnimationFrame(rafId);
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    engineRef.current?.setVolume(volume);
  }, [volume]);

  const recentTrailIds = useMemo(
    () => new Set(sessionTrail.slice(-5).map((x) => x.track.id)),
    [sessionTrail]
  );

  // Pick 3 Branching Transition Satellites (Same Orbit, Lift Energy ↑, Deep Drift ↓)
  const satellites = useMemo(() => {
    if (!currentTrack || allTracks.length < 2) return [];
    return pickOrbitSatellites(currentTrack, allTracks, recentTrailIds);
  }, [currentTrack, allTracks, recentTrailIds]);

  // Preload current track + 3 next satellites silently (hydrating iTunes preview on demand if needed) so DJ transitions have 0ms latency!
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine || !currentTrack) return;
    void hydratePreview(currentTrack).then((ready) => {
      if (ready.streamUrl || ready.previewUrl) void engine.preloadTrack(ready);
    });
    for (const sat of satellites) {
      void hydratePreview(sat.track).then((ready) => {
        if (ready.streamUrl || ready.previewUrl) void engine.preloadTrack(ready);
      });
    }
  }, [currentTrack, satellites, hydratePreview]);

  // Implicit listening signal: if user loops a track for >= 1 full loop, gently record 'listened' once
  useEffect(() => {
    if (!currentTrack || frame.loopCount < 1) return;
    if (listenedMarkedRef.current.has(currentTrack.id)) return;
    listenedMarkedRef.current.add(currentTrack.id);
    void apiFetch('/api/musubi/oto/feedback', {
      method: 'POST',
      body: JSON.stringify({
        itemId: currentTrack.id,
        action: 'listened',
        title: currentTrack.title,
        tags: currentTrack.musicGenres,
        meta: { artist: currentTrack.artist },
      }),
    }).catch(() => {});
  }, [apiFetch, currentTrack, frame.loopCount]);

  // Lazy LRCLIB lyrics lookup for active track
  useEffect(() => {
    if (!currentTrack) return;
    if (currentTrack.lyrics || currentTrack.isInstrumental) return;
    if (lyricsCache[currentTrack.id] || requestedLyricsRef.current.has(currentTrack.id)) return;
    requestedLyricsRef.current.add(currentTrack.id);
    let live = true;
    setLyricsLoading(true);
    apiFetch<OtoLyricsPayload>(`/api/musubi/oto/${encodeURIComponent(currentTrack.id)}/lyrics`)
      .then((res) => {
        if (live && res) setLyricsCache((prev) => ({ ...prev, [currentTrack.id]: res }));
      })
      .catch(() => {
        if (live) {
          setLyricsCache((prev) => ({
            ...prev,
            [currentTrack.id]: {
              id: currentTrack.id,
              isInstrumental: Boolean(currentTrack.isInstrumental),
              lyrics: null,
              lyricsSource: null,
              songMeaning: currentTrack.songMeaning ?? null,
            },
          }));
        }
      })
      .finally(() => {
        if (live) setLyricsLoading(false);
      });
    return () => {
      live = false;
    };
  }, [apiFetch, currentTrack, lyricsCache]);

  const savedIds = useMemo(() => new Set((data?.saved ?? []).filter((s) => s.action === 'want').map((s) => s.id)), [data?.saved]);

  const handleTogglePlay = useCallback(async () => {
    if (!currentTrack || !engineRef.current) return;
    setShowYoutube(false);
    const ready = await hydratePreview(currentTrack);
    await engineRef.current.togglePlay(ready);
  }, [currentTrack, hydratePreview]);

  const handleArmTransition = useCallback(
    async (nextTrack: OtoTrack, plan?: OtoTransitionPlan) => {
      if (!currentTrack || !engineRef.current) return;
      if (nextTrack.id === currentTrack.id) return;
      setShowYoutube(false);
      const ready = await hydratePreview(nextTrack);
      const resolvedPlan = plan ?? computeTransitionPlan(currentTrack, ready);
      pendingPlanNoteRef.current = `${resolvedPlan.score}% · Δ${resolvedPlan.bpmDelta} BPM`;
      engineRef.current.armTransition(ready, resolvedPlan, transitionMode);
    },
    [currentTrack, transitionMode, hydratePreview]
  );

  const handleDiscoverItunes = useCallback(
    async (term: string) => {
      const clean = term.trim();
      if (!clean) return;
      setDiscoverBusy(true);
      try {
        const res = await apiFetch<{ query: string; tracks: OtoTrack[] }>(
          `/api/musubi/oto/discover?q=${encodeURIComponent(clean)}`
        );
        if (res.tracks.length === 0) {
          toast.info(`Không tìm thấy thêm bài hát có preview trên iTunes JP cho "${clean}".`);
          return;
        }
        setExtraTracks((prev) => {
          const ids = new Set(prev.map((x) => x.id));
          const fresh = res.tracks.filter((x) => !ids.has(x.id));
          return [...fresh, ...prev];
        });
        toast.success(`Đã mở rộng thêm ${res.tracks.length} bài nhạc Nhật thật từ iTunes JP ("${clean}")!`);
      } catch (e) {
        toast.error(String(e));
      } finally {
        setDiscoverBusy(false);
      }
    },
    [apiFetch]
  );

  const syncDeepOtoDb = useCallback(async () => {
    setSyncingOtoDb(true);
    try {
      const res = await apiFetch<{ ok: boolean; synced: number }>('/api/musubi/oto/sync', {
        method: 'POST',
        body: '{}',
      });
      toast.success(`Đã đồng bộ ${res.synced} bài nhạc Nhật thật từ iTunes JP vào PostgreSQL!`);
      await load(true);
    } catch (e) {
      toast.error(String(e));
    } finally {
      setSyncingOtoDb(false);
    }
  }, [apiFetch, load]);

  const handleResonate = useCallback(
    async (track: OtoTrack) => {
      try {
        await apiFetch('/api/musubi/oto/feedback', {
          method: 'POST',
          body: JSON.stringify({
            itemId: track.id,
            action: 'want',
            title: track.title,
            tags: track.musicGenres,
            meta: { artist: track.artist },
          }),
        });
        toast.success(`Đã lưu "${track.title}" vào Mixtape — Oto Radar đã cập nhật gu!`);
        await load(true);
      } catch (e) {
        toast.error(String(e));
      }
    },
    [apiFetch, load]
  );

  const handleRingClick = useCallback(
    (e: React.MouseEvent<SVGSVGElement>) => {
      if (!frame.playing || !engineRef.current) return;
      const rect = e.currentTarget.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * RING_SIZE - CX;
      const y = ((e.clientY - rect.top) / rect.height) * RING_SIZE - CY;
      const dist = Math.hypot(x, y);
      // Only seek when clicking near the progress ring circumference (not the center Play button)
      if (dist < RING_R - 30 || dist > RING_R + 30) return;
      let deg = (Math.atan2(y, x) * 180) / Math.PI + 90;
      if (deg < 0) deg += 360;
      engineRef.current.seekToProgress(deg / 360);
    },
    [frame.playing]
  );

  if (loading) {
    return (
      <div className="musubi-loading">
        <Compass size={22} strokeWidth={1.5} className="spin-slow" />
        <InlineConceptProgress
          gerund="Attuning"
          caption="Đang đồng bộ Anime Vibe DNA, phân tích BPM/Key hòa âm & nạp kho nhạc Nhật Bản…"
        />
      </div>
    );
  }

  if (!currentTrack) {
    return <div className="musubi-empty">Chưa có dữ liệu nhạc OtoMatch.</div>;
  }

  const cueLayout = frame.cueLayout ?? computeMusicalCuePoints(frame.duration || 30, currentTrack.bpm);
  const progressOffset = RING_CIRCUMFERENCE * (1 - frame.progress);
  const needlePos = polarToCartesian(CX, CY, RING_R, frame.progress);

  const targetCueProgress =
    frame.targetCueSec !== null && frame.duration > 0 ? frame.targetCueSec / frame.duration : null;
  const armedCountdownArc =
    frame.armedTrack && targetCueProgress !== null
      ? describeArc(CX, CY, RING_R, frame.progress, targetCueProgress)
      : '';
  const jumpArcPath = frame.lastJumpArc
    ? describeArc(CX, CY, RING_R - 12, frame.lastJumpArc.fromProgress, frame.lastJumpArc.toProgress)
    : '';

  const activeLyricsInfo = lyricsCache[currentTrack.id];
  const resolvedLyrics = currentTrack.lyrics ?? activeLyricsInfo?.lyrics ?? null;
  const resolvedMeaning = currentTrack.songMeaning ?? activeLyricsInfo?.songMeaning ?? null;
  const isInstrumental = Boolean(currentTrack.isInstrumental || activeLyricsInfo?.isInstrumental);
  const lyricsSource = currentTrack.lyricsSource ?? activeLyricsInfo?.lyricsSource ?? null;
  const isSaved = savedIds.has(currentTrack.id);

  return (
    <div className="oto-orbit-shell">
      {data?.catalogStats && (
        <div className="play-db-telemetry">
          <span className="mono">
            KHO NHẠC NHẬT THẬT ({data.source.toUpperCase()}): <b>{allTracks.length}</b> BÀI ·{' '}
            {data.catalogStats.genreCount} DÒNG NHẠC
          </span>
          <button
            type="button"
            className="quiet"
            style={{ padding: '4px 10px', fontSize: 11 }}
            disabled={syncingOtoDb}
            onClick={() => void syncDeepOtoDb()}
          >
            <RefreshCw size={12} className={syncingOtoDb ? 'spin-slow' : ''} />
            {syncingOtoDb ? 'Attuning iTunes JP…' : 'Đồng bộ sâu iTunes JP'}
          </button>
        </div>
      )}
      {/* Main 2-Column Stage: Left = Sonic Orbit + Satellites, Right = Liner Notes */}
      <div className="oto-orbit-grid">
        {/* LEFT STAGE: Endless Sonic Orbit */}
        <section className="oto-orbit-stage">
          <div className="oto-orbit-header">
            <div>
              <span className="kicker">MUSUBI · SONIC ORBIT · PHRASE-QUANTIZED MIXER</span>
              <div className="oto-orbit-track-title">
                <h2>{currentTrack.title}</h2>
                <span className="oto-orbit-artist">
                  {currentTrack.artist} · {currentTrack.album} ({currentTrack.year})
                </span>
              </div>
            </div>
            <div className="oto-orbit-telemetry-pills">
              <span className="play-badge-match">{currentTrack.matchScore}% VIBE DNA</span>
              <span className="play-badge-meta">{currentTrack.bpm} BPM</span>
              {currentTrack.camelotKey && <span className="play-badge-meta">KEY {currentTrack.camelotKey}</span>}
              <span className="play-badge-meta">{currentTrack.era}</span>
            </div>
          </div>

          {/* THE LARGE CIRCULAR ORBIT RING */}
          <div className="oto-ring-wrap">
            <svg
              viewBox={`0 0 ${RING_SIZE} ${RING_SIZE}`}
              className="oto-ring-svg"
              onClick={handleRingClick}
              role="img"
              aria-label={`Vòng tròn tiến độ bài hát ${currentTrack.title}, đang phát ${Math.round(frame.progress * 100)}%`}
            >
              {/* 1. Outer Radial 60fps FFT Audio Visualizer */}
              <g className="oto-fft-layer">
                {frame.fftBins.map((val, i) => {
                  const p = i / frame.fftBins.length;
                  const inner = polarToCartesian(CX, CY, RING_R + 14, p);
                  const rayLen = 4 + val * 26;
                  const outer = polarToCartesian(CX, CY, RING_R + 14 + rayLen, p);
                  return (
                    <line
                      key={i}
                      x1={inner.x}
                      y1={inner.y}
                      x2={outer.x}
                      y2={outer.y}
                      stroke="currentColor"
                      strokeWidth={val > 0.45 ? 2 : 1.3}
                      opacity={0.18 + val * 0.72}
                    />
                  );
                })}
              </g>

              {/* 2. Real PCM Energy Waveform Ring etched inside orbit */}
              {frame.energyProfile.length > 0 && (
                <g className="oto-waveform-layer">
                  {frame.energyProfile.map((eVal, i) => {
                    const p = i / frame.energyProfile.length;
                    const len = 3 + eVal * 11;
                    const a = polarToCartesian(CX, CY, RING_R - 4 - len, p);
                    const b = polarToCartesian(CX, CY, RING_R - 4, p);
                    const passed = p <= frame.progress;
                    return (
                      <line
                        key={i}
                        x1={a.x}
                        y1={a.y}
                        x2={b.x}
                        y2={b.y}
                        stroke={passed ? 'var(--accent)' : 'rgba(244,242,236,0.16)'}
                        strokeWidth={1.6}
                      />
                    );
                  })}
                </g>
              )}

              {/* 3. Base Circular Orbit Track */}
              <circle cx={CX} cy={CY} r={RING_R} className="oto-ring-track" />

              {/* 4. Seamless Loop Segment Highlight */}
              <path
                d={describeArc(
                  CX,
                  CY,
                  RING_R,
                  cueLayout.loopStartSec / Math.max(1, frame.duration),
                  cueLayout.loopEndSec / Math.max(1, frame.duration)
                )}
                className="oto-ring-loop-zone"
              />

              {/* 5. Active Circular Progress Arc */}
              <circle
                cx={CX}
                cy={CY}
                r={RING_R}
                className={'oto-ring-progress ' + (frame.phase === 'crossfading' ? 'is-crossfading' : '')}
                strokeDasharray={RING_CIRCUMFERENCE}
                strokeDashoffset={progressOffset}
                transform={`rotate(-90 ${CX} ${CY})`}
              />

              {/* 6. Armed Transition Countdown Arc (Current Needle -> Target Cue Node) */}
              {armedCountdownArc && <path d={armedCountdownArc} className="oto-ring-armed-arc" />}

              {/* 7. Smart Cue Skip Leap Arc */}
              {jumpArcPath && <path d={jumpArcPath} className="oto-ring-jump-arc" />}

              {/* 8. Phrase Transition Cue Nodes (結び目) */}
              {cueLayout.cuePoints.map((cueSec, idx) => {
                const p = cueSec / Math.max(1, frame.duration);
                const pt = polarToCartesian(CX, CY, RING_R, p);
                const isTarget = frame.targetCueSec !== null && Math.abs(frame.targetCueSec - cueSec) < 0.25;
                return (
                  <g key={`${cueSec}-${idx}`}>
                    {isTarget && <circle cx={pt.x} cy={pt.y} r={11} className="oto-cue-pulse" />}
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={isTarget ? 5.5 : 3.6}
                      className={'oto-cue-node ' + (isTarget ? 'is-target' : '')}
                    >
                      <title>{`Điểm giao nhịp #${idx + 1} (${cueSec.toFixed(1)}s)`}</title>
                    </circle>
                  </g>
                );
              })}

              {/* 9. Live Playhead Needle */}
              <circle cx={needlePos.x} cy={needlePos.y} r={5.5} className="oto-playhead-dot" />
            </svg>

            {/* Center Vinyl Artwork + Tactile Play/Pause Core */}
            <div className={'oto-vinyl-core ' + (frame.playing ? 'is-spinning' : '')}>
              {currentTrack.artworkUrl ? (
                <img src={currentTrack.artworkUrl} alt={currentTrack.title} className="oto-vinyl-art" />
              ) : (
                <div className="oto-vinyl-fallback">
                  <Disc3 size={46} strokeWidth={1.2} />
                </div>
              )}
              <div className="oto-vinyl-scrim" />
              <button
                type="button"
                className="oto-center-play-btn"
                onClick={() => void handleTogglePlay()}
                aria-label={frame.playing ? 'Tạm dừng vòng lặp' : 'Phát vòng lặp âm thanh'}
              >
                {frame.phase === 'loading' ? (
                  <Disc3 size={28} strokeWidth={1.6} className="spin-slow" />
                ) : frame.playing ? (
                  <Pause size={28} strokeWidth={1.6} />
                ) : (
                  <Play size={28} strokeWidth={1.6} style={{ marginLeft: 3 }} />
                )}
              </button>
              <div className="oto-vinyl-timecode">
                <span>
                  {formatSec(frame.currentTime)} / {formatSec(frame.duration)}
                </span>
                <small>
                  {frame.phase === 'crossfading'
                    ? `CROSSFADING ${Math.round(frame.crossfadeProgress * 100)}%`
                    : frame.phase === 'armed' && frame.countdownSec !== null
                      ? `CUE IN ${frame.countdownSec.toFixed(1)}s`
                      : frame.playing
                        ? `∞ LOOP #${frame.loopCount + 1}`
                        : 'BẤM ĐỂ PHÁT'}
                </small>
              </div>
            </div>
          </div>

          {/* LIVE ARMED TRANSITION STATUS BANNER */}
          <AnimatePresence>
            {frame.armedTrack && (
              <motion.div
                className="oto-armed-banner"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
              >
                <div className="oto-armed-copy">
                  <span className="oto-armed-dot" />
                  <div>
                    <strong>
                      Đang chạy tới điểm giao ({frame.countdownSec?.toFixed(1) ?? '—'}s) → {frame.armedTrack.title}
                    </strong>
                    <small>
                      {frame.armedPlan?.reason} · Equal-Power + Bass-Swap ({frame.armedPlan?.crossfadeSec}s)
                    </small>
                  </div>
                </div>
                <div className="oto-armed-actions">
                  {frame.smartSkipOffer && (
                    <button
                      type="button"
                      className="primary"
                      onClick={() => engineRef.current?.triggerSmartSkipNow()}
                      title={frame.smartSkipOffer.reason}
                    >
                      <Zap size={13} strokeWidth={1.8} /> Skip mượt ngay (-{frame.smartSkipOffer.savedSec.toFixed(1)}s)
                    </button>
                  )}
                  <button type="button" className="quiet" onClick={() => engineRef.current?.cancelArmed()}>
                    <X size={13} /> Hủy
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* ORBIT CONSOLE CONTROLS (Loop mode, Transition mode, Volume, Resonate) */}
          <div className="oto-orbit-controls">
            <div className="oto-mode-group">
              <span className="oto-mode-pill is-locked" title="Bài hiện tại tự động lặp mượt vô hạn cho đến khi bạn chọn chuyển bài">
                <InfinityIcon size={13} strokeWidth={1.7} /> Loop vô hạn
              </span>
              <div className="oto-transition-toggle" role="group" aria-label="Chế độ chuyển điểm giao">
                <button
                  type="button"
                  className={'chip mini ' + (transitionMode === 'wait' ? 'picked' : '')}
                  onClick={() => setTransitionMode('wait')}
                  title="Mặc định: bài hát tiếp tục chạy tự nhiên tới đúng điểm giao nhịp gần nhất rồi mới crossfade"
                >
                  Chờ đúng điểm giao
                </button>
                <button
                  type="button"
                  className={'chip mini ' + (transitionMode === 'smart-skip' ? 'picked' : '')}
                  onClick={() => setTransitionMode('smart-skip')}
                  title="Phân tích năng lượng & phách nhạc: nếu điểm giao còn xa, nhảy micro-crossfade mượt tới ngay trước điểm giao"
                >
                  <Zap size={11} /> Smart Skip tới điểm giao
                </button>
              </div>
            </div>

            <div className="oto-action-group">
              <label className="oto-volume-box" aria-label="Âm lượng">
                <Volume2 size={14} strokeWidth={1.5} />
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.02}
                  value={volume}
                  onChange={(e) => setVolume(Number(e.target.value))}
                />
              </label>
              <button
                type="button"
                className={'quiet ' + (isSaved ? 'is-active' : '')}
                onClick={() => void handleResonate(currentTrack)}
              >
                <Heart size={14} strokeWidth={1.6} />
                {isSaved ? 'Đã lưu Mixtape' : 'Resonate'}
              </button>
              {currentTrack.youtubeEmbedUrl && (
                <button
                  type="button"
                  className={'quiet ' + (showYoutube ? 'is-active' : '')}
                  onClick={() => {
                    if (!showYoutube) engineRef.current?.pause();
                    setShowYoutube((v) => !v);
                  }}
                >
                  <Youtube size={14} strokeWidth={1.6} /> Bản đầy đủ YT
                </button>
              )}
              <button type="button" className="quiet" onClick={() => setCatalogOpen((v) => !v)}>
                <ListMusic size={14} strokeWidth={1.5} /> Kho ({allTracks.length})
              </button>
            </div>
          </div>

          {showYoutube && currentTrack.youtubeEmbedUrl && (
            <div className="oto-youtube-frame" style={{ marginTop: 4 }}>
              <iframe
                key={currentTrack.youtubeEmbedUrl}
                src={currentTrack.youtubeEmbedUrl}
                title={`${currentTrack.title} — ${currentTrack.artist}`}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
          )}

          {/* 3 BRANCHING TRANSITION SATELLITES */}
          <div className="oto-satellites-section">
            <div className="oto-satellites-head">
              <div>
                <span className="kicker">BRANCHING TRANSITION SATELLITES</span>
                <h3>Chọn ngã rẽ chuyển bài siêu mượt</h3>
              </div>
              <span className="mono play-count-badge">
                {transitionMode === 'wait' ? 'CHỜ ĐÚNG ĐIỂM GIAO' : 'SMART SKIP + CROSSFADE'}
              </span>
            </div>

            <div className="oto-satellites-grid">
              {satellites.map((sat) => {
                const isArmedTarget = frame.armedTrack?.id === sat.track.id;
                const playable = Boolean(sat.track.streamUrl || sat.track.previewUrl);
                return (
                  <button
                    key={sat.track.id}
                    type="button"
                    className={`oto-satellite-card kind-${sat.kind} ${isArmedTarget ? 'is-armed' : ''}`}
                    onClick={() => handleArmTransition(sat.track, sat.plan)}
                  >
                    <div className="oto-sat-top">
                      <span className="oto-sat-kind">{sat.label}</span>
                      <span className="oto-sat-score">{sat.plan.score}% MIX</span>
                    </div>
                    <div className="oto-sat-main">
                      <div className="oto-sat-thumb">
                        {sat.track.artworkUrl ? (
                          <img src={sat.track.artworkUrl} alt={sat.track.title} loading="lazy" />
                        ) : (
                          <Music size={18} />
                        )}
                      </div>
                      <div className="oto-sat-info">
                        <strong>{sat.track.title}</strong>
                        <span>{sat.track.artist}</span>
                        <small>
                          {sat.track.bpm} BPM · Key {sat.track.camelotKey ?? '—'}
                          {!playable ? ' · (Chưa có preview)' : ''}
                        </small>
                      </div>
                    </div>
                    <div className="oto-sat-foot">
                      <Sparkles size={11} />
                      <span>{isArmedTarget ? 'ĐÃ GÀI ĐIỂM GIAO…' : sat.plan.reason}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Optional Expandable Full Vibe Catalog Drawer */}
          <AnimatePresence>
            {catalogOpen && (
              <motion.div
                className="oto-catalog-drawer"
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
              >
                <div className="oto-satellites-head" style={{ marginBottom: 10 }}>
                  <h4>Kho nhạc Nhật Bản ({filteredCatalog.length} / {allTracks.length} bài)</h4>
                  <button type="button" className="quiet" onClick={() => setCatalogOpen(false)}>
                    <X size={13} /> Đóng
                  </button>
                </div>

                {/* Local Filter + Live iTunes JP Expansion Search */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 10 }}>
                  <input
                    type="search"
                    className="play-search-input"
                    placeholder={`Lọc nhanh trong ${allTracks.length} bài (tên bài, nghệ sĩ, dòng nhạc)…`}
                    value={catalogSearch}
                    onChange={(e) => setCatalogSearch(e.target.value)}
                  />
                  <form
                    className="play-vndb-lookup-row"
                    onSubmit={(e) => {
                      e.preventDefault();
                      void handleDiscoverItunes(discoverQuery);
                    }}
                  >
                    <input
                      placeholder="Hoặc mở rộng thêm từ iTunes JP (vd: Casiopea, Lamp, Japanese Jazz…)"
                      value={discoverQuery}
                      onChange={(e) => setDiscoverQuery(e.target.value)}
                    />
                    <button type="submit" className="primary" disabled={discoverBusy}>
                      {discoverBusy ? 'Attuning…' : '+ Mở rộng iTunes JP'}
                    </button>
                  </form>
                </div>

                {/* Genre Filter Pills */}
                <div className="play-genre-pills" style={{ marginBottom: 10 }}>
                  <button
                    type="button"
                    className={'chip mini ' + (!catalogGenre ? 'picked' : '')}
                    onClick={() => setCatalogGenre('')}
                  >
                    Tất cả ({allTracks.length})
                  </button>
                  {catalogGenres.map((g) => (
                    <button
                      key={g.name}
                      type="button"
                      className={'chip mini ' + (catalogGenre === g.name ? 'picked' : '')}
                      onClick={() => setCatalogGenre((cur) => (cur === g.name ? '' : g.name))}
                    >
                      {g.name} <em>{g.count}</em>
                    </button>
                  ))}
                </div>

                <div className="oto-catalog-list">
                  {filteredCatalog.slice(0, 80).map((t) => {
                    const isCur = t.id === currentTrack.id;
                    const plan = isCur ? null : computeTransitionPlan(currentTrack, t);
                    return (
                      <button
                        key={t.id}
                        type="button"
                        className={'oto-catalog-row ' + (isCur ? 'is-current' : '')}
                        disabled={isCur}
                        onClick={() => void handleArmTransition(t, plan ?? undefined)}
                      >
                        <div>
                          <strong>{t.title}</strong>
                          <small>
                            {t.artist} · {t.musicGenres.join(' / ')} · Key {t.camelotKey ?? '—'}
                          </small>
                        </div>
                        <span className="mono">
                          {isCur ? 'ĐANG PHÁT' : `${t.bpm} BPM · ${plan?.score}% MIX`}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </section>

        {/* RIGHT PANEL: Vinyl Liner Notes (Story, Song Meaning, Lyrics, Vibe DNA & Mixtape) */}
        <aside className="oto-liner-panel">
          <div className="oto-liner-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={linerTab === 'meaning'}
              className={'chip mini ' + (linerTab === 'meaning' ? 'picked' : '')}
              onClick={() => setLinerTab('meaning')}
            >
              <BookText size={12} /> Ý nghĩa &amp; DNA
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={linerTab === 'lyrics'}
              className={'chip mini ' + (linerTab === 'lyrics' ? 'picked' : '')}
              onClick={() => setLinerTab('lyrics')}
            >
              <Music size={12} /> Lời bài hát
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={linerTab === 'mixtape'}
              className={'chip mini ' + (linerTab === 'mixtape' ? 'picked' : '')}
              onClick={() => setLinerTab('mixtape')}
            >
              <Headphones size={12} /> Mixtape ({data?.saved.length ?? 0})
            </button>
          </div>

          {linerTab === 'meaning' && (
            <div className="oto-liner-body">
              <div className="oto-liner-block">
                <span className="kicker">VIBE-TO-SOUND BRIDGE</span>
                <p>{currentTrack.explanation}</p>
                <div className="play-card-tags" style={{ marginTop: 8 }}>
                  {currentTrack.musicGenres.map((g) => (
                    <span key={g} className="tag">
                      {g}
                    </span>
                  ))}
                  {currentTrack.moods.map((m) => (
                    <span key={m} className="tag tag-theme">
                      {m}
                    </span>
                  ))}
                </div>
              </div>

              <div className="oto-liner-block">
                <span className="kicker">CÂU CHUYỆN VĂN HÓA NHẬT BẢN</span>
                <p>{currentTrack.culturalStory}</p>
              </div>

              {resolvedMeaning && (
                <div className="oto-liner-block">
                  <span className="kicker">Ý NGHĨA BÀI HÁT</span>
                  <p>{resolvedMeaning}</p>
                </div>
              )}

              <div className="oto-liner-links">
                <a href={currentTrack.spotifySearchUrl} target="_blank" rel="noopener noreferrer">
                  Spotify <ExternalLink size={11} />
                </a>
                <a href={currentTrack.youtubeMusicUrl} target="_blank" rel="noopener noreferrer">
                  YouTube Music <ExternalLink size={11} />
                </a>
                {currentTrack.appleMusicUrl && (
                  <a href={currentTrack.appleMusicUrl} target="_blank" rel="noopener noreferrer">
                    Apple Music <ExternalLink size={11} />
                  </a>
                )}
              </div>
            </div>
          )}

          {linerTab === 'lyrics' && (
            <div className="oto-liner-body">
              {isInstrumental ? (
                <div className="oto-liner-block">
                  <span className="kicker">INSTRUMENTAL</span>
                  <p>Tác phẩm hòa tấu không lời — thưởng thức trọn vẹn qua vòng lặp âm thanh &amp; câu chuyện văn hóa.</p>
                </div>
              ) : lyricsLoading && !resolvedLyrics ? (
                <InlineConceptProgress gerund="Attuning" caption="Đang tìm lời bài hát thật từ LRCLIB…" compact />
              ) : resolvedLyrics ? (
                <div className="oto-liner-block">
                  <span className="kicker">LYRICS · {lyricsSource || 'LRCLIB'}</span>
                  <pre className="oto-lyrics-pre">{resolvedLyrics}</pre>
                </div>
              ) : (
                <div className="oto-liner-block">
                  <p className="muted">Chưa tìm thấy lời bài hát cho tác phẩm này trên LRCLIB.</p>
                </div>
              )}
            </div>
          )}

          {linerTab === 'mixtape' && (
            <div className="oto-liner-body">
              <div className="oto-liner-block">
                <span className="kicker">ANIME DNA TARGET SOUND</span>
                <p className="muted" style={{ fontSize: 12.5 }}>
                  Dòng nhạc khớp gu: <b>{(data?.dna.targetMusicGenres ?? []).join(' · ')}</b>
                </p>
              </div>
              {(data?.saved.length ?? 0) === 0 ? (
                <p className="muted" style={{ fontSize: 13 }}>
                  Bấm <b>Resonate</b> hoặc để bài hát loop trọn 1 vòng để tự động lưu vào Mixtape cá nhân.
                </p>
              ) : (
                <div className="oto-mixtape-list">
                  {(data?.saved ?? []).map((s) => {
                    const full = allTracks.find((t) => t.id === s.id);
                    return (
                      <button
                        key={s.id}
                        type="button"
                        className="oto-catalog-row"
                        onClick={() => full && handleArmTransition(full)}
                      >
                        <div>
                          <strong>{s.title}</strong>
                          <small>
                            {s.artist} · {s.action === 'want' ? 'Resonated' : 'Listened'}
                          </small>
                        </div>
                        <span className="mono">{full ? `${full.bpm} BPM` : ''}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </aside>
      </div>

      {/* BOTTOM: SESSION TAPE TRAIL */}
      {sessionTrail.length > 0 && (
        <section className="oto-tape-trail" aria-label="Hành trình chuyển bài trong phiên nghe">
          <span className="kicker">SESSION TAPE TRAIL · HÀNH TRÌNH PHIÊN NGHE</span>
          <div className="oto-trail-strip">
            {sessionTrail.map((entry, idx) => {
              const isCurrent = entry.track.id === currentTrack.id && idx === sessionTrail.length - 1;
              return (
                <React.Fragment key={`${entry.track.id}-${idx}`}>
                  {idx > 0 && (
                    <span className="oto-trail-connector">
                      → {entry.transitionNote ? <small>{entry.transitionNote}</small> : null}
                    </span>
                  )}
                  <button
                    type="button"
                    className={'oto-trail-chip ' + (isCurrent ? 'is-current' : '')}
                    onClick={() => !isCurrent && handleArmTransition(entry.track)}
                  >
                    <strong>{entry.track.title}</strong>
                    <span>{entry.track.bpm} BPM</span>
                  </button>
                </React.Fragment>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
