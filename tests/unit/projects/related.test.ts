import { describe, expect, it } from 'vitest';
import { getRelatedProjects, type RelatableProject } from '../../../src/lib/projects/related';

function project(
  slug: string,
  kind: string,
  stack: string[],
  order?: number,
): RelatableProject & { slug: string } {
  return { slug, title: slug, kind, stack, featured: order ? { order } : undefined };
}

const all = [
  project('finpilot', 'web-app', ['Next.js', 'React', 'TypeScript', 'Supabase'], 1),
  project('tkb', 'automation', ['Python', 'Docker'], 2),
  project('scrum', 'web-app', ['Next.js', 'TypeScript', 'Supabase'], 3),
  project('slayer', 'web-app', ['Next.js', 'React', 'TypeScript', 'Supabase', 'Tailwind CSS'], 4),
  project('form', 'automation', ['Python', 'Playwright'], 5),
  project('hypr', 'linux', ['Shell', 'Waybar'], 6),
  project('portfolio', 'web-app', ['Astro', 'React', 'TypeScript']),
  project('smart5', 'research', []),
];

const slugs = (items: Array<{ slug: string }>) => items.map((item) => item.slug);

describe('getRelatedProjects', () => {
  it('never includes the project itself', () => {
    for (const item of all) {
      expect(slugs(getRelatedProjects(all, item.slug))).not.toContain(item.slug);
    }
  });

  it('prefers projects of the same kind, then the most shared technologies', () => {
    // Same kind (web-app): slayer shares 4 technologies, scrum shares 3, portfolio shares 2.
    expect(slugs(getRelatedProjects(all, 'finpilot'))).toEqual(['slayer', 'scrum']);
  });

  it('breaks ties with the featured order, then the title', () => {
    // From "slayer": scrum shares 3 and finpilot shares 4, so finpilot first.
    expect(slugs(getRelatedProjects(all, 'slayer'))).toEqual(['finpilot', 'scrum']);
    // From "tkb": form is the only other automation project.
    expect(slugs(getRelatedProjects(all, 'tkb'))[0]).toBe('form');
  });

  it('returns at most the requested number, two by default', () => {
    expect(getRelatedProjects(all, 'finpilot')).toHaveLength(2);
    expect(getRelatedProjects(all, 'finpilot', 1)).toHaveLength(1);
    expect(getRelatedProjects(all, 'finpilot', 3)).toHaveLength(3);
    expect(getRelatedProjects(all, 'finpilot', 0)).toEqual([]);
    expect(getRelatedProjects(all, 'finpilot', -2)).toEqual([]);
  });

  it('falls back to shared technology when no project has the same kind', () => {
    const items = [
      project('a', 'linux', ['Shell', 'Python']),
      project('b', 'automation', ['Python']),
      project('c', 'web-app', ['Astro']),
    ];
    expect(slugs(getRelatedProjects(items, 'a'))).toEqual(['b']);
  });

  it('does not call unrelated projects related', () => {
    // smart5 is the only research project and lists no technology.
    expect(getRelatedProjects(all, 'smart5')).toEqual([]);
    // hypr (linux, Shell/Waybar) shares neither kind nor technology with anyone.
    expect(getRelatedProjects(all, 'hypr')).toEqual([]);
  });

  it('compares technologies ignoring case and spacing', () => {
    const items = [
      project('a', 'linux', ['TypeScript']),
      project('b', 'web-app', ['typescript ']),
      project('c', 'automation', ['Go']),
    ];
    expect(slugs(getRelatedProjects(items, 'a'))).toEqual(['b']);
  });

  it('is deterministic and independent of input order', () => {
    const forward = slugs(getRelatedProjects(all, 'finpilot'));
    const backward = slugs(getRelatedProjects([...all].reverse(), 'finpilot'));
    expect(backward).toEqual(forward);
    expect(slugs(getRelatedProjects(all, 'finpilot'))).toEqual(forward);
  });

  it('returns an empty list for an unknown slug and does not mutate the input', () => {
    const copy = [...all];
    expect(getRelatedProjects(all, 'does-not-exist')).toEqual([]);
    expect(all).toEqual(copy);
  });
});
