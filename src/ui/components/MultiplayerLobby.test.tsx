/**
 * Unit tests for MultiplayerLobby room overlay, session controller, and username input.
 * Functional specs: ui:multiplayer-rooms-ui, ui:player-username-input
 */

import { act, type ReactElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { isValidRoomCode } from '../../engine';
import { MultiplayerLobby, canonicalRoomUrl, generateRoomCode } from './MultiplayerLobby';

describe('ui:multiplayer-rooms-ui', () => {
  let container: HTMLDivElement | null = null;
  let root: Root | null = null;

  function mount(el: ReactElement): HTMLDivElement {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    act(() => {
      root!.render(el);
    });
    return container;
  }

  afterEach(() => {
    if (root) {
      act(() => {
        root!.unmount();
      });
      root = null;
    }
    container?.remove();
    container = null;
    window.history.replaceState(null, '', '/');
    localStorage.clear();
    vi.restoreAllMocks();
  });

  // ui:multiplayer-rooms-ui - canonicalRoomUrl excludes local query params
  it('builds canonical shareable room URL without local query params', () => {
    expect(canonicalRoomUrl('snow-7', { origin: 'https://dunes.day', pathname: '/play/' })).toBe(
      'https://dunes.day/play/?room=snow-7',
    );
  });

  // ui:multiplayer-rooms-ui - generateRoomCode produces valid room codes
  it('generates valid room codes', () => {
    for (let i = 0; i < 10; i++) {
      expect(isValidRoomCode(generateRoomCode())).toBe(true);
    }
  });

  // ui:multiplayer-rooms-ui - solo mode shows CREATE ROOM, creating updates URL and shows room bar
  it('starts in solo mode, creates a room, copies link, and leaves back to solo', () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });

    const el = mount(<MultiplayerLobby relayUrl={null} initialSearch="?name=DOOM" />);
    const createBtn = el.querySelector('button')!;
    expect(createBtn.textContent).toBe('CREATE ROOM');

    act(() => {
      createBtn.click();
    });

    expect(window.location.search).toMatch(/^\?room=[a-z0-9-]+$/);
    const code = new URLSearchParams(window.location.search).get('room')!;
    expect(el.textContent).toContain(`ROOM ${code.toUpperCase()}`);
    expect(el.textContent).toContain('1 SKIER');

    const buttons = Array.from(el.querySelectorAll('button'));
    const copyBtn = buttons.find((b) => b.textContent === 'COPY LINK')!;
    act(() => {
      copyBtn.click();
    });
    expect(writeText).toHaveBeenCalledWith(canonicalRoomUrl(code));

    const leaveBtn = buttons.find((b) => b.textContent === 'LEAVE')!;
    act(() => {
      leaveBtn.click();
    });
    expect(window.location.search).toBe('');
    expect(el.querySelector('button')?.textContent).toBe('CREATE ROOM');
  });

  // ui:multiplayer-rooms-ui - valid ?room= query param auto-joins on load
  it('auto-joins a valid ?room= query parameter on load', () => {
    const el = mount(<MultiplayerLobby relayUrl={null} initialSearch="?room=latveria-1&name=DOOM" />);
    expect(el.textContent).toContain('ROOM LATVERIA-1');
    expect(el.textContent).toContain('LEAVE');
  });

  // ui:multiplayer-rooms-ui - overlay buttons stop event propagation and blur on click
  it('stops pointer/mouse/touch/click propagation on overlay buttons and blurs on click', () => {
    const parentClick = vi.fn();
    const parentMouseDown = vi.fn();
    const el = mount(
      <div onClick={parentClick} onMouseDown={parentMouseDown}>
        <MultiplayerLobby relayUrl={null} initialSearch="" />
      </div>,
    );

    const btn = el.querySelector('button')!;
    btn.focus();
    act(() => {
      btn.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
      btn.click();
    });
    expect(parentMouseDown).not.toHaveBeenCalled();
    expect(parentClick).not.toHaveBeenCalled();
    expect(document.activeElement).not.toBe(btn);
  });
});

describe('ui:player-username-input', () => {
  let container: HTMLDivElement | null = null;
  let root: Root | null = null;

  function mount(el: ReactElement): HTMLDivElement {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    act(() => {
      root!.render(el);
    });
    return container;
  }

  afterEach(() => {
    if (root) {
      act(() => {
        root!.unmount();
      });
      root = null;
    }
    container?.remove();
    container = null;
    localStorage.clear();
    vi.restoreAllMocks();
  });

  // ui:player-username-input - ?name= query param initializes username
  it('initializes username from ?name= query parameter', () => {
    const el = mount(<MultiplayerLobby relayUrl={null} initialSearch="?name=doom_99!" />);
    const input = el.querySelector('input[aria-label="Player username"]') as HTMLInputElement;
    expect(input.value).toBe('DOOM99');
  });

  // ui:player-username-input - editing sanitizes, caps at 10 chars, and persists in localStorage
  it('sanitizes edited username to 10 chars and persists across sessions in localStorage', () => {
    const el = mount(<MultiplayerLobby relayUrl={null} initialSearch="" />);
    const input = el.querySelector('input[aria-label="Player username"]') as HTMLInputElement;

    const setInputValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
    act(() => {
      setInputValue.call(input, 'von_doom-12345');
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });

    expect(input.value).toBe('VONDOOM-12');
    expect(localStorage.getItem('dunesdayName')).toBe('VONDOOM-12');

    act(() => {
      root!.unmount();
      root = null;
    });
    container?.remove();

    const el2 = mount(<MultiplayerLobby relayUrl={null} initialSearch="" />);
    const input2 = el2.querySelector('input[aria-label="Player username"]') as HTMLInputElement;
    expect(input2.value).toBe('VONDOOM-12');
  });

  // ui:player-username-input - stops propagation and blurs on Enter
  it('stops pointer/mouse/touch/click propagation on input and blurs on Enter', () => {
    const parentClick = vi.fn();
    const parentMouseDown = vi.fn();
    const el = mount(
      <div onClick={parentClick} onMouseDown={parentMouseDown}>
        <MultiplayerLobby relayUrl={null} initialSearch="" />
      </div>,
    );

    const input = el.querySelector('input[aria-label="Player username"]') as HTMLInputElement;
    input.focus();
    expect(document.activeElement).toBe(input);

    act(() => {
      input.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
      input.click();
    });
    expect(parentMouseDown).not.toHaveBeenCalled();
    expect(parentClick).not.toHaveBeenCalled();

    act(() => {
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    });
    expect(document.activeElement).not.toBe(input);
  });
});
