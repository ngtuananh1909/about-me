import { describe, expect, it } from 'vitest';
import { buildFilterUrl, filterProjects, type Searchable } from '../../../src/lib/projects/filter';

const items: Array<Searchable & { slug: string }> = [
  {
    slug: 'finpilot',
    title: 'FinPilot',
    summary: 'Personal-finance decision assistant for students.',
    stack: ['Next.js', 'Supabase', 'TypeScript'],
    kind: 'web-app',
  },
  {
    slug: 'tool-check-tkb',
    title: 'Tool-Check-TKB',
    summary: 'Syncs a class schedule to Google Calendar.',
    stack: ['Python', 'Telegram Bot API'],
    kind: 'automation',
  },
  {
    slug: 'my-hyprland',
    title: 'My-Hyprland',
    summary: 'Dotfiles for Arch Linux.',
    stack: ['Shell', 'Waybar', 'C++'],
    kind: 'linux',
  },
  {
    slug: 'deadline-slayer',
    title: 'Deadline Slayer',
    summary: 'Ứng dụng học tập game hóa.',
    stack: ['Supabase'],
    kind: 'web-app',
  },
];

const slugs = (result: typeof items) => result.map((item) => item.slug);

describe('filterProjects', () => {
  it('returns everything, in order, for an empty query and the "all" kind', () => {
    expect(slugs(filterProjects(items, { text: '', kind: 'all' }))).toEqual([
      'finpilot',
      'tool-check-tkb',
      'my-hyprland',
      'deadline-slayer',
    ]);
    expect(slugs(filterProjects(items, { text: '   ', kind: 'all' }))).toHaveLength(4);
  });

  it('matches the technology stack', () => {
    expect(slugs(filterProjects(items, { text: 'supabase', kind: 'all' }))).toEqual([
      'finpilot',
      'deadline-slayer',
    ]);
  });

  it('matches the title and the summary', () => {
    expect(slugs(filterProjects(items, { text: 'hyprland', kind: 'all' }))).toEqual([
      'my-hyprland',
    ]);
    expect(slugs(filterProjects(items, { text: 'calendar', kind: 'all' }))).toEqual([
      'tool-check-tkb',
    ]);
  });

  it('ignores case and punctuation differences in the query', () => {
    expect(slugs(filterProjects(items, { text: 'NEXT.JS', kind: 'all' }))).toEqual(['finpilot']);
    expect(slugs(filterProjects(items, { text: 'c++', kind: 'all' }))).toEqual(['my-hyprland']);
  });

  it('finds Vietnamese text typed without diacritics (review focus: "ung dung")', () => {
    expect(slugs(filterProjects(items, { text: 'ung dung', kind: 'all' }))).toEqual([
      'deadline-slayer',
    ]);
    expect(slugs(filterProjects(items, { text: 'hoc tap', kind: 'all' }))).toEqual([
      'deadline-slayer',
    ]);
  });

  it('finds unaccented words when the query has diacritics', () => {
    expect(slugs(filterProjects(items, { text: 'Ứng dụng', kind: 'all' }))).toEqual([
      'deadline-slayer',
    ]);
  });

  it('requires every word of the query to match (AND), in any order', () => {
    expect(slugs(filterProjects(items, { text: 'supabase next', kind: 'all' }))).toEqual([
      'finpilot',
    ]);
    expect(slugs(filterProjects(items, { text: 'next supabase', kind: 'all' }))).toEqual([
      'finpilot',
    ]);
    expect(filterProjects(items, { text: 'supabase python', kind: 'all' })).toEqual([]);
  });

  it('filters by kind and combines it with the text query', () => {
    expect(slugs(filterProjects(items, { text: '', kind: 'web-app' }))).toEqual([
      'finpilot',
      'deadline-slayer',
    ]);
    expect(slugs(filterProjects(items, { text: 'next', kind: 'web-app' }))).toEqual(['finpilot']);
    expect(filterProjects(items, { text: 'next', kind: 'linux' })).toEqual([]);
  });

  it('returns an empty list when nothing matches', () => {
    expect(filterProjects(items, { text: 'zzz', kind: 'all' })).toEqual([]);
  });

  it('searches only title, summary and stack: not the slug or other fields', () => {
    // "tool-check-tkb" is the slug and also the title; "slug" is only a property name.
    const withHidden = [
      { ...items[0], slug: 'hidden-slug-word', links: 'https://example.com/secret' },
    ];
    expect(filterProjects(withHidden, { text: 'hidden-slug-word', kind: 'all' })).toEqual([]);
    expect(filterProjects(withHidden, { text: 'secret', kind: 'all' })).toEqual([]);
  });

  describe('matches at the start of a word, not inside one', () => {
    const portfolio: Searchable & { slug: string } = {
      slug: 'billy-portfolio',
      title: 'Billy Portfolio',
      summary: 'Chính trang web này, chạy trên Astro và Hyprland.',
      stack: ['Astro', 'TypeScript', 'Tailwind CSS'],
      kind: 'web-app',
    };

    it('does not let short Vietnamese syllables hit the middle of English words', () => {
      // "ly" is inside "Billy", "tro" is inside "Astro", "tai" starts "Tailwind" but "tro" does not.
      expect(filterProjects([portfolio], { text: 'ly', kind: 'all' })).toEqual([]);
      expect(filterProjects([portfolio], { text: 'tro', kind: 'all' })).toEqual([]);
      expect(filterProjects([portfolio], { text: 'tro ly tai chinh', kind: 'all' })).toEqual([]);
    });

    it('finds a word from its first letters', () => {
      expect(filterProjects([portfolio], { text: 'type', kind: 'all' })).toHaveLength(1);
      expect(filterProjects([portfolio], { text: 'tail', kind: 'all' })).toHaveLength(1);
      expect(filterProjects([portfolio], { text: 'bil', kind: 'all' })).toHaveLength(1);
    });

    it('does not find a word from its middle or end', () => {
      expect(filterProjects([portfolio], { text: 'script', kind: 'all' })).toEqual([]);
      expect(filterProjects([portfolio], { text: 'wind', kind: 'all' })).toEqual([]);
    });

    it('treats punctuation as a word boundary', () => {
      const withDot = { ...portfolio, stack: ['Next.js'] };
      expect(filterProjects([withDot], { text: 'js', kind: 'all' })).toHaveLength(1);
      expect(filterProjects([withDot], { text: 'next.js', kind: 'all' })).toHaveLength(1);
    });

    it('still matches a word that appears later after an earlier mid-word hit', () => {
      // "ly" first occurs inside "Billy", but "ly" also starts the word "lý" later in the summary.
      const both = { ...portfolio, summary: 'Trợ lý cho dự án.' };
      expect(filterProjects([both], { text: 'ly', kind: 'all' })).toHaveLength(1);
    });
  });

  it('treats regex characters as plain text and never throws', () => {
    for (const text of ['(', '[a-', '.*', '\\', '+', '?', '$^']) {
      expect(() => filterProjects(items, { text, kind: 'all' })).not.toThrow();
    }
    expect(filterProjects(items, { text: '.*', kind: 'all' })).toEqual([]);
  });

  it('does not mutate or reorder the input', () => {
    const copy = [...items];
    filterProjects(items, { text: 'supabase', kind: 'all' });
    expect(items).toEqual(copy);
  });
});

