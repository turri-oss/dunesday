// Public TypeScript interface for src/ui/ (barrel: src/ui/index.ts),
// shared WorldElement contract (src/ui/world/*/index.ts), and React App shell.
import type { ReactNode, RefObject } from 'react';
import type { Controls, Game, GameEvent, SkierView } from '../../src/engine';

// :VisualEffects: - palette constants, particles, dune streaks, and banners.
// func-id: visual-effects-and-sprites
export declare const BEST_SCORE_KEY: 'dunesdayBest';
export declare const WEBINAR_URL: 'https://luma.com/65szgzs0';
export declare const COLORS: {
  sand: string;
  duneShade: string;
  trail: string;
  trailEdge: string;
  snow: string;
  cloak: string;
  gold: string;
  glow: string;
  red: string;
  metal: string;
  sun: string;
};
export declare const CRASH_LINES: string[];
export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  col: string;
}
export interface Dune {
  x: number;
  y: number;
  w: number;
}
export declare class Effects {
  particles: Particle[];
  dunes: Dune[];
  msg: string;
  msgT: number;
  reset(): void;
  say(msg: string, ticks: number): void;
  burst(x: number, y: number, col: string, n?: number): void;
  handle(events: GameEvent[]): void;
  tick(cameraDy: number): void;
}

// :ScreenController: - title/play phases, best score, hat controls, and world module orchestration.
// func-id: screen-controller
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
export declare class Screen {
  phase: Phase;
  best: number;
  readonly fx: Effects;
  readonly game: Game;
  constructor(game: Game, startRun?: (game: Game) => boolean);
  action(): boolean;
  showTitle(): void;
  randomizeHat(): void;
  tap(dx: number, y: number): boolean;
  key(key: string): void;
  isSkierHidden(skier: SkierView): boolean;
  drawGround(ctx: CanvasRenderingContext2D, cam: number): void;
  drawOverlay(ctx: CanvasRenderingContext2D, viewX: number, viewWidth: number): void;
  sceneItems(ctx: CanvasRenderingContext2D, cam: number): SceneItem[];
  frame(elapsedMs: number, controls: () => Controls): void;
}

// :SlopeRenderer: - DPR-scaled 2D Canvas renderer and touch device detection.
// func-id: canvas-renderer
export declare function isTouchDevice(): boolean;
export declare function render(ctx: CanvasRenderingContext2D, screen: Screen, prompts?: ScreenPrompts): void;

// :InputControls: & :AnimationLoop: - React hooks for keyboard/touch/mouse input and rAF loop.
// func-id: controls-and-game-canvas
export interface TapPoint {
  dx: number;
  y: number;
}
export declare function useControls(
  target: RefObject<HTMLElement | null>,
  onAction: (point?: TapPoint) => boolean | void,
  onKey?: (key: string) => void,
): () => Controls;
export declare function useAnimationFrame(callback: (now: number) => void): void;

// :GameStage: - full-viewport React canvas component with game-over webinar card and overlay slot.
// func-id: controls-and-game-canvas
export interface GameCanvasProps {
  screen?: Screen;
  prompts?: (screen: Screen, touch: boolean) => ScreenPrompts | undefined;
  onFrame?: (screen: Screen) => void;
  children?: ReactNode;
}
export declare function GameCanvas(props?: GameCanvasProps): ReactNode;

// :WorldPlugin: - zero-dependency world module contract auto-discovered from src/ui/world/*/index.ts.
// func-id: [world-hazards, world-pickups-and-ramps, world-sandworms, world-atmosphere]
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
export declare function createWorldElement(options?: WorldOptions): WorldElement;
