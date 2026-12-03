import { describe, expect, it } from 'vitest';
import {
  HOME,
  buildVirtualFs,
  listNames,
  lookup,
  pathBasename,
  resolvePath,
  type VfsNode,
} from '../../../src/features/terminal/vfs';
import { makeContent } from './fixtures';

const root = buildVirtualFs(makeContent());
const file = (path: string): string => {
  const node = lookup(root, path);
  if (node?.kind !== 'file') throw new Error(`${path} is not a file`);
  return node.content;
};
const names = (path: string) => {
  const node = lookup(root, path);
  if (node?.kind !== 'dir') throw new Error(`${path} is not a directory`);
  return listNames(node);
};

describe('resolvePath', () => {
  it('has the home directory at /home/billy', () => {
    expect(HOME).toBe('/home/billy');
  });

  it.each([
    [HOME, '', HOME],
    [HOME, '.', HOME],
    [HOME, 'projects', `${HOME}/projects`],
    [HOME, './projects', `${HOME}/projects`],
    [`${HOME}/projects`, '..', HOME],
    [`${HOME}/projects`, '../skills', `${HOME}/skills`],
    [HOME, '../..', '/'],
  ])('from %s, %j goes to %s', (cwd, target, expected) => {
    expect(resolvePath(cwd, target)).toBe(expected);
  });

  describe('the home shortcut', () => {
    it.each([
      ['~', HOME],
      ['~/', HOME],
      ['~/projects', `${HOME}/projects`],
      ['~/projects/../skills', `${HOME}/skills`],
    ])('%j is %s whatever the working directory', (target, expected) => {
      expect(resolvePath('/', target)).toBe(expected);
      expect(resolvePath(`${HOME}/skills`, target)).toBe(expected);
    });

    it('does not expand another user, which is a name like any other', () => {
      expect(resolvePath(HOME, '~root')).toBe(`${HOME}/~root`);
    });
  });

  describe('absolute paths', () => {
    it.each([
      ['/', '/'],
      ['/home', '/home'],
      ['/home/billy/projects', `${HOME}/projects`],
      ['//home///billy//projects', `${HOME}/projects`],
    ])('%j is %s', (target, expected) => {
      expect(resolvePath(`${HOME}/skills`, target)).toBe(expected);
    });
  });

  describe('trailing slashes', () => {
    it.each([
      ['projects/', `${HOME}/projects`],
      ['projects//', `${HOME}/projects`],
      ['/home/billy/', HOME],
      ['./', HOME],
    ])('%j is %s', (target, expected) => {
      expect(resolvePath(HOME, target)).toBe(expected);
    });
  });

  describe('going above the root', () => {
    it.each([
      ['/', '..', '/'],
      ['/', '../..', '/'],
      ['/', '../../../etc', '/etc'],
      [HOME, '../../../../..', '/'],
      ['/', '/..', '/'],
      ['/', '/../..', '/'],
    ])('from %s, %j stays at or below the root (%s)', (cwd, target, expected) => {
      expect(resolvePath(cwd, target)).toBe(expected);
    });
  });

  it('never returns a path with a dot segment, an empty segment or a trailing slash', () => {
    for (const target of ['a/./b', 'a//b/', '../a/..', '././.', '/a/b/../../c/', '~/..']) {
      const result = resolvePath(HOME, target);
      expect(result.startsWith('/')).toBe(true);
      expect(result === '/' || !result.endsWith('/')).toBe(true);
      expect(
        result
          .split('/')
          .slice(1)
          .filter((s) => s === '' || s === '.' || s === '..'),
      ).toEqual(result === '/' ? [''] : []);
    }
  });

  it('is idempotent on its own output', () => {
    for (const target of ['a/./b', '../x//y/', '~/p/../q', '/../a']) {
      const once = resolvePath(HOME, target);
      expect(resolvePath('/somewhere/else', once)).toBe(once);
    }
  });
});

describe('pathBasename', () => {
  it.each([
    ['/', '/'],
    ['/home/billy', 'billy'],
    ['/home/billy/projects/finpilot.md', 'finpilot.md'],
  ])('%s -> %s', (path, expected) => {
    expect(pathBasename(path)).toBe(expected);
  });
});

