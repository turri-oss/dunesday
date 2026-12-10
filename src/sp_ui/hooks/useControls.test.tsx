import { act, useEffect, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BASE_SPEED, Game, TICK_MS, type Controls } from '../../sp_engine';
import { Screen } from '../screen';
import { useControls, type TapPoint } from './useControls';

interface FakeTouch {
  identifier: number;
  clientX: number;
  clientY: number;
}

function dispatchTouch(el: HTMLElement, type: string, touches: FakeTouch[], changedTouches: FakeTouch[]) {
  const event = new Event(type, { bubbles: true, cancelable: true }) as TouchEvent;
  Object.defineProperty(event, 'touches', { value: touches });
  Object.defineProperty(event, 'changedTouches', { value: changedTouches });
  el.dispatchEvent(event);
  return event;
}

function mountHarness(
  onAction: (point?: TapPoint) => boolean | void = () => false,
  onKey: (key: string) => void = () => {},
) {
  (globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);

  let read!: () => Controls;
  let canvas!: HTMLCanvasElement;

  function Harness() {
    const ref = useRef<HTMLCanvasElement>(null);
    const controls = useControls(ref, onAction, onKey);
    useEffect(() => {
      read = controls;
      canvas = ref.current!;
    }, [controls]);
    return <canvas ref={ref} />;
  }

  act(() => {
    root.render(<Harness />);
  });

  vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue({
    left: 0,
    top: 0,
    width: 300,
    height: 600,
    right: 300,
    bottom: 600,
    x: 0,
    y: 0,
    toJSON: () => ({}),
  });

  return {
    get canvas() {
      return canvas;
    },
    read: () => read(),
    unmount() {
      act(() => root.unmount());
      container.remove();
    },
  };
}

