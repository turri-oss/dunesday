/**
 * Full-viewport React canvas component wiring Screen, controls, rAF loop, and game-over webinar card.
 * Functional specs: ui:controls-and-game-canvas
 */

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Game } from '../../engine';
import { WEBINAR_URL } from '../constants';
import { useAnimationFrame } from '../hooks/useAnimationFrame';
import { useControls } from '../hooks/useControls';
import { isTouchDevice, render } from '../render';
import { Screen, type ScreenPrompts } from '../screen';
import './GameCanvas.css';

export interface GameCanvasProps {
  screen?: Screen;
  prompts?: (screen: Screen, touch: boolean) => ScreenPrompts | undefined;
  onFrame?: (screen: Screen) => void;
  children?: ReactNode;
}

// ui:controls-and-game-canvas - full-viewport game stage component
export function GameCanvas({
  screen: externalScreen,
  prompts,
  onFrame,
  children,
}: GameCanvasProps = {}): ReactNode {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const lastNowRef = useRef<number | null>(null);

  const screen = useMemo(() => externalScreen ?? new Screen(new Game()), [externalScreen]);
  const [isGameOver, setIsGameOver] = useState(
    () => screen.phase === 'play' && Boolean(screen.game.run?.over),
  );

  const getControls = useControls(
    canvasRef,
    (pt) => (pt ? screen.tap(pt.dx, pt.y) : screen.action()),
    (k) => screen.key(k),
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || typeof ResizeObserver === 'undefined') return;
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      const w = Math.max(1, Math.round(rect.width * dpr));
      const h = Math.max(1, Math.round(rect.height * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    return () => ro.disconnect();
  }, []);

  useAnimationFrame((now) => {
    const elapsed = lastNowRef.current === null ? 0 : now - lastNowRef.current;
    lastNowRef.current = now;

    screen.frame(elapsed, getControls);
    onFrame?.(screen);

    const overNow = screen.phase === 'play' && Boolean(screen.game.run?.over);
    setIsGameOver((prev) => (prev === overNow ? prev : overNow));

    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (ctx) {
      render(ctx, screen, prompts?.(screen, isTouchDevice()));
    }
  });

  const stopProp = (e: { stopPropagation: () => void }) => {
    e.stopPropagation();
  };

  return (
    <div className="game-stage">
      <canvas ref={canvasRef} className="game-canvas" />
      {isGameOver && (
        <div className="game-over-invite-slot">
          <a
            className="game-over-invite"
            href={WEBINAR_URL}
            target="_blank"
            rel="noopener noreferrer"
            onPointerDown={stopProp}
            onMouseDown={stopProp}
            onTouchStart={stopProp}
            onClick={(e) => {
              e.stopPropagation();
              e.currentTarget.blur();
            }}
          >
            <span className="game-over-invite-kicker">ONLINE WEBINAR</span>
            <span className="game-over-invite-text">
              Watch this game get deleted and regenerated into a multiplayer game.
            </span>
            <span className="game-over-invite-cta">JOIN THE WEBINAR →</span>
          </a>
        </div>
      )}
      {children}
    </div>
  );
}
