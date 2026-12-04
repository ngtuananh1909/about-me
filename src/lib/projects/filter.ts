import { matchesWords, parseQueryWords } from '../search/match';
import { normalizeForSearch } from '../search/normalize';

export { matchesWords, parseQueryWords };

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

export const QUERY_PARAM = 'q';
export const TYPE_PARAM = 'type';

/** The shareable address of a filtered view. Keeps the #fragment the visitor arrived with. */
export function buildFilterUrl(
  place: { pathname: string; hash: string },
  text: string,
  kind: string,
): string {
  const params = new URLSearchParams();
  const trimmed = text.trim();
  if (trimmed) params.set(QUERY_PARAM, trimmed);
  if (kind !== 'all') params.set(TYPE_PARAM, kind);
  const query = params.toString();
  return `${place.pathname}${query ? `?${query}` : ''}${place.hash}`;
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
