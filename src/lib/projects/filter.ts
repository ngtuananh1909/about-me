import { normalizeForSearch } from '../search/normalize';

/** The only fields a project search looks at. Links, slugs and button text are never searched. */
export interface Searchable {
  title: string;
  summary: string;
  stack: readonly string[];
  kind: string;
}

export interface ProjectQuery {
  text: string;
  /** A project kind, or "all". */
  kind: string;
}

/** The normalised text a query is matched against. Built once per project at build time. */
export function searchableText(item: Searchable): string {
  return normalizeForSearch([item.title, item.summary, ...item.stack].join(' '));
}

/** Split a query into normalised words. The query is plain text, never a pattern. */
export function parseQueryWords(text: string): string[] {
  return normalizeForSearch(text).split(' ').filter(Boolean);
}

const WORD_CHARACTER = /[\p{L}\p{N}]/u;

/**
 * True when the word occurs where a word begins: at the start of the text or right after a
 * character that is not a letter or digit. Matching mid-word makes short unaccented Vietnamese
 * syllables hit unrelated English words ("ly" in "Billy", "tro" in "Astro").
 */
function occursAtWordStart(haystack: string, word: string): boolean {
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

export function matchesKind(itemKind: string, kind: string): boolean {
  return kind === 'all' || itemKind === kind;
}

/**
 * Keep the projects where every word of the query starts a word in the title, summary or stack
 * (any order, accents and case ignored), limited to one kind when a kind is chosen. Input order is
 * preserved.
 */
export function filterProjects<T extends Searchable>(
  items: readonly T[],
  { text, kind }: ProjectQuery,
): T[] {
  const words = parseQueryWords(text);
  return items.filter(
    (item) => matchesKind(item.kind, kind) && matchesWords(searchableText(item), words),
  );
}
