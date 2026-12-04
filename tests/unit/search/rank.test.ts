import { describe, expect, it } from 'vitest';
import { rankItems } from '../../../src/lib/search/rank';

interface Item {
  label: string;
  keywords?: string;
}

const fields = (item: Item) => [item.label, item.keywords ?? ''];
const labels = (items: Item[]) => items.map((item) => item.label);

describe('rankItems', () => {
  it('returns every item in the original order for an empty query', () => {
    const items = [{ label: 'B' }, { label: 'A' }, { label: 'C' }];
    expect(labels(rankItems(items, '', fields))).toEqual(['B', 'A', 'C']);
    expect(labels(rankItems(items, '   ', fields))).toEqual(['B', 'A', 'C']);
  });

  it('ranks a label that starts with the query above one that merely contains it', () => {
    const items = [
      { label: 'Developer Mode', keywords: 'terminal desktop' },
      { label: 'Open Terminal' },
      { label: 'Terminal settings' },
    ];
    expect(labels(rankItems(items, 'term', fields))).toEqual([
      'Terminal settings', // label starts with the query
      'Open Terminal', // query matches a word inside the label
      'Developer Mode', // matches only a keyword
    ]);
  });

  it('keeps the original order between equally ranked items', () => {
    const items = [{ label: 'Alpha tool' }, { label: 'Beta tool' }, { label: 'Gamma tool' }];
    expect(labels(rankItems(items, 'tool', fields))).toEqual([
      'Alpha tool',
      'Beta tool',
      'Gamma tool',
    ]);
  });

  it('matches several words in any order, across label and keywords', () => {
    const items = [
      { label: 'Open GitHub profile', keywords: 'code repositories' },
      { label: 'Open LeetCode profile', keywords: 'algorithms' },
    ];
    expect(labels(rankItems(items, 'profile code', fields))).toEqual(['Open GitHub profile']);
    expect(labels(rankItems(items, 'code profile', fields))).toEqual(['Open GitHub profile']);
  });

  it('matches at the start of a word only, so short syllables do not hit the middle of words', () => {
    const items = [{ label: 'Billy Portfolio', keywords: 'Astro Tailwind' }];
    expect(rankItems(items, 'ly', fields)).toEqual([]);
    expect(rankItems(items, 'tro', fields)).toEqual([]);
    expect(labels(rankItems(items, 'port', fields))).toEqual(['Billy Portfolio']);
  });

  it('finds Vietnamese text typed without diacritics and the reverse', () => {
    const items = [
      { label: 'Chuyển sang tiếng Anh', keywords: 'ngôn ngữ' },
      { label: 'Đường dẫn', keywords: '' },
    ];
    expect(labels(rankItems(items, 'chuyen sang', fields))).toEqual(['Chuyển sang tiếng Anh']);
    expect(labels(rankItems(items, 'ngon ngu', fields))).toEqual(['Chuyển sang tiếng Anh']);
    expect(labels(rankItems(items, 'Đường', fields))).toEqual(['Đường dẫn']);
    expect(labels(rankItems(items, 'duong', fields))).toEqual(['Đường dẫn']);
    expect(labels(rankItems(items, 'tiếng', fields))).toEqual(['Chuyển sang tiếng Anh']);
  });

  it('returns nothing when no item matches', () => {
    expect(rankItems([{ label: 'Alpha' }], 'zzz', fields)).toEqual([]);
  });

  it('treats regex characters as plain text and never throws', () => {
    const items = [{ label: 'C++ notes' }];
    for (const query of ['(', '[a-', '.*', '\\', '+', '?']) {
      expect(() => rankItems(items, query, fields)).not.toThrow();
    }
    expect(rankItems(items, '.*', fields)).toEqual([]);
  });

  it('accepts a single string as well as a list of fields', () => {
    const items = [{ label: 'Alpha' }, { label: 'Beta' }];
    expect(labels(rankItems(items, 'bet', (item) => item.label))).toEqual(['Beta']);
  });

  it('does not mutate or reorder the input', () => {
    const items = [{ label: 'Open Terminal' }, { label: 'Terminal settings' }];
    const copy = [...items];
    rankItems(items, 'term', fields);
    expect(items).toEqual(copy);
  });
});
