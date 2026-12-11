import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Game } from '../../sp_engine';
import { WEBINAR_URL } from '../constants';
import { isTouchDevice, render } from '../render';
import { Screen, type ScreenPrompts } from '../screen';
import { useAnimationFrame } from '../hooks/useAnimationFrame';
import { useControls } from '../hooks/useControls';
import './GameCanvas.css';

export interface GameCanvasProps {
  /** Optional externally managed `Screen` (e.g. from the multiplayer wrapper); defaults to a standalone solo `Screen`. */
  screen?: Screen;
  /** Optional title & game-over prompt overrides. */
  prompts?: (screen: Screen, touch: boolean) => ScreenPrompts | undefined;
  /** Optional per-frame observer so outer UI overlays can react to discrete phase changes. */
  onFrame?: (screen: Screen) => void;
  /** Optional HTML overlay controls rendered over the canvas stage. */
  children?: ReactNode;
}

export default function GameCanvas({ screen: externalScreen, prompts, onFrame, children }: GameCanvasProps = {}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const ownedScreen = useRef<Screen | null>(null);
  const activeScreen = externalScreen ?? ownedScreen.current;
  const screenRef = useRef<Screen | null>(activeScreen);
  screenRef.current = activeScreen;
  const lastFrame = useRef(0);
  const [gameOver, setGameOver] = useState(false);
  const gameOverRef = useRef(false);

  const syncGameOver = useCallback((s: Screen | null) => {
    const over = Boolean(s && s.phase === 'play' && s.game.run?.over);
    if (over !== gameOverRef.current) {
      gameOverRef.current = over;
      setGameOver(over);
    }
  }, []);

  useEffect(() => {
    if (externalScreen) {
      syncGameOver(externalScreen);
      return;
    }
    const game = new Game();
    const solo = new Screen(game);
    ownedScreen.current = solo;
    screenRef.current = solo;
    syncGameOver(solo);
    return () => {
      ownedScreen.current = null;
      game.close();
    };
  }, [externalScreen, syncGameOver]);

  // Match the canvas's pixels to its size on screen, so text is drawn sharp.
  useEffect(() => {
    const canvas = canvasRef.current!;
    const fit = () => {
      const r = canvas.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.max(1, Math.round(r.width * dpr));
      canvas.height = Math.max(1, Math.round(r.height * dpr));
    };
    fit();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(fit);
    observer.observe(canvas);
    return () => observer.disconnect();
  }, []);

  const readControls = useControls(
    canvasRef,
    (point) => {
      const s = screenRef.current;
      const started = point ? s?.tap(point.dx, point.y) : s?.action();
      syncGameOver(s);
      return started;
    },
    (key) => screenRef.current?.key(key),
  );

  useAnimationFrame((now) => {
    const s = screenRef.current;
    if (!s) return;
    s.frame(lastFrame.current ? now - lastFrame.current : 0, readControls);
    lastFrame.current = now;
    syncGameOver(s);
    const ctx = canvasRef.current?.getContext('2d');
    if (ctx) render(ctx, s, prompts?.(s, isTouchDevice()));
    onFrame?.(s);
  });

  return (
    <div className="game-stage">
      <canvas ref={canvasRef} className="game-canvas" />
      {gameOver && (
        <div className="game-over-invite-slot">
          <a
            className="game-over-invite"
            href={WEBINAR_URL}
            target="_blank"
            rel="noopener noreferrer"
            onPointerDown={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
            onTouchStart={(e) => e.stopPropagation()}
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
