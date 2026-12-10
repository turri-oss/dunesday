import { nextHat, randomHatColor, type Controls, type Game, type SkierView, type TickResult } from '../sp_engine';
import { BEST_SCORE_KEY, COLORS, CRASH_LINES, H, SLOPE_W } from './constants';
import { Effects } from './effects';

export type Phase = 'title' | 'play';

export interface PromptLine {
  text: string;
  color?: string;
  blinkTo?: string;
  size?: number;
}

/** Optional title and game-over text overrides (used e.g. by multiplayer UI). */
export interface ScreenPrompts {
  subtitle?: PromptLine;
  startPrompt?: PromptLine;
  footer?: PromptLine;
  gameOverPrompt?: PromptLine;
}

/** Depth-sorted item drawn on the slope (higher `y` draws later, on top). */
export interface SceneItem {
  y: number;
  draw: () => void;
}

interface HitBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface WorldOptions {
  fieldWidth?: number;
  viewHeight?: number;
}

type WorldOutcome =
  | { type: 'score'; points: number }
  | { type: 'launch'; vz: number }
  | { type: 'crash' }
  | { type: 'devour'; targetId: string }
  | { type: 'burst'; x: number; y: number; color: string; count: number }
  | { type: 'say'; text: string; ticks: number };

interface WorldElement {
  reset?(): void;
  tickAmbient?(): void;
  step?(seed: number, cameraY: number): Array<{ x: number; y: number; color: string; count: number }> | void;
  interact?(ctx: {
    playerBox: HitBox;
    z: number;
    speed: number;
    crashed: boolean;
    invulnerable: boolean;
    peers: Array<{ id: string; box: HitBox; z: number; down: boolean }>;
  }): WorldOutcome[];
  recordSkier?(id: string, x: number, y: number, grounded: boolean): void;
  tickPlay?(): void;
  drawGround?(ctx: CanvasRenderingContext2D, cameraY: number): void;
  drawables?(ctx: CanvasRenderingContext2D, cameraY: number): SceneItem[];
  drawOverlay?(ctx: CanvasRenderingContext2D, viewX: number, viewWidth: number): void;
}

const worldModules = Object.values(
  import.meta.glob<{ createWorldElement?: (options?: WorldOptions) => WorldElement }>(
    './world/*/index.ts',
    { eager: true },
  ),
);

function loadBest(): number {
  return Number(localStorage.getItem(BEST_SCORE_KEY) ?? 0) || 0;
}

/**
 * Singleplayer screen controller: manages the title vs. play phase, best score,
 * visual effects, hat selection, and every world module present under `./world/`.
 */
export class Screen {
  phase: Phase = 'title';
  best = loadBest();
  readonly fx = new Effects();

  private readonly world: WorldElement[];
  private readonly hiddenSkiers = new Set<string>();

  constructor(
    readonly game: Game,
    private readonly startRun: (game: Game) => boolean = (g) => {
      g.start();
      return true;
    },
  ) {
    const opts: WorldOptions = { fieldWidth: SLOPE_W, viewHeight: H };
    this.world = worldModules
      .map((m) => m.createWorldElement?.(opts) ?? null)
      .filter((el): el is WorldElement => el !== null);

    this.game.onRunStart = () => {
      this.fx.reset();
      for (const el of this.world) el.reset?.();
      this.hiddenSkiers.clear();
      this.phase = 'play';
    };
  }

  /** Space, Enter or a tap: starts or retries a run when on the title or game-over screen. */
  action(): boolean {
    if (this.phase !== 'title' && !this.game.run?.over) return false;
    return this.startRun(this.game);
  }

  /** Resets the view back to the title screen. */
  showTitle() {
    this.phase = 'title';
  }

  /** Generates and applies a new random colour for the player's Santa hat. */
  randomizeHat() {
    this.game.setProfile({ hat: randomHatColor() });
  }

  /**
   * Handles a tap or click at `(dx, y)` in game units (`dx` from horizontal
   * screen centre, `y` from top). Tapping the skier or `[ RANDOM HAT ]` button
   * on the title screen rolls a random hat colour; anywhere else starts.
   */
  tap(dx: number, y: number): boolean {
    if (this.phase === 'title' && Math.abs(dx) <= 38 && y >= 90 && y <= 156) {
      this.randomizeHat();
      return false;
    }
    return this.action();
  }

