/**
 * The desktop's window manager as a pure reducer. It knows nothing about the DOM: pointer events
 * and keyboard shortcuts turn into actions elsewhere, and this file decides what they do.
 *
 * Rules it keeps after every action (a seeded fuzz test checks them):
 * - one window per app, and every window has its own stacking number;
 * - a window that is not maximized stays reachable (see `clampRect`);
 * - a maximized window fills the workspace and remembers where to go back to;
 * - the focused window is always the topmost one that is not minimized.
 */
import { APP_META, isAppId, type AppId } from './app-meta';
import {
  anchorRightRect,
  cascadeRect,
  clampRect,
  fitRect,
  getWorkspaceRect,
  isInside,
  type Rect,
  type Size,
} from './geometry';

export type WindowStatus = 'normal' | 'minimized' | 'maximized';

export interface WindowState {
  appId: AppId;
  rect: Rect;
  /** Where a maximized window goes back to; null for a window that is not maximized. */
  restoreRect: Rect | null;
  /** Stacking order: a higher number is in front. */
  z: number;
  status: WindowStatus;
  /** For a minimized window: it was maximized, so it comes back maximized. */
  wasMaximized: boolean;
}

export interface DesktopState {
  workspace: Rect;
  /** In the order the windows were first opened. Stacking uses `z`, not this order. */
  windows: WindowState[];
  nextZ: number;
}

export type DesktopAction =
  | { type: 'open'; appId: AppId }
  | { type: 'close'; appId: AppId }
  | { type: 'focus'; appId: AppId }
  | { type: 'minimize'; appId: AppId }
  | { type: 'toggleMaximize'; appId: AppId }
  | { type: 'move'; appId: AppId; x: number; y: number }
  | { type: 'resize'; appId: AppId; rect: Rect }
  | { type: 'viewport'; width: number; height: number };

/** Once the next stacking number passes this, the numbers are renumbered from 1. */
export const Z_COMPACT_THRESHOLD = 1000;

export function createInitialDesktopState(
  viewport: Size,
  openApps: readonly AppId[],
): DesktopState {
  const empty: DesktopState = { workspace: getWorkspaceRect(viewport), windows: [], nextZ: 1 };
  return openApps.reduce<DesktopState>(
    (state, appId) => desktopReducer(state, { type: 'open', appId }),
    empty,
  );
}

export function getWindow(state: DesktopState, appId: AppId): WindowState | undefined {
  return state.windows.find((window) => window.appId === appId);
}

/** The app whose window has focus: the topmost one that is not minimized. */
export function getFocusedAppId(state: DesktopState): AppId | null {
  let top: WindowState | null = null;
  for (const window of state.windows) {
    if (window.status === 'minimized') continue;
    if (top === null || window.z > top.z) top = window;
  }
  return top?.appId ?? null;
}

function replace(state: DesktopState, next: WindowState): DesktopState {
  return {
    ...state,
    windows: state.windows.map((window) => (window.appId === next.appId ? next : window)),
  };
}

/** Give a window the front stacking number, renumbering everything first if the counter is high. */
function raise(state: DesktopState, appId: AppId): DesktopState {
  let { windows, nextZ } = state;
  if (nextZ > Z_COMPACT_THRESHOLD) {
    const ordered = [...windows].sort((a, b) => a.z - b.z);
    const renumbered = new Map(ordered.map((window, index) => [window.appId, index + 1]));
    windows = windows.map((window) => ({ ...window, z: renumbered.get(window.appId)! }));
    nextZ = windows.length + 1;
  }
  return {
    ...state,
    nextZ: nextZ + 1,
    windows: windows.map((window) => (window.appId === appId ? { ...window, z: nextZ } : window)),
  };
}

/** Bring a minimized window back to the state it was minimized from. */
function unminimize(window: WindowState): WindowState {
  return { ...window, status: window.wasMaximized ? 'maximized' : 'normal', wasMaximized: false };
}

function isFrontmost(state: DesktopState, appId: AppId): boolean {
  return getFocusedAppId(state) === appId;
}

