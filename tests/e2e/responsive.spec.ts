import { expect, test } from '@playwright/test';

const WIDTHS = [320, 375, 390, 768, 1024, 1280, 1440, 1920] as const;

test.describe('responsive sweep across breakpoints', () => {
  for (const path of ['/', '/vi/', '/projects/', '/tools/qr/'] as const) {
    for (const width of WIDTHS) {
      test(`${path} has no horizontal overflow and header controls fit at ${width}px`, async ({
        page,
      }) => {
        await page.setViewportSize({ width, height: 800 });
        await page.goto(path);

        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        );
        expect(overflow).toBeLessThanOrEqual(0);

        for (const control of await page.locator('header a:visible, header button:visible').all()) {
          const box = await control.boundingBox();
          expect(box).not.toBeNull();
          expect(box!.x).toBeGreaterThanOrEqual(0);
          expect(box!.x + box!.width).toBeLessThanOrEqual(width + 1);
        }
      });
    }
  }

  test('Vietnamese nav items stay on a single line at 1024px', async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 800 });
    await page.goto('/vi/');
    const heights = await page
      .locator('header nav a:visible')
      .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().height));
    expect(heights.length).toBeGreaterThan(0);
    for (const h of heights) {
      expect(h).toBeLessThanOrEqual(48);
    }
  });

  test('captures visual sweep screenshots for key routes and breakpoints', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');
    await page.screenshot({ path: 'test-results/visual/sweep-home-1280.png' });

    await page.goto('/404.html');
    await page.screenshot({ path: 'test-results/visual/sweep-404-1280.png' });

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/vi/');
    await page.screenshot({ path: 'test-results/visual/sweep-vi-home-390.png' });
  });
});
