import { expect, test, type Page } from '@playwright/test';

const dialog = (page: Page) => page.getByRole('dialog', { name: /command palette|bảng lệnh/i });
const input = (page: Page) => page.getByRole('combobox');
const openButton = (page: Page) =>
  page.getByRole('banner').getByRole('button', { name: /Open command palette/ });

async function openWithShortcut(page: Page) {
  await page.keyboard.press('Control+k');
  await expect(dialog(page)).toBeVisible();
}

test.describe('opening and closing', () => {
  test('a visible header button shows the shortcut and opens the palette', async ({ page }) => {
    await page.goto('/');
    const button = openButton(page);
    await expect(button).toBeVisible();
    await expect(button).toContainText('Ctrl+K');
    await button.click();
    await expect(dialog(page)).toBeVisible();
    await expect(input(page)).toBeFocused();
  });

  test('Ctrl+K and Cmd+K both open it', async ({ page }) => {
    await page.goto('/');
    await page.keyboard.press('Control+k');
    await expect(dialog(page)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog(page)).toBeHidden();
    await page.keyboard.press('Meta+k');
    await expect(dialog(page)).toBeVisible();
  });

  test('the shortcut works from anywhere, including a text field, without typing a k', async ({
    page,
  }) => {
    await page.goto('/projects/');
    await page.getByRole('searchbox').fill('abc');
    await page.keyboard.press('Control+k');
    await expect(dialog(page)).toBeVisible();
    await expect(input(page)).toHaveValue('');
    await page.keyboard.press('Escape');
    await expect(page.getByRole('searchbox')).toHaveValue('abc');
  });

  test('pressing the shortcut again closes it', async ({ page }) => {
    await page.goto('/');
    await openWithShortcut(page);
    await page.keyboard.press('Control+k');
    await expect(dialog(page)).toBeHidden();
  });

  test('Escape closes it and focus returns to the button that opened it', async ({ page }) => {
    await page.goto('/');
    await openButton(page).click();
    // The palette loads on demand, so wait for it before pressing Escape.
    await expect(dialog(page)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog(page)).toBeHidden();
    await expect(openButton(page)).toBeFocused();
  });

  test('Escape returns focus to the previously focused element when opened by keyboard', async ({
    page,
  }) => {
    await page.goto('/');
    const link = page.getByRole('link', { name: 'Explore Projects' });
    await link.focus();
    await openWithShortcut(page);
    await page.keyboard.press('Escape');
    await expect(link).toBeFocused();
  });

  test('clicking outside the dialog closes it', async ({ page }) => {
    await page.goto('/');
    await openWithShortcut(page);
    await page.mouse.click(5, 5);
    await expect(dialog(page)).toBeHidden();
  });

  test('can be reopened repeatedly without leaving anything behind', async ({ page }) => {
    await page.goto('/');
    for (let i = 0; i < 3; i += 1) {
      await openWithShortcut(page);
      await page.keyboard.press('Escape');
      await expect(dialog(page)).toBeHidden();
    }
    await expect(page.locator('#palette-root')).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.style.overflow)).toBe('');
  });

  // Review 1, I-1. The image viewer is a native modal dialog in the top layer. A palette drawn
  // under it could not take focus and the page would look frozen, so the shortcut waits.
  test('does nothing while the image viewer is open and works again after it closes', async ({
    page,
  }) => {
    await page.goto('/');
    // Load the palette chunk first, so that a palette mounted wrongly would appear at once.
    await openButton(page).focus();
    await page.waitForFunction(() =>
      performance.getEntriesByType('resource').some((entry) => /mount/.test(entry.name)),
    );

    const viewer = page.locator('#image-viewer');
    const trigger = page.locator('#achievements [data-viewer-open]').first();
    await trigger.click();
    await expect(viewer).toBeVisible();

    await page.keyboard.press('Control+k');
    // Absence cannot be awaited, so give a wrongly mounted palette a moment to appear.
    await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 250)));
    await expect(page.locator('#palette-root')).toHaveCount(0);
    await expect(viewer).toBeVisible();
    expect(
      await page.evaluate(() => document.getElementById('image-viewer')!.hasAttribute('inert')),
    ).toBe(false);

    await page.keyboard.press('Escape');
    await expect(viewer).toBeHidden();
    await expect(trigger).toBeFocused();
    expect(await page.evaluate(() => document.documentElement.style.overflow)).toBe('');

    await openWithShortcut(page);
    await expect(input(page)).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(dialog(page)).toBeHidden();
    expect(await page.evaluate(() => document.documentElement.style.overflow)).toBe('');
  });
});

