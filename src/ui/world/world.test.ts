/**
 * Unit tests for all standalone world plug-in modules.
 * Functional specs: ui:world-hazards, ui:world-pickups-and-ramps, ui:world-sandworms, ui:world-atmosphere
 */

import { describe, it, expect, vi } from 'vitest';
import { createWorldElement as createCactus } from './cactus';
import { createWorldElement as createRock } from './rock';
import { createWorldElement as createSkull } from './skull';
import { createWorldElement as createTumbleweed } from './tumbleweed';
import { createWorldElement as createCoin } from './coin';
import { createWorldElement as createFlag } from './flag';
import { createWorldElement as createRamp } from './ramp';
import { createWorldElement as createSandworm } from './sandworm';
import { createWorldElement as createSnowfall } from './snowfall';
import { createWorldElement as createTracks } from './tracks';

function mockCtx() {
  return {
    fillStyle: '',
    globalAlpha: 1,
    fillRect: vi.fn(),
    drawImage: vi.fn(),
  } as unknown as CanvasRenderingContext2D;
}

// ui:world-hazards - cactus, rock, skull, tumbleweed
describe('world-hazards', () => {
  it('spawns deterministic hazards and crashes grounded skiers but clears airborne skiers', () => {
    for (const create of [createCactus, createRock, createSkull, createTumbleweed]) {
      const el = create({ fieldWidth: 400, viewHeight: 240 });
      el.step(42, 0);
      const ctx = mockCtx();
      const drawables = el.drawables(ctx, 0);
      expect(drawables.length).toBeGreaterThan(0);

      // Airborne above CLEAR_Z = 6 clears hazards
      const airborne = el.interact({
        playerBox: { x: 0, y: 0, w: 400, h: 1000 },
        z: 10,
        crashed: false,
        invulnerable: false,
      });
      expect(airborne).toEqual([]);

      // Grounded hit crashes
      const hit = el.interact({
        playerBox: { x: 0, y: 0, w: 400, h: 1000 },
        z: 0,
        crashed: false,
        invulnerable: false,
      });
      expect(hit).toEqual([{ type: 'crash' }]);
    }
  });
});

// ui:world-pickups-and-ramps - coin, flag, ramp
describe('world-pickups-and-ramps', () => {
  it('coin awards 50 points and gold burst', () => {
    const coin = createCoin({ fieldWidth: 400, viewHeight: 240 });
    coin.step(7, 0);
    const outcomes = coin.interact({
      playerBox: { x: 0, y: 0, w: 400, h: 1000 },
      crashed: false,
    });
    expect(outcomes.some((o) => o.type === 'score' && o.points === 50)).toBe(true);
    expect(outcomes.some((o) => o.type === 'burst' && o.color === '#ffd23f')).toBe(true);
  });

  it('flag awards 200 points and announces GLORY TO LATVERIA!', () => {
    const flag = createFlag({ fieldWidth: 400, viewHeight: 240 });
    flag.step(7, 0);
    const outcomes = flag.interact({
      playerBox: { x: 0, y: 0, w: 400, h: 1000 },
      crashed: false,
    });
    expect(outcomes.some((o) => o.type === 'score' && o.points === 200)).toBe(true);
    expect(outcomes.some((o) => o.type === 'say' && o.text === 'GLORY TO LATVERIA!')).toBe(true);
  });

  it('ramp launches grounded skier and announces AIR DOOM!', () => {
    const ramp = createRamp({ fieldWidth: 400, viewHeight: 240 });
    ramp.step(7, 0);
    const outcomes = ramp.interact({
      playerBox: { x: 0, y: 0, w: 400, h: 1000 },
      z: 0,
      speed: 3,
      crashed: false,
    });
    expect(outcomes.some((o) => o.type === 'launch' && o.vz > 2.6)).toBe(true);
    expect(outcomes.some((o) => o.type === 'say' && o.text === 'AIR DOOM!')).toBe(true);
  });
});

// ui:world-sandworms - sandworm eruption and devouring
describe('world-sandworms', () => {
  it('erupts at tick 24 and devours overlapping grounded skier', () => {
    const worm = createSandworm({ fieldWidth: 400, viewHeight: 240 });
    let bursts: Array<{ x: number; y: number; color: string; count: number }> = [];
    for (let t = 0; t < 24; t++) {
      bursts = worm.step(123, 200);
    }
    expect(bursts.length).toBe(2);

    const outcomes = worm.interact({
      playerBox: { x: 0, y: 0, w: 400, h: 1000 },
      z: 0,
      crashed: false,
      peers: [{ id: 'p1', box: { x: 0, y: 0, w: 400, h: 1000 }, z: 0, down: true }],
    });
    expect(outcomes.some((o) => o.type === 'devour' && o.targetId === 'self')).toBe(true);
    expect(outcomes.some((o) => o.type === 'devour' && o.targetId === 'p1')).toBe(true);
  });
});

// ui:world-atmosphere - snowfall and tracks
describe('world-atmosphere', () => {
  it('snowfall ticks and draws overlay', () => {
    const snow = createSnowfall({ fieldWidth: 400, viewHeight: 240 });
    snow.tickAmbient();
    const ctx = mockCtx();
    snow.drawOverlay(ctx, 0, 400);
    expect(ctx.fillRect).toHaveBeenCalled();
  });

  it('tracks records grounded skier segments and draws ground grooves', () => {
    const tracks = createTracks();
    tracks.recordSkier('self', 100, 50, true);
    tracks.recordSkier('self', 100, 55, true);
    const ctx = mockCtx();
    tracks.drawGround(ctx, 0);
    expect(ctx.fillRect).toHaveBeenCalled();
    tracks.tickPlay();
  });
});
