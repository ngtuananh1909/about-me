import { describe, expect, it } from 'vitest';
import { APP_IDS, APP_META, type AppId } from '../../../src/features/desktop/app-meta';
import {
  Z_COMPACT_THRESHOLD,
  createInitialDesktopState,
  desktopReducer,
  getFocusedAppId,
  getWindow,
  type DesktopAction,
  type DesktopState,
} from '../../../src/features/desktop/window-manager';
import {
  TITLEBAR_HEIGHT,
  TITLEBAR_CONTROLS_WIDTH,
  TITLEBAR_VISIBLE_WIDTH,
  clampRect,
  getWorkspaceRect,
  type Rect,
} from '../../../src/features/desktop/geometry';

const viewport = { width: 1200, height: 700 };
const workspace = getWorkspaceRect(viewport);

function run(state: DesktopState, ...actions: DesktopAction[]): DesktopState {
  return actions.reduce(desktopReducer, state);
}
const empty = () => createInitialDesktopState(viewport, []);
const open = (appId: AppId): DesktopAction => ({ type: 'open', appId });
const rectOf = (state: DesktopState, appId: AppId): Rect => getWindow(state, appId)!.rect;
const zOf = (state: DesktopState, appId: AppId) => getWindow(state, appId)!.z;

describe('createInitialDesktopState', () => {
  it('starts with no windows and nothing focused', () => {
    const state = empty();
    expect(state.windows).toEqual([]);
    expect(getFocusedAppId(state)).toBeNull();
    expect(state.workspace).toEqual(workspace);
  });

  it('opens the requested apps in order, the last one on top and focused', () => {
    const state = createInitialDesktopState(viewport, ['welcome', 'qr']);
    expect(state.windows.map((w) => w.appId)).toEqual(['welcome', 'qr']);
    expect(zOf(state, 'qr')).toBeGreaterThan(zOf(state, 'welcome'));
    expect(getFocusedAppId(state)).toBe('qr');
  });

  it('opens an app only once even if it is listed twice', () => {
    const state = createInitialDesktopState(viewport, ['qr', 'qr']);
    expect(state.windows).toHaveLength(1);
  });
});

describe('open', () => {
  it('adds a normal window, raises it and focuses it', () => {
    const state = run(empty(), open('welcome'));
    const window = getWindow(state, 'welcome')!;
    expect(window.status).toBe('normal');
    expect(window.restoreRect).toBeNull();
    expect(getFocusedAppId(state)).toBe('welcome');
  });

  it('opens each app at its own default size, inside the workspace', () => {
    const state = run(empty(), open('welcome'), open('qr'));
    for (const id of ['welcome', 'qr'] as const) {
      const rect = rectOf(state, id);
      expect(rect.width).toBeLessThanOrEqual(workspace.width);
      expect(rect.x + rect.width).toBeLessThanOrEqual(workspace.width);
      expect(rect.y + rect.height).toBeLessThanOrEqual(workspace.height);
      expect(rect.width).toBe(Math.min(APP_META[id].defaultSize.width, workspace.width));
    }
  });

  it('cascades a second window instead of stacking it exactly on the first', () => {
    const state = run(empty(), open('welcome'), open('qr'));
    expect(rectOf(state, 'qr')).not.toEqual(rectOf(state, 'welcome'));
  });

  it('raises and focuses a window that is already open, without moving it', () => {
    let state = run(empty(), open('welcome'), open('qr'));
    const before = rectOf(state, 'welcome');
    state = run(state, open('welcome'));
    expect(getFocusedAppId(state)).toBe('welcome');
    expect(rectOf(state, 'welcome')).toEqual(before);
    expect(state.windows).toHaveLength(2);
  });

  it('restores a minimized window to where it was and focuses it', () => {
    let state = run(empty(), open('welcome'), open('qr'));
    const before = rectOf(state, 'qr');
    state = run(state, { type: 'minimize', appId: 'qr' });
    expect(getWindow(state, 'qr')!.status).toBe('minimized');
    state = run(state, open('qr'));
    expect(getWindow(state, 'qr')!.status).toBe('normal');
    expect(rectOf(state, 'qr')).toEqual(before);
    expect(getFocusedAppId(state)).toBe('qr');
  });

  it('brings back a window that was maximized when it was minimized as maximized', () => {
    let state = run(empty(), open('qr'), { type: 'toggleMaximize', appId: 'qr' });
    state = run(state, { type: 'minimize', appId: 'qr' }, open('qr'));
    expect(getWindow(state, 'qr')!.status).toBe('maximized');
    expect(rectOf(state, 'qr')).toEqual(workspace);
  });

  it('ignores an app id it does not know', () => {
    const state = run(empty(), open('welcome'));
    expect(desktopReducer(state, { type: 'open', appId: 'nope' as AppId })).toBe(state);
  });
});

