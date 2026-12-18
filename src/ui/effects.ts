/**
 * Visual effects manager: particles, scrolling dune streaks, and centre-screen announcements.
 * Functional specs: ui:visual-effects-and-sprites
 */

import { H, type GameEvent } from '../engine';
import { COLORS, CRASH_LINES } from './constants';

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  col: string;
}

export interface Dune {
  x: number;
  y: number;
  w: number;
}

const DUNE_MARGIN = 300;
const SPAN_W = 1000;
const DUNE_COUNT = 250;

// ui:visual-effects-and-sprites - particle bursts, dunes, and announcements
export class Effects {
  particles: Particle[] = [];
  dunes: Dune[] = [];
  msg = '';
  msgT = 0;

  constructor() {
    this.initDunes();
  }

  private initDunes(): void {
    this.dunes = [];
    for (let i = 0; i < DUNE_COUNT; i++) {
      this.dunes.push({
        x: -DUNE_MARGIN + Math.random() * SPAN_W,
        y: Math.random() * H,
        w: 10 + Math.random() * 20,
      });
    }
  }

  reset(): void {
    this.particles = [];
    this.initDunes();
    this.say('DOOM DESCENDS!', 90);
  }

  say(msg: string, ticks: number): void {
    this.msg = msg;
    this.msgT = ticks;
  }

  burst(x: number, y: number, col: string, n = 12): void {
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

  handle(events: GameEvent[]): void {
    for (const ev of events) {
      if (ev.type === 'jump') {
        if (ev.ramp) {
          this.say('AIR DOOM!', 40);
        } else {
          this.burst(ev.x, ev.y, COLORS.duneShade, 4);
        }
      } else if (ev.type === 'land') {
        this.burst(ev.x, ev.y, COLORS.duneShade, 6);
      } else if (ev.type === 'crash') {
        this.burst(ev.x, ev.y, COLORS.cloak, 14);
        const line = CRASH_LINES[Math.floor(Math.random() * CRASH_LINES.length)];
        this.say(line, 60);
      }
    }
  }

  tick(cameraDy: number): void {
    if (this.msgT > 0) this.msgT--;

    for (const d of this.dunes) {
      d.y -= cameraDy;
      if (d.y < -5) {
        d.y = H + 5;
        d.x = -DUNE_MARGIN + Math.random() * SPAN_W;
      }
    }

    for (const p of this.particles) {
      p.x += p.vx;
      p.y += p.vy + cameraDy;
      p.vy += 0.08;
      p.life--;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
  }
}
