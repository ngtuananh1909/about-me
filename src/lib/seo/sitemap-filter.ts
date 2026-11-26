/**
 * Decides which pages the sitemap lists. Used by astro.config.mjs at build time, so it reads the
 * content files directly instead of going through Astro's content layer.
 *
 * A page marked `noindex` must not be listed: the two signals contradict each other. Case studies
 * of sample projects (`sample: true` in their YAML) are the noindex pages, in every language.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { parse } from 'yaml';

const PROJECTS_DIR = new URL('../../content/projects/', import.meta.url);

/** Slugs of the projects whose content file says `sample: true`. */
export function findSampleProjectSlugs(directory: URL = PROJECTS_DIR): string[] {
  return readdirSync(directory)
    .filter((name) => name.endsWith('.yaml'))
    .filter((name) => {
      const data: unknown = parse(readFileSync(new URL(name, directory), 'utf8'));
      return (
        typeof data === 'object' && data !== null && (data as { sample?: unknown }).sample === true
      );
    })
    .map((name) => name.replace(/\.yaml$/, ''))
    .sort();
}

/** True when the page belongs in the sitemap. `page` is an absolute URL as Astro passes it. */
export function isSitemapPage(page: string, sampleSlugs: readonly string[]): boolean {
  const { pathname } = new URL(page);
  const segments = pathname.split('/').filter(Boolean);
  // Strip the language prefix so "/vi/projects/x/" and "/projects/x/" are judged the same way.
  if (segments[0] === 'vi') segments.shift();
  if (segments[0] === '404') return false;
  if (segments[0] === 'projects' && segments.length === 2 && sampleSlugs.includes(segments[1]!)) {
    return false;
  }
  return true;
}

const sampleSlugs = findSampleProjectSlugs();

/** The `filter` option for @astrojs/sitemap. */
export function sitemapFilter(page: string): boolean {
  return isSitemapPage(page, sampleSlugs);
}
