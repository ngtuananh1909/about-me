import { useEffect, useRef, type PointerEvent as ReactPointerEvent } from 'react';
import { resizeRect, type Rect, type ResizeHandle } from './geometry';
import { beginPointerDrag } from './pointer-drag';

export interface WindowResizeOptions {
  rect: Rect;
  workspace: Rect;
  /** False for a window that cannot be resized, such as a maximized one. */
  enabled: boolean;
  onResize: (rect: Rect) => void;
}

/** Resize a window by dragging one of its edges or its corner. */
export function useWindowResize({ rect, workspace, enabled, onResize }: WindowResizeOptions) {
  const stop = useRef<(() => void) | null>(null);

  useEffect(() => () => stop.current?.(), []);

  const handleProps = (handle: ResizeHandle) => ({
    onPointerDown: (event: ReactPointerEvent<HTMLElement>) => {
      if (!enabled || event.button !== 0) return;
      stop.current?.();
      const start = rect;
      stop.current = beginPointerDrag(event, (dx, dy) =>
        onResize(resizeRect(start, handle, dx, dy, workspace)),
      );
    },
  });

  return { handleProps };
}
