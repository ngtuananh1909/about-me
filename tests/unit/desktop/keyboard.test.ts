// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import {
  KEYBOARD_STEP,
  getWindowKeyAction,
  isEditableTarget,
} from '../../../src/features/desktop/keyboard';

const press = (
  key: string,
  modifiers: Partial<Record<'alt' | 'shift' | 'ctrl' | 'meta', boolean>> = {},
) => ({
  key,
  altKey: modifiers.alt ?? false,
  shiftKey: modifiers.shift ?? false,
  ctrlKey: modifiers.ctrl ?? false,
  metaKey: modifiers.meta ?? false,
});

describe('getWindowKeyAction', () => {
  it('moves the window 16 pixels with Alt and an arrow', () => {
    expect(KEYBOARD_STEP).toBe(16);
    expect(getWindowKeyAction(press('ArrowLeft', { alt: true }), false)).toEqual({
      kind: 'move',
      dx: -16,
      dy: 0,
    });
    expect(getWindowKeyAction(press('ArrowRight', { alt: true }), false)).toEqual({
      kind: 'move',
      dx: 16,
      dy: 0,
    });
    expect(getWindowKeyAction(press('ArrowUp', { alt: true }), false)).toEqual({
      kind: 'move',
      dx: 0,
      dy: -16,
    });
    expect(getWindowKeyAction(press('ArrowDown', { alt: true }), false)).toEqual({
      kind: 'move',
      dx: 0,
      dy: 16,
    });
  });

  it('resizes the window 16 pixels with Alt, Shift and an arrow', () => {
    expect(getWindowKeyAction(press('ArrowRight', { alt: true, shift: true }), false)).toEqual({
      kind: 'resize',
      dx: 16,
      dy: 0,
    });
    expect(getWindowKeyAction(press('ArrowLeft', { alt: true, shift: true }), false)).toEqual({
      kind: 'resize',
      dx: -16,
      dy: 0,
    });
    expect(getWindowKeyAction(press('ArrowDown', { alt: true, shift: true }), false)).toEqual({
      kind: 'resize',
      dx: 0,
      dy: 16,
    });
    expect(getWindowKeyAction(press('ArrowUp', { alt: true, shift: true }), false)).toEqual({
      kind: 'resize',
      dx: 0,
      dy: -16,
    });
  });

  it.each([
    ['an arrow on its own', press('ArrowRight')],
    ['Shift and an arrow', press('ArrowRight', { shift: true })],
    ['Ctrl, Alt and an arrow', press('ArrowRight', { alt: true, ctrl: true })],
    ['Meta, Alt and an arrow', press('ArrowRight', { alt: true, meta: true })],
    ['Alt and a letter', press('k', { alt: true })],
    ['Alt and Home', press('Home', { alt: true })],
    ['Alt on its own', press('Alt', { alt: true })],
  ])('does nothing for %s', (_name, event) => {
    expect(getWindowKeyAction(event, false)).toBeNull();
  });

  // In a text field Alt+Arrow belongs to the field: word movement on a Mac, "back" in a browser.
  it('leaves Alt and the arrows to text fields', () => {
    expect(getWindowKeyAction(press('ArrowLeft', { alt: true }), true)).toBeNull();
    expect(getWindowKeyAction(press('ArrowLeft', { alt: true, shift: true }), true)).toBeNull();
  });

  it('does not report a key that is repeated by holding it differently from a first press', () => {
    // Holding the keys repeats the action, which is what moves a window smoothly.
    expect(
      getWindowKeyAction({ ...press('ArrowRight', { alt: true }), repeat: true }, false),
    ).toEqual({
      kind: 'move',
      dx: 16,
      dy: 0,
    });
  });
});

describe('isEditableTarget', () => {
  const make = (html: string) => {
    const host = document.createElement('div');
    host.innerHTML = html;
    document.body.append(host);
    return host.firstElementChild as HTMLElement;
  };

  it('is true for text fields, text areas, selects and editable content', () => {
    expect(isEditableTarget(make('<input type="text">'))).toBe(true);
    expect(isEditableTarget(make('<input>'))).toBe(true);
    expect(isEditableTarget(make('<textarea></textarea>'))).toBe(true);
    expect(isEditableTarget(make('<select><option>a</option></select>'))).toBe(true);
    expect(isEditableTarget(make('<div contenteditable="true">x</div>'))).toBe(true);
    expect(
      isEditableTarget(make('<div contenteditable="true"><b>x</b></div>').firstElementChild),
    ).toBe(true);
  });

  it('is false for buttons, checkboxes, links, plain elements and nothing', () => {
    expect(isEditableTarget(make('<button>x</button>'))).toBe(false);
    expect(isEditableTarget(make('<input type="checkbox">'))).toBe(false);
    expect(isEditableTarget(make('<input type="button">'))).toBe(false);
    expect(isEditableTarget(make('<a href="/">x</a>'))).toBe(false);
    expect(isEditableTarget(make('<div>x</div>'))).toBe(false);
    expect(isEditableTarget(null)).toBe(false);
  });
});
