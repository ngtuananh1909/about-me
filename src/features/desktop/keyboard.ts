/**
 * Keyboard control of windows, as pure functions. Dragging with a pointer is not the only way to
 * place a window: Alt and the arrow keys move the window that has focus, and Alt+Shift with the
 * arrows resizes it.
 */

/** How far one key press moves or resizes a window, in pixels. */
export const KEYBOARD_STEP = 16;

export interface WindowKeyEvent {
  key: string;
  altKey: boolean;
  shiftKey: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
  /** Present on keyboard events, and deliberately ignored: holding the keys keeps moving the window. */
  repeat?: boolean;
}

export type WindowKeyAction = { kind: 'move' | 'resize'; dx: number; dy: number };

const DIRECTIONS: Record<string, { dx: number; dy: number }> = {
  ArrowLeft: { dx: -KEYBOARD_STEP, dy: 0 },
  ArrowRight: { dx: KEYBOARD_STEP, dy: 0 },
  ArrowUp: { dx: 0, dy: -KEYBOARD_STEP },
  ArrowDown: { dx: 0, dy: KEYBOARD_STEP },
};

/**
 * What a key press does to the focused window, or null when it is not a window shortcut.
 * `inEditable` is true inside a text field: Alt+Arrow means something there (word movement on a
 * Mac, "back" in some browsers), so the field keeps it.
 */
export function getWindowKeyAction(
  event: WindowKeyEvent,
  inEditable: boolean,
): WindowKeyAction | null {
  if (inEditable || !event.altKey || event.ctrlKey || event.metaKey) return null;
  const direction = DIRECTIONS[event.key];
  if (!direction) return null;
  return { kind: event.shiftKey ? 'resize' : 'move', ...direction };
}

const NON_TEXT_INPUT_TYPES = new Set([
  'button',
  'checkbox',
  'color',
  'file',
  'image',
  'radio',
  'range',
  'reset',
  'submit',
]);

/** True when typing would go into the element: text fields, text areas, selects, editable content. */
export function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  if (target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement) return true;
  if (target instanceof HTMLInputElement) return !NON_TEXT_INPUT_TYPES.has(target.type);
  const editable = target.closest('[contenteditable]');
  return editable !== null && editable.getAttribute('contenteditable') !== 'false';
}
