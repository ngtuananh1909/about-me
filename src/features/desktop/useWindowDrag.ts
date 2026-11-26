import { useEffect, useRef, type PointerEvent as ReactPointerEvent } from 'react';
import { beginPointerDrag } from './pointer-drag';

export interface WindowDragOptions {
  /** Where the window is now. The drag moves it relative to this. */
  x: number;
  y: number;
  /** False for a window that cannot be moved, such as a maximized one. */
  enabled: boolean;
  onMove: (x: number, y: number) => void;
}

/** A press on one of these belongs to the control, not to the titlebar behind it. */
const CONTROLS = 'button, a, input, select, textarea, [role="button"]';

/** Move a window by dragging its titlebar with a mouse, a pen or a finger. */
export function useWindowDrag({ x, y, enabled, onMove }: WindowDragOptions) {
  const stop = useRef<(() => void) | null>(null);

  // A window that closes in the middle of a drag must not leave a frame or a listener behind.
  useEffect(() => () => stop.current?.(), []);

  const onPointerDown = (event: ReactPointerEvent<HTMLElement>) => {
    if (!enabled || event.button !== 0) return;
    if (event.target instanceof Element && event.target.closest(CONTROLS)) return;
    stop.current?.();
    const start = { x, y };
    stop.current = beginPointerDrag(event, (dx, dy) => onMove(start.x + dx, start.y + dy));
  };

  return { onPointerDown };
}
