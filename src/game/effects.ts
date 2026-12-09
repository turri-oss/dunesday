import type { GameEvent } from '../engine';
import { COLORS, CRASH_LINES, H, SLOPE_W } from './constants';

/** Dunes also cover this much sand beyond each edge of the slope, for wide screens. */
const DUNE_MARGIN = 300;
const DUNE_COUNT = Math.round((40 * (SLOPE_W + 2 * DUNE_MARGIN)) / 160);

function duneX() {
  return -DUNE_MARGIN + Math.random() * (SLOPE_W + 2 * DUNE_MARGIN);
}

/** Positions are slope coordinates, like the engine's. */
export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  col: string;
  /** Ski trail pixels stay where they were left on the sand. */
  trail?: boolean;
}

/** Shading streaks on the sand: x on the slope, y on the screen. */
export interface Dune {
  x: number;
  y: number;
  w: number;
}

/**
 * Everything that is only for show: particles, the background streaks and the
 * message in the middle of the screen. Driven by the engine's events.
 */
export class Effects {
  particles: Particle[] = [];
  dunes: Dune[] = [];
  msg = '';
  msgT = 0;

  reset() {
    this.particles = [];
    this.dunes = Array.from({ length: DUNE_COUNT }, () => ({
      x: duneX(),
      y: Math.random() * H,
      w: 10 + Math.random() * 20,
    }));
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

  /** Leaves ski tracks behind a skier on the sand whose sprite is at (x, y). */
  trail(x: number, y: number) {
    if (Math.random() >= 0.6) return;
    this.particles.push({ x: x + 3 + Math.random() * 5, y: y + 17, vx: 0, vy: 0, life: 30, col: COLORS.trail, trail: true });
  }

  /** Advances one tick; `cameraDy` is how far the view moved down the slope. */
  tick(cameraDy: number) {
    if (this.msgT > 0) this.msgT--;
    for (const d of this.dunes) {
      d.y -= cameraDy;
      if (d.y < -5) {
        d.y = H + 5;
        d.x = duneX();
      }
    }
    for (const q of this.particles) {
      if (!q.trail) {
        // Bursts move on the screen, not on the slope, so they ride along with the view.
        q.x += q.vx;
        q.y += q.vy + cameraDy;
        q.vy += 0.08;
      }
      q.life--;
    }
    this.particles = this.particles.filter((q) => q.life > 0);
  }
}
