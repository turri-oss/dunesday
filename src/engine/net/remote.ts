/**
 * Dead-reckoning prediction and smoothing for remote peer skiers between 15 Hz
 * state snapshots.
 * Functional specs: engine:remote-skier-prediction
 */

import { SLOPE_W } from '../constants';
import type { HatColor } from '../profile';
import type { Pose } from '../types';
import type { SkierState } from './protocol';

const MAX_PREDICT_TICKS = 15;
const POSES: readonly Pose[] = ['down', 'left', 'right'];

export interface RemoteSkier {
  id: string;
  name: string;
  hat: HatColor;
  state: SkierState | null;
  receivedTick: number;
  x: number;
  y: number;
  z: number;
  dir: Pose;
  shownRun: number;
}

/** engine:remote-skier-prediction - tracks and dead-reckons peer skiers in a room. */
export class RemoteSkiers {
  readonly all = new Map<string, RemoteSkier>();

  /** engine:remote-skier-prediction - registers a newly joined peer skier. */
  add(id: string, name: string, hat: HatColor): void {
    this.all.set(id, {
      id,
      name,
      hat,
      state: null,
      receivedTick: 0,
      x: SLOPE_W / 2 - 5,
      y: 0,
      z: 0,
      dir: 'down',
      shownRun: -1,
    });
  }

  /** engine:remote-skier-prediction - updates a peer's display name and hat colour. */
  setProfile(id: string, name: string, hat: HatColor): void {
    const r = this.all.get(id);
    if (!r) return;
    r.name = name;
    r.hat = hat;
  }

  /** engine:remote-skier-prediction - records a peer's latest state snapshot and tick. */
  setState(id: string, state: SkierState, tick: number): void {
    const r = this.all.get(id);
    if (!r) return;
    r.state = state;
    r.receivedTick = tick;
  }

  /** engine:remote-skier-prediction - removes a peer skier. */
  remove(id: string): void {
    this.all.delete(id);
  }

  /** engine:remote-skier-prediction - clears all tracked peer skiers. */
  clear(): void {
    this.all.clear();
  }

  /** engine:remote-skier-prediction - predicts and eases all peer positions for the current tick. */
  update(tick: number): void {
    for (const r of this.all.values()) {
      const s = r.state;
      if (!s) continue;

      let tx: number;
      let ty: number;
      if (!s.crashed && !s.over) {
        const age = Math.max(0, Math.min(MAX_PREDICT_TICKS, tick - r.receivedTick));
        tx = Math.max(4, Math.min(SLOPE_W - 15, s.x + (s.vx * (1 - 0.88 ** age)) / 0.12));
        ty = s.y + s.speed * age;
      } else {
        tx = s.x;
        ty = s.y;
      }

      if (r.shownRun !== s.run || Math.abs(r.y - ty) > 80) {
        r.x = tx;
        r.y = ty;
        r.shownRun = s.run;
      } else {
        r.x += (tx - r.x) * 0.3;
        r.y += (ty - r.y) * 0.3;
      }

      r.z = s.z;
      r.dir = POSES[s.dir];
    }
  }
}
