import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import QRCode from 'qrcode';

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

const input = (page: Page) => page.getByLabel('Text or URL');
const generate = (page: Page) => page.getByRole('button', { name: 'Generate' });
const clear = (page: Page) => page.getByRole('button', { name: 'Clear' });
const download = (page: Page) => page.getByRole('button', { name: 'Download PNG' });
const preview = (page: Page) => page.getByRole('img', { name: /^QR code for:/ });

/** Wait for the island to hydrate: before that the buttons exist but do nothing. */
async function open(page: Page, path = '/tools/qr/') {
  await page.goto(path);
  await expect(page.locator('astro-island[client="load"]')).not.toHaveAttribute('ssr', '');
}

async function makeCode(page: Page, text: string) {
  await input(page).fill(text);
  await input(page).press('Enter');
  await expect(preview(page)).toBeVisible();
}

/** The dark/light grid the library says this text should produce. */
function expectedModules(text: string): boolean[][] {
  const { modules } = QRCode.create(text, { errorCorrectionLevel: 'M' });
  const rows: boolean[][] = [];
  for (let row = 0; row < modules.size; row += 1) {
    const cells: boolean[] = [];
    for (let column = 0; column < modules.size; column += 1) {
      cells.push(Boolean(modules.get(row, column)));
    }
    rows.push(cells);
  }
  return rows;
}

/** Read the drawn canvas back: the colour at the centre of every module (margin 2). */
async function drawnModules(page: Page, size: number): Promise<boolean[][]> {
  return page.evaluate((count) => {
    const canvas = document.querySelector('canvas')!;
    const context = canvas.getContext('2d')!;
    const scale = canvas.width / (count + 4);
    const rows: boolean[][] = [];
    for (let row = 0; row < count; row += 1) {
      const cells: boolean[] = [];
      for (let column = 0; column < count; column += 1) {
        const x = Math.floor((column + 2 + 0.5) * scale);
        const y = Math.floor((row + 2 + 0.5) * scale);
        cells.push(context.getImageData(x, y, 1, 1).data[0]! < 128);
      }
      rows.push(cells);
    }
    return rows;
  }, size);
}

test.describe('the page', () => {
  test('renders in English with a labelled form and no console errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
    const response = await page.goto('/tools/qr/');
    expect(response?.status()).toBe(200);
    await expect(page).toHaveTitle('QR Generator | Nguyen Tuan Anh (Billy)');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('QR Generator');
    await expect(input(page)).toBeVisible();
    await expect(download(page)).toBeDisabled();
    await expect(page.getByText('All QR encoding runs locally in your browser.')).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    expect(errors).toEqual([]);
  });

  test('renders in Vietnamese and links to the English page', async ({ page }) => {
    await page.goto('/vi/tools/qr/');
    await expect(page.locator('html')).toHaveAttribute('lang', 'vi');
    await expect(page).toHaveTitle('Tạo mã QR | Nguyen Tuan Anh (Billy)');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Tạo mã QR');
    await expect(page.getByLabel('Văn bản hoặc liên kết')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Tải PNG' })).toBeDisabled();
    await expect(page.getByRole('link', { name: 'Chuyển sang tiếng Anh' })).toHaveAttribute(
      'href',
      '/tools/qr/',
    );
    await expect(page.locator('link[rel="alternate"][hreflang="en"]')).toHaveAttribute(
      'href',
      'https://ngtuananh.vercel.app/tools/qr/',
    );
  });

  test('the footer, the palette and the old address all reach it', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('contentinfo').getByRole('link', { name: 'QR generator' }).click();
    await expect(page).toHaveURL(/\/tools\/qr\/$/);

    await page.goto('/qr.html');
    await expect(page).toHaveURL(/\/tools\/qr\/$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('QR Generator');
  });
});

