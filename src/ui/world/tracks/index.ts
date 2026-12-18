/**
 * Carved dual sand ski tracks world plug-in.
 * Functional specs: ui:world-atmosphere
 */

const TRACK_LIFE = 120;

interface TrackSeg {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  life: number;
}

// ui:world-atmosphere - carved dual sand ski tracks
export function createWorldElement() {
  let segs: TrackSeg[] = [];
  const prev = new Map<string, { x: number; y: number }>();

  return {
    reset() {
      segs = [];
      prev.clear();
    },
    recordSkier(id: string, x: number, y: number, grounded: boolean) {
      if (!grounded) {
        prev.delete(id);
        return;
      }
      const p = prev.get(id);
      const ny = y + 16;
      if (p) {
        const dx = x - p.x;
        const dy = ny - p.y;
        if (dx * dx + dy * dy < 24 * 24) {
          segs.push({ x1: p.x, y1: p.y, x2: x, y2: ny, life: TRACK_LIFE });
        }
      }
      prev.set(id, { x, y: ny });
    },
    tickPlay() {
      for (const s of segs) s.life--;
      segs = segs.filter((s) => s.life > 0);
    },
    drawGround(ctx: CanvasRenderingContext2D, cameraY: number) {
      const savedAlpha = ctx.globalAlpha;
      for (const s of segs) {
        ctx.globalAlpha = Math.min(1, s.life / 30);
        const y1 = Math.round(s.y1 - cameraY);
        const y2 = Math.round(s.y2 - cameraY);
        const steps = Math.max(1, Math.ceil(Math.max(Math.abs(s.x2 - s.x1), Math.abs(y2 - y1))));
        for (let i = 0; i <= steps; i++) {
          const t = i / steps;
          const px = Math.round(s.x1 + (s.x2 - s.x1) * t);
          const py = Math.round(y1 + (y2 - y1) * t);
          ctx.fillStyle = '#f2d28b';
          ctx.fillRect(px + 3, py, 1, 1);
          ctx.fillRect(px + 9, py, 1, 1);
          ctx.fillStyle = '#b8873d';
          ctx.fillRect(px + 2, py, 1, 1);
          ctx.fillRect(px + 8, py, 1, 1);
        }
      }
      ctx.globalAlpha = savedAlpha;
    },
  };
}
