import { H, SLOPE_W } from './constants';
import { mix, rng } from './rng';
import type { ObstacleType, SlopeObject } from './types';

/** Size of each object's sprite; only the bottom 4 rows are solid. */
export const OBJECT_SIZE: Record<ObstacleType, { w: number; h: number }> = {
  cactus: { w: 8, h: 10 },
  rock: { w: 8, h: 5 },
  skull: { w: 6, h: 6 },
  tumble: { w: 7, h: 7 },
  coin: { w: 5, h: 5 },
  ramp: { w: 13, h: 5 },
  flag: { w: 5, h: 6 },
};

/** Slope width the obstacle spacing was tuned for; wider slopes get proportionally more. */
const TUNED_WIDTH = 160;

/** Distance between objects; moderately brisk from the start and tightening further down the slope. */
export function spawnGap(dist: number): number {
  return (Math.max(11, 25 - dist / 600) * TUNED_WIDTH) / SLOPE_W;
}

function pickType(r: number): ObstacleType {
  if (r < 0.3) return 'cactus';
  if (r < 0.5) return 'rock';
  if (r < 0.61) return 'skull';
  if (r < 0.74) return 'tumble';
  if (r < 0.9) return 'coin';
  if (r < 0.96) return 'ramp';
  return 'flag';
}

/**
 * The object with the given index on the slope. It depends only on the seed,
 * the index and the distance at which it appears, so every player sees the
 * same object in the same place.
 */
export function slopeObject(seed: number, index: number, dist: number): SlopeObject {
  const rand = rng(mix(seed, index));
  const type = pickType(rand());
  const x = 6 + rand() * (SLOPE_W - 20);
  const vx = type === 'tumble' ? (rand() < 0.5 ? -1 : 1) * (0.4 + rand() * 0.6) : 0;
  // It appears just below the bottom of the view of a skier who has travelled `dist`.
  return { id: index, type, x, y: dist + H + 10, vx, t: 0 };
}
