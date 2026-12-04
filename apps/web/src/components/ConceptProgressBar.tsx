import React from 'react';
import { useApiProgress } from '../lib/apiProgress';

export function GlobalApiProgressBar() {
  const { visible, active, percent, gerund } = useApiProgress();

  if (!visible) return null;

  return (
    <div
      className={`api-progress-shell ${active ? 'is-active' : 'is-complete'}`}
      role="progressbar"
      aria-label={`${gerund} ${percent}%`}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
    >
      <div className="api-progress-track">
        <div className="api-progress-fill" style={{ width: `${percent}%` }} />
      </div>
      <div className="api-progress-hud" aria-live="polite">
        <span className="api-progress-dot" />
        <span className="api-progress-verb">{gerund}…</span>
        <span className="api-progress-pct">{percent}%</span>
      </div>
    </div>
  );
}

type InlineConceptProgressProps = {
  gerund?: string;
  caption?: string;
  compact?: boolean;
};

export function InlineConceptProgress({ gerund = 'Curating', caption, compact = false }: InlineConceptProgressProps) {
  const progress = useApiProgress();
  const displayPercent = progress.visible ? progress.percent : 12;
  const displayGerund = progress.visible && !gerund ? progress.gerund : gerund;

  return (
    <div
      className={`concept-progress ${compact ? 'is-compact' : ''}`}
      role="progressbar"
      aria-label={`${displayGerund} ${displayPercent}%`}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={displayPercent}
    >
      <div className="concept-progress-head">
        <span className="concept-progress-verb">{displayGerund}…</span>
        <span className="concept-progress-pct">{displayPercent}%</span>
      </div>
      <div className="concept-progress-track">
        <div className="concept-progress-fill" style={{ width: `${displayPercent}%` }} />
      </div>
      {caption && <p className="concept-progress-caption">{caption}</p>}
    </div>
  );
}
