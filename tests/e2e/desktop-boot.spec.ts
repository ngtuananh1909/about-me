import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { BOOT_HOLD_MS, BOOT_LINE_COUNT, BOOT_LINE_DELAY_MS } from '../../src/features/desktop/boot';
import { BOOT_KEY } from './desktop-helpers';

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];
const FULL_BOOT = BOOT_LINE_COUNT * BOOT_LINE_DELAY_MS + BOOT_HOLD_MS;

const bootScreen = (page: Page) =>
  page.getByRole('dialog', { name: /^(Starting the desktop|Đang khởi động desktop)$/ });
const bootLines = (page: Page) => page.locator('[data-boot-line]');
const welcome = (page: Page) => page.locator('[data-window="welcome"]');
const terminal = (page: Page) => page.locator('[data-window="terminal"]');
const storedFlag = (page: Page) => page.evaluate((key) => localStorage.getItem(key), BOOT_KEY);

/**
 * A first visit with the page's clock held still, so the boot stays on screen until the test moves
 * the time on. Without it the boot would be gone before the test could look at it.
 */
async function firstVisit(page: Page, path = '/desktop/') {
  await page.clock.install({ time: new Date(2026, 10, 26, 7, 28, 0) });
  // `install` alone leaves the fake clock running at the real speed, so on a busy machine the boot
  // would end by itself while the test is still looking at it. Pausing freezes it until
  // `runFor`, which is what these tests rely on.
  await page.clock.pauseAt(new Date(2026, 10, 26, 7, 28, 1));
  await page.goto(path);
  await expect(bootScreen(page)).toBeVisible();
}

test.describe('on the first visit', () => {
  test('a boot screen covers the desktop, with simulated lines appearing one by one', async ({
    page,
  }) => {
    await firstVisit(page);
    await expect(bootLines(page)).toHaveCount(1);
    await expect(bootLines(page).first()).toHaveText(
      '[ OK ] Reached target Graphical Interface (simulated)',
    );
    await page.clock.runFor(BOOT_LINE_DELAY_MS * 2);
    await expect(bootLines(page)).toHaveCount(3);
    // The last line appears after four more steps and the boot ends a little later, so stop
    // between the two: running on would remove the boot and leave no lines to count.
    await page.clock.runFor(BOOT_LINE_DELAY_MS * (BOOT_LINE_COUNT - 3));
    await expect(bootLines(page)).toHaveCount(BOOT_LINE_COUNT);
    await expect(bootScreen(page)).toBeVisible();
    for (const text of await bootLines(page).allTextContents()) {
      expect(text).toMatch(/^\[ OK \] .+ \(simulated\)$/);
    }
  });

  test('keeps the desktop behind it out of reach until it ends', async ({ page }) => {
    await firstVisit(page);
    const blocked = await page.evaluate(() => {
      const root = document.querySelector('main[data-workspace]')!.parentElement!;
      const dockButton = document.querySelector<HTMLElement>('[data-dock-app="qr"]')!;
      const box = dockButton.getBoundingClientRect();
      const top = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
      return {
        inert: root.hasAttribute('inert'),
        coveredByBoot: top?.closest('[role="dialog"]') !== null,
        focusInsideDesktop: root.contains(document.activeElement),
      };
    });
    expect(blocked).toEqual({ inert: true, coveredByBoot: true, focusInsideDesktop: false });
  });

  test('puts keyboard focus on the Skip button at once', async ({ page }) => {
    await firstVisit(page);
    await expect(bootScreen(page).getByRole('button', { name: 'Skip' })).toBeFocused();
  });

  test('remembers the visit straight away, so leaving in the middle does not repeat it', async ({
    page,
  }) => {
    await firstVisit(page);
    expect(await storedFlag(page)).toBe('1');
  });

  test('ends by itself and leaves the desktop usable with the terminal focused', async ({
    page,
  }) => {
    await firstVisit(page);
    await page.clock.runFor(FULL_BOOT + 50);
    await expect(bootScreen(page)).toHaveCount(0);
    await expect(welcome(page)).toBeVisible();
    await expect(terminal(page)).toHaveAttribute('data-focused', 'true');
    await expect(page.locator('main[data-workspace]').locator('xpath=..')).not.toHaveAttribute(
      'inert',
    );
    expect(
      await terminal(page).evaluate((element) => element.contains(document.activeElement)),
    ).toBe(true);
  });

  test('is skipped by a key, and keyboard focus goes to the focused window', async ({ page }) => {
    await firstVisit(page);
    await page.keyboard.press('Space');
    await expect(bootScreen(page)).toHaveCount(0);
    expect(
      await terminal(page).evaluate((element) => element.contains(document.activeElement)),
    ).toBe(true);
  });

  test('is skipped by Escape', async ({ page }) => {
    await firstVisit(page);
    await page.keyboard.press('Escape');
    await expect(bootScreen(page)).toHaveCount(0);
  });

  test('is skipped by a click anywhere', async ({ page }) => {
    await firstVisit(page);
    await page.mouse.click(200, 300);
    await expect(bootScreen(page)).toHaveCount(0);
  });

  test('is skipped by the Skip button', async ({ page }) => {
    await firstVisit(page);
    await bootScreen(page).getByRole('button', { name: 'Skip' }).click();
    await expect(bootScreen(page)).toHaveCount(0);
  });

  test('a lone Shift key does not skip it', async ({ page }) => {
    await firstVisit(page);
    await page.keyboard.press('Shift');
    await expect(bootScreen(page)).toBeVisible();
  });

  test('comes back after a skip as a working desktop, not a frozen one', async ({ page }) => {
    await firstVisit(page);
    await page.keyboard.press('Enter');
    await expect(bootScreen(page)).toHaveCount(0);
    await page.locator('[data-dock-app="qr"]').click();
    await expect(page.locator('[data-window="qr"]')).toBeVisible();
  });

  test('speaks Vietnamese on the Vietnamese desktop', async ({ page }) => {
    await firstVisit(page, '/vi/desktop/');
    await expect(bootLines(page).first()).toHaveText(
      '[ OK ] Đã đạt mục tiêu Graphical Interface (mô phỏng)',
    );
    await expect(bootScreen(page).getByRole('button', { name: 'Bỏ qua' })).toBeVisible();
  });

  test('a deep link plays the boot too, and still opens its app afterwards', async ({ page }) => {
    await firstVisit(page, '/desktop/?app=qr');
    await page.keyboard.press('Escape');
    await expect(page.locator('[data-window="qr"]')).toHaveAttribute('data-focused', 'true');
  });
});

