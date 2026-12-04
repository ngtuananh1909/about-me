import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { skipBoot } from './desktop-helpers';

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

test.describe('desktop apps (Projects, My Setup, Hobbies)', () => {
  test('/game.html redirects to /desktop/?app=hobbies with Hobbies focused', async ({ page }) => {
    await skipBoot(page);
    await page.goto('/game.html');
    await page.waitForURL(/\/desktop\/\?app=hobbies$/);
    const hobbiesWindow = page.locator('[data-window="hobbies"]');
    await expect(hobbiesWindow).toBeVisible();
    await expect(hobbiesWindow).toHaveAttribute('data-focused', 'true');
  });

  test('ProjectsApp filters projects including Smart5 under Research', async ({ page }) => {
    await skipBoot(page);
    await page.goto('/desktop/?app=projects');
    const win = page.locator('[data-window="projects"]');
    await expect(win).toBeVisible();
    await expect(win.getByRole('heading', { name: 'FinPilot' })).toBeVisible();
    await expect(win.getByRole('heading', { name: 'Smart5' })).toBeVisible();

    await win.getByRole('button', { name: 'Research' }).click();
    await expect(win.getByRole('heading', { name: 'FinPilot' })).toBeHidden();
    await expect(win.getByRole('heading', { name: 'Smart5' })).toBeVisible();
  });

  test('SetupApp and HobbiesApp show verified content and real desktop screenshot', async ({
    page,
  }) => {
    await skipBoot(page);
    await page.goto('/desktop/?app=setup');
    const setupWin = page.locator('[data-window="setup"]');
    await expect(setupWin.getByText('Arch Linux', { exact: true })).toBeVisible();
    await expect(
      setupWin.getByRole('img', { name: /Arch Linux and Hyprland desktop screenshot/i }),
    ).toBeVisible();

    await page.locator('[data-dock-app="hobbies"]').click();
    const hobbiesWin = page.locator('[data-window="hobbies"]');
    await expect(hobbiesWin.getByText('Genshin Impact')).toBeVisible();
    await expect(hobbiesWin.getByText('Wuthering Waves')).toBeVisible();
    await hobbiesWin.getByRole('button', { name: /Genshin Impact/i }).click();
    await expect(page.locator('dialog[open]')).toBeVisible();
  });

  for (const [name, base] of [
    ['English', '/desktop/'],
    ['Vietnamese', '/vi/desktop/'],
  ] as const) {
    for (const scheme of ['light', 'dark'] as const) {
      test(`${name} Projects/Setup/Hobbies pass axe in ${scheme} theme`, async ({ page }) => {
        await page.emulateMedia({ colorScheme: scheme });
        await skipBoot(page);
        for (const app of ['projects', 'stats', 'setup', 'hobbies']) {
          await page.goto(`${base}?app=${app}`);
          await expect(page.locator(`[data-window="${app}"]`)).toBeVisible();
          await expect(page.locator(`[data-window="${app}"]`)).toHaveCSS('opacity', '1');
          const results = await new AxeBuilder({ page }).withTags(TAGS).analyze();
          expect(results.violations).toEqual([]);
        }
      });
    }
  }
});
