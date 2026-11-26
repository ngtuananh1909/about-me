import type { PluralEntry } from './types';

/**
 * Fill {name} placeholders. Values are inserted as plain text; callers render the result as text,
 * never as markup. Unknown placeholders stay visible so a missing value is noticed.
 */
export function formatMessage(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    Object.hasOwn(values, name) ? String(values[name]) : match,
  );
}

export function selectPlural(entry: PluralEntry, count: number): string {
  return count === 1 ? entry.one : entry.other;
}
