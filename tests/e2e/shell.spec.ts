import { expect, test, type Page } from '@playwright/test';

const SITE = 'https://ngtuananh.vercel.app';

async function chooseTheme(page: Page, name: 'Light' | 'Dark' | 'System') {
  await page.getByRole('button', { name: 'Change theme' }).click();
  await page.getByRole('menuitemradio', { name }).click();
}

const isDark = (page: Page) =>
  page.evaluate(() => document.documentElement.classList.contains('dark'));

test.describe('theme', () => {
  test('a chosen dark theme survives a reload', async ({ page }) => {
    await page.goto('/');
    expect(await isDark(page)).toBe(false);
    await chooseTheme(page, 'Dark');
    expect(await isDark(page)).toBe(true);
    expect(await page.evaluate(() => localStorage.getItem('billy:theme'))).toBe('dark');
    await page.reload();
    expect(await isDark(page)).toBe(true);
  });

  test('the theme menu marks the active choice and follows the keyboard', async ({ page }) => {
    await page.goto('/');
    const toggle = page.getByRole('button', { name: 'Change theme' });
    await toggle.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('menuitemradio', { name: 'System' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await expect(page.locator('html')).toHaveAttribute('data-theme', /light|dark/);
    await expect(toggle).toBeFocused();
  });

  test('system follows the operating system colour scheme, including live changes', async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.goto('/');
    expect(await isDark(page)).toBe(true);
    await page.emulateMedia({ colorScheme: 'light' });
    await expect.poll(() => isDark(page)).toBe(false);
  });

  test('an explicit light choice beats a dark operating system', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.goto('/');
    await chooseTheme(page, 'Light');
    expect(await isDark(page)).toBe(false);
    await page.reload();
    expect(await isDark(page)).toBe(false);
  });

  test('applies the saved theme before the body exists (no flash of the wrong theme)', async ({
    page,
  }) => {
    // A flash happens when anything paints before the dark class is set. Recording the class the
    // instant <body> is created catches a script that runs late, which a DOMContentLoaded check
    // would miss because deferred scripts also finish before that event.
    await page.addInitScript(() => {
      localStorage.setItem('billy:theme', 'dark');
      const win = window as unknown as { darkAtBody?: boolean };
      new MutationObserver((_records, observer) => {
        if (document.body) {
          win.darkAtBody = document.documentElement.classList.contains('dark');
          observer.disconnect();
        }
      }).observe(document, { childList: true, subtree: true });
    });
    await page.goto('/');
    const darkAtBody = await page.evaluate(
      () => (window as unknown as { darkAtBody?: boolean }).darkAtBody,
    );
    expect(darkAtBody).toBe(true);
  });

  test('still works when localStorage is blocked', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, 'localStorage', {
        get() {
          throw new DOMException('blocked', 'SecurityError');
        },
      });
    });
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto('/');
    await chooseTheme(page, 'Dark');
    expect(await isDark(page)).toBe(true);
    expect(errors).toEqual([]);
  });

  // Review 1, M-1. With storage blocked nothing can be remembered, so the menu and the system
  // theme watcher must read the choice from the page, not from storage (which says "system").
  test('with localStorage blocked the menu still shows the chosen theme and the choice sticks', async ({
    page,
  }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, 'localStorage', {
        get() {
          throw new DOMException('blocked', 'SecurityError');
        },
      });
    });
    await page.emulateMedia({ colorScheme: 'light' });
    await page.goto('/');
    await chooseTheme(page, 'Dark');

    await page.getByRole('button', { name: 'Change theme' }).click();
    await expect(page.getByRole('menuitemradio', { name: 'Dark' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    await expect(page.getByRole('menuitemradio', { name: 'System' })).toHaveAttribute(
      'aria-checked',
      'false',
    );
    await page.keyboard.press('Escape');

    // The operating system changing theme must not undo an explicit choice.
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.emulateMedia({ colorScheme: 'light' });
    await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 150)));
    expect(await isDark(page)).toBe(true);
  });
});