describe('focus', () => {
  it('raises a window above the others', () => {
    let state = run(empty(), open('welcome'), open('qr'));
    state = run(state, { type: 'focus', appId: 'welcome' });
    expect(getFocusedAppId(state)).toBe('welcome');
    expect(zOf(state, 'welcome')).toBeGreaterThan(zOf(state, 'qr'));
  });

  it('returns the very same state when the window is already on top', () => {
    const state = run(empty(), open('welcome'), open('qr'));
    expect(desktopReducer(state, { type: 'focus', appId: 'qr' })).toBe(state);
  });

  it('returns the same state for a window that is not open', () => {
    const state = run(empty(), open('welcome'));
    expect(desktopReducer(state, { type: 'focus', appId: 'qr' })).toBe(state);
  });

  it('brings a minimized window back', () => {
    let state = run(empty(), open('welcome'), open('qr'), { type: 'minimize', appId: 'qr' });
    state = run(state, { type: 'focus', appId: 'qr' });
    expect(getWindow(state, 'qr')!.status).toBe('normal');
    expect(getFocusedAppId(state)).toBe('qr');
  });
});

describe('close', () => {
  it('removes the window and focuses the one now on top', () => {
    let state = run(empty(), open('welcome'), open('qr'));
    state = run(state, { type: 'close', appId: 'qr' });
    expect(state.windows.map((w) => w.appId)).toEqual(['welcome']);
    expect(getFocusedAppId(state)).toBe('welcome');
  });

  it('skips minimized windows when choosing what to focus', () => {
    let state = run(empty(), open('welcome'), open('qr'));
    state = run(state, { type: 'minimize', appId: 'welcome' }, { type: 'close', appId: 'qr' });
    expect(getFocusedAppId(state)).toBeNull();
    expect(state.windows).toHaveLength(1);
  });

  it('leaves nothing focused when the last window closes', () => {
    const state = run(empty(), open('welcome'), { type: 'close', appId: 'welcome' });
    expect(state.windows).toEqual([]);
    expect(getFocusedAppId(state)).toBeNull();
  });

  it('returns the same state for a window that is not open', () => {
    const state = run(empty(), open('welcome'));
    expect(desktopReducer(state, { type: 'close', appId: 'qr' })).toBe(state);
  });

  it('lets an app open again afterwards as a fresh window', () => {
    let state = run(empty(), open('qr'), { type: 'toggleMaximize', appId: 'qr' });
    state = run(state, { type: 'close', appId: 'qr' }, open('qr'));
    expect(getWindow(state, 'qr')!.status).toBe('normal');
    expect(getWindow(state, 'qr')!.restoreRect).toBeNull();
  });
});

