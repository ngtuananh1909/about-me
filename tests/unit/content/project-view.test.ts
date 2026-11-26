import { describe, expect, it } from 'vitest';
import {
  sortProjectViews,
  toProjectDetailView,
  toProjectView,
  type ProjectData,
} from '../../../src/lib/content/project-view';

function makeProject(overrides: Partial<ProjectData> = {}): ProjectData {
  return {
    title: 'Alpha',
    summary: { en: 'English summary', vi: 'Tóm tắt tiếng Việt' },
    kind: 'web-app',
    sample: false,
    stack: ['TypeScript'],
    links: {},
    sources: ['unit test'],
    ...overrides,
  };
}

describe('toProjectView', () => {
  it('picks the requested language for translatable text', () => {
    expect(toProjectView('alpha', makeProject(), 'en').summary).toBe('English summary');
    expect(toProjectView('alpha', makeProject(), 'vi').summary).toBe('Tóm tắt tiếng Việt');
  });

  it('exposes the slug, kind, stack and links', () => {
    const view = toProjectView(
      'alpha',
      makeProject({ links: { repo: 'https://github.com/ngtuananh1909/alpha' } }),
      'en',
    );
    expect(view).toMatchObject({
      slug: 'alpha',
      title: 'Alpha',
      kind: 'web-app',
      stack: ['TypeScript'],
      links: { repo: 'https://github.com/ngtuananh1909/alpha' },
      sample: false,
    });
  });

  it('only localizes cover alt text when a cover exists', () => {
    const withoutCover = toProjectView(
      'alpha',
      makeProject({ coverAlt: { en: 'Alt', vi: 'Mô tả' } }),
      'vi',
    );
    expect(withoutCover.coverAlt).toBeUndefined();
  });

  it('does not share mutable arrays with the source data', () => {
    const data = makeProject();
    const view = toProjectView('alpha', data, 'en');
    view.stack.push('mutated');
    expect(data.stack).toEqual(['TypeScript']);
  });
});

describe('toProjectDetailView related projects', () => {
  it('defaults to no related projects', () => {
    expect(toProjectDetailView('alpha', makeProject(), 'en').related).toEqual([]);
  });

  it('carries the related projects it is given', () => {
    const related = [toProjectView('beta', makeProject({ title: 'Beta' }), 'en')];
    expect(toProjectDetailView('alpha', makeProject(), 'en', related).related).toEqual(related);
  });
});

describe('toProjectDetailView', () => {
  it('normalises absent optional sections to undefined or empty lists', () => {
    const detail = toProjectDetailView('alpha', makeProject(), 'en');
    expect(detail.problem).toBeUndefined();
    expect(detail.contribution).toBeUndefined();
    expect(detail.architecture).toBeUndefined();
    expect(detail.approach).toEqual([]);
    expect(detail.decisions).toEqual([]);
    expect(detail.results).toEqual([]);
  });

  it('localizes provided sections', () => {
    const detail = toProjectDetailView(
      'alpha',
      makeProject({
        problem: { en: 'Problem', vi: 'Vấn đề' },
        approach: { en: ['One', 'Two'], vi: ['Một', 'Hai'] },
      }),
      'vi',
    );
    expect(detail.problem).toBe('Vấn đề');
    expect(detail.approach).toEqual(['Một', 'Hai']);
  });
});

describe('sortProjectViews', () => {
  const view = (slug: string, title: string, order?: number) =>
    toProjectView(
      slug,
      makeProject({
        title,
        featured: order ? { order, size: 'compact' } : undefined,
      }),
      'en',
    );

  it('puts featured projects first by order, then the rest alphabetically', () => {
    const sorted = sortProjectViews([
      view('zeta', 'Zeta'),
      view('second', 'Second', 2),
      view('beta', 'beta'),
      view('first', 'First', 1),
      view('alpha', 'Alpha'),
    ]);
    expect(sorted.map((item) => item.slug)).toEqual(['first', 'second', 'alpha', 'beta', 'zeta']);
  });

  it('does not reorder the input array', () => {
    const input = [view('b', 'B'), view('a', 'A')];
    sortProjectViews(input);
    expect(input.map((item) => item.slug)).toEqual(['b', 'a']);
  });
});
