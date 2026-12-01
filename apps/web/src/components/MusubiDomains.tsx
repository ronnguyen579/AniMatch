import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { toast } from 'sonner';
import {
  Check,
  Compass,
  Disc3,
  ExternalLink,
  Gamepad2,
  Heart,
  MapPin,
  Music,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Star,
  Volume2,
  X,
} from 'lucide-react';
import type {
  OtoAction,
  OtoBridgeResponse,
  PlayAction,
  PlayBridgeResponse,
  TabiAction,
  TabiBridgeResponse,
  YomiRadarAxis,
} from '@animatch/shared';

const EASE_OUT_EXPO: [number, number, number, number] = [0.22, 1, 0.36, 1];

/** Reusable SVG Radar chart for OtoMatch, PlayMatch, and TabiMatch. */
export function DomainSvgRadar({
  eyebrow,
  title,
  tabs,
  dataByTab,
  accentHex,
  emptyHint,
  footSummary,
}: {
  eyebrow: string;
  title: string;
  tabs: Array<{ key: string; label: string; unit: string }>;
  dataByTab: Record<string, YomiRadarAxis[]>;
  accentHex: string;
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
        <div>
          <span className="musubi-eyebrow" style={{ marginBottom: 4, color: accentHex }}>
            {eyebrow}
          </span>
          <h3>
            {title} <span className="vibe-live">● LIVE</span>
          </h3>
        </div>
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
                transition={{ type: 'spring', stiffness: 460, damping: 34 }}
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
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18 }}
          >
            <div className="vibe-ghost" style={{ color: accentHex }}>
              結び
            </div>
            <p>{emptyHint}</p>
          </motion.div>
        ) : (
          <motion.div
            key={`chart-${tab}`}
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.98 }}
            transition={{ duration: 0.22, ease: EASE_OUT_EXPO }}
          >
            <svg viewBox="0 0 360 336" className="vibe-svg" role="img" aria-label={`${title} ${tab} radar`}>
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
                  initial={{ opacity: 0.4, scale: 0.86 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ type: 'spring', stiffness: 280, damping: 24 }}
                  style={{ transformOrigin: `${cx}px ${cy}px` }}
                  points={points.map((x) => x.join(',')).join(' ')}
                  stroke={accentHex}
                  strokeWidth="2.2"
                  fill={`${accentHex}38`}
                />
              ) : n === 2 ? (
                <line
                  stroke={accentHex}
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
                    <circle cx={x} cy={y} r="4.8" fill="#8ff5c6" stroke="#13121f" strokeWidth="1.5" />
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
                      <div className="radar-bar-fill" style={{ width: `${pct}%`, background: accentHex }} />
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

/** OtoMatch: Vibe-to-Sound Japanese Music Bridge with 30s iTunes JP audio preview player. */
export function OtoMatchView({
  apiFetch,
}: {
  apiFetch: <T>(path: string, opt?: RequestInit) => Promise<T>;
}) {
  const [data, setData] = useState<OtoBridgeResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [playerMode, setPlayerMode] = useState<'preview' | 'youtube'>('preview');
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const load = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      try {
        setData(await apiFetch<OtoBridgeResponse>('/api/musubi/oto'));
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

  useEffect(() => {
    setPlaying(false);
    setPlayerMode(track?.previewUrl ? 'preview' : track?.youtubeEmbedUrl ? 'youtube' : 'preview');
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
  }, [track?.id, track?.previewUrl, track?.youtubeEmbedUrl]);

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

  const act = async (action: OtoAction) => {
    if (!track || busy) return;
    setBusy(true);
    try {
      await apiFetch('/api/musubi/oto/feedback', {
        method: 'POST',
        body: JSON.stringify({
          itemId: track.id,
          action,
          title: track.title,
          tags: track.musicGenres,
          meta: { artist: track.artist },
        }),
      });
      await load(true);
      if (action === 'want') toast.success(`Đã lưu "${track.title}" vào Vibe Playlist`);
    } catch (e) {
      toast.error(String(e));
    } finally {
      setBusy(false);
    }
  };

  const undo = async () => {
    setBusy(true);
    try {
      await apiFetch('/api/musubi/oto/undo', { method: 'POST', body: '{}' });
      await load(true);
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
        <Compass size={26} className="spin-slow" />
        <p>Đang ánh xạ Anime Vibe DNA sang dòng nhạc Nhật Bản &amp; nạp audio preview 30s…</p>
      </div>
    );
  }

  return (
    <div className="yomi-swipe-layout">
      <div className="yomi-swipe-left">
        <div className="yomi-stage-bar">
          <span className="musubi-eyebrow" style={{ margin: 0, color: '#38bdf8' }}>
            OTOMATCH · VIBE-TO-SOUND BRIDGE (KHÔNG PHẢI OP/ED)
          </span>
          <button
            type="button"
            className="quiet"
            style={{ padding: '7px 11px' }}
            disabled={busy || (data?.feedbackStats.total ?? 0) === 0}
            onClick={() => void undo()}
          >
            <RotateCcw size={13} /> Undo
          </button>
        </div>

        {track ? (
          <>
            <div className="oto-vinyl-card">
              <div className="oto-art-row">
                <div className={'oto-disc ' + (playing ? 'spinning' : '')}>
                  {track.artworkUrl ? (
                    <img src={track.artworkUrl} alt={track.album} />
                  ) : (
                    <div className="oto-disc-fallback">
                      <Disc3 size={48} />
                    </div>
                  )}
                </div>
                <div className="oto-meta-head">
                  <span className="yomi-match">{track.matchScore}% VIBE MATCH</span>
                  <h3>{track.title}</h3>
                  <p className="oto-artist">
                    {track.artist} · <small>{track.album} ({track.year})</small>
                  </p>
                  <div className="yomi-tags">
                    {track.musicGenres.map((g) => (
                      <span key={g} className="tag">
                        {g}
                      </span>
                    ))}
                    <span className="tag tag-theme">{track.era}</span>
                  </div>
                </div>
              </div>

              <div className="oto-player-bar">
                <div className="oto-player-top">
                  {(track.previewUrl || track.youtubeEmbedUrl) && (
                    <div className="oto-mode-tabs" role="tablist">
                      <button
                        type="button"
                        role="tab"
                        aria-selected={playerMode === 'preview'}
                        className={playerMode === 'preview' ? 'active' : ''}
                        onClick={() => {
                          setPlayerMode('preview');
                        }}
                      >
                        🎧 Nghe thử 30s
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
                          ▶ Nhúng YouTube
                        </button>
                      )}
                    </div>
                  )}
                  <div className="oto-ext-links">
                    <a href={track.spotifySearchUrl} target="_blank" rel="noopener noreferrer">
                      Spotify <ExternalLink size={11} />
                    </a>
                    <a href={track.youtubeMusicUrl} target="_blank" rel="noopener noreferrer">
                      YT Music <ExternalLink size={11} />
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
                  <div className="oto-preview-row">
                    <audio ref={audioRef} src={track.previewUrl} onEnded={() => setPlaying(false)} preload="none" />
                    <button type="button" className="oto-play-btn" onClick={togglePlay}>
                      {playing ? <Pause size={16} /> : <Play size={16} />}
                      <span>{playing ? 'Đang phát preview 30s…' : 'Phát preview 30 giây (iTunes JP)'}</span>
                    </button>
                  </div>
                ) : (
                  <span className="muted" style={{ fontSize: 12 }}>
                    <Volume2 size={14} style={{ verticalAlign: 'middle' }} /> Nghe đầy đủ trên Spotify / YouTube Music bên trên
                  </span>
                )}
              </div>

              <div className="yomi-hook-box" style={{ borderLeftColor: '#38bdf8', background: 'rgba(56,189,248,.08)' }}>
                <span className="yomi-box-label" style={{ color: '#7dd3fc' }}>
                  🎵 BỐI CẢNH VĂN HÓA NHẬT BẢN
                </span>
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
            </div>

            <div className="swipe-dock yomi-dock">
              <motion.button whileTap={{ scale: 0.93 }} type="button" className="dock-btn pass" disabled={busy} onClick={() => void act('pass')}>
                <X size={19} />
                <span>Không hợp</span>
              </motion.button>
              <motion.button whileTap={{ scale: 0.93 }} type="button" className="dock-btn watched" disabled={busy} onClick={() => void act('listened')}>
                <Check size={18} />
                <span>Đã nghe</span>
              </motion.button>
              <motion.button whileTap={{ scale: 0.93 }} type="button" className="dock-btn like" disabled={busy} onClick={() => void act('want')}>
                <Heart size={18} />
                <span>Đúng vibe ♥</span>
              </motion.button>
            </div>
          </>
        ) : (
          <div className="yomi-empty-note">Bạn đã nghe qua toàn bộ danh sách OtoMatch — bấm Undo để quay lại.</div>
        )}
      </div>

      <div className="yomi-swipe-right">
        <DomainSvgRadar
          eyebrow="LIVE OTO VIBE DNA"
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
          accentHex="#38bdf8"
          emptyHint="Bấm Đúng vibe ♥ hoặc Không hợp — Oto Radar sẽ học gu nhạc Nhật của bạn (City Pop, Math Rock, Jazz-Hop, Shoegaze...)."
          footSummary={`♥ ${data?.feedbackStats.wants ?? 0} SAVED · ✓ ${data?.feedbackStats.listened ?? 0} LISTENED · ✕ ${data?.feedbackStats.passes ?? 0} SKIP`}
        />

        {track && (
          <div className="cf-panel" style={{ borderColor: 'rgba(56,189,248,.28)' }}>
            <div className="cf-panel-head">
              <span className="musubi-eyebrow" style={{ margin: 0, color: '#7dd3fc' }}>
                VIBE-TO-SOUND EXPLANATION
              </span>
              <span className="cf-method-pill" style={{ background: 'rgba(56,189,248,.16)', borderColor: 'rgba(125,211,252,.4)', color: '#e0f2fe' }}>
                Visual &amp; Mood Bridge
              </span>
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
            <h4>
              <Music size={15} /> Vibe Playlist đã lưu ({data?.saved.length})
            </h4>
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

/** PlayMatch: Visual Novels via VNDB + Swipe + Play Radar. */
export function PlayMatchView({
  apiFetch,
}: {
  apiFetch: <T>(path: string, opt?: RequestInit) => Promise<T>;
}) {
  const [data, setData] = useState<PlayBridgeResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [activeShot, setActiveShot] = useState<string | null>(null);

  const load = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      try {
        setData(await apiFetch<PlayBridgeResponse>('/api/musubi/play'));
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

  const item = data?.deck[0];

  const act = async (action: PlayAction) => {
    if (!item || busy) return;
    setBusy(true);
    try {
      await apiFetch('/api/musubi/play/feedback', {
        method: 'POST',
        body: JSON.stringify({
          itemId: item.id,
          action,
          title: item.title,
          tags: item.genres,
          meta: { lengthLabel: item.lengthLabel },
        }),
      });
      await load(true);
      if (action === 'want') toast.success(`Đã lưu Visual Novel "${item.title}"`);
    } catch (e) {
      toast.error(String(e));
    } finally {
      setBusy(false);
    }
  };

  const undo = async () => {
    setBusy(true);
    try {
      await apiFetch('/api/musubi/play/undo', { method: 'POST', body: '{}' });
      await load(true);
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
        <Compass size={26} className="spin-slow" />
        <p>Đang tải Visual Novels từ VNDB &amp; đối chiếu Taste DNA…</p>
      </div>
    );
  }

  return (
    <div className="yomi-swipe-layout">
      <div className="yomi-swipe-left">
        <div className="yomi-stage-bar">
          <span className="musubi-eyebrow" style={{ margin: 0, color: '#a78bfa' }}>
            PLAYMATCH · VISUAL NOVELS ({data?.source === 'vndb' ? 'VNDB LIVE' : 'OFFLINE'})
          </span>
          <button
            type="button"
            className="quiet"
            style={{ padding: '7px 11px' }}
            disabled={busy || (data?.feedbackStats.total ?? 0) === 0}
            onClick={() => void undo()}
          >
            <RotateCcw size={13} /> Undo
          </button>
        </div>

        {data?.warning && <div className="musubi-warning">{data.warning}</div>}

        {item ? (
          <>
            <div className="yomi-swipe-card" style={{ cursor: 'default', borderColor: 'rgba(167,139,250,.38)' }}>
              <div className="yomi-swipe-cover-band">
                {item.imageUrl ? (
                  <img src={item.imageUrl} alt={item.title} />
                ) : (
                  <div className="yomi-poster-fallback" style={{ color: '#a78bfa' }}>
                    <Gamepad2 size={44} />
                  </div>
                )}
                <div className="yomi-swipe-cover-scrim" />
                <div className="yomi-top-badges">
                  <span className="yomi-format novel">{item.lengthLabel}</span>
                  <span className="yomi-match">{item.matchScore}% DNA</span>
                </div>
                {item.score !== null && (
                  <span className="yomi-score">
                    <Star size={10} fill="currentColor" /> {item.score.toFixed(2)}
                  </span>
                )}
              </div>
              <div className="yomi-swipe-body">
                <h3>{item.title}</h3>
                <span className="yomi-meta">
                  {item.year ?? '—'} · {item.platforms.join(' · ')}
                </span>
                <div className="yomi-hook-box" style={{ borderLeftColor: '#a78bfa', background: 'rgba(139,92,246,.08)' }}>
                  <span className="yomi-box-label" style={{ color: '#d8b4fe' }}>
                    ✦ STORY HOOK
                  </span>
                  <p>“{item.hook}”</p>
                </div>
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
                  <div className="play-shots-wrap">
                    <span className="yomi-box-label" style={{ color: '#c4b5fd', marginBottom: 6 }}>
                      🎮 GAME SCREENSHOTS (VNDB)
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
                <div className="oto-ext-links">
                  <a href={item.vndbUrl} target="_blank" rel="noopener noreferrer">
                    VNDB Official <ExternalLink size={11} />
                  </a>
                  {item.storeUrl && (
                    <a href={item.storeUrl} target="_blank" rel="noopener noreferrer">
                      Steam Store <ExternalLink size={11} />
                    </a>
                  )}
                </div>
              </div>
            </div>

            {activeShot && (
              <div className="play-lightbox" role="dialog" aria-label="VNDB Screenshot Preview" onClick={() => setActiveShot(null)}>
                <div className="play-lightbox-inner" onClick={(e) => e.stopPropagation()}>
                  <button type="button" className="play-lightbox-close" onClick={() => setActiveShot(null)}>
                    <X size={18} />
                  </button>
                  <img src={activeShot} alt={`${item.title} screenshot full`} />
                </div>
              </div>
            )}

            <div className="swipe-dock yomi-dock">
              <motion.button whileTap={{ scale: 0.93 }} type="button" className="dock-btn pass" disabled={busy} onClick={() => void act('pass')}>
                <X size={19} />
                <span>Skip</span>
              </motion.button>
              <motion.button whileTap={{ scale: 0.93 }} type="button" className="dock-btn watched" disabled={busy} onClick={() => void act('played')}>
                <Check size={18} />
                <span>Đã chơi</span>
              </motion.button>
              <motion.button whileTap={{ scale: 0.93 }} type="button" className="dock-btn like" disabled={busy} onClick={() => void act('want')}>
                <Heart size={18} />
                <span>Muốn chơi</span>
              </motion.button>
            </div>
          </>
        ) : (
          <div className="yomi-empty-note">Đã duyệt hết danh sách PlayMatch — bấm Undo để xem lại.</div>
        )}
      </div>

      <div className="yomi-swipe-right">
        <DomainSvgRadar
          eyebrow="LIVE PLAY TASTE DNA"
          title="Play Radar"
          tabs={[
            { key: 'genres', label: 'Genre Radar', unit: 'GENRES' },
            { key: 'lengths', label: 'Length Radar', unit: 'LENGTHS' },
          ]}
          dataByTab={{
            genres: data?.radar.genres ?? [],
            lengths: data?.radar.lengths ?? [],
          }}
          accentHex="#a78bfa"
          emptyHint="Quẹt Muốn chơi hoặc Đã chơi vài Visual Novel — Play Radar sẽ cập nhật gu game cốt truyện của bạn."
          footSummary={`♥ ${data?.feedbackStats.wants ?? 0} WANT · ✓ ${data?.feedbackStats.played ?? 0} PLAYED · ✕ ${data?.feedbackStats.passes ?? 0} SKIP`}
        />
        {item && (
          <div className="cf-panel" style={{ borderColor: 'rgba(167,139,250,.28)' }}>
            <div className="cf-panel-head">
              <span className="musubi-eyebrow" style={{ margin: 0, color: '#d8b4fe' }}>
                VN BRIDGE EXPLANATION
              </span>
              <span className="cf-method-pill" style={{ background: 'rgba(139,92,246,.2)', borderColor: 'rgba(196,181,253,.4)' }}>
                VNDB + Taste DNA
              </span>
            </div>
            <p className="cf-detailed-text">{item.explanation}</p>
          </div>
        )}
      </div>
    </div>
  );
}

/** TabiMatch: Seichi Junrei & Cultural Pilgrimage in Japan. */
export function TabiMatchView({
  apiFetch,
}: {
  apiFetch: <T>(path: string, opt?: RequestInit) => Promise<T>;
}) {
  const [data, setData] = useState<TabiBridgeResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const load = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      try {
        setData(await apiFetch<TabiBridgeResponse>('/api/musubi/tabi'));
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

  const act = async (action: TabiAction) => {
    if (!spot || busy) return;
    setBusy(true);
    try {
      await apiFetch('/api/musubi/tabi/feedback', {
        method: 'POST',
        body: JSON.stringify({
          itemId: spot.id,
          action,
          title: spot.name,
          tags: spot.atmosphere,
          meta: { prefecture: spot.prefecture },
        }),
      });
      await load(true);
      if (action === 'want') toast.success(`Đã lưu "${spot.name}" vào hành trình Nhật Bản`);
    } catch (e) {
      toast.error(String(e));
    } finally {
      setBusy(false);
    }
  };

  const undo = async () => {
    setBusy(true);
    try {
      await apiFetch('/api/musubi/tabi/undo', { method: 'POST', body: '{}' });
      await load(true);
      toast.info('Đã hoàn tác lượt TabiMatch gần nhất');
    } catch (e) {
      toast.error(String(e));
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="musubi-loading">
        <Compass size={26} className="spin-slow" />
        <p>Đang ánh xạ không khí Anime sang bản đồ văn hóa &amp; Seichi Junrei Nhật Bản…</p>
      </div>
    );
  }

  return (
    <div className="yomi-swipe-layout">
      <div className="yomi-swipe-left">
        <div className="yomi-stage-bar">
          <span className="musubi-eyebrow" style={{ margin: 0, color: '#34d399' }}>
            TABIMATCH · SEICHI JUNREI &amp; VĂN HÓA NHẬT BẢN
          </span>
          <button
            type="button"
            className="quiet"
            style={{ padding: '7px 11px' }}
            disabled={busy || (data?.feedbackStats.total ?? 0) === 0}
            onClick={() => void undo()}
          >
            <RotateCcw size={13} /> Undo
          </button>
        </div>

        {spot ? (
          <>
            <div className="tabi-postcard">
              {spot.imageUrl && (
                <div className="tabi-photo-banner">
                  <img src={spot.imageUrl} alt={`${spot.name} — ảnh thực tế tại Nhật Bản`} loading="lazy" />
                  <div className="tabi-photo-scrim" />
                  <span className="tabi-photo-badge">📸 ẢNH THỰC TẾ · {spot.prefecture.toUpperCase()}</span>
                </div>
              )}
              <div className="tabi-postcard-head">
                <div>
                  <span className="tabi-region-pill">
                    <MapPin size={12} /> {spot.prefecture} · {spot.region}
                  </span>
                  <h3>{spot.name}</h3>
                  <small className="yomi-native">{spot.nameJa} · Mùa đẹp nhất: {spot.bestSeason}</small>
                </div>
                <span className="yomi-match">{spot.matchScore}% VIBE</span>
              </div>

              {spot.sceneConnection && (
                <div className="tabi-scene-box">
                  <span className="yomi-box-label" style={{ color: '#f9a8d4' }}>
                    🎬 KHUNG HÌNH ANIME ↔ NGOÀI ĐỜI · {spot.sceneConnection.animeTitle}
                  </span>
                  <p>{spot.sceneConnection.sceneDescription}</p>
                  <p className="tabi-scene-real">{spot.sceneConnection.realLifeNote}</p>
                </div>
              )}

              <div className="yomi-hook-box" style={{ borderLeftColor: '#34d399', background: 'rgba(16,185,129,.08)' }}>
                <span className="yomi-box-label" style={{ color: '#6ee7b7' }}>
                  🏮 KHÔNG GIAN &amp; CẢM HỨNG
                </span>
                <p>“{spot.hook}”</p>
              </div>

              <div className="yomi-review-snippet" style={{ borderLeftColor: '#f59e0b', background: 'rgba(245,158,11,.07)' }}>
                <span className="yomi-box-label" style={{ color: '#fde68a' }}>
                  ⛩️ CÂU CHUYỆN VĂN HÓA &amp; MẸO ĐI THỰC TẾ
                </span>
                <p>{spot.culturalStory}</p>
                <p style={{ marginTop: 6, color: '#a7f3d0', fontSize: 12 }}>Tip: {spot.travelTip}</p>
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

              <div className="oto-ext-links">
                <a href={spot.mapsUrl} target="_blank" rel="noopener noreferrer">
                  Mở trên Google Maps ({spot.coordinates.lat.toFixed(2)}, {spot.coordinates.lng.toFixed(2)}){' '}
                  <ExternalLink size={11} />
                </a>
              </div>
            </div>

            <div className="swipe-dock yomi-dock">
              <motion.button whileTap={{ scale: 0.93 }} type="button" className="dock-btn pass" disabled={busy} onClick={() => void act('pass')}>
                <X size={19} />
                <span>Skip</span>
              </motion.button>
              <motion.button whileTap={{ scale: 0.93 }} type="button" className="dock-btn watched" disabled={busy} onClick={() => void act('visited')}>
                <Check size={18} />
                <span>Đã đi</span>
              </motion.button>
              <motion.button whileTap={{ scale: 0.93 }} type="button" className="dock-btn like" disabled={busy} onClick={() => void act('want')}>
                <Heart size={18} />
                <span>Muốn đến ♥</span>
              </motion.button>
            </div>
          </>
        ) : (
          <div className="yomi-empty-note">Bạn đã xem hết các điểm đến TabiMatch — bấm Undo để xem lại.</div>
        )}
      </div>

      <div className="yomi-swipe-right">
        <DomainSvgRadar
          eyebrow="LIVE TABI VIBE DNA"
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
          accentHex="#34d399"
          emptyHint="Quẹt Muốn đến ♥ hoặc Đã đi — Tabi Radar sẽ phác họa gu không gian & vùng đất Nhật Bản của bạn."
          footSummary={`♥ ${data?.feedbackStats.wants ?? 0} BUCKET LIST · ✓ ${data?.feedbackStats.visited ?? 0} VISITED · ✕ ${data?.feedbackStats.passes ?? 0} SKIP`}
        />
        {spot && (
          <div className="cf-panel" style={{ borderColor: 'rgba(52,211,153,.28)' }}>
            <div className="cf-panel-head">
              <span className="musubi-eyebrow" style={{ margin: 0, color: '#6ee7b7' }}>
                VISUAL-TO-PLACE EXPLANATION
              </span>
              <span className="cf-method-pill" style={{ background: 'rgba(16,185,129,.18)', borderColor: 'rgba(52,211,153,.4)', color: '#d1fae5' }}>
                Cultural Seichi Bridge
              </span>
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
      </div>
    </div>
  );
}
