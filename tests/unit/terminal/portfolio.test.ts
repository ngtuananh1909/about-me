import { describe, expect, it } from 'vitest';
import { portfolioCommands } from '../../../src/features/terminal/commands/portfolio';
import { completeInput } from '../../../src/features/terminal/complete';
import { NOW, makeContext, run, startState, texts } from './context';

describe('portfolio commands list', () => {
  it('exposes projects, skills, neofetch, open, exit, github and codeforces', () => {
    expect(portfolioCommands.map((c) => c.name)).toEqual([
      'projects',
      'skills',
      'neofetch',
      'open',
      'exit',
      'github',
      'codeforces',
    ]);
  });
});

describe('projects command', () => {
  it('lists all projects with their slug, title, kind and sample marker', () => {
    const out = texts(run('projects')).join('\n');
    expect(out).toContain('finpilot');
    expect(out).toContain('FinPilot');
    expect(out).toContain('Web app');
    expect(out).toContain('scrum');
    expect(out).toContain('smart5');
    expect(out).toContain('Sample');
  });

  it('works in Vietnamese', () => {
    const out = texts(run('projects', startState(), makeContext('vi'))).join('\n');
    expect(out).toContain('FinPilot');
    expect(out).toContain('Mẫu');
  });
});

describe('skills command', () => {
  it('lists skill categories and their skills', () => {
    const out = texts(run('skills')).join('\n');
    expect(out).toContain('Programming languages');
    expect(out).toContain('TypeScript, Python, C++');
    expect(out).toContain('Systems and DevOps');
    expect(out).toContain('Linux, Docker');
  });
});

describe('neofetch command', () => {
  it('prints verified setup, simulated host and session uptime without CPU or GPU', () => {
    const base = makeContext();
    const startedAt = new Date(NOW.getTime() - 65_000);
    const ctx = { ...base, startedAt };
    const out = texts(run('neofetch', startState(), ctx)).join('\n');
    expect(out).toContain('Arch Linux');
    expect(out).toContain('Hyprland');
    expect(out).toContain('Kitty');
    expect(out).toContain('zsh / fish');
    expect(out).toContain('VS Code');
    expect(out).toContain('web browser (simulated)');
    expect(out).toContain('1m 5s');
    expect(out.toLowerCase()).not.toContain('cpu');
    expect(out.toLowerCase()).not.toContain('gpu');
  });
});

describe('open command', () => {
  it('emits open-app for a known app id', () => {
    const outcome = run('open qr');
    expect(outcome.effect).toEqual({ type: 'open-app', appId: 'qr' });
  });

  it('emits navigate to the localized case study for a project slug', () => {
    const enOutcome = run('open scrum', startState(), makeContext('en'));
    expect(enOutcome.effect).toEqual({ type: 'navigate', href: '/projects/scrum/' });

    const viOutcome = run('open scrum', startState(), makeContext('vi'));
    expect(viOutcome.effect).toEqual({ type: 'navigate', href: '/vi/projects/scrum/' });
  });

  it('emits external navigate for github and leetcode', () => {
    const gh = run('open github');
    expect(gh.effect).toEqual({
      type: 'navigate',
      href: 'https://github.com/ngtuananh1909',
      external: true,
    });

    const lc = run('open leetcode');
    expect(lc.effect).toEqual({
      type: 'navigate',
      href: 'https://leetcode.com/u/ngtuananh1909/',
      external: true,
    });
  });

  it('prints help and valid targets when called with no target or an unknown target', () => {
    const missing = run('open');
    expect(missing.effect).toBeUndefined();
    expect(texts(missing).join('\n')).toContain('finpilot');
    expect(texts(missing).join('\n')).toContain('github');

    const unknown = run('open <script>alert(1)</script>');
    expect(unknown.effect).toBeUndefined();
    expect(unknown.lines[0]?.tone).toBe('error');
    expect(texts(unknown).join('\n')).toContain('scrum');
    expect(texts(unknown).join('\n')).toContain('qr');
  });

  it('completes app ids, project slugs, github and leetcode', () => {
    const ctx = makeContext();
    const state = startState();
    expect(completeInput('open fin', ctx, state).value).toBe('open finpilot ');
    expect(completeInput('open git', ctx, state).value).toBe('open github ');
    expect(completeInput('open q', ctx, state).value).toBe('open qr ');
  });
});

describe('exit command', () => {
  it('emits an exit effect', () => {
    const outcome = run('exit');
    expect(outcome.effect).toEqual({ type: 'exit' });
    expect(texts(outcome).length).toBeGreaterThan(0);
  });
});

describe('github and codeforces commands', () => {
  it('github prints repository count and URL', () => {
    const out = texts(run('github')).join('\n');
    expect(out).toContain('Public repositories: 2');
    expect(out).toContain('https://github.com/ngtuananh1909');
  });

  it('codeforces prints not configured and LeetCode link', () => {
    const out = texts(run('codeforces')).join('\n');
    expect(out).toContain('not configured');
    expect(out).toContain('leetcode.com');
  });
});
