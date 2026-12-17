const DEFAULT_VIEW_HEIGHT = 240;
const TRACK_LIFE = 120;
const TRACK_GROOVE = '#b8873d';
const TRACK_EDGE = '#f2d28b';

export interface TrackSegment {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  life: number;
}

export interface SkiTracksOptions {
  viewHeight?: number;
}

function plotSegment(
  t: TrackSegment,
  cameraY: number,
  viewHeight: number,
  plot: (px: number, py: number) => void,
) {
  const x0 = Math.round(t.x0);
  const y0 = Math.round(t.y0 - cameraY);
  const x1 = Math.round(t.x1);
  const y1 = Math.round(t.y1 - cameraY);
  if ((y0 < -4 && y1 < -4) || (y0 > viewHeight + 4 && y1 > viewHeight + 4)) return;
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
  for (let s = 1; s <= steps; s++) {
    plot(Math.round(x0 + ((x1 - x0) * s) / steps), Math.round(y0 + ((y1 - y0) * s) / steps));
  }
}

/** Standalone dual carved ski tracks in the desert sand with zero external dependencies. */
export class SkiTracks {
  segments: TrackSegment[] = [];
  private readonly viewHeight: number;
  private readonly lastPos = new Map<string, { x: number; y: number }>();

  constructor(options: SkiTracksOptions = {}) {
    this.viewHeight = options.viewHeight ?? DEFAULT_VIEW_HEIGHT;
  }

  reset() {
    this.segments = [];
    this.lastPos.clear();
  }

  /** Carves a connected pair of ski tracks behind a grounded skier, or lifts them when airborne. */
  record(id: string, x: number, y: number, grounded = true) {
    if (!grounded) {
      this.lastPos.delete(id);
      return;
    }
    const sy = y + 16;
    const prev = this.lastPos.get(id);
    if (prev && Math.hypot(x - prev.x, sy - prev.y) < 24) {
      this.segments.push({ x0: prev.x, y0: prev.y, x1: x, y1: sy, life: TRACK_LIFE });
    }
    this.lastPos.set(id, { x, y: sy });
  }

  tick() {
    for (const t of this.segments) t.life--;
    this.segments = this.segments.filter((t) => t.life > 0);
  }

  draw(ctx: CanvasRenderingContext2D, cameraY: number) {
    // Displaced-sand highlights sit underneath so the carved grooves stay crisp on top.
    ctx.fillStyle = TRACK_EDGE;
    for (const t of this.segments) {
      ctx.globalAlpha = Math.min(1, t.life / 30);
      plotSegment(t, cameraY, this.viewHeight, (px, py) => {
        ctx.fillRect(px + 3, py, 1, 1);
        ctx.fillRect(px + 9, py, 1, 1);
      });
    }
    ctx.fillStyle = TRACK_GROOVE;
    for (const t of this.segments) {
      ctx.globalAlpha = Math.min(1, t.life / 30);
      plotSegment(t, cameraY, this.viewHeight, (px, py) => {
        ctx.fillRect(px + 2, py, 1, 1);
        ctx.fillRect(px + 8, py, 1, 1);
      });
    }
    ctx.globalAlpha = 1;
  }
}

export function createWorldElement(options?: SkiTracksOptions) {
  const tracks = new SkiTracks(options);
  return {
    reset: () => tracks.reset(),
    recordSkier: (id: string, x: number, y: number, grounded: boolean) => tracks.record(id, x, y, grounded),
    tickPlay: () => tracks.tick(),
    drawGround: (ctx: CanvasRenderingContext2D, cameraY: number) => tracks.draw(ctx, cameraY),
  };
}
