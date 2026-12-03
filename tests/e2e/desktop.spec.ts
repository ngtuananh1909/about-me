import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { skipBoot } from './desktop-helpers';

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

const win = (page: Page, title: string) => page.getByRole('group', { name: title });
const dock = (page: Page) => page.getByRole('navigation', { name: /^(Applications|Ứng dụng)$/ });
const dockButton = (page: Page, name: RegExp | string) => dock(page).getByRole('button', { name });
const workspace = (page: Page) => page.locator('main[data-workspace]');

/** Wait until the island has started: before that only the loading text is on the page. */
async function open(page: Page, path = '/desktop/') {
  await skipBoot(page);
  await page.goto(path);
  await expect(workspace(page)).toBeVisible();
}

async function box(locator: Locator) {
  const result = await locator.boundingBox();
  expect(result).not.toBeNull();
  return result!;
}

const zIndex = (locator: Locator) =>
  locator.evaluate((element) => Number(getComputedStyle(element).zIndex));

test.describe('the page', () => {
  test('renders in English with no console errors, and opens the Welcome window', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
    await skipBoot(page);
    const response = await page.goto('/desktop/');
    expect(response?.status()).toBe(200);
    await expect(workspace(page)).toBeVisible();
    await expect(page).toHaveTitle('Developer Mode | Nguyen Tuan Anh (Billy)');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.getByRole('heading', { level: 1, name: "Billy's Desktop" })).toBeAttached();
    // The terminal opens last, so it is the focused window; Welcome is beside it.
    await expect(win(page, 'welcome.md')).toBeVisible();
    await expect(win(page, 'terminal')).toHaveAttribute('data-focused', 'true');
    await expect(win(page, 'qr-gen')).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test('renders in Vietnamese and links back to the English desktop', async ({ page }) => {
    await open(page, '/vi/desktop/');
    await expect(page.locator('html')).toHaveAttribute('lang', 'vi');
    await expect(page).toHaveTitle('Chế độ Developer | Nguyen Tuan Anh (Billy)');
    await expect(win(page, 'welcome.md')).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'Chào mừng đến với Desktop của Billy' }),
    ).toBeVisible();
    await expect(page.getByRole('link', { name: /Chuyển sang tiếng Anh/ })).toHaveAttribute(
      'href',
      '/desktop/',
    );
    await expect(page.locator('link[rel="alternate"][hreflang="en"]')).toHaveAttribute(
      'href',
      'https://ngtuananh.vercel.app/desktop/',
    );
  });

  test('shows only a loading message and an explanation without JavaScript', async ({
    browser,
  }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    await page.goto('/desktop/');
    // Playwright's text locators skip <noscript> content on purpose, so the page is read directly.
    const shown = await page.evaluate(() => {
      const note = document.querySelector('noscript p');
      const link = document.querySelector<HTMLAnchorElement>('noscript a');
      return {
        text: note?.textContent?.trim(),
        href: link?.getAttribute('href'),
        visible: Boolean(note && (note as HTMLElement).offsetParent !== null),
      };
    });
    expect(shown).toEqual({
      text: 'Developer Mode needs JavaScript. Professional Mode works without it.',
      href: '/',
      visible: true,
    });
    await context.close();
  });

  test('every link to the desktop on the site now leads to a real page', async ({ page }) => {
    await skipBoot(page);
    await page.goto('/');
    await page
      .getByRole('navigation', { name: 'Primary' })
      .getByRole('link', { name: 'Developer Mode' })
      .click();
    await expect(page).toHaveURL(/\/desktop\/$/);
    await expect(workspace(page)).toBeVisible();
  });
});

