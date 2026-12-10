import { OBJECT_SIZE, hatHex, type SkierView } from '../sp_engine';
import { COLORS, H, SLOPE_W } from './constants';
import type { Track } from './effects';
import type { PromptLine, SceneItem, Screen, ScreenPrompts } from './screen';
import { HAT_OFFSET_Y, getSprites, hatSprite } from './sprites';

type Ctx = CanvasRenderingContext2D;

const FONT = "ui-monospace, 'SF Mono', Menlo, Consolas, monospace";

function text(ctx: Ctx, str: string, x: number, y: number, col = '#fff', size = 8, align: CanvasTextAlign = 'center') {
  ctx.font = `bold ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.fillStyle = '#000';
  ctx.fillText(str, x + 0.7, y + 0.7);
  ctx.fillStyle = col;
  ctx.fillText(str, x, y);
}

/** The visible part of the world: H tall, and as wide as the screen's shape allows. */
interface View {
  w: number;
  /** Left edge of the view on the slope. */
  x: number;
}

/** Centres the slope when it all fits; otherwise follows the skier sideways. */
function viewX(screen: Screen, w: number): number {
  if (w >= SLOPE_W) return Math.round((SLOPE_W - w) / 2);
  const run = screen.game.run;
  const centre = run ? run.player.x + 5 : SLOPE_W / 2;
  return Math.round(Math.max(0, Math.min(SLOPE_W - w, centre - w / 2)));
}

function drawBackground(ctx: Ctx, screen: Screen, view: View) {
  ctx.fillStyle = COLORS.sand;
  ctx.fillRect(0, 0, view.w, H);
  ctx.save();
  ctx.translate(-view.x, 0);
  ctx.fillStyle = COLORS.duneShade;
  for (const d of screen.fx.dunes) {
    ctx.fillRect(Math.floor(d.x), Math.floor(d.y), Math.floor(d.w), 1);
    ctx.fillRect(Math.floor(d.x + 3), Math.floor(d.y) + 1, Math.floor(d.w - 6), 1);
  }
  if (screen.phase === 'play') {
    // Darker sand beyond the edges of the slope.
    ctx.fillStyle = 'rgba(120,70,20,0.18)';
    if (view.x < 0) ctx.fillRect(view.x, 0, -view.x, H);
    if (view.x + view.w > SLOPE_W) ctx.fillRect(SLOPE_W, 0, view.x + view.w - SLOPE_W, H);
  }
  ctx.restore();
}

function blink(a: string, b: string) {
  return (Date.now() / 400 | 0) % 2 ? a : b;
}

export function isTouchDevice(): boolean {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)').matches;
}

function drawPrompt(ctx: Ctx, line: PromptLine, x: number, y: number, defaultSize: number) {
  const base = line.color ?? '#fff';
  const col = line.blinkTo ? blink(base, line.blinkTo) : base;
  text(ctx, line.text, x, y, col, line.size ?? defaultSize);
}

function drawTitle(ctx: Ctx, screen: Screen, view: View, prompts?: ScreenPrompts) {
  const W = view.w;
  const touch = isTouchDevice();
  const hatColor = hatHex(screen.game.profile.hat);

  ctx.fillStyle = COLORS.sun;
  ctx.beginPath();
  ctx.arc(W / 2 + 50, 32, 14, 0, Math.PI * 2);
  ctx.fill();

  text(ctx, 'DUNESDAY', W / 2, 66, COLORS.cloak, 18);
  drawPrompt(ctx, prompts?.subtitle ?? { text: 'Doom Skis the Desert', color: COLORS.metal }, W / 2, 83, 8);

  ctx.drawImage(getSprites().down, W / 2 - 11, 98, 22, 36);
  ctx.drawImage(hatSprite(hatColor), W / 2 - 11, 98 + HAT_OFFSET_Y * 2, 22, 8);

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

  drawPrompt(
    ctx,
    prompts?.startPrompt ?? {
      text: touch ? 'TAP to start' : 'SPACE / TAP to start',
      color: COLORS.gold,
      blinkTo: '#fff',
    },
    W / 2,
    205,
    8,
  );
  drawPrompt(ctx, prompts?.footer ?? { text: 'BEST ' + (screen.best | 0), color: '#fff' }, W / 2, 228, 7);
}

function drawSkier(ctx: Ctx, s: SkierView, cam: number) {
  const x = Math.round(s.x);
  const y = Math.round(s.y - cam);
  ctx.fillStyle = 'rgba(80,50,20,0.35)';
  ctx.fillRect(x + 1, y + 16, 9, 2);
  if (s.inv > 0 && (s.inv >> 2) % 2) return; // invulnerability flicker
  const down = s.crashed || s.over;
  const top = Math.round(y - s.z);
  const color = hatHex(s.hat);
  const sprites = getSprites();
  if (down) {
    ctx.drawImage(sprites.crash, x, top + 7);
    ctx.drawImage(hatSprite(color), x + 8, top + 15); // knocked off into the sand
  } else {
    ctx.drawImage(sprites[s.dir], x, top);
    ctx.drawImage(hatSprite(color), x, top + HAT_OFFSET_Y);
  }
  if (!s.self) text(ctx, s.name, x + 5, top - 5, '#fff', 6);
}

function plotTrack(t: Track, cam: number, plot: (px: number, py: number) => void) {
  const x0 = Math.round(t.x0);
  const y0 = Math.round(t.y0 - cam);
  const x1 = Math.round(t.x1);
  const y1 = Math.round(t.y1 - cam);
  if ((y0 < -4 && y1 < -4) || (y0 > H + 4 && y1 > H + 4)) return;
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
  for (let s = 1; s <= steps; s++) {
    plot(Math.round(x0 + ((x1 - x0) * s) / steps), Math.round(y0 + ((y1 - y0) * s) / steps));
  }
}

function drawTracks(ctx: Ctx, tracks: Track[], cam: number) {
  // Draw displaced-sand highlights first so the carved grooves stay crisp on top.
  ctx.fillStyle = COLORS.trailEdge;
  for (const t of tracks) {
    ctx.globalAlpha = Math.min(1, t.life / 30);
    plotTrack(t, cam, (px, py) => {
      ctx.fillRect(px + 3, py, 1, 1);
      ctx.fillRect(px + 9, py, 1, 1);
    });
  }
  ctx.fillStyle = COLORS.trail;
  for (const t of tracks) {
    ctx.globalAlpha = Math.min(1, t.life / 30);
    plotTrack(t, cam, (px, py) => {
      ctx.fillRect(px + 2, py, 1, 1);
      ctx.fillRect(px + 8, py, 1, 1);
    });
  }
  ctx.globalAlpha = 1;
}

function drawScene(ctx: Ctx, screen: Screen, view: View) {
  const { game, fx } = screen;
  const run = game.run!;
  const cam = game.camera();
  ctx.save();
  ctx.translate(-view.x, 0);

  // Ski tracks sit underneath everything.
  drawTracks(ctx, fx.tracks, cam);

  const sprites = getSprites();
  // Painter's order: things lower on the slope are drawn last.
  const list: SceneItem[] = [
    ...run.objects.map((o) => ({
      y: o.y + OBJECT_SIZE[o.type].h,
      draw: () => {
        if (o.dead) return;
        let y = Math.round(o.y - cam);
        if (o.type === 'coin') y += Math.round(Math.sin(o.t / 6));
        if (o.type === 'tumble') y -= Math.abs(Math.sin(o.t / 8) * 3);
        ctx.drawImage(sprites[o.type], Math.round(o.x), Math.round(y));
      },
    })),
    ...screen.sceneItems(ctx, cam),
  ];
  for (const s of game.skiers()) {
    if (screen.isSkierHidden(s)) continue;
    const sy = s.y - cam;
    if (sy < -30 || sy > H + 10) continue;
    // Your own skier is drawn last among equals, so it stays on top.
    list.push({ y: s.y + 18 + (s.self ? 0.5 : 0), draw: () => drawSkier(ctx, s, cam) });
  }
  list.sort((a, b) => a.y - b.y);
  for (const item of list) item.draw();

  // Bursts draw on top.
  for (const q of fx.particles) {
    ctx.fillStyle = q.col;
    ctx.fillRect(q.x | 0, (q.y - cam) | 0, 1, 1);
  }
  ctx.restore();
}

function drawSnow(ctx: Ctx, screen: Screen, view: View) {
  ctx.save();
  ctx.translate(-view.x, 0);
  const left = view.x - 4;
  const right = view.x + view.w + 4;

  ctx.fillStyle = 'rgba(90,65,35,0.22)';
  for (const s of screen.fx.snow) {
    if (s.x < left || s.x > right) continue;
    ctx.fillRect(s.x | 0, (s.y | 0) + s.size, s.size, 1);
  }

  ctx.fillStyle = COLORS.snow;
  for (const s of screen.fx.snow) {
    if (s.x < left || s.x > right) continue;
    ctx.fillRect(s.x | 0, s.y | 0, s.size, s.size);
  }
  ctx.restore();
}

function drawHud(ctx: Ctx, screen: Screen, view: View) {
  const W = view.w;
  const run = screen.game.run!;
  ctx.fillStyle = 'rgba(255,200,120,0.15)'; // heat haze
  ctx.fillRect(0, 0, W, 14);
  text(ctx, 'SCORE ' + (run.score | 0), 3, 10, '#fff', 8, 'left');
  text(ctx, (screen.game.camera() / 10 | 0) + 'm', W - 3, 10, '#fff', 8, 'right');
  const skull = getSprites().skull;
  for (let i = 0; i < run.lives; i++) ctx.drawImage(skull, 3 + i * 8, 15);
  if (screen.fx.msgT > 0) text(ctx, screen.fx.msg, W / 2, 120, COLORS.glow, 8);
}

function drawGameOver(ctx: Ctx, screen: Screen, view: View, prompts?: ScreenPrompts) {
  const W = view.w;
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillRect(0, 80, W, 80);
  text(ctx, 'DOOM HAS FALLEN', W / 2, 105, COLORS.red, 11);
  text(ctx, 'SCORE ' + (screen.game.run!.score | 0) + '   BEST ' + (screen.best | 0), W / 2, 125, '#fff', 8);
  drawPrompt(
    ctx,
    prompts?.gameOverPrompt ?? { text: 'SPACE / TAP to retry', color: COLORS.gold },
    W / 2,
    145,
    8,
  );
}

export function render(ctx: Ctx, screen: Screen, prompts?: ScreenPrompts) {
  // The canvas has as many pixels as the screen shows; draw in game units scaled
  // up, so sprites stay blocky while text renders sharp.
  const scale = ctx.canvas.height / H;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.imageSmoothingEnabled = false;
  const w = ctx.canvas.width / scale;
  const view: View = { w, x: viewX(screen, w) };

  drawBackground(ctx, screen, view);
  if (screen.phase === 'title' || !screen.game.run) {
    drawTitle(ctx, screen, view, prompts);
    drawSnow(ctx, screen, view);
    return;
  }
  drawScene(ctx, screen, view);
  drawSnow(ctx, screen, view);
  drawHud(ctx, screen, view);
  if (screen.game.run.over) drawGameOver(ctx, screen, view, prompts);
}
