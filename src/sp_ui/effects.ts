import type { GameEvent } from '../sp_engine';
import { COLORS, CRASH_LINES, H, SLOPE_W } from './constants';

/** Dunes also cover this much sand beyond each edge of the slope, for wide screens. */
const DUNE_MARGIN = 300;
const SPAN_W = SLOPE_W + 2 * DUNE_MARGIN;
const DUNE_COUNT = Math.round((40 * SPAN_W) / 160);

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

/** Positions are slope coordinates, like the engine's. */
export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  col: string;
}

/** Shading streaks on the sand: x on the slope, y on the screen. */
export interface Dune {
  x: number;
  y: number;
  w: number;
}

/**
 * Core visual feedback: particle bursts, background dune streaks, and the
 * announcement message in the middle of the screen.
 */
export class Effects {
  particles: Particle[] = [];
  dunes: Dune[] = createDunes();
  msg = '';
  msgT = 0;

  reset() {
    this.particles = [];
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
  }
}
