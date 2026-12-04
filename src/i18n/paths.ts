/**
 * Locale-aware site paths. No dictionaries are imported here, so browser scripts that only need to
 * build a URL do not ship the interface text for every language.
 */
import { DEFAULT_LOCALE, LOCALES, type Locale } from './locales';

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
