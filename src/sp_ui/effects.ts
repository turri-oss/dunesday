import type { GameEvent } from '../sp_engine';
import { COLORS, CRASH_LINES, H, SLOPE_W } from './constants';

/** Dunes and snow also cover this much sand beyond each edge of the slope, for wide screens. */
const DUNE_MARGIN = 300;
const SPAN_W = SLOPE_W + 2 * DUNE_MARGIN;
const DUNE_COUNT = Math.round((40 * SPAN_W) / 160);
const SNOW_COUNT = 160;

/** Ticks a carved ski track stays on the sand before wind fills it in. */
const TRACK_LIFE = 120;

function spanX() {
  return -DUNE_MARGIN + Math.random() * SPAN_W;
}

function createDunes(): Dune[] {
  return Array.from({ length: DUNE_COUNT }, () => ({
    x: spanX(),
    y: Math.random() * H,
    w: 10 + Math.random() * 20,
  }));
}

function createSnow(): Snowflake[] {
  return Array.from({ length: SNOW_COUNT }, () => {
    const big = Math.random() < 0.22;
    return {
      x: spanX(),
      y: Math.random() * H,
      vx: 0.15 + Math.random() * 0.25,
      vy: big ? 0.9 + Math.random() * 0.45 : 0.45 + Math.random() * 0.45,
      size: big ? 2 : 1,
      phase: Math.random() * Math.PI * 2,
    };
  });
}

/** Positions are slope coordinates, like the engine's. */
export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  col: string;
}

/** One connected step of a skier's tracks on the sand, in slope coordinates. */
export interface Track {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  life: number;
}

/** Shading streaks on the sand: x on the slope, y on the screen. */
export interface Dune {
  x: number;
  y: number;
  w: number;
}

/** Falling snow: x across the slope span, y on the screen. */
export interface Snowflake {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: 1 | 2;
  phase: number;
}

/**
 * Everything that is only for show: particles, carved ski tracks, falling snow,
 * the background streaks and the message in the middle of the screen.
 */
export class Effects {
  particles: Particle[] = [];
  tracks: Track[] = [];
  dunes: Dune[] = createDunes();
  snow: Snowflake[] = createSnow();
  msg = '';
  msgT = 0;
  private snowT = 0;
  private lastTrack = new Map<string, { x: number; y: number }>();

  reset() {
    this.particles = [];
    this.tracks = [];
    this.lastTrack.clear();
    this.dunes = createDunes();
    this.say('DOOM DESCENDS!', 90);
  }

  say(msg: string, ticks: number) {
    this.msg = msg;
    this.msgT = ticks;
  }

  burst(x: number, y: number, col: string, n = 12) {
    for (let i = 0; i < n; i++) {
      this.particles.push({
        x,
        y,
        vx: (Math.random() - 0.5) * 2.5,
        vy: (Math.random() - 0.8) * 2,
        life: 30 + Math.random() * 20,
        col,
      });
    }
  }

  handle(events: GameEvent[]) {
    for (const e of events) {
      switch (e.type) {
        case 'coin':
          this.burst(e.x, e.y, COLORS.gold, 8);
          break;
        case 'flag':
          this.say('GLORY TO LATVERIA!', 60);
          break;
        case 'jump':
          if (e.ramp) this.say('AIR DOOM!', 40);
          else this.burst(e.x, e.y, COLORS.duneShade, 4);
          break;
        case 'land':
          this.burst(e.x, e.y, COLORS.duneShade, 6);
          break;
        case 'crash':
          this.burst(e.x, e.y, COLORS.cloak, 14);
          this.say(CRASH_LINES[Math.floor(Math.random() * CRASH_LINES.length)], 60);
          break;
      }
    }
  }

  /** Carves ski tracks behind a grounded skier, or lifts them when airborne/crashed. */
  trail(id: string, x: number, y: number, grounded = true) {
    if (!grounded) {
      this.lastTrack.delete(id);
      return;
    }
    const sy = y + 16;
    const prev = this.lastTrack.get(id);
    if (prev && Math.hypot(x - prev.x, sy - prev.y) < 24) {
      this.tracks.push({ x0: prev.x, y0: prev.y, x1: x, y1: sy, life: TRACK_LIFE });
    }
    this.lastTrack.set(id, { x, y: sy });
  }

  /** Drifts snowflakes down the screen, including on the title and game-over screens. */
  tickSnow() {
    this.snowT++;
    for (const s of this.snow) {
      s.x += s.vx + Math.sin(this.snowT * 0.03 + s.phase) * 0.18;
      s.y += s.vy;
      if (s.y > H + 3) {
        s.y = -3;
        s.x = spanX();
      }
      if (s.x > SLOPE_W + DUNE_MARGIN) s.x -= SPAN_W;
      else if (s.x < -DUNE_MARGIN) s.x += SPAN_W;
    }
  }

  /** Advances one gameplay tick; `cameraDy` is how far the view moved down the slope. */
  tick(cameraDy: number) {
    if (this.msgT > 0) this.msgT--;
    for (const d of this.dunes) {
      d.y -= cameraDy;
      if (d.y < -5) {
        d.y = H + 5;
        d.x = spanX();
      }
    }
    for (const q of this.particles) {
      // Bursts move on the screen, not on the slope, so they ride along with the view.
      q.x += q.vx;
      q.y += q.vy + cameraDy;
      q.vy += 0.08;
      q.life--;
    }
    this.particles = this.particles.filter((q) => q.life > 0);
    for (const t of this.tracks) t.life--;
    this.tracks = this.tracks.filter((t) => t.life > 0);
  }
}
