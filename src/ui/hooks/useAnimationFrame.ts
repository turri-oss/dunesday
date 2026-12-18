/**
 * React hook running a requestAnimationFrame loop while mounted.
 * Functional specs: ui:controls-and-game-canvas
 */

import { useEffect, useRef } from 'react';

// ui:controls-and-game-canvas - rAF loop hook
export function useAnimationFrame(callback: (now: number) => void): void {
  const cbRef = useRef(callback);
  cbRef.current = callback;

  useEffect(() => {
    let rafId = 0;
    const loop = (now: number) => {
      cbRef.current(now);
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, []);
}
