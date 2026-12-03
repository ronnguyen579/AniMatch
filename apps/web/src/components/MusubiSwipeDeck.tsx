import React, { useCallback, useEffect, useRef } from 'react';
import { animate, motion, useMotionValue, useTransform, type PanInfo } from 'motion/react';
import type { YomiRadarAxis } from '@animatch/shared';

export const MUSUBI_EASE_OUT_EXPO: [number, number, number, number] = [0.22, 1, 0.36, 1];

export type SwipeDirection = 'left' | 'right' | 'up';

/** Stop pointer drag propagation on interactive elements inside a draggable card (buttons, links, iframes, scrollers). */
export const stopSwipeDrag = {
  onPointerDown: (e: React.PointerEvent) => {
    e.stopPropagation();
  },
};

/** 0ms optimistic radar update so Musubi domain radars respond immediately on every swipe. */
export function applyOptimisticRadarAxes(
  axes: YomiRadarAxis[],
  tags: string[],
  delta: number,
  limit = 8
): YomiRadarAxis[] {
  const map = new Map<string, YomiRadarAxis>();
  for (const a of axes) map.set(a.name, { ...a });
  for (const raw of tags) {
    const name = raw.trim();
    if (!name) continue;
    const prev = map.get(name) ?? { name, score: 0, count: 0 };
    map.set(name, {
      name,
      score: Number((prev.score + delta).toFixed(2)),
      count: prev.count + (delta > 0 ? 1 : 0),
    });
  }
  return [...map.values()]
    .filter((a) => a.score > 0.05)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

export interface UseMusubiSwipeOptions<T> {
  item: T | undefined;
  itemKey: string | number | undefined;
  disabled?: boolean;
  onSwipe: (item: T, direction: SwipeDirection) => void | Promise<void>;
  onSwipeDown?: (item: T) => void;
}

/** Shared AniMatch-grade drag physics, directional stamps, back-card peek, and keyboard shortcuts for all 4 Musubi domains. */
export function useMusubiSwipe<T>({
  item,
  itemKey,
  disabled = false,
  onSwipe,
  onSwipeDown,
}: UseMusubiSwipeOptions<T>) {
  const locked = useRef(false);

  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const rotate = useTransform(x, [-280, 0, 280], [-12, 0, 12]);
  const cardOpacity = useTransform(x, [-460, -240, 0, 240, 460], [0.22, 1, 1, 1, 0.22]);
  const rightStampOpacity = useTransform(x, [22, 102], [0, 1]);
  const leftStampOpacity = useTransform(x, [-22, -102], [0, 1]);
  const upStampOpacity = useTransform(y, [-24, -102], [0, 1]);
  const downStampOpacity = useTransform(y, [28, 102], [0, 1]);
  const dragProgress = useTransform([x, y], ([latestX, latestY]: number[]) =>
    Math.min(1, Math.hypot(latestX, latestY) / 160)
  );
  const backCardScale = useTransform(dragProgress, [0, 1], [0.965, 1]);
  const backCardOpacity = useTransform(dragProgress, [0, 1], [0.42, 0.86]);

  useEffect(() => {
    x.set(0);
    y.set(0);
    locked.current = false;
  }, [itemKey, x, y]);

  const snapBack = useCallback(() => {
    animate(x, 0, { type: 'spring', stiffness: 520, damping: 34 });
    animate(y, 0, { type: 'spring', stiffness: 520, damping: 34 });
  }, [x, y]);

  const commit = useCallback(
    async (direction: SwipeDirection) => {
      if (!item || locked.current || disabled) return;
      locked.current = true;
      const committed = item;
      const tx = direction === 'right' ? 460 : direction === 'left' ? -460 : 0;
      const ty = direction === 'up' ? -420 : 28;
      await Promise.all([
        animate(x, tx, { duration: 0.145, ease: MUSUBI_EASE_OUT_EXPO }).finished,
        animate(y, ty, { duration: 0.145, ease: MUSUBI_EASE_OUT_EXPO }).finished,
      ]);
      void onSwipe(committed, direction);
      x.set(0);
      y.set(0);
      locked.current = false;
    },
    [disabled, item, onSwipe, x, y]
  );

  const handleDragEnd = useCallback(
    (_e: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
      if (locked.current || !item || disabled) return;
      const { offset, velocity } = info;
      const absX = Math.abs(offset.x);
      const absY = Math.abs(offset.y);
      const swipeRight = (offset.x > 92 || velocity.x > 500) && absX > absY * 0.95;
      const swipeLeft = (offset.x < -92 || velocity.x < -500) && absX > absY * 0.95;
      const swipeUp = (offset.y < -100 || velocity.y < -500) && absY > absX;
      const swipeDown = Boolean(onSwipeDown) && (offset.y > 95 || velocity.y > 500) && absY > absX;

      if (swipeRight) void commit('right');
      else if (swipeLeft) void commit('left');
      else if (swipeUp) void commit('up');
      else if (swipeDown && onSwipeDown) {
        snapBack();
        onSwipeDown(item);
      } else {
        snapBack();
      }
    },
    [commit, disabled, item, onSwipeDown, snapBack]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        disabled ||
        !item ||
        e.repeat ||
        e.metaKey ||
        e.ctrlKey ||
        e.altKey ||
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement ||
        (e.target instanceof HTMLElement && e.target.isContentEditable)
      ) {
        return;
      }
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        void commit('left');
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        void commit('right');
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        void commit('up');
      } else if (e.key === 'ArrowDown' && onSwipeDown) {
        e.preventDefault();
        onSwipeDown(item);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [commit, disabled, item, onSwipeDown]);

  return {
    x,
    y,
    rotate,
    cardOpacity,
    rightStampOpacity,
    leftStampOpacity,
    upStampOpacity,
    downStampOpacity,
    backCardScale,
    backCardOpacity,
    commit,
    handleDragEnd,
  };
}

