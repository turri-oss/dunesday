/**
 * DPR-scaled 2D Canvas pixel-art renderer for background, title, scene, HUD, and game-over.
 * Functional specs: ui:canvas-renderer
 */

import { H, SLOPE_W, hatHex, type SkierView } from '../engine';
import { COLORS } from './constants';
import { HAT_OFFSET_Y, hatSprite, sprites } from './sprites';
import type { Screen, ScreenPrompts } from './screen';

function clamp(lo: number, hi: number, v: number): number {
  return Math.max(lo, Math.min(hi, v));
}

// ui:canvas-renderer - touch device detection
export function isTouchDevice(): boolean {
  return Boolean(typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches);
}

function blink(a: string, b: string): string {
  return ((Date.now() / 400) | 0) % 2 ? a : b;
}

function text(
  ctx: CanvasRenderingContext2D,
  s: string,
  x: number,
  y: number,
  col: string,
  size: number,
  align: CanvasTextAlign = 'center',
): void {
  ctx.font = `bold ${size}px ui-monospace, 'SF Mono', Menlo, Consolas, monospace`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#000';
  ctx.fillText(s, x + 0.7, y + 0.7);
  ctx.fillStyle = col;
  ctx.fillText(s, x, y);
}

function drawBackground(
  ctx: CanvasRenderingContext2D,
  screen: Screen,
  viewX: number,
  viewW: number,
): void {
  ctx.fillStyle = COLORS.sand;
  ctx.fillRect(0, 0, viewW, H);

  ctx.save();
  ctx.translate(-viewX, 0);
  ctx.fillStyle = COLORS.duneShade;
  for (const d of screen.fx.dunes) {
    const x = Math.floor(d.x);
    const y = Math.floor(d.y);
    const w = Math.floor(d.w);
    ctx.fillRect(x, y, w, 1);
    if (w > 6) ctx.fillRect(x + 3, y + 1, w - 6, 1);
  }

  if (screen.phase === 'play') {
    ctx.fillStyle = 'rgba(120,70,20,0.18)';
    if (viewX < 0) ctx.fillRect(viewX, 0, -viewX, H);
    if (viewX + viewW > SLOPE_W) ctx.fillRect(SLOPE_W, 0, viewX + viewW - SLOPE_W, H);
  }
  ctx.restore();
}

function drawTitle(
  ctx: CanvasRenderingContext2D,
  screen: Screen,
  W: number,
  prompts?: ScreenPrompts,
): void {
  const touch = isTouchDevice();
  const hatColor = hatHex(screen.game.profile.hat);

  ctx.fillStyle = COLORS.sun;
  ctx.beginPath();
  ctx.arc(W / 2 + 50, 32, 14, 0, Math.PI * 2);
  ctx.fill();

  text(ctx, 'DUNESDAY', W / 2, 66, COLORS.cloak, 18);

  const sub = prompts?.subtitle;
  text(
    ctx,
    sub?.text ?? 'Doom Skis the Desert',
    W / 2,
    83,
    sub?.color ?? COLORS.metal,
    sub?.size ?? 8,
  );

  ctx.drawImage(sprites.down, W / 2 - 11, 98, 22, 36);
  ctx.drawImage(hatSprite(screen.game.profile.hat), W / 2 - 11, 98 + HAT_OFFSET_Y * 2, 22, 8);

  const bx = Math.round(W / 2 - 33);
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(bx, 140, 66, 13);
  ctx.fillStyle = '#fff';
  ctx.fillRect(bx + 4, 143, 7, 7);
  ctx.fillStyle = hatColor;
  ctx.fillRect(bx + 5, 144, 5, 5);
  text(ctx, 'RANDOM HAT', W / 2 + 5, 149, '#fff', 6.5);

  if (touch) {
    text(ctx, 'TAP L / R to steer', W / 2, 169, '#fff', 7);
    text(ctx, 'DOUBLE-TAP to jump', W / 2, 182, '#fff', 7);
  } else {
    text(ctx, 'ARROWS / A-D steer', W / 2, 169, '#fff', 7);
    text(ctx, 'SPACE jump  R random hat', W / 2, 182, '#fff', 7);
  }

  const startP = prompts?.startPrompt;
  const startText = startP?.text ?? (touch ? 'TAP to start' : 'SPACE / TAP to start');
  const startCol = blink(startP?.color ?? COLORS.gold, startP?.blinkTo ?? '#fff');
  text(ctx, startText, W / 2, 205, startCol, startP?.size ?? 8);

  const foot = prompts?.footer;
  text(
    ctx,
    foot?.text ?? 'BEST ' + (screen.best | 0),
    W / 2,
    228,
    foot?.color ?? '#fff',
    foot?.size ?? 7,
  );
}