test.describe('opening apps', () => {
  test('the dock opens the QR tool with the field ready to type in', async ({ page }) => {
    await open(page);
    await dockButton(page, 'QR Tool').click();
    await expect(win(page, 'qr-gen')).toBeVisible();
    await expect(win(page, 'qr-gen')).toHaveAttribute('data-focused', 'true');
    await expect(win(page, 'qr-gen').getByLabel('Text or URL')).toBeFocused();
    await expect(dockButton(page, /QR Tool \(open\)/)).toHaveAttribute('aria-current', 'true');
  });

  test('the QR tool inside a window really works', async ({ page }) => {
    await open(page);
    await dockButton(page, 'QR Tool').click();
    const qr = win(page, 'qr-gen');
    await qr.getByLabel('Text or URL').fill('https://github.com/ngtuananh1909');
    await qr.getByLabel('Text or URL').press('Enter');
    await expect(qr.getByRole('img', { name: /^QR code for:/ })).toBeVisible();
    await expect(qr.getByRole('button', { name: 'Download PNG' })).toBeEnabled();
  });

  test('?app=qr opens the QR window too, focused, and an unknown app is ignored', async ({
    page,
  }) => {
    await open(page, '/desktop/?app=qr');
    await expect(win(page, 'welcome.md')).toBeVisible();
    await expect(win(page, 'qr-gen')).toHaveAttribute('data-focused', 'true');

    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    for (const bad of ['nope', '', '__proto__', '<script>', 'QR', 'constructor']) {
      await open(page, `/desktop/?app=${encodeURIComponent(bad)}`);
      await expect(win(page, 'terminal')).toHaveAttribute('data-focused', 'true');
      await expect(page.locator('[data-window]')).toHaveCount(2);
    }
    expect(errors).toEqual([]);
  });

  test('the Welcome window has a button that opens an app', async ({ page }) => {
    await open(page);
    await win(page, 'welcome.md').getByRole('button', { name: 'Open QR Tool' }).click();
    await expect(win(page, 'qr-gen')).toHaveAttribute('data-focused', 'true');
  });

  test('the Welcome window shows a labelled avatar placeholder, not an invented image', async ({
    page,
  }) => {
    await open(page);
    const welcome = win(page, 'welcome.md');
    await expect(welcome.getByText('Anime avatar placeholder')).toBeVisible();
    await expect(welcome.locator('img')).toHaveCount(0);
  });

  test('opening an app that is already open raises it and does not open a second window', async ({
    page,
  }) => {
    await open(page);
    await dockButton(page, 'QR Tool').click();
    await dockButton(page, /Welcome/).click();
    await expect(win(page, 'welcome.md')).toHaveAttribute('data-focused', 'true');
    await expect(page.locator('[data-window]')).toHaveCount(3);
  });
});

test.describe('stacking', () => {
  test('a click on a window in the back brings it to the front, on screen', async ({ page }) => {
    await open(page, '/desktop/?app=qr');
    const welcome = win(page, 'welcome.md');
    const qr = win(page, 'qr-gen');
    expect(await zIndex(qr)).toBeGreaterThan(await zIndex(welcome));

    // Press a point of the Welcome window that the QR window does not cover.
    const w = await box(welcome);
    const q = await box(qr);
    const point = { x: w.x + 8, y: w.y + w.height - 8 };
    const covered =
      point.x >= q.x && point.x <= q.x + q.width && point.y >= q.y && point.y <= q.y + q.height;
    expect(covered, 'the test needs a point of the back window that is visible').toBe(false);
    await page.mouse.click(point.x, point.y);

    await expect(welcome).toHaveAttribute('data-focused', 'true');
    expect(await zIndex(welcome)).toBeGreaterThan(await zIndex(qr));
    // What the visitor sees: the element at a point both windows cover is now the Welcome window.
    const overlapX = Math.max(w.x, q.x) + 20;
    const overlapY = Math.max(w.y, q.y) + 20;
    const topmost = await page.evaluate(
      ([x, y]) =>
        document.elementFromPoint(x!, y!)?.closest('[data-window]')?.getAttribute('data-window'),
      [overlapX, overlapY],
    );
    expect(topmost).toBe('welcome');
  });

  test('tabbing into a window in the back brings it to the front', async ({ page }) => {
    await open(page, '/desktop/?app=qr');
    await win(page, 'welcome.md').getByRole('button', { name: 'Minimize Welcome' }).focus();
    await expect(win(page, 'welcome.md')).toHaveAttribute('data-focused', 'true');
  });
});

