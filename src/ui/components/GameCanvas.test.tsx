/**
 * Unit tests for GameCanvas React component.
 * Functional specs: ui:controls-and-game-canvas
 */

import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, it, expect } from 'vitest';
import { Game } from '../../engine';
import { WEBINAR_URL } from '../constants';
import { Screen } from '../screen';
import { GameCanvas } from './GameCanvas';

// ui:controls-and-game-canvas - GameCanvas mount and game-over webinar card
describe('GameCanvas', () => {
  it('renders canvas stage and shows webinar invite card on game over', async () => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    const game = new Game();
    const screen = new Screen(game);
    screen.action();
    game.run!.over = true;

    await act(async () => {
      root.render(<GameCanvas screen={screen} />);
    });

    const canvas = container.querySelector('canvas.game-canvas');
    expect(canvas).not.toBeNull();

    const link = container.querySelector('a.game-over-invite') as HTMLAnchorElement | null;
    expect(link).not.toBeNull();
    expect(link?.href).toBe(WEBINAR_URL);
    expect(link?.textContent).toContain('JOIN THE WEBINAR');

    await act(async () => {
      root.unmount();
    });
    container.remove();
  });
});
