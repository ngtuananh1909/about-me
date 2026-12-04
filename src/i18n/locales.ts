export const LOCALES = ['en', 'vi'] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = 'en';

/** A value authored once per language, side by side in the content files. */
export type Localized<T> = { en: T; vi: T };

export function isLocale(value: unknown): value is Locale {
  return typeof value === 'string' && (LOCALES as readonly string[]).includes(value);
}

export function pickLocalized<T>(value: Localized<T>, locale: Locale): T {
  return value[locale];
}
