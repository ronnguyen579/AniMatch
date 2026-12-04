import { useSyncExternalStore } from 'react';

export type ApiProgressSnapshot = {
  visible: boolean;
  active: boolean;
  percent: number;
  gerund: string;
  activeCount: number;
};

const GERUND_RULES: Array<[RegExp, string]> = [
  [/^\/api\/musubi\/oto/, 'Attuning'],
  [/^\/api\/musubi\/tabi/, 'Tracing'],
  [/^\/api\/musubi\/(yomi|play)/, 'Weaving'],
  [/^\/api\/musubi/, 'Weaving'],
  [/^\/api\/(recommendations|library\/pick-tonight)/, 'Curating'],
  [/^\/api\/(vibe|profile|feedback)/, 'Calibrating'],
  [/^\/api\/(franchise|anime\/\d+\/media)/, 'Tracing'],
  [/^\/api\/(anime|options|library|watchlist)/, 'Cataloging'],
];

export function resolveConceptGerund(path: string): string {
  for (const [pattern, gerund] of GERUND_RULES) {
    if (pattern.test(path)) return gerund;
  }
  return 'Curating';
}

let activeCount = 0;
let batchTotal = 0;
let batchCompleted = 0;
let waveStartMs = 0;
let currentGerund = 'Curating';
let currentPercent = 0;
let isVisible = false;

let tickTimer: number | null = null;
let hideTimer: number | null = null;

let snapshot: ApiProgressSnapshot = {
  visible: false,
  active: false,
  percent: 0,
  gerund: 'Curating',
  activeCount: 0,
};

const listeners = new Set<() => void>();

function emit() {
  snapshot = {
    visible: isVisible,
    active: activeCount > 0,
    percent: currentPercent,
    gerund: currentGerund,
    activeCount,
  };
  for (const listener of listeners) {
    listener();
  }
}

function stopTick() {
  if (tickTimer !== null) {
    window.clearInterval(tickTimer);
    tickTimer = null;
  }
}

function clearHideTimer() {
  if (hideTimer !== null) {
    window.clearTimeout(hideTimer);
    hideTimer = null;
  }
}

function computeNextPercent(): number {
  if (activeCount <= 0) return 100;
  const elapsed = Math.max(0, Date.now() - waveStartMs);
  const asymptotic = 92 * (1 - Math.exp(-elapsed / 1200));
  const ratioBoost = batchTotal > 0 ? (batchCompleted / batchTotal) * 30 : 0;
  const target = Math.min(94, Math.max(8, Math.round(asymptotic * 0.78 + ratioBoost)));
  return Math.max(currentPercent, target);
}

function startTick() {
  if (tickTimer !== null) return;
  tickTimer = window.setInterval(() => {
    if (activeCount <= 0) {
      stopTick();
      return;
    }
    const next = computeNextPercent();
    if (next !== currentPercent) {
      currentPercent = next;
      emit();
    }
  }, 80);
}

export function beginApiTask(path: string): () => void {
  clearHideTimer();
  if (activeCount === 0) {
    batchTotal = 0;
    batchCompleted = 0;
    waveStartMs = Date.now();
    currentPercent = 8;
  }
  activeCount += 1;
  batchTotal += 1;
  currentGerund = resolveConceptGerund(path);
  isVisible = true;
  emit();
  startTick();

  let settled = false;
  return () => {
    if (settled) return;
    settled = true;
    activeCount = Math.max(0, activeCount - 1);
    batchCompleted = Math.min(batchTotal, batchCompleted + 1);

    if (activeCount === 0) {
      stopTick();
      currentPercent = 100;
      emit();
      hideTimer = window.setTimeout(() => {
        if (activeCount === 0) {
          isVisible = false;
          currentPercent = 0;
          batchTotal = 0;
          batchCompleted = 0;
          emit();
        }
      }, 340);
    } else {
      currentPercent = computeNextPercent();
      emit();
    }
  };
}

export async function trackApiCall<T>(path: string, work: () => Promise<T>): Promise<T> {
  const done = beginApiTask(path);
  try {
    return await work();
  } finally {
    done();
  }
}

export function subscribeApiProgress(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getApiProgressSnapshot(): ApiProgressSnapshot {
  return snapshot;
}

export function useApiProgress(): ApiProgressSnapshot {
  return useSyncExternalStore(subscribeApiProgress, getApiProgressSnapshot, getApiProgressSnapshot);
}