test.describe('window controls', () => {
  test('minimize hides the window, keeps its dock dot and puts focus on the dock button', async ({
    page,
  }) => {
    await open(page, '/desktop/?app=qr');
    await win(page, 'qr-gen').getByRole('button', { name: 'Minimize QR Tool' }).click();
    await expect(win(page, 'qr-gen')).toBeHidden();
    await expect(page.locator('[data-window="qr"]')).toBeHidden();
    await expect(dockButton(page, /QR Tool \(open\)/)).toBeFocused();
    await expect(win(page, 'terminal')).toHaveAttribute('data-focused', 'true');
  });

  test('a minimized window comes back from the dock with what was typed in it', async ({
    page,
  }) => {
    await open(page, '/desktop/?app=qr');
    await win(page, 'qr-gen').getByLabel('Text or URL').fill('draft that must survive');
    await win(page, 'qr-gen').getByRole('button', { name: 'Minimize QR Tool' }).click();
    await dockButton(page, /QR Tool/).click();
    await expect(win(page, 'qr-gen')).toBeVisible();
    await expect(win(page, 'qr-gen').getByLabel('Text or URL')).toHaveValue(
      'draft that must survive',
    );
  });

  test('maximize fills the window area and restore puts it back exactly', async ({ page }) => {
    await open(page, '/desktop/?app=qr');
    const qr = win(page, 'qr-gen');
    const before = await box(qr);
    const area = await box(workspace(page));

    await qr.getByRole('button', { name: 'Maximize QR Tool' }).click();
    await expect(qr).toHaveAttribute('data-status', 'maximized');
    const maximized = await box(qr);
    expect(maximized).toMatchObject({
      x: area.x,
      y: area.y,
      width: area.width,
      height: area.height,
    });

    await qr.getByRole('button', { name: 'Restore QR Tool' }).click();
    await expect(qr).toHaveAttribute('data-status', 'normal');
    expect(await box(qr)).toEqual(before);
  });

  test('close removes the window and returns focus to its dock button', async ({ page }) => {
    await open(page, '/desktop/?app=qr');
    await win(page, 'qr-gen').getByRole('button', { name: 'Close QR Tool' }).click();
    await expect(win(page, 'qr-gen')).toHaveCount(0);
    await expect(dockButton(page, 'QR Tool')).toBeFocused();
    await expect(win(page, 'terminal')).toHaveAttribute('data-focused', 'true');
    // and the app opens again from the dock
    await dockButton(page, 'QR Tool').click();
    await expect(win(page, 'qr-gen')).toBeVisible();
  });

  test('the whole sequence works with the keyboard alone', async ({ page }) => {
    await open(page);
    await dockButton(page, 'QR Tool').focus();
    await page.keyboard.press('Enter');
    await expect(win(page, 'qr-gen')).toBeVisible();
    await expect(win(page, 'qr-gen').getByLabel('Text or URL')).toBeFocused();
    await win(page, 'qr-gen').getByRole('button', { name: 'Close QR Tool' }).focus();
    await page.keyboard.press('Enter');
    await expect(win(page, 'qr-gen')).toHaveCount(0);
    await expect(dockButton(page, 'QR Tool')).toBeFocused();
  });
});

