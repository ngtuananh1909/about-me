/**
 * The desktop's boot screen: a short, skippable, clearly simulated start-up log shown on the first
 * visit only. This file holds the rules; BootScreen.tsx draws it.
 */
import type { SafeStorage } from '../../lib/preferences/storage';

export const BOOT_STORAGE_KEY = 'billy:desktop-booted';

/** How many log lines the boot shows (the dictionary has `line1` to `line5`). */
export const BOOT_LINE_COUNT = 5;
/** Time between one line and the next. */
export const BOOT_LINE_DELAY_MS = 240;
/** How long the finished log stays up before the desktop appears. */
export const BOOT_HOLD_MS = 450;

export interface BootDecision {
  storage: SafeStorage;
  /** The visitor asked their system for less motion. */
  reducedMotion: boolean;
}

/**
 * True when the boot screen should play: the first visit, and only for visitors who have not asked
 * for reduced motion. A browser that cannot remember (private mode) shows it each time, and it can
 * always be skipped.
 */
export function shouldShowBoot({ storage, reducedMotion }: BootDecision): boolean {
  if (reducedMotion) return false;
  return storage.get(BOOT_STORAGE_KEY) !== '1';
}

/** Remember that this visitor has seen the desktop, whether the boot played or was skipped. */
export function markBooted(storage: SafeStorage): void {
  storage.set(BOOT_STORAGE_KEY, '1');
}
