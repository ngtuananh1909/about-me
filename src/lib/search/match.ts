import { normalizeForSearch } from './normalize';

const WORD_CHARACTER = /[\p{L}\p{N}]/u;

/** Split a query into normalised words. The query is plain text, never a pattern. */
export function parseQueryWords(text: string): string[] {
  return normalizeForSearch(text).split(' ').filter(Boolean);
}

/**
 * True when the word occurs where a word begins: at the start of the text or right after a
 * character that is not a letter or digit. Matching mid-word makes short unaccented Vietnamese
 * syllables hit unrelated English words ("ly" in "Billy", "tro" in "Astro").
 */
export function occursAtWordStart(haystack: string, word: string): boolean {
  let from = 0;
  for (;;) {
    const index = haystack.indexOf(word, from);
    if (index === -1) return false;
    if (index === 0 || !WORD_CHARACTER.test(haystack.slice(index - 1, index))) return true;
    from = index + 1;
  }
}

/** True when every query word starts a word in the haystack, in any order. No words matches all. */
export function matchesWords(haystack: string, words: readonly string[]): boolean {
  return words.every((word) => occursAtWordStart(haystack, word));
}
