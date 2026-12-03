import type { TerminalCommand } from '../registry';
import { coreCommands } from './core';
import { funCommands } from './fun';
import { portfolioCommands } from './portfolio';

export const allCommands: readonly TerminalCommand[] = [
  ...coreCommands,
  ...portfolioCommands,
  ...funCommands,
];
