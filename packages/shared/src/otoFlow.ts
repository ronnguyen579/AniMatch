import type { OtoTrack } from './index.js';

export interface OtoTransitionPlan {
  score: number;
  bpmDelta: number;
  harmonicMatch: boolean;
  harmonicLabel: string;
  crossfadeSec: number;
  /** Initial playbackRate applied to incoming deck before ramping smoothly back to 1.0 */
  tempoNudgeRate: number;
  reason: string;
}

export interface OtoBranchSatellite {
  kind: 'same' | 'lift' | 'drift';
  label: string;
  subtitle: string;
  track: OtoTrack;
  plan: OtoTransitionPlan;
}

export interface OtoCueLayout {
  barSec: number;
  phraseSec: number;
  loopStartSec: number;
  loopEndSec: number;
  cuePoints: number[];
}

export interface SmartSkipAnalysis {
  shouldSkip: boolean;
  jumpToSec: number;
  targetCueSec: number;
  savedSec: number;
  energySimilarity: number;
  reason: string;
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

export function parseBpmFromFeel(bpmFeel?: string | null): number {
  if (!bpmFeel) return 108;
  const m = String(bpmFeel).match(/(\d{2,3})\s*BPM/i);
  if (m?.[1]) {
    const n = Number(m[1]);
    if (Number.isFinite(n) && n >= 55 && n <= 210) return n;
  }
  const lower = String(bpmFeel).toLowerCase();
  if (lower.includes('slow') || lower.includes('ambient') || lower.includes('ballad')) return 82;
  if (lower.includes('fast') || lower.includes('rock') || lower.includes('upbeat')) return 134;
  return 108;
}

function parseCamelot(key?: string): { num: number; letter: 'A' | 'B' } | null {
  if (!key) return null;
  const m = key.trim().toUpperCase().match(/^(\d{1,2})([AB])$/);
  if (!m) return null;
  const num = Number(m[1]);
  if (num < 1 || num > 12) return null;
  return { num, letter: m[2] as 'A' | 'B' };
}

/** Real Camelot Wheel harmonic compatibility score in [0..1]. */
export function camelotCompatibility(keyA?: string, keyB?: string): { score: number; label: string; match: boolean } {
  const a = parseCamelot(keyA);
  const b = parseCamelot(keyB);
  if (!a || !b) return { score: 0.62, label: 'Open Harmony', match: false };
  const rawDiff = Math.abs(a.num - b.num);
  const wheelDist = Math.min(rawDiff, 12 - rawDiff);

  if (wheelDist === 0 && a.letter === b.letter) {
    return { score: 1.0, label: `Perfect Key (${keyA})`, match: true };
  }
  if (wheelDist === 1 && a.letter === b.letter) {
    return { score: 0.94, label: `Adjacent Key (${keyA} → ${keyB})`, match: true };
  }
  if (wheelDist === 0 && a.letter !== b.letter) {
    return { score: 0.9, label: `Relative Key (${keyA} ↔ ${keyB})`, match: true };
  }
  if (wheelDist === 2 && a.letter === b.letter) {
    return { score: 0.68, label: `Energy Lift Key (${keyA} → ${keyB})`, match: false };
  }
  return { score: 0.35, label: `Key Shift (${keyA} → ${keyB})`, match: false };
}

/** BPM proximity supporting half-time & double-time phrasing (e.g. 88 BPM <-> 176 BPM). */
export function bpmCompatibility(bpmA: number, bpmB: number): {
  score: number;
  delta: number;
  nudgeRate: number;
} {
  const a = clamp(bpmA || 108, 55, 210);
  const b = clamp(bpmB || 108, 55, 210);
  const candidates = [b, b * 2, b * 0.5];
  let bestTarget = b;
  let bestDelta = Math.abs(a - b);
  for (const c of candidates) {
    const d = Math.abs(a - c);
    if (d < bestDelta) {
      bestDelta = d;
      bestTarget = c;
    }
  }
  const score = clamp(1 - bestDelta / 36, 0.15, 1);
  // Subtle micro-tempo nudge (capped strictly to ±6% so pitch stays completely natural)
  const rawRatio = a / bestTarget;
  const nudgeRate = bestDelta <= 12 ? clamp(rawRatio, 0.94, 1.06) : 1.0;
  return {
    score,
    delta: Math.round(bestDelta),
    nudgeRate: Number(nudgeRate.toFixed(3)),
  };
}

export function computeTransitionPlan(from: OtoTrack, to: OtoTrack): OtoTransitionPlan {
  const bpmA = from.bpm || parseBpmFromFeel(from.bpmFeel);
  const bpmB = to.bpm || parseBpmFromFeel(to.bpmFeel);
  const bpm = bpmCompatibility(bpmA, bpmB);
  const harm = camelotCompatibility(from.camelotKey, to.camelotKey);

  const moodSetA = new Set(from.moods.map((m) => m.toLowerCase()));
  const sharedMoods = to.moods.filter((m) => moodSetA.has(m.toLowerCase()));
  const moodOverlap = Math.min(1, sharedMoods.length / 2);

  const genreSetA = new Set(from.musicGenres.map((g) => g.toLowerCase()));
  const sharedGenres = to.musicGenres.filter((g) => genreSetA.has(g.toLowerCase()));
  const genreOverlap = Math.min(1, sharedGenres.length / 1.5);

  const energyA = from.energy ?? 0.55;
  const energyB = to.energy ?? 0.55;
  const energySmooth = 1 - Math.abs(energyA - energyB);

  const score = clamp(
    Math.round((0.36 * bpm.score + 0.28 * harm.score + 0.18 * moodOverlap + 0.1 * genreOverlap + 0.08 * energySmooth) * 100),
    48,
    99
  );

  // Smooth tracks with close BPM & matching harmony deserve a longer, lush 3.2s crossfade;
  // larger shifts use a tighter 2.2s bass-swap crossfade.
  const crossfadeSec = bpm.delta <= 8 && harm.match ? 3.2 : bpm.delta <= 16 ? 2.6 : 2.1;

  const reasonParts: string[] = [];
  if (harm.match) reasonParts.push(harm.label);
  if (bpm.delta <= 10) reasonParts.push(`Δ${bpm.delta} BPM mượt`);
  if (sharedMoods.length > 0) reasonParts.push(`chung mood ${sharedMoods[0]}`);
  const reason = reasonParts.length ? reasonParts.join(' · ') : `Chuyển mạch ${to.musicGenres[0]} (${bpmB} BPM)`;

  return {
    score,
    bpmDelta: bpm.delta,
    harmonicMatch: harm.match,
    harmonicLabel: harm.label,
    crossfadeSec,
    tempoNudgeRate: bpm.nudgeRate,
    reason,
  };
}

/**
 * Pick 3 branching transition satellites around the Sonic Orbit:
 * 1) Same Orbit (smoothest harmonic/BPM/mood continuation)
 * 2) Lift Energy ↑ (higher energy/BPM while keeping Vibe DNA)
 * 3) Deep Drift ↓ (calmer, dreamier or nostalgic drift)
 */
export function pickOrbitSatellites(
  current: OtoTrack,
  pool: OtoTrack[],
  recentIds: Set<string> = new Set()
): OtoBranchSatellite[] {
  const candidates = pool.filter((t) => t.id !== current.id);
  if (candidates.length === 0) return [];

  const curBpm = current.bpm || parseBpmFromFeel(current.bpmFeel);
  const curEnergy = current.energy ?? 0.55;

  const scored = candidates.map((track) => {
    const plan = computeTransitionPlan(current, track);
    const hasAudio = Boolean(track.previewUrl || track.streamUrl);
    const audioBoost = hasAudio ? 5 : 0;
    const recentPenalty = recentIds.has(track.id) ? -18 : 0;
    const energy = track.energy ?? 0.55;
    const bpm = track.bpm || parseBpmFromFeel(track.bpmFeel);
    return { track, plan, audioBoost, recentPenalty, energy, bpm };
  });

  const used = new Set<string>();
  const pickBest = (ranker: (x: (typeof scored)[number]) => number) => {
    const best = [...scored]
      .filter((x) => !used.has(x.track.id))
      .sort((a, b) => ranker(b) - ranker(a))[0];
    if (best) used.add(best.track.id);
    return best ?? null;
  };

  const same = pickBest(
    (x) => x.plan.score * 0.65 + x.track.matchScore * 0.35 + x.audioBoost + x.recentPenalty
  );

  const lift = pickBest((x) => {
    const energyLift = clamp((x.energy - curEnergy) * 55, -20, 32);
    const bpmLift = x.bpm > curBpm ? Math.min(18, (x.bpm - curBpm) * 0.6) : -10;
    return x.plan.score * 0.42 + x.track.matchScore * 0.32 + energyLift + bpmLift + x.audioBoost + x.recentPenalty;
  });

  const drift = pickBest((x) => {
    const energyDrop = clamp((curEnergy - x.energy) * 55, -20, 32);
    const bpmDrop = x.bpm < curBpm ? Math.min(18, (curBpm - x.bpm) * 0.6) : -8;
    return x.plan.score * 0.42 + x.track.matchScore * 0.32 + energyDrop + bpmDrop + x.audioBoost + x.recentPenalty;
  });

  const result: OtoBranchSatellite[] = [];
  if (same) {
    result.push({
      kind: 'same',
      label: 'Giữ mạch · Same Orbit',
      subtitle: 'Chuyển êm nhất theo BPM & hòa âm',
      track: same.track,
      plan: same.plan,
    });
  }
  if (lift) {
    result.push({
      kind: 'lift',
      label: 'Đẩy nhịp · Lift Energy ↑',
      subtitle: 'Tăng năng lượng nhưng vẫn khớp Anime DNA',
      track: lift.track,
      plan: lift.plan,
    });
  }
  if (drift) {
    result.push({
      kind: 'drift',
      label: 'Trầm lắng · Deep Drift ↓',
      subtitle: 'Chậm lại, sâu lắng & hoài niệm hơn',
      track: drift.track,
      plan: drift.plan,
    });
  }
  return result;
}

/**
 * Compute exact musical phrase cue points & seamless loop boundaries for a track.
 * Optionally refines each cue point by ±0.35s toward the nearest local RMS valley
 * in the real PCM energy envelope so transitions land on clean musical breath points.
 */
export function computeMusicalCuePoints(
  durationSec: number,
  bpm: number,
  energyProfile?: number[]
): OtoCueLayout {
  const dur = Math.max(8, Number.isFinite(durationSec) ? durationSec : 30);
  const safeBpm = clamp(bpm || 108, 60, 200);
  const barSec = (4 * 60) / safeBpm;
  // Choose 2-bar or 4-bar phrase so a 30s preview gets 3–5 clean transition cue nodes around the circle
  const phraseSec = barSec * 4 <= dur * 0.36 ? barSec * 4 : barSec * 2;

  const loopStartSec = Number(Math.min(barSec, Math.max(0.8, dur * 0.04)).toFixed(2));
  const rawLoopEnd = dur - Math.max(2.1, Math.min(3.2, barSec * 1.1));
  const barsInLoop = Math.max(2, Math.floor((rawLoopEnd - loopStartSec) / barSec));
  const loopEndSec = Number(clamp(loopStartSec + barsInLoop * barSec, dur * 0.68, dur - 1.8).toFixed(2));

  const refineWithEnergy = (t: number): number => {
    if (!energyProfile || energyProfile.length < 16) return Number(t.toFixed(2));
    const n = energyProfile.length;
    const centerIdx = Math.round((t / dur) * (n - 1));
    const windowBins = Math.max(1, Math.round((0.35 / dur) * n));
    let bestIdx = centerIdx;
    let lowest = Infinity;
    for (let i = Math.max(1, centerIdx - windowBins); i <= Math.min(n - 2, centerIdx + windowBins); i++) {
      if (energyProfile[i] < lowest) {
        lowest = energyProfile[i];
        bestIdx = i;
      }
    }
    return Number(((bestIdx / (n - 1)) * dur).toFixed(2));
  };

  const cuePoints: number[] = [];
  for (let t = loopStartSec + phraseSec; t <= loopEndSec + 0.15; t += phraseSec) {
    if (t >= 3.0 && t <= dur - 2.2) {
      cuePoints.push(refineWithEnergy(t));
    }
  }
  if (cuePoints.length === 0) {
    cuePoints.push(Number((dur * 0.5).toFixed(2)), Number((dur - 2.6).toFixed(2)));
  }

  return {
    barSec: Number(barSec.toFixed(3)),
    phraseSec: Number(phraseSec.toFixed(3)),
    loopStartSec,
    loopEndSec,
    cuePoints,
  };
}

/**
 * Find the next upcoming Cue Point after `currentTimeSec` (wrapping through the loop if needed).
 */
export function findNextCuePoint(currentTimeSec: number, layout: OtoCueLayout): { cueSec: number; waitSec: number; wrapsLoop: boolean } {
  for (const cue of layout.cuePoints) {
    if (cue > currentTimeSec + 0.35) {
      return { cueSec: cue, waitSec: Number((cue - currentTimeSec).toFixed(2)), wrapsLoop: false };
    }
  }
  // If past the last cue before loopEnd, transition right at loopEnd (seamless outro cue!)
  if (layout.loopEndSec > currentTimeSec + 0.25) {
    return {
      cueSec: layout.loopEndSec,
      waitSec: Number((layout.loopEndSec - currentTimeSec).toFixed(2)),
      wrapsLoop: false,
    };
  }
  const firstCue = layout.cuePoints[0] ?? layout.loopStartSec + layout.barSec;
  const waitSec = Math.max(0.4, (layout.loopEndSec - currentTimeSec) + (firstCue - layout.loopStartSec));
  return { cueSec: firstCue, waitSec: Number(waitSec.toFixed(2)), wrapsLoop: true };
}

/**
 * Analyze whether we can smoothly skip forward (beat-phase aligned micro-crossfade)
 * to ~1 bar right before the upcoming transition cue point when waiting would take too long.
 */
export function findSmartSkipTarget(
  currentTimeSec: number,
  durationSec: number,
  layout: OtoCueLayout,
  energyProfile?: number[]
): SmartSkipAnalysis {
  const { cueSec, waitSec, wrapsLoop } = findNextCuePoint(currentTimeSec, layout);
  const leadInSec = Math.min(layout.barSec, 2.2);

  // If we're already within ~1 bar + 0.8s of the cue point, no need to skip — let it play naturally!
  if (wrapsLoop || waitSec <= leadInSec + 0.9) {
    return {
      shouldSkip: false,
      jumpToSec: currentTimeSec,
      targetCueSec: cueSec,
      savedSec: 0,
      energySimilarity: 1,
      reason: 'Đã ở rất sát điểm giao nhịp — chạy thẳng vào crossfade.',
    };
  }

  // Pick a beat-phase-aligned jump timestamp roughly 1 bar before `cueSec`
  const idealJump = cueSec - leadInSec;
  const beatSec = layout.barSec / 4;
  // Align jump delta to an integer multiple of beats so rhythm phase stays unbroken!
  const beatsToAdvance = Math.max(2, Math.floor((idealJump - currentTimeSec) / beatSec));
  let jumpToSec = currentTimeSec + beatsToAdvance * beatSec;

  // Fine-tune within ±2 beats to pick the beat whose real PCM energy matches currentTimeSec closest!
  let bestSimilarity = 0.86;
  if (energyProfile && energyProfile.length >= 16 && durationSec > 0) {
    const sampleEnergy = (sec: number) => {
      const idx = clamp(Math.round((sec / durationSec) * (energyProfile.length - 1)), 0, energyProfile.length - 1);
      return energyProfile[idx];
    };
    const curE = sampleEnergy(currentTimeSec);
    let bestDiff = Infinity;
    for (let offsetBeats = -2; offsetBeats <= 2; offsetBeats++) {
      const cand = currentTimeSec + (beatsToAdvance + offsetBeats) * beatSec;
      if (cand <= currentTimeSec + 1.0 || cand >= cueSec - 0.75) continue;
      const diff = Math.abs(sampleEnergy(cand) - curE);
      if (diff < bestDiff) {
        bestDiff = diff;
        jumpToSec = cand;
        bestSimilarity = clamp(1 - diff, 0.5, 0.99);
      }
    }
  }

  const savedSec = Number(Math.max(0, jumpToSec - currentTimeSec).toFixed(2));
  return {
    shouldSkip: savedSec >= 1.0,
    jumpToSec: Number(jumpToSec.toFixed(2)),
    targetCueSec: cueSec,
    savedSec,
    energySimilarity: Number(bestSimilarity.toFixed(2)),
    reason: `Tìm thấy điểm nhảy cùng phách (${Math.round(bestSimilarity * 100)}% khớp năng lượng), rút ngắn ${savedSec.toFixed(1)}s tới ngay trước điểm giao.`,
  };
}
