// @vitest-environment jsdom
import { act, cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  MIN_WINDOW_SIZE,
  TITLEBAR_CONTROLS_WIDTH,
  TITLEBAR_HEIGHT,
  TITLEBAR_VISIBLE_WIDTH,
} from '../../../src/features/desktop/geometry';
import { installBrowserStubs, resizeWorkspace, setupDesktop } from './utils';

const AREA = { width: 1200, height: 700 };

const frame = (appId: string) => document.querySelector<HTMLElement>(`[data-window="${appId}"]`)!;
const titlebar = (appId: string) => frame(appId).querySelector<HTMLElement>('[data-titlebar]')!;
const handle = (appId: string, which: 'e' | 's' | 'se') =>
  frame(appId).querySelector<HTMLElement>(`[data-resize-handle="${which}"]`)!;
const px = (value: string) => Number.parseInt(value, 10);
const rect = (appId: string) => ({
  x: px(frame(appId).style.left),
  y: px(frame(appId).style.top),
  width: px(frame(appId).style.width),
  height: px(frame(appId).style.height),
});

/** One frame of animation: pointer moves are applied once per frame. */
const nextFrame = () => act(() => void vi.advanceTimersByTime(20));

const pointer = (clientX: number, clientY: number, extra: PointerEventInit = {}) => ({
  clientX,
  clientY,
  pointerId: 1,
  button: 0,
  isPrimary: true,
  bubbles: true,
  ...extra,
});

function drag(element: HTMLElement, from: [number, number], to: [number, number]) {
  fireEvent.pointerDown(element, pointer(...from));
  fireEvent.pointerMove(element, pointer(...to));
  nextFrame();
  fireEvent.pointerUp(element, pointer(...to));
}

beforeEach(() => {
  installBrowserStubs();
  vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'setTimeout'] });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

function open(apps: Parameters<typeof setupDesktop>[0] = { initialApps: ['welcome', 'qr'] }) {
  const result = setupDesktop(apps);
  resizeWorkspace(AREA.width, AREA.height);
  return result;
}