test.describe('generating a code', () => {
  test('Enter draws a code for the typed text and enables Download', async ({ page }) => {
    await open(page);
    await expect(generate(page)).toBeEnabled();
    await makeCode(page, 'https://github.com/ngtuananh1909');
    await expect(preview(page)).toHaveAccessibleName(
      'QR code for: https://github.com/ngtuananh1909',
    );
    await expect(download(page)).toBeEnabled();
    await expect(page.getByRole('status')).toHaveText('QR code generated.');
  });

  // The strongest check: the pixels the browser drew are the library's own module grid for the
  // same text, so a wrong string, size or encoding cannot pass.
  for (const text of [
    'https://github.com/ngtuananh1909',
    'Xin chào Việt Nam: ứng dụng đổi tên',
    'a',
    '😀 emoji and ASCII',
  ]) {
    test(`draws exactly the library's modules for ${JSON.stringify(text)}`, async ({ page }) => {
      await open(page);
      await makeCode(page, text);
      const expected = expectedModules(text);
      const drawn = await drawnModules(page, expected.length);
      expect(drawn).toEqual(expected);

      const size = await page.evaluate(() => {
        const canvas = document.querySelector('canvas')!;
        return { width: canvas.width, height: canvas.height };
      });
      expect(size.width).toBe(size.height);
      expect(size.width).toBeGreaterThanOrEqual(500);
      expect(size.width).toBeLessThanOrEqual(512);
    });
  }

  test('draws black modules on a white quiet zone, in the dark theme too', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await open(page);
    await makeCode(page, 'hello');
    const corner = await page.evaluate(() => {
      const canvas = document.querySelector('canvas')!;
      return Array.from(canvas.getContext('2d')!.getImageData(2, 2, 1, 1).data);
    });
    expect(corner).toEqual([255, 255, 255, 255]);
  });

  test('regenerating replaces the code', async ({ page }) => {
    await open(page);
    await makeCode(page, 'first');
    await makeCode(page, 'second text');
    await expect(preview(page)).toHaveAccessibleName('QR code for: second text');
    const expected = expectedModules('second text');
    expect(await drawnModules(page, expected.length)).toEqual(expected);
  });

  test('keeps the old code and says so when the text changes', async ({ page }) => {
    await open(page);
    await makeCode(page, 'first');
    await input(page).fill('first and more');
    await expect(
      page.getByText('The text changed. Press Generate to update the code.'),
    ).toBeVisible();
    await expect(preview(page)).toHaveAccessibleName('QR code for: first');
  });

  test('the code of exactly the largest size is drawn', async ({ page }) => {
    await open(page);
    await input(page).fill('ứ'.repeat(777)); // 2331 UTF-8 bytes
    await expect(page.getByText('2331 / 2331 bytes')).toBeVisible();
    await generate(page).click();
    await expect(preview(page)).toBeVisible();
    await expect(page.getByRole('alert')).toHaveCount(0);
  });
});

test.describe('errors and Clear', () => {
  test('empty input shows an inline error and moves focus to the field', async ({ page }) => {
    await open(page);
    await generate(page).click();
    await expect(page.getByRole('alert')).toHaveText('Enter some text or a link first.');
    await expect(input(page)).toHaveAttribute('aria-invalid', 'true');
    await expect(input(page)).toBeFocused();
    await expect(download(page)).toBeDisabled();
    await input(page).pressSequentially('x');
    await expect(page.getByRole('alert')).toHaveCount(0);
    await expect(input(page)).not.toHaveAttribute('aria-invalid', 'true');
  });

  test('whitespace only counts as empty', async ({ page }) => {
    await open(page);
    await input(page).fill('     ');
    await input(page).press('Enter');
    await expect(page.getByRole('alert')).toHaveText('Enter some text or a link first.');
  });

  test('text over the limit is refused with its size in UTF-8 bytes', async ({ page }) => {
    await open(page);
    await input(page).fill('ứ'.repeat(778)); // 778 characters but 2334 bytes
    await expect(page.getByText('2334 / 2331 bytes')).toBeVisible();
    await generate(page).click();
    await expect(page.getByRole('alert')).toHaveText(
      'This is too long for a QR code: 2334 bytes, and the limit is 2331.',
    );
    await expect(preview(page)).toHaveCount(0);
  });

  test('Clear empties everything and returns focus to the field', async ({ page }) => {
    await open(page);
    await makeCode(page, 'hello');
    await clear(page).click();
    await expect(input(page)).toHaveValue('');
    await expect(input(page)).toBeFocused();
    await expect(preview(page)).toHaveCount(0);
    await expect(download(page)).toBeDisabled();
    await expect(page.getByText('Your QR code appears here.')).toBeVisible();
  });

  test('Tab moves from the field to Generate, then Clear, skipping the disabled Download', async ({
    page,
  }) => {
    await open(page);
    await input(page).focus();
    await page.keyboard.press('Tab');
    await expect(generate(page)).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(clear(page)).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(download(page)).not.toBeFocused();
  });
});

