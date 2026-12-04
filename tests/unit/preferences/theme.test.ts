// @vitest-environment jsdom
import { runInNewContext } from 'node:vm';
import { describe, expect, it, vi } from 'vitest';
import {
  THEME_CHANGE_EVENT,
  THEME_INIT_SCRIPT,
  THEME_STORAGE_KEY,
  applyTheme,
  currentThemePreference,
  isThemePreference,
  readThemePreference,
  resolveTheme,
  setThemePreference,
  type ThemeEnv,
} from '../../../src/lib/preferences/theme';
import { createSafeStorage } from '../../../src/lib/preferences/storage';

function makeEnv(options: { stored?: string; prefersDark?: boolean; broken?: boolean } = {}) {
  const data = new Map<string, string>();
  if (options.stored !== undefined) data.set(THEME_STORAGE_KEY, options.stored);
  const fail = () => {
    throw new Error('storage unavailable');
  };
  const raw = options.broken
    ? { getItem: fail, setItem: fail, removeItem: fail }
    : {
        getItem: (key: string) => data.get(key) ?? null,
        setItem: (key: string, value: string) => void data.set(key, value),
        removeItem: (key: string) => void data.delete(key),
      };
  const root = document.createElement('html');
  const target = new EventTarget();
  const env: ThemeEnv = {
    storage: createSafeStorage(() => raw),
    prefersDark: () => options.prefersDark ?? false,
    root,
    events: target,
  };
  return { env, root, target, data };
}

describe('currentThemePreference', () => {
  // Review 1, M-1: the page is the source of truth, because storage may be blocked.
  it('returns the choice the page is showing even when storage cannot remember it', () => {
    const { env } = makeEnv({ broken: true });
    setThemePreference('dark', env);
    expect(readThemePreference(env)).toBe('system');
    expect(currentThemePreference(env)).toBe('dark');
  });

  it('follows a later choice on the same page', () => {
    const { env } = makeEnv({ broken: true });
    setThemePreference('dark', env);
    setThemePreference('light', env);
    expect(currentThemePreference(env)).toBe('light');
  });

  it('falls back to storage when the page has not been themed yet', () => {
    expect(currentThemePreference(makeEnv({ stored: 'dark' }).env)).toBe('dark');
  });

  it('ignores a value on the page that is not a known preference', () => {
    const { env, root } = makeEnv({ stored: 'light' });
    root.dataset.theme = 'purple';
    expect(currentThemePreference(env)).toBe('light');
  });

  it('is system when there is neither a themed page nor a stored value', () => {
    expect(currentThemePreference(makeEnv().env)).toBe('system');
  });
});

describe('resolveTheme', () => {
  it.each([
    ['light', false, 'light'],
    ['light', true, 'light'],
    ['dark', false, 'dark'],
    ['dark', true, 'dark'],
    ['system', false, 'light'],
    ['system', true, 'dark'],
  ] as const)('%s with prefersDark=%s resolves to %s', (preference, prefersDark, expected) => {
    expect(resolveTheme(preference, prefersDark)).toBe(expected);
  });
});

describe('isThemePreference', () => {
  it('accepts only the three known values', () => {
    expect(['light', 'dark', 'system'].every(isThemePreference)).toBe(true);
    for (const value of ['', 'Dark', 'auto', null, undefined, 1]) {
      expect(isThemePreference(value)).toBe(false);
    }
  });
});

describe('readThemePreference', () => {
  it('returns the stored preference', () => {
    expect(readThemePreference(makeEnv({ stored: 'dark' }).env)).toBe('dark');
  });

  it.each(['', 'purple', 'DARK', '{"a":1}'])(
    'falls back to system for stored value %j',
    (stored) => {
      expect(readThemePreference(makeEnv({ stored }).env)).toBe('system');
    },
  );

  it('falls back to system when localStorage throws', () => {
    expect(readThemePreference(makeEnv({ broken: true }).env)).toBe('system');
  });
});

describe('applyTheme', () => {
  it('toggles the dark class and records the preference on the root element', () => {
    const { env, root } = makeEnv({ prefersDark: true });
    applyTheme('system', env);
    expect(root.classList.contains('dark')).toBe(true);
    expect(root.dataset.theme).toBe('system');
    applyTheme('light', env);
    expect(root.classList.contains('dark')).toBe(false);
    expect(root.dataset.theme).toBe('light');
  });
});

describe('setThemePreference', () => {
  it('persists, applies and announces the change', () => {
    const { env, root, target, data } = makeEnv();
    const listener = vi.fn();
    target.addEventListener(THEME_CHANGE_EVENT, listener);

    setThemePreference('dark', env);

    expect(data.get(THEME_STORAGE_KEY)).toBe('dark');
    expect(root.classList.contains('dark')).toBe(true);
    expect(listener).toHaveBeenCalledTimes(1);
    const event = listener.mock.calls[0][0] as CustomEvent;
    expect(event.detail).toEqual({ preference: 'dark', resolved: 'dark' });
  });

  it('still applies the theme when storage is unavailable', () => {
    const { env, root } = makeEnv({ broken: true });
    expect(() => setThemePreference('dark', env)).not.toThrow();
    expect(root.classList.contains('dark')).toBe(true);
  });
});

describe('THEME_INIT_SCRIPT (inline, runs before first paint)', () => {
  interface Scenario {
    stored?: string;
    prefersDark?: boolean;
    broken?: boolean;
  }

  /** Runs the exact inline string against fake browser globals in an isolated V8 context. */
  function run({ stored, prefersDark = false, broken = false }: Scenario) {
    const classes = new Set<string>();
    const root = {
      classList: {
        toggle: (name: string, force?: boolean) => {
          if (force) classes.add(name);
          else classes.delete(name);
        },
      },
      dataset: {} as Record<string, string>,
    };
    const sandbox: Record<string, unknown> = {
      window: {
        matchMedia: (query: string) => ({ matches: query.includes('dark') && prefersDark }),
      },
      document: { documentElement: root },
    };
    Object.defineProperty(sandbox, 'localStorage', {
      get() {
        if (broken) throw new DOMException('blocked', 'SecurityError');
        return { getItem: () => stored ?? null };
      },
    });
    runInNewContext(THEME_INIT_SCRIPT, sandbox);
    return { dark: classes.has('dark'), theme: root.dataset.theme };
  }

  it('applies a stored dark theme', () => {
    expect(run({ stored: 'dark', prefersDark: false })).toEqual({ dark: true, theme: 'dark' });
  });

  it('lets a stored light theme beat a dark system preference', () => {
    expect(run({ stored: 'light', prefersDark: true })).toEqual({ dark: false, theme: 'light' });
  });

  it('follows the system preference when nothing is stored', () => {
    expect(run({ prefersDark: true })).toEqual({ dark: true, theme: 'system' });
    expect(run({ prefersDark: false })).toEqual({ dark: false, theme: 'system' });
  });

  it('follows the system preference when localStorage throws', () => {
    expect(run({ broken: true, prefersDark: true })).toEqual({ dark: true, theme: 'system' });
  });

  it('ignores a corrupted stored value', () => {
    expect(run({ stored: 'banana', prefersDark: false })).toEqual({ dark: false, theme: 'system' });
  });

  it('uses the same storage key as the runtime code', () => {
    expect(THEME_INIT_SCRIPT).toContain(`'${THEME_STORAGE_KEY}'`);
  });
});