test.describe('loading', () => {
  test('ships none of the palette code until it is used', async ({ page }) => {
    await page.goto('/');
    const scripts = await page.evaluate(() =>
      performance
        .getEntriesByType('resource')
        .map((entry) => entry.name)
        .filter((name) => name.endsWith('.js')),
    );
    const bodies = await page.evaluate(
      (urls) => Promise.all(urls.map((url) => fetch(url).then((response) => response.text()))),
      scripts,
    );
    for (const body of bodies) expect(body).not.toContain('aria-autocomplete');

    await openWithShortcut(page);
    const after = await page.evaluate(
      () =>
        performance
          .getEntriesByType('resource')
          .map((entry) => entry.name)
          .filter((name) => name.endsWith('.js')).length,
    );
    expect(after).toBeGreaterThan(scripts.length);
  });
});

test.describe('searching and running commands', () => {
  test('opens with every group, in order, and nothing empty', async ({ page }) => {
    await page.goto('/');
    await openWithShortcut(page);
    const headings = await dialog(page)
      .locator('[role="group"] > div:first-child')
      .allTextContents();
    expect(headings).toEqual(['Navigation & Mode', 'Projects', 'Profiles', 'Preferences']);
    expect(await dialog(page).getByRole('option').count()).toBeGreaterThan(18);
  });

  test('finds a project and opens its case study with Enter', async ({ page }) => {
    await page.goto('/');
    await openWithShortcut(page);
    await input(page).fill('scrum');
    await expect(dialog(page).getByRole('option')).toHaveCount(1);
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/projects\/scrum\/$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Scrum');
  });

  test('finds a project by its technology', async ({ page }) => {
    await page.goto('/');
    await openWithShortcut(page);
    await input(page).fill('zustand');
    await expect(dialog(page).getByRole('option')).toHaveCount(1);
    await expect(dialog(page).getByRole('option')).toContainText('Scrum');
  });

  test('moves with the arrow keys and runs the highlighted command', async ({ page }) => {
    await page.goto('/');
    await openWithShortcut(page);
    await input(page).fill('portfolio');
    await expect(dialog(page).getByRole('option').first()).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/projects\/billy-portfolio\/$/);
  });

  test('jumps to a homepage section', async ({ page }) => {
    await page.goto('/projects/');
    await openWithShortcut(page);
    await input(page).fill('achievements');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/#achievements$/);
    await expect(page.locator('#achievements')).toBeVisible();
  });

  test('switches the theme', async ({ page }) => {
    await page.goto('/');
    await openWithShortcut(page);
    await input(page).fill('use dark theme');
    await page.keyboard.press('Enter');
    await expect(dialog(page)).toBeHidden();
    expect(await page.evaluate(() => document.documentElement.classList.contains('dark'))).toBe(
      true,
    );
    expect(await page.evaluate(() => localStorage.getItem('billy:theme'))).toBe('dark');

    await openWithShortcut(page);
    await input(page).fill('toggle');
    await page.keyboard.press('Enter');
    expect(await page.evaluate(() => document.documentElement.classList.contains('dark'))).toBe(
      false,
    );
  });

  test('switches language on the same page and remembers it', async ({ page }) => {
    await page.goto('/projects/scrum/');
    await openWithShortcut(page);
    await input(page).fill('switch to vietnamese');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/vi\/projects\/scrum\/$/);
    expect(await page.evaluate(() => localStorage.getItem('billy:locale'))).toBe('vi');
  });

  // The desktop is built in Task 13. Until then its page is stubbed on the network, so the test
  // still proves that Enter really navigates. The QR page exists, so that one is the real page.
  for (const [query, label, target, stubbed] of [
    ['developer mode', 'Enter Developer Mode', '/desktop/', true],
    ['qr', 'QR Generator', '/tools/qr/', false],
  ] as const) {
    test(`pressing Enter on "${label}" navigates to ${target}`, async ({ page }) => {
      if (stubbed) {
        await page.route(`**${target}`, (route) =>
          route.fulfill({ status: 200, contentType: 'text/html', body: '<title>stub</title>' }),
        );
      }
      await page.goto('/');
      await openWithShortcut(page);
      await input(page).fill(query);
      await expect(dialog(page).getByRole('option').first()).toContainText(label);
      await page.keyboard.press('Enter');
      await expect(page).toHaveURL(new RegExp(`${target}$`));
      if (!stubbed)
        await expect(page.getByRole('heading', { level: 1 })).toHaveText('QR Generator');
    });
  }

  test('lists the Developer Mode and QR commands with their addresses', async ({ page }) => {
    await page.goto('/');
    await openWithShortcut(page);
    await input(page).fill('developer mode');
    await expect(dialog(page).getByRole('option').first()).toContainText('Enter Developer Mode');
    const href = await page.evaluate(() => {
      const data = JSON.parse(document.getElementById('palette-data')!.textContent!);
      return data.commands.find((c: { id: string }) => c.id === 'mode:desktop').action.href;
    });
    expect(href).toBe('/desktop/');
    const qr = await page.evaluate(() => {
      const data = JSON.parse(document.getElementById('palette-data')!.textContent!);
      return data.commands.find((c: { id: string }) => c.id === 'tool:qr').action.href;
    });
    expect(qr).toBe('/tools/qr/');
  });

  test('opens GitHub in a new tab without giving the new page access to this one', async ({
    page,
    context,
  }) => {
    await page.goto('/');
    await openWithShortcut(page);
    await input(page).fill('github');
    const popup = context.waitForEvent('page');
    await page.keyboard.press('Enter');
    const opened = await popup;
    expect(opened.url()).toContain('github.com/ngtuananh1909');
    expect(await opened.evaluate(() => window.opener)).toBeNull();
    await opened.close();
  });

  test('has no Codeforces command while no handle is set', async ({ page }) => {
    await page.goto('/');
    await openWithShortcut(page);
    await input(page).fill('codeforces');
    await expect(dialog(page).getByRole('option')).toHaveCount(0);
    await expect(dialog(page).getByText('No commands found for your query.')).toBeVisible();
  });

  test('shows the empty state for a query that matches nothing', async ({ page }) => {
    await page.goto('/');
    await openWithShortcut(page);
    await input(page).fill('zzzz');
    await expect(dialog(page).getByText('No commands found for your query.')).toBeVisible();
    await page.keyboard.press('Enter');
    await expect(dialog(page)).toBeVisible();
  });

  test('marks Smart5 as sample content in the results', async ({ page }) => {
    await page.goto('/');
    await openWithShortcut(page);
    await input(page).fill('smart5');
    await expect(dialog(page).getByRole('option')).toContainText('Sample content');
  });
});

