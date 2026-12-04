// Shared by the desktop DOM tests. jsdom has no layout, so these stand in for the browser parts
// the desktop relies on.
import { act, render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import { Desktop, type DesktopProps } from '../../../src/features/desktop/Desktop';
import { en } from '../../../src/i18n/en';
import { makeContent } from '../terminal/fixtures';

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

export interface BrowserStubOptions {
  /**
   * Behave like a visitor who has never seen the desktop, so the boot screen plays. By default the
   * desktop has been seen already, which keeps the boot out of every other test.
   */
  firstVisit?: boolean;
  /** The visitor's system asks for reduced motion. */
  reducedMotion?: boolean;
}

/** Call in `beforeEach`. Pair it with `vi.unstubAllGlobals()` in `afterEach`. */
export function installBrowserStubs({
  firstVisit = false,
  reducedMotion = false,
}: BrowserStubOptions = {}) {
  observers.length = 0;
  vi.stubGlobal('ResizeObserver', FakeResizeObserver);
  window.matchMedia = ((query: string) => ({
    matches: reducedMotion && query.includes('prefers-reduced-motion'),
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia;
  localStorage.clear();
  if (!firstVisit) localStorage.setItem('billy:desktop-booted', '1');
  document.documentElement.className = '';
  delete document.documentElement.dataset.theme;
}

export function setupDesktop(overrides: Partial<DesktopProps> = {}) {
  const user = userEvent.setup();
  const props: DesktopProps = {
    locale: 'en',
    strings: {
      desktop: en.desktop,
      qr: en.qr,
      theme: en.theme,
      language: en.language,
      projectsFilterAll: en.projects.filterAll,
    },
    homeHref: '/',
    languageHref: '/vi/desktop/',
    // Most tests are about one window. The app's own default (Welcome and the terminal) has its own test.
    initialApps: ['welcome'],
    terminalContent: makeContent(overrides.locale ?? 'en'),
    ...overrides,
  };
  render(<Desktop {...props} />);
  return { user, props };
}
