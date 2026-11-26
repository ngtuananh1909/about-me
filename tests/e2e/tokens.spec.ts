import { expect, test } from '@playwright/test';

test.describe('design tokens', () => {
  test('the page background follows the active theme class', async ({ page }) => {
    await page.goto('/');
    const background = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);

    // Stitch light surface #FAF8FF
    expect(await background()).toBe('rgb(250, 248, 255)');

    await page.evaluate(() => document.documentElement.classList.add('dark'));
    // Stitch dark surface #0D1322
    expect(await background()).toBe('rgb(13, 19, 34)');
  });

  test('primary buttons use the primary and on-primary roles', async ({ page }) => {
    await page.goto('/');
    const button = page.getByRole('link', { name: 'Explore Projects' });
    await expect(button).toHaveCSS('background-color', 'rgb(0, 98, 142)');
    await expect(button).toHaveCSS('color', 'rgb(255, 255, 255)');
  });

  test('external links open safely in a new tab and announce it', async ({ page }) => {
    await page.goto('/');
    const link = page.getByTestId('primitives').getByRole('link', { name: /GitHub/ });
    await expect(link).toHaveAttribute('target', '_blank');
    await expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    await expect(link.locator('.sr-only')).toHaveText('(opens in new tab)');
  });

  test('placeholders are labelled', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('[data-placeholder]')).toContainText(
      'Project screenshot coming soon',
    );
  });
});
