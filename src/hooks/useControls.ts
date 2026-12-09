import { useCallback, useEffect, useRef, type RefObject } from 'react';
import type { Controls } from '../engine';

const BLOCKED_KEYS = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' ']);

/**
 * Tracks keyboard and touch input. Touching the left or right half of the
 * element steers that way. `onAction` fires on Space/Enter and on touch start;
 * `onKey` fires on every other key press. Returns a function that reads the
 * current controls.
 */
export function useControls(
  target: RefObject<HTMLElement | null>,
  onAction: () => void,
  onKey: (key: string) => void = () => {},
) {
  const keys = useRef<Record<string, boolean>>({});
  const touchDir = useRef(0);
  const action = useRef(onAction);
  action.current = onAction;
  const other = useRef(onKey);
  other.current = onKey;

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      keys.current[e.key] = true;
      if (BLOCKED_KEYS.has(e.key)) e.preventDefault();
      if (e.key === ' ' || e.key === 'Enter') action.current();
      else if (!e.repeat) other.current(e.key);
    };
    const up = (e: KeyboardEvent) => {
      keys.current[e.key] = false;
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, []);

  useEffect(() => {
    const el = target.current;
    if (!el) return;
    const start = (e: TouchEvent) => {
      const r = el.getBoundingClientRect();
      touchDir.current = e.touches[0].clientX - r.left < r.width / 2 ? -1 : 1;
      action.current();
      e.preventDefault();
    };
    const end = () => {
      touchDir.current = 0;
    };
    // Non-passive so preventDefault stops scrolling and zooming.
    el.addEventListener('touchstart', start, { passive: false });
    el.addEventListener('touchend', end);
    return () => {
      el.removeEventListener('touchstart', start);
      el.removeEventListener('touchend', end);
    };
  }, [target]);

  return useCallback((): Controls => {
    const k = keys.current;
    return {
      left: !!(k['ArrowLeft'] || k['a'] || touchDir.current < 0),
      right: !!(k['ArrowRight'] || k['d'] || touchDir.current > 0),
      up: !!(k['ArrowUp'] || k['w']),
      down: !!(k['ArrowDown'] || k['s']),
      jump: !!k[' '],
    };
  }, []);
}
