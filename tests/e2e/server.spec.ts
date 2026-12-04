import { expect, test } from '@playwright/test';

test('e2e runs against a production build, not a dev server', async ({ page }) => {
  await page.goto('/');
  const html = await page.content();
  // A dev server injects Vite's client and serves images from /_image/?href=. A build does neither.
  expect(html).not.toContain('/@vite/client');
  expect(html).not.toContain('astro-dev-toolbar');
  expect(html).not.toMatch(/\/_image\/\?href=/);
});
