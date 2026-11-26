import { browserStorage, type SafeStorage } from './storage';

export const THEME_STORAGE_KEY = 'billy:theme';
export const THEME_CHANGE_EVENT = 'billy:theme-change';

export type ThemePreference = 'light' | 'dark' | 'system';
export type ResolvedTheme = 'light' | 'dark';

export interface ThemeChangeDetail {
  preference: ThemePreference;
  resolved: ResolvedTheme;
}

/** Everything the theme code touches, injectable so it can be tested without a real browser. */
export interface ThemeEnv {
  storage: SafeStorage;
  prefersDark: () => boolean;
  root: HTMLElement;
  events: EventTarget;
}

const PREFERENCES: readonly ThemePreference[] = ['light', 'dark', 'system'];

export function isThemePreference(value: unknown): value is ThemePreference {
  return typeof value === 'string' && (PREFERENCES as readonly string[]).includes(value);
}

export function resolveTheme(preference: ThemePreference, prefersDark: boolean): ResolvedTheme {
  if (preference === 'system') return prefersDark ? 'dark' : 'light';
  return preference;
}

export function defaultThemeEnv(): ThemeEnv {
  return {
    storage: browserStorage,
    prefersDark: () => window.matchMedia('(prefers-color-scheme: dark)').matches,
    root: document.documentElement,
    events: window,
  };
}

export function readThemePreference(env: ThemeEnv = defaultThemeEnv()): ThemePreference {
  const stored = env.storage.get(THEME_STORAGE_KEY);
  return isThemePreference(stored) ? stored : 'system';
}

/**
 * The preference in effect on this page. The page is the source of truth: the init script and
 * applyTheme record it in `data-theme`, while storage may be blocked and then always says
 * "system". Storage is only the fallback for a page that has not been themed yet.
 */
export function currentThemePreference(env: ThemeEnv = defaultThemeEnv()): ThemePreference {
  const shown = env.root.dataset.theme;
  return isThemePreference(shown) ? shown : readThemePreference(env);
}

export function applyTheme(preference: ThemePreference, env: ThemeEnv = defaultThemeEnv()): void {
  const resolved = resolveTheme(preference, env.prefersDark());
  env.root.classList.toggle('dark', resolved === 'dark');
  env.root.dataset.theme = preference;
}

/** Persist, apply and announce a theme choice. Works even when storage is unavailable. */
export function setThemePreference(
  preference: ThemePreference,
  env: ThemeEnv = defaultThemeEnv(),
): void {
  env.storage.set(THEME_STORAGE_KEY, preference);
  applyTheme(preference, env);
  const detail: ThemeChangeDetail = {
    preference,
    resolved: resolveTheme(preference, env.prefersDark()),
  };
  env.events.dispatchEvent(new CustomEvent(THEME_CHANGE_EVENT, { detail }));
}

/** Re-apply the theme when the operating system switches while the preference is "system". */
export function watchSystemTheme(env: ThemeEnv = defaultThemeEnv()): () => void {
  const query = window.matchMedia('(prefers-color-scheme: dark)');
  const onChange = () => {
    if (currentThemePreference(env) === 'system') applyTheme('system', env);
  };
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}

/**
 * Inline script for <head>: applies the saved theme before first paint so there is no flash.
 * It duplicates resolveTheme on purpose: it must run synchronously without loading any module.
 */
export const THEME_INIT_SCRIPT = `(function(){var t='system';try{var s=localStorage.getItem('${THEME_STORAGE_KEY}');if(s==='light'||s==='dark'||s==='system')t=s;}catch(e){}var d=t==='dark'||(t==='system'&&window.matchMedia('(prefers-color-scheme: dark)').matches);var r=document.documentElement;r.classList.toggle('dark',d);r.dataset.theme=t;})();`;