describe('minimize', () => {
  it('hides the window and passes focus to the next one', () => {
    let state = run(empty(), open('welcome'), open('qr'));
    state = run(state, { type: 'minimize', appId: 'qr' });
    expect(getWindow(state, 'qr')!.status).toBe('minimized');
    expect(getFocusedAppId(state)).toBe('welcome');
  });

  it('leaves nothing focused when the only window is minimized', () => {
    const state = run(empty(), open('welcome'), { type: 'minimize', appId: 'welcome' });
    expect(getFocusedAppId(state)).toBeNull();
  });

  it('keeps the window in the list, so the dock can show it as open', () => {
    const state = run(empty(), open('welcome'), { type: 'minimize', appId: 'welcome' });
    expect(state.windows).toHaveLength(1);
  });
});

describe('toggleMaximize', () => {
  it('fills the workspace and remembers the old rectangle', () => {
    let state = run(empty(), open('qr'));
    const before = rectOf(state, 'qr');
    state = run(state, { type: 'toggleMaximize', appId: 'qr' });
    const window = getWindow(state, 'qr')!;
    expect(window.status).toBe('maximized');
    expect(window.rect).toEqual(workspace);
    expect(window.restoreRect).toEqual(before);
  });

  it('restores exactly the rectangle it had', () => {
    let state = run(empty(), open('qr'), { type: 'move', appId: 'qr', x: 133, y: 77 });
    const before = rectOf(state, 'qr');
    state = run(
      state,
      { type: 'toggleMaximize', appId: 'qr' },
      { type: 'toggleMaximize', appId: 'qr' },
    );
    expect(getWindow(state, 'qr')!.status).toBe('normal');
    expect(rectOf(state, 'qr')).toEqual(before);
    expect(getWindow(state, 'qr')!.restoreRect).toBeNull();
  });

  it('restores inside the workspace if the viewport shrank while it was maximized', () => {
    let state = run(empty(), open('qr'), { type: 'move', appId: 'qr', x: 600, y: 300 });
    state = run(state, { type: 'toggleMaximize', appId: 'qr' });
    state = run(state, { type: 'viewport', width: 500, height: 400 });
    state = run(state, { type: 'toggleMaximize', appId: 'qr' });
    const rect = rectOf(state, 'qr');
    expect(rect.x + rect.width).toBeLessThanOrEqual(500);
    expect(rect.y + rect.height).toBeLessThanOrEqual(400);
  });

  it('raises the window it maximizes', () => {
    let state = run(empty(), open('welcome'), open('qr'));
    state = run(state, { type: 'toggleMaximize', appId: 'welcome' });
    expect(getFocusedAppId(state)).toBe('welcome');
  });

  it('does nothing to a minimized window', () => {
    const state = run(empty(), open('qr'), { type: 'minimize', appId: 'qr' });
    expect(desktopReducer(state, { type: 'toggleMaximize', appId: 'qr' })).toBe(state);
  });
});

describe('move', () => {
  it('moves a window', () => {
    const state = run(empty(), open('qr'), { type: 'move', appId: 'qr', x: 200, y: 150 });
    expect(rectOf(state, 'qr')).toMatchObject({ x: 200, y: 150 });
  });

  it('keeps the titlebar reachable however far the window is dragged', () => {
    const state = run(empty(), open('qr'), { type: 'move', appId: 'qr', x: -99999, y: 99999 });
    const rect = rectOf(state, 'qr');
    expect(rect.x + rect.width).toBeGreaterThanOrEqual(
      TITLEBAR_VISIBLE_WIDTH + TITLEBAR_CONTROLS_WIDTH,
    );
    expect(rect.y).toBeLessThanOrEqual(workspace.height - TITLEBAR_HEIGHT);
  });

  it('does not move a maximized window', () => {
    const state = run(empty(), open('qr'), { type: 'toggleMaximize', appId: 'qr' });
    expect(desktopReducer(state, { type: 'move', appId: 'qr', x: 5, y: 5 })).toBe(state);
  });

  it('does not change the stacking order', () => {
    const before = run(empty(), open('welcome'), open('qr'));
    const after = run(before, { type: 'move', appId: 'welcome', x: 10, y: 10 });
    expect(zOf(after, 'welcome')).toBe(zOf(before, 'welcome'));
  });
});

