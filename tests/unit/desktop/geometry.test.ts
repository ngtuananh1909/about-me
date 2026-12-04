import { describe, expect, it } from 'vitest';
import {
  CASCADE_STEP,
  MIN_WINDOW_SIZE,
  TITLEBAR_CONTROLS_WIDTH,
  TITLEBAR_HEIGHT,
  TITLEBAR_VISIBLE_WIDTH,
  WORKSPACE_MARGIN,
  anchorRightRect,
  cascadeRect,
  clampRect,
  fitRect,
  getWorkspaceRect,
  isInside,
  resizeRect,
  type Rect,
} from '../../../src/features/desktop/geometry';

const workspace: Rect = { x: 0, y: 0, width: 1200, height: 700 };

describe('getWorkspaceRect', () => {
  it('is a rectangle at the origin with the given size', () => {
    expect(getWorkspaceRect({ width: 1200, height: 700 })).toEqual(workspace);
  });

  it('never has a negative or non-finite size', () => {
    expect(getWorkspaceRect({ width: -5, height: Number.NaN })).toEqual({
      x: 0,
      y: 0,
      width: 0,
      height: 0,
    });
  });
});

describe('clampRect', () => {
  it('leaves a window that is fully inside alone', () => {
    const rect = { x: 100, y: 80, width: 500, height: 400 };
    expect(clampRect(rect, workspace)).toEqual(rect);
  });

  // Off the left edge, what stays visible is the RIGHT end of the titlebar, which holds the window
  // buttons. Buttons do not start a drag, so 96px of the titlebar must remain beyond them or the
  // window could never be grabbed by the mouse again.
  it('keeps 96px of grabbable titlebar visible beyond the buttons when dragged off the left edge', () => {
    const result = clampRect({ x: -5000, y: 100, width: 500, height: 400 }, workspace);
    expect(result.x + result.width).toBe(TITLEBAR_VISIBLE_WIDTH + TITLEBAR_CONTROLS_WIDTH);
    expect(TITLEBAR_VISIBLE_WIDTH).toBe(96);
    expect(TITLEBAR_CONTROLS_WIDTH).toBeGreaterThanOrEqual(104); // three 28px buttons and their gaps
  });

  it('lets a window that is narrower than the buttons plus 96px still sit fully inside', () => {
    const narrow: Rect = { x: 0, y: 0, width: 200, height: 300 };
    const result = clampRect({ x: -5000, y: 0, width: 200, height: 200 }, narrow);
    expect(result.x).toBeGreaterThanOrEqual(0 - 1);
    expect(result.x + result.width).toBeLessThanOrEqual(narrow.width + 1);
  });

  it('keeps at least 96px of the titlebar visible when dragged off the right edge', () => {
    const result = clampRect({ x: 9000, y: 100, width: 500, height: 400 }, workspace);
    expect(result.x).toBe(workspace.width - TITLEBAR_VISIBLE_WIDTH);
  });

  it('never lets the titlebar rise above the top of the workspace', () => {
    expect(clampRect({ x: 100, y: -300, width: 500, height: 400 }, workspace).y).toBe(0);
  });

  it('never lets the titlebar sink below the bottom of the workspace', () => {
    const result = clampRect({ x: 100, y: 9000, width: 500, height: 400 }, workspace);
    expect(result.y).toBe(workspace.height - TITLEBAR_HEIGHT);
  });

  it('enforces the minimum size', () => {
    const result = clampRect({ x: 0, y: 0, width: 10, height: 10 }, workspace);
    expect(result.width).toBe(MIN_WINDOW_SIZE.width);
    expect(result.height).toBe(MIN_WINDOW_SIZE.height);
  });

  it('never makes a window larger than the workspace', () => {
    const result = clampRect({ x: 0, y: 0, width: 9000, height: 9000 }, workspace);
    expect(result.width).toBe(workspace.width);
    expect(result.height).toBe(workspace.height);
  });

  it('lets the minimum size give way when the workspace itself is smaller', () => {
    const tiny: Rect = { x: 0, y: 0, width: 200, height: 120 };
    const result = clampRect({ x: 0, y: 0, width: 500, height: 500 }, tiny);
    expect(result).toEqual({ x: 0, y: 0, width: 200, height: 120 });
  });

  it('respects a workspace that does not start at the origin', () => {
    const offset: Rect = { x: 50, y: 40, width: 800, height: 600 };
    const result = clampRect({ x: -1000, y: -100, width: 400, height: 300 }, offset);
    expect(result.y).toBe(40);
    expect(result.x + result.width).toBe(50 + TITLEBAR_VISIBLE_WIDTH + TITLEBAR_CONTROLS_WIDTH);
  });

  it('rounds to whole pixels', () => {
    const result = clampRect({ x: 10.6, y: 20.4, width: 500.5, height: 400.2 }, workspace);
    for (const value of Object.values(result)) expect(Number.isInteger(value)).toBe(true);
  });

  it('replaces non-finite numbers instead of passing NaN on', () => {
    const result = clampRect(
      { x: Number.NaN, y: Number.POSITIVE_INFINITY, width: Number.NaN, height: 300 },
      workspace,
    );
    for (const value of Object.values(result)) expect(Number.isFinite(value)).toBe(true);
  });

  it('copes with a zero-sized workspace, as before the first measurement', () => {
    const none: Rect = { x: 0, y: 0, width: 0, height: 0 };
    const result = clampRect({ x: 10, y: 10, width: 400, height: 300 }, none);
    for (const value of Object.values(result)) expect(Number.isFinite(value)).toBe(true);
    expect(result.width).toBe(0);
  });

  it('does not change its input', () => {
    const rect = Object.freeze({ x: -9000, y: 9000, width: 10, height: 9000 });
    expect(() => clampRect(rect, workspace)).not.toThrow();
  });

  it('is idempotent: clamping a clamped rectangle changes nothing', () => {
    const once = clampRect({ x: -9000, y: 9000, width: 10, height: 9000 }, workspace);
    expect(clampRect(once, workspace)).toEqual(once);
  });
});

