/**
 * Unit tests for DPR-scaled canvas renderer.
 * Functional specs: ui:canvas-renderer
 */

import { describe, it, expect, vi } from 'vitest';
import { Game } from '../engine';
import { isTouchDevice, render } from './render';
import { Screen } from './screen';

function makeMockCtx(width = 800, height = 480) {
  const texts: string[] = [];
  const ctx = {
    canvas: { width, height },
    fillStyle: '',
    font: '',
    textAlign: 'left' as CanvasTextAlign,
    textBaseline: 'alphabetic' as CanvasTextBaseline,
    globalAlpha: 1,
    imageSmoothingEnabled: true,
    setTransform: vi.fn(),
    save: vi.fn(),
    restore: vi.fn(),
    translate: vi.fn(),
    fillRect: vi.fn(),
    beginPath: vi.fn(),
    arc: vi.fn(),
    fill: vi.fn(),
    drawImage: vi.fn(),
    fillText: vi.fn((s: string) => texts.push(s)),
  } as unknown as CanvasRenderingContext2D;
  return { ctx, texts };
}

// ui:canvas-renderer - render title, play HUD, and game-over overlay
describe('render', () => {
  it('renders title screen with DUNESDAY, RANDOM HAT, and BEST', () => {
    const game = new Game();
    const screen = new Screen(game);
    const { ctx, texts } = makeMockCtx();

    render(ctx, screen);

    expect(ctx.setTransform).toHaveBeenCalledWith(2, 0, 0, 2, 0, 0);
    expect(ctx.imageSmoothingEnabled).toBe(false);
    expect(texts).toContain('DUNESDAY');
    expect(texts).toContain('RANDOM HAT');
    expect(texts.some((t) => t.startsWith('BEST '))).toBe(true);
  });

  it('renders play HUD and game-over overlay when run ends', () => {
    const game = new Game();
    const screen = new Screen(game);
    screen.action();
    game.run!.score = 420;
    game.run!.over = true;

    const { ctx, texts } = makeMockCtx();
    render(ctx, screen);

    expect(texts).toContain('SCORE 420');
    expect(texts).toContain('DOOM HAS FALLEN');
  });

  it('isTouchDevice returns a boolean', () => {
    expect(typeof isTouchDevice()).toBe('boolean');
  });
});