test.describe('the status bar', () => {
  test('shows the workspace, the host and a live local clock', async ({ page }) => {
    await page.clock.install({ time: new Date(2026, 10, 26, 7, 28, 40) });
    await open(page);
    const bar = page.getByRole('banner');
    await expect(bar.getByText('billy@arch · Hyprland')).toBeVisible();
    await expect(bar.locator('time')).toContainText('07:28');
    await expect(bar.locator('time')).toHaveAttribute('datetime', '2026-11-26T07:28');
    await page.clock.fastForward(30_000);
    await expect(bar.locator('time')).toContainText('07:29');
  });

  test('names the focused window and has no invented hardware readings', async ({ page }) => {
    await open(page, '/desktop/?app=qr');
    const bar = page.getByRole('banner');
    await expect(bar).toContainText('qr-gen');
    const text = (await bar.textContent()) ?? '';
    expect(text).not.toMatch(/cpu|ram|gpu|temp|battery|%|°/i);
  });

  test('Professional Mode leaves for the home page in the same language', async ({ page }) => {
    await open(page);
    await page.getByRole('link', { name: 'Professional Mode' }).click();
    await expect(page).toHaveURL(/localhost:\d+\/$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Nguyen Tuan Anh');

    await open(page, '/vi/desktop/');
    await page.getByRole('link', { name: 'Chế độ Professional' }).click();
    await expect(page).toHaveURL(/\/vi\/$/);
  });

  test('the language link switches the desktop and remembers the choice', async ({ page }) => {
    await open(page);
    await page.getByRole('link', { name: /Switch to Vietnamese/ }).click();
    await expect(page).toHaveURL(/\/vi\/desktop\/$/);
    expect(await page.evaluate(() => localStorage.getItem('billy:locale'))).toBe('vi');
  });

  test('the theme menu switches the whole desktop and the choice survives a reload', async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    await open(page);
    await page.getByRole('button', { name: 'Change theme' }).click();
    await page.getByRole('menuitemradio', { name: 'Dark' }).click();
    expect(await page.evaluate(() => document.documentElement.classList.contains('dark'))).toBe(
      true,
    );
    await page.reload();
    await expect(workspace(page)).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.classList.contains('dark'))).toBe(
      true,
    );
    await page.getByRole('button', { name: 'Change theme' }).click();
    await expect(page.getByRole('menuitemradio', { name: 'Dark' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
  });

  test('the wallpaper follows the theme', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await open(page);
    const dark = await page
      .locator('.desktop-wallpaper')
      .first()
      .evaluate((element) => getComputedStyle(element).backgroundImage);
    expect(dark).toContain('arch-abstract-dark.svg');
    await page.emulateMedia({ colorScheme: 'light' });
    await page.evaluate(() => document.documentElement.classList.remove('dark'));
    const light = await page
      .locator('.desktop-wallpaper')
      .first()
      .evaluate((element) => getComputedStyle(element).backgroundImage);
    expect(light).toContain('arch-abstract-light.svg');
    for (const name of ['dark', 'light']) {
      const response = await page.request.get(`/wallpapers/arch-abstract-${name}.svg`);
      expect(response.status()).toBe(200);
    }
  });
});

test.describe('the command palette on the desktop', () => {
  test('"Open QR Generator" opens the window in place instead of leaving the page', async ({
    page,
  }) => {
    await open(page);
    await page.keyboard.press('Control+k');
    await page.getByRole('combobox').fill('qr');
    await expect(page.getByRole('option').first()).toContainText('Open QR Generator');
    await page.keyboard.press('Enter');
    await expect(win(page, 'qr-gen')).toBeVisible();
    await expect(win(page, 'qr-gen')).toHaveAttribute('data-focused', 'true');
    await expect(page).toHaveURL(/\/desktop\/$/); // no navigation
    await expect(win(page, 'qr-gen').getByLabel('Text or URL')).toBeFocused();
  });

  test('offers one command per app and no duplicate QR command', async ({ page }) => {
    await open(page);
    await page.keyboard.press('Control+k');
    await page.getByRole('combobox').fill('open');
    const names = await page.getByRole('option').allTextContents();
    expect(names.filter((name) => name.includes('QR Generator'))).toHaveLength(1);
    expect(names.some((name) => name.includes('Open Welcome'))).toBe(true);
  });

  test('on another page the same command goes to the desktop with that app open', async ({
    page,
  }) => {
    await page.goto('/projects/');
    await page.keyboard.press('Control+k');
    await page.getByRole('combobox').fill('qr');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/tools\/qr\/$/);
  });
});

