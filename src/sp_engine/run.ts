import { PLAYER_SCREEN_Y, SLOPE_W, START_LIVES } from './constants';
import { OBJECT_SIZE, slopeObject, spawnGap } from './slope';
import type { Controls, GameEvent, Run } from './types';

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Base downhill speed at the top of the slope. */
export const BASE_SPEED = 2.6;

/** A new run at the top of the slope with the given seed and starting lane. */
export function createRun(seed: number, startX = SLOPE_W / 2 - 5): Run {
  return {
    seed,
    tick: 0,
    player: { x: startX, y: PLAYER_SCREEN_Y, vx: 0, z: 0, vz: 0, dir: 'down', inv: 0 },
    speed: BASE_SPEED,
    crashT: 0,
    lives: START_LIVES,
    score: 0,
    over: false,
    objects: [],
    // Space also starts a run, so the key must be let go before the first jump.
    jumpHeld: true,
    nextIndex: 0,
    nextDist: spawnGap(0),
  };
}

/** How far the skier has travelled down the slope. Also the top of their view. */
export function distance(run: Run): number {
  return run.player.y - PLAYER_SCREEN_Y;
}

function overlaps(a: Box, b: Box) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function steer(run: Run, input: Controls) {
  const p = run.player;
  if (input.left) p.vx -= 0.18;
  if (input.right) p.vx += 0.18;
  p.vx *= 0.88;
  p.x = Math.max(4, Math.min(SLOPE_W - 15, p.x + p.vx));
  p.dir = p.vx < -0.5 ? 'left' : p.vx > 0.5 ? 'right' : 'down';
  const target = BASE_SPEED + distance(run) / 4000;
  run.speed += (target - run.speed) * 0.03;
  if (p.inv > 0) p.inv--;
}

/** Upward speed of a jump; lower than a ramp launch, enough to clear one obstacle. */
const JUMP_VZ = 1.9;

function jump(run: Run, input: Controls, events: GameEvent[]) {
  const p = run.player;
  if (input.jump && !run.jumpHeld && p.z === 0 && p.vz === 0) {
    p.vz = JUMP_VZ;
    events.push({ type: 'jump', x: p.x + 5, y: p.y + 17, ramp: false });
  }
}

/** Returns false when the crash ended the run. */
function recoverFromCrash(run: Run, events: GameEvent[]): boolean {
  run.crashT--;
  run.speed = Math.max(0, run.speed - 0.05);
  if (run.crashT > 0) return true;
  if (run.lives <= 0) {
    run.over = true;
    events.push({ type: 'over', score: run.score });
    return false;
  }
  run.player.inv = 90;
  run.speed = BASE_SPEED;
  return true;
}

function updateJump(run: Run, events: GameEvent[]) {
  const p = run.player;
  if (p.z <= 0 && p.vz <= 0) return;
  p.z += p.vz;
  p.vz -= 0.12;
  if (p.z <= 0) {
    p.z = 0;
    p.vz = 0;
    events.push({ type: 'land', x: p.x + 5, y: p.y + 17 });
  }
}

/** Brings the objects within sight into the run. */
function spawnObjects(run: Run) {
  const dist = distance(run);
  while (run.nextDist < dist) {
    run.objects.push(slopeObject(run.seed, run.nextIndex, run.nextDist));
    run.nextIndex++;
    run.nextDist += spawnGap(run.nextDist);
  }
}

function updateObjects(run: Run, events: GameEvent[]) {
  const p = run.player;
  const playerBox = { x: p.x + 2, y: p.y + 10, w: 7, h: 8 };

  for (const o of run.objects) {
    o.t++;
    o.x += o.vx;
    if (o.x < 0 || o.x > SLOPE_W - 8) o.vx *= -1;

    if (o.dead || run.crashT > 0) continue;
    const s = OBJECT_SIZE[o.type];
    // Only the base of each object is solid.
    const box = { x: o.x + 1, y: o.y + s.h - 4, w: s.w - 2, h: 4 };
    if (!overlaps(playerBox, box)) continue;

    switch (o.type) {
      case 'coin':
        o.dead = true;
        run.score += 50;
        events.push({ type: 'coin', x: o.x + 2, y: o.y + 2 });
        continue;
      case 'flag':
        o.dead = true;
        run.score += 200;
        events.push({ type: 'flag', x: o.x + 2, y: o.y });
        continue;
      case 'ramp':
        if (p.z === 0) {
          p.vz = 2.6 + run.speed * 0.3;
          events.push({ type: 'jump', x: p.x + 5, y: p.y + 17, ramp: true });
        }
        continue;
    }

    if (p.z > 6 || p.inv > 0) continue;

    // Crash. Tumbleweeds and skulls shatter; cacti and rocks stay.
    o.dead = o.type === 'tumble' || o.type === 'skull';
    run.lives--;
    run.crashT = 60;
    p.vx = 0;
    events.push({ type: 'crash', x: p.x + 5, y: p.y + 10 });
  }

  const top = distance(run) - 20;
  run.objects = run.objects.filter((o) => o.y > top && !(o.dead && o.type !== 'cactus' && o.type !== 'rock'));
}

/** Advances the run by one tick and returns what happened. */
export function step(run: Run, input: Controls): GameEvent[] {
  const events: GameEvent[] = [];
  if (run.over) return events;
  run.tick++;

  if (run.crashT > 0) {
    if (!recoverFromCrash(run, events)) return events;
  } else {
    steer(run, input);
    jump(run, input, events);
  }
  run.jumpHeld = input.jump;

  updateJump(run, events);

  run.player.y += run.speed;
  run.score += run.speed * 0.1 * (run.player.z > 0 ? 2 : 1);

  spawnObjects(run);
  updateObjects(run, events);
  return events;
}
