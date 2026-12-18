/**
 * Screen controller managing title/play phases, best score, hat customization, and world plug-ins.
 * Functional specs: ui:screen-controller
 */

import {
  H,
  SLOPE_W,
  nextHat,
  randomHatColor,
  type Controls,
  type Game,
  type SkierView,
} from '../engine';
import { BEST_SCORE_KEY, COLORS, CRASH_LINES } from './constants';
import { Effects } from './effects';

export type Phase = 'title' | 'play';

export interface PromptLine {
  text: string;
  color?: string;
  blinkTo?: string;
  size?: number;
}

export interface ScreenPrompts {
  subtitle?: PromptLine;
  startPrompt?: PromptLine;
  footer?: PromptLine;
  gameOverPrompt?: PromptLine;
}

export interface SceneItem {
  y: number;
  draw: () => void;
}

export interface WorldHitBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface WorldOptions {
  fieldWidth?: number;
  viewHeight?: number;
}

export type WorldOutcome =
  | { type: 'score'; points: number }
  | { type: 'launch'; vz: number }
  | { type: 'crash' }
  | { type: 'devour'; targetId: string }
  | { type: 'burst'; x: number; y: number; color: string; count: number }
  | { type: 'say'; text: string; ticks: number };

export interface WorldElement {
  reset?(): void;
  tickAmbient?(): void;
  step?(seed: number, cameraY: number): Array<{ x: number; y: number; color: string; count: number }> | void;
  interact?(ctx: {
    playerBox: WorldHitBox;
    z: number;
    speed: number;
    crashed: boolean;
    invulnerable: boolean;
    peers: Array<{ id: string; box: WorldHitBox; z: number; down: boolean }>;
  }): WorldOutcome[];
  recordSkier?(id: string, x: number, y: number, grounded: boolean): void;
  tickPlay?(): void;
  drawGround?(ctx: CanvasRenderingContext2D, cameraY: number): void;
  drawables?(ctx: CanvasRenderingContext2D, cameraY: number): SceneItem[];
  drawOverlay?(ctx: CanvasRenderingContext2D, viewX: number, viewWidth: number): void;
}

interface WorldModule {
  createWorldElement?: (options?: WorldOptions) => WorldElement;
}

const worldModules = import.meta.glob<WorldModule>('./world/*/index.ts', { eager: true });

function loadBest(): number {
  try {
    return Number(localStorage.getItem(BEST_SCORE_KEY)) || 0;
  } catch {
    return 0;
  }
}

function saveBest(score: number): void {
  try {
    localStorage.setItem(BEST_SCORE_KEY, String(score));
  } catch {
    // ignore storage errors
  }
}

// ui:screen-controller - title/play phases, best score, hat controls, and world orchestration
export class Screen {
  phase: Phase = 'title';
  best: number;
  readonly fx = new Effects();
  readonly game: Game;
  private readonly startRun: (game: Game) => boolean;
  private readonly world: WorldElement[];
  private readonly hiddenSkiers = new Set<string>();

  constructor(game: Game, startRun?: (game: Game) => boolean) {
    this.game = game;
    this.best = loadBest();
    this.startRun =
      startRun ??
      ((g) => {
        g.start();
        return true;
      });
    this.world = Object.values(worldModules)
      .filter((m): m is { createWorldElement: (o?: WorldOptions) => WorldElement } =>
        typeof m.createWorldElement === 'function',
      )
      .map((m) => m.createWorldElement({ fieldWidth: SLOPE_W, viewHeight: H }));

    this.game.onRunStart = () => {
      this.fx.reset();
      for (const w of this.world) w.reset?.();
      this.hiddenSkiers.clear();
      this.phase = 'play';
    };
  }

  action(): boolean {
    if (this.phase === 'title' || this.game.run?.over) {
      return this.startRun(this.game);
    }
    return false;
  }

  showTitle(): void {
    this.phase = 'title';
  }

  randomizeHat(): void {
    this.game.setProfile({ hat: randomHatColor() });
  }

