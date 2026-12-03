import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { skipBoot } from './desktop-helpers';

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

const workspace = (page: Page) => page.locator('main[data-workspace]');
const win = (page: Page, appId: string) => page.locator(`[data-window="${appId}"]`);
const appsButton = (page: Page) =>
  page.getByRole('banner').getByRole('button', { name: /^(Apps|Ứng dụng)$/ });
const search = (page: Page) => page.getByRole('combobox', { name: /^(Search apps|Tìm ứng dụng)$/ });
const palette = (page: Page) => page.getByRole('dialog', { name: /command palette|bảng lệnh/i });

async function open(page: Page, path = '/desktop/') {
  await skipBoot(page);
  await page.goto(path);
  await expect(workspace(page)).toBeVisible();
}

test.describe('the Apps launcher', () => {
  test('is the first control of the status bar and starts closed', async ({ page }) => {
    await open(page);
    const first = page.getByRole('banner').getByRole('button').first();
    await expect(first).toHaveAccessibleName('Apps');
    await expect(first).toHaveAttribute('aria-expanded', 'false');
    await expect(search(page)).toHaveCount(0);
  });

  test('opens with the search field focused and lists the apps', async ({ page }) => {
    await open(page);
    await appsButton(page).click();
    await expect(search(page)).toBeFocused();
    // The Welcome and terminal windows are open when the desktop starts, and the list says so.
    await expect(page.getByRole('option')).toHaveText([
      'Welcome (open)welcome.md',
      'Terminal (open)terminal',
      'Projectsprojects/',
      'Statsdev-stats',
      'My Setupmy-setup',
      'Hobbieshobbies',
      'QR Toolqr-gen',
    ]);
    await expect(appsButton(page)).toHaveAttribute('aria-expanded', 'true');
  });

  test('typing "qr" and pressing Enter opens the QR window in place', async ({ page }) => {
    await open(page);
    await appsButton(page).click();
    await search(page).fill('qr');
    await expect(page.getByRole('option')).toHaveCount(1);
    await page.keyboard.press('Enter');
    await expect(win(page, 'qr')).toBeVisible();
    await expect(win(page, 'qr')).toHaveAttribute('data-focused', 'true');
    await expect(page).toHaveURL(/\/desktop\/$/); // no navigation
    await expect(win(page, 'qr').getByLabel('Text or URL')).toBeFocused();
    await expect(search(page)).toHaveCount(0);
  });

  test('a click on an app opens it too', async ({ page }) => {
    await open(page);
    await appsButton(page).click();
    await page.getByRole('option', { name: /QR Tool/ }).click();
    await expect(win(page, 'qr')).toHaveAttribute('data-focused', 'true');
  });

  test('works with the keyboard alone, from the Apps button', async ({ page }) => {
    await open(page);
    await appsButton(page).focus();
    await page.keyboard.press('Enter');
    await expect(search(page)).toBeFocused();
    await page.keyboard.press('End');
    await page.keyboard.press('Enter');
    await expect(win(page, 'qr')).toHaveAttribute('data-focused', 'true');
  });

  test('Escape closes it and puts focus back on the Apps button', async ({ page }) => {
    await open(page);
    await appsButton(page).click();
    await page.keyboard.press('Escape');
    await expect(search(page)).toHaveCount(0);
    await expect(appsButton(page)).toBeFocused();
  });

  test('a click elsewhere closes it without opening anything', async ({ page }) => {
    await open(page);
    await appsButton(page).click();
    await page.mouse.click(700, 500);
    await expect(search(page)).toHaveCount(0);
    await expect(win(page, 'qr')).toHaveCount(0);
  });

  test('Tab leaves it and closes it', async ({ page }) => {
    await open(page);
    await appsButton(page).click();
    await page.keyboard.press('Tab');
    await expect(search(page)).toHaveCount(0);
  });

  test('finds apps typed without Vietnamese accents', async ({ page }) => {
    await open(page, '/vi/desktop/');
    await appsButton(page).click();
    await search(page).fill('ma qr');
    await expect(page.getByRole('option')).toHaveText(['Mã QRqr-gen']);
    await page.keyboard.press('Enter');
    await expect(win(page, 'qr')).toHaveAttribute('data-focused', 'true');
  });

  test('shows an empty state and does nothing for a search that matches nothing', async ({
    page,
  }) => {
    await open(page);
    await appsButton(page).click();
    await search(page).fill('zzzz');
    await expect(page.getByText('No apps match your search.')).toBeVisible();
    await page.keyboard.press('Enter');
    await expect(search(page)).toBeVisible();
    await expect(page.locator('[data-window]')).toHaveCount(2);
  });

  test('says which apps are open', async ({ page }) => {
    await open(page, '/desktop/?app=qr');
    await appsButton(page).click();
    await expect(page.getByRole('option', { name: /QR Tool \(open\)/ })).toBeVisible();
  });

  test('does not leave the window area or overflow the screen when the browser is narrow', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 640 });
    await open(page);
    await appsButton(page).click();
    const panel = (await page.locator('[data-launcher-panel]').boundingBox())!;
    expect(panel.x).toBeGreaterThanOrEqual(0);
    expect(panel.x + panel.width).toBeLessThanOrEqual(360);
  });
});