describe('resizeRect', () => {
  const start: Rect = { x: 100, y: 80, width: 500, height: 400 };

  it('the east handle changes only the width', () => {
    expect(resizeRect(start, 'e', 60, 999, workspace)).toEqual({ ...start, width: 560 });
  });

  it('the south handle changes only the height', () => {
    expect(resizeRect(start, 's', 999, -50, workspace)).toEqual({ ...start, height: 350 });
  });

  it('the south-east corner changes both and never moves the window', () => {
    const result = resizeRect(start, 'se', 40, 30, workspace);
    expect(result).toEqual({ x: 100, y: 80, width: 540, height: 430 });
  });

  it('never goes below the minimum size', () => {
    const result = resizeRect(start, 'se', -9000, -9000, workspace);
    expect(result.width).toBe(MIN_WINDOW_SIZE.width);
    expect(result.height).toBe(MIN_WINDOW_SIZE.height);
  });

  it('stops at the edge of the workspace instead of growing past it', () => {
    const result = resizeRect(start, 'se', 9000, 9000, workspace);
    expect(result.x + result.width).toBe(workspace.width);
    expect(result.y + result.height).toBe(workspace.height);
  });

  it('keeps a window that already hangs over an edge at least at the minimum size', () => {
    const hanging: Rect = { x: 1104, y: 80, width: 500, height: 400 };
    const result = resizeRect(hanging, 'e', 50, 0, workspace);
    expect(result.width).toBeGreaterThanOrEqual(MIN_WINDOW_SIZE.width);
  });

  it('rounds to whole pixels and ignores NaN', () => {
    const result = resizeRect(start, 'se', 10.6, Number.NaN, workspace);
    expect(Number.isInteger(result.width)).toBe(true);
    expect(result.height).toBe(start.height);
  });

  it('does not change its input', () => {
    const frozen = Object.freeze({ ...start });
    expect(() => resizeRect(frozen, 'se', 10, 10, workspace)).not.toThrow();
  });
});

describe('isInside', () => {
  it('is true for a rectangle inside, including one that touches the edges', () => {
    expect(isInside({ x: 10, y: 10, width: 100, height: 100 }, workspace)).toBe(true);
    expect(isInside({ x: 0, y: 0, width: 1200, height: 700 }, workspace)).toBe(true);
  });

  it('is false when any side goes beyond the area', () => {
    expect(isInside({ x: -1, y: 0, width: 100, height: 100 }, workspace)).toBe(false);
    expect(isInside({ x: 0, y: -1, width: 100, height: 100 }, workspace)).toBe(false);
    expect(isInside({ x: 1101, y: 0, width: 100, height: 100 }, workspace)).toBe(false);
    expect(isInside({ x: 0, y: 601, width: 100, height: 100 }, workspace)).toBe(false);
  });
});

