import { matchesWords, parseQueryWords } from './match';
import { normalizeForSearch } from './normalize';

/** Fields to search. The first one is the item's label and decides the ranking tier. */
export type SearchFields<T> = (item: T) => string | readonly string[];

/**
 * Filter and order items for a query. Every query word must start a word somewhere in the item's
 * fields (accents and case ignored). Items whose label starts with the whole query come first,
 * then items whose label contains every word, then items matched through other fields. Items in
 * the same tier keep their original order. An empty query returns everything unchanged.
 */
export function rankItems<T>(items: readonly T[], query: string, fields: SearchFields<T>): T[] {
  const words = parseQueryWords(query);
  if (words.length === 0) return [...items];
  const phrase = words.join(' ');

  const ranked: Array<{ item: T; tier: number; index: number }> = [];
  items.forEach((item, index) => {
    const raw = fields(item);
    const list = typeof raw === 'string' ? [raw] : raw;
    const normalized = list.map(normalizeForSearch);
    if (!matchesWords(normalized.join(' '), words)) return;
    const label = normalized[0] ?? '';
    const tier = label.startsWith(phrase) ? 0 : matchesWords(label, words) ? 1 : 2;
    ranked.push({ item, tier, index });
  });

  return ranked.sort((a, b) => a.tier - b.tier || a.index - b.index).map((entry) => entry.item);
}
