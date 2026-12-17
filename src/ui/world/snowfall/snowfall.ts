const DEFAULT_FIELD_WIDTH = 400;
const DEFAULT_VIEW_HEIGHT = 240;
const SNOW_MARGIN = 300;
const SNOW_COUNT = 160;
const SNOW_COLOR = '#fffafa';
const SNOW_SHADOW = 'rgba(90,65,35,0.22)';

export interface Snowflake {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: 1 | 2;
  phase: number;
}

export interface SnowfallOptions {
  fieldWidth?: number;
  viewHeight?: number;
}

/** Standalone drifting desert snowfall overlay with zero external dependencies. */
export class Snowfall {
  flakes: Snowflake[];
  private readonly fieldWidth: number;
  private readonly viewHeight: number;
  private readonly spanWidth: number;
  private t = 0;

  constructor(options: SnowfallOptions = {}) {
    this.fieldWidth = options.fieldWidth ?? DEFAULT_FIELD_WIDTH;
    this.viewHeight = options.viewHeight ?? DEFAULT_VIEW_HEIGHT;
    this.spanWidth = this.fieldWidth + 2 * SNOW_MARGIN;
    this.flakes = Array.from({ length: SNOW_COUNT }, () => {
      const big = Math.random() < 0.22;
      return {
        x: this.randomX(),
        y: Math.random() * this.viewHeight,
        vx: 0.15 + Math.random() * 0.25,
        vy: big ? 0.9 + Math.random() * 0.45 : 0.45 + Math.random() * 0.45,
        size: big ? 2 : 1,
        phase: Math.random() * Math.PI * 2,
      };
    });
  }

  private randomX(): number {
    return -SNOW_MARGIN + Math.random() * this.spanWidth;
  }

  tick() {
    this.t++;
    for (const s of this.flakes) {
      s.x += s.vx + Math.sin(this.t * 0.03 + s.phase) * 0.18;
      s.y += s.vy;
      if (s.y > this.viewHeight + 3) {
        s.y = -3;
        s.x = this.randomX();
      }
      if (s.x > this.fieldWidth + SNOW_MARGIN) s.x -= this.spanWidth;
      else if (s.x < -SNOW_MARGIN) s.x += this.spanWidth;
    }
  }

  draw(ctx: CanvasRenderingContext2D, viewX: number, viewWidth: number) {
    ctx.save();
    ctx.translate(-viewX, 0);
    const left = viewX - 4;
    const right = viewX + viewWidth + 4;

    ctx.fillStyle = SNOW_SHADOW;
    for (const s of this.flakes) {
      if (s.x < left || s.x > right) continue;
      ctx.fillRect(s.x | 0, (s.y | 0) + s.size, s.size, 1);
    }

    ctx.fillStyle = SNOW_COLOR;
    for (const s of this.flakes) {
      if (s.x < left || s.x > right) continue;
      ctx.fillRect(s.x | 0, s.y | 0, s.size, s.size);
    }
    ctx.restore();
  }
}

export function createWorldElement(options?: SnowfallOptions) {
  const snowfall = new Snowfall(options);
  return {
    tickAmbient: () => snowfall.tick(),
    drawOverlay: (ctx: CanvasRenderingContext2D, viewX: number, viewWidth: number) =>
      snowfall.draw(ctx, viewX, viewWidth),
  };
}