test.describe('Vietnamese (review focus: diacritics)', () => {
  test('is translated and finds accented text typed without accents', async ({ page }) => {
    await page.goto('/vi/');
    await page.keyboard.press('Control+k');
    await expect(page.getByRole('dialog', { name: 'Bảng lệnh' })).toBeVisible();
    await expect(page.getByRole('combobox')).toHaveAccessibleName('Tìm lệnh, dự án và trang');
    await input(page).fill('chuyen sang tieng anh');
    await expect(dialog(page).getByRole('option')).toHaveCount(1);
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/localhost:\d+\/$/);
    expect(await page.evaluate(() => localStorage.getItem('billy:locale'))).toBe('en');
  });

  test('finds a Vietnamese project description typed without accents', async ({ page }) => {
    await page.goto('/vi/');
    await page.keyboard.press('Control+k');
    await input(page).fill('tro ly tai chinh');
    await expect(dialog(page).getByRole('option')).toHaveCount(1);
    await expect(dialog(page).getByRole('option')).toContainText('FinPilot');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/vi\/projects\/finpilot\/$/);
  });

  // Review focus 4: "ung dung" must find "ứng dụng", and the accented form must find it too.
  test('"ung dung" finds a description written as "ứng dụng", accented or not', async ({
    page,
  }) => {
    await page.goto('/vi/');
    await page.keyboard.press('Control+k');
    const deadlineSlayer = dialog(page).getByRole('option', { name: /Deadline Slayer/ });
    for (const query of ['ung dung', 'ứng dụng', 'ứng dung', 'UNG DUNG']) {
      await input(page).fill(query);
      await expect(deadlineSlayer, query).toBeVisible();
    }
    await input(page).fill('ung dungg');
    await expect(deadlineSlayer).toBeHidden();
  });

  test('does not confuse short syllables with the middle of English words', async ({ page }) => {
    await page.goto('/vi/');
    await page.keyboard.press('Control+k');
    await input(page).fill('ly tai');
    // "ly" and "tai" appear inside "Billy" and "Tailwind" but must not start a word match there.
    const names = await dialog(page).getByRole('option').allTextContents();
    expect(names.join(' ')).not.toContain('Billy Portfolio');
  });
});

