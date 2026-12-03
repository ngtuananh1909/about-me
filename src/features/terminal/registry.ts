/**
 * The terminal's command table and the one function that runs a line. Pure functions with no DOM:
 * a line goes in, lines of text and the new state come out. Nothing here evaluates, fetches or
 * writes anything; a command can only read the virtual file system.
 */
import type { Dictionary } from '../../i18n';
import { formatMessage } from '../../i18n/format';
import type { Locale } from '../../i18n/locales';
import type { AppId } from '../desktop/app-meta';
import { MAX_INPUT_LENGTH, parseCommandLine } from './parser';
import { suggestCommand } from './suggest';
import type { VfsContent, VfsDir } from './vfs';

export type TerminalText = Dictionary['desktop']['terminal'];
export type SummaryKey = keyof TerminalText['summaries'];

/** How a line of output is drawn. The text itself is always shown as text, never as markup. */
export type LineTone = 'normal' | 'muted' | 'error';

export interface OutputLine {
  text: string;
  tone?: LineTone;
}

/** Something the command asks the app around the terminal to do. */
export type TerminalEffect =
  | { type: 'clear' }
  | { type: 'open-app'; appId: AppId }
  | { type: 'navigate'; href: string; external?: boolean }
  | { type: 'exit' };

export interface TerminalState {
  cwd: string;
  /** Earlier lines, oldest first. */
  history: readonly string[];
}

/** What a command can see. The same for every command in a session. */
export interface CommandContext {
  root: VfsDir;
  content: VfsContent;
  profile: { name: string; nickname: string; roles: string[] };
  text: TerminalText;
  locale: Locale;
  commands: readonly TerminalCommand[];
  now: () => Date;
  startedAt: Date;
  random: () => number;
  /** An IANA time zone for the `date` command; the visitor's own when absent. */
  timeZone?: string;
}

export interface CommandResult {
  lines: OutputLine[];
  /** The new working directory, for `cd`. */
  cwd?: string;
  effect?: TerminalEffect;
}

export interface TerminalCommand {
  name: string;
  summaryKey: SummaryKey;
  run: (args: string[], ctx: CommandContext, state: TerminalState) => CommandResult;
  /**
   * Completions for the argument being typed: full replacements for it, for example `projects/`.
   * `argIndex` counts from zero after the command name.
   */
  complete?: (
    partial: string,
    argIndex: number,
    ctx: CommandContext,
    state: TerminalState,
  ) => string[];
}

export interface ExecuteOutcome {
  lines: OutputLine[];
  state: TerminalState;
  effect?: TerminalEffect;
}

/** How many earlier lines are kept. */
export const MAX_HISTORY = 200;
/** A command name longer than this is shortened when it is printed back in a message. */
const MAX_ECHOED_NAME = 60;

export const error = (text: string): OutputLine => ({ text, tone: 'error' });

function shorten(text: string, max: number): string {
  const characters = Array.from(text);
  return characters.length <= max ? text : `${characters.slice(0, max).join('')}…`;
}

/** Add a line to the history: skip a repeat of the last line, and keep only the most recent. */
function remember(history: readonly string[], line: string): string[] {
  const next = history[history.length - 1] === line ? [...history] : [...history, line];
  return next.length > MAX_HISTORY ? next.slice(next.length - MAX_HISTORY) : next;
}

/** Find a command by exact name. A list search, so no name can reach anything through a prototype. */
export function findCommand(
  commands: readonly TerminalCommand[],
  name: string,
): TerminalCommand | undefined {
  return commands.find((command) => command.name === name);
}

/**
 * Run one line typed by the visitor. An empty line does nothing. A line that is refused for being
 * too long is not kept in the history; every other line is, whether or not the command exists, as
 * a shell does. Returns the lines to print and the state to use next; the input state is not
 * changed.
 */
export function executeLine(
  input: string,
  state: TerminalState,
  ctx: CommandContext,
): ExecuteOutcome {
  const parsed = parseCommandLine(input);
  const { text } = ctx;

  if (parsed.kind === 'empty') return { lines: [], state };
  if (parsed.kind === 'error' && parsed.error === 'too-long') {
    return {
      lines: [error(formatMessage(text.errors.tooLong, { max: MAX_INPUT_LENGTH }))],
      state,
    };
  }

  const next: TerminalState = { cwd: state.cwd, history: remember(state.history, input.trim()) };

  if (parsed.kind === 'error') {
    return {
      lines: [error(formatMessage(text.errors.unterminatedQuote, { quote: parsed.quote }))],
      state: next,
    };
  }
  if (parsed.kind !== 'command') return { lines: [], state };

  const command = findCommand(ctx.commands, parsed.name);
  if (!command) {
    const suggestion = suggestCommand(
      parsed.name,
      ctx.commands.map((entry) => entry.name),
    );
    return {
      lines: [
        error(formatMessage(text.notFound, { name: shorten(parsed.name, MAX_ECHOED_NAME) })),
        ...(suggestion
          ? [{ text: formatMessage(text.didYouMean, { suggestion }), tone: 'muted' as const }]
          : []),
      ],
      state: next,
    };
  }

  const result = command.run(parsed.args, ctx, next);
  return {
    lines: result.lines,
    state: { cwd: result.cwd ?? next.cwd, history: next.history },
    ...(result.effect ? { effect: result.effect } : {}),
  };
}