export function MusubiSwipeCardStack({
  cardKey,
  className,
  ariaLabel,
  disabled = false,
  swipe,
  stamps,
  backCard,
  children,
}: {
  cardKey: string | number;
  className: string;
  ariaLabel: string;
  disabled?: boolean;
  swipe: ReturnType<typeof useMusubiSwipe<any>>;
  stamps: { right: string; left: string; up: string; down?: string };
  backCard?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="musubi-card-stack">
      {backCard && (
        <motion.div
          className="musubi-stack-back"
          aria-hidden="true"
          style={{ scale: swipe.backCardScale, opacity: swipe.backCardOpacity }}
        >
          {backCard}
        </motion.div>
      )}
      <motion.div
        key={cardKey}
        className={className + ' musubi-draggable-card'}
        role="group"
        aria-label={ariaLabel}
        drag={!disabled}
        dragElastic={0.82}
        dragMomentum={false}
        onDragEnd={swipe.handleDragEnd}
        initial={{ scale: 0.975, opacity: 0.78 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 0.16, ease: MUSUBI_EASE_OUT_EXPO }}
        style={{
          x: swipe.x,
          y: swipe.y,
          rotate: swipe.rotate,
          opacity: swipe.cardOpacity,
          touchAction: 'pan-y',
        }}
      >
        <div className="musubi-stamps-layer" aria-hidden="true">
          <motion.span className="gesture-stamp stamp-like" style={{ opacity: swipe.rightStampOpacity }}>
            {stamps.right}
          </motion.span>
          <motion.span className="gesture-stamp stamp-pass" style={{ opacity: swipe.leftStampOpacity }}>
            {stamps.left}
          </motion.span>
          <motion.span className="gesture-stamp stamp-watched" style={{ opacity: swipe.upStampOpacity }}>
            {stamps.up}
          </motion.span>
          {stamps.down && (
            <motion.span className="gesture-stamp stamp-details" style={{ opacity: swipe.downStampOpacity }}>
              {stamps.down}
            </motion.span>
          )}
        </div>
        {children}
      </motion.div>
    </div>
  );
}
