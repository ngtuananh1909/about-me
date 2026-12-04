/**
 * Decides which pages the sitemap lists. Used by astro.config.mjs at build time, so it reads
 * src/content/portfolio.json directly instead of going through Astro's content layer.
 *
 * A page marked `noindex` must not be listed: the two signals contradict each other. Case studies
 * of sample projects (`sample: true` in portfolio.json) are the noindex pages, in every language.
 */
import { readFileSync } from 'node:fs';

const PORTFOLIO_FILE = new URL('../../content/portfolio.json', import.meta.url);

/** Slugs of the projects whose entry in portfolio.json says `sample: true`. */
export function findSampleProjectSlugs(fileUrl: URL = PORTFOLIO_FILE): string[] {
  const data = JSON.parse(readFileSync(fileUrl, 'utf8')) as {
    projects?: Record<string, { sample?: unknown }>;
  };
  return Object.entries(data.projects ?? {})
    .filter(([, project]) => project?.sample === true)
    .map(([slug]) => slug)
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