describe('dragging by the titlebar', () => {
  it('moves the window by the distance the pointer moved', () => {
    open();
    const before = rect('qr');
    drag(titlebar('qr'), [300, 100], [400, 150]);
    expect(rect('qr')).toMatchObject({ x: before.x + 100, y: before.y + 50 });
    expect(rect('qr').width).toBe(before.width);
  });

  it('applies at most one update per animation frame, using the latest pointer position', () => {
    open();
    const before = rect('qr');
    const bar = titlebar('qr');
    fireEvent.pointerDown(bar, pointer(300, 100));
    fireEvent.pointerMove(bar, pointer(320, 110));
    fireEvent.pointerMove(bar, pointer(360, 130));
    expect(rect('qr')).toMatchObject({ x: before.x, y: before.y }); // nothing until the frame
    nextFrame();
    expect(rect('qr')).toMatchObject({ x: before.x + 60, y: before.y + 30 });
    fireEvent.pointerUp(bar, pointer(360, 130));
  });

  it('applies the last position even if the pointer is released before the next frame', () => {
    open();
    const before = rect('qr');
    const bar = titlebar('qr');
    fireEvent.pointerDown(bar, pointer(300, 100));
    fireEvent.pointerMove(bar, pointer(340, 120));
    fireEvent.pointerUp(bar, pointer(340, 120));
    expect(rect('qr')).toMatchObject({ x: before.x + 40, y: before.y + 20 });
  });

  it('stops following the pointer after it is released', () => {
    open();
    const bar = titlebar('qr');
    drag(bar, [300, 100], [350, 100]);
    const after = rect('qr');
    fireEvent.pointerMove(bar, pointer(900, 600));
    nextFrame();
    expect(rect('qr')).toEqual(after);
  });

  it('stops when the pointer is cancelled, for example by a touch gesture', () => {
    open();
    const bar = titlebar('qr');
    fireEvent.pointerDown(bar, pointer(300, 100));
    fireEvent.pointerCancel(bar, pointer(300, 100));
    const after = rect('qr');
    fireEvent.pointerMove(bar, pointer(500, 400));
    nextFrame();
    expect(rect('qr')).toEqual(after);
  });

  it('ignores the right and middle buttons', () => {
    open();
    const before = rect('qr');
    for (const button of [1, 2]) {
      fireEvent.pointerDown(titlebar('qr'), pointer(300, 100, { button }));
      fireEvent.pointerMove(titlebar('qr'), pointer(400, 200, { button }));
      nextFrame();
    }
    expect(rect('qr')).toEqual(before);
  });

  it('ignores a second finger while one is already dragging', () => {
    open();
    const bar = titlebar('qr');
    const before = rect('qr');
    fireEvent.pointerDown(bar, pointer(300, 100, { pointerId: 1 }));
    fireEvent.pointerMove(bar, pointer(800, 600, { pointerId: 2 }));
    nextFrame();
    expect(rect('qr')).toEqual(before);
    fireEvent.pointerUp(bar, pointer(300, 100, { pointerId: 1 }));
  });

  it('does not start from a button in the titlebar', () => {
    open();
    const before = rect('qr');
    const minimize = within(frame('qr')).getByRole('button', { name: 'Minimize QR Tool' });
    fireEvent.pointerDown(minimize, pointer(300, 100));
    fireEvent.pointerMove(minimize, pointer(400, 200));
    nextFrame();
    fireEvent.pointerUp(minimize, pointer(400, 200));
    expect(rect('qr')).toEqual(before);
  });

  it('does not start from inside the window content, so text can be selected', () => {
    open();
    const before = rect('qr');
    const field = screen.getByLabelText('Text or URL');
    fireEvent.pointerDown(field, pointer(300, 300));
    fireEvent.pointerMove(field, pointer(500, 500));
    nextFrame();
    expect(rect('qr')).toEqual(before);
  });

  it('raises the window being dragged', () => {
    open();
    const z = (id: string) => Number(frame(id).style.zIndex);
    expect(z('qr')).toBeGreaterThan(z('welcome'));
    drag(titlebar('welcome'), [100, 100], [110, 110]);
    expect(z('welcome')).toBeGreaterThan(z('qr'));
  });

  it('cannot drag a maximized window', () => {
    open();
    fireEvent.click(screen.getByRole('button', { name: 'Maximize QR Tool' }));
    const before = rect('qr');
    drag(titlebar('qr'), [300, 100], [400, 200]);
    expect(rect('qr')).toEqual(before);
  });

  it('is turned off for touch scrolling on the titlebar (touch-action: none)', () => {
    open();
    expect(titlebar('qr')).toHaveClass('touch-none');
    expect(titlebar('qr')).toHaveClass('select-none');
  });

  it('keeps the titlebar reachable however far it is dragged', () => {
    open();
    drag(titlebar('qr'), [300, 100], [300 + 99_999, 100 + 99_999]);
    let now = rect('qr');
    expect(now.x).toBe(AREA.width - TITLEBAR_VISIBLE_WIDTH);
    expect(now.y).toBe(AREA.height - TITLEBAR_HEIGHT);
    drag(titlebar('qr'), [300, 100], [300 - 99_999, 100 - 99_999]);
    now = rect('qr');
    expect(now.x + now.width).toBe(TITLEBAR_VISIBLE_WIDTH + TITLEBAR_CONTROLS_WIDTH);
    expect(now.y).toBe(0);
  });

  it('does not throw if the window closes while it is being dragged', () => {
    open();
    const bar = titlebar('qr');
    fireEvent.pointerDown(bar, pointer(300, 100));
    fireEvent.pointerMove(bar, pointer(350, 150));
    fireEvent.click(screen.getByRole('button', { name: 'Close QR Tool' }));
    expect(() => {
      nextFrame();
      fireEvent.pointerMove(document.body, pointer(400, 200));
      fireEvent.pointerUp(document.body, pointer(400, 200));
    }).not.toThrow();
    expect(frame('qr')).toBeNull();
  });
});

describe('resizing with the handles', () => {
  it('the corner handle changes the width and the height, never the position', () => {
    open();
    const before = rect('qr');
    drag(handle('qr', 'se'), [700, 400], [760, 440]);
    expect(rect('qr')).toEqual({ ...before, width: before.width + 60, height: before.height + 40 });
  });

  it('the east handle changes only the width', () => {
    open();
    const before = rect('qr');
    drag(handle('qr', 'e'), [700, 400], [730, 500]);
    expect(rect('qr')).toEqual({ ...before, width: before.width + 30 });
  });

  it('the south handle changes only the height', () => {
    open();
    const before = rect('qr');
    drag(handle('qr', 's'), [700, 400], [900, 430]);
    expect(rect('qr')).toEqual({ ...before, height: before.height + 30 });
  });

  it('never goes below the minimum size', () => {
    open();
    drag(handle('qr', 'se'), [700, 400], [700 - 9000, 400 - 9000]);
    expect(rect('qr')).toMatchObject(MIN_WINDOW_SIZE);
  });

  it('never grows past the edge of the window area', () => {
    open();
    drag(handle('qr', 'se'), [700, 400], [700 + 9000, 400 + 9000]);
    const now = rect('qr');
    expect(now.x + now.width).toBe(AREA.width);
    expect(now.y + now.height).toBe(AREA.height);
  });

  it('raises the window being resized', () => {
    open();
    const z = (id: string) => Number(frame(id).style.zIndex);
    drag(handle('welcome', 'se'), [500, 400], [520, 420]);
    expect(z('welcome')).toBeGreaterThan(z('qr'));
  });

  it('has no handles on a maximized window, and they return after Restore', () => {
    open();
    fireEvent.click(screen.getByRole('button', { name: 'Maximize QR Tool' }));
    expect(frame('qr').querySelectorAll('[data-resize-handle]')).toHaveLength(0);
    fireEvent.click(screen.getByRole('button', { name: 'Restore QR Tool' }));
    expect(frame('qr').querySelectorAll('[data-resize-handle]')).toHaveLength(3);
  });

  it('keeps the handles out of the tab order and out of the accessibility tree', () => {
    open();
    for (const which of ['e', 's', 'se'] as const) {
      expect(handle('qr', which)).toHaveAttribute('aria-hidden', 'true');
      expect(handle('qr', which)).not.toHaveAttribute('tabindex');
      expect(handle('qr', which)).toHaveClass('touch-none');
    }
  });

  it('ignores the right button', () => {
    open();
    const before = rect('qr');
    fireEvent.pointerDown(handle('qr', 'se'), pointer(700, 400, { button: 2 }));
    fireEvent.pointerMove(handle('qr', 'se'), pointer(800, 500, { button: 2 }));
    nextFrame();
    expect(rect('qr')).toEqual(before);
  });
});

