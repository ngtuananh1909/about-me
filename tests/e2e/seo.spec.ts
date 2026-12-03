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

test.describe('404, robots.txt, and metadata', () => {
  test('robots.txt allows crawling and points to sitemap-index.xml', async ({ request }) => {
    const res = await request.get('/robots.txt');
    expect(res.status()).toBe(200);
    const body = await res.text();
    expect(body).toContain('Allow: /');
    expect(body).toContain(`Sitemap: ${SITE}/sitemap-index.xml`);
  });

  test('404.html is bilingual, terminal-styled, noindex, and links to both homes', async ({
    page,
  }) => {
    await page.goto('/404.html');
    await expect(page.getByRole('heading', { level: 1 })).toContainText(
      'cd: no such file or directory',
    );
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/i);
    await expect(page.getByRole('link', { name: /Home \(EN\)/ })).toHaveAttribute('href', '/');
    await expect(page.getByRole('link', { name: /Trang chủ \(VI\)/ })).toHaveAttribute(
      'href',
      '/vi/',
    );
  });

  test('indexed pages have unique titles per locale, unique descriptions, canonical and hreflang', async ({
    page,
    request,
  }) => {
    const paths = await sitemapPaths(request);
    const enTitles = new Set<string>();
    const viTitles = new Set<string>();
    const descriptions = new Set<string>();

    for (const path of paths) {
      await page.goto(path);
      const title = await page.title();
      const description = await page.locator('meta[name="description"]').getAttribute('content');
      const canonical = await page.locator('link[rel="canonical"]').getAttribute('href');
      const alternates = await page.locator('link[rel="alternate"][hreflang]').count();

      expect(title.length).toBeGreaterThan(0);
      expect(description?.length ?? 0).toBeGreaterThan(0);
      expect(canonical).toBe(`${SITE}${path}`);
      expect(alternates).toBeGreaterThanOrEqual(2);
      if (path.startsWith('/vi/')) viTitles.add(title);
      else enTitles.add(title);
      descriptions.add(description!);
    }

    const viCount = paths.filter((p) => p.startsWith('/vi/')).length;
    expect(enTitles.size).toBe(paths.length - viCount);
    expect(viTitles.size).toBe(viCount);
    expect(descriptions.size).toBe(paths.length);
  });
});
