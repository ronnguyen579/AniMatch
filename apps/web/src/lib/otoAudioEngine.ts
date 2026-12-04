import {
  computeMusicalCuePoints,
  findNextCuePoint,
  findSmartSkipTarget,
  type OtoCueLayout,
  type OtoTrack,
  type OtoTransitionPlan,
  type SmartSkipAnalysis,
} from '@animatch/shared';

export type OtoTransitionMode = 'wait' | 'smart-skip';
export type OtoEnginePhase = 'idle' | 'loading' | 'looping' | 'armed' | 'jumping' | 'crossfading';

export interface OtoVisualFrame {
  phase: OtoEnginePhase;
  playing: boolean;
  trackId: string | null;
  currentTime: number;
  duration: number;
  progress: number; // 0..1 around the orbit
  loopCount: number;
  cueLayout: OtoCueLayout | null;
  energyProfile: number[];
  fftBins: number[];
  armedTrack: OtoTrack | null;
  armedPlan: OtoTransitionPlan | null;
  targetCueSec: number | null;
  countdownSec: number | null;
  smartSkipOffer: SmartSkipAnalysis | null;
  crossfadeProgress: number; // 0..1 while crossfading
  lastJumpArc: { fromProgress: number; toProgress: number; atMs: number } | null;
}

interface ActiveDeck {
  track: OtoTrack;
  buffer: AudioBuffer;
  source: AudioBufferSourceNode;
  filter: BiquadFilterNode;
  gain: GainNode;
  startedAtCtxTime: number;
  startOffsetSec: number;
  cueLayout: OtoCueLayout;
  energyProfile: number[];
  loopScheduled: boolean;
}

interface ArmedTransition {
  track: OtoTrack;
  plan: OtoTransitionPlan;
  mode: OtoTransitionMode;
  targetCueSec: number;
  wrapsLoop: boolean;
  smartSkip: SmartSkipAnalysis;
  bufferPromise: Promise<AudioBuffer | null>;
  bufferReady: AudioBuffer | null;
  jumped: boolean;
  executing: boolean;
}

const getAuthHeader = (): Record<string, string> => {
  const token = localStorage.getItem('animatch_session');
  return token ? { Authorization: `Bearer ${token}` } : {};
};

function makeEqualPowerCurve(length: number, fadeIn: boolean): Float32Array<ArrayBuffer> {
  const arr = new Float32Array(new ArrayBuffer(length * 4));
  for (let i = 0; i < length; i++) {
    const x = i / (length - 1);
    arr[i] = fadeIn ? Math.sin(x * Math.PI * 0.5) : Math.cos(x * Math.PI * 0.5);
  }
  return arr;
}

function extractEnergyProfile(buffer: AudioBuffer, bins = 72): number[] {
  const ch = buffer.getChannelData(0);
  const step = Math.max(1, Math.floor(ch.length / bins));
  const raw: number[] = [];
  let peak = 0.0001;
  for (let i = 0; i < bins; i++) {
    const start = i * step;
    const end = Math.min(ch.length, start + step);
    let sumSq = 0;
    const stride = Math.max(1, Math.floor((end - start) / 160));
    let n = 0;
    for (let j = start; j < end; j += stride) {
      const s = ch[j];
      sumSq += s * s;
      n++;
    }
    const rms = Math.sqrt(sumSq / Math.max(1, n));
    raw.push(rms);
    if (rms > peak) peak = rms;
  }
  return raw.map((v) => Number(Math.max(0.08, Math.min(1, v / peak)).toFixed(3)));
}

