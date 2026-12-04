import { describe, expect, it, vi } from 'vitest';
import { runPaletteAction, type ActionEnv } from '../../../src/features/command-palette/run-action';
import { isMacPlatform, isPaletteShortcut } from '../../../src/features/command-palette/shortcut';

function makeEnv(overrides: Partial<ActionEnv> = {}) {
  const env: ActionEnv = {
    navigate: vi.fn(),
    openExternal: vi.fn(),
    setTheme: vi.fn(),
    isDark: () => false,
    saveLocale: vi.fn(),
    ...overrides,
  };
  return env;
}

describe('runPaletteAction', () => {
  it('navigates to a site path', () => {
    const env = makeEnv();
    runPaletteAction({ type: 'navigate', href: '/projects/scrum/' }, env);
    expect(env.navigate).toHaveBeenCalledWith('/projects/scrum/');
  });

  it('opens a safe external link', () => {
    const env = makeEnv();
    runPaletteAction({ type: 'external', href: 'https://github.com/ngtuananh1909' }, env);
    expect(env.openExternal).toHaveBeenCalledWith('https://github.com/ngtuananh1909');
    expect(env.navigate).not.toHaveBeenCalled();
  });

  it.each([
    'javascript:alert(1)',
    'http://example.com',
    'data:text/html,x',
    '//evil.test',
    '/local',
  ])('refuses the unsafe external link %s', (href) => {
    const env = makeEnv();
    runPaletteAction({ type: 'external', href }, env);
    expect(env.openExternal).not.toHaveBeenCalled();
    expect(env.navigate).not.toHaveBeenCalled();
  });

  it('applies an explicit theme', () => {
    const env = makeEnv();
    runPaletteAction({ type: 'theme', value: 'dark' }, env);
    expect(env.setTheme).toHaveBeenCalledWith('dark');
  });

  it('toggles from light to dark and from dark to light', () => {
    const fromLight = makeEnv({ isDark: () => false });
    runPaletteAction({ type: 'toggle-theme' }, fromLight);
    expect(fromLight.setTheme).toHaveBeenCalledWith('dark');

    const fromDark = makeEnv({ isDark: () => true });
    runPaletteAction({ type: 'toggle-theme' }, fromDark);
    expect(fromDark.setTheme).toHaveBeenCalledWith('light');
  });

  it('remembers the new language before switching to the other page', () => {
    const toVietnamese = makeEnv();
    runPaletteAction({ type: 'switch-locale', href: '/vi/projects/scrum/' }, toVietnamese);
    expect(toVietnamese.saveLocale).toHaveBeenCalledWith('vi');
    expect(toVietnamese.navigate).toHaveBeenCalledWith('/vi/projects/scrum/');

    const toEnglish = makeEnv();
    runPaletteAction({ type: 'switch-locale', href: '/' }, toEnglish);
    expect(toEnglish.saveLocale).toHaveBeenCalledWith('en');
    expect(toEnglish.navigate).toHaveBeenCalledWith('/');
  });

  it('opens an app in place when a desktop is running', () => {
    const openApp = vi.fn(() => true);
    const env = makeEnv({ openApp });
    runPaletteAction(
      { type: 'open-app', appId: 'terminal', fallbackHref: '/desktop/?app=terminal' },
      env,
    );
    expect(openApp).toHaveBeenCalledWith('terminal');
    expect(env.navigate).not.toHaveBeenCalled();
  });

  it('goes to the desktop page when no desktop handles the app', () => {
    const none = makeEnv();
    runPaletteAction(
      { type: 'open-app', appId: 'terminal', fallbackHref: '/desktop/?app=terminal' },
      none,
    );
    expect(none.navigate).toHaveBeenCalledWith('/desktop/?app=terminal');

    const declines = makeEnv({ openApp: () => false });
    runPaletteAction({ type: 'open-app', appId: 'qr', fallbackHref: '/desktop/?app=qr' }, declines);
    expect(declines.navigate).toHaveBeenCalledWith('/desktop/?app=qr');
  });
});

const key = (init: Partial<Parameters<typeof isPaletteShortcut>[0]>) => ({
  key: 'k',
  ctrlKey: false,
  metaKey: false,
  altKey: false,
  shiftKey: false,
  ...init,
});

describe('isPaletteShortcut', () => {
  it('accepts Ctrl+K and Cmd+K', () => {
    expect(isPaletteShortcut(key({ ctrlKey: true }))).toBe(true);
    expect(isPaletteShortcut(key({ metaKey: true }))).toBe(true);
  });

  it('accepts a capital K (caps lock)', () => {
    expect(isPaletteShortcut(key({ key: 'K', ctrlKey: true }))).toBe(true);
  });

  it('ignores K alone and other keys', () => {
    expect(isPaletteShortcut(key({}))).toBe(false);
    expect(isPaletteShortcut(key({ key: 'j', ctrlKey: true }))).toBe(false);
    expect(isPaletteShortcut(key({ key: 'Control', ctrlKey: true }))).toBe(false);
  });

  // Review 1, M-3. Browser autofill can dispatch keydown events that have no `key`. A document
  // listener that throws on them would be an uncaught error on every autofill.
  it('does not throw on a keydown event that has no key', () => {
    const odd = { ctrlKey: true, metaKey: false, altKey: false, shiftKey: false } as Parameters<
      typeof isPaletteShortcut
    >[0];
    expect(() => isPaletteShortcut(odd)).not.toThrow();
    expect(isPaletteShortcut(odd)).toBe(false);
  });

  it('ignores combinations that use extra modifiers', () => {
    expect(isPaletteShortcut(key({ ctrlKey: true, shiftKey: true }))).toBe(false);
    expect(isPaletteShortcut(key({ ctrlKey: true, altKey: true }))).toBe(false);
    expect(isPaletteShortcut(key({ ctrlKey: true, metaKey: true }))).toBe(false);
  });
});

describe('isMacPlatform', () => {
  it.each([
    ['MacIntel', true],
    ['Macintosh', true],
    ['iPhone', true],
    ['iPad', true],
    ['Win32', false],
    ['Linux x86_64', false],
    ['', false],
  ])('%j is Mac-like: %s', (platform, expected) => {
    expect(isMacPlatform(platform)).toBe(expected);
  });
});
