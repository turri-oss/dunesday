/**
 * Drifting desert snowfall overlay world plug-in.
 * Functional specs: ui:world-atmosphere
 */

const SNOW_COUNT = 160;
const SNOW_MARGIN = 300;

interface Flake {
  x: number;
  y: number;
  size: number;
  vy: number;
  vx: number;
  phase: number;
}

// ui:world-atmosphere - drifting desert snowfall
export function createWorldElement(options?: { fieldWidth?: number; viewHeight?: number }) {
  const fieldWidth = options?.fieldWidth ?? 400;
  const viewHeight = options?.viewHeight ?? 240;
  const spanW = fieldWidth + SNOW_MARGIN * 2;
  let t = 0;

  const flakes: Flake[] = [];
  for (let i = 0; i < SNOW_COUNT; i++) {
    const big = Math.random() < 0.22;
    flakes.push({
      x: -SNOW_MARGIN + Math.random() * spanW,
      y: Math.random() * viewHeight,
      size: big ? 2 : 1,
      vy: big ? 0.9 + Math.random() * 0.45 : 0.45 + Math.random() * 0.45,
      vx: 0.15 + Math.random() * 0.25,
      phase: Math.random() * Math.PI * 2,
    });
  }

  return {
    tickAmbient() {
      t++;
      for (const f of flakes) {
        f.y += f.vy;
        f.x += f.vx + Math.sin(t * 0.03 + f.phase) * 0.18;
        if (f.y > viewHeight + 4) {
          f.y = -4;
          f.x = -SNOW_MARGIN + Math.random() * spanW;
        }
        if (f.x > fieldWidth + SNOW_MARGIN) {
          f.x -= spanW;
        } else if (f.x < -SNOW_MARGIN) {
          f.x += spanW;
        }
      }
    },
    drawOverlay(ctx: CanvasRenderingContext2D, viewX: number, viewWidth: number) {
      for (const f of flakes) {
        const sx = Math.round(f.x - viewX);
        if (sx < -4 || sx > viewWidth + 4) continue;
        const sy = Math.round(f.y);
        ctx.fillStyle = 'rgba(90,65,35,0.22)';
        ctx.fillRect(sx, sy + f.size, f.size, 1);
        ctx.fillStyle = '#fffafa';
        ctx.fillRect(sx, sy, f.size, f.size);
      }
    },
  };
}