  /** On the title screen, R rolls a random hat colour and Left/Right cycle presets. */
  key(key: string) {
    if (this.phase !== 'title') return;
    if (key === 'r' || key === 'R') {
      this.randomizeHat();
      return;
    }
    const step = key === 'ArrowLeft' || key === 'a' ? -1 : key === 'ArrowRight' || key === 'd' ? 1 : 0;
    if (!step) return;
    const hat = nextHat(this.game.profile.hat, step);
    this.game.setProfile({ hat });
  }

  isSkierHidden(skier: SkierView): boolean {
    return this.hiddenSkiers.has(skier.self ? 'self' : skier.id);
  }

  drawGround(ctx: CanvasRenderingContext2D, cam: number) {
    for (const el of this.world) el.drawGround?.(ctx, cam);
  }

  drawOverlay(ctx: CanvasRenderingContext2D, viewX: number, viewWidth: number) {
    for (const el of this.world) el.drawOverlay?.(ctx, viewX, viewWidth);
  }

  sceneItems(ctx: CanvasRenderingContext2D, cam: number): SceneItem[] {
    const items: SceneItem[] = [];
    for (const el of this.world) {
      if (el.drawables) items.push(...el.drawables(ctx, cam));
    }
    return items;
  }

  frame(elapsedMs: number, controls: () => Controls) {
    this.game.advance(elapsedMs, controls, (result) => this.onTick(result));
  }

  private onTick({ events, cameraDy }: TickResult) {
    for (const el of this.world) el.tickAmbient?.();
    if (this.phase !== 'play') return;
    for (const e of events) {
      if (e.type === 'over' && e.score > this.best) {
        this.best = e.score;
        localStorage.setItem(BEST_SCORE_KEY, String(this.best));
      }
    }
    this.fx.handle(events);

    const run = this.game.run;
    if (run && !run.over) {
      const cam = this.game.camera();
      for (const el of this.world) {
        const bursts = el.step?.(run.seed, cam);
        if (bursts) {
          for (const b of bursts) this.fx.burst(b.x, b.y, b.color, b.count);
        }
      }

      const p = run.player;
      const playerBox: HitBox = { x: p.x + 2, y: p.y + 10, w: 7, h: 8 };
      const peers = this.game
        .skiers()
        .filter((s) => !s.self)
        .map((s) => ({
          id: s.id,
          box: { x: s.x + 2, y: s.y + 10, w: 7, h: 8 },
          z: s.z,
          down: s.crashed || s.over,
        }));

      for (const el of this.world) {
        const outcomes = el.interact?.({
          playerBox,
          z: p.z,
          speed: run.speed,
          crashed: run.crashT > 0,
          invulnerable: p.inv > 0,
          peers,
        });
        if (!outcomes) continue;
        for (const o of outcomes) {
          switch (o.type) {
            case 'score':
              run.score += o.points;
              break;
            case 'launch':
              p.vz = o.vz;
              break;
            case 'crash':
              run.lives--;
              run.crashT = 60;
              p.vx = 0;
              this.fx.burst(p.x + 5, p.y + 10, COLORS.cloak, 14);
              this.fx.say(CRASH_LINES[Math.floor(Math.random() * CRASH_LINES.length)], 60);
              break;
            case 'devour':
              this.hiddenSkiers.add(o.targetId);
              if (o.targetId === 'self') {
                run.lives = 0;
                run.speed = 0;
                run.crashT = 45;
                p.vx = 0;
              }
              break;
            case 'burst':
              this.fx.burst(o.x, o.y, o.color, o.count);
              break;
            case 'say':
              this.fx.say(o.text, o.ticks);
              break;
          }
        }
      }
    }

    const skiers = this.game.skiers();
    for (const el of this.world) {
      if (el.recordSkier) {
        for (const s of skiers) {
          el.recordSkier(s.id, s.x, s.y, !s.crashed && !s.over && !this.isSkierHidden(s) && s.z === 0);
        }
      }
      el.tickPlay?.();
    }
    this.fx.tick(cameraDy);
  }
}
