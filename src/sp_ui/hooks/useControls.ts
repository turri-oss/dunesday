import { useCallback, useEffect, useRef, type RefObject } from 'react';
import { H, type Controls } from '../../sp_engine';

const BLOCKED_KEYS = new Set(['ArrowLeft', 'ArrowRight', ' ']);

/** Maximum hold duration and finger drift for a touch to count as a tap. */
const TAP_MAX_MS = 250;
const TAP_SLOP_PX = 24;

/** Maximum delay and distance between two taps to trigger a jump. */
const DOUBLE_TAP_MS = 300;
const DOUBLE_TAP_PX = 64;

interface TouchSides {
  left: boolean;
  right: boolean;
}

interface TouchStart {
  x: number;
  y: number;
  time: number;
  consumed: boolean;
}

interface Tap {
  x: number;
  y: number;
  time: number;
}

export interface TapPoint {
  /** Horizontal offset from the screen centre, in game units. */
  dx: number;
  /** Vertical position from the top of the screen, in game units (`0..H`). */
  y: number;
}

const NO_TOUCH: TouchSides = { left: false, right: false };

function touchSides(
  touches: ArrayLike<{ clientX: number }>,
  rect: { left: number; width: number },
): TouchSides {
  if (rect.width <= 0 || touches.length === 0) return NO_TOUCH;
  let left = false;
  let right = false;
  for (let i = 0; i < touches.length; i++) {
    if (touches[i].clientX - rect.left < rect.width / 2) left = true;
    else right = true;
  }
  return { left, right };
}

function gamePoint(
  clientX: number,
  clientY: number,
  rect: { left: number; top: number; width: number; height: number },
): TapPoint | undefined {
  if (rect.width <= 0 || rect.height <= 0) return undefined;
  return {
    dx: ((clientX - (rect.left + rect.width / 2)) / rect.height) * H,
    y: ((clientY - rect.top) / rect.height) * H,
  };
}

/**
 * Tracks keyboard, mouse and touch input. Touching the left or right half of
 * the element steers that way, and double-tapping jumps. `onAction` fires on
 * Space/Enter (with no point) and on touch/mouse press (with the pressed game
 * point); returning `true` marks the press as having started a run so it does
 * not arm a double-tap jump.
 */
export function useControls(
  target: RefObject<HTMLElement | null>,
  onAction: (point?: TapPoint) => boolean | void,
  onKey: (key: string) => void = () => {},
) {
  const keys = useRef<Record<string, boolean>>({});
  const touch = useRef<TouchSides>(NO_TOUCH);
  const touchJump = useRef(false);
  const action = useRef(onAction);
  action.current = onAction;
  const other = useRef(onKey);
  other.current = onKey;

  useEffect(() => {
    const isTypingTarget = (t: EventTarget | null) =>
      t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement;

    const down = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target)) return;
      keys.current[e.key] = true;
      if (BLOCKED_KEYS.has(e.key)) e.preventDefault();
      if (e.key === ' ' || e.key === 'Enter') action.current();
      else if (!e.repeat) other.current(e.key);
    };
    const up = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target)) return;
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

    const starts = new Map<number, TouchStart>();
    let lastTap: Tap | null = null;

    const syncTouch = (e: TouchEvent) => {
      touch.current = touchSides(e.touches, el.getBoundingClientRect());
    };

    const start = (e: TouchEvent) => {
      const now = performance.now();
      const rect = el.getBoundingClientRect();
      const first = e.changedTouches[0];
      const startedRun = action.current(first ? gamePoint(first.clientX, first.clientY, rect) : undefined) === true;
      if (startedRun) {
        lastTap = null;
        touchJump.current = false;
      }
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        if (
          !startedRun &&
          lastTap !== null &&
          now - lastTap.time <= DOUBLE_TAP_MS &&
          Math.hypot(t.clientX - lastTap.x, t.clientY - lastTap.y) <= DOUBLE_TAP_PX
        ) {
          touchJump.current = true;
          lastTap = null;
          starts.set(t.identifier, { x: t.clientX, y: t.clientY, time: now, consumed: true });
        } else {
          starts.set(t.identifier, { x: t.clientX, y: t.clientY, time: now, consumed: startedRun });
        }
      }
      touch.current = touchSides(e.touches, rect);
      e.preventDefault();
    };

    const move = (e: TouchEvent) => {
      syncTouch(e);
      e.preventDefault();
    };

    const end = (e: TouchEvent) => {
      const now = performance.now();
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        const s = starts.get(t.identifier);
        starts.delete(t.identifier);
        if (
          s &&
          !s.consumed &&
          now - s.time <= TAP_MAX_MS &&
          Math.hypot(t.clientX - s.x, t.clientY - s.y) <= TAP_SLOP_PX
        ) {
          lastTap = { x: t.clientX, y: t.clientY, time: now };
        }
      }
      syncTouch(e);
    };

    const cancel = (e: TouchEvent) => {
      for (let i = 0; i < e.changedTouches.length; i++) {
        starts.delete(e.changedTouches[i].identifier);
      }
      lastTap = null;
      syncTouch(e);
    };

    const mouseDown = (e: MouseEvent) => {
      if (e.button !== 0) return;
      action.current(gamePoint(e.clientX, e.clientY, el.getBoundingClientRect()));
    };

    // Non-passive so preventDefault stops scrolling and double-tap zooming.
    el.addEventListener('touchstart', start, { passive: false });
    el.addEventListener('touchmove', move, { passive: false });
    el.addEventListener('touchend', end);
    el.addEventListener('touchcancel', cancel);
    el.addEventListener('mousedown', mouseDown);
    return () => {
      touch.current = NO_TOUCH;
      touchJump.current = false;
      el.removeEventListener('touchstart', start);
      el.removeEventListener('touchmove', move);
      el.removeEventListener('touchend', end);
      el.removeEventListener('touchcancel', cancel);
      el.removeEventListener('mousedown', mouseDown);
    };
  }, [target]);

  return useCallback((): Controls => {
    const k = keys.current;
    const t = touch.current;
    const jump = !!(k[' '] || touchJump.current);
    touchJump.current = false;
    return {
      left: !!(k['ArrowLeft'] || k['a'] || t.left),
      right: !!(k['ArrowRight'] || k['d'] || t.right),
      jump,
    };
  }, []);
}
