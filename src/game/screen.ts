import { nextHat, type Controls, type Game, type TickResult } from '../engine';
import { saveHat } from '../config';
import { BEST_SCORE_KEY } from './constants';
import { Effects } from './effects';

export type Phase = 'title' | 'play';

function loadBest(): number {
  return Number(localStorage.getItem(BEST_SCORE_KEY) ?? 0) || 0;
}

/** What the interface keeps on top of the engine: the screen it shows, the best score and the effects. */
export class Screen {
  phase: Phase = 'title';
  best = loadBest();
  readonly fx = new Effects();

  constructor(readonly game: Game) {}

  /** Space, Enter or a tap: starts a run from the title or game-over screen. */
  action() {
    if (this.phase === 'title' || this.game.run?.over) {
      this.game.start();
      this.fx.reset();
      this.phase = 'play';
    }
  }

  /** Left and right on the title screen pick the hat colour. */
  key(key: string) {
    if (this.phase !== 'title') return;
    const step = key === 'ArrowLeft' || key === 'a' ? -1 : key === 'ArrowRight' || key === 'd' ? 1 : 0;
    if (!step) return;
    const hat = nextHat(this.game.profile.hat, step);
    this.game.setProfile({ hat });
    saveHat(hat);
  }

  frame(elapsedMs: number, controls: () => Controls) {
    this.game.advance(elapsedMs, controls, (result) => this.onTick(result));
  }

  private onTick({ events, cameraDy }: TickResult) {
    if (this.phase !== 'play') return;
    for (const e of events) {
      if (e.type === 'over' && e.score > this.best) {
        this.best = e.score;
        localStorage.setItem(BEST_SCORE_KEY, String(this.best));
      }
    }
    this.fx.handle(events);
    for (const s of this.game.skiers()) {
      if (!s.crashed && !s.over && s.z === 0) this.fx.trail(s.x, s.y);
    }
    this.fx.tick(cameraDy);
  }
}