// Found in a screenshot: at 360px the Vietnamese "Ứng dụng" button was squeezed into two lines.
test.describe('the status bar on a narrow screen @mobile', () => {
  for (const [path, label] of [
    ['/desktop/', 'Apps'],
    ['/vi/desktop/', 'Ứng dụng'],
  ] as const) {
    // 640 and 700 are just above the width where the label hides, so it is shown and the bar is tight.
    for (const width of [700, 640, 360, 320]) {
      test(`${path} at ${width}px: the "${label}" button keeps its label on one line`, async ({
        page,
      }) => {
        await page.setViewportSize({ width, height: 640 });
        await open(page, path);
        const button = page.getByRole('banner').getByRole('button', { name: label });
        const lines = await button.evaluate((element) => {
          const range = document.createRange();
          range.selectNodeContents(element.querySelector('span')!);
          return range.getClientRects().length;
        });
        expect(lines).toBe(1);
        const box = (await button.boundingBox())!;
        expect(box.height).toBeLessThanOrEqual(40);
        expect(box.x).toBeGreaterThanOrEqual(0);
      });

      test(`${path} at ${width}px: every control of the status bar is inside the screen`, async ({
        page,
      }) => {
        await page.setViewportSize({ width, height: 640 });
        await open(page, path);
        for (const control of await page.getByRole('banner').locator('button, a').all()) {
          const box = (await control.boundingBox())!;
          expect(box.x).toBeGreaterThanOrEqual(0);
          expect(box.x + box.width).toBeLessThanOrEqual(width);
        }
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        );
        expect(overflow).toBeLessThanOrEqual(0);
      });
    }
  }
});

test.describe('the command palette on the desktop (Ctrl+K)', () => {
  test('opens over the windows from inside a window text field, and Escape returns there', async ({
    page,
  }) => {
    await open(page, '/desktop/?app=qr');
    const field = win(page, 'qr').getByLabel('Text or URL');
    await field.fill('half typed');
    await page.keyboard.press('Control+k');
    await expect(palette(page)).toBeVisible();
    await expect(page.getByRole('combobox', { name: /Search commands|Tìm lệnh/ })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(palette(page)).toBeHidden();
    await expect(field).toBeFocused();
    await expect(field).toHaveValue('half typed');
  });

  test('"Open QR Generator" raises the window that is already open, in place', async ({ page }) => {
    await open(page, '/desktop/?app=qr');
    await win(page, 'welcome').getByRole('button', { name: 'Minimize Welcome' }).click();
    await page.keyboard.press('Control+k');
    await page.getByRole('combobox').fill('open welcome');
    await page.keyboard.press('Enter');
    await expect(win(page, 'welcome')).toBeVisible();
    await expect(win(page, 'welcome')).toHaveAttribute('data-focused', 'true');
    await expect(page).toHaveURL(/\/desktop\/\?app=qr$/);
  });

  test('works while the launcher is open, and the launcher survives it', async ({ page }) => {
    await open(page);
    await appsButton(page).click();
    await expect(search(page)).toBeFocused();
    await page.keyboard.press('Control+k');
    await expect(palette(page)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(palette(page)).toBeHidden();
    await page.keyboard.press('Escape'); // closes the launcher
    await expect(search(page)).toHaveCount(0);
    await expect(appsButton(page)).toBeFocused();
  });
});

test.describe('accessibility', () => {
  for (const [name, path] of [
    ['English', '/desktop/'],
    ['Vietnamese', '/vi/desktop/'],
  ] as const) {
    for (const scheme of ['light', 'dark'] as const) {
      test(`the ${name} launcher has no axe violations in the ${scheme} theme, open and empty`, async ({
        page,
      }) => {
        await page.emulateMedia({ colorScheme: scheme });
        await open(page, path);
        await appsButton(page).click();
        await expect(search(page)).toBeFocused();
        const scan = async (state: string) => {
          const results = await new AxeBuilder({ page }).withTags(TAGS).analyze();
          expect(
            results.violations.map((violation) => ({
              state,
              id: violation.id,
              nodes: violation.nodes.slice(0, 3).map((node) => node.target.join(' ')),
            })),
          ).toEqual([]);
        };
        await scan('results');
        await search(page).fill('zzzz');
        await expect(page.locator('[data-launcher-panel] p').first()).toBeVisible();
        await scan('empty');
      });
    }
  }
});
