import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { skipBoot } from './desktop-helpers';

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

const workspace = (page: Page) => page.locator('main#main');
const terminal = (page: Page) =>
  page.locator('[data-window="terminal"], [data-mobile-app="terminal"]');
const field = (page: Page) =>
  terminal(page).getByRole('textbox', { name: /^(Terminal command|Lệnh terminal)$/ });
const log = (page: Page) => terminal(page).getByRole('log');
const lines = async (page: Page) => log(page).locator('[data-line]').allTextContents();

async function open(page: Page, path = '/desktop/') {
  await skipBoot(page);
  await page.goto(path);
  await expect(workspace(page)).toBeVisible();
  await expect(field(page)).toBeVisible();
}

async function type(page: Page, line: string) {
  await field(page).fill(line);
  await page.keyboard.press('Enter');
}

/** Send a paste event with this text, as a browser does for Ctrl+V. */
async function paste(page: Page, text: string) {
  await field(page).evaluate((element, value) => {
    const data = new DataTransfer();
    data.setData('text/plain', value);
    element.dispatchEvent(
      new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }),
    );
  }, text);
}

test.describe('the terminal window', () => {
  test('opens with the desktop, beside Welcome, without taking keyboard focus', async ({
    page,
  }) => {
    await open(page);
    await expect(terminal(page)).toHaveAttribute('data-focused', 'true');
    // The links at the top of the page stay first in the Tab order.
    await expect(field(page)).not.toBeFocused();
    const welcome = await page.locator('[data-window="welcome"]').boundingBox();
    const box = await terminal(page).boundingBox();
    // On a 1280px screen the two windows sit side by side.
    expect(box!.x).toBeGreaterThanOrEqual(welcome!.x + welcome!.width);
    const text = (await lines(page)).join('\n');
    expect(text).toContain('a simulated terminal');
    expect(text).toContain('Type "help"');
  });

  test('walks through the portfolio: cd, ls, cat', async ({ page }) => {
    await open(page);
    await type(page, 'cd projects');
    await expect(terminal(page)).toContainText('billy@arch:~/projects$');
    await type(page, 'ls');
    const listing = (await lines(page)).find((line) => line.includes('finpilot.md'));
    expect(listing).toContain('scrum.md');
    await type(page, 'cat finpilot.md');
    expect(await lines(page)).toContain('# FinPilot');
    expect((await lines(page)).join('\n')).toContain('Stack:');
  });

  test('shows the real content of the site, and never a Codeforces handle or a phone number', async ({
    page,
  }) => {
    await open(page);
    await type(page, 'cat README.md');
    const readme = (await lines(page)).join('\n');
    expect(readme).toContain('nta1909k7@gmail.com');
    expect(readme).not.toContain('tuananh190907');
    expect(readme.toLowerCase()).not.toContain('codeforces');
    expect(readme).not.toMatch(/\+?\d[\d\s-]{8,}\d/);
  });

  test('the up arrow recalls the last line and Enter runs it again', async ({ page }) => {
    await open(page);
    await type(page, 'echo hello');
    await page.keyboard.press('ArrowUp');
    await expect(field(page)).toHaveValue('echo hello');
    await page.keyboard.press('Enter');
    expect((await lines(page)).filter((line) => line === 'hello')).toHaveLength(2);
  });

  test('Tab completes a command and a path', async ({ page }) => {
    await open(page);
    await field(page).fill('cd pro');
    await page.keyboard.press('Tab');
    await expect(field(page)).toHaveValue('cd projects/');
    await page.keyboard.press('Enter');
    await field(page).fill('cat fin');
    await page.keyboard.press('Tab');
    await expect(field(page)).toHaveValue('cat finpilot.md ');
  });

  test('suggests a command for a typo, and marks the error', async ({ page }) => {
    await open(page);
    await type(page, 'lss');
    await expect(log(page).getByText('zsh: command not found: lss')).toHaveAttribute(
      'data-tone',
      'error',
    );
    await expect(log(page).getByText('zsh: did you mean "ls"?')).toBeVisible();
  });

  test('clear empties the screen', async ({ page }) => {
    await open(page);
    await type(page, 'clear');
    expect(await lines(page)).toEqual([]);
    await expect(field(page)).toBeFocused();
  });

  test('a dock click on the terminal puts the cursor back in the field', async ({ page }) => {
    await open(page);
    await page.locator('[data-window="welcome"]').getByRole('heading').click();
    await expect(field(page)).not.toBeFocused();
    await page
      .getByRole('navigation', { name: 'Applications' })
      .getByRole('button', { name: /^Terminal/ })
      .click();
    await expect(field(page)).toBeFocused();
  });
});

