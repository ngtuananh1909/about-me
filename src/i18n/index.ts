import { DEFAULT_LOCALE, LOCALES, type Locale } from './locales';
import { en } from './en';
import type { Dictionary, PluralEntry } from './types';
import { vi } from './vi';

export { DEFAULT_LOCALE, LOCALES, isLocale, pickLocalized } from './locales';
export type { Locale, Localized } from './locales';
export type { Dictionary, PluralEntry } from './types';

const dictionaries: Record<Locale, Dictionary> = { en, vi };

export function getDictionary(locale: Locale): Dictionary {
  return dictionaries[locale];
}

/** The prefix for non-default locales, for example "/vi". English has none. */
const PREFIX = '/vi';

/** Split "/a/b/?q=1#x" into the path and everything from the first "?" or "#". */
function splitPath(path: string): { pathname: string; rest: string } {
  const cut = path.search(/[?#]/);
  return cut === -1
    ? { pathname: path, rest: '' }
    : { pathname: path.slice(0, cut), rest: path.slice(cut) };
}

function assertSitePath(path: string): void {
  if (!path.startsWith('/') || path.startsWith('//')) {
    throw new Error(`Expected an absolute site path starting with a single "/", got "${path}"`);
  }
}

function hasLocalePrefix(pathname: string): boolean {
  return pathname === PREFIX || pathname.startsWith(`${PREFIX}/`);
}

/** Remove "/vi" from a site path. Paths such as "/vietnam/" are not Vietnamese-prefixed. */
export function stripLocalePrefix(path: string): string {
  const { pathname, rest } = splitPath(path);
  if (!hasLocalePrefix(pathname)) return path;
  const stripped = pathname.slice(PREFIX.length);
  return `${stripped === '' ? '/' : stripped}${rest}`;
}

/** Express a site path (with or without a locale prefix) in the requested language. */
export function localizePath(path: string, locale: Locale): string {
  assertSitePath(path);
  const bare = stripLocalePrefix(path);
  if (locale === DEFAULT_LOCALE) return bare;
  const { pathname, rest } = splitPath(bare);
  return `${PREFIX}${pathname}${rest}`;
}

export function getLocaleFromPath(path: string): Locale {
  assertSitePath(path);
  return hasLocalePrefix(splitPath(path).pathname) ? 'vi' : DEFAULT_LOCALE;
}

/** The same page in the other language, preserving query and hash. */
export function getAlternatePath(path: string): string {
  const current = getLocaleFromPath(path);
  const other = LOCALES.find((locale) => locale !== current) ?? DEFAULT_LOCALE;
  return localizePath(path, other);
}

/**
 * Fill {name} placeholders. Values are inserted as plain text; callers render the result as text,
 * never as markup. Unknown placeholders stay visible so a missing value is noticed.
 */
export function formatMessage(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    Object.hasOwn(values, name) ? String(values[name]) : match,
  );
}

export function selectPlural(entry: PluralEntry, count: number): string {
  return count === 1 ? entry.one : entry.other;
}
