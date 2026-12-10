/** Width of the slope, in slope pixels. Everyone in a room skis the same width. */
export const SLOPE_W = 400;

/** Height of the view, in slope pixels. Its width depends on the screen. */
export const H = 240;

/** The camera follows the skier, keeping them this far below the top of the view. */
export const PLAYER_SCREEN_Y = 70;

export const START_LIVES = 3;

/** The simulation advances at a fixed rate, whatever the display's refresh rate. */
export const TICK_RATE = 60;
export const TICK_MS = 1000 / TICK_RATE;
