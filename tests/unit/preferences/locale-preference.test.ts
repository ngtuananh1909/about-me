import { describe, expect, it } from 'vitest';
import {
  LOCALE_STORAGE_KEY,
  readLocalePreference,
  redirectTarget,
  saveLocalePreference,
  shouldRedirectToPreferred,
} from '../../../src/lib/preferences/locale-preference';
import { createSafeStorage } from '../../../src/lib/preferences/storage';

const ORIGIN = 'https://ngtuananh.vercel.app';

// Review 1, M-5. The redirect runs first in the shell script, so it must never throw: an odd
// address (a link mangled into "https://host//projects/") must not stop the menus from loading.
describe('redirectTarget', () => {
  const base = {
    stored: 'vi',
    current: 'en',
    referrer: '',
    origin: ORIGIN,
    path: '/projects/?q=hypr#top',
  } as const;

  it('gives the same page in the saved language, keeping query and hash', () => {
    expect(redirectTarget(base)).toBe('/vi/projects/?q=hypr#top');
  });

  it('gives nothing when no redirect is due', () => {
    expect(redirectTarget({ ...base, current: 'vi' })).toBeNull();
    expect(redirectTarget({ ...base, referrer: `${ORIGIN}/vi/` })).toBeNull();
    expect(redirectTarget({ ...base, stored: null })).toBeNull();
  });

  it.each(['//projects/', '//evil.example/x', 'projects/', ''])(
    'never throws and never redirects for the odd path %j',
    (path) => {
      expect(() => redirectTarget({ ...base, path })).not.toThrow();
      expect(redirectTarget({ ...base, path })).toBeNull();
    },
  );
});

describe('shouldRedirectToPreferred', () => {
  const base = { stored: 'vi', current: 'en', referrer: '', origin: ORIGIN } as const;

  it('redirects a direct visit when the stored language differs', () => {
    expect(shouldRedirectToPreferred(base)).toBe(true);
  });

  it('redirects a visit arriving from another site', () => {
    expect(shouldRedirectToPreferred({ ...base, referrer: 'https://www.google.com/' })).toBe(true);
  });

  it('never redirects internal navigation (same-origin referrer)', () => {
    expect(shouldRedirectToPreferred({ ...base, referrer: `${ORIGIN}/projects/` })).toBe(false);
    expect(shouldRedirectToPreferred({ ...base, referrer: `${ORIGIN}/vi/` })).toBe(false);
  });

  it('does not redirect when the page already matches the stored language', () => {
    expect(shouldRedirectToPreferred({ ...base, current: 'vi' })).toBe(false);
    expect(shouldRedirectToPreferred({ ...base, stored: 'en' })).toBe(false);
  });

  it.each([null, '', 'fr', 'VI', 'vi-VN'])('ignores a stored value of %j', (stored) => {
    expect(shouldRedirectToPreferred({ ...base, stored })).toBe(false);
  });

  it('treats a look-alike origin as cross-origin', () => {
    expect(
      shouldRedirectToPreferred({ ...base, referrer: 'https://ngtuananh.vercel.app.evil.test/' }),
    ).toBe(true);
  });

  it('does not throw on a malformed referrer', () => {
    expect(() => shouldRedirectToPreferred({ ...base, referrer: 'not a url' })).not.toThrow();
  });
});

describe('locale preference storage', () => {
  function storageWith(initial?: string) {
    const data = new Map<string, string>();
    if (initial) data.set(LOCALE_STORAGE_KEY, initial);
    return createSafeStorage(() => ({
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => void data.set(key, value),
      removeItem: (key: string) => void data.delete(key),
    }));
  }

  it('round-trips a locale', () => {
    const storage = storageWith();
    saveLocalePreference('vi', storage);
    expect(readLocalePreference(storage)).toBe('vi');
  });

  it('returns null for an unknown stored locale', () => {
    expect(readLocalePreference(storageWith('klingon'))).toBeNull();
  });

  it('does not throw when storage is unavailable', () => {
    const storage = createSafeStorage(() => undefined);
    expect(() => saveLocalePreference('vi', storage)).not.toThrow();
    expect(readLocalePreference(storage)).toBeNull();
  });
});