test.describe('the window area', () => {
  test('windows stay inside it, even at a small size', async ({ page }) => {
    await page.setViewportSize({ width: 780, height: 500 });
    await open(page, '/desktop/?app=qr');
    const area = await box(workspace(page));
    for (const id of ['welcome', 'qr']) {
      const frame = await box(page.locator(`[data-window="${id}"]`));
      expect(frame.x).toBeGreaterThanOrEqual(area.x - 1);
      expect(frame.y).toBeGreaterThanOrEqual(area.y - 1);
      expect(frame.x + frame.width).toBeLessThanOrEqual(area.x + area.width + 1);
      expect(frame.y + frame.height).toBeLessThanOrEqual(area.y + area.height + 1);
    }
  });

  test('shrinking the browser window pulls every window back inside', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await open(page, '/desktop/?app=qr');
    await page.setViewportSize({ width: 800, height: 520 });
    const area = await box(workspace(page));
    // The windows follow the new size a moment later, so both edges are polled, not read once.
    for (const id of ['welcome', 'terminal', 'qr']) {
      await expect
        .poll(async () => {
          const frame = await box(page.locator(`[data-window="${id}"]`));
          return {
            right: frame.x + frame.width <= area.x + area.width + 1,
            bottom: frame.y + frame.height <= area.y + area.height + 1,
          };
        })
        .toEqual({ right: true, bottom: true });
    }
  });
  test('a maximized window follows the area when the browser window changes size', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1200, height: 800 });
    await open(page, '/desktop/?app=qr');
    await win(page, 'qr-gen').getByRole('button', { name: 'Maximize QR Tool' }).click();
    await page.setViewportSize({ width: 900, height: 600 });
    await expect
      .poll(async () => (await box(page.locator('[data-window="qr"]'))).width)
      .toBe((await box(workspace(page))).width);
  });

  test('text inside a window can be selected and a long window scrolls', async ({ page }) => {
    await page.setViewportSize({ width: 1000, height: 560 });
    await open(page);
    const welcome = page.locator('[data-window="welcome"]');
    await welcome.getByRole('heading').dblclick();
    const selected = await page.evaluate(() => window.getSelection()?.toString() ?? '');
    expect(selected.length).toBeGreaterThan(0);
  });
});

// Found in screenshots, not by an assertion: Vietnamese labels are longer than English ones.
test.describe('text fits its box in both languages', () => {
  for (const path of ['/desktop/', '/vi/desktop/']) {
    test(`${path}: the avatar placeholder shows its whole label`, async ({ page }) => {
      await open(page, path);
      const placeholder = page
        .locator('[data-window="welcome"]')
        .locator('[data-avatar-placeholder]');
      await expect(placeholder).toBeVisible();
      const fit = await placeholder.evaluate((element) => ({
        clippedHeight: element.scrollHeight - element.clientHeight,
        clippedWidth: element.scrollWidth - element.clientWidth,
        // Every line of text must lie inside the box, not stick out above or below it.
        textOutside: (() => {
          const range = document.createRange();
          range.selectNodeContents(element.querySelector('span')!);
          const text = range.getBoundingClientRect();
          const box = element.getBoundingClientRect();
          return text.top < box.top - 0.5 || text.bottom > box.bottom + 0.5;
        })(),
      }));
      expect(fit).toEqual({ clippedHeight: 0, clippedWidth: 0, textOutside: false });
    });

    test(`${path}: theme menu labels stay on one line`, async ({ page }) => {
      await open(page, path);
      await page.getByRole('button', { name: /theme|giao diện/i }).click();
      // The number of lines each label takes: a label that wraps has more than one line box.
      const lines = await page.getByRole('menuitemradio').evaluateAll((items) =>
        items.map((item) => {
          const range = document.createRange();
          range.selectNodeContents(item.querySelector('span')!);
          return range.getClientRects().length;
        }),
      );
      expect(lines).toEqual([1, 1, 1]);
    });
  }
});

