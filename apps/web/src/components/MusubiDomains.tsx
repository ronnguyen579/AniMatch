import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { toast } from 'sonner';
import {
  BookText,
  Check,
  Compass,
  Disc3,
  ExternalLink,
  Film,
  Gamepad2,
  Headphones,
  Heart,
  Info,
  Map as MapIcon,
  MapPin,
  Music,
  Navigation,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import type {
  OtoAction,
  OtoBridgeResponse,
  PlayAction,
  PlayBridgeResponse,
  PlayVnItem,
  TabiAction,
  TabiBridgeResponse,
  YomiRadarAxis,
} from '@animatch/shared';
import {
  MUSUBI_EASE_OUT_EXPO,
  MusubiSwipeCardStack,
  applyOptimisticRadarAxes,
  stopSwipeDrag,
  useMusubiSwipe,
  type SwipeDirection,
} from './MusubiSwipeDeck';

/** Unified minimalist SVG Radar chart for OtoMatch, PlayMatch, and TabiMatch (Sumi & Shu-iro). */
export function DomainSvgRadar({
  title,
  tabs,
  dataByTab,
  emptyHint,
  footSummary,
}: {
  title: string;
  tabs: Array<{ key: string; label: string; unit: string }>;
  dataByTab: Record<string, YomiRadarAxis[]>;
  emptyHint: string;
  footSummary: string;
}) {
  const [tab, setTab] = useState(tabs[0].key);
  const activeTabMeta = tabs.find((t) => t.key === tab) ?? tabs[0];
  const axes = (dataByTab[tab] ?? []).filter((a) => a.score > 0.05).slice(0, 10);
  const n = axes.length;
  const cx = 180,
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

  return (
    <section className="vibe-card yomi-vibe-radar">
      <div className="vibe-header">
        <h3>{title}</h3>
        <span className="vibe-count">
          {n} {activeTabMeta.unit}
        </span>
      </div>
      <div className="radar-tabs" role="tablist">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={tab === t.key}
            className={tab === t.key ? 'active' : ''}
            onClick={() => setTab(t.key)}
          >
            {tab === t.key && (
              <motion.span
                layoutId={`radar-pill-${title}`}
                className="radar-tab-pill yomi-pill"
                transition={{ type: 'spring', stiffness: 460, damping: 36 }}
              />
            )}
            <span className="radar-tab-label">{t.label}</span>
          </button>
        ))}
      </div>
      <AnimatePresence mode="wait" initial={false}>
        {n === 0 ? (
          <motion.div
            key={`empty-${tab}`}
            className="vibe-empty"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
          >
            <div className="vibe-ghost" style={{ fontFamily: 'var(--font-jp)' }}>
              結び
            </div>
            <p>{emptyHint}</p>
          </motion.div>
        ) : (
          <motion.div key={`chart-${tab}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}>
            <svg viewBox="0 0 360 336" className="vibe-svg" role="img" aria-label={`${title} ${tab} radar`}>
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
              <span>{footSummary}</span>
              <span>LIVE RE-RANKING</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}

interface OtoLyricsPayload {
  id: string;
  isInstrumental: boolean;
  lyrics: string | null;
  lyricsSource: string | null;
  songMeaning: string | null;
}

/** OtoMatch: Minimalist Listening Room with AniMatch-grade swipe gestures + Lyrics & Song Meaning. */
export function OtoMatchView({ apiFetch }: { apiFetch: <T>(path: string, opt?: RequestInit) => Promise<T> }) {
  const [data, setData] = useState<OtoBridgeResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [playerMode, setPlayerMode] = useState<'preview' | 'youtube'>('preview');
  const [lyricsTab, setLyricsTab] = useState<'meaning' | 'lyrics'>('meaning');
  const [lyricsCache, setLyricsCache] = useState<Record<string, OtoLyricsPayload>>({});
  const [lyricsLoading, setLyricsLoading] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const swipedRef = useRef<Set<string>>(new Set());
  const syncChainRef = useRef<Promise<void>>(Promise.resolve());
  const epochRef = useRef(0);
  const pendingRef = useRef(0);
  const requestedLyricsRef = useRef<Set<string>>(new Set());

  const load = useCallback(
    async (silent = false) => {
      if (!silent) {
        epochRef.current += 1;
        swipedRef.current.clear();
        setLoading(true);
      }
      try {
        const res = await apiFetch<OtoBridgeResponse>('/api/musubi/oto');
        if (silent) {
          setData((prev) => {
            if (!prev) return res;
            const top = prev.deck[0] && !swipedRef.current.has(prev.deck[0].id) ? prev.deck[0] : null;
            const fresh = res.deck.filter((x) => !swipedRef.current.has(x.id) && x.id !== top?.id);
            return { ...res, deck: top ? [top, ...fresh] : fresh };
          });
        } else {
          setData(res);
        }
      } catch (e) {
        toast.error(String(e));
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [apiFetch]
  );

  useEffect(() => {
    void load();
  }, [load]);

  const track = data?.deck[0];
  const nextTrack = data?.deck[1];

  useEffect(() => {
    for (const next of (data?.deck ?? []).slice(1, 3)) {
      if (!next.artworkUrl) continue;
      const img = new Image();
      img.decoding = 'async';
      img.src = next.artworkUrl;
      if (typeof img.decode === 'function') img.decode().catch(() => {});
    }
  }, [track?.id]);

  useEffect(() => {
    setPlaying(false);
    setPlayerMode(track?.previewUrl ? 'preview' : track?.youtubeEmbedUrl ? 'youtube' : 'preview');
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
  }, [track?.id, track?.previewUrl, track?.youtubeEmbedUrl]);

  // Single-attempt lazy lyrics lookup per track (zero retries if unavailable)
  useEffect(() => {
    if (!track) return;
    if (track.lyrics || track.isInstrumental) return;
    if (lyricsCache[track.id] || requestedLyricsRef.current.has(track.id)) return;
    requestedLyricsRef.current.add(track.id);
    let live = true;
    setLyricsLoading(true);
    apiFetch<OtoLyricsPayload>(`/api/musubi/oto/${encodeURIComponent(track.id)}/lyrics`)
      .then((res) => {
        if (live && res) {
          setLyricsCache((prev) => ({ ...prev, [track.id]: res }));
        }
      })
      .catch(() => {
        if (live) {
          setLyricsCache((prev) => ({
            ...prev,
            [track.id]: {
              id: track.id,
              isInstrumental: Boolean(track.isInstrumental),
              lyrics: null,
              lyricsSource: null,
              songMeaning: track.songMeaning ?? null,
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
  }, [apiFetch, track, lyricsCache]);

  const togglePlay = () => {
    const el = audioRef.current;
    if (!el || !track?.previewUrl) return;
    if (playing) {
      el.pause();
      setPlaying(false);
    } else {
      void el.play().then(() => setPlaying(true)).catch(() => toast.info('Trình duyệt chặn tự phát — bấm lại để nghe thử 30s.'));
    }
  };

  const act = useCallback(
    (action: OtoAction, targetTrack = track) => {
      if (!targetTrack) return;
      const current = targetTrack;
      const epoch = epochRef.current;
      swipedRef.current.add(current.id);
      if (audioRef.current) audioRef.current.pause();
      setPlaying(false);
      if (action === 'want') toast.success(`Đã lưu "${current.title}" vào Vibe Playlist`);

      const delta = action === 'want' ? 1.3 : action === 'listened' ? 0.6 : -0.9;
      setData((prev) =>
        prev
          ? {
              ...prev,
              deck: prev.deck.filter((t) => t.id !== current.id),
              radar: {
                genres: applyOptimisticRadarAxes(prev.radar.genres, current.musicGenres, delta, 8),
                moods: applyOptimisticRadarAxes(prev.radar.moods, current.moods, delta, 8),
                eras: applyOptimisticRadarAxes(prev.radar.eras, [current.era], delta * 0.8, 6),
              },
              saved:
                action === 'want' || action === 'listened'
                  ? [
                      {
                        id: current.id,
                        action,
                        title: current.title,
                        artist: current.artist,
                        musicGenres: current.musicGenres,
                      },
                      ...prev.saved.filter((s) => s.id !== current.id),
                    ]
                  : prev.saved,
              feedbackStats: {
                wants: prev.feedbackStats.wants + (action === 'want' ? 1 : 0),
                listened: prev.feedbackStats.listened + (action === 'listened' ? 1 : 0),
                passes: prev.feedbackStats.passes + (action === 'pass' ? 1 : 0),
                total: prev.feedbackStats.total + 1,
              },
            }
          : prev
      );

      pendingRef.current += 1;
      syncChainRef.current = syncChainRef.current
        .catch(() => {})
        .then(async () => {
          try {
            await apiFetch('/api/musubi/oto/feedback', {
              method: 'POST',
              body: JSON.stringify({
                itemId: current.id,
                action,
                title: current.title,
                tags: current.musicGenres,
                meta: { artist: current.artist },
              }),
            });
          } catch (e) {
            swipedRef.current.delete(current.id);
            toast.error(String(e));
            void load(false);
            return;
          } finally {
            pendingRef.current = Math.max(0, pendingRef.current - 1);
          }
          if (epoch !== epochRef.current || pendingRef.current > 0) return;
          await load(true);
        });
    },
    [apiFetch, load, track]
  );

  const handleOtoSwipe = useCallback(
    (committed: NonNullable<typeof track>, dir: SwipeDirection) => {
      const action: OtoAction = dir === 'right' ? 'want' : dir === 'left' ? 'pass' : 'listened';
      act(action, committed);
    },
    [act]
  );

  const swipe = useMusubiSwipe({
    item: track,
    itemKey: track?.id,
    onSwipe: handleOtoSwipe,
  });

  const undo = async () => {
    epochRef.current += 1;
    setBusy(true);
    try {
      await syncChainRef.current.catch(() => {});
      swipedRef.current.clear();
      await apiFetch('/api/musubi/oto/undo', { method: 'POST', body: '{}' });
      setData(await apiFetch<OtoBridgeResponse>('/api/musubi/oto'));
      toast.info('Đã hoàn tác lượt OtoMatch gần nhất');
    } catch (e) {
      toast.error(String(e));
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="musubi-loading">
        <Compass size={22} strokeWidth={1.5} className="spin-slow" />
        <p>Đang ánh xạ Anime Vibe DNA sang dòng nhạc Nhật Bản &amp; nạp audio preview…</p>
      </div>
    );
  }

  const activeLyricsInfo = track ? lyricsCache[track.id] : undefined;
  const resolvedLyrics = track?.lyrics ?? activeLyricsInfo?.lyrics ?? null;
  const resolvedMeaning = track?.songMeaning ?? activeLyricsInfo?.songMeaning ?? null;
  const isInstrumental = Boolean(track?.isInstrumental || activeLyricsInfo?.isInstrumental);
  const lyricsSource = track?.lyricsSource ?? activeLyricsInfo?.lyricsSource ?? null;

  return (
    <div className="yomi-swipe-layout">
      <div className="yomi-swipe-left">
        <div className="yomi-stage-bar">
          <span className="stage-title">OtoMatch · Kéo phải Đúng vibe · Trái Skip · Lên Đã nghe</span>
          <button
            type="button"
            className="quiet"
            style={{ padding: '6px 11px' }}
            disabled={busy || (data?.feedbackStats.total ?? 0) === 0}
            onClick={() => void undo()}
          >
            <RotateCcw size={13} strokeWidth={1.5} /> Undo
          </button>
        </div>

        {track ? (
          <>
            <MusubiSwipeCardStack
              cardKey={track.id}
              className="oto-vinyl-card"
              ariaLabel={`OtoMatch ${track.title} - ${track.artist}, kéo phải để Đúng vibe, trái để Không hợp, lên để Đã nghe`}
              swipe={swipe}
              stamps={{ right: 'VIBE', left: 'SKIP', up: 'LISTENED' }}
              backCard={
                nextTrack ? (
                  <div className="oto-vinyl-card musubi-back-preview">
                    <div className="oto-art-row">
                      <div className="oto-sleeve">
                        {nextTrack.artworkUrl ? (
                          <img src={nextTrack.artworkUrl} alt="" draggable={false} />
                        ) : (
                          <div className="oto-disc-fallback">
                            <Disc3 size={34} strokeWidth={1.25} />
                          </div>
                        )}
                      </div>
                      <div className="oto-meta-head">
                        <span className="mono" style={{ fontSize: 10, color: 'var(--sem-positive)' }}>
                          NEXT · {nextTrack.matchScore}% VIBE
                        </span>
                        <h3>{nextTrack.title}</h3>
                        <p className="oto-artist">{nextTrack.artist}</p>
                      </div>
                    </div>
                  </div>
                ) : undefined
              }
            >
              <div className="oto-art-row">
                <div className={'oto-sleeve ' + (playing ? 'playing' : '')}>
                  {track.artworkUrl ? (
                    <img src={track.artworkUrl} alt={track.album} draggable={false} />
                  ) : (
                    <div className="oto-disc-fallback">
                      <Disc3 size={40} strokeWidth={1.25} />
                    </div>
                  )}
                </div>
                <div className="oto-meta-head">
                  <span className="mono" style={{ fontSize: 10.5, color: 'var(--sem-positive)' }}>
                    {track.matchScore}% VIBE MATCH · {track.era}
                  </span>
                  <h3>{track.title}</h3>
                  <p className="oto-artist">
                    {track.artist} · {track.album} ({track.year})
                  </p>
                  <div className="yomi-tags">
                    {track.musicGenres.map((g) => (
                      <span key={g} className="tag">
                        {g}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <div className="oto-player-bar" {...stopSwipeDrag}>
                <div className="oto-player-top">
                  {(track.previewUrl || track.youtubeEmbedUrl) && (
                    <div className="oto-mode-tabs" role="tablist">
                      <button
                        type="button"
                        role="tab"
                        aria-selected={playerMode === 'preview'}
                        className={playerMode === 'preview' ? 'active' : ''}
                        onClick={() => setPlayerMode('preview')}
                      >
                        <Headphones size={12} strokeWidth={1.5} /> Nghe thử 30s
                      </button>
                      {track.youtubeEmbedUrl && (
                        <button
                          type="button"
                          role="tab"
                          aria-selected={playerMode === 'youtube'}
                          className={playerMode === 'youtube' ? 'active' : ''}
                          onClick={() => {
                            if (audioRef.current) audioRef.current.pause();
                            setPlaying(false);
                            setPlayerMode('youtube');
                          }}
                        >
                          <Play size={12} strokeWidth={1.5} /> YouTube
                        </button>
                      )}
                    </div>
                  )}
                  <div className="oto-ext-links">
                    <a href={track.spotifySearchUrl} target="_blank" rel="noopener noreferrer">
                      Spotify <ExternalLink size={11} strokeWidth={1.5} />
                    </a>
                    <a href={track.youtubeMusicUrl} target="_blank" rel="noopener noreferrer">
                      YT Music <ExternalLink size={11} strokeWidth={1.5} />
                    </a>
                  </div>
                </div>

                {playerMode === 'youtube' && track.youtubeEmbedUrl ? (
                  <div className="oto-youtube-frame">
                    <iframe
                      src={track.youtubeEmbedUrl}
                      title={`${track.artist} - ${track.title}`}
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                    />
                  </div>
                ) : track.previewUrl ? (
                  <div>
                    <audio ref={audioRef} src={track.previewUrl} onEnded={() => setPlaying(false)} preload="none" />
                    <button type="button" className="oto-play-btn" onClick={togglePlay}>
                      {playing ? <Pause size={14} strokeWidth={1.5} /> : <Play size={14} strokeWidth={1.5} />}
                      <span>{playing ? 'Đang phát preview 30s…' : 'Phát preview 30 giây (iTunes JP)'}</span>
                    </button>
                  </div>
                ) : (
                  <span className="muted" style={{ fontSize: 12, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <Volume2 size={13} strokeWidth={1.5} /> Nghe đầy đủ trên Spotify hoặc YouTube Music
                  </span>
                )}
              </div>

              <div className="editorial-note">
                <span className="editorial-quote-label">Bối cảnh văn hóa Nhật Bản</span>
                <p>{track.culturalStory}</p>
              </div>
              <div className="yomi-tags">
                {track.moods.map((m) => (
                  <span key={m} className="tag tag-visual">
                    {m}
                  </span>
                ))}
                <span className="tag">{track.bpmFeel}</span>
              </div>
            </MusubiSwipeCardStack>

            <div className="swipe-dock cols-3 yomi-dock">
              <button type="button" className="dock-btn pass" onClick={() => void swipe.commit('left')}>
                <X size={17} strokeWidth={1.5} />
                <span>Không hợp</span>
                <kbd>←</kbd>
              </button>
              <button type="button" className="dock-btn watched" onClick={() => void swipe.commit('up')}>
                <Check size={17} strokeWidth={1.5} />
                <span>Đã nghe</span>
                <kbd>↑</kbd>
              </button>
              <button type="button" className="dock-btn like" onClick={() => void swipe.commit('right')}>
                <Heart size={16} strokeWidth={1.5} />
                <span>Đúng vibe</span>
                <kbd>→</kbd>
              </button>
            </div>
          </>
        ) : (
          <div className="yomi-empty-note">Bạn đã nghe qua toàn bộ danh sách OtoMatch — bấm Undo để quay lại.</div>
        )}
      </div>

      <div className="yomi-swipe-right">
        <DomainSvgRadar
          title="Oto Radar"
          tabs={[
            { key: 'genres', label: 'Music Genre', unit: 'GENRES' },
            { key: 'moods', label: 'Sonic Mood', unit: 'MOODS' },
            { key: 'eras', label: 'Era', unit: 'ERAS' },
          ]}
          dataByTab={{
            genres: data?.radar.genres ?? [],
            moods: data?.radar.moods ?? [],
            eras: data?.radar.eras ?? [],
          }}
          emptyHint="Quẹt Đúng vibe hoặc Không hợp — Oto Radar sẽ học gu nhạc Nhật của bạn (City Pop, Math Rock, Jazz-Hop, Shoegaze...)."
          footSummary={`${data?.feedbackStats.wants ?? 0} SAVED · ${data?.feedbackStats.listened ?? 0} LISTENED · ${data?.feedbackStats.passes ?? 0} SKIP`}
        />

        {track && (
          <section className="cf-panel oto-lyrics-panel" aria-label="Lời bài hát và ý nghĩa">
            <div className="cf-panel-head">
              <h4>
                <BookText size={15} strokeWidth={1.5} style={{ marginRight: 6, verticalAlign: 'middle' }} />
                Lyrics &amp; Ý nghĩa bài hát
              </h4>
              <div className="oto-mode-tabs" role="tablist" aria-label="Chuyển đổi Ý nghĩa và Lời bài hát">
                <button
                  type="button"
                  role="tab"
                  aria-selected={lyricsTab === 'meaning'}
                  className={lyricsTab === 'meaning' ? 'active' : ''}
                  onClick={() => setLyricsTab('meaning')}
                >
                  <Sparkles size={11} strokeWidth={1.5} /> Ý nghĩa
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={lyricsTab === 'lyrics'}
                  className={lyricsTab === 'lyrics' ? 'active' : ''}
                  onClick={() => setLyricsTab('lyrics')}
                >
                  <Music size={11} strokeWidth={1.5} /> Lyrics
                </button>
              </div>
            </div>

            {lyricsTab === 'meaning' ? (
              <div className="oto-meaning-body">
                {resolvedMeaning ? (
                  <>
                    <span className="editorial-quote-label">
                      Ý nghĩa &amp; Cảm hứng · {track.title}
                    </span>
                    <p className="cf-detailed-text">{resolvedMeaning}</p>
                  </>
                ) : (
                  <p className="yomi-empty-review">Chưa có ghi chú ý nghĩa chi tiết cho ca khúc này.</p>
                )}
              </div>
            ) : (
              <div className="oto-lyrics-body">
                {isInstrumental ? (
                  <div className="oto-lyrics-empty">
                    <span className="mono" style={{ fontSize: 10.5, color: 'var(--accent)' }}>
                      INSTRUMENTAL TRACK
                    </span>
                    <p>Đây là tác phẩm hòa tấu không lời — cảm xúc được truyền tải trọn vẹn qua giai điệu và nhạc cụ.</p>
                  </div>
                ) : lyricsLoading && !resolvedLyrics ? (
                  <p className="yomi-empty-review">Đang tìm lời bài hát từ LRCLIB…</p>
                ) : resolvedLyrics ? (
                  <>
                    <div className="oto-lyrics-scroll">
                      <pre>{resolvedLyrics}</pre>
                    </div>
                    {lyricsSource && (
                      <span className="mono muted" style={{ fontSize: 10 }}>
                        NGUỒN LYRICS: {lyricsSource.toUpperCase()}
                      </span>
                    )}
                  </>
                ) : (
                  <div className="oto-lyrics-empty">
                    <p>Chưa tìm thấy lời bài hát khả dụng từ nguồn công khai cho “{track.title}”.</p>
                    <a
                      className="review-link"
                      href={`https://www.google.com/search?q=${encodeURIComponent(`${track.artist} ${track.title} lyrics`)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Tìm lời bài hát đầy đủ <ExternalLink size={11} strokeWidth={1.5} />
                    </a>
                  </div>
                )}
              </div>
            )}
          </section>
        )}

        {track && (
          <div className="cf-panel">
            <div className="cf-panel-head">
              <h4>Vibe-to-Sound Bridge</h4>
              <span className="cf-method-label">Visual &amp; Mood Mapping</span>
            </div>
            <p className="cf-detailed-text">{track.explanation}</p>
            <div className="yomi-tags">
              {(data?.dna.targetMusicGenres ?? []).map((g) => (
                <span key={g} className="tag tag-theme">
                  Target: {g}
                </span>
              ))}
              {track.matchedSignals.map((s) => (
                <span key={s} className="tag tag-visual">
                  {s}
                </span>
              ))}
            </div>
          </div>
        )}

        {(data?.saved.length ?? 0) > 0 && (
          <section className="yomi-reviews-box">
            <div className="yomi-reviews-head">
              <h4>
                <Music size={15} strokeWidth={1.5} style={{ marginRight: 6, verticalAlign: 'middle' }} />
                Vibe Playlist ({data?.saved.length})
              </h4>
            </div>
            <div className="saved-yomi-list">
              {data?.saved.slice(0, 6).map((s) => (
                <div key={s.id} className="saved-yomi-row">
                  <strong>
                    {s.title} <small className="muted">· {s.artist}</small>
                  </strong>
                  <span className="saved-status want">{s.musicGenres[0]}</span>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}

interface PlayTrailerPayload {
  id: string;
  title: string;
  trailerYoutubeId: string | null;
  trailerEmbedUrl: string | null;
  trailerSearchUrl: string;
  source: string;
}

function PlayTrailerEmbed({
  item,
  trailer,
  loading,
}: {
  item: PlayVnItem;
  trailer?: PlayTrailerPayload;
  loading: boolean;
}) {
  const embedUrl = item.trailerEmbedUrl ?? trailer?.trailerEmbedUrl ?? null;
  const searchUrl =
    item.trailerSearchUrl ??
    trailer?.trailerSearchUrl ??
    `https://www.youtube.com/results?search_query=${encodeURIComponent(`${item.title} visual novel official trailer OP`)}`;

  if (loading && !embedUrl) {
    return <p className="yomi-empty-review">Đang tìm Game Trailer / Opening trên YouTube…</p>;
  }
  if (embedUrl) {
    return (
      <div className="play-trailer-wrap">
        <div className="oto-youtube-frame">
          <iframe
            key={embedUrl}
            loading="lazy"
            src={embedUrl}
            title={`${item.title} — Official Game Trailer`}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            referrerPolicy="strict-origin-when-cross-origin"
            allowFullScreen
          />
        </div>
        <div className="play-trailer-foot">
          <span className="mono muted" style={{ fontSize: 10 }}>
            YOUTUBE TRAILER / OP · {item.title.toUpperCase()}
          </span>
          <a className="review-link" href={searchUrl} target="_blank" rel="noopener noreferrer">
            Mở trên YouTube <ExternalLink size={11} strokeWidth={1.5} />
          </a>
        </div>
      </div>
    );
  }
  return (
    <div className="trailer-unavailable">
      Chưa nhúng được trailer trực tiếp cho “{item.title}”.{' '}
      <a href={searchUrl} target="_blank" rel="noopener noreferrer">
        Tìm trailer trên YouTube <ExternalLink size={11} strokeWidth={1.5} />
      </a>
    </div>
  );
}

function PlayDetailModal({
  item,
  trailer,
  trailerLoading,
  onClose,
  onOpenShot,
}: {
  item: PlayVnItem;
  trailer?: PlayTrailerPayload;
  trailerLoading: boolean;
  onClose: () => void;
  onOpenShot: (url: string) => void;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);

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
        aria-label={`Thông tin Visual Novel ${item.title}`}
        onClick={(e) => e.stopPropagation()}
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 12 }}
        transition={{ duration: 0.2, ease: MUSUBI_EASE_OUT_EXPO }}
      >
        <header className="yomi-modal-head">
          <span>結び MUSUBI · PLAYMATCH · VISUAL NOVEL INFO</span>
          <button type="button" className="quiet" onClick={onClose} aria-label="Đóng thông tin game">
            <X size={14} strokeWidth={1.5} /> Đóng
          </button>
        </header>
        <div className="yomi-modal-hero">
          <div className="yomi-modal-cover">
            {item.imageUrl ? (
              <img src={item.imageUrl} alt={item.title} />
            ) : (
              <div className="yomi-poster-fallback">
                <Gamepad2 size={36} strokeWidth={1.25} />
              </div>
            )}
          </div>
          <div className="yomi-modal-copy">
            <h2>{item.title}</h2>
            {item.titleOriginal && item.titleOriginal !== item.title && <p className="yomi-native">{item.titleOriginal}</p>}
            <div className="yomi-facts">
              <span className="yomi-fact-match">{item.matchScore}% DNA</span>
              {item.score !== null && <span className="yomi-fact-score">★ {item.score.toFixed(2)}</span>}
              <span>{item.lengthLabel}</span>
              {item.year && <span>{item.year}</span>}
              {item.platforms.map((p) => (
                <span key={p}>{p}</span>
              ))}
            </div>
            <blockquote className="editorial-quote">
              <p>“{item.hook}”</p>
            </blockquote>
            <div className="oto-ext-links" style={{ marginTop: 12 }}>
              <a className="musubi-primary-btn" style={{ marginTop: 0 }} href={item.vndbUrl} target="_blank" rel="noopener noreferrer">
                Mở trên VNDB <ExternalLink size={13} strokeWidth={1.5} />
              </a>
              {item.storeUrl && (
                <a href={item.storeUrl} target="_blank" rel="noopener noreferrer">
                  Steam Store <ExternalLink size={12} strokeWidth={1.5} />
                </a>
              )}
            </div>
          </div>
        </div>

        <div className="yomi-modal-body">
          <div className="yomi-modal-section" style={{ borderTop: 0, paddingTop: 0 }}>
            <h3>
              <Film size={16} strokeWidth={1.5} /> Game Trailer &amp; Opening
            </h3>
            <PlayTrailerEmbed item={item} trailer={trailer} loading={trailerLoading} />
          </div>

          <div className="yomi-modal-section">
            <h3>Cốt truyện (Synopsis)</h3>
            <p className="full-synopsis">{item.synopsis || 'Chưa có mô tả chi tiết cho Visual Novel này.'}</p>
            <div className="yomi-modal-tags-wrap">
              {item.genres.map((g) => (
                <span key={g} className="tag">
                  {g}
                </span>
              ))}
              {item.themes.map((t) => (
                <span key={t} className="tag tag-theme">
                  {t}
                </span>
              ))}
            </div>
          </div>

          {item.screenshots && item.screenshots.length > 0 && (
            <div className="yomi-modal-section">
              <h3>Screenshots (VNDB)</h3>
              <div className="play-shots-grid">
                {item.screenshots.map((s, idx) => (
                  <button
                    key={s.url}
                    type="button"
                    className="play-shot-btn"
                    onClick={() => onOpenShot(s.url)}
                    title={`Xem screenshot ${idx + 1}`}
                  >
                    <img src={s.thumbnail || s.url} alt={`${item.title} screenshot ${idx + 1}`} loading="lazy" />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </motion.section>
    </motion.div>
  );
}

/** PlayMatch: Curated Visual Archive (Visual Novels via VNDB) with smooth swipe + Game Trailer in Info. */
export function PlayMatchView({ apiFetch }: { apiFetch: <T>(path: string, opt?: RequestInit) => Promise<T> }) {
  const [data, setData] = useState<PlayBridgeResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [activeShot, setActiveShot] = useState<string | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [trailerCache, setTrailerCache] = useState<Record<string, PlayTrailerPayload>>({});
  const [trailerLoading, setTrailerLoading] = useState(false);

  const swipedRef = useRef<Set<string>>(new Set());
  const syncChainRef = useRef<Promise<void>>(Promise.resolve());
  const epochRef = useRef(0);
  const pendingRef = useRef(0);
  const requestedTrailersRef = useRef<Set<string>>(new Set());

  const load = useCallback(
    async (silent = false) => {
      if (!silent) {
        epochRef.current += 1;
        swipedRef.current.clear();
        setLoading(true);
      }
      try {
        const res = await apiFetch<PlayBridgeResponse>('/api/musubi/play');
        if (silent) {
          setData((prev) => {
            if (!prev) return res;
            const top = prev.deck[0] && !swipedRef.current.has(prev.deck[0].id) ? prev.deck[0] : null;
            const fresh = res.deck.filter((x) => !swipedRef.current.has(x.id) && x.id !== top?.id);
            return { ...res, deck: top ? [top, ...fresh] : fresh };
          });
        } else {
          setData(res);
        }
      } catch (e) {
        toast.error(String(e));
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [apiFetch]
  );

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!activeShot) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        setActiveShot(null);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [activeShot]);

  const item = data?.deck[0];
  const nextItem = data?.deck[1];

  useEffect(() => {
    for (const next of (data?.deck ?? []).slice(1, 3)) {
      if (!next.imageUrl) continue;
      const img = new Image();
      img.decoding = 'async';
      img.src = next.imageUrl;
      if (typeof img.decode === 'function') img.decode().catch(() => {});
    }
  }, [item?.id]);

  // Single-attempt lazy trailer resolution per VN (cached, zero retries)
  useEffect(() => {
    if (!item) return;
    if (item.trailerEmbedUrl) return;
    if (trailerCache[item.id] || requestedTrailersRef.current.has(item.id)) return;
    requestedTrailersRef.current.add(item.id);
    let live = true;
    setTrailerLoading(true);
    const params = new URLSearchParams({ id: item.id, title: item.title });
    if (item.year) params.set('year', String(item.year));
    apiFetch<PlayTrailerPayload>(`/api/musubi/play/trailer?${params.toString()}`)
      .then((res) => {
        if (live && res) {
          setTrailerCache((prev) => ({ ...prev, [item.id]: res }));
        }
      })
      .catch(() => {
        if (live) {
          setTrailerCache((prev) => ({
            ...prev,
            [item.id]: {
              id: item.id,
              title: item.title,
              trailerYoutubeId: null,
              trailerEmbedUrl: null,
              trailerSearchUrl:
                item.trailerSearchUrl ??
                `https://www.youtube.com/results?search_query=${encodeURIComponent(`${item.title} visual novel official trailer OP`)}`,
              source: 'unavailable',
            },
          }));
        }
      })
      .finally(() => {
        if (live) setTrailerLoading(false);
      });
    return () => {
      live = false;
    };
  }, [apiFetch, item, trailerCache]);

  const act = useCallback(
    (action: PlayAction, targetItem = item) => {
      if (!targetItem) return;
      const current = targetItem;
      const epoch = epochRef.current;
      swipedRef.current.add(current.id);
      setActiveShot(null);
      setDetailOpen(false);
      if (action === 'want') toast.success(`Đã lưu Visual Novel "${current.title}"`);

      const delta = action === 'want' ? 1.25 : action === 'played' ? 0.6 : -0.9;
      setData((prev) =>
        prev
          ? {
              ...prev,
              deck: prev.deck.filter((x) => x.id !== current.id),
              radar: {
                genres: applyOptimisticRadarAxes(prev.radar.genres, current.genres, delta, 8),
                themes: applyOptimisticRadarAxes(prev.radar.themes, current.themes, delta * 0.85, 8),
                lengths: applyOptimisticRadarAxes(prev.radar.lengths, [current.lengthLabel], delta * 0.8, 5),
              },
              feedbackStats: {
                wants: prev.feedbackStats.wants + (action === 'want' ? 1 : 0),
                played: prev.feedbackStats.played + (action === 'played' ? 1 : 0),
                passes: prev.feedbackStats.passes + (action === 'pass' ? 1 : 0),
                total: prev.feedbackStats.total + 1,
              },
            }
          : prev
      );

      pendingRef.current += 1;
      syncChainRef.current = syncChainRef.current
        .catch(() => {})
        .then(async () => {
          try {
            await apiFetch('/api/musubi/play/feedback', {
              method: 'POST',
              body: JSON.stringify({
                itemId: current.id,
                action,
                title: current.title,
                tags: current.genres,
                meta: { lengthLabel: current.lengthLabel },
              }),
            });
          } catch (e) {
            swipedRef.current.delete(current.id);
            toast.error(String(e));
            void load(false);
            return;
          } finally {
            pendingRef.current = Math.max(0, pendingRef.current - 1);
          }
          if (epoch !== epochRef.current || pendingRef.current > 0) return;
          await load(true);
        });
    },
    [apiFetch, item, load]
  );

  const handlePlaySwipe = useCallback(
    (committed: PlayVnItem, dir: SwipeDirection) => {
      const action: PlayAction = dir === 'right' ? 'want' : dir === 'left' ? 'pass' : 'played';
      act(action, committed);
    },
    [act]
  );

  const openDetail = useCallback(() => setDetailOpen(true), []);

  const swipe = useMusubiSwipe({
    item,
    itemKey: item?.id,
    disabled: detailOpen || Boolean(activeShot),
    onSwipe: handlePlaySwipe,
    onSwipeDown: openDetail,
  });

  const undo = async () => {
    epochRef.current += 1;
    setBusy(true);
    try {
      await syncChainRef.current.catch(() => {});
      swipedRef.current.clear();
      await apiFetch('/api/musubi/play/undo', { method: 'POST', body: '{}' });
      setData(await apiFetch<PlayBridgeResponse>('/api/musubi/play'));
      toast.info('Đã hoàn tác lượt PlayMatch gần nhất');
    } catch (e) {
      toast.error(String(e));
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="musubi-loading">
        <Compass size={22} strokeWidth={1.5} className="spin-slow" />
        <p>Đang tải Visual Novels từ VNDB &amp; đối chiếu Taste DNA…</p>
      </div>
    );
  }

  const activeTrailer = item ? trailerCache[item.id] : undefined;

  return (
    <div className="yomi-swipe-layout">
      <div className="yomi-swipe-left">
        <div className="yomi-stage-bar">
          <span className="stage-title">PlayMatch · Kéo phải Muốn chơi · Trái Skip · Xuống Trailer &amp; Info</span>
          <button
            type="button"
            className="quiet"
            style={{ padding: '6px 11px' }}
            disabled={busy || (data?.feedbackStats.total ?? 0) === 0}
            onClick={() => void undo()}
          >
            <RotateCcw size={13} strokeWidth={1.5} /> Undo
          </button>
        </div>

        {data?.warning && <div className="musubi-warning">{data.warning}</div>}

        {item ? (
          <>
            <MusubiSwipeCardStack
              cardKey={item.id}
              className="yomi-swipe-card"
              ariaLabel={`PlayMatch ${item.title}, kéo phải để Muốn chơi, trái để Skip, lên để Đã chơi, xuống để xem Trailer và Info`}
              disabled={detailOpen || Boolean(activeShot)}
              swipe={swipe}
              stamps={{ right: 'PLAY', left: 'SKIP', up: 'PLAYED', down: 'TRAILER' }}
              backCard={
                nextItem ? (
                  <div className="yomi-swipe-card musubi-back-preview">
                    <div className="yomi-swipe-cover-band">
                      {nextItem.imageUrl ? (
                        <img src={nextItem.imageUrl} alt="" draggable={false} />
                      ) : (
                        <div className="yomi-poster-fallback">
                          <Gamepad2 size={36} strokeWidth={1.25} />
                        </div>
                      )}
                      <div className="yomi-swipe-cover-scrim" />
                    </div>
                    <div className="yomi-swipe-body">
                      <h3>{nextItem.title}</h3>
                      <span className="yomi-meta">{nextItem.lengthLabel} · {nextItem.matchScore}% DNA</span>
                    </div>
                  </div>
                ) : undefined
              }
            >
              <div className="yomi-swipe-cover-band">
                {item.imageUrl ? (
                  <img src={item.imageUrl} alt={item.title} draggable={false} />
                ) : (
                  <div className="yomi-poster-fallback">
                    <Gamepad2 size={38} strokeWidth={1.25} />
                  </div>
                )}
                <div className="yomi-swipe-cover-scrim" />
                <div className="yomi-top-badges">
                  <span className="yomi-format">{item.lengthLabel}</span>
                  <span className="yomi-match">
                    {item.matchScore}% DNA{item.score !== null ? ` · ★ ${item.score.toFixed(1)}` : ''}
                  </span>
                </div>
              </div>
              <div className="yomi-swipe-body">
                <div>
                  <h3>{item.title}</h3>
                  <span className="yomi-meta">
                    {item.year ?? '—'} · {item.platforms.join(' · ')}
                  </span>
                </div>
                <blockquote className="editorial-quote">
                  <span className="editorial-quote-label">Story Hook</span>
                  <p>“{item.hook}”</p>
                </blockquote>
                <div className="yomi-tags">
                  {item.genres.map((g) => (
                    <span key={g} className="tag">
                      {g}
                    </span>
                  ))}
                  {item.themes.slice(0, 3).map((t) => (
                    <span key={t} className="tag tag-theme">
                      {t}
                    </span>
                  ))}
                </div>
                {item.screenshots && item.screenshots.length > 0 && (
                  <div className="play-shots-wrap" {...stopSwipeDrag}>
                    <span className="editorial-quote-label" style={{ marginBottom: 8 }}>
                      Screenshots (VNDB)
                    </span>
                    <div className="play-shots-grid">
                      {item.screenshots.map((s, idx) => (
                        <button
                          key={s.url}
                          type="button"
                          className="play-shot-btn"
                          onClick={() => setActiveShot(s.url)}
                          title={`Xem screenshot ${idx + 1}`}
                        >
                          <img src={s.thumbnail || s.url} alt={`${item.title} screenshot ${idx + 1}`} loading="lazy" />
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                <div className="oto-ext-links" {...stopSwipeDrag}>
                  <button type="button" className="play-info-trigger" onClick={() => setDetailOpen(true)}>
                    <Film size={12} strokeWidth={1.5} /> Info &amp; Game Trailer
                  </button>
                  <a href={item.vndbUrl} target="_blank" rel="noopener noreferrer">
                    VNDB Official <ExternalLink size={11} strokeWidth={1.5} />
                  </a>
                  {item.storeUrl && (
                    <a href={item.storeUrl} target="_blank" rel="noopener noreferrer">
                      Steam Store <ExternalLink size={11} strokeWidth={1.5} />
                    </a>
                  )}
                </div>
              </div>
            </MusubiSwipeCardStack>

            <div className="swipe-dock yomi-dock" role="group" aria-label="Thao tác nhanh PlayMatch">
              <button type="button" className="dock-btn pass" onClick={() => void swipe.commit('left')}>
                <X size={17} strokeWidth={1.5} />
                <span>Skip</span>
                <kbd>←</kbd>
              </button>
              <button type="button" className="dock-btn watched" onClick={() => void swipe.commit('up')}>
                <Check size={17} strokeWidth={1.5} />
                <span>Đã chơi</span>
                <kbd>↑</kbd>
              </button>
              <button type="button" className="dock-btn details" onClick={() => setDetailOpen(true)}>
                <Info size={16} strokeWidth={1.5} />
                <span>Info &amp; Trailer</span>
                <kbd>↓</kbd>
              </button>
              <button type="button" className="dock-btn like" onClick={() => void swipe.commit('right')}>
                <Heart size={16} strokeWidth={1.5} />
                <span>Muốn chơi</span>
                <kbd>→</kbd>
              </button>
            </div>
          </>
        ) : (
          <div className="yomi-empty-note">Đã duyệt hết danh sách PlayMatch — bấm Undo để xem lại.</div>
        )}
      </div>

      <div className="yomi-swipe-right">
        <DomainSvgRadar
          title="Play Radar"
          tabs={[
            { key: 'genres', label: 'Genre Radar', unit: 'GENRES' },
            { key: 'lengths', label: 'Length Radar', unit: 'LENGTHS' },
          ]}
          dataByTab={{
            genres: data?.radar.genres ?? [],
            lengths: data?.radar.lengths ?? [],
          }}
          emptyHint="Quẹt Muốn chơi hoặc Đã chơi vài Visual Novel — Play Radar sẽ cập nhật gu game cốt truyện của bạn."
          footSummary={`${data?.feedbackStats.wants ?? 0} WANT · ${data?.feedbackStats.played ?? 0} PLAYED · ${data?.feedbackStats.passes ?? 0} SKIP`}
        />
        {item && (
          <div className="cf-panel">
            <div className="cf-panel-head">
              <h4>Visual Novel Bridge</h4>
              <span className="cf-method-label">VNDB + Taste DNA</span>
            </div>
            <p className="cf-detailed-text">{item.explanation}</p>
          </div>
        )}
        {item && (
          <section className="cf-panel" aria-label="Game Trailer và Thông tin">
            <div className="cf-panel-head">
              <h4>
                <Film size={15} strokeWidth={1.5} style={{ marginRight: 6, verticalAlign: 'middle' }} />
                Game Trailer &amp; Info
              </h4>
              <button type="button" className="quiet" style={{ padding: '5px 10px', fontSize: 11 }} onClick={() => setDetailOpen(true)}>
                Mở toàn bộ Info
              </button>
            </div>
            <PlayTrailerEmbed item={item} trailer={activeTrailer} loading={trailerLoading} />
            {item.synopsis && (
              <p className="cf-detailed-text">
                {item.synopsis.slice(0, 240)}
                {item.synopsis.length > 240 ? '…' : ''}
              </p>
            )}
          </section>
        )}
      </div>

      <AnimatePresence>
        {detailOpen && item && (
          <PlayDetailModal
            item={item}
            trailer={activeTrailer}
            trailerLoading={trailerLoading}
            onClose={() => setDetailOpen(false)}
            onOpenShot={(url) => setActiveShot(url)}
          />
        )}
      </AnimatePresence>

      {activeShot && item && (
        <div className="play-lightbox" role="dialog" aria-label="VNDB Screenshot Preview" onClick={() => setActiveShot(null)}>
          <div className="play-lightbox-inner" onClick={(e) => e.stopPropagation()}>
            <button type="button" className="play-lightbox-close" onClick={() => setActiveShot(null)} aria-label="Đóng ảnh">
              <X size={16} strokeWidth={1.5} />
            </button>
            <img src={activeShot} alt={`${item.title} screenshot full`} />
          </div>
        </div>
      )}
    </div>
  );
}

/** TabiMatch: Japanese Travel Monograph with smooth swipe + Side-by-Side Embedded Street View / Map. */
export function TabiMatchView({ apiFetch }: { apiFetch: <T>(path: string, opt?: RequestInit) => Promise<T> }) {
  const [data, setData] = useState<TabiBridgeResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [mapMode, setMapMode] = useState<'streetview' | 'map'>('streetview');

  const swipedRef = useRef<Set<string>>(new Set());
  const syncChainRef = useRef<Promise<void>>(Promise.resolve());
  const epochRef = useRef(0);
  const pendingRef = useRef(0);

  const load = useCallback(
    async (silent = false) => {
      if (!silent) {
        epochRef.current += 1;
        swipedRef.current.clear();
        setLoading(true);
      }
      try {
        const res = await apiFetch<TabiBridgeResponse>('/api/musubi/tabi');
        if (silent) {
          setData((prev) => {
            if (!prev) return res;
            const top = prev.deck[0] && !swipedRef.current.has(prev.deck[0].id) ? prev.deck[0] : null;
            const fresh = res.deck.filter((x) => !swipedRef.current.has(x.id) && x.id !== top?.id);
            return { ...res, deck: top ? [top, ...fresh] : fresh };
          });
        } else {
          setData(res);
        }
      } catch (e) {
        toast.error(String(e));
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [apiFetch]
  );

  useEffect(() => {
    void load();
  }, [load]);

  const spot = data?.deck[0];
  const nextSpot = data?.deck[1];

  useEffect(() => {
    for (const next of (data?.deck ?? []).slice(1, 3)) {
      if (!next.imageUrl) continue;
      const img = new Image();
      img.decoding = 'async';
      img.src = next.imageUrl;
      if (typeof img.decode === 'function') img.decode().catch(() => {});
    }
  }, [spot?.id]);

  const act = useCallback(
    (action: TabiAction, targetSpot = spot) => {
      if (!targetSpot) return;
      const current = targetSpot;
      const epoch = epochRef.current;
      swipedRef.current.add(current.id);
      if (action === 'want') toast.success(`Đã lưu "${current.name}" vào hành trình Nhật Bản`);

      const delta = action === 'want' ? 1.25 : action === 'visited' ? 0.65 : -0.9;
      setData((prev) =>
        prev
          ? {
              ...prev,
              deck: prev.deck.filter((x) => x.id !== current.id),
              radar: {
                atmospheres: applyOptimisticRadarAxes(prev.radar.atmospheres, current.atmosphere, delta, 8),
                regions: applyOptimisticRadarAxes(prev.radar.regions, [current.region], delta, 6),
                seasons: applyOptimisticRadarAxes(prev.radar.seasons, [current.bestSeason], delta * 0.7, 5),
              },
              feedbackStats: {
                wants: prev.feedbackStats.wants + (action === 'want' ? 1 : 0),
                visited: prev.feedbackStats.visited + (action === 'visited' ? 1 : 0),
                passes: prev.feedbackStats.passes + (action === 'pass' ? 1 : 0),
                total: prev.feedbackStats.total + 1,
              },
            }
          : prev
      );

      pendingRef.current += 1;
      syncChainRef.current = syncChainRef.current
        .catch(() => {})
        .then(async () => {
          try {
            await apiFetch('/api/musubi/tabi/feedback', {
              method: 'POST',
              body: JSON.stringify({
                itemId: current.id,
                action,
                title: current.name,
                tags: current.atmosphere,
                meta: { prefecture: current.prefecture },
              }),
            });
          } catch (e) {
            swipedRef.current.delete(current.id);
            toast.error(String(e));
            void load(false);
            return;
          } finally {
            pendingRef.current = Math.max(0, pendingRef.current - 1);
          }
          if (epoch !== epochRef.current || pendingRef.current > 0) return;
          await load(true);
        });
    },
    [apiFetch, load, spot]
  );

  const handleTabiSwipe = useCallback(
    (committed: NonNullable<typeof spot>, dir: SwipeDirection) => {
      const action: TabiAction = dir === 'right' ? 'want' : dir === 'left' ? 'pass' : 'visited';
      act(action, committed);
    },
    [act]
  );

  const swipe = useMusubiSwipe({
    item: spot,
    itemKey: spot?.id,
    onSwipe: handleTabiSwipe,
  });

  const undo = async () => {
    epochRef.current += 1;
    setBusy(true);
    try {
      await syncChainRef.current.catch(() => {});
      swipedRef.current.clear();
      await apiFetch('/api/musubi/tabi/undo', { method: 'POST', body: '{}' });
      setData(await apiFetch<TabiBridgeResponse>('/api/musubi/tabi'));
      toast.info('Đã hoàn tác lượt TabiMatch gần nhất');
    } catch (e) {
      toast.error(String(e));
    } finally {
      setBusy(false);
    }
  };

  const mapUrls = useMemo(() => {
    if (!spot) return null;
    const coord = `${spot.coordinates.lat.toFixed(6)},${spot.coordinates.lng.toFixed(6)}`;
    return {
      streetViewUrl:
        spot.streetViewUrl ?? `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${coord}`,
      streetViewEmbedUrl:
        spot.streetViewEmbedUrl ??
        `https://maps.google.com/maps?q=&layer=c&cbll=${coord}&cbp=11,0,0,0,0&output=svembed`,
      mapEmbedUrl: spot.mapEmbedUrl ?? `https://maps.google.com/maps?q=${coord}&z=16&output=embed`,
    };
  }, [spot]);

  if (loading) {
    return (
      <div className="musubi-loading">
        <Compass size={22} strokeWidth={1.5} className="spin-slow" />
        <p>Đang ánh xạ không khí Anime sang bản đồ văn hóa &amp; Seichi Junrei Nhật Bản…</p>
      </div>
    );
  }

  return (
    <div className="yomi-swipe-layout">
      <div className="yomi-swipe-left">
        <div className="yomi-stage-bar">
          <span className="stage-title">TabiMatch · Kéo phải Muốn đến · Trái Skip · Lên Đã đi</span>
          <button
            type="button"
            className="quiet"
            style={{ padding: '6px 11px' }}
            disabled={busy || (data?.feedbackStats.total ?? 0) === 0}
            onClick={() => void undo()}
          >
            <RotateCcw size={13} strokeWidth={1.5} /> Undo
          </button>
        </div>

        {spot ? (
          <>
            <MusubiSwipeCardStack
              cardKey={spot.id}
              className="tabi-postcard"
              ariaLabel={`TabiMatch ${spot.name}, kéo phải để Muốn đến, trái để Skip, lên để Đã đi`}
              swipe={swipe}
              stamps={{ right: 'GO', left: 'SKIP', up: 'VISITED' }}
              backCard={
                nextSpot ? (
                  <div className="tabi-postcard musubi-back-preview">
                    {nextSpot.imageUrl && (
                      <div className="tabi-photo-banner">
                        <img src={nextSpot.imageUrl} alt="" draggable={false} />
                      </div>
                    )}
                    <div className="tabi-postcard-head">
                      <div>
                        <span className="tabi-region-line">
                          <MapPin size={11} strokeWidth={1.5} /> NEXT · {nextSpot.prefecture}
                        </span>
                        <h3>{nextSpot.name}</h3>
                      </div>
                    </div>
                  </div>
                ) : undefined
              }
            >
              {spot.imageUrl && (
                <div className="tabi-photo-banner">
                  <img src={spot.imageUrl} alt={`${spot.name} — ảnh thực tế tại Nhật Bản`} loading="lazy" draggable={false} />
                </div>
              )}
              <div className="tabi-postcard-head">
                <div>
                  <span className="tabi-region-line">
                    <MapPin size={11} strokeWidth={1.5} /> {spot.prefecture} · {spot.region} · {spot.bestSeason}
                  </span>
                  <h3>{spot.name}</h3>
                  <small className="yomi-native">{spot.nameJa}</small>
                </div>
                <span className="yomi-match">{spot.matchScore}% VIBE</span>
              </div>

              <blockquote className="editorial-quote">
                <span className="editorial-quote-label">Không gian &amp; Cảm hứng</span>
                <p>“{spot.hook}”</p>
              </blockquote>

              {spot.sceneConnection && (
                <div className="editorial-note">
                  <span className="editorial-quote-label">Khung hình Anime ↔ Ngoài đời · {spot.sceneConnection.animeTitle}</span>
                  <p>{spot.sceneConnection.sceneDescription}</p>
                  <p style={{ marginTop: 6, color: 'var(--ink-primary)' }}>{spot.sceneConnection.realLifeNote}</p>
                </div>
              )}

              <div className="editorial-note">
                <span className="editorial-quote-label">Ghi chú văn hóa &amp; Lộ trình</span>
                <p>{spot.culturalStory}</p>
                <p className="tabi-tip">Tip: {spot.travelTip}</p>
              </div>

              <div className="yomi-tags">
                {spot.atmosphere.map((a) => (
                  <span key={a} className="tag tag-visual">
                    {a}
                  </span>
                ))}
                {spot.animeParallels.map((an) => (
                  <span key={an} className="tag tag-theme">
                    {an}
                  </span>
                ))}
              </div>

              <div className="oto-ext-links" {...stopSwipeDrag}>
                <a href={spot.mapsUrl} target="_blank" rel="noopener noreferrer">
                  Google Maps ({spot.coordinates.lat.toFixed(2)}, {spot.coordinates.lng.toFixed(2)}){' '}
                  <ExternalLink size={11} strokeWidth={1.5} />
                </a>
                {mapUrls && (
                  <a href={mapUrls.streetViewUrl} target="_blank" rel="noopener noreferrer">
                    Mở Street View <ExternalLink size={11} strokeWidth={1.5} />
                  </a>
                )}
              </div>
            </MusubiSwipeCardStack>

            <div className="swipe-dock cols-3 yomi-dock">
              <button type="button" className="dock-btn pass" onClick={() => void swipe.commit('left')}>
                <X size={17} strokeWidth={1.5} />
                <span>Skip</span>
                <kbd>←</kbd>
              </button>
              <button type="button" className="dock-btn watched" onClick={() => void swipe.commit('up')}>
                <Check size={17} strokeWidth={1.5} />
                <span>Đã đi</span>
                <kbd>↑</kbd>
              </button>
              <button type="button" className="dock-btn like" onClick={() => void swipe.commit('right')}>
                <Heart size={16} strokeWidth={1.5} />
                <span>Muốn đến</span>
                <kbd>→</kbd>
              </button>
            </div>
          </>
        ) : (
          <div className="yomi-empty-note">Bạn đã xem hết các điểm đến TabiMatch — bấm Undo để xem lại.</div>
        )}
      </div>

      {/* Right column: Street View & Map directly beside the active TabiMatch location card */}
      <div className="yomi-swipe-right">
        {spot && mapUrls && (
          <section className="cf-panel tabi-streetview-panel" aria-label="Bản đồ Street View địa điểm">
            <div className="cf-panel-head">
              <div>
                <h4>
                  <Navigation size={15} strokeWidth={1.5} style={{ marginRight: 6, verticalAlign: 'middle' }} />
                  Street View &amp; Bản đồ thực địa
                </h4>
                <span className="mono muted" style={{ fontSize: 10 }}>
                  {spot.nameJa} · {spot.coordinates.lat.toFixed(4)}°N, {spot.coordinates.lng.toFixed(4)}°E
                </span>
              </div>
              <div className="oto-mode-tabs" role="tablist" aria-label="Chế độ xem bản đồ TabiMatch">
                <button
                  type="button"
                  role="tab"
                  aria-selected={mapMode === 'streetview'}
                  className={mapMode === 'streetview' ? 'active' : ''}
                  onClick={() => setMapMode('streetview')}
                >
                  <Navigation size={11} strokeWidth={1.5} /> Street View
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mapMode === 'map'}
                  className={mapMode === 'map' ? 'active' : ''}
                  onClick={() => setMapMode('map')}
                >
                  <MapIcon size={11} strokeWidth={1.5} /> Bản đồ
                </button>
              </div>
            </div>
            <div className="tabi-map-frame">
              <iframe
                key={`${spot.id}-${mapMode}`}
                src={mapMode === 'streetview' ? mapUrls.streetViewEmbedUrl : mapUrls.mapEmbedUrl}
                title={`${spot.name} — ${mapMode === 'streetview' ? 'Google Street View' : 'Google Maps'}`}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                allowFullScreen
              />
            </div>
            <div className="play-trailer-foot">
              <span className="mono muted" style={{ fontSize: 10 }}>
                {mapMode === 'streetview' ? '360° STREET VIEW · XOAY TRỰC TIẾP TRONG KHUNG' : 'INTERACTIVE MAP · SEICHI JUNREI'}
              </span>
              <a className="review-link" href={mapUrls.streetViewUrl} target="_blank" rel="noopener noreferrer">
                Mở Street View toàn màn hình <ExternalLink size={11} strokeWidth={1.5} />
              </a>
            </div>
          </section>
        )}

        {spot && (
          <div className="cf-panel">
            <div className="cf-panel-head">
              <h4>Visual-to-Place Bridge</h4>
              <span className="cf-method-label">Cultural Seichi Mapping</span>
            </div>
            <p className="cf-detailed-text">{spot.explanation}</p>
            <div className="yomi-tags">
              {spot.matchedSignals.map((s) => (
                <span key={s} className="tag tag-visual">
                  {s}
                </span>
              ))}
            </div>
          </div>
        )}

        <DomainSvgRadar
          title="Tabi Radar"
          tabs={[
            { key: 'atmospheres', label: 'Atmosphere', unit: 'VIBES' },
            { key: 'regions', label: 'Region', unit: 'REGIONS' },
            { key: 'seasons', label: 'Season', unit: 'SEASONS' },
          ]}
          dataByTab={{
            atmospheres: data?.radar.atmospheres ?? [],
            regions: data?.radar.regions ?? [],
            seasons: data?.radar.seasons ?? [],
          }}
          emptyHint="Quẹt Muốn đến hoặc Đã đi — Tabi Radar sẽ phác họa gu không gian & vùng đất Nhật Bản của bạn."
          footSummary={`${data?.feedbackStats.wants ?? 0} BUCKET LIST · ${data?.feedbackStats.visited ?? 0} VISITED · ${data?.feedbackStats.passes ?? 0} SKIP`}
        />
      </div>
    </div>
  );
}