describe('resize', () => {
  it('sets the new rectangle', () => {
    const state = run(empty(), open('qr'), {
      type: 'resize',
      appId: 'qr',
      rect: { x: 100, y: 100, width: 600, height: 450 },
    });
    expect(rectOf(state, 'qr')).toEqual({ x: 100, y: 100, width: 600, height: 450 });
  });

  it('never goes below the minimum size or above the workspace', () => {
    let state = run(empty(), open('qr'), {
      type: 'resize',
      appId: 'qr',
      rect: { x: 0, y: 0, width: 5, height: 5 },
    });
    expect(rectOf(state, 'qr').width).toBeGreaterThanOrEqual(300);
    state = run(state, {
      type: 'resize',
      appId: 'qr',
      rect: { x: 0, y: 0, width: 99999, height: 99999 },
    });
    expect(rectOf(state, 'qr').width).toBe(workspace.width);
    expect(rectOf(state, 'qr').height).toBe(workspace.height);
  });

  it('does not resize a maximized window', () => {
    const state = run(empty(), open('qr'), { type: 'toggleMaximize', appId: 'qr' });
    const action: DesktopAction = {
      type: 'resize',
      appId: 'qr',
      rect: { x: 0, y: 0, width: 400, height: 300 },
    };
    expect(desktopReducer(state, action)).toBe(state);
  });
});

