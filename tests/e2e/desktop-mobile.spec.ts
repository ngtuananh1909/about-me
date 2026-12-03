import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { skipBoot } from './desktop-helpers';

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

test.describe('Mobile Developer Mode @mobile', () => {
  for (const width of [390, 320]) {
    test(`launcher, terminal, back navigation, Pro Mode and 44px targets at ${width}px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 800 });
      await skipBoot(page);
      await page.goto('/desktop/');

      await expect(page.locator('[data-mobile-desktop]')).toBeVisible();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);

      for (const control of await page
        .locator('[data-mobile-desktop] button, [data-mobile-desktop] a')
        .all()) {
        const box = await control.boundingBox();
        expect(box).not.toBeNull();
        expect(box!.height).toBeGreaterThanOrEqual(44);
        expect(box!.x).toBeGreaterThanOrEqual(0);
        expect(box!.x + box!.width).toBeLessThanOrEqual(width);
      }

      await page.getByRole('button', { name: 'Terminal' }).click();
      await expect(page.locator('[data-mobile-app="terminal"]')).toBeVisible();
      const input = page.getByRole('textbox', { name: 'Terminal command' });
      await input.fill('help');
      await page.keyboard.press('Enter');
      await expect(page.getByRole('log')).toContainText('Commands:');

      await page.getByRole('button', { name: '← Apps' }).click();
      await expect(page.locator('[data-mobile-desktop]')).toBeVisible();

      // Going back after "← Apps" must not reopen the app that was just closed.
      await page.goBack();
      await expect(page.locator('[data-mobile-app="terminal"]')).toHaveCount(0);

      await page.goto('/desktop/');
      await expect(page.locator('[data-mobile-desktop]')).toBeVisible();
      await page.getByRole('link', { name: 'Professional Mode' }).click();
      await expect(page).toHaveURL(/\/$/);
    });
  }

  for (const [name, path] of [
    ['English', '/desktop/'],
    ['Vietnamese', '/vi/desktop/'],
  ] as const) {
    for (const scheme of ['light', 'dark'] as const) {
      test(`${name} mobile launcher passes axe in ${scheme} theme`, async ({ page }) => {
        await page.setViewportSize({ width: 390, height: 844 });
        await page.emulateMedia({ colorScheme: scheme });
        await skipBoot(page);
        await page.goto(path);
        await expect(page.locator('[data-mobile-desktop]')).toBeVisible();
        const results = await new AxeBuilder({ page }).withTags(TAGS).analyze();
        expect(results.violations).toEqual([]);
      });
    }
  }
});
