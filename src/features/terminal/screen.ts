/**
 * What is on the terminal's screen. Pure functions with no DOM.
 */
import type { LineTone } from './registry';

/** One line of the screen: a typed line under its prompt, or a line of output. */
export type ScreenEntry =
  | { id: number; kind: 'input'; prompt: string; text: string }
  | { id: number; kind: 'output'; text: string; tone?: LineTone };

/** The most lines the screen keeps. A long session drops its oldest lines, not its speed. */
export const MAX_SCREEN_LINES = 500;

/** Add entries to the end, keeping only the most recent `limit`. The inputs are not changed. */
export function appendEntries(
  existing: readonly ScreenEntry[],
  added: readonly ScreenEntry[],
  limit: number = MAX_SCREEN_LINES,
): ScreenEntry[] {
  const all = [...existing, ...added];
  return all.length > limit ? all.slice(all.length - limit) : all;
}
