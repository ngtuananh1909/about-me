import { describe, expect, it } from 'vitest';
import { coreCommands } from '../../../src/features/terminal/commands/core';
import { MAX_INPUT_LENGTH } from '../../../src/features/terminal/parser';
import { HOME } from '../../../src/features/terminal/vfs';
import { en } from '../../../src/i18n/en';
import { vi as viDict } from '../../../src/i18n/vi';
import { NOW, addDir, addFile, makeContext, run, runAll, startState, texts } from './context';

const tones = (outcome: ReturnType<typeof run>) =>
  outcome.lines.map((line) => line.tone ?? 'normal');

describe('the command list', () => {
  it('has exactly the commands the plan names, in that order', () => {
    expect(coreCommands.map((command) => command.name)).toEqual([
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
    ]);
  });

  it('gives every command a summary in both languages', () => {
    for (const command of coreCommands) {
      expect(en.desktop.terminal.summaries[command.summaryKey], command.name).toBeTruthy();
      expect(viDict.desktop.terminal.summaries[command.summaryKey], command.name).toBeTruthy();
    }
  });

  it('has no duplicate names', () => {
    const names = coreCommands.map((command) => command.name);
    expect(new Set(names).size).toBe(names.length);
  });
});

describe('executeLine', () => {
  describe('empty and invalid lines', () => {
    it.each(['', '   ', '\t'])('does nothing for %j and keeps no history', (line) => {
      const outcome = run(line);
      expect(outcome.lines).toEqual([]);
      expect(outcome.state).toEqual(startState());
      expect(outcome.effect).toBeUndefined();
    });

    it('refuses a line over the limit with a message, and keeps it out of the history', () => {
      const outcome = run('x'.repeat(MAX_INPUT_LENGTH + 1));
      expect(texts(outcome)).toEqual([
        `zsh: command too long (the limit is ${MAX_INPUT_LENGTH} characters)`,
      ]);
      expect(tones(outcome)).toEqual(['error']);
      expect(outcome.state.history).toEqual([]);
    });

    it('refuses 10,000 characters the same way, without echoing them', () => {
      const outcome = run('y'.repeat(10_000));
      expect(texts(outcome).join('\n').length).toBeLessThan(200);
    });

    it('reports an unmatched quote', () => {
      expect(texts(run('echo "oops'))).toEqual(['zsh: unmatched "']);
      expect(texts(run("echo 'oops"))).toEqual(["zsh: unmatched '"]);
    });
  });

  describe('an unknown command', () => {
    it('says so, and suggests the nearest command', () => {
      const outcome = run('lss');
      expect(texts(outcome)).toEqual(['zsh: command not found: lss', 'zsh: did you mean "ls"?']);
      expect(tones(outcome)).toEqual(['error', 'muted']);
    });

    it('suggests for a swapped pair of letters', () => {
      expect(texts(run('sl'))[1]).toBe('zsh: did you mean "ls"?');
    });

    it('does not suggest anything for a word far from every command', () => {
      expect(texts(run('foobar'))).toEqual(['zsh: command not found: foobar']);
    });

    it('keeps the unknown command in the history, as a shell does', () => {
      expect(run('lss').state.history).toEqual(['lss']);
    });

    it.each(['__proto__', 'constructor', 'toString', 'hasOwnProperty'])(
      'finds no command called %s through the prototype',
      (name) => {
        expect(texts(run(name))[0]).toBe(`zsh: command not found: ${name}`);
      },
    );

    it('prints hostile text as it was typed, never as markup (the page shows it as text)', () => {
      const outcome = run('<img src=x onerror=alert(1)>');
      expect(texts(outcome)[0]).toBe('zsh: command not found: <img');
      expect(outcome.lines.every((line) => typeof line.text === 'string')).toBe(true);
    });

    it('shortens a very long unknown command in its message', () => {
      const name = 'z'.repeat(400);
      const message = texts(run(name))[0]!;
      expect(message.length).toBeLessThan(120);
      expect(message.endsWith('…')).toBe(true);
    });

    it('is case sensitive, as a shell is, but suggests the right case', () => {
      expect(texts(run('LS'))).toEqual(['zsh: command not found: LS', 'zsh: did you mean "ls"?']);
    });
  });

  describe('the history', () => {
    it('collects what was typed, in order', () => {
      const { state } = runAll(['ls', 'pwd', 'cd projects']);
      expect(state.history).toEqual(['ls', 'pwd', 'cd projects']);
    });

    it('does not repeat a line typed twice in a row', () => {
      expect(runAll(['ls', 'ls', 'ls']).state.history).toEqual(['ls']);
      expect(runAll(['ls', 'pwd', 'ls']).state.history).toEqual(['ls', 'pwd', 'ls']);
    });

    it('keeps only the last 200 lines', () => {
      const lines = Array.from({ length: 260 }, (_, i) => `echo ${i}`);
      const { state } = runAll(lines);
      expect(state.history).toHaveLength(200);
      expect(state.history[0]).toBe('echo 60');
      expect(state.history[199]).toBe('echo 259');
    });

    it('stores a line trimmed', () => {
      expect(run('   ls   ').state.history).toEqual(['ls']);
    });

    it('does not change the state it was given', () => {
      const before = startState();
      const frozen = Object.freeze({
        cwd: before.cwd,
        history: Object.freeze([...before.history]),
      });
      expect(() => run('ls', frozen as typeof before)).not.toThrow();
      expect(before.history).toEqual([]);
    });
  });
});

