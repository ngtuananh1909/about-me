/**
 * The everyday commands: help, whoami, pwd, ls, cd, cat, tree, clear, history, echo, date.
 * Each one only reads the virtual file system and returns lines of text.
 */
import { formatMessage, selectPlural } from '../../../i18n/format';
import {
  error,
  type CommandContext,
  type CommandResult,
  type OutputLine,
  type TerminalCommand,
} from '../registry';
import { completePath } from '../complete';
import { HOME, listNames, lookup, resolvePath, type VfsDir, type VfsNode } from '../vfs';

const none: CommandResult = { lines: [] };

function failure(
  ctx: CommandContext,
  key: keyof CommandContext['text']['fs'],
  values: Record<string, string>,
) {
  const message = ctx.text.fs[key];
  return error(formatMessage(typeof message === 'string' ? message : '', values));
}

/** An error for a path that does not exist, shown as the visitor typed it. */
const noSuchFile = (ctx: CommandContext, command: string, path: string) =>
  failure(ctx, 'noSuchFile', { command, path });

/** Split a command's arguments into options (`-l`) and operands. A lone `-` is an operand. */
function splitOptions(args: string[]): { options: string[]; operands: string[] } {
  const options: string[] = [];
  const operands: string[] = [];
  for (const arg of args) (arg.length > 1 && arg.startsWith('-') ? options : operands).push(arg);
  return { options, operands };
}

function nodeAt(
  ctx: CommandContext,
  cwd: string,
  typed: string,
): { node: VfsNode | null; path: string } {
  const path = resolvePath(cwd, typed);
  return { node: lookup(ctx.root, path), path };
}

/** What a folder holds, as names with a slash after each folder. */
function entryNames(dir: VfsDir): string[] {
  return listNames(dir).map((name) => (dir.children.get(name)!.kind === 'dir' ? `${name}/` : name));
}

const help: TerminalCommand = {
  name: 'help',
  summaryKey: 'help',
  complete: (partial, argIndex, ctx) =>
    argIndex === 0
      ? ctx.commands.map((command) => command.name).filter((name) => name.startsWith(partial))
      : [],
  run(args, ctx) {
    const { text, commands } = ctx;
    if (args.length > 0) {
      const found = commands.find((command) => command.name === args[0]);
      return found
        ? { lines: [{ text: `${found.name}  ${text.summaries[found.summaryKey]}` }] }
        : { lines: [error(formatMessage(text.help.noSuchCommand, { name: args[0]! }))] };
    }
    const width = Math.max(...commands.map((command) => command.name.length));
    return {
      lines: [
        { text: text.help.title },
        ...commands.map((command) => ({
          text: `  ${command.name.padEnd(width)}  ${text.summaries[command.summaryKey]}`,
        })),
        { text: '' },
        { text: text.help.hint, tone: 'muted' as const },
      ],
    };
  },
};

const whoami: TerminalCommand = {
  name: 'whoami',
  summaryKey: 'whoami',
  run(_args, ctx) {
    const { profile } = ctx;
    return {
      lines: [
        { text: `${profile.name} (${profile.nickname})` },
        { text: profile.roles.join(' · ') },
      ],
    };
  },
};

const pwd: TerminalCommand = {
  name: 'pwd',
  summaryKey: 'pwd',
  run: (_args, _ctx, state) => ({ lines: [{ text: state.cwd }] }),
};

const SUPPORTED_LS_OPTIONS = new Set(['a', 'l', '1']);

const ls: TerminalCommand = {
  name: 'ls',
  summaryKey: 'ls',
  complete: (partial, _index, ctx, state) => completePath(partial, ctx, state),
  run(args, ctx, state) {
    const { options, operands } = splitOptions(args);
    const unsupported = options.find((option) =>
      [...option.slice(1)].some((letter) => !SUPPORTED_LS_OPTIONS.has(letter)),
    );
    if (unsupported) {
      return { lines: [failure(ctx, 'unsupportedOption', { command: 'ls', option: unsupported })] };
    }
    const onePerLine = options.some((option) => option.includes('l') || option.includes('1'));

    const targets = operands.length > 0 ? operands : ['.'];
    const lines: OutputLine[] = [];
    targets.forEach((typed, index) => {
      const { node } = nodeAt(ctx, state.cwd, typed);
      if (!node) {
        lines.push(noSuchFile(ctx, 'ls', typed));
        return;
      }
      if (node.kind === 'file') {
        lines.push({ text: typed });
        return;
      }
      const names = entryNames(node);
      if (targets.length > 1) {
        if (lines.length > 0 && index > 0) lines.push({ text: '' });
        lines.push({ text: `${typed}:` });
      }
      if (names.length === 0) return;
      if (onePerLine) lines.push(...names.map((name) => ({ text: name })));
      else lines.push({ text: names.join('  ') });
    });
    return { lines };
  },
};