  tap(dx: number, y: number): boolean {
    if (this.phase === 'title' && Math.abs(dx) <= 38 && y >= 90 && y <= 156) {
      this.randomizeHat();
      return false;
    }
    return this.action();
  }

  key(key: string): void {
    if (this.phase !== 'title') return;
    if (key === 'r' || key === 'R') {
      this.randomizeHat();
    } else if (key === 'ArrowLeft' || key === 'a') {
      this.game.setProfile({ hat: nextHat(this.game.profile.hat, -1) });
    } else if (key === 'ArrowRight' || key === 'd') {
      this.game.setProfile({ hat: nextHat(this.game.profile.hat, 1) });
    }
  }

  isSkierHidden(skier: SkierView): boolean {
    return this.hiddenSkiers.has(skier.self ? 'self' : skier.id);
  }

  drawGround(ctx: CanvasRenderingContext2D, cam: number): void {
    for (const w of this.world) w.drawGround?.(ctx, cam);
  }

  drawOverlay(ctx: CanvasRenderingContext2D, viewX: number, viewWidth: number): void {
    for (const w of this.world) w.drawOverlay?.(ctx, viewX, viewWidth);
  }

  sceneItems(ctx: CanvasRenderingContext2D, cam: number): SceneItem[] {
    const items: SceneItem[] = [];
    for (const w of this.world) {
      const d = w.drawables?.(ctx, cam);
      if (d) items.push(...d);
    }
    return items;
  }

  frame(elapsedMs: number, controls: () => Controls): void {
    for (const w of this.world) w.tickAmbient?.();
    if (this.phase !== 'play') return;

    this.game.advance(elapsedMs, controls, (result) => {
      this.fx.handle(result.events);
      for (const ev of result.events) {
        if (ev.type === 'over' && ev.score > this.best) {
          this.best = Math.floor(ev.score);
          saveBest(this.best);
        }
      }
      this.fx.tick(result.cameraDy);

      const run = this.game.run;
      if (run && !run.over) {
        const cam = this.game.camera();
        const p = run.player;
        const playerBox: WorldHitBox = { x: p.x + 2, y: p.y + 10, w: 7, h: 8 };
        const peers = this.game
          .skiers()
          .filter((s) => !s.self)
          .map((s) => ({
            id: s.id,
            box: { x: s.x + 2, y: s.y + 10, w: 7, h: 8 },
            z: s.z,
            down: s.crashed || s.over,
          }));

        for (const w of this.world) {
          const bursts = w.step?.(run.seed, cam);
          if (bursts) {
            for (const b of bursts) this.fx.burst(b.x, b.y, b.color, b.count);
          }

          const outcomes = w.interact?.({
            playerBox,
            z: p.z,
            speed: run.speed,
            crashed: run.crashT > 0,
            invulnerable: p.inv > 0,
            peers,
          });
          if (outcomes) {
            for (const o of outcomes) {
              if (o.type === 'score') {
                run.score += o.points;
              } else if (o.type === 'launch') {
                p.vz = o.vz;
              } else if (o.type === 'crash') {
                run.lives--;
                run.crashT = 60;
                p.vx = 0;
                this.fx.burst(p.x + 5, p.y + 10, COLORS.cloak, 14);
                const line = CRASH_LINES[Math.floor(Math.random() * CRASH_LINES.length)];
                this.fx.say(line, 60);
              } else if (o.type === 'devour') {
                this.hiddenSkiers.add(o.targetId);
                if (o.targetId === 'self') {
                  run.lives = 0;
                  run.speed = 0;
                  run.crashT = 45;
                  p.vx = 0;
                }
              } else if (o.type === 'burst') {
                this.fx.burst(o.x, o.y, o.color, o.count);
              } else if (o.type === 'say') {
                this.fx.say(o.text, o.ticks);
              }
            }
          }
        }
      }

      for (const s of this.game.skiers()) {
        const grounded = !s.crashed && !s.over && !this.isSkierHidden(s) && s.z === 0;
        for (const w of this.world) {
          w.recordSkier?.(s.id, s.x, s.y, grounded);
        }
      }
      for (const w of this.world) w.tickPlay?.();
    });
  }
}
