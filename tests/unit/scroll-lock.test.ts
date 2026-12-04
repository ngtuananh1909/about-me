// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { lockScroll } from '../../src/lib/scroll-lock';

const html = () => document.documentElement.style;

afterEach(() => {
  html().overflow = '';
});

describe('lockScroll', () => {
  it('hides page scrolling and restores the previous value on release', () => {
    html().overflow = 'scroll';
    const release = lockScroll();
    expect(html().overflow).toBe('hidden');
    release();
    expect(html().overflow).toBe('scroll');
  });

  it('restores an empty value when there was none', () => {
    const release = lockScroll();
    release();
    expect(html().overflow).toBe('');
  });

  it('keeps the page locked until every holder has released (palette and viewer)', () => {
    const first = lockScroll();
    const second = lockScroll();
    first();
    expect(html().overflow).toBe('hidden');
    second();
    expect(html().overflow).toBe('');
  });

  it('ignores a second release from the same holder', () => {
    const outer = lockScroll();
    const inner = lockScroll();
    inner();
    inner(); // must not release the outer holder's lock
    expect(html().overflow).toBe('hidden');
    outer();
    expect(html().overflow).toBe('');
  });

  it('does not save the locked value as the value to restore', () => {
    const first = lockScroll();
    const second = lockScroll();
    second();
    first();
    expect(html().overflow).toBe('');
  });
});
