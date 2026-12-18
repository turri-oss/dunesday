/**
 * Public barrel export for src/ui/.
 * Functional specs: ui:visual-effects-and-sprites, ui:screen-controller, ui:canvas-renderer, ui:controls-and-game-canvas, ui:multiplayer-rooms-ui
 */

export { BEST_SCORE_KEY, COLORS, CRASH_LINES, WEBINAR_URL } from './constants';
export { Effects, type Dune, type Particle } from './effects';
export {
  Screen,
  type Phase,
  type PromptLine,
  type SceneItem,
  type ScreenPrompts,
  type WorldElement,
  type WorldHitBox,
  type WorldOptions,
  type WorldOutcome,
} from './screen';
export { isTouchDevice, render } from './render';
export { useControls, type TapPoint } from './hooks/useControls';
export { useAnimationFrame } from './hooks/useAnimationFrame';
export { GameCanvas, type GameCanvasProps } from './components/GameCanvas';
export {
  MultiplayerLobby,
  canonicalRoomUrl,
  generateRoomCode,
  type MultiplayerLobbyProps,
} from './components/MultiplayerLobby';
