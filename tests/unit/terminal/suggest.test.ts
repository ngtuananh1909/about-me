import { describe, expect, it } from 'vitest';
import { editDistance, suggestCommand } from '../../../src/features/terminal/suggest';

describe('editDistance', () => {
  it.each([
    ['', '', 0],
    ['ls', 'ls', 0],
    ['ls', '', 2],
    ['', 'ls', 2],
    ['cat', 'cut', 1], // one letter changed
    ['ech', 'echo', 1], // one letter missing
    ['echoo', 'echo', 1], // one letter too many
    ['sl', 'ls', 1], // two neighbours swapped count once
    ['cta', 'cat', 1],
    ['hlep', 'help', 1],
    ['kitten', 'sitting', 3],
    ['abc', 'xyz', 3],
  ])('%j to %j is %i', (a, b, expected) => {
    expect(editDistance(a, b)).toBe(expected);
  });

  it('is symmetric', () => {
    for (const [a, b] of [
      ['history', 'histroy'],
      ['tree', 'three'],
      ['', 'abc'],
      ['pwd', 'cd'],
    ]) {
      expect(editDistance(a!, b!)).toBe(editDistance(b!, a!));
    }
  });

  it('counts an emoji or a Vietnamese letter as one character', () => {
    expect(editDistance('😀', '😁')).toBe(1);
    expect(editDistance('ứ', 'u')).toBe(1);
    expect(editDistance('ứng', 'ứng')).toBe(0);
  });
});

describe('suggestCommand', () => {
  const names = [
    'help',
    'whoami',
    'pwd',
    'ls',
    'cd',
    'cat',
    'tree',
    'clear',
    'history',
    'echo',
    'date',
  ];

  it.each([
    ['lss', 'ls'],
    ['sl', 'ls'],
    ['cta', 'cat'],
    ['hlep', 'help'],
    ['ech', 'echo'],
    ['histroy', 'history'],
    ['whoam', 'whoami'],
    ['claer', 'clear'],
    ['tre', 'tree'],
    ['dat', 'date'],
  ])('suggests %j for %j', (typed, expected) => {
    expect(suggestCommand(typed, names)).toBe(expected);
  });

  it('suggests the command when only the case is wrong', () => {
    expect(suggestCommand('LS', names)).toBe('ls');
    expect(suggestCommand('Help', names)).toBe('help');
  });

  // A word that is the start of a command was probably cut short, which is a likelier slip than a
  // different first letter. "dat" is one edit from both "cat" and "date"; it means "date".
  it('prefers the command a half-typed word is the start of, over an equal-distance neighbour', () => {
    expect(suggestCommand('dat', ['cat', 'date'])).toBe('date');
    expect(suggestCommand('dat', ['date', 'cat'])).toBe('date');
    expect(suggestCommand('hel', ['hex', 'help'])).toBe('help');
  });

  it('does not let a prefix beat a clearly closer command', () => {
    // "cat" is a prefix of "category" but it IS a command, so it is an exact match.
    expect(suggestCommand('cat', ['category', 'cat'])).toBe('cat');
    // "ech" is one edit from "echo" (a prefix) and three from "check".
    expect(suggestCommand('ech', ['check', 'echo'])).toBe('echo');
  });

  it('suggests nothing for something far from every command', () => {
    for (const typed of ['foo', 'zzzzzz', 'neofetch', 'sudo', 'rm', 'x']) {
      expect(suggestCommand(typed, names), typed).toBeNull();
    }
  });

  it('does not suggest an unrelated command for a very short word', () => {
    // "x" is two edits from "ls" and "cd", but that is not a typo, it is a different word.
    expect(suggestCommand('x', names)).toBeNull();
    expect(suggestCommand('xy', names)).toBeNull();
  });

  it('prefers the closest command, then the first in the list', () => {
    expect(suggestCommand('hel', ['hello', 'help'])).toBe('help'); // 1 edit against 2
    expect(suggestCommand('cat', ['cut', 'cat'])).toBe('cat'); // 0 edits against 1
    expect(suggestCommand('cot', ['cat', 'cut'])).toBe('cat'); // a tie: the first one wins
    expect(suggestCommand('cot', ['cut', 'cat'])).toBe('cut');
  });

  it('gives nothing when the list is empty or the word is empty', () => {
    expect(suggestCommand('ls', [])).toBeNull();
    expect(suggestCommand('', names)).toBeNull();
  });

  it('stays fast and silent for a very long word', () => {
    expect(suggestCommand('a'.repeat(500), names)).toBeNull();
  });
});
