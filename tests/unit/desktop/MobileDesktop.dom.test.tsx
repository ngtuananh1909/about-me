// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Desktop } from '../../../src/features/desktop/Desktop';
import { APP_IDS } from '../../../src/features/desktop/app-meta';
import { en } from '../../../src/i18n/en';
import { makeContent } from '../terminal/fixtures';
import { installBrowserStubs } from './utils';

function installMobileMatchMedia() {
  window.matchMedia = ((query: string) => ({
    matches: query.includes('max-width: 767px'),
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia;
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
});