export function desktopReducer(state: DesktopState, action: DesktopAction): DesktopState {
  if (action.type === 'viewport') return applyViewport(state, action.width, action.height);
  if (!isAppId(action.appId)) return state;
  const existing = getWindow(state, action.appId);

  switch (action.type) {
    case 'open': {
      if (existing) {
        if (existing.status === 'minimized') {
          return raise(replace(state, unminimize(existing)), action.appId);
        }
        return isFrontmost(state, action.appId) ? state : raise(state, action.appId);
      }
      const { defaultSize: size, anchor } = APP_META[action.appId];
      const placed =
        anchor === 'right'
          ? anchorRightRect(state.workspace, size)
          : cascadeRect(state.windows.length, state.workspace, size);
      const rect = clampRect(placed, state.workspace);
      const created: WindowState = {
        appId: action.appId,
        rect,
        restoreRect: null,
        z: state.nextZ,
        status: 'normal',
        wasMaximized: false,
      };
      return { ...state, nextZ: state.nextZ + 1, windows: [...state.windows, created] };
    }

    case 'focus': {
      if (!existing) return state;
      if (existing.status === 'minimized') {
        return raise(replace(state, unminimize(existing)), action.appId);
      }
      return isFrontmost(state, action.appId) ? state : raise(state, action.appId);
    }

    case 'close':
      if (!existing) return state;
      return { ...state, windows: state.windows.filter((window) => window.appId !== action.appId) };

    case 'minimize':
      if (!existing || existing.status === 'minimized') return state;
      return replace(state, {
        ...existing,
        status: 'minimized',
        wasMaximized: existing.status === 'maximized',
      });

    case 'toggleMaximize': {
      if (!existing || existing.status === 'minimized') return state;
      if (existing.status === 'maximized') {
        const back = fitRect(existing.restoreRect ?? existing.rect, state.workspace);
        return raise(
          replace(state, { ...existing, status: 'normal', rect: back, restoreRect: null }),
          action.appId,
        );
      }
      return raise(
        replace(state, {
          ...existing,
          status: 'maximized',
          restoreRect: existing.rect,
          rect: state.workspace,
        }),
        action.appId,
      );
    }

    case 'move':
      if (!existing || existing.status !== 'normal') return state;
      return replace(state, {
        ...existing,
        rect: clampRect({ ...existing.rect, x: action.x, y: action.y }, state.workspace),
      });

    case 'resize':
      if (!existing || existing.status !== 'normal') return state;
      return replace(state, { ...existing, rect: clampRect(action.rect, state.workspace) });

    default:
      return state;
  }
}

function sameRect(a: Rect, b: Rect): boolean {
  return a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height;
}

/**
 * The workspace changed size. Every window is pulled back inside it, and maximized windows (also
 * while minimized) are refitted. A size with no area is ignored: it comes from a container that is
 * hidden or not laid out yet, and applying it would shrink every window to nothing.
 */
function applyViewport(state: DesktopState, width: number, height: number): DesktopState {
  if (!(Number.isFinite(width) && Number.isFinite(height) && width > 0 && height > 0)) return state;
  const workspace = getWorkspaceRect({ width, height });
  if (sameRect(workspace, state.workspace)) return state;

  // A window that was entirely visible stays entirely visible, as the visitor would expect. One
  // that was already partly off screen (dragged there on purpose) only has to stay reachable.
  const adapt = (rect: Rect) =>
    isInside(rect, state.workspace) ? fitRect(rect, workspace) : clampRect(rect, workspace);

  const windows = state.windows.map((window): WindowState => {
    const fills =
      window.status === 'maximized' || (window.status === 'minimized' && window.wasMaximized);
    if (fills) {
      return {
        ...window,
        rect: workspace,
        restoreRect: window.restoreRect ? adapt(window.restoreRect) : null,
      };
    }
    return { ...window, rect: adapt(window.rect) };
  });
  return { ...state, workspace, windows };
}
