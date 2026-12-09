import { SLOPE_W } from '../constants';
import type { HatColor } from '../profile';
import type { Pose } from '../types';
import type { SkierState } from './protocol';

const POSES: Pose[] = ['down', 'left', 'right'];

/** Latest state to keep predicting from before treating it as stale. */
const MAX_PREDICT_TICKS = 15;

export interface RemoteSkier {
  id: string;
  name: string;
  hat: HatColor;
  /** Latest state received, or null before the first one arrives. */
  state: SkierState | null;
  /** Engine tick when `state` arrived. */
  receivedTick: number;
  /** Smoothed position, as shown. */
  x: number;
  y: number;
  z: number;
  dir: Pose;
  shownRun: number;
}

/**
 * The other players in the room. Their states arrive about 15 times a second;
 * this predicts where each skier is now and eases towards it, every tick.
 */
export class RemoteSkiers {
  readonly all = new Map<string, RemoteSkier>();

  add(id: string, name: string, hat: HatColor) {
    this.all.set(id, { id, name, hat, state: null, receivedTick: 0, x: 0, y: 0, z: 0, dir: 'down', shownRun: -1 });
  }

  setProfile(id: string, name: string, hat: HatColor) {
    const r = this.all.get(id);
    if (r) Object.assign(r, { name, hat });
  }

  setState(id: string, state: SkierState, tick: number) {
    const r = this.all.get(id);
    if (r) Object.assign(r, { state, receivedTick: tick });
  }

  remove(id: string) {
    this.all.delete(id);
  }

  clear() {
    this.all.clear();
  }

  update(tick: number) {
    for (const r of this.all.values()) {
      const s = r.state;
      if (!s) continue;
      const moving = !s.crashed && !s.over;
      const age = Math.min(MAX_PREDICT_TICKS, tick - r.receivedTick);
      // Steering speed decays by 0.88 a tick in the engine; this sums it over `age` ticks.
      const tx = moving ? Math.max(4, Math.min(SLOPE_W - 15, s.x + (s.vx * (1 - 0.88 ** age)) / 0.12)) : s.x;
      const ty = moving ? s.y + s.speed * age : s.y;
      if (r.shownRun !== s.run || Math.abs(r.y - ty) > 80) {
        r.x = tx;
        r.y = ty;
        r.shownRun = s.run;
      }
      r.x += (tx - r.x) * 0.3;
      r.y += (ty - r.y) * 0.3;
      r.z = s.z;
      r.dir = POSES[s.dir];
    }
  }
}
