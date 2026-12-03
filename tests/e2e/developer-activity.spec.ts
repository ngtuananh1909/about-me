import { expect, test } from '@playwright/test';

test.describe('homepage Developer Activity', () => {
  test('renders fixture snapshot with timestamp and zero console errors when api.github.com is blocked', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error' && !msg.text().includes('ERR_FAILED')) {
        errors.push(msg.text());
      }
    });
    page.on('pageerror', (err) => errors.push(err.message));

    await page.route('https://api.github.com/**', (route) => route.abort());
    await page.goto('/');

    const section = page.locator('[data-developer-activity]');
    await expect(section).toBeVisible();
    await expect(section.getByText('Fixture data')).toBeVisible();
    await expect(section.getByText('Last updated 2026-11-25')).toBeVisible();
    await expect(section.getByText('Codeforces profile not linked yet.')).toBeVisible();
    await expect(section.getByRole('link', { name: /LeetCode/i })).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('/data/stats.json serves valid snapshot JSON with no tokens', async ({ request }) => {
    const res = await request.get('/data/stats.json');
    expect(res.status()).toBe(200);
    const body = await res.text();
    expect(body).not.toMatch(/ghp_|github_pat_/);
    const json = JSON.parse(body) as { version: number; origin: string };
    expect(json.version).toBe(1);
    expect(json.origin).toBe('fixture');
  });
});
