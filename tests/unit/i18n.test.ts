import { describe, expect, it } from 'vitest';
import {
  formatMessage,
  getAlternatePath,
  getDictionary,
  getLocaleFromPath,
  localizePath,
  selectPlural,
  stripLocalePrefix,
} from '../../src/i18n';
import { en } from '../../src/i18n/en';
import { vi } from '../../src/i18n/vi';

/** Flatten a nested dictionary into dotted-key to string pairs. */
function flatten(value: unknown, prefix = ''): Array<[string, string]> {
  if (typeof value === 'string') return [[prefix, value]];
  return Object.entries(value as Record<string, unknown>).flatMap(([key, child]) =>
    flatten(child, prefix ? `${prefix}.${key}` : key),
  );
}

const enEntries = flatten(en);
const viEntries = flatten(vi);
const placeholders = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe('dictionaries', () => {
  it('define the same keys in English and Vietnamese', () => {
    expect(viEntries.map(([key]) => key)).toEqual(enEntries.map(([key]) => key));
  });

  it('have no empty or whitespace-only values', () => {
    for (const [key, value] of [...enEntries, ...viEntries]) {
      expect(value.trim(), key).not.toBe('');
    }
  });

  it('use the same {placeholders} in both languages', () => {
    const viByKey = new Map(viEntries);
    for (const [key, text] of enEntries) {
      expect(placeholders(viByKey.get(key)!), key).toEqual(placeholders(text));
    }
  });

  it('translate the visible text: Vietnamese differs from English for navigation', () => {
    expect(vi.nav.projects).not.toBe(en.nav.projects);
    expect(vi.hero.exploreProjects).not.toBe(en.hero.exploreProjects);
  });

  it('keeps Vietnamese navigation labels short enough to fit one line at 1024px', () => {
    const labels = [
      vi.nav.projects,
      vi.nav.techStack,
      vi.nav.experience,
      vi.nav.achievements,
      vi.nav.developerMode,
    ];
    for (const label of labels) expect(label.length, label).toBeLessThanOrEqual(16);
  });

  it('returns the dictionary for each locale', () => {
    expect(getDictionary('en')).toBe(en);
    expect(getDictionary('vi')).toBe(vi);
  });
});

describe('localizePath', () => {
  it.each([
    ['/', 'vi', '/vi/'],
    ['/', 'en', '/'],
    ['/projects/scrum/', 'vi', '/vi/projects/scrum/'],
    ['/vi/projects/scrum/', 'en', '/projects/scrum/'],
    ['/vi/', 'en', '/'],
    ['/vi', 'en', '/'],
    ['/vi/projects/', 'vi', '/vi/projects/'],
    ['/desktop/?app=terminal', 'vi', '/vi/desktop/?app=terminal'],
    ['/#projects', 'vi', '/vi/#projects'],
    ['/vi/#projects', 'en', '/#projects'],
    ['/projects/?q=ung%20dung#grid', 'vi', '/vi/projects/?q=ung%20dung#grid'],
  ] as const)('%s to %s gives %s', (path, locale, expected) => {
    expect(localizePath(path, locale)).toBe(expected);
  });

  it('does not mistake a path that merely starts with "vi" for the Vietnamese prefix', () => {
    expect(localizePath('/vietnam/', 'vi')).toBe('/vi/vietnam/');
    expect(localizePath('/video/', 'en')).toBe('/video/');
    expect(stripLocalePrefix('/vietnam/')).toBe('/vietnam/');
  });

  it('rejects relative and external paths instead of guessing', () => {
    expect(() => localizePath('projects/', 'vi')).toThrow(/absolute/);
    expect(() => localizePath('https://example.com/', 'vi')).toThrow(/absolute/);
    expect(() => localizePath('//example.com/', 'vi')).toThrow(/absolute/);
  });
});

describe('getLocaleFromPath', () => {
  it.each([
    ['/', 'en'],
    ['/projects/', 'en'],
    ['/vi', 'vi'],
    ['/vi/', 'vi'],
    ['/vi/projects/scrum/', 'vi'],
    ['/vietnam/', 'en'],
  ] as const)('%s is %s', (path, expected) => {
    expect(getLocaleFromPath(path)).toBe(expected);
  });
});

describe('getAlternatePath', () => {
  it.each([
    ['/', '/vi/'],
    ['/vi/', '/'],
    ['/vi/desktop/', '/desktop/'],
    ['/projects/scrum/', '/vi/projects/scrum/'],
    ['/vi/projects/scrum/', '/projects/scrum/'],
    ['/#projects', '/vi/#projects'],
  ])('%s switches to %s', (path, expected) => {
    expect(getAlternatePath(path)).toBe(expected);
  });

  it('is its own inverse', () => {
    for (const path of ['/', '/projects/', '/projects/finpilot/', '/tools/qr/']) {
      expect(getAlternatePath(getAlternatePath(path))).toBe(path);
    }
  });
});

describe('formatMessage', () => {
  it('replaces named placeholders', () => {
    expect(formatMessage('Hello {name}, {count} new', { name: 'Billy', count: 3 })).toBe(
      'Hello Billy, 3 new',
    );
  });

  it('leaves unknown placeholders visible so the gap is noticed', () => {
    expect(formatMessage('Hi {name}', {})).toBe('Hi {name}');
  });

  it('inserts values as plain text, never as markup', () => {
    expect(formatMessage('Result: {value}', { value: '<img src=x onerror=alert(1)>' })).toBe(
      'Result: <img src=x onerror=alert(1)>',
    );
  });
});

describe('selectPlural', () => {
  it('uses the singular form only for exactly one', () => {
    const entry = { one: '{count} project', other: '{count} projects' };
    expect(selectPlural(entry, 1)).toBe('{count} project');
    expect(selectPlural(entry, 0)).toBe('{count} projects');
    expect(selectPlural(entry, 2)).toBe('{count} projects');
  });
});
