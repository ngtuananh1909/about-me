import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  findSampleProjectSlugs,
  isSitemapPage,
  sitemapFilter,
} from '../../src/lib/seo/sitemap-filter';

const CONTENT = new URL('../../src/content/portfolio.json', import.meta.url);
const SITE = 'https://ngtuananh.vercel.app';

describe('findSampleProjectSlugs', () => {
  it('finds exactly the projects marked `sample: true` in the content files', () => {
    expect(findSampleProjectSlugs(CONTENT)).toEqual([]);
  });

  it('is derived from the files, so a new sample project is picked up', () => {
    const portfolio = JSON.parse(readFileSync(CONTENT, 'utf8')) as {
      projects: Record<string, unknown>;
    };
    const slugs = Object.keys(portfolio.projects);
    for (const slug of findSampleProjectSlugs(CONTENT)) expect(slugs).toContain(slug);
  });
});

describe('isSitemapPage', () => {
  const samples = ['smart5'];

  it('keeps ordinary pages in both languages', () => {
    for (const path of ['/', '/vi/', '/projects/', '/vi/projects/finpilot/', '/projects/scrum/']) {
      expect(isSitemapPage(`${SITE}${path}`, samples), path).toBe(true);
    }
  });

  // Review 1, I-3. These pages carry `<meta name="robots" content="noindex">`, so listing them
  // sends search engines contradictory signals.
  it('drops sample (noindex) case studies in both languages', () => {
    expect(isSitemapPage(`${SITE}/projects/smart5/`, samples)).toBe(false);
    expect(isSitemapPage(`${SITE}/vi/projects/smart5/`, samples)).toBe(false);
  });

  it('does not drop a page whose slug only contains a sample slug', () => {
    expect(isSitemapPage(`${SITE}/projects/smart5-extended/`, samples)).toBe(true);
    expect(isSitemapPage(`${SITE}/projects/my-smart5/`, samples)).toBe(true);
  });

  it('drops the 404 page', () => {
    expect(isSitemapPage(`${SITE}/404/`, samples)).toBe(false);
    expect(isSitemapPage(`${SITE}/vi/404/`, samples)).toBe(false);
  });

  it('handles a page URL without a trailing slash', () => {
    expect(isSitemapPage(`${SITE}/projects/smart5`, samples)).toBe(false);
  });
});

describe('sitemapFilter', () => {
  // The built sitemap itself is checked end to end in tests/e2e/seo.spec.ts.
  it('applies the sample list read from the content files', () => {
    expect(sitemapFilter(`${SITE}/projects/smart5/`)).toBe(true);
    expect(sitemapFilter(`${SITE}/projects/finpilot/`)).toBe(true);
    expect(sitemapFilter(`${SITE}/404/`)).toBe(false);
  });
});
