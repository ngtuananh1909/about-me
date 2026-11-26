import type { en } from './en';

type Widen<T> = T extends string ? string : { [Key in keyof T]: Widen<T[Key]> };

/** The shape both language files must satisfy: same keys, any string values. */
export type Dictionary = Widen<typeof en>;

/** A message with a singular and a general plural form. */
export interface PluralEntry {
  one: string;
  other: string;
}