describe('the keyboard', () => {
  const press = (target: HTMLElement, key: string, init: KeyboardEventInit = {}) =>
    fireEvent.keyDown(target, { key, altKey: true, bubbles: true, cancelable: true, ...init });

  it('Alt and an arrow move the window 16 pixels', () => {
    open();
    const button = within(frame('qr')).getByRole('button', { name: 'Close QR Tool' });
    const before = rect('qr');
    press(button, 'ArrowRight');
    expect(rect('qr')).toMatchObject({ x: before.x + 16, y: before.y });
    press(button, 'ArrowDown');
    expect(rect('qr')).toMatchObject({ x: before.x + 16, y: before.y + 16 });
    press(button, 'ArrowLeft');
    press(button, 'ArrowUp');
    expect(rect('qr')).toMatchObject({ x: before.x, y: before.y });
  });

  it('Alt, Shift and an arrow resize the window 16 pixels, right and down growing it', () => {
    open();
    const button = within(frame('qr')).getByRole('button', { name: 'Close QR Tool' });
    const before = rect('qr');
    press(button, 'ArrowRight', { shiftKey: true });
    press(button, 'ArrowDown', { shiftKey: true });
    expect(rect('qr')).toEqual({ ...before, width: before.width + 16, height: before.height + 16 });
    press(button, 'ArrowLeft', { shiftKey: true });
    press(button, 'ArrowUp', { shiftKey: true });
    expect(rect('qr')).toEqual(before);
  });

  it('moves only the window the key was pressed in', () => {
    open();
    const welcomeBefore = rect('welcome');
    press(within(frame('qr')).getByRole('button', { name: 'Close QR Tool' }), 'ArrowRight');
    expect(rect('welcome')).toEqual(welcomeBefore);
  });

  it('stops the browser from acting on the key (Alt and Left goes back in a browser)', () => {
    open();
    const button = within(frame('qr')).getByRole('button', { name: 'Close QR Tool' });
    expect(press(button, 'ArrowLeft')).toBe(false); // fireEvent returns false when prevented
  });

  it('leaves other keys alone', () => {
    open();
    const button = within(frame('qr')).getByRole('button', { name: 'Close QR Tool' });
    const before = rect('qr');
    expect(fireEvent.keyDown(button, { key: 'ArrowRight', cancelable: true })).toBe(true);
    expect(fireEvent.keyDown(button, { key: 'a', altKey: true, cancelable: true })).toBe(true);
    expect(
      fireEvent.keyDown(button, {
        key: 'ArrowRight',
        ctrlKey: true,
        altKey: true,
        cancelable: true,
      }),
    ).toBe(true);
    expect(rect('qr')).toEqual(before);
  });

  it('leaves Alt and the arrows to a text field', () => {
    open();
    const field = screen.getByLabelText('Text or URL');
    const before = rect('qr');
    expect(press(field, 'ArrowLeft')).toBe(true); // not prevented: the field keeps it
    expect(press(field, 'ArrowRight', { shiftKey: true })).toBe(true);
    expect(rect('qr')).toEqual(before);
  });

  it('keeps a window reachable when the key is held down', () => {
    open();
    const button = within(frame('qr')).getByRole('button', { name: 'Close QR Tool' });
    for (let i = 0; i < 200; i += 1) press(button, 'ArrowRight', { repeat: i > 0 });
    expect(rect('qr').x).toBe(AREA.width - TITLEBAR_VISIBLE_WIDTH);
    for (let i = 0; i < 200; i += 1) press(button, 'ArrowDown', { repeat: true });
    expect(rect('qr').y).toBe(AREA.height - TITLEBAR_HEIGHT);
  });

  it('does nothing to a maximized window', () => {
    open();
    fireEvent.click(screen.getByRole('button', { name: 'Maximize QR Tool' }));
    const before = rect('qr');
    press(within(frame('qr')).getByRole('button', { name: 'Restore QR Tool' }), 'ArrowRight');
    expect(rect('qr')).toEqual(before);
  });

  it('mentions the shortcuts in the Welcome window', () => {
    open();
    expect(
      within(frame('welcome')).getByText(/Alt \+ arrow keys move the focused window/),
    ).toBeInTheDocument();
  });
});
