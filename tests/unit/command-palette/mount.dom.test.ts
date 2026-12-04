// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  closePalette,
  isPaletteOpen,
  openPalette,
} from '../../../src/features/command-palette/mount';
import { en } from '../../../src/i18n/en';

function addPaletteData(): void {
  const script = document.createElement('script');
  script.type = 'application/json';
  script.id = 'palette-data';
  script.textContent = JSON.stringify({
    commands: [
      {
        id: 'nav:home',
        group: 'navigation',
        label: 'Home',
        keywords: '',
        icon: 'section',
        action: { type: 'navigate', href: '/' },
      },
    ],
    strings: en.palette,
  });
  document.body.append(script);
}

beforeEach(() => {
  document.body.innerHTML = '';
  addPaletteData();
});

afterEach(() => {
  closePalette();
  document.body.innerHTML = '';
  document.documentElement.style.overflow = '';
});

describe('openPalette', () => {
  it('opens when nothing else is modal', () => {
    openPalette(null);
    expect(isPaletteOpen()).toBe(true);
  });

  // A native modal <dialog> sits in the top layer, so a palette drawn under it cannot take focus
  // and the page would look frozen. The palette stays closed while a dialog is open. (Review 1.)
  it('stays closed while a dialog such as the image viewer is open', () => {
    const viewer = document.createElement('dialog');
    viewer.setAttribute('open', '');
    document.body.append(viewer);
    openPalette(null);
    expect(isPaletteOpen()).toBe(false);
    expect(document.getElementById('palette-root')).toBeNull();
    expect(viewer.hasAttribute('inert')).toBe(false);
  });
});
