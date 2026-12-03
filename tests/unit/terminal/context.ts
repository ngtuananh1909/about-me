import { allCommands } from '../../../src/features/terminal/commands';
import type {
  CommandContext,
  ExecuteOutcome,
  TerminalState,
} from '../../../src/features/terminal/registry';
import { executeLine } from '../../../src/features/terminal/registry';
import { HOME, buildVirtualFs, type VfsDir } from '../../../src/features/terminal/vfs';
import { makeContent } from './fixtures';

/** A fixed moment, so the date command can be checked exactly: Thu 26 Nov 2026, 07:28:40 UTC. */
export const NOW = new Date(Date.UTC(2026, 10, 26, 7, 28, 40));

export function makeContext(locale: 'en' | 'vi' = 'en'): CommandContext {
  const content = makeContent(locale);
  return {
    root: buildVirtualFs(content),
    content,
    profile: {
      name: content.profile.name,
      nickname: content.profile.nickname,
      roles: content.profile.roles,
    },
    text: content.text,
    locale,
    commands: allCommands,
    now: () => NOW,
    startedAt: NOW,
    random: () => 0,
    timeZone: 'UTC',
  };
}

export const startState = (cwd: string = HOME): TerminalState => ({ cwd, history: [] });

/** Add an empty folder to a tree built for a test, and return it so more can go inside. */
export function addDir(parent: VfsDir, name: string): VfsDir {
  const dir: VfsDir = { kind: 'dir', name, children: new Map() };
  parent.children.set(name, dir);
  return dir;
}

/** Add a file to a tree built for a test. */
export function addFile(parent: VfsDir, name: string, content = ''): void {
  parent.children.set(name, { kind: 'file', name, content });
}

/** Run one line, returning the outcome and the state to run the next line in. */
export function run(
  input: string,
  state: TerminalState = startState(),
  ctx: CommandContext = makeContext(),
): ExecuteOutcome {
  return executeLine(input, state, ctx);
}

/** Run several lines one after another, as a visitor would. */
export function runAll(lines: string[], ctx: CommandContext = makeContext()) {
  let state = startState();
  const outcomes: ExecuteOutcome[] = [];
  for (const line of lines) {
    const outcome = executeLine(line, state, ctx);
    outcomes.push(outcome);
    state = outcome.state;
  }
  return { outcomes, state };
}

/** The text of every line of an outcome. */
export const texts = (outcome: ExecuteOutcome): string[] => outcome.lines.map((line) => line.text);
