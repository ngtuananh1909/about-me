/**
 * "Did you mean …?" for a command that does not exist. Pure functions with no DOM.
 */

/** Words longer than this are never compared, so a pasted block cannot make the check slow. */
const MAX_WORD_LENGTH = 40;
/** The most edits a suggestion may be away from what was typed. */
const MAX_DISTANCE = 2;

/**
 * How many single-character edits turn one word into the other: insert, delete, replace, or swap
 * two neighbours (so "sl" is one edit from "ls"). Characters are counted as whole code points.
 */
export function editDistance(left: string, right: string): number {
  const a = Array.from(left);
  const b = Array.from(right);
  const rows = a.length + 1;
  const columns = b.length + 1;
  const grid: number[][] = Array.from({ length: rows }, (_, i) => {
    const row = new Array<number>(columns).fill(0);
    row[0] = i;
    return row;
  });
  for (let j = 0; j < columns; j += 1) grid[0]![j] = j;

  for (let i = 1; i < rows; i += 1) {
    for (let j = 1; j < columns; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let best = Math.min(
        grid[i - 1]![j]! + 1, // delete
        grid[i]![j - 1]! + 1, // insert
        grid[i - 1]![j - 1]! + cost, // replace
      );
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        best = Math.min(best, grid[i - 2]![j - 2]! + 1); // swap
      }
      grid[i]![j] = best;
    }
  }
  return grid[rows - 1]![columns - 1]!;
}

/**
 * The command that was probably meant, or null. A word may be at most two edits away, and a short
 * word fewer: half its length, rounded down, so "x" is not "ls" and "xy" is not "cd" but "sl" is.
 * The nearest command wins; among equals, the first in the list.
 */
export function suggestCommand(typed: string, names: readonly string[]): string | null {
  const word = typed.toLowerCase();
  const length = Array.from(word).length;
  if (length === 0 || length > MAX_WORD_LENGTH) return null;
  const allowed = Math.min(MAX_DISTANCE, Math.floor(length / 2));

  // Closest first. Among equals, a command that the typed word is the beginning of wins (a word
  // cut short is a likelier slip than a wrong first letter), then the earlier one in the list.
  let best: { name: string; distance: number; prefix: boolean } | null = null;
  for (const name of names) {
    const lower = name.toLowerCase();
    const distance = editDistance(word, lower);
    if (distance > allowed) continue;
    const prefix = lower.startsWith(word);
    const better =
      best === null ||
      distance < best.distance ||
      (distance === best.distance && prefix && !best.prefix);
    if (better) best = { name, distance, prefix };
  }
  return best?.name ?? null;
}
