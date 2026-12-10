import { useEffect, useRef, type ReactNode } from 'react';
import { Game } from '../../sp_engine';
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

  useEffect(() => {
    if (externalScreen) return;
    const game = new Game();
    const solo = new Screen(game);
    ownedScreen.current = solo;
    screenRef.current = solo;
    return () => {
      ownedScreen.current = null;
      game.close();
    };
  }, [externalScreen]);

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
    const observer = new ResizeObserver(fit);
    observer.observe(canvas);
    return () => observer.disconnect();
  }, []);

  const readControls = useControls(
    canvasRef,
    (point) => (point ? screenRef.current?.tap(point.dx, point.y) : screenRef.current?.action()),
    (key) => screenRef.current?.key(key),
  );

  useAnimationFrame((now) => {
    const ctx = canvasRef.current?.getContext('2d');
    const s = screenRef.current;
    if (!ctx || !s) return;
    s.frame(lastFrame.current ? now - lastFrame.current : 0, readControls);
    lastFrame.current = now;
    render(ctx, s, prompts?.(s, isTouchDevice()));
    onFrame?.(s);
  });

  return (
    <div className="game-stage">
      <canvas ref={canvasRef} className="game-canvas" />
      {children}
    </div>
  );
}