test.describe('hostile input', () => {
  test('HTML typed as a command stays text, and nothing runs', async ({ page }) => {
    const dialogs: string[] = [];
    page.on('dialog', (dialog) => {
      dialogs.push(dialog.message());
      void dialog.dismiss();
    });
    await open(page);
    await type(page, '<img src=x onerror=alert(1)>');
    await type(page, 'echo "<script>alert(2)</script>" <svg onload=alert(3)>');
    await type(page, 'echo $(alert(4)) `alert(5)`');
    await type(page, 'javascript:alert(6)');
    await page.waitForTimeout(300);
    expect(dialogs).toEqual([]);
    expect(await log(page).locator('img, script, svg, a, b, i').count()).toBe(0);
    expect(await lines(page)).toContain('billy@arch:~$ <img src=x onerror=alert(1)>');
  });

  test('pasted line breaks never run anything', async ({ page }) => {
    await open(page);
    const before = (await lines(page)).length;
    await paste(page, 'ls\nwhoami\npwd\n');
    await expect(field(page)).toHaveValue('ls whoami pwd ');
    expect(await lines(page)).toHaveLength(before);
  });

  test('10,000 pasted characters are cut at 512 and run nothing', async ({ page }) => {
    await open(page);
    const before = (await lines(page)).length;
    await paste(page, 'x'.repeat(10_000));
    expect((await field(page).inputValue()).length).toBe(512);
    expect(await lines(page)).toHaveLength(before);
  });

  test('10,000 characters set all at once are cut at 512 too', async ({ page }) => {
    await open(page);
    await field(page).fill('y'.repeat(10_000));
    expect((await field(page).inputValue()).length).toBeLessThanOrEqual(512);
  });

  test('terminal escape sequences are shown as text, not interpreted', async ({ page }) => {
    await open(page);
    await field(page).click();
    await paste(page, 'echo \u001b[2J\u001b[31mred');
    await page.keyboard.press('Enter');
    expect((await lines(page)).at(-1)).toBe('[2J[31mred');
  });
});

test.describe('the keyboard is never trapped', () => {
  test('Tab with nothing to complete moves focus out of the field, Shift+Tab comes back', async ({
    page,
  }) => {
    await open(page);
    await field(page).click();
    await expect(field(page)).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(field(page)).not.toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await expect(field(page)).toBeFocused();
  });

  test('a second Tab on a list of choices moves focus on', async ({ page }) => {
    await open(page);
    await field(page).fill('c');
    await page.keyboard.press('Tab');
    await expect(field(page)).toBeFocused();
    expect(await lines(page)).toContain('cat  cd  clear  codeforces');
    await page.keyboard.press('Tab');
    await expect(field(page)).not.toBeFocused();
  });

  test('Shift+Tab from the field reaches the window buttons', async ({ page }) => {
    await open(page);
    await field(page).click();
    await page.keyboard.press('Shift+Tab');
    const where = await page.evaluate(() => {
      const element = document.activeElement;
      return { tag: element?.tagName, inTerminal: !!element?.closest('[data-window="terminal"]') };
    });
    expect(where).toEqual({ tag: 'BUTTON', inTerminal: true });
  });
});

