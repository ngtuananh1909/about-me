/**
 * Tab completion. Pure functions with no DOM.
 *
 * `completeInput` finishes the word at the end of the line: a command name for the first word, and
 * whatever the command offers for the others (paths, mostly). A single choice is completed; several
 * are listed, and whatever they share is added. A line with quotes or a backslash is left alone
 * rather than guessed at, and so is a line that is too long.
 */
import { MAX_INPUT_LENGTH } from './parser';
import { findCommand, type CommandContext, type TerminalState } from './registry';
import { listNames, lookup, resolvePath } from './vfs';

export interface Completion {
  /** The line after completing: the same line when there is nothing to add. */
  value: string;
  /** The choices to show when there are several, as names without the folders they are in. */
  candidates: string[];
}

const QUOTING = /["'\\]/;

function sorted(names: string[]): string[] {
  return [...names].sort((a, b) => {
    const left = a.toLowerCase();
    const right = b.toLowerCase();
    return left < right ? -1 : left > right ? 1 : a < b ? -1 : a > b ? 1 : 0;
  });
}

/** The longest start that all the words share, ignoring case. The first word's case is used. */
function commonPrefix(words: string[]): string {
  const [first = '', ...rest] = words;
  const characters = Array.from(first);
  let length = characters.length;
  for (const word of rest) {
    const other = Array.from(word);
    let shared = 0;
    while (
      shared < length &&
      shared < other.length &&
      characters[shared]!.toLowerCase() === other[shared]!.toLowerCase()
    ) {
      shared += 1;
    }
    length = shared;
  }
  return characters.slice(0, length).join('');
}

/** `projects/` stays `projects/`; `../projects/finpilot.md` becomes `finpilot.md`. */
function lastPart(path: string): string {
  return path.replace(/^.*\/(?=[^/]+\/?$)/, '');
}

/**
 * Paths that complete `partial`: whatever in the folder it names starts with the rest, ignoring
 * case. Each result replaces the whole word, with a slash after a folder. Used by the commands that
 * take paths. `foldersOnly` is for `cd`.
 */
export function completePath(
  partial: string,
  ctx: CommandContext,
  state: TerminalState,
  foldersOnly = false,
): string[] {
  if (partial === '~') return ['~/'];
  if (partial.startsWith('-')) return []; // an option, not a path
  const slash = partial.lastIndexOf('/');
  const folder = slash === -1 ? '' : partial.slice(0, slash + 1);
  const start = (slash === -1 ? partial : partial.slice(slash + 1)).toLowerCase();

  const node = lookup(ctx.root, resolvePath(state.cwd, folder === '' ? '.' : folder));
  if (node?.kind !== 'dir') return [];
  return listNames(node).flatMap((name) => {
    const child = node.children.get(name)!;
    if (!name.toLowerCase().startsWith(start)) return [];
    if (foldersOnly && child.kind !== 'dir') return [];
    return [`${folder}${name}${child.kind === 'dir' ? '/' : ''}`];
  });
}

const unchanged = (input: string): Completion => ({ value: input, candidates: [] });

/** Turn the choices for the word at `start` into the finished line. */
function finish(input: string, start: number, partial: string, choices: string[]): Completion {
  if (choices.length === 0) return unchanged(input);
  const before = input.slice(0, start);
  const candidates = choices.map(lastPart);

  if (choices.length === 1) {
    const only = choices[0]!;
    // A folder is followed by its contents, so no space; anything else ends the word.
    return { value: `${before}${only}${only.endsWith('/') ? '' : ' '}`, candidates };
  }
  const shared = commonPrefix(choices);
  const longer = Array.from(shared).length > Array.from(partial).length;
  return { value: longer ? `${before}${shared}` : input, candidates };
}

export function completeInput(
  input: string,
  ctx: CommandContext,
  state: TerminalState,
): Completion {
  if (input.length > MAX_INPUT_LENGTH || QUOTING.test(input) || input.trim() === '') {
    return unchanged(input);
  }

  const lead = /^\s*/.exec(input)![0];
  const words = input.slice(lead.length).split(/\s+/);
  // After a space, the word being typed is a new, empty one.
  const endsWithSpace = /\s$/.test(input);
  const finished = endsWithSpace ? words.filter((word) => word !== '') : words.slice(0, -1);
  const partial = endsWithSpace ? '' : words[words.length - 1]!;
  const start = input.length - partial.length;

  // The first word is a command name.
  if (finished.length === 0) {
    const names = sorted(
      ctx.commands.map((command) => command.name).filter((name) => name.startsWith(partial)),
    );
    return finish(input, start, partial, names);
  }

  const command = findCommand(ctx.commands, finished[0]!);
  if (!command?.complete) return unchanged(input);
  const choices = command.complete(partial, finished.length - 1, ctx, state);
  return finish(input, start, partial, choices);
}