describe('fitRect', () => {
  it('leaves a window that is fully inside alone', () => {
    const rect = { x: 100, y: 80, width: 500, height: 400 };
    expect(fitRect(rect, workspace)).toEqual(rect);
  });

  it('pulls a window that hangs over an edge back so all of it is inside', () => {
    const result = fitRect({ x: 900, y: 500, width: 500, height: 400 }, workspace);
    expect(result).toEqual({ x: 700, y: 300, width: 500, height: 400 });
    expect(fitRect({ x: -50, y: -20, width: 500, height: 400 }, workspace)).toMatchObject({
      x: 0,
      y: 0,
    });
  });

  it('shrinks a window that is bigger than the workspace, then places it inside', () => {
    const small: Rect = { x: 0, y: 0, width: 500, height: 400 };
    expect(fitRect({ x: 404, y: 300, width: 660, height: 440 }, small)).toEqual({
      x: 0,
      y: 0,
      width: 500,
      height: 400,
    });
  });

  it('is always entirely inside a workspace of any size', () => {
    for (const area of [
      workspace,
      { x: 0, y: 0, width: 300, height: 150 },
      { x: 0, y: 0, width: 0, height: 0 },
    ]) {
      const result = fitRect({ x: 5000, y: -5000, width: 700, height: 500 }, area);
      expect(result.x).toBeGreaterThanOrEqual(area.x);
      expect(result.y).toBeGreaterThanOrEqual(area.y);
      expect(result.x + result.width).toBeLessThanOrEqual(area.x + area.width);
      expect(result.y + result.height).toBeLessThanOrEqual(area.y + area.height);
    }
  });
});

describe('cascadeRect', () => {
  const size = { width: 480, height: 340 };

  it('puts the first window inside the margin', () => {
    expect(cascadeRect(0, workspace, size)).toEqual({
      x: WORKSPACE_MARGIN,
      y: WORKSPACE_MARGIN,
      ...size,
    });
  });

  it('steps each new window down and to the right', () => {
    const first = cascadeRect(0, workspace, size);
    const second = cascadeRect(1, workspace, size);
    expect(second.x - first.x).toBe(CASCADE_STEP);
    expect(second.y - first.y).toBe(CASCADE_STEP);
  });

  it('wraps back to the start before it would leave the workspace', () => {
    for (let index = 0; index < 40; index += 1) {
      const rect = cascadeRect(index, workspace, size);
      expect(rect.x + rect.width).toBeLessThanOrEqual(workspace.width);
      expect(rect.y + rect.height).toBeLessThanOrEqual(workspace.height);
      expect(rect.x).toBeGreaterThanOrEqual(0);
      expect(rect.y).toBeGreaterThanOrEqual(0);
    }
    const wrapped = Array.from({ length: 40 }, (_, i) => cascadeRect(i, workspace, size));
    expect(wrapped.some((rect, i) => i > 0 && rect.x === WORKSPACE_MARGIN)).toBe(true);
  });

  it('shrinks the window to fit a small workspace', () => {
    const small: Rect = { x: 0, y: 0, width: 400, height: 300 };
    const rect = cascadeRect(0, small, size);
    expect(rect.width).toBeLessThanOrEqual(small.width);
    expect(rect.height).toBeLessThanOrEqual(small.height);
  });

  it('never returns NaN for a zero workspace', () => {
    const rect = cascadeRect(3, { x: 0, y: 0, width: 0, height: 0 }, size);
    for (const value of Object.values(rect)) expect(Number.isFinite(value)).toBe(true);
  });
});

describe('anchorRightRect', () => {
  const size = { width: 640, height: 420 };

  it('puts the window against the right margin and the top margin', () => {
    expect(anchorRightRect(workspace, size)).toEqual({
      x: workspace.width - size.width - WORKSPACE_MARGIN,
      y: WORKSPACE_MARGIN,
      ...size,
    });
  });

  it('shrinks the window to fit a small workspace and keeps it inside', () => {
    const small: Rect = { x: 0, y: 0, width: 400, height: 300 };
    const rect = anchorRightRect(small, size);
    expect(rect.width).toBeLessThanOrEqual(small.width);
    expect(rect.height).toBeLessThanOrEqual(small.height);
    expect(rect.x).toBeGreaterThanOrEqual(0);
    expect(rect.x + rect.width).toBeLessThanOrEqual(small.width);
  });

  it('respects a workspace that does not start at the origin', () => {
    const offset: Rect = { x: 50, y: 40, width: 1000, height: 700 };
    const rect = anchorRightRect(offset, size);
    expect(rect.x + rect.width).toBe(offset.x + offset.width - WORKSPACE_MARGIN);
    expect(rect.y).toBe(offset.y + WORKSPACE_MARGIN);
  });

  it('never returns NaN for an empty workspace', () => {
    const rect = anchorRightRect({ x: 0, y: 0, width: 0, height: 0 }, size);
    for (const value of Object.values(rect)) expect(Number.isFinite(value)).toBe(true);
  });
});
