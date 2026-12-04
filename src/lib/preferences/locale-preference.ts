import { isLocale, type Locale } from '../../i18n/locales';
import { localizePath } from '../../i18n/paths';
import { browserStorage, type SafeStorage } from './storage';

export const LOCALE_STORAGE_KEY = 'billy:locale';

export function readLocalePreference(storage: SafeStorage = browserStorage): Locale | null {
  const stored = storage.get(LOCALE_STORAGE_KEY);
  return isLocale(stored) ? stored : null;
}

export function saveLocalePreference(locale: Locale, storage: SafeStorage = browserStorage): void {
  storage.set(LOCALE_STORAGE_KEY, locale);
}

function isSameOrigin(referrer: string, origin: string): boolean {
  try {
    return new URL(referrer).origin === origin;
  } catch {
    return false;
  }
}

export interface RedirectTargetInput extends RedirectInput {
  /** Path, query and hash of the current page, for example "/projects/?q=x#top". */
  path: string;
}

/**
 * Where to send the visitor, or null to stay. Never throws: this runs first in the shell script,
 * and a path that is not a plain site path (for example "//projects/") must leave the page alone
 * instead of stopping every later step from running.
 */
export function redirectTarget(input: RedirectTargetInput): string | null {
  if (!shouldRedirectToPreferred(input) || !isLocale(input.stored)) return null;
  try {
    return localizePath(input.path, input.stored);
  } catch {
    return null;
  }
}

export interface RedirectInput {
  /** Raw value read from storage, validated here. */
  stored: string | null;
  current: Locale;
  /** document.referrer: empty for direct visits. */
  referrer: string;
  /** location.origin of the running site. */
  origin: string;
}

/**
 * Send a visitor to their saved language only when they arrive from outside the site. Navigation
 * inside the site always stays where the visitor clicked, so the language links never bounce.
 */
export function shouldRedirectToPreferred({
  stored,
  current,
  referrer,
  origin,
}: RedirectInput): boolean {
  if (!isLocale(stored) || stored === current) return false;
  return !isSameOrigin(referrer, origin);
}
