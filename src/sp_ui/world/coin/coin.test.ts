import { describe, expect, it, vi } from 'vitest';
import { COIN_POINTS, Coins, slopeCoin } from './coin';
import { COIN_SIZE, getCoinSprite } from './sprites';

describe('Coins standalone pickup', () => {
  it('builds a coin sprite matching COIN_SIZE and spawns deterministically', () => {
    const spy = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    const sprite = getCoinSprite();
    spy.mockRestore();
    expect({ w: sprite.width, h: sprite.height }).toEqual(COIN_SIZE);
    expect(slopeCoin(123, 5, 200)).toEqual(slopeCoin(123, 5, 200));
  });

  it('awards COIN_POINTS and removes the coin when collected', () => {
    const coins = new Coins();
    coins.items = [{ id: 0, x: 60, y: 140, t: 0 }];

    const picked = coins.collect({ x: 60, y: 140, w: 7, h: 8 });
    expect(picked).toHaveLength(1);
    expect(picked[0].points).toBe(COIN_POINTS);
    expect(coins.items).toHaveLength(0);
  });
});