function drawSkier(ctx: CanvasRenderingContext2D, s: SkierView, cam: number): void {
  if (s.inv > 0 && (s.inv >> 2) % 2) return;
  const x = Math.round(s.x);
  const y = Math.round(s.y - cam);
  const top = Math.round(y - s.z);

  ctx.fillStyle = 'rgba(80,50,20,0.35)';
  ctx.fillRect(x + 1, y + 16, 9, 2);

  if (s.crashed || s.over) {
    ctx.drawImage(sprites.crash, x, top + 7);
    ctx.drawImage(hatSprite(s.hat), x + 8, top + 15);
  } else {
    ctx.drawImage(sprites[s.dir], x, top);
    ctx.drawImage(hatSprite(s.hat), x, top + HAT_OFFSET_Y);
  }

  if (!s.self && s.name) {
    text(ctx, s.name, x + 5, top - 5, '#fff', 6);
  }
}

function drawScene(
  ctx: CanvasRenderingContext2D,
  screen: Screen,
  viewX: number,
  cam: number,
): void {
  ctx.save();
  ctx.translate(-viewX, 0);

  screen.drawGround(ctx, cam);

  const items = screen.sceneItems(ctx, cam);
  for (const s of screen.game.skiers()) {
    if (screen.isSkierHidden(s)) continue;
    const sy = s.y - cam;
    if (sy < -30 || sy > H + 10) continue;
    items.push({
      y: s.y + 18 + (s.self ? 0.5 : 0),
      draw: () => drawSkier(ctx, s, cam),
    });
  }

  items.sort((a, b) => a.y - b.y);
  for (const item of items) item.draw();

  for (const q of screen.fx.particles) {
    ctx.fillStyle = q.col;
    ctx.fillRect(q.x | 0, (q.y - cam) | 0, 1, 1);
  }

  ctx.restore();
}

function drawHud(ctx: CanvasRenderingContext2D, screen: Screen, W: number, cam: number): void {
  const run = screen.game.run;
  if (!run) return;

  ctx.fillStyle = 'rgba(255,200,120,0.15)';
  ctx.fillRect(0, 0, W, 14);

  text(ctx, 'SCORE ' + (run.score | 0), 3, 10, '#fff', 8, 'left');
  text(ctx, ((cam / 10) | 0) + 'm', W - 3, 10, '#fff', 8, 'right');

  for (let i = 0; i < run.lives; i++) {
    ctx.drawImage(sprites.life, 3 + i * 8, 15);
  }

  if (screen.fx.msgT > 0 && screen.fx.msg) {
    text(ctx, screen.fx.msg, W / 2, 120, COLORS.glow, 8);
  }
}

function drawGameOver(
  ctx: CanvasRenderingContext2D,
  screen: Screen,
  W: number,
  prompts?: ScreenPrompts,
): void {
  const run = screen.game.run;
  if (!run) return;

  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillRect(0, 80, W, 80);

  text(ctx, 'DOOM HAS FALLEN', W / 2, 105, COLORS.red, 11);
  text(
    ctx,
    'SCORE ' + (run.score | 0) + '   BEST ' + (screen.best | 0),
    W / 2,
    125,
    '#fff',
    8,
  );

  const retryP = prompts?.gameOverPrompt;
  text(
    ctx,
    retryP?.text ?? 'SPACE / TAP to retry',
    W / 2,
    145,
    retryP?.color ?? COLORS.gold,
    retryP?.size ?? 8,
  );
}

// ui:canvas-renderer - DPR-scaled pixel-art renderer
export function render(
  ctx: CanvasRenderingContext2D,
  screen: Screen,
  prompts?: ScreenPrompts,
): void {
  const scale = ctx.canvas.height / H;
  if (!scale || !Number.isFinite(scale)) return;

  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.imageSmoothingEnabled = false;

  const viewW = ctx.canvas.width / scale;
  const run = screen.game.run;
  const viewX =
    viewW >= SLOPE_W
      ? Math.round((SLOPE_W - viewW) / 2)
      : Math.round(clamp(0, SLOPE_W - viewW, (run ? run.player.x + 5 : SLOPE_W / 2) - viewW / 2));

  drawBackground(ctx, screen, viewX, viewW);

  if (screen.phase === 'title') {
    drawTitle(ctx, screen, viewW, prompts);
    screen.drawOverlay(ctx, viewX, viewW);
    return;
  }

  const cam = screen.game.camera();
  drawScene(ctx, screen, viewX, cam);
  screen.drawOverlay(ctx, viewX, viewW);
  drawHud(ctx, screen, viewW, cam);

  if (run?.over) {
    drawGameOver(ctx, screen, viewW, prompts);
  }
}