describe('useControls touch gestures', () => {
  let now = 1000;

  beforeEach(() => {
    now = 1000;
    vi.spyOn(performance, 'now').mockImplementation(() => now);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('steers left on the left half and right on the right half', () => {
    const h = mountHarness();
    const leftTouch: FakeTouch = { identifier: 1, clientX: 80, clientY: 450 };
    dispatchTouch(h.canvas, 'touchstart', [leftTouch], [leftTouch]);
    expect(h.read()).toEqual({ left: true, right: false, jump: false });

    const movedRight: FakeTouch = { identifier: 1, clientX: 220, clientY: 450 };
    dispatchTouch(h.canvas, 'touchmove', [movedRight], [movedRight]);
    expect(h.read()).toEqual({ left: false, right: true, jump: false });

    dispatchTouch(h.canvas, 'touchend', [], [movedRight]);
    expect(h.read()).toEqual({ left: false, right: false, jump: false });
    h.unmount();
  });

  it('pulses jump once on a double-tap', () => {
    const h = mountHarness();
    const t1: FakeTouch = { identifier: 1, clientX: 80, clientY: 420 };
    const t2: FakeTouch = { identifier: 2, clientX: 85, clientY: 425 };

    dispatchTouch(h.canvas, 'touchstart', [t1], [t1]);
    now += 60;
    dispatchTouch(h.canvas, 'touchend', [], [t1]);
    expect(h.read().jump).toBe(false);

    now += 110;
    dispatchTouch(h.canvas, 'touchstart', [t2], [t2]);
    expect(h.read().jump).toBe(true);
    expect(h.read().jump).toBe(false);

    now += 50;
    dispatchTouch(h.canvas, 'touchend', [], [t2]);
    now += 90;
    const t3: FakeTouch = { identifier: 3, clientX: 84, clientY: 422 };
    dispatchTouch(h.canvas, 'touchstart', [t3], [t3]);
    expect(h.read().jump).toBe(false);
    h.unmount();
  });

  it('allows holding one thumb to steer while double-tapping with the other thumb to jump', () => {
    const h = mountHarness();
    const leftThumb: FakeTouch = { identifier: 1, clientX: 40, clientY: 460 };
    dispatchTouch(h.canvas, 'touchstart', [leftThumb], [leftThumb]);

    now += 800;
    const tap1: FakeTouch = { identifier: 2, clientX: 240, clientY: 460 };
    dispatchTouch(h.canvas, 'touchstart', [leftThumb, tap1], [tap1]);
    now += 55;
    dispatchTouch(h.canvas, 'touchend', [leftThumb], [tap1]);

    now += 100;
    const tap2: FakeTouch = { identifier: 3, clientX: 244, clientY: 458 };
    dispatchTouch(h.canvas, 'touchstart', [leftThumb, tap2], [tap2]);

    const c = h.read();
    expect(c.left).toBe(true);
    expect(c.jump).toBe(true);
    h.unmount();
  });

  it('does not jump when alternating left and right steering taps far apart', () => {
    const h = mountHarness();
    const leftTap: FakeTouch = { identifier: 1, clientX: 40, clientY: 450 };
    const rightTap: FakeTouch = { identifier: 2, clientX: 260, clientY: 450 };

    dispatchTouch(h.canvas, 'touchstart', [leftTap], [leftTap]);
    now += 60;
    dispatchTouch(h.canvas, 'touchend', [], [leftTap]);
    now += 90;
    dispatchTouch(h.canvas, 'touchstart', [rightTap], [rightTap]);

    expect(h.read().jump).toBe(false);
    h.unmount();
  });

  it('starts at fast downhill speed and jumps on double-tap without misfiring on the start tap', () => {
    const screen = new Screen(new Game());
    const h = mountHarness(() => screen.action());

    const t1: FakeTouch = { identifier: 1, clientX: 150, clientY: 450 };
    dispatchTouch(h.canvas, 'touchstart', [t1], [t1]);
    expect(screen.phase).toBe('play');
    expect(screen.game.run!.speed).toBe(BASE_SPEED);
    now += 50;
    dispatchTouch(h.canvas, 'touchend', [], [t1]);

    screen.frame(TICK_MS * 4, h.read);
    expect(screen.game.run!.speed).toBeGreaterThanOrEqual(BASE_SPEED);
    now += 100;
    const t2: FakeTouch = { identifier: 2, clientX: 152, clientY: 452 };
    dispatchTouch(h.canvas, 'touchstart', [t2], [t2]);
    screen.frame(TICK_MS, h.read);
    expect(screen.game.run!.player.z).toBe(0);
    now += 50;
    dispatchTouch(h.canvas, 'touchend', [], [t2]);

    now += 100;
    const t3: FakeTouch = { identifier: 3, clientX: 150, clientY: 450 };
    dispatchTouch(h.canvas, 'touchstart', [t3], [t3]);
    screen.frame(TICK_MS, h.read);
    expect(screen.game.run!.player.z).toBeGreaterThan(0);

    h.unmount();
  });

  it('rolls a random Santa hat colour on the title screen via R or tapping RANDOM HAT without starting', () => {
    const screen = new Screen(new Game());
    const h = mountHarness(
      (point) => (point ? screen.tap(point.dx, point.y) : screen.action()),
      (key) => screen.key(key),
    );
    expect(screen.game.profile.hat).toBe('red');

    const hatTap: FakeTouch = { identifier: 1, clientX: 150, clientY: 365 };
    dispatchTouch(h.canvas, 'touchstart', [hatTap], [hatTap]);
    dispatchTouch(h.canvas, 'touchend', [], [hatTap]);
    expect(screen.phase).toBe('title');
    expect(screen.game.profile.hat).toMatch(/^#[0-9a-f]{6}$/);

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'r' }));
    expect(screen.phase).toBe('title');
    expect(screen.game.profile.hat).toMatch(/^#[0-9a-f]{6}$/);

    const chosenHat = screen.game.profile.hat;
    const startTap: FakeTouch = { identifier: 2, clientX: 150, clientY: 512 };
    dispatchTouch(h.canvas, 'touchstart', [startTap], [startTap]);
    expect(screen.phase).toBe('play');
    expect(screen.game.profile.hat).toBe(chosenHat);

    h.unmount();
  });
});
