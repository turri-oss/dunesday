import { useEffect, useRef } from 'react';
import { gameOptions } from '../config';
import { Game } from '../engine';
import { render } from '../game/render';
import { Screen } from '../game/screen';
import { useAnimationFrame } from '../hooks/useAnimationFrame';
import { useControls } from '../hooks/useControls';
import './GameCanvas.css';

export default function GameCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  // The screen and its game change every tick, so they live in a ref rather than state.
  const screen = useRef<Screen>(null);
  const lastFrame = useRef(0);

  useEffect(() => {
    const game = new Game(gameOptions());
    screen.current = new Screen(game);
    return () => game.close();
  }, []);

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
    () => screen.current?.action(),
    (key) => screen.current?.key(key),
  );

  useAnimationFrame((now) => {
    const ctx = canvasRef.current?.getContext('2d');
    const s = screen.current;
    if (!ctx || !s) return;
    s.frame(lastFrame.current ? now - lastFrame.current : 0, readControls);
    lastFrame.current = now;
    render(ctx, s);
  });

  return <canvas ref={canvasRef} className="game-canvas" />;
}
