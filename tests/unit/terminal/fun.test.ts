import { describe, expect, it } from 'vitest';
import { funCommands } from '../../../src/features/terminal/commands/fun';
import { makeContext, run, startState, texts } from './context';

describe('fun commands list', () => {
  it('exposes fortune, sudo and pacman', () => {
    expect(funCommands.map((c) => c.name)).toEqual(['fortune', 'sudo', 'pacman']);
  });
});

describe('fortune command', () => {
  it('returns a deterministic quote using ctx.random() in both languages', () => {
    const enFirst = texts(run('fortune', startState(), { ...makeContext('en'), random: () => 0 }));
    const enLast = texts(
      run('fortune', startState(), { ...makeContext('en'), random: () => 0.99 }),
    );
    expect(enFirst).toHaveLength(1);
    expect(enLast).toHaveLength(1);
    expect(enFirst[0]).not.toBe(enLast[0]);

    const viFirst = texts(run('fortune', startState(), { ...makeContext('vi'), random: () => 0 }));
    expect(viFirst).toHaveLength(1);
    expect(viFirst[0]).not.toBe(enFirst[0]);
  });
});

describe('sudo command', () => {
  it('prints a simulated sudoers warning', () => {
    const outcome = run('sudo rm -rf /');
    expect(outcome.lines[0]?.tone).toBe('error');
    expect(texts(outcome).join('\n').toLowerCase()).toContain('sudoers');
    expect(texts(outcome).join('\n').toLowerCase()).toContain('simulated');
  });
});

describe('pacman command', () => {
  it('prints simulated upgrade output for -Syu', () => {
    const enOut = texts(run('pacman -Syu', startState(), makeContext('en'))).join('\n');
    expect(enOut).toContain('(simulated)');

    const viOut = texts(run('pacman -Syu', startState(), makeContext('vi'))).join('\n');
    expect(viOut).toContain('(mô phỏng)');
  });

  it('rejects unsupported options or missing -Syu', () => {
    const bad = run('pacman -R bash');
    expect(bad.lines[0]?.tone).toBe('error');

    const empty = run('pacman');
    expect(empty.lines[0]?.tone).toBe('error');
  });
});
