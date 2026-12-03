// @vitest-environment jsdom
import { act, cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { openAppInPlace } from '../../../src/features/command-palette/app-opener';
import {
  BOOT_HOLD_MS,
  BOOT_LINE_COUNT,
  BOOT_LINE_DELAY_MS,
  BOOT_STORAGE_KEY,
} from '../../../src/features/desktop/boot';
import { vi as viDict } from '../../../src/i18n/vi';
import { installBrowserStubs, setupDesktop } from './utils';

const FULL_BOOT = BOOT_LINE_COUNT * BOOT_LINE_DELAY_MS + BOOT_HOLD_MS;
const boot = () => screen.queryByRole('dialog', { name: 'Starting the desktop' });
const welcome = () => screen.queryByRole('group', { name: 'welcome.md' });
const desktopRoot = () => document.querySelector('[data-workspace]')!.parentElement!;

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

function firstVisit(options: { reducedMotion?: boolean } = {}) {
  vi.useFakeTimers();
  installBrowserStubs({ firstVisit: true, ...options });
  return setupDesktop();
}

describe('the first visit', () => {
  it('plays the boot screen, with the desktop behind it out of reach', () => {
    firstVisit();
    expect(boot()).toBeInTheDocument();
    expect(desktopRoot()).toHaveAttribute('inert');
  });

  it('remembers at once that the desktop has been seen, even if the page is left mid-boot', () => {
    firstVisit();
    expect(localStorage.getItem(BOOT_STORAGE_KEY)).toBe('1');
  });

  it('shows the desktop when the boot finishes by itself', () => {
    firstVisit();
    act(() => void vi.advanceTimersByTime(FULL_BOOT + 10));
    expect(boot()).toBeNull();
    expect(desktopRoot()).not.toHaveAttribute('inert');
    expect(welcome()).toBeVisible();
  });

  it('shows the desktop at once when the boot is skipped, and puts focus on the focused window', () => {
    firstVisit();
    act(() => void fireEvent.keyDown(document, { key: 'Escape' }));
    expect(boot()).toBeNull();
    expect(desktopRoot()).not.toHaveAttribute('inert');
    // The Skip button held focus. Without a hand-over, focus would fall to the page.
    expect(welcome()!.contains(document.activeElement)).toBe(true);
  });

  it('keeps the windows, and does not open or close any, while it plays', () => {
    firstVisit();
    expect(within(desktopRoot()).queryAllByRole('group', { hidden: true }).length).toBeGreaterThan(
      0,
    );
    act(() => void vi.advanceTimersByTime(FULL_BOOT + 10));
    expect(document.querySelectorAll('[data-window]')).toHaveLength(1);
  });
});

describe('later visits', () => {
  it('shows no boot screen once the desktop has been seen', () => {
    installBrowserStubs();
    setupDesktop();
    expect(boot()).toBeNull();
    expect(desktopRoot()).not.toHaveAttribute('inert');
  });

  it('shows none for a visitor who asks for reduced motion, and still remembers the visit', () => {
    firstVisit({ reducedMotion: true });
    expect(boot()).toBeNull();
    expect(desktopRoot()).not.toHaveAttribute('inert');
    expect(localStorage.getItem(BOOT_STORAGE_KEY)).toBe('1');
  });

  it('plays the boot only once across two page loads', () => {
    firstVisit();
    act(() => void fireEvent.keyDown(document, { key: 'a' }));
    cleanup();
    // A second load in the same browser: storage is kept, not cleared.
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
    setupDesktop();
    expect(boot()).toBeNull();
  });

  it('survives storage that throws, by showing the boot and not crashing', () => {
    vi.useFakeTimers();
    installBrowserStubs({ firstVisit: true });
    // Blocked storage: the property itself throws, as in a browser with cookies turned off.
    // `afterEach` calls `vi.unstubAllGlobals()`, which puts the real storage back.
    vi.stubGlobal('localStorage', {
      get length(): number {
        throw new Error('blocked');
      },
      getItem() {
        throw new Error('blocked');
      },
      setItem() {
        throw new Error('blocked');
      },
      removeItem() {
        throw new Error('blocked');
      },
    });
    expect(() => setupDesktop()).not.toThrow();
    expect(boot()).toBeInTheDocument();
  });
});

describe('the launcher on the desktop', () => {
  it('has an Apps button that is the first control of the status bar', () => {
    installBrowserStubs();
    setupDesktop();
    const bar = screen.getByRole('banner');
    expect(within(bar).getAllByRole('button')[0]).toHaveAccessibleName('Apps');
  });

  it('typing "qr" and pressing Enter opens the QR window and focuses it', async () => {
    installBrowserStubs();
    const { user } = setupDesktop();
    await user.click(screen.getByRole('button', { name: 'Apps' }));
    await user.type(screen.getByRole('combobox', { name: 'Search apps' }), 'qr{Enter}');
    const qr = screen.getByRole('group', { name: 'qr-gen' });
    expect(qr).toHaveAttribute('data-focused', 'true');
    expect(qr.contains(document.activeElement)).toBe(true);
    expect(screen.queryByRole('combobox', { name: 'Search apps' })).toBeNull();
  });

  it('lists an app as open once its window exists, and reopening raises that same window', async () => {
    installBrowserStubs();
    const { user } = setupDesktop({ initialApps: ['welcome', 'qr'] });
    await user.click(screen.getByRole('button', { name: 'Apps' }));
    expect(screen.getByRole('option', { name: /QR Tool \(open\)/ })).toBeInTheDocument();
    await user.click(screen.getByRole('option', { name: /Welcome/ }));
    expect(screen.getAllByRole('group', { name: 'welcome.md' })).toHaveLength(1);
    expect(welcome()).toHaveAttribute('data-focused', 'true');
  });

  it('closes with Escape and gives focus back to the Apps button', async () => {
    installBrowserStubs();
    const { user } = setupDesktop();
    const button = screen.getByRole('button', { name: 'Apps' });
    await user.click(button);
    await user.keyboard('{Escape}');
    expect(button).toHaveFocus();
  });

  it('is in Vietnamese on the Vietnamese desktop', async () => {
    installBrowserStubs();
    const { user } = setupDesktop({
      locale: 'vi',
      homeHref: '/vi/',
      languageHref: '/desktop/',
      strings: {
        desktop: viDict.desktop,
        qr: viDict.qr,
        theme: viDict.theme,
        language: viDict.language,
      },
    });
    await user.click(screen.getByRole('button', { name: 'Ứng dụng' }));
    await user.type(screen.getByRole('combobox', { name: 'Tìm ứng dụng' }), 'ma qr{Enter}');
    expect(screen.getByRole('group', { name: 'qr-gen' })).toHaveAttribute('data-focused', 'true');
  });
});

describe('the palette on the desktop', () => {
  it('opens an app in place for the palette, and works while the launcher is closed', () => {
    installBrowserStubs();
    setupDesktop();
    act(() => void openAppInPlace('qr'));
    expect(screen.getByRole('group', { name: 'qr-gen' })).toHaveAttribute('data-focused', 'true');
  });
});