describe('the virtual file system', () => {
  it('has the home folder under /home', () => {
    expect(names('/')).toEqual(['home']);
    expect(names('/home')).toEqual(['billy']);
  });

  it('has exactly the files the plan lists, sorted without regard to case', () => {
    expect(names(HOME)).toEqual([
      'achievements.txt',
      'dotfiles',
      'projects',
      'README.md',
      'skills',
    ]);
  });

  it('has one Markdown file for each project', () => {
    expect(names(`${HOME}/projects`)).toEqual(['finpilot.md', 'scrum.md', 'smart5.md']);
  });

  it('has one text file for each skill category', () => {
    expect(names(`${HOME}/skills`)).toEqual(['languages.txt', 'systems-devops.txt']);
  });

  it('is read-only by construction: nodes are plain data and nothing in the module writes', () => {
    const again = buildVirtualFs(makeContent());
    expect(JSON.stringify(summary(again))).toBe(JSON.stringify(summary(root)));
  });

  describe('lookup', () => {
    it('finds the root, folders and files', () => {
      expect(lookup(root, '/')?.kind).toBe('dir');
      expect(lookup(root, HOME)?.kind).toBe('dir');
      expect(lookup(root, `${HOME}/README.md`)?.kind).toBe('file');
    });

    it.each(['/nope', `${HOME}/nope`, `${HOME}/projects/nope.md`, `${HOME}/README.md/inside`])(
      'finds nothing at %s',
      (path) => {
        expect(lookup(root, path)).toBeNull();
      },
    );

    it.each(['constructor', '__proto__', 'toString', 'hasOwnProperty', 'prototype', 'valueOf'])(
      'does not find %s through the prototype',
      (name) => {
        expect(lookup(root, `${HOME}/${name}`)).toBeNull();
        expect(lookup(root, `${HOME}/projects/${name}`)).toBeNull();
        expect(lookup(root, `/${name}`)).toBeNull();
      },
    );

    it('does not treat a file as a folder', () => {
      expect(lookup(root, `${HOME}/README.md/..`)).toBeNull();
    });
  });

  describe('README.md', () => {
    const readme = file(`${HOME}/README.md`);

    it('introduces the owner and gives the approved email and links', () => {
      expect(readme).toContain('Nguyen Tuan Anh (Billy)');
      expect(readme).toContain('Software Engineer');
      expect(readme).toContain('nta1909k7@gmail.com');
      expect(readme).not.toContain('mailto:');
      expect(readme).toContain('https://github.com/ngtuananh1909');
      expect(readme).toContain('https://leetcode.com/u/ngtuananh1909/');
    });

    it('never contains a phone number, the other email address, or an unlinked Codeforces profile', () => {
      expect(readme).not.toMatch(/tuananh190907/);
      expect(readme).not.toMatch(/\+?84[\s.-]?\d{3}[\s.-]?\d{3}/);
      expect(readme).not.toMatch(/codeforces/i);
    });

    it('says the terminal is read-only', () => {
      expect(readme).toContain('read-only');
    });
  });

  describe('project files', () => {
    it('describe a project from its data', () => {
      const text = file(`${HOME}/projects/finpilot.md`);
      expect(text).toContain('# FinPilot');
      expect(text).toContain('Personal-finance decision assistant for students.');
      expect(text).toContain('Type: Web app');
      expect(text).toContain('Stack: Next.js, Supabase, TypeScript');
      expect(text).toContain('Repository: https://github.com/ngtuananh1909/FinPilot');
    });

    it('leave out what a project does not have, with no empty labels', () => {
      const text = file(`${HOME}/projects/scrum.md`);
      expect(text).not.toMatch(/Repository:|Demo:|Status:/);
      expect(text).not.toMatch(/:\s*$/m);
    });

    it('label the private sample project as sample content and give it no repository link', () => {
      const text = file(`${HOME}/projects/smart5.md`);
      expect(text).toContain('Sample content');
      expect(text).toContain('Status: In development');
      expect(text).not.toContain('Repository:');
      expect(text).not.toMatch(/github\.com\/[^\s]*smart5/i);
    });

    it('do not label a real project as sample content', () => {
      expect(file(`${HOME}/projects/finpilot.md`)).not.toContain('Sample content');
    });
  });

  describe('skill files', () => {
    it('list the skills of a category', () => {
      const text = file(`${HOME}/skills/languages.txt`);
      expect(text).toContain('Programming languages');
      expect(text).toContain('TypeScript');
      expect(text).toContain('C++');
      expect(text).not.toMatch(/\d+\s?%/); // no proficiency numbers
    });
  });

  describe('dotfiles', () => {
    it('only points at the real repository and lists the verified setup, with no invented config files', () => {
      expect(names(`${HOME}/dotfiles`)).toEqual(['README.md', 'setup.txt']);
      expect(file(`${HOME}/dotfiles/README.md`)).toContain(
        'https://github.com/ngtuananh1909/My-Hyprland',
      );
      const setup = file(`${HOME}/dotfiles/setup.txt`);
      for (const value of ['Arch Linux', 'Hyprland', 'Kitty', 'zsh / fish', 'VS Code']) {
        expect(setup).toContain(value);
      }
      expect(setup).not.toMatch(/cpu|gpu|ram|memory/i);
    });
  });

  describe('achievements.txt', () => {
    it('lists the achievements with their year when there is one', () => {
      const text = file(`${HOME}/achievements.txt`);
      expect(text).toContain('2024');
      expect(text).toContain('Olympic bronze');
      expect(text).toContain('A hackathon entry');
    });
  });

  it('is written in Vietnamese for the Vietnamese terminal', () => {
    const vi = buildVirtualFs(makeContent('vi'));
    const node = lookup(vi, `${HOME}/dotfiles/README.md`);
    expect(node?.kind === 'file' && node.content).toContain('không phải ở đây');
  });

  it('copes with content that has nothing in it', () => {
    const empty = makeContent();
    empty.projects = [];
    empty.skills = [];
    empty.achievements = [];
    const small = buildVirtualFs(empty);
    expect(lookup(small, `${HOME}/projects`)?.kind).toBe('dir');
    expect(lookup(small, `${HOME}/README.md`)?.kind).toBe('file');
  });

  it('refuses a project slug that would escape its folder', () => {
    const hostile = makeContent();
    hostile.projects = [{ ...hostile.projects[0]!, slug: '../../etc/passwd' }];
    expect(() => buildVirtualFs(hostile)).toThrow(/slug/i);
    hostile.projects = [{ ...hostile.projects[0]!, slug: 'a/b' }];
    expect(() => buildVirtualFs(hostile)).toThrow(/slug/i);
  });
});

function summary(node: VfsNode): unknown {
  return node.kind === 'file'
    ? { file: node.name, content: node.content }
    : { dir: node.name, children: [...node.children.values()].map(summary) };
}
