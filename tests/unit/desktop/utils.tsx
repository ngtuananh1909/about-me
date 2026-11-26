// Shared by the desktop DOM tests. jsdom has no layout, so these stand in for the browser parts
// the desktop relies on.
import { act, render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import { Desktop, type DesktopProps } from '../../../src/features/desktop/Desktop';
import { en } from '../../../src/i18n/en';

/** Stand-in ResizeObserver: the test reports the size of the window area itself. */
const observers: Array<{ callback: ResizeObserverCallback; target?: Element }> = [];
class FakeResizeObserver {
  entry: { callback: ResizeObserverCallback; target?: Element };
  constructor(callback: ResizeObserverCallback) {
    this.entry = { callback };
    observers.push(this.entry);
  }
  observe(target: Element) {
    this.entry.target = target;
  }
  unobserve() {}
  disconnect() {}
}

/** Report a new size for the window area, as the browser would after a layout. */
export function resizeWorkspace(width: number, height: number) {
  act(() => {
    for (const { callback, target } of observers) {
      if (target?.getAttribute('data-workspace') === null) continue;
      callback(
        [{ contentRect: { width, height }, target } as unknown as ResizeObserverEntry],
        {} as ResizeObserver,
      );
    }
  });
}

/** Call in `beforeEach`. Pair it with `vi.unstubAllGlobals()` in `afterEach`. */
export function installBrowserStubs() {
  observers.length = 0;
  vi.stubGlobal('ResizeObserver', FakeResizeObserver);
  window.matchMedia = ((query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia;
  localStorage.clear();
  document.documentElement.className = '';
  delete document.documentElement.dataset.theme;
}

export function setupDesktop(overrides: Partial<DesktopProps> = {}) {
  const user = userEvent.setup();
  const props: DesktopProps = {
    locale: 'en',
    strings: { desktop: en.desktop, qr: en.qr, theme: en.theme, language: en.language },
    homeHref: '/',
    languageHref: '/vi/desktop/',
    ...overrides,
  };
  render(<Desktop {...props} />);
  return { user, props };
}
