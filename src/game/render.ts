import { HATS, OBJECT_SIZE, type SkierView } from '../engine';
import { COLORS, H, SLOPE_W } from './constants';
import type { Screen } from './screen';
import { HAT_OFFSET_Y, SPRITES, hatSprite } from './sprites';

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

function drawTitle(ctx: Ctx, screen: Screen, view: View) {
  const W = view.w;
  const hat = screen.game.profile.hat;
  ctx.fillStyle = COLORS.sun;
  ctx.beginPath();
  ctx.arc(W / 2 + 50, 30, 14, 0, Math.PI * 2);
  ctx.fill();
  text(ctx, 'DUNESDAY', W / 2, 70, COLORS.cloak, 18);
  text(ctx, 'Doom Skis the Desert', W / 2, 88, COLORS.metal, 8);
  ctx.drawImage(SPRITES.down, W / 2 - 11, 105, 22, 36);
  ctx.drawImage(hatSprite(HATS[hat]), W / 2 - 11, 105 + HAT_OFFSET_Y * 2, 22, 8);
  text(ctx, 'ARROWS / A-D steer', W / 2, 160, '#fff', 7);
  text(ctx, 'DOWN fast  UP brake', W / 2, 172, '#fff', 7);
  text(ctx, 'SPACE jump  coins = $', W / 2, 184, '#fff', 7);
  text(ctx, 'SPACE / TAP to start', W / 2, 206, blink(COLORS.gold, '#fff'), 8);
  text(ctx, 'BEST ' + (screen.best | 0), W / 2, 228, '#fff', 7);
}

function drawSkier(ctx: Ctx, s: SkierView, cam: number) {
  const x = Math.round(s.x);
  const y = Math.round(s.y - cam);
  ctx.fillStyle = 'rgba(80,50,20,0.35)';
  ctx.fillRect(x + 1, y + 16, 9, 2);
  if (s.inv > 0 && (s.inv >> 2) % 2) return; // invulnerability flicker
  const down = s.crashed || s.over;
  const top = Math.round(y - s.z);
  if (down) {
    ctx.drawImage(SPRITES.crash, x, top + 7);
    ctx.drawImage(hatSprite(HATS[s.hat]), x + 8, top + 15); // knocked off into the sand
  } else {
    ctx.drawImage(SPRITES[s.dir], x, top);
    ctx.drawImage(hatSprite(HATS[s.hat]), x, top + HAT_OFFSET_Y);
  }
  if (!s.self) text(ctx, s.name, x + 5, top - 5, '#fff', 6);
}

function drawScene(ctx: Ctx, screen: Screen, view: View) {
  const { game, fx } = screen;
  const run = game.run!;
  const cam = game.camera();
  ctx.save();
  ctx.translate(-view.x, 0);

  // Ski trails sit underneath everything.
  for (const q of fx.particles) {
    if (!q.trail) continue;
    ctx.fillStyle = q.col;
    ctx.fillRect(q.x | 0, (q.y - cam) | 0, 1, 1);
  }

  // Painter's order: things lower on the slope are drawn last.
  type Item = { y: number; draw: () => void };
  const list: Item[] = run.objects.map((o) => ({
    y: o.y + OBJECT_SIZE[o.type].h,
    draw: () => {
      if (o.dead) return;
      let y = Math.round(o.y - cam);
      if (o.type === 'coin') y += Math.round(Math.sin(o.t / 6));
      if (o.type === 'tumble') y -= Math.abs(Math.round(Math.sin(o.t / 8) * 3));
      ctx.drawImage(SPRITES[o.type], Math.round(o.x), y);
    },
  }));
  for (const s of game.skiers()) {
    const sy = s.y - cam;
    if (sy < -30 || sy > H + 10) continue;
    // Your own skier is drawn last among equals, so it stays on top.
    list.push({ y: s.y + 18 + (s.self ? 0.5 : 0), draw: () => drawSkier(ctx, s, cam) });
  }
  list.sort((a, b) => a.y - b.y);
  for (const item of list) item.draw();

  // Bursts draw on top.
  for (const q of fx.particles) {
    if (q.trail) continue;
    ctx.fillStyle = q.col;
    ctx.fillRect(q.x | 0, (q.y - cam) | 0, 1, 1);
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
  for (let i = 0; i < run.lives; i++) ctx.drawImage(SPRITES.skull, 3 + i * 8, 15);
  if (screen.fx.msgT > 0) text(ctx, screen.fx.msg, W / 2, 120, COLORS.glow, 8);
}

function drawGameOver(ctx: Ctx, screen: Screen, view: View) {
  const W = view.w;
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillRect(0, 80, W, 80);
  text(ctx, 'DOOM HAS FALLEN', W / 2, 105, COLORS.red, 11);
  text(ctx, 'SCORE ' + (screen.game.run!.score | 0) + '   BEST ' + (screen.best | 0), W / 2, 125, '#fff', 8);
  text(ctx, 'SPACE / TAP to retry', W / 2, 145, COLORS.gold, 8);
}

export function render(ctx: Ctx, screen: Screen) {
  // The canvas has as many pixels as the screen shows; draw in game units scaled
  // up, so sprites stay blocky while text renders sharp.
  const scale = ctx.canvas.height / H;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.imageSmoothingEnabled = false;
  const w = ctx.canvas.width / scale;
  const view: View = { w, x: viewX(screen, w) };

  drawBackground(ctx, screen, view);
  if (screen.phase === 'title' || !screen.game.run) {
    drawTitle(ctx, screen, view);
    return;
  }
  drawScene(ctx, screen, view);
  drawHud(ctx, screen, view);
  if (screen.game.run.over) drawGameOver(ctx, screen, view);
}