describe('help', () => {
  it('lists every command with its summary', () => {
    const lines = texts(run('help'));
    expect(lines[0]).toBe('Commands:');
    for (const command of coreCommands) {
      const summary = en.desktop.terminal.summaries[command.summaryKey];
      expect(
        lines.some((line) => line.includes(command.name) && line.includes(summary)),
        command.name,
      ).toBe(true);
    }
    expect(lines.at(-1)).toContain('Tab completes');
  });

  it('lines the summaries up in a column', () => {
    const lines = texts(run('help')).filter((line) => line.startsWith('  '));
    const columns = lines.map((line) => line.match(/^ {2}\S+ +/)![0].length);
    expect(new Set(columns).size).toBe(1);
  });

  it('describes one command', () => {
    expect(texts(run('help ls'))).toEqual(['ls  list files and folders']);
  });

  it('reports a command that does not exist', () => {
    const outcome = run('help nosuch');
    expect(texts(outcome)).toEqual(['help: no such command: nosuch']);
    expect(tones(outcome)).toEqual(['error']);
  });

  it('speaks Vietnamese in the Vietnamese terminal', () => {
    const lines = texts(run('help', startState(), makeContext('vi')));
    expect(lines[0]).toBe('Các lệnh:');
    expect(lines.some((line) => line.includes('xem danh sách này'))).toBe(true);
  });
});

describe('whoami', () => {
  it('names the owner and the roles', () => {
    expect(texts(run('whoami'))).toEqual([
      'Nguyen Tuan Anh (Billy)',
      'Software Engineer · Linux Enthusiast',
    ]);
  });
});

describe('pwd', () => {
  it('prints the working directory', () => {
    expect(texts(run('pwd'))).toEqual([HOME]);
    expect(texts(run('pwd', startState('/')))).toEqual(['/']);
    expect(texts(run('pwd', startState(`${HOME}/projects`)))).toEqual([`${HOME}/projects`]);
  });
});

