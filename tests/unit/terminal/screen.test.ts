import { describe, expect, it } from 'vitest';
import {
  MAX_SCREEN_LINES,
  appendEntries,
  type ScreenEntry,
} from '../../../src/features/terminal/screen';

const out = (id: number, text = `line ${id}`): ScreenEntry => ({ id, kind: 'output', text });

describe('appendEntries', () => {
  it('adds entries after the existing ones, in order', () => {
    const result = appendEntries([out(1)], [out(2), out(3)]);
    expect(result.map((entry) => entry.id)).toEqual([1, 2, 3]);
  });

  it('keeps everything while under the limit', () => {
    expect(appendEntries([], [out(1)])).toHaveLength(1);
  });

  it('has a limit of 500 lines', () => {
    expect(MAX_SCREEN_LINES).toBe(500);
  });

  it('keeps only the most recent lines once over the limit', () => {
    const existing = Array.from({ length: MAX_SCREEN_LINES }, (_, i) => out(i));
    const result = appendEntries(existing, [out(1000), out(1001)]);
    expect(result).toHaveLength(MAX_SCREEN_LINES);
    expect(result[0]!.id).toBe(2);
    expect(result.at(-1)!.id).toBe(1001);
  });

  it('copes with one batch larger than the limit', () => {
    const batch = Array.from({ length: MAX_SCREEN_LINES + 50 }, (_, i) => out(i));
    const result = appendEntries([out(-1)], batch);
    expect(result).toHaveLength(MAX_SCREEN_LINES);
    expect(result.at(-1)!.id).toBe(MAX_SCREEN_LINES + 49);
  });

  it('does not change the lists it was given', () => {
    const existing = Object.freeze([out(1)]) as ScreenEntry[];
    const added = Object.freeze([out(2)]) as ScreenEntry[];
    expect(() => appendEntries(existing, added)).not.toThrow();
    expect(existing).toHaveLength(1);
  });

  it('accepts a smaller limit for the caller that wants one', () => {
    expect(appendEntries([out(1), out(2)], [out(3)], 2).map((entry) => entry.id)).toEqual([2, 3]);
  });
});
