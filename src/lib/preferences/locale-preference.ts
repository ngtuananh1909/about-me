import { isLocale, type Locale } from '../../i18n/locales';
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
