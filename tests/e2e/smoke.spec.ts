import { expect, test } from '@playwright/test';

test.describe('smoke', () => {
  test('English home renders with the right language and heading', async ({ page }) => {
    const response = await page.goto('/');
    expect(response?.status()).toBe(200);
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Nguyen Tuan Anh');
  });

  test('Vietnamese home renders with the right language', async ({ page }) => {
    const response = await page.goto('/vi/');
    expect(response?.status()).toBe(200);
    await expect(page.locator('html')).toHaveAttribute('lang', 'vi');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Nguyen Tuan Anh');
  });
});