// Review 1, M-7. The shareable address of a filtered view.
describe('buildFilterUrl', () => {
  const here = { pathname: '/projects/', hash: '' };

  it('is the plain path when nothing is filtered', () => {
    expect(buildFilterUrl(here, '', 'all')).toBe('/projects/');
    expect(buildFilterUrl(here, '   ', 'all')).toBe('/projects/');
  });

  it('carries the trimmed search text and the type', () => {
    expect(buildFilterUrl(here, '  python ', 'automation')).toBe(
      '/projects/?q=python&type=automation',
    );
    expect(buildFilterUrl(here, '', 'linux')).toBe('/projects/?type=linux');
  });

  it('encodes characters that would break the address, including Vietnamese', () => {
    expect(buildFilterUrl(here, 'a&b=c', 'all')).toBe('/projects/?q=a%26b%3Dc');
    expect(buildFilterUrl(here, 'ứng dụng', 'all')).toBe(
      `/projects/?q=${encodeURIComponent('ứng dụng').replace(/%20/g, '+')}`,
    );
  });

  it('keeps the #fragment the visitor arrived with', () => {
    expect(buildFilterUrl({ pathname: '/vi/projects/', hash: '#results' }, 'x', 'all')).toBe(
      '/vi/projects/?q=x#results',
    );
  });
});