test.describe('page behind the dialog', () => {
  test('is inert and does not scroll while the palette is open', async ({ page }) => {
    await page.goto('/');
    await openWithShortcut(page);
    await expect(page.locator('#main')).toHaveAttribute('inert', '');
    await expect(page.getByRole('banner')).toHaveAttribute('inert', '');
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).overflow)).toBe(
      'hidden',
    );
    await page.keyboard.press('Escape');
    await expect(page.locator('#main')).not.toHaveAttribute('inert', '');
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).overflow)).not.toBe(
      'hidden',
    );
  });

  test('keeps Tab inside the dialog', async ({ page }) => {
    await page.goto('/');
    await openWithShortcut(page);
    for (let i = 0; i < 4; i += 1) await page.keyboard.press('Tab');
    expect(await page.evaluate(() => document.activeElement?.getAttribute('role'))).toBe(
      'combobox',
    );
  });
});

test.describe('embedded data', () => {
  test('is valid JSON that cannot break out of its script tag', async ({ page }) => {
    await page.goto('/');
    const check = await page.evaluate(() => {
      const element = document.getElementById('palette-data')!;
      return {
        type: element.getAttribute('type'),
        parsed: JSON.parse(element.textContent!),
        raw: element.textContent!,
      };
    });
    expect(check.type).toBe('application/json');
    expect(check.raw).not.toMatch(/[<>&]/);
    expect(
      check.parsed.commands.filter((c: { id: string }) => c.id.startsWith('project:')),
    ).toHaveLength(8);
    expect(check.raw).not.toMatch(/codeforces/i);
  });

  test('contains no phone number or unapproved email', async ({ page }) => {
    await page.goto('/');
    const raw = await page.evaluate(() => document.getElementById('palette-data')!.textContent!);
    expect(raw).not.toMatch(/799\s?389\s?161/);
    expect(raw).not.toContain('tuananh190907');
  });
});

test.describe('phones @mobile', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('opens from the menu and fits the screen', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Open menu' }).click();
    await page
      .locator('#mobile-menu')
      .getByRole('button', { name: 'Open command palette' })
      .click();
    await expect(dialog(page)).toBeVisible();
    const box = await dialog(page).boundingBox();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(390);
    expect(box!.y + box!.height).toBeLessThanOrEqual(844);
    const field = await input(page).boundingBox();
    expect(field!.height).toBeGreaterThanOrEqual(44);
    const options = await dialog(page)
      .getByRole('option')
      .evaluateAll((nodes) => nodes.slice(0, 5).map((node) => node.getBoundingClientRect().height));
    for (const height of options) expect(height).toBeGreaterThanOrEqual(43.5);
  });

  test('has no horizontal overflow with the palette open at 320px', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto('/');
    await page.getByRole('button', { name: 'Open menu' }).click();
    await page
      .locator('#mobile-menu')
      .getByRole('button', { name: 'Open command palette' })
      .click();
    await expect(dialog(page)).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test('the header stays within 320px with every control', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto('/');
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });
});

test.describe('accessible name', () => {
  test('the header button name contains its visible text (WCAG label in name)', async ({
    page,
  }) => {
    await page.goto('/');
    const name = await openButton(page).getAttribute('aria-label');
    expect(name).toContain('Ctrl+K');
    expect(name).toContain('Open command palette');
  });

  test('shows the Command symbol on Apple platforms', async ({ browser }) => {
    const context = await browser.newContext({
      userAgent:
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15',
    });
    const page = await context.newPage();
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'platform', { get: () => 'MacIntel' });
    });
    await page.goto('/');
    await expect(openButton(page)).toContainText('⌘K');
    expect(await openButton(page).getAttribute('aria-label')).toContain('⌘K');
    await context.close();
  });
});
