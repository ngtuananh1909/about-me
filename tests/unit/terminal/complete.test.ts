import { describe, expect, it } from 'vitest';
import { completeInput } from '../../../src/features/terminal/complete';
import { HOME, lookup, type VfsDir } from '../../../src/features/terminal/vfs';
import { addFile, makeContext, startState } from './context';

const ctx = makeContext();
const complete = (input: string, cwd: string = HOME, context = ctx) =>
  completeInput(input, context, startState(cwd));

describe('completing the command name', () => {
  it.each([
    ['he', 'help '],
    ['hi', 'history '],
    ['w', 'whoami '],
    ['pw', 'pwd '],
    ['ec', 'echo '],
    ['d', 'date '],
    ['t', 'tree '],
    ['ls', 'ls '],
  ])('%j becomes %j when only one command starts that way', (typed, expected) => {
    expect(complete(typed).value).toBe(expected);
  });

  it('lists the choices, in alphabetical order, when several commands start that way', () => {
    const result = complete('c');
    expect(result.candidates).toEqual(['cat', 'cd', 'clear', 'codeforces']);
    expect(result.value).toBe('c'); // nothing more is shared than what was typed
  });

  it('adds what the choices share', () => {
    const result = complete('hi');
    expect(result.value).toBe('history ');
    const shared = completeInput('c', makeContext(), startState());
    expect(shared.value).toBe('c');
  });

  it.each(['', '   ', '\t'])('does nothing for an empty line %j', (typed) => {
    expect(complete(typed)).toEqual({ value: typed, candidates: [] });
  });

  it('does nothing when no command starts that way', () => {
    expect(complete('xyz')).toEqual({ value: 'xyz', candidates: [] });
  });

  it('is case sensitive for commands, as a shell is', () => {
    expect(complete('LS')).toEqual({ value: 'LS', candidates: [] });
  });

  it('keeps leading spaces', () => {
    expect(complete('  he').value).toBe('  help ');
  });

  it.each(['constructor', '__proto__', 'toString'])(
    'offers nothing for %s (not a command)',
    (name) => {
      expect(complete(name.slice(0, 4)).candidates).toEqual([]);
    },
  );
});

