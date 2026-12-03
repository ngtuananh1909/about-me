// @vitest-environment jsdom
import { act, cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { openAppInPlace } from '../../../src/features/command-palette/app-opener';
import { APP_IDS } from '../../../src/features/desktop/app-meta';
import { en } from '../../../src/i18n/en';
import { vi as viDict } from '../../../src/i18n/vi';
import { installBrowserStubs, resizeWorkspace, setupDesktop } from './utils';

const setup = setupDesktop;

const windowNamed = (title: string) => screen.queryByRole('group', { name: title });
const dockButton = (name: RegExp | string) =>
  within(screen.getByRole('navigation', { name: 'Applications' })).getByRole('button', { name });
const zIndexOf = (element: HTMLElement) => Number(element.style.zIndex);

beforeEach(() => installBrowserStubs());

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('the dictionaries', () => {
  it('describe exactly the apps the desktop has, in both languages', () => {
    expect(Object.keys(en.desktop.apps).sort()).toEqual([...APP_IDS].sort());
    expect(Object.keys(viDict.desktop.apps).sort()).toEqual([...APP_IDS].sort());
  });
});

describe('opening state', () => {
  it('has a page heading, a status bar, a workspace and a dock', () => {
    setup();
    expect(screen.getByRole('heading', { level: 1, name: "Billy's Desktop" })).toBeInTheDocument();
    expect(screen.getByRole('banner')).toBeInTheDocument();
    expect(screen.getByRole('main')).toHaveAttribute('id', 'main');
    expect(screen.getByRole('navigation', { name: 'Applications' })).toBeInTheDocument();
  });

  it('opens the Welcome window and focuses it', () => {
    setup();
    const welcome = windowNamed('welcome.md')!;
    expect(welcome).toBeVisible();
    expect(welcome).toHaveAttribute('data-focused', 'true');
    expect(windowNamed('qr-gen')).toBeNull();
  });

  it('opens the apps it is told to, the last one focused', () => {
    setup({ initialApps: ['welcome', 'qr'] });
    expect(windowNamed('qr-gen')).toHaveAttribute('data-focused', 'true');
    expect(windowNamed('welcome.md')).toHaveAttribute('data-focused', 'false');
  });

  it('has one dock button per app, in the order of the app list', () => {
    setup();
    const buttons = within(screen.getByRole('navigation', { name: 'Applications' })).getAllByRole(
      'button',
    );
    expect(buttons.map((button) => button.textContent)).toEqual([
      'Welcome (open)',
      'Terminal',
      'Projects',
      'Stats',
      'My Setup',
      'Hobbies',
      'QR Tool',
    ]);
  });
});

describe('the dock', () => {
  it('opens an app, focuses its window and says in text that it is open', async () => {
    const { user } = setup();
    expect(dockButton(/^QR Tool$/)).not.toHaveAttribute('aria-current');
    await user.click(dockButton('QR Tool'));
    const qr = windowNamed('qr-gen')!;
    expect(qr).toBeVisible();
    expect(qr).toHaveAttribute('data-focused', 'true');
    expect(dockButton(/QR Tool \(open\)/)).toHaveAttribute('aria-current', 'true');
    expect(dockButton(/Welcome \(open\)/)).not.toHaveAttribute('aria-current');
  });

  it('raises a window that is already open instead of opening a second one', async () => {
    const { user } = setup({ initialApps: ['welcome', 'qr'] });
    await user.click(dockButton(/Welcome/));
    expect(screen.getAllByRole('group', { name: 'welcome.md' })).toHaveLength(1);
    expect(windowNamed('welcome.md')).toHaveAttribute('data-focused', 'true');
  });

  it('puts keyboard focus inside the window it opens', async () => {
    const { user } = setup();
    await user.click(dockButton('QR Tool'));
    expect(windowNamed('qr-gen')!.contains(document.activeElement)).toBe(true);
  });
});

describe('window controls', () => {
  it('name each button after the window it belongs to', () => {
    setup({ initialApps: ['welcome', 'qr'] });
    const qr = windowNamed('qr-gen')!;
    expect(within(qr).getByRole('button', { name: 'Minimize QR Tool' })).toBeInTheDocument();
    expect(within(qr).getByRole('button', { name: 'Maximize QR Tool' })).toBeInTheDocument();
    expect(within(qr).getByRole('button', { name: 'Close QR Tool' })).toBeInTheDocument();
    expect(
      within(windowNamed('welcome.md')!).getByRole('button', { name: 'Close Welcome' }),
    ).toBeInTheDocument();
  });

  it('minimize hides the window, keeps the app open in the dock and moves focus to its dock button', async () => {
    const { user } = setup({ initialApps: ['welcome', 'qr'] });
    await user.click(screen.getByRole('button', { name: 'Minimize QR Tool' }));
    expect(windowNamed('qr-gen')).toBeNull(); // hidden windows leave the accessibility tree
    expect(dockButton(/QR Tool \(open\)/)).toHaveFocus();
    expect(windowNamed('welcome.md')).toHaveAttribute('data-focused', 'true');
  });

  it('a minimized window keeps its state and comes back from the dock', async () => {
    const { user } = setup({ initialApps: ['qr'] });
    await user.type(screen.getByLabelText('Text or URL'), 'draft text');
    await user.click(screen.getByRole('button', { name: 'Minimize QR Tool' }));
    await user.click(dockButton(/QR Tool/));
    expect(windowNamed('qr-gen')).toBeVisible();
    expect(screen.getByLabelText('Text or URL')).toHaveValue('draft text');
  });

  it('maximize fills the workspace and the button becomes Restore', async () => {
    const { user } = setup({ initialApps: ['qr'] });
    resizeWorkspace(1000, 600);
    await user.click(screen.getByRole('button', { name: 'Maximize QR Tool' }));
    const qr = windowNamed('qr-gen')!;
    expect(qr).toHaveAttribute('data-status', 'maximized');
    expect(qr.style.width).toBe('1000px');
    expect(qr.style.height).toBe('600px');
    await user.click(screen.getByRole('button', { name: 'Restore QR Tool' }));
    expect(windowNamed('qr-gen')).toHaveAttribute('data-status', 'normal');
    expect(screen.getByRole('button', { name: 'Maximize QR Tool' })).toBeInTheDocument();
  });

  it('close removes the window and returns focus to its dock button', async () => {
    const { user } = setup({ initialApps: ['welcome', 'qr'] });
    await user.click(screen.getByRole('button', { name: 'Close QR Tool' }));
    expect(windowNamed('qr-gen')).toBeNull();
    expect(dockButton('QR Tool')).toHaveFocus();
    expect(dockButton('QR Tool')).not.toHaveAttribute('aria-current');
  });

  it('close lets the app be opened again from the dock', async () => {
    const { user } = setup({ initialApps: ['qr'] });
    await user.click(screen.getByRole('button', { name: 'Close QR Tool' }));
    await user.click(dockButton('QR Tool'));
    expect(windowNamed('qr-gen')).toBeVisible();
  });
});

describe('stacking', () => {
  it('a press inside a window raises it above the others', () => {
    setup({ initialApps: ['welcome', 'qr'] });
    const welcome = windowNamed('welcome.md')!;
    const qr = windowNamed('qr-gen')!;
    expect(zIndexOf(qr)).toBeGreaterThan(zIndexOf(welcome));
    fireEvent.pointerDown(welcome);
    expect(zIndexOf(welcome)).toBeGreaterThan(zIndexOf(qr));
    expect(welcome).toHaveAttribute('data-focused', 'true');
  });

  it('moving keyboard focus into a window raises it too', async () => {
    const { user } = setup({ initialApps: ['welcome', 'qr'] });
    await user.click(
      within(windowNamed('welcome.md')!).getByRole('button', { name: /Open QR Tool/ }),
    );
    // Tabbing into the other window is the same as pressing it.
    const welcomeButton = within(windowNamed('welcome.md')!).getByRole('button', {
      name: 'Minimize Welcome',
    });
    act(() => welcomeButton.focus());
    expect(windowNamed('welcome.md')).toHaveAttribute('data-focused', 'true');
  });
});

describe('the Welcome window', () => {
  it('greets the visitor and shows a labelled avatar placeholder when there is no image', () => {
    setup();
    const welcome = windowNamed('welcome.md')!;
    expect(
      within(welcome).getByRole('heading', { name: "Welcome to Billy's Desktop" }),
    ).toBeVisible();
    expect(within(welcome).getByText('Anime avatar placeholder')).toBeVisible();
    expect(within(welcome).queryByRole('img')).toBeNull();
  });

  it('shows the anime avatar, with its description, once one is provided', () => {
    setup({ animeAvatar: { src: '/avatar.webp', alt: 'Anime portrait of Billy' } });
    const welcome = windowNamed('welcome.md')!;
    expect(within(welcome).getByRole('img', { name: 'Anime portrait of Billy' })).toHaveAttribute(
      'src',
      '/avatar.webp',
    );
    expect(within(welcome).queryByText('Anime avatar placeholder')).toBeNull();
  });

  it('offers a button for every other app and opens it', async () => {
    const { user } = setup();
    const welcome = windowNamed('welcome.md')!;
    expect(within(welcome).queryByRole('button', { name: 'Open Welcome' })).toBeNull();
    await user.click(within(welcome).getByRole('button', { name: 'Open QR Tool' }));
    expect(windowNamed('qr-gen')).toHaveAttribute('data-focused', 'true');
  });
});

describe('the status bar', () => {
  it('shows the workspace, the host and the title of the focused window', async () => {
    const { user } = setup();
    const bar = screen.getByRole('banner');
    expect(within(bar).getByText('1')).toBeInTheDocument();
    expect(within(bar).getByText('billy@arch · Hyprland')).toBeInTheDocument();
    expect(within(bar).getByText('welcome.md')).toBeInTheDocument();
    await user.click(dockButton('QR Tool'));
    expect(within(bar).getByText('qr-gen')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Close QR Tool' }));
    await user.click(screen.getByRole('button', { name: 'Close Welcome' }));
    expect(within(bar).getByText('desktop')).toBeInTheDocument();
  });

  it('shows no invented hardware readings', () => {
    setup();
    const text = screen.getByRole('banner').textContent ?? '';
    expect(text).not.toMatch(/cpu|ram|gpu|temp|battery|%|°/i);
  });

  it('leaves through Professional Mode to the home page of the same language', () => {
    setup({
      homeHref: '/vi/',
      locale: 'vi',
      strings: {
        desktop: viDict.desktop,
        qr: viDict.qr,
        theme: viDict.theme,
        language: viDict.language,
      },
    });
    expect(screen.getByRole('link', { name: 'Chế độ Professional' })).toHaveAttribute(
      'href',
      '/vi/',
    );
  });

  it('links to the same desktop in the other language and remembers the choice', async () => {
    const { user } = setup();
    const link = screen.getByRole('link', { name: /Switch to Vietnamese/ });
    expect(link).toHaveAttribute('href', '/vi/desktop/');
    link.addEventListener('click', (event) => event.preventDefault());
    await user.click(link);
    expect(localStorage.getItem('billy:locale')).toBe('vi');
  });

  it('switches the theme from its menu, with the keyboard, and remembers it', async () => {
    const { user } = setup();
    const toggle = screen.getByRole('button', { name: 'Change theme' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    const menu = screen.getByRole('menu', { name: 'Theme' });
    expect(menu.contains(document.activeElement)).toBe(true); // focus moves into the menu
    await user.click(screen.getByRole('menuitemradio', { name: 'Dark' }));
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(localStorage.getItem('billy:theme')).toBe('dark');
    expect(toggle).toHaveFocus();
    expect(screen.queryByRole('menu')).toBeNull();

    await user.click(toggle);
    expect(screen.getByRole('menuitemradio', { name: 'Dark' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('menu')).toBeNull();
    expect(toggle).toHaveFocus();
  });

  it('moves through the theme menu with the arrow keys', async () => {
    const { user } = setup();
    await user.click(screen.getByRole('button', { name: 'Change theme' }));
    const items = screen.getAllByRole('menuitemradio');
    expect(items.map((item) => item.textContent)).toEqual(['Light', 'Dark', 'System']);
    // Like the site header menu, it opens on the item that is in effect: System, with nothing saved.
    expect(items[2]).toHaveFocus();
    await user.keyboard('{ArrowDown}');
    expect(items[0]).toHaveFocus(); // wraps around
    await user.keyboard('{ArrowDown}');
    expect(items[1]).toHaveFocus();
    await user.keyboard('{End}');
    expect(items[2]).toHaveFocus();
    await user.keyboard('{Home}');
    expect(items[0]).toHaveFocus();
    await user.keyboard('{ArrowUp}');
    expect(items[2]).toHaveFocus();
  });
});

describe('the clock', () => {
  it('shows the local date and time and moves on when the minute changes', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 10, 26, 7, 28, 40));
    setup();
    const clock = screen.getByRole('banner').querySelector('time')!;
    expect(clock.textContent).toContain('07:28');
    expect(clock.textContent).toContain('Nov');
    expect(clock.getAttribute('datetime')).toMatch(/^2026-11-26T/);
    act(() => {
      vi.advanceTimersByTime(21_000);
    });
    expect(clock.textContent).toContain('07:29');
  });

  it('stops ticking when the desktop is removed', () => {
    vi.useFakeTimers();
    setup();
    cleanup();
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe('the command palette link', () => {
  it('opens apps in place while the desktop is running, and stops after it is removed', () => {
    setup();
    expect(openAppInPlace('definitely-not-an-app')).toBe(false);
    let handled = false;
    act(() => {
      handled = openAppInPlace('qr');
    });
    expect(handled).toBe(true);
    expect(windowNamed('qr-gen')).toHaveAttribute('data-focused', 'true');
    cleanup();
    expect(openAppInPlace('qr')).toBe(false);
  });
});

describe('the workspace size', () => {
  it('pulls windows back inside when the workspace shrinks', () => {
    setup({ initialApps: ['welcome', 'qr'] });
    resizeWorkspace(1400, 900);
    resizeWorkspace(500, 350);
    for (const title of ['welcome.md', 'qr-gen']) {
      const element = windowNamed(title)!;
      expect(parseInt(element.style.left, 10) + parseInt(element.style.width, 10)).toBeGreaterThan(
        0,
      );
      expect(parseInt(element.style.width, 10)).toBeLessThanOrEqual(500);
      expect(parseInt(element.style.height, 10)).toBeLessThanOrEqual(350);
      expect(parseInt(element.style.top, 10)).toBeLessThanOrEqual(350);
    }
  });

  it('ignores a size of zero, as reported before the first layout', () => {
    setup({ initialApps: ['qr'] });
    const before = windowNamed('qr-gen')!.style.width;
    resizeWorkspace(0, 0);
    expect(windowNamed('qr-gen')!.style.width).toBe(before);
  });
});

describe('Vietnamese', () => {
  it('uses Vietnamese labels throughout', async () => {
    const { user } = setup({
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
    expect(
      screen.getByRole('heading', { level: 1, name: 'Desktop của Billy' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Ứng dụng' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /^Mã QR$/ }));
    expect(screen.getByRole('button', { name: 'Thu nhỏ Mã QR' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Phóng to Mã QR' })).toBeInTheDocument();
  });
});
describe('the terminal on the desktop', () => {
  it('opens with Welcome by default and the terminal in front, without taking keyboard focus', () => {
    setup({ initialApps: undefined });
    expect(windowNamed('welcome.md')).toBeVisible();
    expect(windowNamed('terminal')).toHaveAttribute('data-focused', 'true');
    // Focus stays at the top of the page, so the links before the desktop can be reached.
    expect(document.body).toHaveFocus();
  });
  it('does not cover the Welcome window on a wide screen', () => {
    vi.stubGlobal('innerWidth', 1440);
    setup({ initialApps: undefined });
    const welcome = windowNamed('welcome.md')!;
    const terminal = windowNamed('terminal')!;
    expect(terminal.style.left).not.toBe(welcome.style.left);
    expect(Number.parseFloat(terminal.style.left)).toBeGreaterThanOrEqual(
      Number.parseFloat(welcome.style.left) + Number.parseFloat(welcome.style.width),
    );
  });
  it('puts the cursor back in the field when the dock brings the window forward', async () => {
    const { user } = setup({ initialApps: ['terminal', 'welcome'] });
    await user.click(dockButton(/^Terminal/));
    expect(screen.getByRole('textbox', { name: 'Terminal command' })).toHaveFocus();
  });
  it('runs a command typed on the desktop', async () => {
    const { user } = setup({ initialApps: ['terminal'] });
    await user.click(screen.getByRole('textbox', { name: 'Terminal command' }));
    await user.keyboard('whoami{Enter}');
    expect(within(screen.getByRole('log')).getByText('Nguyen Tuan Anh (Billy)')).toBeVisible();
  });
});
