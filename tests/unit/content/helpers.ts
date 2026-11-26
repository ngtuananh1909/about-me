import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { parse } from 'yaml';

export const CONTENT_DIR = path.resolve('src/content');

export function readYaml(file: string): unknown {
  return parse(readFileSync(file, 'utf8'));
}

/** Keyed YAML files (skills, experience, ...) map entry id to entry data. */
export function readKeyed(fileName: string): Record<string, unknown> {
  const data = readYaml(path.join(CONTENT_DIR, fileName));
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error(`${fileName} must be a mapping of id to entry`);
  }
  return data as Record<string, unknown>;
}

export interface ProjectFile {
  slug: string;
  file: string;
  data: Record<string, unknown>;
}

export function readProjectFiles(): ProjectFile[] {
  const dir = path.join(CONTENT_DIR, 'projects');
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((name) => name.endsWith('.yaml'))
    .sort()
    .map((name) => ({
      slug: name.replace(/\.yaml$/, ''),
      file: path.join(dir, name),
      data: readYaml(path.join(dir, name)) as Record<string, unknown>,
    }));
}

/** Resolve an image path from a YAML file the way Astro's image() helper does. */
export function resolveImage(yamlFile: string, relative: string): string {
  return path.resolve(path.dirname(yamlFile), relative);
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