describe('ls', () => {
  it('lists the working directory, with a slash after each folder', () => {
    expect(texts(run('ls'))).toEqual([
      'achievements.txt  dotfiles/  projects/  README.md  skills/',
    ]);
  });

  it('lists another directory by relative, absolute or home path', () => {
    const expected = ['finpilot.md  scrum.md  smart5.md'];
    expect(texts(run('ls projects'))).toEqual(expected);
    expect(texts(run('ls projects/'))).toEqual(expected);
    expect(texts(run(`ls ${HOME}/projects`))).toEqual(expected);
    expect(texts(run('ls ~/projects', startState('/')))).toEqual(expected);
  });

  it('lists the root and its parents', () => {
    expect(texts(run('ls /'))).toEqual(['home/']);
    expect(texts(run('ls ../..'))).toEqual(['billy/'.replace('billy/', 'home/')]);
  });

  it('prints the name of a file it is given', () => {
    expect(texts(run('ls README.md'))).toEqual(['README.md']);
  });

  it('puts a header over each directory when given several', () => {
    expect(texts(run('ls projects skills'))).toEqual([
      'projects:',
      'finpilot.md  scrum.md  smart5.md',
      '',
      'skills:',
      'languages.txt  systems-devops.txt',
    ]);
  });

  it('keeps going after a missing path, and marks the error line', () => {
    const outcome = run('ls nope projects');
    expect(texts(outcome)[0]).toBe(`ls: no such file or directory: nope`);
    expect(tones(outcome)[0]).toBe('error');
    expect(texts(outcome)).toContain('finpilot.md  scrum.md  smart5.md');
  });

  it('prints one name per line with -l or -1, and accepts -a (there are no hidden files)', () => {
    expect(texts(run('ls -1 projects'))).toEqual(['finpilot.md', 'scrum.md', 'smart5.md']);
    expect(texts(run('ls -l projects'))).toEqual(['finpilot.md', 'scrum.md', 'smart5.md']);
    expect(texts(run('ls -la projects'))).toEqual(['finpilot.md', 'scrum.md', 'smart5.md']);
    expect(texts(run('ls -a projects'))).toEqual(['finpilot.md  scrum.md  smart5.md']);
  });

  it('says plainly when an option is not supported', () => {
    const outcome = run('ls -z');
    expect(texts(outcome)).toEqual(['ls: unsupported option: -z']);
    expect(tones(outcome)).toEqual(['error']);
  });

  it('lists nothing for an empty directory without printing an empty line', () => {
    const ctx = makeContext();
    addDir(ctx.root, 'empty');
    expect(texts(run('ls /empty', startState(), ctx))).toEqual([]);
  });

  it('does not list through the prototype', () => {
    expect(texts(run('ls constructor'))[0]).toBe('ls: no such file or directory: constructor');
  });
});

describe('cd', () => {
  it('goes into a directory and changes where later commands run', () => {
    const { outcomes, state } = runAll(['cd projects', 'pwd', 'ls']);
    expect(state.cwd).toBe(`${HOME}/projects`);
    expect(texts(outcomes[1]!)).toEqual([`${HOME}/projects`]);
    expect(texts(outcomes[2]!)).toEqual(['finpilot.md  scrum.md  smart5.md']);
  });

  it('prints nothing when it works', () => {
    expect(run('cd projects').lines).toEqual([]);
  });

  it('goes home with no argument or ~', () => {
    expect(run('cd', startState('/')).state.cwd).toBe(HOME);
    expect(run('cd ~', startState('/')).state.cwd).toBe(HOME);
    expect(run('cd ~/skills', startState('/')).state.cwd).toBe(`${HOME}/skills`);
  });

  it('goes up with .. and never above the root', () => {
    expect(run('cd ..', startState(`${HOME}/projects`)).state.cwd).toBe(HOME);
    expect(run('cd ..').state.cwd).toBe('/home');
    expect(run('cd ../..').state.cwd).toBe('/');
    expect(run('cd ../../..').state.cwd).toBe('/');
    expect(run('cd ../../../../..').state.cwd).toBe('/');
    expect(run('cd /..', startState('/')).state.cwd).toBe('/');
  });

  it('accepts a trailing slash and extra dots', () => {
    expect(run('cd projects/').state.cwd).toBe(`${HOME}/projects`);
    expect(run('cd ./projects/../skills').state.cwd).toBe(`${HOME}/skills`);
  });

  it('refuses a missing path, leaving the directory where it was', () => {
    const outcome = run('cd nope');
    expect(texts(outcome)).toEqual(['cd: no such file or directory: nope']);
    expect(tones(outcome)).toEqual(['error']);
    expect(outcome.state.cwd).toBe(HOME);
  });

  it('refuses a file', () => {
    const outcome = run('cd README.md');
    expect(texts(outcome)).toEqual(['cd: not a directory: README.md']);
    expect(outcome.state.cwd).toBe(HOME);
  });

  it('refuses more than one argument', () => {
    const outcome = run('cd projects skills');
    expect(texts(outcome)).toEqual(['cd: too many arguments']);
    expect(outcome.state.cwd).toBe(HOME);
  });

  it.each(['constructor', '__proto__', 'toString'])(
    'cannot be sent into %s by the prototype',
    (name) => {
      const outcome = run(`cd ${name}`);
      expect(outcome.state.cwd).toBe(HOME);
      expect(tones(outcome)).toEqual(['error']);
    },
  );

  it('shows the missing path as the visitor typed it, not as resolved', () => {
    expect(texts(run('cd ~/nope'))[0]).toBe('cd: no such file or directory: ~/nope');
  });
});

