import { en } from './en';
import type { Locale } from './locales';
import type { Dictionary } from './types';
import { vi } from './vi';

export { DEFAULT_LOCALE, LOCALES, isLocale, pickLocalized } from './locales';
export type { Locale, Localized } from './locales';
export type { Dictionary, PluralEntry } from './types';
export { formatMessage, selectPlural } from './format';
export { getAlternatePath, getLocaleFromPath, localizePath, stripLocalePrefix } from './paths';

const dictionaries: Record<Locale, Dictionary> = { en, vi };

/** Importing this entry point bundles both dictionaries. Browser scripts should import from
 *  './paths', './format' or './locales' instead unless they really need interface text. */
export function getDictionary(locale: Locale): Dictionary {
  return dictionaries[locale];
}
