import { getLocaleFromPath } from '../../i18n/paths';
import { isSafeExternalUrl } from '../../lib/url';
import type { ThemePreference } from '../../lib/preferences/theme';
import type { PaletteAction } from './commands';

/** Everything running a command touches, injected so the logic is testable without a browser. */
export interface ActionEnv {
  navigate: (href: string) => void;
  openExternal: (href: string) => void;
  setTheme: (preference: ThemePreference) => void;
  isDark: () => boolean;
  saveLocale: (locale: 'en' | 'vi') => void;
  /** Open a desktop app in place. Return true when handled; absent outside the desktop. */
  openApp?: (appId: string) => boolean;
}

export function runPaletteAction(action: PaletteAction, env: ActionEnv): void {
  switch (action.type) {
    case 'navigate':
      env.navigate(action.href);
      return;
    case 'external':
      // Commands are built from trusted data, but a bad URL must never reach window.open.
      if (isSafeExternalUrl(action.href)) env.openExternal(action.href);
      return;
    case 'theme':
      env.setTheme(action.value);
      return;
    case 'toggle-theme':
      env.setTheme(env.isDark() ? 'light' : 'dark');
      return;
    case 'switch-locale':
      env.saveLocale(getLocaleFromPath(action.href));
      env.navigate(action.href);
      return;
    case 'open-app':
      if (!env.openApp?.(action.appId)) env.navigate(action.fallbackHref);
      return;
  }
}