describe('completing a path', () => {
  it('finishes a folder and adds a slash, not a space, so the next part can follow', () => {
    expect(complete('cd pro').value).toBe('cd projects/');
    expect(complete('ls sk').value).toBe('ls skills/');
    expect(complete('tree dot').value).toBe('tree dotfiles/');
  });

  it('finishes a file and adds a space', () => {
    expect(complete('cat projects/f').value).toBe('cat projects/finpilot.md ');
    expect(complete('cat achiev').value).toBe('cat achievements.txt ');
  });

  it('ignores the case of what was typed and uses the real name', () => {
    expect(complete('cd S').value).toBe('cd skills/');
    expect(complete('cat re').value).toBe('cat README.md ');
    expect(complete('cd pRo').value).toBe('cd projects/');
  });

  it('lists everything in the folder for an empty argument', () => {
    expect(complete('cat ').candidates).toEqual([
      'achievements.txt',
      'dotfiles/',
      'projects/',
      'README.md',
      'skills/',
    ]);
    expect(complete('cat ').value).toBe('cat ');
  });

  it('offers only folders to cd', () => {
    expect(complete('cd ').candidates).toEqual(['dotfiles/', 'projects/', 'skills/']);
    expect(complete('cd READ')).toEqual({ value: 'cd READ', candidates: [] });
  });

  it('shows just the last part of each choice, as a shell does', () => {
    expect(complete('cat projects/s').candidates).toEqual(['scrum.md', 'smart5.md']);
  });

  it('adds what the choices share, up to the point where they differ', () => {
    const custom = makeContext();
    const home = lookup(custom.root, HOME) as VfsDir;
    addFile(home, 'notes-a.txt');
    addFile(home, 'notes-b.txt');
    const result = complete('cat no', HOME, custom);
    expect(result.value).toBe('cat notes-');
    expect(result.candidates).toEqual(['notes-a.txt', 'notes-b.txt']);
  });

  it('does not make the text shorter when the choices share less than was typed', () => {
    expect(complete('cat projects/s').value).toBe('cat projects/s');
  });

  it('works from another directory, with .., ~ and absolute paths', () => {
    expect(complete('cat fin', `${HOME}/projects`).value).toBe('cat finpilot.md ');
    expect(complete('ls ../sk', `${HOME}/projects`).value).toBe('ls ../skills/');
    expect(complete('ls ~/pro', '/').value).toBe('ls ~/projects/');
    expect(complete('ls /ho').value).toBe('ls /home/');
    expect(complete('ls /home/b').value).toBe('ls /home/billy/');
  });

  it('completes a second file for cat', () => {
    expect(complete('cat README.md pro').value).toBe('cat README.md projects/');
  });

  it('does not complete a second path for cd, which takes one', () => {
    expect(complete('cd projects sk')).toEqual({ value: 'cd projects sk', candidates: [] });
  });

  it('offers nothing inside a folder that does not exist or in a file', () => {
    expect(complete('ls nope/x')).toEqual({ value: 'ls nope/x', candidates: [] });
    expect(complete('ls README.md/x')).toEqual({ value: 'ls README.md/x', candidates: [] });
  });

  it.each(['con', 'constructor/', '__pro', 'toStr'])(
    'finds nothing through the prototype for %j',
    (partial) => {
      expect(complete(`cat ${partial}`).candidates).toEqual([]);
    },
  );

  it('completes the same way in Vietnamese', () => {
    expect(complete('cd pro', HOME, makeContext('vi')).value).toBe('cd projects/');
  });
});

describe('completing the argument of help', () => {
  it('offers command names', () => {
    expect(complete('help he').value).toBe('help help ');
    expect(complete('help ').candidates).toContain('whoami');
    expect(complete('help ').candidates).toHaveLength(21);
  });

  it('offers nothing for a second argument', () => {
    expect(complete('help ls ec').candidates).toEqual([]);
  });
});

describe('what is left alone', () => {
  it('commands without a completion keep the line as it was', () => {
    for (const line of ['echo pro', 'pwd pro', 'whoami x', 'date x', 'clear x', 'history x']) {
      expect(complete(line)).toEqual({ value: line, candidates: [] });
    }
  });

  it('an unknown command keeps the line as it was', () => {
    expect(complete('foo pro')).toEqual({ value: 'foo pro', candidates: [] });
  });

  it.each([`cat "pro`, `cat 'a b`, 'cat pro\\', 'echo "x y" pro', `cat "projects/f`])(
    'a line with quotes or a backslash is left alone: %j',
    (line) => {
      expect(complete(line)).toEqual({ value: line, candidates: [] });
    },
  );

  it('a line that is too long is left alone', () => {
    const line = `cat ${'a'.repeat(600)}`;
    expect(complete(line)).toEqual({ value: line, candidates: [] });
  });

  it('does not change the context it was given', () => {
    const before = JSON.stringify([...(lookup(ctx.root, HOME) as VfsDir).children.keys()]);
    complete('cat ');
    complete('cd p');
    expect(JSON.stringify([...(lookup(ctx.root, HOME) as VfsDir).children.keys()])).toBe(before);
  });
});

describe('hostile input', () => {
  it('treats markup as text and finds nothing for it', () => {
    expect(complete('cat <img src=x onerror=alert(1)>').candidates).toEqual([]);
    expect(complete('<img').candidates).toEqual([]);
  });

  it('survives very long partial words quickly', () => {
    const started = Date.now();
    complete(`cat ${'p'.repeat(400)}`);
    expect(Date.now() - started).toBeLessThan(500);
  });
});
