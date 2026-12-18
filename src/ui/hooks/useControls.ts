/**
 * React hook tracking keyboard, mouse, and touch steering/jump input.
 * Functional specs: ui:controls-and-game-canvas
 */

import { useEffect, useRef, type RefObject } from 'react';
import { H, type Controls } from '../../engine';

export interface TapPoint {
  dx: number;
  y: number;
}

const TAP_MAX_MS = 250;
const TAP_SLOP_PX = 24;
const DOUBLE_TAP_MS = 300;
const DOUBLE_TAP_PX = 64;

function toGamePoint(el: HTMLElement, clientX: number, clientY: number): TapPoint {
  const rect = el.getBoundingClientRect();
  const scale = rect.height > 0 ? H / rect.height : 1;
  return {
    dx: (clientX - rect.left - rect.width / 2) * scale,
    y: (clientY - rect.top) * scale,
  };
}

// ui:controls-and-game-canvas - keyboard, mouse, and touch input hook
export function useControls(
  target: RefObject<HTMLElement | null>,
  onAction: (point?: TapPoint) => boolean | void,
  onKey?: (key: string) => void,
): () => Controls {
  const keysRef = useRef<Record<string, boolean>>({});
  const touchSteerRef = useRef<'left' | 'right' | null>(null);
  const touchJumpRef = useRef(false);
  const onActionRef = useRef(onAction);
  const onKeyRef = useRef(onKey);
  onActionRef.current = onAction;
  onKeyRef.current = onKey;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === ' ') {
        e.preventDefault();
      }
      keysRef.current[e.key] = true;
      if (e.key === ' ' || e.key === 'Enter') {
        if (!e.repeat) onActionRef.current();
      } else if (!e.repeat) {
        onKeyRef.current?.(e.key);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current[e.key] = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  useEffect(() => {
    const el = target.current;
    if (!el) return;

    let startX = 0;
    let startY = 0;
    let startT = 0;
    let lastTapT = 0;
    let lastTapX = 0;
    let lastTapY = 0;

    const updateSteer = (clientX: number) => {
      const rect = el.getBoundingClientRect();
      touchSteerRef.current = clientX < rect.left + rect.width / 2 ? 'left' : 'right';
    };

    const onTouchStart = (e: TouchEvent) => {
      e.preventDefault();
      const t = e.touches[0];
      if (!t) return;
      startX = t.clientX;
      startY = t.clientY;
      startT = Date.now();
      updateSteer(t.clientX);
    };

    const onTouchMove = (e: TouchEvent) => {
      e.preventDefault();
      const t = e.touches[0];
      if (!t) return;
      updateSteer(t.clientX);
    };

    const onTouchEnd = (e: TouchEvent) => {
      touchSteerRef.current = null;
      const t = e.changedTouches[0];
      if (!t) return;
      const dt = Date.now() - startT;
      const dx = t.clientX - startX;
      const dy = t.clientY - startY;
      if (dt <= TAP_MAX_MS && Math.hypot(dx, dy) <= TAP_SLOP_PX) {
        const now = Date.now();
        if (
          now - lastTapT <= DOUBLE_TAP_MS &&
          Math.hypot(t.clientX - lastTapX, t.clientY - lastTapY) <= DOUBLE_TAP_PX
        ) {
          touchJumpRef.current = true;
          lastTapT = 0;
        } else {
          lastTapT = now;
          lastTapX = t.clientX;
          lastTapY = t.clientY;
        }
        onActionRef.current(toGamePoint(el, t.clientX, t.clientY));
      }
    };

    const onTouchCancel = () => {
      touchSteerRef.current = null;
    };

    const onMouseDown = (e: MouseEvent) => {
      if (e.button !== 0) return;
      onActionRef.current(toGamePoint(el, e.clientX, e.clientY));
    };

    el.addEventListener('touchstart', onTouchStart, { passive: false });
    el.addEventListener('touchmove', onTouchMove, { passive: false });
    el.addEventListener('touchend', onTouchEnd);
    el.addEventListener('touchcancel', onTouchCancel);
    el.addEventListener('mousedown', onMouseDown);

    return () => {
      el.removeEventListener('touchstart', onTouchStart);
      el.removeEventListener('touchmove', onTouchMove);
      el.removeEventListener('touchend', onTouchEnd);
      el.removeEventListener('touchcancel', onTouchCancel);
      el.removeEventListener('mousedown', onMouseDown);
    };
  }, [target]);

  return () => {
    const k = keysRef.current;
    const jump = Boolean(k[' ']) || touchJumpRef.current;
    touchJumpRef.current = false;
    return {
      left: Boolean(k['ArrowLeft'] || k['a'] || k['A'] || touchSteerRef.current === 'left'),
      right: Boolean(k['ArrowRight'] || k['d'] || k['D'] || touchSteerRef.current === 'right'),
      jump,
    };
  };
}