test.describe('language', () => {
  test('English and Vietnamese pages link to each other at the matching URL', async ({ page }) => {
    await page.goto('/');
    const toVi = page.getByRole('link', { name: 'Switch to Vietnamese' });
    await expect(toVi).toHaveAttribute('href', '/vi/');
    await expect(toVi).toHaveAttribute('hreflang', 'vi');
    await toVi.click();
    await expect(page).toHaveURL(/\/vi\/$/);
    await expect(page.locator('html')).toHaveAttribute('lang', 'vi');

    const toEn = page.getByRole('link', { name: 'Chuyển sang tiếng Anh' });
    await expect(toEn).toHaveAttribute('href', '/');
    await toEn.click();
    await expect(page).toHaveURL(/localhost:\d+\/$/);
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  });

  // Review 1, I-2. The link's name is written in the page's own language ("Chuyển sang tiếng
  // Anh" on /vi/), so a `lang` naming the other language made screen readers use the wrong voice.
  test('the language link is named in the page language and does not claim the other one', async ({
    page,
  }) => {
    await page.goto('/');
    const toVi = page.getByRole('link', { name: 'Switch to Vietnamese' });
    await expect(toVi).toHaveAttribute('hreflang', 'vi');
    await expect(toVi).not.toHaveAttribute('lang', /.*/);

    await page.goto('/vi/');
    const toEn = page.getByRole('link', { name: 'Chuyển sang tiếng Anh' });
    await expect(toEn).toHaveAttribute('hreflang', 'en');
    await expect(toEn).not.toHaveAttribute('lang', /.*/);
  });

  test('the chosen language is remembered', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('link', { name: 'Switch to Vietnamese' }).click();
    expect(await page.evaluate(() => localStorage.getItem('billy:locale'))).toBe('vi');
  });

  test('a visitor arriving from another site is sent to their saved language', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('billy:locale', 'vi'));
    await page.goto('/', { referer: 'https://www.google.com/' });
    await expect(page).toHaveURL(/\/vi\/$/);
  });

  test('internal navigation never bounces to the saved language', async ({ page, baseURL }) => {
    await page.addInitScript(() => localStorage.setItem('billy:locale', 'vi'));
    await page.goto('/', { referer: `${baseURL}/vi/` });
    await expect(page).toHaveURL(/localhost:\d+\/$/);
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  });

  test('choosing English after Vietnamese is not undone by the redirect', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('billy:locale', 'vi'));
    await page.goto('/vi/');
    await page.getByRole('link', { name: 'Chuyển sang tiếng Anh' }).click();
    await expect(page).toHaveURL(/localhost:\d+\/$/);
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  });

  test('navigation links keep the language prefix', async ({ page }) => {
    await page.goto('/vi/');
    const nav = page.getByRole('navigation', { name: 'Điều hướng chính' });
    await expect(nav.getByRole('link', { name: 'Dự án' })).toHaveAttribute('href', '/vi/projects/');
    await expect(nav.getByRole('link', { name: 'Chế độ Dev' })).toHaveAttribute(
      'href',
      '/vi/desktop/',
    );
  });
});

test.describe('header and footer', () => {
  test('the header is sticky and lists the editorial destinations', async ({ page }) => {
    await page.goto('/');
    const header = page.getByRole('banner');
    await expect(header).toHaveCSS('position', 'sticky');
    const nav = page.getByRole('navigation', { name: 'Primary' });
    for (const label of ['Projects', 'QR generator', 'Developer Mode', 'Contact']) {
      await expect(nav.getByRole('link', { name: label })).toBeVisible();
    }
  });

  test('the first Tab stop is a skip link that moves focus to the main content', async ({
    page,
  }) => {
    await page.goto('/');
    await page.keyboard.press('Tab');
    const skip = page.getByRole('link', { name: 'Skip to content' });
    await expect(skip).toBeFocused();
    await expect(skip).toBeVisible();
    await page.keyboard.press('Enter');
    await expect(page.locator('#main')).toBeFocused();
  });

  test('the footer has the contact links including LinkedIn and no phone or resume', async ({
    page,
  }) => {
    await page.goto('/');
    const footer = page.getByRole('contentinfo');
    await expect(footer.getByRole('link', { name: 'Email' })).toHaveAttribute(
      'href',
      'mailto:nta1909k7@gmail.com',
    );
    await expect(footer.getByRole('link', { name: /^GitHub/ })).toHaveAttribute(
      'href',
      'https://github.com/ngtuananh1909',
    );
    await expect(footer.getByRole('link', { name: /LinkedIn/ })).toHaveAttribute(
      'href',
      'https://www.linkedin.com/in/billytuanh/',
    );
    await expect(footer.locator('a[href^="tel:"]')).toHaveCount(0);
    await expect(footer).toHaveAttribute('id', 'contact');
  });

  test('external links announce "opens in new tab" in the page language', async ({ page }) => {
    await page.goto('/');
    await expect(
      page
        .getByRole('contentinfo')
        .getByRole('link', { name: /^GitHub/ })
        .locator('.sr-only'),
    ).toHaveText('(opens in new tab)');
    await page.goto('/vi/');
    await expect(
      page
        .getByRole('contentinfo')
        .getByRole('link', { name: /^GitHub/ })
        .locator('.sr-only'),
    ).toHaveText('(mở trong tab mới)');
  });
});

