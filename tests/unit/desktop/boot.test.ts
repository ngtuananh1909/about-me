import { describe, expect, it } from 'vitest';
import {
  BOOT_HOLD_MS,
  BOOT_LINE_COUNT,
  BOOT_LINE_DELAY_MS,
  BOOT_STORAGE_KEY,
  markBooted,
  shouldShowBoot,
} from '../../../src/features/desktop/boot';
import { createSafeStorage } from '../../../src/lib/preferences/storage';

function memory(initial: Record<string, string> = {}, broken = false) {
  const data = new Map(Object.entries(initial));
  const fail = () => {
    throw new Error('storage unavailable');
  };
  return createSafeStorage(() =>
    broken
      ? { getItem: fail, setItem: fail, removeItem: fail }
      : {
          getItem: (key) => data.get(key) ?? null,
          setItem: (key, value) => void data.set(key, value),
          removeItem: (key) => void data.delete(key),
        },
  );
}

describe('the boot screen timing', () => {
  it('shows five lines in about a second and a half, and then lets go', () => {
    expect(BOOT_LINE_COUNT).toBe(5);
    const total = BOOT_LINE_COUNT * BOOT_LINE_DELAY_MS + BOOT_HOLD_MS;
    expect(total).toBeGreaterThanOrEqual(1000);
    expect(total).toBeLessThanOrEqual(2000);
  });
});

describe('shouldShowBoot', () => {
  it('is true on the first visit', () => {
    expect(shouldShowBoot({ storage: memory(), reducedMotion: false })).toBe(true);
  });

  it('is false once the desktop has been seen', () => {
    const storage = memory({ [BOOT_STORAGE_KEY]: '1' });
    expect(shouldShowBoot({ storage, reducedMotion: false })).toBe(false);
  });

  it('is false for a visitor who asks for reduced motion', () => {
    expect(shouldShowBoot({ storage: memory(), reducedMotion: true })).toBe(false);
  });

  it.each(['', '0', 'true', 'yes'])('only a stored "1" counts as seen (%j)', (value) => {
    const storage = memory({ [BOOT_STORAGE_KEY]: value });
    expect(shouldShowBoot({ storage, reducedMotion: false })).toBe(true);
  });

  it('shows the boot again when storage cannot remember, and never throws', () => {
    const storage = memory({}, true);
    expect(() => shouldShowBoot({ storage, reducedMotion: false })).not.toThrow();
    expect(shouldShowBoot({ storage, reducedMotion: false })).toBe(true);
  });
});

describe('markBooted', () => {
  it('remembers that the desktop was seen', () => {
    const storage = memory();
    markBooted(storage);
    expect(storage.get(BOOT_STORAGE_KEY)).toBe('1');
    expect(shouldShowBoot({ storage, reducedMotion: false })).toBe(false);
  });

  it('uses the key the plan names', () => {
    expect(BOOT_STORAGE_KEY).toBe('billy:desktop-booted');
  });

  it('does not throw when storage is blocked', () => {
    expect(() => markBooted(memory({}, true))).not.toThrow();
  });
});