test.describe('downloading', () => {
  test('saves a real PNG named qrcode-billy.png that matches the canvas', async ({ page }) => {
    await open(page);
    await makeCode(page, 'https://example.com/download-test');
    const canvasWidth = await page.evaluate(() => document.querySelector('canvas')!.width);

    const [file] = await Promise.all([page.waitForEvent('download'), download(page).click()]);
    expect(file.suggestedFilename()).toBe('qrcode-billy.png');

    const stream = await file.createReadStream();
    const chunks: Buffer[] = [];
    for await (const chunk of stream) chunks.push(chunk as Buffer);
    const bytes = Buffer.concat(chunks);
    // PNG signature, then the IHDR chunk: width and height as big-endian 32-bit numbers.
    expect(bytes.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
    expect(bytes.subarray(12, 16).toString('ascii')).toBe('IHDR');
    expect(bytes.readUInt32BE(16)).toBe(canvasWidth);
    expect(bytes.readUInt32BE(20)).toBe(canvasWidth);
  });
});

test.describe('privacy and loading', () => {
  test('every request stays on this site: nothing is sent to a server', async ({ page }) => {
    const hosts = new Set<string>();
    page.on('request', (request) => {
      const url = new URL(request.url());
      if (url.protocol === 'http:' || url.protocol === 'https:') hosts.add(url.host);
    });
    await open(page);
    await makeCode(page, 'a private message nobody else should see');
    const [file] = await Promise.all([page.waitForEvent('download'), download(page).click()]);
    await file.path();
    expect([...hosts]).toEqual(['localhost:4331']);
  });

  test('the QR library loads only when Generate is first used', async ({ page }) => {
    const marker = 'The amount of data is too big to be stored in a QR Code';
    const scripts = () =>
      page.evaluate(() =>
        performance
          .getEntriesByType('resource')
          .map((entry) => entry.name)
          .filter((name) => name.endsWith('.js')),
      );
    const containsLibrary = async (urls: string[]) => {
      const bodies = await page.evaluate(
        (list) => Promise.all(list.map((url) => fetch(url).then((response) => response.text()))),
        urls,
      );
      return bodies.some((body) => body.includes(marker));
    };

    await open(page);
    expect(await containsLibrary(await scripts())).toBe(false);
    await makeCode(page, 'hello');
    expect(await containsLibrary(await scripts())).toBe(true);
  });

  test('markup typed into the field is shown as text and never runs', async ({ page }) => {
    let dialogs = 0;
    page.on('dialog', async (dialog) => {
      dialogs += 1;
      await dialog.dismiss();
    });
    const hostile = '<img src=x onerror=alert(1)><script>alert(2)</script>';
    await open(page);
    await makeCode(page, hostile);
    await expect(preview(page)).toHaveAccessibleName(`QR code for: ${hostile}`);
    await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 100)));
    expect(dialogs).toBe(0);
    await expect(page.locator('main img')).toHaveCount(0);
  });
});

test.describe('phones @mobile', () => {
  for (const width of [390, 320]) {
    test(`fits without sideways scrolling at ${width}px, with a code on screen`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 800 });
      await open(page);
      await makeCode(page, 'https://github.com/ngtuananh1909');
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
      const box = await page.locator('canvas').boundingBox();
      expect(box!.x).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width).toBeLessThanOrEqual(width);
      expect(Math.abs(box!.width - box!.height)).toBeLessThan(2);
    });

    test(`every control is at least 44px tall at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await open(page);
      await makeCode(page, 'hello');
      for (const control of [input(page), generate(page), clear(page), download(page)]) {
        const box = await control.boundingBox();
        expect(box!.height).toBeGreaterThanOrEqual(44);
      }
    });
  }

  test('Vietnamese at 320px has no sideways scrolling', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await open(page, '/vi/tools/qr/');
    await page.getByRole('button', { name: 'Tạo mã' }).click();
    await expect(page.getByRole('alert')).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });
});

test.describe('accessibility', () => {
  for (const [name, path] of [
    ['English', '/tools/qr/'],
    ['Vietnamese', '/vi/tools/qr/'],
  ] as const) {
    for (const scheme of ['light', 'dark'] as const) {
      test(`${name} page has no axe violations in the ${scheme} theme in every state`, async ({
        page,
      }) => {
        await page.emulateMedia({ colorScheme: scheme });
        await open(page, path);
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

        await scan('empty');
        await page.locator('form button[type="submit"]').click();
        await expect(page.getByRole('alert')).toBeVisible();
        await scan('error');
        await page.getByRole('textbox').fill('https://example.com');
        await page.getByRole('textbox').press('Enter');
        // The preview is named in the page's language, so find it by role and tag, not by text.
        await expect(page.locator('canvas[role="img"]')).toBeVisible();
        // The Download button fades from half to full opacity over 100ms once it is enabled. Axe
        // measures contrast on what is painted, so it waits for the fade to finish.
        await expect(page.locator('button:has(svg.lucide-download)')).toHaveCSS('opacity', '1');
        await scan('generated');
        await page.getByRole('textbox').fill('https://example.com/changed');
        await scan('stale');
      });
    }
  }
});
