export interface ShortcutEvent {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  shiftKey: boolean;
}

/** Ctrl+K or Cmd+K, with no other modifier. Works on every platform. */
export function isPaletteShortcut(event: ShortcutEvent): boolean {
  // Autofill and some assistive tools dispatch keydown events without a key.
  if (typeof event.key !== 'string' || event.key.toLowerCase() !== 'k') return false;
  if (event.altKey || event.shiftKey) return false;
  return event.ctrlKey !== event.metaKey; // exactly one of the two
}

/** Mac, iPhone and iPad show the ⌘ symbol instead of "Ctrl". */
export function isMacPlatform(platform: string): boolean {
  return /mac|iphone|ipad|ipod/i.test(platform);
}
