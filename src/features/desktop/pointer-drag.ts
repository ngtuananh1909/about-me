import type { PointerEvent as ReactPointerEvent } from 'react';

/**
 * Follow one pointer from the moment it is pressed on `event.currentTarget` until it is released.
 *
 * - `onMove(dx, dy)` receives the total distance since the press, at most once per animation frame,
 *   so a fast pointer cannot make the window re-render more often than the screen refreshes.
 * - The element captures the pointer, so the drag continues when the pointer leaves it. Other
 *   pointers (a second finger) are ignored.
 * - The returned function ends the drag without applying anything more, for when the window is
 *   removed in the middle of it.
 */
export function beginPointerDrag(
  event: ReactPointerEvent<HTMLElement>,
  onMove: (dx: number, dy: number) => void,
): () => void {
  const target = event.currentTarget;
  const { pointerId, clientX: startX, clientY: startY } = event;
  let frame = 0;
  let latest: { x: number; y: number } | null = null;
  let ended = false;

  try {
    // jsdom has no pointer capture, and capturing can fail for a pointer that is already gone.
    target.setPointerCapture?.(pointerId);
  } catch {
    // The drag still works while the pointer stays over the element.
  }

  const apply = () => {
    frame = 0;
    if (!latest) return;
    const { x, y } = latest;
    latest = null;
    onMove(x - startX, y - startY);
  };

  const onPointerMove = (move: PointerEvent) => {
    if (move.pointerId !== pointerId) return;
    latest = { x: move.clientX, y: move.clientY };
    if (!frame) frame = requestAnimationFrame(apply);
  };

  const finish = (applyLast: boolean) => {
    if (ended) return;
    ended = true;
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    // A release between two frames must not lose the last position.
    if (applyLast) apply();
    target.removeEventListener('pointermove', onPointerMove);
    target.removeEventListener('pointerup', onEnd);
    target.removeEventListener('pointercancel', onEnd);
    target.removeEventListener('lostpointercapture', onEnd);
    try {
      target.releasePointerCapture?.(pointerId);
    } catch {
      // Already released.
    }
  };

  function onEnd(end: PointerEvent) {
    if (end.pointerId === pointerId) finish(true);
  }

  target.addEventListener('pointermove', onPointerMove);
  target.addEventListener('pointerup', onEnd);
  target.addEventListener('pointercancel', onEnd);
  target.addEventListener('lostpointercapture', onEnd);
  return () => finish(false);
}