const cd: TerminalCommand = {
  name: 'cd',
  summaryKey: 'cd',
  complete: (partial, argIndex, ctx, state) =>
    argIndex === 0 ? completePath(partial, ctx, state, true) : [],
  run(args, ctx, state) {
    if (args.length > 1) return { lines: [failure(ctx, 'tooManyArguments', { command: 'cd' })] };
    const typed = args[0] ?? '~';
    const { node, path } = nodeAt(ctx, state.cwd, typed);
    if (!node) return { lines: [noSuchFile(ctx, 'cd', typed)] };
    if (node.kind !== 'dir') {
      return { lines: [failure(ctx, 'notDirectory', { command: 'cd', path: typed })] };
    }
    return { lines: [], cwd: path };
  },
};

const cat: TerminalCommand = {
  name: 'cat',
  summaryKey: 'cat',
  complete: (partial, _index, ctx, state) => completePath(partial, ctx, state),
  run(args, ctx, state) {
    const { options, operands } = splitOptions(args);
    if (options.length > 0) {
      return {
        lines: [failure(ctx, 'unsupportedOption', { command: 'cat', option: options[0]! })],
      };
    }
    if (operands.length === 0) {
      return { lines: [failure(ctx, 'missingOperand', { command: 'cat' })] };
    }
    const lines: OutputLine[] = [];
    for (const typed of operands) {
      const { node } = nodeAt(ctx, state.cwd, typed);
      if (!node) lines.push(noSuchFile(ctx, 'cat', typed));
      else if (node.kind === 'dir') {
        lines.push(failure(ctx, 'isDirectory', { command: 'cat', path: typed }));
      } else {
        // A file ends with a newline; that is the end of its last line, not another empty one.
        const body = node.content.endsWith('\n') ? node.content.slice(0, -1) : node.content;
        lines.push(...body.split('\n').map((text) => ({ text })));
      }
    }
    return { lines };
  },
};

/** A tree deeper than this is cut off. The real tree is four levels deep. */
const MAX_TREE_DEPTH = 16;

function drawTree(
  dir: VfsDir,
  prefix: string,
  depth: number,
  counts: { dirs: number; files: number },
) {
  const lines: OutputLine[] = [];
  const names = listNames(dir);
  names.forEach((name, index) => {
    const child = dir.children.get(name)!;
    const last = index === names.length - 1;
    lines.push({
      text: `${prefix}${last ? '└── ' : '├── '}${name}${child.kind === 'dir' ? '/' : ''}`,
    });
    if (child.kind === 'dir') {
      counts.dirs += 1;
      if (depth < MAX_TREE_DEPTH) {
        lines.push(...drawTree(child, `${prefix}${last ? '    ' : '│   '}`, depth + 1, counts));
      }
    } else {
      counts.files += 1;
    }
  });
  return lines;
}

const tree: TerminalCommand = {
  name: 'tree',
  summaryKey: 'tree',
  complete: (partial, argIndex, ctx, state) =>
    argIndex === 0 ? completePath(partial, ctx, state) : [],
  run(args, ctx, state) {
    if (args.length > 1) return { lines: [failure(ctx, 'tooManyArguments', { command: 'tree' })] };
    const typed = args[0] ?? '.';
    const { node } = nodeAt(ctx, state.cwd, typed);
    if (!node) return { lines: [noSuchFile(ctx, 'tree', typed)] };

    const counts = { dirs: 0, files: 0 };
    const body = node.kind === 'dir' ? drawTree(node, '', 1, counts) : [];
    const { fs } = ctx.text;
    const summary = [
      formatMessage(selectPlural(fs.treeFolders, counts.dirs), { count: counts.dirs }),
      formatMessage(selectPlural(fs.treeFiles, counts.files), { count: counts.files }),
    ].join(', ');
    return { lines: [{ text: typed }, ...body, { text: '' }, { text: summary }] };
  },
};

const clear: TerminalCommand = {
  name: 'clear',
  summaryKey: 'clear',
  run: () => ({ ...none, effect: { type: 'clear' } }),
};

const history: TerminalCommand = {
  name: 'history',
  summaryKey: 'history',
  run(_args, _ctx, state) {
    const width = String(state.history.length).length;
    return {
      lines: state.history.map((line, index) => ({
        text: `${String(index + 1).padStart(width)}  ${line}`,
      })),
    };
  },
};

const echo: TerminalCommand = {
  name: 'echo',
  summaryKey: 'echo',
  run: (args) => ({ lines: [{ text: args.join(' ') }] }),
};

const LOCALE_TAGS = { en: 'en-US', vi: 'vi-VN' } as const;

const date: TerminalCommand = {
  name: 'date',
  summaryKey: 'date',
  run(_args, ctx) {
    const formatted = new Intl.DateTimeFormat(LOCALE_TAGS[ctx.locale], {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
      timeZoneName: 'short',
      ...(ctx.timeZone ? { timeZone: ctx.timeZone } : {}),
    }).format(ctx.now());
    return { lines: [{ text: formatted }] };
  },
};

export const coreCommands: readonly TerminalCommand[] = [
  help,
  whoami,
  pwd,
  ls,
  cd,
  cat,
  tree,
  clear,
  history,
  echo,
  date,
];

export { HOME };