test.describe('mobile menu @mobile', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('opens, closes with Escape and returns focus to the toggle', async ({ page }) => {
    await page.goto('/');
    const toggle = page.getByRole('button', { name: 'Open menu' });
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await toggle.click();
    await expect(page.getByRole('button', { name: 'Close menu' })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
    const menu = page.locator('#mobile-menu');
    await expect(menu.getByRole('link', { name: 'Projects' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(menu).toBeHidden();
    await expect(page.getByRole('button', { name: 'Open menu' })).toBeFocused();
  });

  test('closes after choosing a link', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Open menu' }).click();
    await page.locator('#mobile-menu').getByRole('link', { name: 'Projects' }).click();
    await expect(page.locator('#mobile-menu')).toBeHidden();
  });

  test('touch targets in the header are at least 44px', async ({ page }) => {
    await page.goto('/');
    const toggle = page.getByRole('button', { name: 'Open menu' });
    const box = await toggle.boundingBox();
    expect(box!.width).toBeGreaterThanOrEqual(44);
    expect(box!.height).toBeGreaterThanOrEqual(44);
    const theme = await page.getByRole('button', { name: 'Change theme' }).boundingBox();
    expect(theme!.width).toBeGreaterThanOrEqual(44);
    expect(theme!.height).toBeGreaterThanOrEqual(44);
  });

  test('no horizontal overflow at 390px', async ({ page }) => {
    await page.goto('/');
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });
});

test.describe('SEO head', () => {
  test('English home declares canonical, alternates and social tags', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', `${SITE}/`);
    await expect(page.locator('link[rel="alternate"][hreflang="en"]')).toHaveAttribute(
      'href',
      `${SITE}/`,
    );
    await expect(page.locator('link[rel="alternate"][hreflang="vi"]')).toHaveAttribute(
      'href',
      `${SITE}/vi/`,
    );
    await expect(page.locator('link[rel="alternate"][hreflang="x-default"]')).toHaveAttribute(
      'href',
      `${SITE}/`,
    );
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute('content', 'Billy');
    await expect(page.locator('meta[property="og:locale"]')).toHaveAttribute('content', 'en_US');
    await expect(page.locator('meta[property="og:locale:alternate"]')).toHaveAttribute(
      'content',
      'vi_VN',
    );
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
      'content',
      new RegExp(`^${SITE}/_astro/.+`),
    );
    await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute('content', 'summary');
  });

  test('Vietnamese home points its canonical at itself', async ({ page }) => {
    await page.goto('/vi/');
    await expect(page).toHaveTitle('Billy');
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', `${SITE}/vi/`);
    await expect(page.locator('meta[property="og:locale"]')).toHaveAttribute('content', 'vi_VN');
    await expect(page.locator('link[rel="icon"]')).toHaveAttribute('href', /\/_astro\/.+\.png/);
  });

  test('quick contact floating dock is immediately visible and opens its popup', async ({
    page,
  }) => {
    await page.goto('/');
    const dock = page.locator('[data-quick-contact]');
    const toggle = dock.locator('[data-quick-contact-toggle]');
    const popover = dock.locator('[data-quick-contact-popover]');

    await expect(toggle).toBeVisible();
    await expect(toggle).toBeInViewport();
    await expect(popover).toBeHidden();

    await toggle.click();
    await expect(popover).toBeVisible();
    await expect(popover.getByRole('link', { name: 'Email' })).toHaveAttribute(
      'href',
      'mailto:nta1909k7@gmail.com',
    );
    await expect(popover.getByRole('link', { name: /^LinkedIn/ })).toHaveAttribute(
      'href',
      'https://www.linkedin.com/in/billytuanh/',
    );
    await expect(popover.getByRole('link', { name: 'QR generator' })).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(popover).toBeHidden();
    await expect(toggle).toBeFocused();
  });
});
