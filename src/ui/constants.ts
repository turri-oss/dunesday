/**
 * Palette constants, storage keys, webinar URL, and crash announcements for Dunesday UI.
 * Functional specs: ui:visual-effects-and-sprites
 */

// ui:visual-effects-and-sprites - persisted best score key
export const BEST_SCORE_KEY = 'dunesdayBest' as const;

// ui:controls-and-game-canvas - webinar invite link
export const WEBINAR_URL = 'https://luma.com/65szgzs0' as const;

// ui:visual-effects-and-sprites - desert colour palette
export const COLORS = {
  sand: '#e8c27a',
  duneShade: '#d9ad5c',
  trail: '#b8873d',
  trailEdge: '#f2d28b',
  snow: '#fffafa',
  cloak: '#2f6b2a',
  gold: '#ffd23f',
  glow: '#7cfc00',
  red: '#c0392b',
  metal: '#5c636b',
  sun: '#ffef9a',
};

// ui:visual-effects-and-sprites - random crash announcement lines
export const CRASH_LINES: string[] = [
  'DOOM IS... INCONVENIENCED',
  'CURSE YOU, SAND!',
  'IMPOSSIBLE!',
];
