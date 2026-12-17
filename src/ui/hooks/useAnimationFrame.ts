import { useEffect, useRef } from 'react';

/** Calls `callback` with the frame's timestamp once per animation frame while mounted. */
export function useAnimationFrame(callback: (now: number) => void) {
  const cb = useRef(callback);
  cb.current = callback;

  useEffect(() => {
    let id = 0;
    const tick = (now: number) => {
      cb.current(now);
      id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, []);
}