test.describe('on later visits', () => {
  test('a reload does not play the boot again', async ({ page }) => {
    await firstVisit(page);
    await page.keyboard.press('Escape');
    await expect(bootScreen(page)).toHaveCount(0);
    await page.reload();
    await expect(page.locator('main[data-workspace]')).toBeVisible();
    await expect(bootScreen(page)).toHaveCount(0);
  });

  test('the other language does not play it again either', async ({ page }) => {
    await firstVisit(page);
    await page.keyboard.press('Escape');
    await page.goto('/vi/desktop/');
    await expect(page.locator('main[data-workspace]')).toBeVisible();
    await expect(bootScreen(page)).toHaveCount(0);
  });

  test('a visitor who has seen it stays unbothered when the flag was saved earlier', async ({
    page,
  }) => {
    await page.addInitScript((key) => localStorage.setItem(key, '1'), BOOT_KEY);
    await page.goto('/desktop/');
    await expect(page.locator('main[data-workspace]')).toBeVisible();
    await expect(bootScreen(page)).toHaveCount(0);
  });

  test('blocked storage shows the boot and does not break the page', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, 'localStorage', {
        get() {
          throw new DOMException('blocked', 'SecurityError');
        },
      });
    });
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto('/desktop/');
    await expect(bootScreen(page)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(bootScreen(page)).toHaveCount(0);
    await expect(welcome(page)).toBeVisible();
    expect(errors).toEqual([]);
  });
});

test.describe('for a visitor who asks for reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });

  test('no boot plays, and the desktop is ready at once', async ({ page }) => {
    await page.goto('/desktop/');
    await expect(page.locator('main[data-workspace]')).toBeVisible();
    await expect(bootScreen(page)).toHaveCount(0);
    await expect(welcome(page)).toBeVisible();
    await expect(page.locator('main[data-workspace]').locator('xpath=..')).not.toHaveAttribute(
      'inert',
    );
  });

  test('the visit is still remembered', async ({ page }) => {
    await page.goto('/desktop/');
    await expect(page.locator('main[data-workspace]')).toBeVisible();
    expect(await storedFlag(page)).toBe('1');
  });
});

test.describe('accessibility', () => {
  for (const [name, path] of [
    ['English', '/desktop/'],
    ['Vietnamese', '/vi/desktop/'],
  ] as const) {
    for (const scheme of ['light', 'dark'] as const) {
      test(`the ${name} boot screen has no axe violations in the ${scheme} theme`, async ({
        page,
      }) => {
        await page.emulateMedia({ colorScheme: scheme });
        await firstVisit(page, path);
        await page.clock.runFor(BOOT_LINE_DELAY_MS); // two lines on screen, most of the boot left
        await expect(bootLines(page)).toHaveCount(2);
        // Axe schedules its own work with timers, which a frozen clock never fires, so the clock
        // runs again for the scan. About 1.4 seconds of boot remain, far more than the scan needs;
        // the check after it proves the boot was still up, so the scan cannot pass on an empty page.
        await page.clock.resume();
        const results = await new AxeBuilder({ page })
          .include('[role="dialog"]')
          .withTags(TAGS)
          .analyze();
        await expect(bootScreen(page), 'the boot ended during the scan').toBeVisible();
        expect(
          results.violations.map((violation) => ({
            id: violation.id,
            nodes: violation.nodes.slice(0, 3).map((node) => node.target.join(' ')),
          })),
        ).toEqual([]);
      });
    }
  }
});

test.describe('phones @mobile', () => {
  for (const width of [390, 320]) {
    test(`the boot fits at ${width}px, with a Skip button that is easy to hit`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 700 });
      await firstVisit(page);
      await page.clock.runFor(BOOT_LINE_DELAY_MS * BOOT_LINE_COUNT);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
      const skip = await bootScreen(page).getByRole('button', { name: 'Skip' }).boundingBox();
      expect(skip!.height).toBeGreaterThanOrEqual(44);
      expect(skip!.x).toBeGreaterThanOrEqual(0);
      expect(skip!.x + skip!.width).toBeLessThanOrEqual(width);
      // Every line fits inside the screen, including the long Vietnamese ones.
      for (const line of await bootLines(page).all()) {
        const box = (await line.boundingBox())!;
        expect(box.x + box.width).toBeLessThanOrEqual(width + 1);
      }
    });
  }

  test('a tap skips it', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 700 });
    await firstVisit(page);
    await page.mouse.click(120, 200);
    await expect(bootScreen(page)).toHaveCount(0);
  });
});
