/**
 * Simulated Easter-egg commands: fortune, sudo, pacman.
 * All outputs are clearly marked simulated and never perform any real action.
 */
import { formatMessage } from '../../../i18n/format';
import { error, type TerminalCommand } from '../registry';

const fortune: TerminalCommand = {
  name: 'fortune',
  summaryKey: 'fortune',
  run(_args, ctx) {
    const quotes = ctx.text.fortunes;
    const raw = ctx.random();
    const bounded = Number.isFinite(raw) ? Math.min(0.999999, Math.max(0, raw)) : 0;
    const index = Math.floor(bounded * quotes.length);
    return { lines: [{ text: quotes[index] ?? quotes[0]! }] };
  },
};

const sudo: TerminalCommand = {
  name: 'sudo',
  summaryKey: 'sudo',
  run(_args, ctx) {
    return { lines: [error(ctx.text.sudo.denied)] };
  },
};

const pacman: TerminalCommand = {
  name: 'pacman',
  summaryKey: 'pacman',
  run(args, ctx) {
    const { text } = ctx;
    if (args.length === 0) {
      return { lines: [error(text.pacman.usage)] };
    }
    if (args.length === 1 && args[0] === '-Syu') {
      return {
        lines: [
          { text: text.pacman.syncing },
          { text: text.pacman.core, tone: 'muted' },
          { text: text.pacman.extra, tone: 'muted' },
          { text: text.pacman.done },
        ],
      };
    }
    const unsupported = args.find((arg) => arg !== '-Syu') ?? args[0]!;
    return {
      lines: [
        error(formatMessage(text.fs.unsupportedOption, { command: 'pacman', option: unsupported })),
        { text: text.pacman.usage, tone: 'muted' },
      ],
    };
  },
};

export const funCommands: readonly TerminalCommand[] = [fortune, sudo, pacman];
