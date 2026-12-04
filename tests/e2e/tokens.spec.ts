import { expect, test } from '@playwright/test';

test.describe('design tokens', () => {
  test('the page background follows the active theme class', async ({ page }) => {
    await page.goto('/');
    const background = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);

    // Editorial light surface #FFFFFF
    expect(await background()).toBe('rgb(255, 255, 255)');

    await page.evaluate(() => document.documentElement.classList.add('dark'));
    // Editorial dark navy surface #0F172A
    expect(await background()).toBe('rgb(15, 23, 42)');
  });

  test('primary buttons use the primary and on-primary roles', async ({ page }) => {
    await page.goto('/');
    const button = page.getByRole('link', { name: 'Explore Projects' });
    await expect(button).toHaveCSS('background-color', 'rgb(181, 43, 43)');
    await expect(button).toHaveCSS('color', 'rgb(255, 255, 255)');
  });

  test('external links open safely in a new tab and announce it', async ({ page }) => {
    await page.goto('/');
    const link = page.locator('#about').getByRole('link', { name: /GitHub/ });
    await expect(link).toHaveAttribute('target', '_blank');
    await expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    await expect(link.locator('.sr-only')).toHaveText('(opens in new tab)');
  });

  test('placeholders are labelled', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('[data-placeholder]').first()).toContainText(
      'Project screenshot coming soon',
    );
  });
});