test.describe('a long session', () => {
  test('stays responsive and keeps the newest line in view', async ({ page }) => {
    await open(page);
    for (let i = 0; i < 120; i += 1) await type(page, 'help');
    expect((await lines(page)).length).toBeLessThanOrEqual(500);
    await type(page, 'echo the-last-line');
    const last = log(page).locator('[data-line]').last();
    await expect(last).toHaveText('the-last-line');
    await expect(last).toBeInViewport();
    // The scrolling area is the terminal's own, not the page.
    const pageScrolls = await page.evaluate(
      () => document.documentElement.scrollHeight > document.documentElement.clientHeight,
    );
    expect(pageScrolls).toBe(false);
  });

  test('output can be selected without the cursor jumping into the field', async ({ page }) => {
    await open(page);
    await type(page, 'whoami');
    const line = log(page).getByText('Nguyen Tuan Anh (Billy)');
    await line.dblclick();
    const selected = await page.evaluate(() => window.getSelection()?.toString() ?? '');
    expect(selected.length).toBeGreaterThan(0);
    await expect(field(page)).not.toBeFocused();
  });
});

test.describe('in Vietnamese', () => {
  test('uses Vietnamese text and keeps typed Vietnamese and emoji intact', async ({ page }) => {
    await open(page, '/vi/desktop/');
    expect((await lines(page)).join('\n')).toContain('Gõ "help"');
    await type(page, 'echo Xin chào 😀 ứng dụng');
    expect((await lines(page)).at(-1)).toBe('Xin chào 😀 ứng dụng');
    await type(page, 'lss');
    await expect(log(page).getByText('zsh: không tìm thấy lệnh: lss')).toBeVisible();
  });
});

test.describe('accessibility', () => {
  for (const [name, path] of [
    ['English', '/desktop/'],
    ['Vietnamese', '/vi/desktop/'],
  ] as const) {
    for (const scheme of ['light', 'dark'] as const) {
      test(`the ${name} terminal has no axe violations in the ${scheme} theme`, async ({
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
        await scan('start');
        await type(page, 'help');
        await type(page, 'lss');
        await type(page, 'tree');
        await scan('after commands');
      });
    }
  }
});

test.describe('portfolio commands and mobile quick keys', () => {
  test('open qr opens the QR window, open scrum navigates, and exit returns home', async ({
    page,
  }) => {
    await open(page);
    await type(page, 'neofetch');
    await expect(log(page)).toContainText('Arch Linux');
    await expect(log(page)).toContainText('web browser (simulated)');

    await type(page, 'open qr');
    await expect(page.locator('[data-window="qr"]')).toBeVisible();

    await open(page);
    await type(page, 'open scrum');
    await expect(page).toHaveURL(/\/projects\/scrum\/$/);

    await open(page);
    await type(page, 'exit');
    await expect(page).toHaveURL(/\/$/);
  });

  test('quick-key toolbar is hidden on desktop and usable on @mobile', async ({
    page,
    isMobile,
  }) => {
    await open(page, isMobile ? '/desktop/?app=terminal' : '/desktop/');
    const toolbar = terminal(page).getByRole('group', {
      name: /^(Quick terminal keys|Phím nhanh terminal)$/,
    });
    if (!isMobile) {
      await expect(toolbar).toBeHidden();
      return;
    }

    await expect(toolbar).toBeVisible();
    const buttons = toolbar.getByRole('button');
    const count = await buttons.count();
    expect(count).toBe(5);
    for (let i = 0; i < count; i += 1) {
      const box = await buttons.nth(i).boundingBox();
      expect(box!.width).toBeGreaterThanOrEqual(44);
      expect(box!.height).toBeGreaterThanOrEqual(44);
    }

    await field(page).fill('cd pro');
    await buttons.nth(0).click();
    await expect(field(page)).toHaveValue('cd projects/');
    await expect(field(page)).toBeFocused();

    await buttons.nth(3).click();
    await expect(log(page)).toContainText('Commands:');
    await expect(field(page)).toBeFocused();
  });
});
