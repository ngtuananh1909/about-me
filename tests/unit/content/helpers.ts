import { readFileSync } from 'node:fs';
import path from 'node:path';

export const CONTENT_DIR = path.resolve('src/content');
export const PORTFOLIO_FILE = path.join(CONTENT_DIR, 'portfolio.json');

export function readPortfolio(): Record<string, unknown> {
  return JSON.parse(readFileSync(PORTFOLIO_FILE, 'utf8')) as Record<string, unknown>;
}

/** Keyed sections inside portfolio.json (skills, experience, ...) map entry id to entry data. */
export function readKeyed(fileName: string): Record<string, unknown> {
  const section = fileName.replace(/\.(yaml|json)$/, '');
  const data = readPortfolio()[section];
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error(`${section} in portfolio.json must be a mapping of id to entry`);
  }
  return data as Record<string, unknown>;
}

export interface ProjectFile {
  slug: string;
  file: string;
  data: Record<string, unknown>;
}

export function readProjectFiles(): ProjectFile[] {
  const projects = readPortfolio().projects;
  if (!projects || typeof projects !== 'object' || Array.isArray(projects)) return [];
  return Object.keys(projects as Record<string, unknown>)
    .sort()
    .map((slug) => ({
      slug,
      file: PORTFOLIO_FILE,
      data: (projects as Record<string, Record<string, unknown>>)[slug]!,
    }));
}

/** Resolve an image path from portfolio.json the way Astro's image() helper does. */
export function resolveImage(contentFile: string, relative: string): string {
  return path.resolve(path.dirname(contentFile), relative);
}

/** Collect every string in a value, for scanning content for forbidden text. */
export function collectStrings(value: unknown, into: string[] = []): string[] {
  if (typeof value === 'string') into.push(value);
  else if (Array.isArray(value)) value.forEach((item) => collectStrings(item, into));
  else if (value && typeof value === 'object') {
    Object.values(value).forEach((item) => collectStrings(item, into));
  }
  return into;
}