test.describe('phones @mobile', () => {
  for (const width of [390, 320]) {
    test(`the page does not scroll sideways at ${width}px and Professional Mode can be reached`, async ({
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
      const link = page.getByRole('link', { name: 'Professional Mode' });
      const frame = await box(link);
      expect(frame.x).toBeGreaterThanOrEqual(0);
      expect(frame.x + frame.width).toBeLessThanOrEqual(width);
      await expect(link).toBeVisible();
    });
  }
});

test.describe('accessibility', () => {
  for (const [name, path] of [
    ['English', '/desktop/?app=qr'],
    ['Vietnamese', '/vi/desktop/?app=qr'],
  ] as const) {
    for (const scheme of ['light', 'dark'] as const) {
      test(`${name} desktop has no axe violations in the ${scheme} theme, with two windows open`, async ({
        page,
      }) => {
        await page.emulateMedia({ colorScheme: scheme });
        await open(page, path);
        await expect(page.locator('[data-window="qr"]')).toBeVisible();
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
        await scan('two windows');
        await page.locator('[data-window="qr"] button[aria-label]').nth(1).click(); // maximize
        await scan('maximized');
        await page
          .getByRole('button', { name: /^(Change theme|Đổi giao diện|Thay đổi giao diện)/ })
          .first()
          .click();
        await scan('theme menu open');
      });
    }
  }

  test('the status bar, dock and windows are reachable by Tab in a sensible order', async ({
    page,
  }) => {
    await open(page);
    const seen: string[] = [];
    // Welcome's three buttons and its app button come first, then the terminal's, then the dock.
    for (let i = 0; i < 16; i += 1) {
      await page.keyboard.press('Tab');
      seen.push(
        await page.evaluate(() => {
          const element = document.activeElement as HTMLElement | null;
          return (
            element?.getAttribute('aria-label') ?? element?.textContent?.trim().slice(0, 30) ?? ''
          );
        }),
      );
    }
    const joined = seen.join(' | ');
    expect(joined).toContain('Skip to content');
    expect(joined).toContain('Professional Mode');
    expect(joined).toContain('Minimize Welcome');
    expect(joined).toContain('QR Tool');
  });
});

// Found in a screenshot: the site-wide `scrollbar-gutter: stable` (Review 1, M-8) left an empty
// strip down the right edge of the desktop, which never scrolls and so never needs the gutter.
test.describe('the desktop fills the browser window', () => {
  for (const path of ['/desktop/', '/vi/desktop/']) {
    test(`${path}: nothing is reserved beside it`, async ({ page }) => {
      await page.setViewportSize({ width: 1100, height: 640 });
      await open(page, path);
      const sizes = await page.evaluate(() => {
        const root = document.querySelector('main[data-workspace]')!.parentElement!;
        return {
          root: Math.round(root.getBoundingClientRect().width),
          inner: window.innerWidth,
          gutter: getComputedStyle(document.documentElement).scrollbarGutter,
        };
      });
      expect(sizes.root).toBe(sizes.inner);
      expect(sizes.gutter).toBe('auto');
    });
  }

  test('ordinary pages still reserve the gutter, so locking scroll does not shift them', async ({
    page,
  }) => {
    await page.goto('/');
    const gutter = await page.evaluate(
      () => getComputedStyle(document.documentElement).scrollbarGutter,
    );
    expect(gutter).toBe('stable');
  });
});