// Review focus 2: the viewport shrinks after a window was dragged near an edge.
describe('viewport', () => {
  it('re-clamps every window so each titlebar stays reachable after the viewport shrinks', () => {
    let state = createInitialDesktopState({ width: 1440, height: 900 }, ['welcome', 'qr']);
    state = run(
      state,
      { type: 'move', appId: 'qr', x: 1300, y: 800 }, // dragged near the bottom right corner
      { type: 'move', appId: 'welcome', x: 1000, y: 10 },
    );
    state = run(state, { type: 'viewport', width: 800, height: 500 });
    const area = getWorkspaceRect({ width: 800, height: 500 });
    for (const window of state.windows) {
      expect(window.rect.x, window.appId).toBeLessThanOrEqual(area.width - TITLEBAR_VISIBLE_WIDTH);
      expect(window.rect.x + window.rect.width).toBeGreaterThanOrEqual(
        Math.min(TITLEBAR_VISIBLE_WIDTH + TITLEBAR_CONTROLS_WIDTH, window.rect.width),
      );
      expect(window.rect.y).toBeLessThanOrEqual(area.height - TITLEBAR_HEIGHT);
      expect(window.rect.y).toBeGreaterThanOrEqual(0);
      expect(window.rect.width).toBeLessThanOrEqual(area.width);
      expect(window.rect.height).toBeLessThanOrEqual(area.height);
    }
  });

  it('refits a maximized window to the new workspace', () => {
    let state = run(empty(), open('qr'), { type: 'toggleMaximize', appId: 'qr' });
    state = run(state, { type: 'viewport', width: 900, height: 600 });
    expect(rectOf(state, 'qr')).toEqual(getWorkspaceRect({ width: 900, height: 600 }));
    expect(getWindow(state, 'qr')!.status).toBe('maximized');
  });

  it('also refits a minimized window that was maximized', () => {
    let state = run(empty(), open('qr'), { type: 'toggleMaximize', appId: 'qr' });
    state = run(
      state,
      { type: 'minimize', appId: 'qr' },
      { type: 'viewport', width: 900, height: 600 },
    );
    expect(rectOf(state, 'qr')).toEqual(getWorkspaceRect({ width: 900, height: 600 }));
  });

  // A visitor who shrinks the browser expects a window they could see completely to stay
  // completely visible when it fits, not to be left hanging over the edge with 96px showing.
  it('keeps a window that was fully visible fully visible when the viewport shrinks', () => {
    let state = run(empty(), open('qr'), { type: 'move', appId: 'qr', x: 500, y: 250 });
    expect(rectOf(state, 'qr').x + rectOf(state, 'qr').width).toBeLessThanOrEqual(1200);
    state = run(state, { type: 'viewport', width: 800, height: 500 });
    const rect = rectOf(state, 'qr');
    expect(rect.x).toBeGreaterThanOrEqual(0);
    expect(rect.y).toBeGreaterThanOrEqual(0);
    expect(rect.x + rect.width).toBeLessThanOrEqual(800);
    expect(rect.y + rect.height).toBeLessThanOrEqual(500);
  });

  it('does not pull back a window the visitor dragged partly off screen on purpose', () => {
    let state = run(empty(), open('qr'), { type: 'move', appId: 'qr', x: 1150, y: 100 });
    const before = rectOf(state, 'qr');
    expect(before.x + before.width).toBeGreaterThan(1200); // partly outside already
    state = run(state, { type: 'viewport', width: 1100, height: 700 });
    const rect = rectOf(state, 'qr');
    expect(rect.x + rect.width).toBeGreaterThan(1100); // still hanging over the edge
    expect(rect.x).toBeLessThanOrEqual(1100 - TITLEBAR_VISIBLE_WIDTH); // but reachable
  });

  it('shrinks a window that is bigger than the new area, and keeps it inside', () => {
    let state = run(empty(), open('qr'));
    state = run(state, { type: 'viewport', width: 400, height: 300 });
    const rect = rectOf(state, 'qr');
    expect(rect.width).toBeLessThanOrEqual(400);
    expect(rect.height).toBeLessThanOrEqual(300);
    expect(rect.x + rect.width).toBeLessThanOrEqual(400);
    expect(rect.y + rect.height).toBeLessThanOrEqual(300);
  });

  it('leaves windows where they are when the viewport grows', () => {
    let state = run(empty(), open('qr'), { type: 'move', appId: 'qr', x: 300, y: 120 });
    const before = rectOf(state, 'qr');
    state = run(state, { type: 'viewport', width: 2000, height: 1200 });
    expect(rectOf(state, 'qr')).toEqual(before);
  });

  it('returns the same state when nothing changed', () => {
    const state = run(empty(), open('qr'));
    expect(desktopReducer(state, { type: 'viewport', ...viewport })).toBe(state);
  });

  // A container that is hidden or not laid out yet reports 0x0. Applying it would shrink every
  // window to nothing, and they could not grow back, so a viewport with no area is ignored.
  it.each([
    [0, 0],
    [0, 600],
    [900, 0],
    [Number.NaN, 600],
    [-10, 600],
  ])('ignores a viewport that has no area (%s x %s)', (width, height) => {
    const state = run(empty(), open('qr'));
    expect(desktopReducer(state, { type: 'viewport', width, height })).toBe(state);
  });
});

describe('stacking order', () => {
  it(`compacts z values once they pass ${Z_COMPACT_THRESHOLD}, keeping the order`, () => {
    let state = run(empty(), open('welcome'), open('qr'));
    for (let i = 0; i < Z_COMPACT_THRESHOLD + 200; i += 1) {
      state = run(state, { type: 'focus', appId: i % 2 === 0 ? 'welcome' : 'qr' });
    }
    expect(Math.max(...state.windows.map((w) => w.z))).toBeLessThanOrEqual(
      Z_COMPACT_THRESHOLD + state.windows.length,
    );
    const lastFocused = (Z_COMPACT_THRESHOLD + 200 - 1) % 2 === 0 ? 'welcome' : 'qr';
    expect(getFocusedAppId(state)).toBe(lastFocused);
    const zs = state.windows.map((w) => w.z);
    expect(new Set(zs).size).toBe(zs.length);
  });
});

