import { describe, expect, it } from 'vitest';
import { normalizeForSearch } from '../../../src/lib/search/normalize';

describe('normalizeForSearch', () => {
  it.each([
    ['Ứng dụng web', 'ung dung web'],
    ['ỨNG DỤNG', 'ung dung'],
    ['Đường đến Đại học Tôn Đức Thắng', 'duong den dai hoc ton duc thang'],
    ['trợ lý ra quyết định tài chính', 'tro ly ra quyet dinh tai chinh'],
    ['Liên Quân Mobile', 'lien quan mobile'],
    ['TypeScript', 'typescript'],
    ['Next.js', 'next.js'],
    ['C++', 'c++'],
  ])('turns %j into %j', (input, expected) => {
    expect(normalizeForSearch(input)).toBe(expected);
  });

  it('gives the same result for precomposed and decomposed Vietnamese letters', () => {
    const precomposed = 'ứng dụng'; // single code points
    const decomposed = 'u\u031bn\u0301g du\u0323ng'; // base letters plus combining marks
    expect(normalizeForSearch(precomposed)).toBe('ung dung');
    expect(normalizeForSearch(decomposed)).toBe('ung dung');
  });

  it('collapses whitespace and trims', () => {
    expect(normalizeForSearch('  hello \t\n  world  ')).toBe('hello world');
  });

  it('returns an empty string for empty or whitespace-only input', () => {
    expect(normalizeForSearch('')).toBe('');
    expect(normalizeForSearch('   ')).toBe('');
  });

  it('is idempotent', () => {
    const once = normalizeForSearch('Đại Học Tôn Đức Thắng');
    expect(normalizeForSearch(once)).toBe(once);
  });

  it('leaves non-Latin text intact instead of deleting it', () => {
    expect(normalizeForSearch('日本語')).toBe('日本語');
  });
});
