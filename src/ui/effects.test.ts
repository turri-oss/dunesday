/**
 * Unit tests for Effects and pixel-art sprites.
 * Functional specs: ui:visual-effects-and-sprites
 */

import { describe, it, expect } from 'vitest';
import { H } from '../engine';
import { COLORS, CRASH_LINES } from './constants';
import { Effects } from './effects';
import { hatSprite, sprites } from './sprites';

// ui:visual-effects-and-sprites - Effects and sprite atlas tests
describe('Effects & sprites', () => {
  it('resets particles, initializes 250 dunes, and announces DOOM DESCENDS!', () => {
    const fx = new Effects();
    fx.burst(10, 20, COLORS.gold, 5);
    expect(fx.particles.length).toBe(5);

    fx.reset();
    expect(fx.particles.length).toBe(0);
    expect(fx.dunes.length).toBe(250);
    expect(fx.msg).toBe('DOOM DESCENDS!');
    expect(fx.msgT).toBe(90);
  });

  it('handles jump, ramp jump, land, and crash events', () => {
    const fx = new Effects();
    fx.handle([{ type: 'jump', x: 50, y: 80, ramp: false }]);
    expect(fx.particles.length).toBe(4);

    fx.handle([{ type: 'jump', x: 50, y: 80, ramp: true }]);
    expect(fx.msg).toBe('AIR DOOM!');
    expect(fx.msgT).toBe(40);

    fx.handle([{ type: 'land', x: 50, y: 80 }]);
    expect(fx.particles.length).toBe(10);

    fx.handle([{ type: 'crash', x: 50, y: 80 }]);
    expect(fx.particles.length).toBe(24);
    expect(CRASH_LINES).toContain(fx.msg);
    expect(fx.msgT).toBe(60);
  });

  it('ticks dunes, particles, and announcement timer', () => {
    const fx = new Effects();
    fx.say('TEST', 2);
    fx.dunes = [{ x: 10, y: -4, w: 15 }];
    fx.particles = [{ x: 0, y: 0, vx: 1, vy: 1, life: 1, col: '#fff' }];

    fx.tick(2);
    expect(fx.msgT).toBe(1);
    expect(fx.dunes[0].y).toBe(H + 5);
    expect(fx.particles.length).toBe(0);
  });

  it('provides properly sized sprites and caches hatSprite', () => {
    expect(sprites.down.width).toBe(11);
    expect(sprites.down.height).toBe(18);
    expect(sprites.crash.width).toBe(11);
    expect(sprites.crash.height).toBe(11);
    expect(sprites.life.width).toBe(6);
    expect(sprites.life.height).toBe(6);

    const h1 = hatSprite('red');
    const h2 = hatSprite('red');
    expect(h1).toBe(h2);
    expect(h1.width).toBe(11);
    expect(h1.height).toBe(4);
  });
});