export class OtoAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private fftData: Uint8Array<ArrayBuffer> = new Uint8Array(new ArrayBuffer(64));

  private bufferCache = new Map<string, AudioBuffer>();
  private energyCache = new Map<string, number[]>();
  private loadingPromises = new Map<string, Promise<AudioBuffer | null>>();

  private activeDeck: ActiveDeck | null = null;
  private fadingDecks = new Set<ActiveDeck>();
  private armed: ArmedTransition | null = null;

  private volume = 0.85;
  private playing = false;
  private pausedTrack: OtoTrack | null = null;
  private pausedOffsetSec = 0;
  private loopCount = 0;
  private phase: OtoEnginePhase = 'idle';
  private crossfadeStartCtxTime = 0;
  private crossfadeDurationSec = 2.6;
  private lastJumpArc: { fromProgress: number; toProgress: number; atMs: number } | null = null;

  private tickTimer: number | null = null;
  private onTrackChange?: (track: OtoTrack, viaTransition: boolean) => void;
  private onError?: (msg: string) => void;

  constructor(callbacks?: {
    onTrackChange?: (track: OtoTrack, viaTransition: boolean) => void;
    onError?: (msg: string) => void;
  }) {
    this.onTrackChange = callbacks?.onTrackChange;
    this.onError = callbacks?.onError;
  }

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new Ctx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.volume;
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 128;
      this.analyser.smoothingTimeConstant = 0.78;
      this.fftData = new Uint8Array(new ArrayBuffer(this.analyser.frequencyBinCount));
      this.masterGain.connect(this.analyser);
      this.analyser.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public setVolume(v: number) {
    this.volume = Math.max(0, Math.min(1, v));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.04);
    }
  }

  public async preloadTrack(track: OtoTrack): Promise<AudioBuffer | null> {
    if (!track.streamUrl && !track.previewUrl) return null;
    const cached = this.bufferCache.get(track.id);
    if (cached) return cached;
    const inflight = this.loadingPromises.get(track.id);
    if (inflight) return inflight;

    const work = (async () => {
      try {
        const ctx = this.ensureContext();
        const url = track.streamUrl || track.previewUrl!;
        const res = await fetch(url, {
          headers: track.streamUrl ? getAuthHeader() : undefined,
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const arrayBuf = await res.arrayBuffer();
        const decoded = await ctx.decodeAudioData(arrayBuf.slice(0));
        // Keep LRU cache bounded to 10 decoded tracks
        if (this.bufferCache.size >= 10) {
          const oldestKey = this.bufferCache.keys().next().value;
          if (oldestKey && oldestKey !== this.activeDeck?.track.id) {
            this.bufferCache.delete(oldestKey);
            this.energyCache.delete(oldestKey);
          }
        }
        this.bufferCache.set(track.id, decoded);
        this.energyCache.set(track.id, extractEnergyProfile(decoded, 72));
        return decoded;
      } catch {
        return null;
      } finally {
        this.loadingPromises.delete(track.id);
      }
    })();

    this.loadingPromises.set(track.id, work);
    return work;
  }

  public async playTrack(track: OtoTrack, resumeFromPaused = false): Promise<boolean> {
    this.ensureContext();
    this.cancelArmed();
    this.phase = 'loading';

    const buffer = await this.preloadTrack(track);
    if (!buffer) {
      this.phase = 'idle';
      this.playing = false;
      this.onError?.(`Không thể nạp audio preview cho "${track.title}". Bạn vẫn có thể nghe qua YouTube.`);
      return false;
    }

    this.stopAllDecks();
    const energy = this.energyCache.get(track.id) ?? extractEnergyProfile(buffer, 72);
    const layout = computeMusicalCuePoints(buffer.duration, track.bpm, energy);
    const startOffset =
      resumeFromPaused && this.pausedTrack?.id === track.id
        ? Math.max(0, Math.min(buffer.duration - 0.5, this.pausedOffsetSec))
        : 0;

    this.activeDeck = this.spawnDeck(track, buffer, energy, layout, startOffset, 0.14);
    this.playing = true;
    this.pausedTrack = track;
    this.pausedOffsetSec = startOffset;
    this.loopCount = 0;
    this.phase = 'looping';
    this.startScheduler();
    this.onTrackChange?.(track, false);
    return true;
  }

  public pause() {
    if (!this.playing || !this.activeDeck) return;
    const pos = this.getDeckPosition(this.activeDeck);
    this.pausedTrack = this.activeDeck.track;
    this.pausedOffsetSec = pos;
    this.cancelArmed();
    this.stopAllDecks();
    this.playing = false;
    this.phase = 'idle';
    this.stopScheduler();
  }

  public async togglePlay(currentTrack: OtoTrack): Promise<boolean> {
    if (this.playing) {
      this.pause();
      return false;
    }
    return this.playTrack(currentTrack, this.pausedTrack?.id === currentTrack.id);
  }

  public seekToProgress(progress01: number) {
    if (!this.activeDeck || !this.playing) return;
    const dur = this.activeDeck.buffer.duration;
    const targetSec = Math.max(0, Math.min(dur - 0.8, progress01 * dur));
    this.microJumpCurrentDeck(targetSec, 0.16);
  }

  /**
   * Arm a smooth phrase-quantized transition to `nextTrack`.
   * - mode === 'wait' (default): current song continues naturally to the next Cue Node, then crossfades.
   * - mode === 'smart-skip': analyzes PCM energy & beat phase; if Cue Node is far away, performs a
   *   beat-aligned micro-crossfade jump to ~1 bar before the cue, then crossfades smoothly!
   */
  public armTransition(nextTrack: OtoTrack, plan: OtoTransitionPlan, mode: OtoTransitionMode = 'wait'): void {
    // If not currently playing, start the chosen track directly!
    if (!this.playing || !this.activeDeck) {
      void this.playTrack(nextTrack, false);
      return;
    }
    if (this.activeDeck.track.id === nextTrack.id) return;

    const deck = this.activeDeck;
    const currentPos = this.getDeckPosition(deck);
    const nextCue = findNextCuePoint(currentPos, deck.cueLayout);
    const smartSkip = findSmartSkipTarget(currentPos, deck.buffer.duration, deck.cueLayout, deck.energyProfile);

    const bufferPromise = this.preloadTrack(nextTrack);
    const armed: ArmedTransition = {
      track: nextTrack,
      plan,
      mode,
      targetCueSec: nextCue.cueSec,
      wrapsLoop: nextCue.wrapsLoop,
      smartSkip,
      bufferPromise,
      bufferReady: this.bufferCache.get(nextTrack.id) ?? null,
      jumped: false,
      executing: false,
    };

    void bufferPromise.then((buf) => {
      if (this.armed === armed) {
        armed.bufferReady = buf;
        if (!buf) {
          this.onError?.(`"${nextTrack.title}" chưa có file preview 30s — giữ mạch phát hiện tại.`);
          this.cancelArmed();
        }
      }
    });

    this.armed = armed;
    this.phase = 'armed';

    if (mode === 'smart-skip' && smartSkip.shouldSkip) {
      this.performSmartSkip(armed);
    }
  }

  /** Trigger Smart Cue Skip on-demand while a transition is already armed in Wait mode. */
  public triggerSmartSkipNow(): boolean {
    if (!this.armed || !this.activeDeck || this.armed.executing || this.armed.jumped) return false;
    const deck = this.activeDeck;
    const currentPos = this.getDeckPosition(deck);
    const fresh = findSmartSkipTarget(currentPos, deck.buffer.duration, deck.cueLayout, deck.energyProfile);
    this.armed.smartSkip = fresh;
    if (!fresh.shouldSkip) return false;
    this.performSmartSkip(this.armed);
    return true;
  }

  public cancelArmed() {
    this.armed = null;
    if (this.playing && this.phase === 'armed') {
      this.phase = 'looping';
    }
  }

  private performSmartSkip(armed: ArmedTransition) {
    if (!this.activeDeck || armed.jumped) return;
    const deck = this.activeDeck;
    const curPos = this.getDeckPosition(deck);
    const dur = deck.buffer.duration;
    const jumpTo = armed.smartSkip.jumpToSec;
    if (jumpTo <= curPos + 0.5 || jumpTo >= armed.targetCueSec - 0.45) return;

    armed.jumped = true;
    this.phase = 'jumping';
    this.lastJumpArc = {
      fromProgress: Math.max(0, Math.min(1, curPos / dur)),
      toProgress: Math.max(0, Math.min(1, jumpTo / dur)),
      atMs: performance.now(),
    };

    // 220ms beat-phase-aligned equal-power micro-crossfade within the SAME track
    this.microJumpCurrentDeck(jumpTo, 0.22);

    window.setTimeout(() => {
      if (this.armed === armed && !armed.executing) {
        this.phase = 'armed';
      }
    }, 260);
  }

  private microJumpCurrentDeck(targetOffsetSec: number, fadeSec: number) {
    if (!this.activeDeck || !this.ctx || !this.masterGain) return;
    const oldDeck = this.activeDeck;
    const now = this.ctx.currentTime;

    const newDeck = this.spawnDeck(
      oldDeck.track,
      oldDeck.buffer,
      oldDeck.energyProfile,
      oldDeck.cueLayout,
      targetOffsetSec,
      fadeSec
    );
    // Fade out old source cleanly with equal-power curve
    oldDeck.gain.gain.cancelScheduledValues(now);
    oldDeck.gain.gain.setValueCurveAtTime(makeEqualPowerCurve(32, false), now, fadeSec);
    this.retireDeckAfter(oldDeck, fadeSec + 0.08);
    this.activeDeck = newDeck;
  }

  private spawnDeck(
    track: OtoTrack,
    buffer: AudioBuffer,
    energyProfile: number[],
    cueLayout: OtoCueLayout,
    startOffsetSec: number,
    fadeInSec: number,
    initialFilterHz = 20,
    initialRate = 1.0
  ): ActiveDeck {
    const ctx = this.ensureContext();
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.setValueAtTime(initialRate, ctx.currentTime);

    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(initialFilterHz, ctx.currentTime);
    filter.Q.setValueAtTime(0.7, ctx.currentTime);

    const gain = ctx.createGain();
    const now = ctx.currentTime;
    if (fadeInSec > 0.02) {
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.setValueCurveAtTime(makeEqualPowerCurve(48, true), now, fadeInSec);
    } else {
      gain.gain.setValueAtTime(1, now);
    }

    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain!);
    source.start(now, Math.max(0, Math.min(buffer.duration - 0.1, startOffsetSec)));

    return {
      track,
      buffer,
      source,
      filter,
      gain,
      startedAtCtxTime: now,
      startOffsetSec,
      cueLayout,
      energyProfile,
      loopScheduled: false,
    };
  }

  private getDeckPosition(deck: ActiveDeck): number {
    if (!this.ctx) return deck.startOffsetSec;
    const elapsed = Math.max(0, this.ctx.currentTime - deck.startedAtCtxTime);
    return Math.min(deck.buffer.duration, deck.startOffsetSec + elapsed);
  }

  private retireDeckAfter(deck: ActiveDeck, delaySec: number) {
    this.fadingDecks.add(deck);
    window.setTimeout(() => {
      try {
        deck.source.stop();
      } catch {}
      try {
        deck.source.disconnect();
        deck.filter.disconnect();
        deck.gain.disconnect();
      } catch {}
      this.fadingDecks.delete(deck);
    }, Math.ceil(delaySec * 1000));
  }

  private stopAllDecks() {
    if (this.activeDeck) {
      try {
        this.activeDeck.source.stop();
        this.activeDeck.source.disconnect();
        this.activeDeck.filter.disconnect();
        this.activeDeck.gain.disconnect();
      } catch {}
      this.activeDeck = null;
    }
    for (const d of this.fadingDecks) {
      try {
        d.source.stop();
        d.source.disconnect();
        d.filter.disconnect();
        d.gain.disconnect();
      } catch {}
    }
    this.fadingDecks.clear();
  }

  private startScheduler() {
    if (this.tickTimer !== null) return;
    this.tickTimer = window.setInterval(() => this.schedulerTick(), 45);
  }

  private stopScheduler() {
    if (this.tickTimer !== null) {
      window.clearInterval(this.tickTimer);
      this.tickTimer = null;
    }
  }

  private schedulerTick() {
    if (!this.playing || !this.activeDeck || !this.ctx) return;
    const deck = this.activeDeck;
    const pos = this.getDeckPosition(deck);

    // 1. Check Armed Transition Cue Point
    if (this.armed && !this.armed.executing) {
      const armed = this.armed;
      const reachedCue = !armed.wrapsLoop && pos >= armed.targetCueSec - 0.09;
      const reachedWrapBoundary = armed.wrapsLoop && pos >= deck.cueLayout.loopEndSec - 0.12;

      if (reachedCue && armed.bufferReady) {
        this.executeDjCrossfade(armed, armed.bufferReady);
        return;
      }
      // If cue wraps across loop boundary, perform seamless loop wrap first, then catch targetCue on next loop!
      if (reachedWrapBoundary && !deck.loopScheduled) {
        armed.wrapsLoop = false;
        this.executeSeamlessLoopWrap(deck);
        return;
      }
    }

    // 2. Default Infinite Seamless Loop Wrap (1.5s Equal-Power Loop Crossfade)
    if (!deck.loopScheduled && pos >= deck.cueLayout.loopEndSec - 0.12) {
      this.executeSeamlessLoopWrap(deck);
    }
  }

  private executeSeamlessLoopWrap(deck: ActiveDeck) {
    if (!this.ctx) return;
    deck.loopScheduled = true;
    const wrapFadeSec = Math.min(1.5, Math.max(0.8, deck.buffer.duration - deck.cueLayout.loopEndSec - 0.25));
    const now = this.ctx.currentTime;

    const nextLoopDeck = this.spawnDeck(
      deck.track,
      deck.buffer,
      deck.energyProfile,
      deck.cueLayout,
      deck.cueLayout.loopStartSec,
      wrapFadeSec
    );

    deck.gain.gain.cancelScheduledValues(now);
    deck.gain.gain.setValueCurveAtTime(makeEqualPowerCurve(48, false), now, wrapFadeSec);
    this.retireDeckAfter(deck, wrapFadeSec + 0.1);
    this.activeDeck = nextLoopDeck;
    this.loopCount += 1;
  }

  private executeDjCrossfade(armed: ArmedTransition, incomingBuffer: AudioBuffer) {
    if (!this.activeDeck || !this.ctx) return;
    armed.executing = true;
    const outgoing = this.activeDeck;
    const now = this.ctx.currentTime;

    const remainingOut = Math.max(1.2, outgoing.buffer.duration - this.getDeckPosition(outgoing) - 0.12);
    const fadeSec = Math.min(armed.plan.crossfadeSec, remainingOut);

    const incomingEnergy = this.energyCache.get(armed.track.id) ?? extractEnergyProfile(incomingBuffer, 72);
    const incomingLayout = computeMusicalCuePoints(incomingBuffer.duration, armed.track.bpm, incomingEnergy);

    // Spawn incoming deck with Bass-Swap High-Pass Filter (280Hz -> 20Hz) & Micro Tempo Nudge -> 1.0
    const incoming = this.spawnDeck(
      armed.track,
      incomingBuffer,
      incomingEnergy,
      incomingLayout,
      incomingLayout.loopStartSec,
      fadeSec,
      280,
      armed.plan.tempoNudgeRate
    );

    // Incoming Bass-Swap release: hold highpass briefly, then smoothly open full bass at midpoint
    incoming.filter.frequency.setValueAtTime(280, now);
    incoming.filter.frequency.exponentialRampToValueAtTime(220, now + fadeSec * 0.32);
    incoming.filter.frequency.exponentialRampToValueAtTime(20, now + fadeSec * 0.85);

    // Incoming Tempo Nudge smooth ramp back to natural 1.0x speed
    if (Math.abs(armed.plan.tempoNudgeRate - 1.0) > 0.002) {
      incoming.source.playbackRate.setValueAtTime(armed.plan.tempoNudgeRate, now);
      incoming.source.playbackRate.linearRampToValueAtTime(1.0, now + fadeSec);
    }

    // Outgoing Bass-Swap exit: gently lift out old bass (24Hz -> 420Hz) + Equal-Power fade out
    outgoing.filter.frequency.cancelScheduledValues(now);
    outgoing.filter.frequency.setValueAtTime(24, now);
    outgoing.filter.frequency.exponentialRampToValueAtTime(420, now + fadeSec * 0.9);
    outgoing.gain.gain.cancelScheduledValues(now);
    outgoing.gain.gain.setValueCurveAtTime(makeEqualPowerCurve(64, false), now, fadeSec);

    this.retireDeckAfter(outgoing, fadeSec + 0.15);
    this.activeDeck = incoming;
    this.pausedTrack = armed.track;
    this.loopCount = 0;
    this.phase = 'crossfading';
    this.crossfadeStartCtxTime = now;
    this.crossfadeDurationSec = fadeSec;
    this.armed = null;

    this.onTrackChange?.(armed.track, true);

    window.setTimeout(() => {
      if (this.phase === 'crossfading' && this.activeDeck === incoming) {
        this.phase = this.armed ? 'armed' : 'looping';
      }
    }, Math.ceil(fadeSec * 1000));
  }

  public getVisualFrame(): OtoVisualFrame {
    const deck = this.activeDeck;
    const duration = deck ? deck.buffer.duration : 30;
    const currentTime = deck && this.playing ? this.getDeckPosition(deck) : this.pausedOffsetSec;
    const progress = duration > 0 ? Math.max(0, Math.min(1, currentTime / duration)) : 0;

    let fftBins: number[] = [];
    if (this.analyser && this.playing) {
      this.analyser.getByteFrequencyData(this.fftData);
      fftBins = Array.from(this.fftData.slice(0, 48), (b) => Number((b / 255).toFixed(3)));
    } else {
      fftBins = new Array(48).fill(0);
    }

    let countdownSec: number | null = null;
    let smartSkipOffer: SmartSkipAnalysis | null = null;
    if (this.armed && deck) {
      const rem = this.armed.wrapsLoop
        ? Math.max(0, deck.cueLayout.loopEndSec - currentTime + (this.armed.targetCueSec - deck.cueLayout.loopStartSec))
        : Math.max(0, this.armed.targetCueSec - currentTime);
      countdownSec = Number(rem.toFixed(1));
      if (!this.armed.jumped && !this.armed.executing) {
        const check = findSmartSkipTarget(currentTime, duration, deck.cueLayout, deck.energyProfile);
        if (check.shouldSkip) smartSkipOffer = check;
      }
    }

    let crossfadeProgress = 0;
    if (this.phase === 'crossfading' && this.ctx) {
      crossfadeProgress = Math.max(
        0,
        Math.min(1, (this.ctx.currentTime - this.crossfadeStartCtxTime) / Math.max(0.2, this.crossfadeDurationSec))
      );
    }

    const activeJumpArc =
      this.lastJumpArc && performance.now() - this.lastJumpArc.atMs < 1400 ? this.lastJumpArc : null;

    return {
      phase: this.phase,
      playing: this.playing,
      trackId: deck?.track.id ?? this.pausedTrack?.id ?? null,
      currentTime,
      duration,
      progress,
      loopCount: this.loopCount,
      cueLayout: deck?.cueLayout ?? null,
      energyProfile: deck?.energyProfile ?? [],
      fftBins,
      armedTrack: this.armed?.track ?? null,
      armedPlan: this.armed?.plan ?? null,
      targetCueSec: this.armed?.targetCueSec ?? null,
      countdownSec,
      smartSkipOffer,
      crossfadeProgress,
      lastJumpArc: activeJumpArc,
    };
  }

  public dispose() {
    this.stopScheduler();
    this.stopAllDecks();
    this.armed = null;
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    this.bufferCache.clear();
    this.energyCache.clear();
  }
}
