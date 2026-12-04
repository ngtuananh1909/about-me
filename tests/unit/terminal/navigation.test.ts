import { describe, expect, it } from 'vitest';
import { navigateHistory } from '../../../src/features/terminal/history-nav';
import { promptFor } from '../../../src/features/terminal/prompt';
import { HOME } from '../../../src/features/terminal/vfs';

describe('promptFor', () => {
  it.each([
    [HOME, 'billy@arch:~$'],
    [`${HOME}/projects`, 'billy@arch:~/projects$'],
    [`${HOME}/projects/deep/er`, 'billy@arch:~/projects/deep/er$'],
    ['/', 'billy@arch:/$'],
    ['/home', 'billy@arch:/home$'],
    ['/home/billyx', 'billy@arch:/home/billyx$'], // a sibling that merely starts with the same letters
  ])('%s -> %s', (cwd, expected) => {
    expect(promptFor(cwd)).toBe(expected);
  });
});

describe('navigateHistory', () => {
  const history = ['ls', 'cd projects', 'cat finpilot.md'];
  const atEnd = { index: history.length, draft: '' };

  it('goes back one line at a time with up, remembering what was being typed', () => {
    const first = navigateHistory(history, atEnd, 'up', 'half typed')!;
    expect(first).toEqual({ index: 2, draft: 'half typed', value: 'cat finpilot.md' });
    const second = navigateHistory(history, first, 'up', first.value)!;
    expect(second).toEqual({ index: 1, draft: 'half typed', value: 'cd projects' });
    const third = navigateHistory(history, second, 'up', second.value)!;
    expect(third).toEqual({ index: 0, draft: 'half typed', value: 'ls' });
  });

  it('stops at the oldest line', () => {
    expect(navigateHistory(history, { index: 0, draft: 'x' }, 'up', 'ls')).toBeNull();
  });

  it('goes forward with down, and ends back on what was being typed', () => {
    const back = { index: 1, draft: 'half typed' };
    const next = navigateHistory(history, back, 'down', 'cd projects')!;
    expect(next).toEqual({ index: 2, draft: 'half typed', value: 'cat finpilot.md' });
    const last = navigateHistory(history, next, 'down', next.value)!;
    expect(last).toEqual({ index: 3, draft: 'half typed', value: 'half typed' });
  });

  it('does nothing for down when already on the new line', () => {
    expect(navigateHistory(history, atEnd, 'down', 'abc')).toBeNull();
  });

  it('does nothing for up when there is no history', () => {
    expect(navigateHistory([], { index: 0, draft: '' }, 'up', 'abc')).toBeNull();
  });

  it('does not take what is shown in an earlier line as the new draft', () => {
    const first = navigateHistory(history, atEnd, 'up', 'draft')!;
    const second = navigateHistory(history, first, 'up', 'edited recalled text')!;
    expect(second.draft).toBe('draft');
  });

  it('copes with a history that became shorter than the position (the oldest lines were dropped)', () => {
    const shorter = ['a', 'b'];
    const stale = { index: 7, draft: 'd' };
    const result = navigateHistory(shorter, stale, 'up', 'whatever')!;
    expect(result.index).toBe(1);
    expect(result.value).toBe('b');
    expect(navigateHistory(shorter, stale, 'down', 'whatever')).toBeNull();
  });

  it('never returns an index outside the history', () => {
    let cursor = atEnd;
    for (let step = 0; step < 20; step += 1) {
      const next = navigateHistory(history, cursor, 'up', '');
      if (next) cursor = next;
      expect(cursor.index).toBeGreaterThanOrEqual(0);
      expect(cursor.index).toBeLessThanOrEqual(history.length);
    }
  });
});