describe('cat', () => {
  it('prints a file, line by line', () => {
    const lines = texts(run('cat projects/finpilot.md'));
    expect(lines[0]).toBe('# FinPilot');
    expect(lines).toContain('Personal-finance decision assistant for students.');
    expect(lines).toContain('Stack: Next.js, Supabase, TypeScript');
    expect(lines.at(-1)).not.toBe(''); // the trailing newline does not become a blank line
  });

  it('keeps the blank lines inside a file', () => {
    const lines = texts(run('cat README.md'));
    expect(lines).toContain('');
  });

  it('works from another directory with a relative path', () => {
    expect(texts(run('cat finpilot.md', startState(`${HOME}/projects`)))[0]).toBe('# FinPilot');
    expect(texts(run('cat ../README.md', startState(`${HOME}/projects`)))[0]).toContain(
      'Nguyen Tuan Anh',
    );
  });

  it('prints several files one after another', () => {
    const lines = texts(run('cat projects/scrum.md projects/smart5.md'));
    expect(lines).toContain('# Scrum');
    expect(lines).toContain('# Smart5');
  });

  it('reports a missing file and still prints the others', () => {
    const outcome = run('cat nope README.md');
    expect(texts(outcome)[0]).toBe('cat: no such file or directory: nope');
    expect(tones(outcome)[0]).toBe('error');
    expect(texts(outcome).some((line) => line.includes('Nguyen Tuan Anh'))).toBe(true);
  });

  it('refuses a directory', () => {
    expect(texts(run('cat projects'))).toEqual(['cat: projects: is a directory']);
  });

  it('asks for a file name when there is none', () => {
    const outcome = run('cat');
    expect(texts(outcome)).toEqual(['cat: missing file operand']);
    expect(tones(outcome)).toEqual(['error']);
  });

  it('does not open files through the prototype', () => {
    expect(texts(run('cat constructor'))).toEqual(['cat: no such file or directory: constructor']);
  });

  it('shows the Smart5 file as sample content with no repository link', () => {
    const text = texts(run('cat projects/smart5.md')).join('\n');
    expect(text).toContain('Sample content');
    expect(text).not.toContain('Repository:');
  });

  it('never prints a phone number, the other email address or a Codeforces profile from any file', () => {
    const files = ['README.md', 'achievements.txt', 'dotfiles/README.md', 'dotfiles/setup.txt'];
    for (const path of [
      'projects/finpilot.md',
      'projects/scrum.md',
      'projects/smart5.md',
      'skills/languages.txt',
      ...files,
    ]) {
      const text = texts(run(`cat ${path}`)).join('\n');
      expect(text, path).not.toMatch(/tuananh190907|codeforces/i);
      expect(text, path).not.toMatch(/\+?84[\s.-]?\d{3}[\s.-]?\d{3}/);
    }
  });
});

