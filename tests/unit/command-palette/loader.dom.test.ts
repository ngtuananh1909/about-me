// @vitest-environment jsdom
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

// The palette module is loaded on demand. This test controls when that load finishes.
const mount = vi.hoisted(() => {
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  return {
    gate,
    release,
    open: false,
    openPalette: vi.fn(),
    closePalette: vi.fn(),
  };
});

vi.mock('../../../src/features/command-palette/mount', async () => {
  await mount.gate;
  return {
    isPaletteOpen: () => mount.open,
    openPalette: (opener: HTMLElement | null) => {
      mount.open = true;
      mount.openPalette(opener);
    },
    closePalette: () => {
      mount.open = false;
      mount.closePalette();
    },
  };
});

import { setupPalette } from '../../../src/features/command-palette/loader';

const press = (init: KeyboardEventInit = {}) =>
  document.dispatchEvent(
    new KeyboardEvent('keydown', {
      key: 'k',
      ctrlKey: true,
      bubbles: true,
      cancelable: true,
      ...init,
    }),
  );
const settle = () => new Promise((resolve) => setTimeout(resolve, 20));

describe('palette loader', () => {
  // setupPalette adds a document-level listener that cannot be removed, so it runs once. The first
  // test must stay first: it needs the module to be still loading.
  beforeAll(() => {
    document.body.innerHTML = '<button data-palette-trigger>Open</button>';
    setupPalette();
  });

  beforeEach(() => {
    mount.open = false;
    mount.openPalette.mockClear();
    mount.closePalette.mockClear();
  });

  // Review 1, M-4a. On a slow connection the visitor presses the shortcut, sees nothing, and
  // presses it again. Both presses used to wait for the same load, and the second one then
  // closed the palette the first had just opened.
  it('ignores presses made while the palette is still loading for the first time', async () => {
    press();
    press();
    mount.release();
    await settle();
    expect(mount.openPalette).toHaveBeenCalledTimes(1);
    expect(mount.closePalette).not.toHaveBeenCalled();
  });

  it('toggles normally once it has loaded', async () => {
    press();
    await settle();
    expect(mount.openPalette).toHaveBeenCalledTimes(1);
    expect(mount.closePalette).not.toHaveBeenCalled();
    press();
    await settle();
    expect(mount.closePalette).toHaveBeenCalledTimes(1);
  });

  // Review 1, M-3. Holding Ctrl+K repeats keydown, which would flicker the palette open and shut.
  it('does not toggle again for a held key, but still blocks the browser shortcut', async () => {
    const event = new KeyboardEvent('keydown', {
      key: 'k',
      ctrlKey: true,
      repeat: true,
      bubbles: true,
      cancelable: true,
    });
    document.dispatchEvent(event);
    await settle();
    expect(event.defaultPrevented).toBe(true);
    expect(mount.openPalette).not.toHaveBeenCalled();
    expect(mount.closePalette).not.toHaveBeenCalled();
  });

  it('leaves unrelated keys alone', async () => {
    const event = new KeyboardEvent('keydown', { key: 'j', ctrlKey: true, cancelable: true });
    document.dispatchEvent(event);
    await settle();
    expect(event.defaultPrevented).toBe(false);
    expect(mount.openPalette).not.toHaveBeenCalled();
  });
});