// Random action sequences must never break the rules that keep the desktop usable.
describe('invariants under random use', () => {
  function seeded(seed: number) {
    let value = seed;
    return () => {
      value = (value + 0x6d2b79f5) | 0;
      let t = Math.imul(value ^ (value >>> 15), 1 | value);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function check(state: DesktopState, step: number) {
    const ids = state.windows.map((w) => w.appId);
    expect(new Set(ids).size, `step ${step}: one window per app`).toBe(ids.length);
    const zs = state.windows.map((w) => w.z);
    expect(new Set(zs).size, `step ${step}: unique z`).toBe(zs.length);
    for (const window of state.windows) {
      for (const value of Object.values(window.rect)) {
        expect(Number.isFinite(value), `step ${step}: finite rect`).toBe(true);
      }
      if (window.status === 'maximized') {
        expect(window.rect, `step ${step}: maximized fills the workspace`).toEqual(state.workspace);
        expect(window.restoreRect, `step ${step}: maximized remembers its rect`).not.toBeNull();
      }
      if (window.status === 'normal') {
        expect(window.restoreRect, `step ${step}: normal has no saved rect`).toBeNull();
        expect(clampRect(window.rect, state.workspace), `step ${step}: reachable`).toEqual(
          window.rect,
        );
      }
    }
    const visible = state.windows.filter((w) => w.status !== 'minimized');
    const top = visible.length ? visible.reduce((a, b) => (b.z > a.z ? b : a)).appId : null;
    expect(getFocusedAppId(state), `step ${step}: focus is the top visible window`).toBe(top);
  }

  it.each([1, 2, 3, 4, 5])('keeps every rule over 400 random actions (seed %i)', (seed) => {
    const random = seeded(seed);
    const pick = <T>(items: readonly T[]) => items[Math.floor(random() * items.length)]!;
    const number = (low: number, high: number) => low + random() * (high - low);
    let state = createInitialDesktopState(viewport, ['welcome']);

    for (let step = 0; step < 400; step += 1) {
      const appId = pick(APP_IDS);
      const action: DesktopAction = pick<DesktopAction>([
        { type: 'open', appId },
        { type: 'close', appId },
        { type: 'focus', appId },
        { type: 'minimize', appId },
        { type: 'toggleMaximize', appId },
        { type: 'move', appId, x: number(-3000, 3000), y: number(-3000, 3000) },
        {
          type: 'resize',
          appId,
          rect: {
            x: number(-500, 1500),
            y: number(-500, 900),
            width: number(0, 3000),
            height: number(0, 2000),
          },
        },
        { type: 'viewport', width: number(0, 2200), height: number(0, 1400) },
      ]);
      state = desktopReducer(state, action);
      check(state, step);
    }
  });
});

describe('where a new window opens', () => {
  it('puts an app that is anchored to the right against the right margin, away from the first window', () => {
    const state = run(empty(), open('welcome'), open('terminal'));
    const welcome = rectOf(state, 'welcome');
    const terminal = rectOf(state, 'terminal');
    expect(terminal.x + terminal.width).toBe(workspace.width - 24);
    expect(terminal.y).toBe(24);
    // On a screen this wide the two windows sit side by side and do not cover each other.
    expect(terminal.x).toBeGreaterThanOrEqual(welcome.x + welcome.width);
  });

  it('still places the other apps with the cascade', () => {
    const state = run(empty(), open('welcome'), open('qr'));
    expect(rectOf(state, 'qr').x).toBe(rectOf(state, 'welcome').x + 32);
  });

  it('keeps an anchored window inside a narrow area', () => {
    const narrow = createInitialDesktopState({ width: 500, height: 400 }, ['welcome', 'terminal']);
    const rect = rectOf(narrow, 'terminal');
    expect(rect.x).toBeGreaterThanOrEqual(0);
    expect(rect.x + rect.width).toBeLessThanOrEqual(500);
  });
});
