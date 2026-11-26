/**
 * Window geometry for the desktop. Pure functions with no DOM, so the rules that keep a window
 * reachable are covered by unit tests.
 *
 * The rule that matters most: a window may be dragged partly out of view, but at least
 * TITLEBAR_VISIBLE_WIDTH pixels of its titlebar always stay inside the workspace, so it can always
 * be grabbed again. That includes after the browser window shrinks.
 */

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Size {
  width: number;
  height: number;
}

/** How much of a titlebar must stay visible horizontally, in pixels. */
export const TITLEBAR_VISIBLE_WIDTH = 96;
/** Height of a window titlebar. At least this much of the window stays above the workspace edge. */
export const TITLEBAR_HEIGHT = 36;
export const MIN_WINDOW_SIZE: Size = { width: 320, height: 200 };
/** Distance of the first window from the workspace edge. */
export const WORKSPACE_MARGIN = 24;
/** Offset between windows opened one after another. */
export const CASCADE_STEP = 32;

/** A finite number, or the fallback for NaN and Infinity. */
function finite(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback;
}

function between(value: number, low: number, high: number): number {
  return Math.min(Math.max(value, low), Math.max(low, high));
}

/** The area windows live in, from the measured size of the window layer. */
export function getWorkspaceRect(size: Size): Rect {
  return {
    x: 0,
    y: 0,
    width: Math.max(0, finite(size.width, 0)),
    height: Math.max(0, finite(size.height, 0)),
  };
}

/**
 * Pull a window back so it is usable: never smaller than the minimum size or larger than the
 * workspace, and with its titlebar still inside. Returns whole pixels and never NaN.
 */
export function clampRect(rect: Rect, workspace: Rect): Rect {
  // The minimum gives way when the workspace itself is smaller than it.
  const minWidth = Math.min(MIN_WINDOW_SIZE.width, workspace.width);
  const minHeight = Math.min(MIN_WINDOW_SIZE.height, workspace.height);
  const width = Math.round(
    between(finite(rect.width, MIN_WINDOW_SIZE.width), minWidth, workspace.width),
  );
  const height = Math.round(
    between(finite(rect.height, MIN_WINDOW_SIZE.height), minHeight, workspace.height),
  );

  const visible = Math.min(TITLEBAR_VISIBLE_WIDTH, width);
  const x = Math.round(
    between(
      finite(rect.x, workspace.x),
      workspace.x + visible - width,
      workspace.x + workspace.width - visible,
    ),
  );
  const y = Math.round(
    between(
      finite(rect.y, workspace.y),
      workspace.y,
      workspace.y + workspace.height - Math.min(TITLEBAR_HEIGHT, height),
    ),
  );
  return { x, y, width, height };
}

/** True when the whole rectangle lies inside the workspace (touching an edge counts as inside). */
export function isInside(rect: Rect, workspace: Rect): boolean {
  return (
    rect.x >= workspace.x &&
    rect.y >= workspace.y &&
    rect.x + rect.width <= workspace.x + workspace.width &&
    rect.y + rect.height <= workspace.y + workspace.height
  );
}

/**
 * Like `clampRect`, but the whole window ends up inside the workspace, not just its titlebar.
 * Used when a window comes back from maximized, so it never reappears hanging over an edge.
 */
export function fitRect(rect: Rect, workspace: Rect): Rect {
  const sized = clampRect(rect, workspace);
  return {
    ...sized,
    x: Math.round(between(sized.x, workspace.x, workspace.x + workspace.width - sized.width)),
    y: Math.round(between(sized.y, workspace.y, workspace.y + workspace.height - sized.height)),
  };
}

/**
 * Where the window with this index opens: stepped down and to the right from the margin, and
 * wrapping back to the start before it would leave the workspace.
 */
export function cascadeRect(index: number, workspace: Rect, size: Size): Rect {
  const width = Math.min(Math.max(0, finite(size.width, 0)), workspace.width);
  const height = Math.min(Math.max(0, finite(size.height, 0)), workspace.height);

  const stepsX = Math.floor(
    Math.max(0, workspace.width - width - 2 * WORKSPACE_MARGIN) / CASCADE_STEP,
  );
  const stepsY = Math.floor(
    Math.max(0, workspace.height - height - 2 * WORKSPACE_MARGIN) / CASCADE_STEP,
  );
  const slots = Math.min(stepsX, stepsY) + 1;
  const offset = (Math.max(0, Math.trunc(finite(index, 0))) % slots) * CASCADE_STEP;

  return {
    x: workspace.x + Math.min(WORKSPACE_MARGIN + offset, Math.max(0, workspace.width - width)),
    y: workspace.y + Math.min(WORKSPACE_MARGIN + offset, Math.max(0, workspace.height - height)),
    width,
    height,
  };
}