describe('tree', () => {
  it('draws the working directory as a tree and counts what is in it', () => {
    expect(texts(run('tree'))).toEqual([
      '.',
      '├── achievements.txt',
      '├── dotfiles/',
      '│   ├── README.md',
      '│   └── setup.txt',
      '├── projects/',
      '│   ├── finpilot.md',
      '│   ├── scrum.md',
      '│   └── smart5.md',
      '├── README.md',
      '└── skills/',
      '    ├── languages.txt',
      '    └── systems-devops.txt',
      '',
      '3 folders, 9 files',
    ]);
  });

  it('draws another directory, naming it as typed', () => {
    expect(texts(run('tree projects'))).toEqual([
      'projects',
      '├── finpilot.md',
      '├── scrum.md',
      '└── smart5.md',
      '',
      '0 folders, 3 files',
    ]);
  });

  it('uses the singular for one', () => {
    const ctx = makeContext();
    addFile(addDir(ctx.root, 'x'), 'a');
    expect(texts(run('tree /x', startState(), ctx)).at(-1)).toBe('0 folders, 1 file');
  });

  it('draws a single file as itself', () => {
    expect(texts(run('tree README.md'))).toEqual(['README.md', '', '0 folders, 0 files']);
  });

  it('refuses a missing path', () => {
    expect(texts(run('tree nope'))).toEqual(['tree: no such file or directory: nope']);
  });

  it('counts in Vietnamese', () => {
    expect(texts(run('tree projects', startState(), makeContext('vi'))).at(-1)).toBe(
      '0 thư mục, 3 tệp',
    );
  });

  it('does not loop on a deep tree: it stops at a sensible depth', () => {
    const ctx = makeContext();
    let node = addDir(ctx.root, 'deep');
    for (let depth = 0; depth < 40; depth += 1) node = addDir(node, `d${depth}`);
    const lines = texts(run('tree /deep', startState(), ctx));
    // The path name, then at most 16 levels of folders, a blank line and the summary.
    expect(lines.length).toBeLessThanOrEqual(1 + 17 + 2);
    expect(lines.length).toBeGreaterThan(10); // and it did draw a good part of it
    expect(lines.at(-1)).toMatch(/^\d+ folders, 0 files$/);
  });
});

describe('clear', () => {
  it('asks the screen to clear and prints nothing', () => {
    const outcome = run('clear');
    expect(outcome.lines).toEqual([]);
    expect(outcome.effect).toEqual({ type: 'clear' });
  });

  it('is still kept in the history', () => {
    expect(run('clear').state.history).toEqual(['clear']);
  });
});

describe('history', () => {
  it('numbers every line, including the history command itself', () => {
    const { outcomes } = runAll(['ls', 'pwd', 'history']);
    expect(texts(outcomes[2]!)).toEqual(['1  ls', '2  pwd', '3  history']);
  });

  it('right-aligns the numbers when there are ten or more', () => {
    const lines = texts(
      runAll([...Array.from({ length: 11 }, (_, i) => `echo ${i}`), 'history']).outcomes.at(-1)!,
    );
    expect(lines[0]).toBe(' 1  echo 0');
    expect(lines.at(-1)).toBe('12  history');
  });
});

describe('echo', () => {
  it('prints its arguments joined by single spaces', () => {
    expect(texts(run('echo hello   world'))).toEqual(['hello world']);
    expect(texts(run('echo "a   b"'))).toEqual(['a   b']);
  });

  it('prints an empty line for nothing', () => {
    expect(texts(run('echo'))).toEqual(['']);
  });

  it('prints shell syntax back as it was typed, because nothing is interpreted', () => {
    expect(texts(run('echo $HOME $(whoami) `id` > file | cat; rm -rf /'))).toEqual([
      '$HOME $(whoami) `id` > file | cat; rm -rf /',
    ]);
  });

  it('prints markup as plain text', () => {
    expect(texts(run('echo "<img src=x onerror=alert(1)>"'))).toEqual([
      '<img src=x onerror=alert(1)>',
    ]);
    expect(texts(run('echo <script>alert(1)</script>'))).toEqual(['<script>alert(1)</script>']);
  });

  it('prints Vietnamese and emoji unchanged', () => {
    expect(texts(run('echo Xin chào 😀'))).toEqual(['Xin chào 😀']);
  });
});

describe('date', () => {
  it('prints the moment the page gives it, with its zone', () => {
    const line = texts(run('date'))[0]!;
    expect(line).toContain('2026');
    expect(line).toContain('07:28:40');
    expect(line).toContain('Nov');
    expect(line).toContain('UTC');
    expect(NOW.getUTCFullYear()).toBe(2026);
  });

  it('uses the Vietnamese format in the Vietnamese terminal', () => {
    const line = texts(run('date', startState(), makeContext('vi')))[0]!;
    expect(line).toContain('07:28:40');
    expect(line).toMatch(/thg 11|tháng 11/);
  });

  it('is one line', () => {
    expect(texts(run('date'))).toHaveLength(1);
  });
});
