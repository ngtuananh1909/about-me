import { expect, test, type APIRequestContext } from '@playwright/test';

const SITE = 'https://ngtuananh.vercel.app';
const NOINDEX = /<meta[^>]+name="robots"[^>]+content="[^"]*noindex/i;

async function sitemapPaths(request: APIRequestContext) {
  const response = await request.get('/sitemap-0.xml');
  expect(response.status()).toBe(200);
  const xml = await response.text();
  return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => new URL(match[1]!).pathname);
}

test.describe('sitemap', () => {
  test('lists the real pages in both languages and leaves out the 404 page', async ({
    request,
  }) => {
    const paths = await sitemapPaths(request);
    for (const path of ['/', '/vi/', '/projects/', '/vi/projects/', '/projects/finpilot/']) {
      expect(paths, path).toContain(path);
    }
    expect(paths.some((path) => path.includes('404'))).toBe(false);
    expect(paths.every((path) => path.endsWith('/'))).toBe(true);
  });

  // Review 1, I-3. A page marked noindex must not be submitted in the sitemap.
  test('lists no page that is marked noindex, and the sample pages really are noindex', async ({
    request,
  }) => {
    for (const path of ['/projects/smart5/', '/vi/projects/smart5/']) {
      const html = await (await request.get(path)).text();
      expect(html, `${path} should be noindex`).toMatch(NOINDEX);
    }

    const paths = await sitemapPaths(request);
    expect(paths.filter((path) => path.includes('smart5'))).toEqual([]);
    for (const path of paths) {
      const html = await (await request.get(path)).text();
      expect(html, `${path} is in the sitemap but marked noindex`).not.toMatch(NOINDEX);
    }
  });

  test('uses the production origin', async ({ request }) => {
    const xml = await (await request.get('/sitemap-0.xml')).text();
    const origins = new Set(
      [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]!).origin),
    );
    expect([...origins]).toEqual([SITE]);
  });
});
