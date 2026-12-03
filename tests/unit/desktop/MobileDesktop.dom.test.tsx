// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Desktop } from '../../../src/features/desktop/Desktop';
import { APP_IDS } from '../../../src/features/desktop/app-meta';
import { en } from '../../../src/i18n/en';
import { makeContent } from '../terminal/fixtures';
import { installBrowserStubs, resizeWorkspace } from './utils';

let mobileMatches = true;
const mqListeners = new Set<(event: MediaQueryListEvent) => void>();

function installMobileMatchMedia(initial = true) {
  mobileMatches = initial;
  mqListeners.clear();
  window.matchMedia = ((query: string) => ({
    get matches() {
      return query.includes('max-width: 767px') ? mobileMatches : false;
    },
    media: query,
    addEventListener: (_type: string, cb: (event: MediaQueryListEvent) => void) => {
      if (query.includes('max-width: 767px')) mqListeners.add(cb);
    },
    removeEventListener: (_type: string, cb: (event: MediaQueryListEvent) => void) => {
      mqListeners.delete(cb);
    },
  })) as unknown as typeof window.matchMedia;
}

function setMobileViewport(matches: boolean) {
  mobileMatches = matches;
  act(() => {
    for (const cb of mqListeners) cb({ matches } as MediaQueryListEvent);
  });
}

beforeEach(() => {
  installBrowserStubs();
  installMobileMatchMedia();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function renderMobileDesktop(initialPath = '/desktop/') {
  window.history.replaceState(null, '', initialPath);
  const user = userEvent.setup();
  render(
    <Desktop
      locale="en"
      strings={{
        desktop: en.desktop,
        qr: en.qr,
        theme: en.theme,
        language: en.language,
        common: en.common,
        projectsFilterAll: en.projects.filterAll,
      }}
      homeHref="/"
      languageHref="/vi/desktop/"
      terminalContent={makeContent('en')}
    />,
  );
  return { user };
}

describe('Mobile Developer Mode', () => {
  it('renders MobileLauncher on viewports <= 767px with identity card and all apps', () => {
    renderMobileDesktop();
    expect(screen.getByText('billy@arch')).toBeVisible();
    expect(screen.getByText(en.desktop.welcome.avatarPlaceholder)).toBeVisible();
    expect(screen.getByRole('link', { name: en.desktop.professionalMode })).toHaveAttribute(
      'href',
      '/',
    );
    for (const id of APP_IDS) {
      expect(screen.getByRole('button', { name: en.desktop.apps[id].name })).toBeVisible();
    }
  });

  it('opens an app full-screen with pushState and returns on Back or popstate', async () => {
    const pushSpy = vi.spyOn(window.history, 'pushState');
    const { user } = renderMobileDesktop();

    await user.click(screen.getByRole('button', { name: en.desktop.apps.terminal.name }));
    expect(pushSpy).toHaveBeenCalled();
    expect(screen.getByRole('button', { name: en.desktop.mobile.backToApps })).toBeVisible();
    expect(screen.getByRole('textbox', { name: en.desktop.terminal.inputLabel })).toBeVisible();

    await user.click(screen.getByRole('button', { name: en.desktop.mobile.backToApps }));
    expect(screen.getByText(en.desktop.welcome.avatarPlaceholder)).toBeVisible();

    await user.click(screen.getByRole('button', { name: en.desktop.apps.qr.name }));
    expect(screen.getByRole('button', { name: en.desktop.mobile.backToApps })).toBeVisible();

    window.history.replaceState(null, '', '/desktop/');
    fireEvent(window, new PopStateEvent('popstate', { state: null }));
    expect(screen.getByText(en.desktop.welcome.avatarPlaceholder)).toBeVisible();
  });

  it('returns to MobileLauncher when terminal exit runs', async () => {
    const { user } = renderMobileDesktop('/desktop/?app=terminal');
    const input = screen.getByRole('textbox', { name: en.desktop.terminal.inputLabel });
    await user.click(input);
    await user.type(input, 'exit{Enter}');
    expect(screen.getByText(en.desktop.welcome.avatarPlaceholder)).toBeVisible();
  });

  it('attaches ResizeObserver to workspace when switching from mobile to desktop', () => {
    renderMobileDesktop();
    expect(screen.queryByRole('main', { name: en.desktop.workspaceLabel })).not.toBeInTheDocument();

    setMobileViewport(false);
    const workspace = screen.getByRole('main', { name: en.desktop.workspaceLabel });
    expect(workspace).toBeVisible();

    resizeWorkspace(780, 500);
    const terminalWin = document.querySelector<HTMLElement>('[data-window="terminal"]')!;
    const left = parseFloat(terminalWin.style.left);
    const width = parseFloat(terminalWin.style.width);
    expect(left + width).toBeLessThanOrEqual(780);
  });
});
