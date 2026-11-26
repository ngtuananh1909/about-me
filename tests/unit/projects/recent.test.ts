import { describe, expect, it } from 'vitest';
import { pickRecentlyUpdated } from '../../../src/lib/projects/recent';

const project = (slug: string, updatedAt?: string) => ({ slug, updatedAt });

describe('pickRecentlyUpdated', () => {
  it('returns the newest projects first', () => {
    const result = pickRecentlyUpdated(
      [project('a', '2026-01-01'), project('b', '2026-06-01'), project('c', '2026-03-01')],
      2,
    );
    expect(result.map((item) => item.slug)).toEqual(['b', 'c']);
  });

  it('keeps the input order when dates tie, so featured order decides', () => {
    const result = pickRecentlyUpdated(
      [project('finpilot', '2026-11-24'), project('tkb', '2026-11-24'), project('x', '2026-11-24')],
      2,
    );
    expect(result.map((item) => item.slug)).toEqual(['finpilot', 'tkb']);
  });

  it('skips projects without a date instead of treating them as new or old', () => {
    const result = pickRecentlyUpdated([project('undated'), project('dated', '2026-01-01')], 5);
    expect(result.map((item) => item.slug)).toEqual(['dated']);
  });

  it('returns fewer items when fewer exist, and nothing for an empty list', () => {
    expect(pickRecentlyUpdated([project('a', '2026-01-01')], 3)).toHaveLength(1);
    expect(pickRecentlyUpdated([], 2)).toEqual([]);
  });

  it('returns nothing for a count of zero or less', () => {
    expect(pickRecentlyUpdated([project('a', '2026-01-01')], 0)).toEqual([]);
    expect(pickRecentlyUpdated([project('a', '2026-01-01')], -1)).toEqual([]);
  });

  it('does not reorder or mutate the input', () => {
    const input = [project('a', '2026-01-01'), project('b', '2026-06-01')];
    pickRecentlyUpdated(input, 2);
    expect(input.map((item) => item.slug)).toEqual(['a', 'b']);
  });
});
