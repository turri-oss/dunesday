import { nextHat, randomHatColor, type Controls, type Game, type SkierView, type TickResult } from '../sp_engine';
import { BEST_SCORE_KEY, COLORS, H, SLOPE_W } from './constants';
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

interface SandwormField {
  reset(): void;
  step(seed: number, cameraY: number): Array<{ x: number; y: number }>;
  hits(box: { x: number; y: number; w: number; h: number }, z?: number): unknown;
  drawables(ctx: CanvasRenderingContext2D, cameraY: number): SceneItem[];
}

interface SandwormModule {
  Sandworms?: new (options?: { fieldWidth?: number; viewHeight?: number }) => SandwormField;
  WORM_LINES?: readonly string[];
}

const sandwormMod = Object.values(
  import.meta.glob<SandwormModule>('./sandworm/index.ts', { eager: true }),
)[0];

function loadBest(): number {
  return Number(localStorage.getItem(BEST_SCORE_KEY) ?? 0) || 0;
}

/**
 * Singleplayer screen controller: manages the title vs. play phase, best score,
 * visual effects, and hat selection. An outer layer (such as multiplayer) can
 * customize how a run is started via `startRun`.
 */
export class Screen {
  phase: Phase = 'title';
  best = loadBest();
  readonly fx = new Effects();
  private readonly sandworms: SandwormField | null = sandwormMod?.Sandworms
    ? new sandwormMod.Sandworms({ fieldWidth: SLOPE_W, viewHeight: H })
    : null;
  private readonly hiddenSkiers = new Set<string>();

  constructor(
    readonly game: Game,
    private readonly startRun: (game: Game) => boolean = (g) => {
      g.start();
      return true;
    },
  ) {
    this.game.onRunStart = () => {
      this.fx.reset();
      this.sandworms?.reset();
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

  sceneItems(ctx: CanvasRenderingContext2D, cam: number): SceneItem[] {
    return this.sandworms?.drawables(ctx, cam) ?? [];
  }

  frame(elapsedMs: number, controls: () => Controls) {
    this.game.advance(elapsedMs, controls, (result) => this.onTick(result));
  }

  private onTick({ events, cameraDy }: TickResult) {
    this.fx.tickSnow();
    if (this.phase !== 'play') return;
    for (const e of events) {
      if (e.type === 'over' && e.score > this.best) {
        this.best = e.score;
        localStorage.setItem(BEST_SCORE_KEY, String(this.best));
      }
    }
    this.fx.handle(events);

    const run = this.game.run;
    if (run && !run.over && this.sandworms) {
      for (const pt of this.sandworms.step(run.seed, this.game.camera())) {
        this.fx.burst(pt.x, pt.y, COLORS.trail, 10);
        this.fx.burst(pt.x, pt.y, COLORS.trailEdge, 6);
      }
      const p = run.player;
      if (run.crashT === 0 && this.sandworms.hits({ x: p.x + 2, y: p.y + 10, w: 7, h: 8 }, p.z)) {
        this.hiddenSkiers.add('self');
        run.lives = 0;
        run.speed = 0;
        run.crashT = 45;
        p.vx = 0;
        this.fx.burst(p.x + 5, p.y + 10, COLORS.red, 16);
        this.fx.burst(p.x + 5, p.y + 10, COLORS.cloak, 12);
        const lines = sandwormMod?.WORM_LINES;
        if (lines?.length) this.fx.say(lines[Math.floor(Math.random() * lines.length)], 80);
      }
      for (const s of this.game.skiers()) {
        if (!s.self && (s.crashed || s.over) && !this.hiddenSkiers.has(s.id)) {
          if (this.sandworms.hits({ x: s.x + 2, y: s.y + 10, w: 7, h: 8 }, s.z)) {
            this.hiddenSkiers.add(s.id);
          }
        }
      }
    }

    for (const s of this.game.skiers()) {
      this.fx.trail(s.id, s.x, s.y, !s.crashed && !s.over && !this.isSkierHidden(s) && s.z === 0);
    }
    this.fx.tick(cameraDy);
  }
}
