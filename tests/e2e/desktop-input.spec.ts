import { expect, test, type Locator, type Page } from '@playwright/test';
import { TITLEBAR_CONTROLS_WIDTH } from '../../src/features/desktop/geometry';
import { skipBoot } from './desktop-helpers';

const frame = (page: Page, appId: string) => page.locator(`[data-window="${appId}"]`);
const titlebar = (page: Page, appId: string) => frame(page, appId).locator('[data-titlebar]');
const handle = (page: Page, appId: string, which: 'e' | 's' | 'se') =>
  frame(page, appId).locator(`[data-resize-handle="${which}"]`);
const workspace = (page: Page) => page.locator('main[data-workspace]');
/** The dock button of an app, which raises its window whatever lies on top of it. */
const dock = (page: Page, appId: string) => page.locator(`[data-dock-app="${appId}"]`);

async function open(page: Page, path = '/desktop/?app=qr') {
  await skipBoot(page);
  await page.goto(path);
  await expect(workspace(page)).toBeVisible();
  await expect(frame(page, 'welcome')).toBeVisible();
  if (path.includes('app=qr')) await expect(frame(page, 'qr')).toBeVisible();
}

async function box(locator: Locator) {
  const result = await locator.boundingBox();
  expect(result).not.toBeNull();
  return result!;
}

/** A point on the window's titlebar that is not on one of its buttons. */
async function grabPoint(page: Page, appId: string) {
  const bar = await box(titlebar(page, appId));
  return { x: bar.x + 100, y: bar.y + bar.height / 2 };
}

/**
 * A point on the window's titlebar that is on screen and not on its buttons, wherever the window
 * is: a window pushed off the left edge shows only the right end of its titlebar, and one pushed
 * off the right edge shows only the left end.
 */
async function visibleGrabPoint(page: Page, appId: string) {
  const bar = await box(titlebar(page, appId));
  const area = await box(workspace(page));
  const left = Math.max(bar.x, area.x);
  const right = Math.min(bar.x + bar.width - TITLEBAR_CONTROLS_WIDTH, area.x + area.width);
  expect(right - left, `${appId}: some plain titlebar is on screen`).toBeGreaterThan(40);
  return { x: left + Math.min(24, (right - left) / 2), y: bar.y + bar.height / 2 };
}

async function dragFrom(page: Page, from: { x: number; y: number }, dx: number, dy: number) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + dx, from.y + dy, { steps: 8 });
  await page.mouse.up();
}

test.describe('dragging', () => {
  test('moves a window by the distance the mouse moved', async ({ page }) => {
    await open(page);
    const before = await box(frame(page, 'qr'));
    await dragFrom(page, await grabPoint(page, 'qr'), 120, 60);
    const after = await box(frame(page, 'qr'));
    expect(after.x).toBeCloseTo(before.x + 120, 0);
    expect(after.y).toBeCloseTo(before.y + 60, 0);
    expect(after.width).toBeCloseTo(before.width, 0);
  });

  test('keeps following the mouse when it moves over another window', async ({ page }) => {
    await open(page);
    const welcome = await box(frame(page, 'welcome'));
    const before = await box(frame(page, 'qr'));
    // Drag the QR window up and left, across the Welcome window.
    await dragFrom(page, await grabPoint(page, 'qr'), -40, -40);
    const after = await box(frame(page, 'qr'));
    expect(after.x).toBeCloseTo(before.x - 40, 0);
    expect(welcome.width).toBeGreaterThan(0);
    expect(await box(frame(page, 'welcome'))).toEqual(welcome); // the other window did not move
  });

  test('does not start from a button in the titlebar', async ({ page }) => {
    await open(page);
    const before = await box(frame(page, 'qr'));
    const button = await box(frame(page, 'qr').getByRole('button', { name: 'Maximize QR Tool' }));
    // Press the maximize button, move away, and release elsewhere: no click, and no drag.
    await page.mouse.move(button.x + button.width / 2, button.y + button.height / 2);
    await page.mouse.down();
    await page.mouse.move(button.x + 200, button.y + 120, { steps: 6 });
    await page.mouse.up();
    expect(await box(frame(page, 'qr'))).toEqual(before);
  });

  test('does not select text on the page while dragging', async ({ page }) => {
    await open(page);
    await dragFrom(page, await grabPoint(page, 'qr'), 200, 100);
    expect(await page.evaluate(() => window.getSelection()?.toString() ?? '')).toBe('');
  });

  test('raises the window that is dragged', async ({ page }) => {
    await open(page);
    const z = (id: string) =>
      frame(page, id).evaluate((element) => Number(getComputedStyle(element).zIndex));
    expect(await z('qr')).toBeGreaterThan(await z('welcome'));
    await dragFrom(page, await grabPoint(page, 'welcome'), 10, 10);
    expect(await z('welcome')).toBeGreaterThan(await z('qr'));
    await expect(frame(page, 'welcome')).toHaveAttribute('data-focused', 'true');
  });

  test('cannot drag a maximized window', async ({ page }) => {
    await open(page);
    await frame(page, 'qr').getByRole('button', { name: 'Maximize QR Tool' }).click();
    const before = await box(frame(page, 'qr'));
    await dragFrom(page, await grabPoint(page, 'qr'), 100, 100);
    expect(await box(frame(page, 'qr'))).toEqual(before);
  });

  test('a window dragged far off screen keeps its titlebar inside the area', async ({ page }) => {
    await open(page);
    const area = await box(workspace(page));
    const start = await grabPoint(page, 'qr');

    // Far to the bottom right, even beyond the browser window.
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    await page.mouse.move(area.x + area.width + 600, area.y + area.height + 600, { steps: 10 });
    await page.mouse.up();
    let now = await box(frame(page, 'qr'));
    expect(now.x).toBeLessThan(area.x + area.width);
    expect(now.x).toBeGreaterThanOrEqual(area.x + area.width - 96 - 1);
    expect(now.y).toBeLessThan(area.y + area.height);
    const bar = await box(titlebar(page, 'qr'));
    expect(bar.y + bar.height).toBeLessThanOrEqual(area.y + area.height + 1);

    // And back to the far top left, from the part of the titlebar that is still on screen.
    const farRight = now;
    const again = await visibleGrabPoint(page, 'qr');
    await page.mouse.move(again.x, again.y);
    await page.mouse.down();
    await page.mouse.move(-800, -800, { steps: 10 });
    await page.mouse.up();
    now = await box(frame(page, 'qr'));
    // It really travelled to the other side, not merely stayed where it was.
    expect(now.x).toBeLessThan(farRight.x - 400);
    expect(now.x + now.width).toBeGreaterThanOrEqual(area.x + 96 + TITLEBAR_CONTROLS_WIDTH - 1);
    expect(now.x).toBeLessThan(area.x); // hanging off the left edge
    expect(now.y).toBeGreaterThanOrEqual(area.y - 1);

    // The window can be grabbed again where it is, by the plain part of its titlebar.
    await dragFrom(page, await visibleGrabPoint(page, 'qr'), 200, 150);
    const recovered = await box(frame(page, 'qr'));
    expect(recovered.x).toBeGreaterThan(now.x + 150);
  });

  test('works with a finger: touch drag moves the window and does not scroll the page', async ({
    browser,
  }) => {
    const context = await browser.newContext({
      hasTouch: true,
      viewport: { width: 1000, height: 700 },
    });
    const page = await context.newPage();
    await open(page);
    const session = await context.newCDPSession(page);
    const from = await grabPoint(page, 'qr');
    const before = await box(frame(page, 'qr'));

    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', x: number, y: number) =>
      session.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }],
      });
    await touch('touchStart', from.x, from.y);
    for (let step = 1; step <= 6; step += 1) {
      await touch('touchMove', from.x + step * 20, from.y + step * 10);
    }
    await touch('touchEnd', from.x + 120, from.y + 60);

    await expect.poll(async () => (await box(frame(page, 'qr'))).x).toBeCloseTo(before.x + 120, 0);
    expect((await box(frame(page, 'qr'))).y).toBeCloseTo(before.y + 60, 0);
    expect(await page.evaluate(() => window.scrollY + window.scrollX)).toBe(0);
    await context.close();
  });
});

test.describe('the titlebar buttons and the left edge', () => {
  test('TITLEBAR_CONTROLS_WIDTH is at least as wide as the real buttons', async ({ page }) => {
    await open(page);
    const frameBox = await box(frame(page, 'qr'));
    const first = await box(frame(page, 'qr').getByRole('button', { name: 'Minimize QR Tool' }));
    const real = frameBox.x + frameBox.width - first.x;
    expect(real).toBeGreaterThan(80);
    expect(real).toBeLessThanOrEqual(TITLEBAR_CONTROLS_WIDTH);
  });

  // The mouse cannot grab a window by its buttons, so a window pushed off the left edge must leave
  // some plain titlebar showing. Found by an e2e that could not drag a window back again.
  test('a window pushed off the left edge can still be dragged back with the mouse', async ({
    page,
  }) => {
    await open(page);
    const area = await box(workspace(page));
    await dragFrom(page, await grabPoint(page, 'qr'), -3000, 0);
    const pushed = await box(frame(page, 'qr'));
    expect(pushed.x).toBeLessThan(area.x); // really hanging off the left edge

    // A point of the visible titlebar that is not one of the buttons.
    const visibleEnd = pushed.x + pushed.width;
    const grabX = area.x + 40;
    expect(visibleEnd - TITLEBAR_CONTROLS_WIDTH).toBeGreaterThan(grabX);
    const bar = await box(titlebar(page, 'qr'));
    const onBar = await page.evaluate(
      ([x, y]) => document.elementFromPoint(x!, y!)?.closest('[data-titlebar]') instanceof Element,
      [grabX, bar.y + bar.height / 2],
    );
    expect(onBar).toBe(true);
    const target = await page.evaluate(
      ([x, y]) => document.elementFromPoint(x!, y!)?.closest('button') instanceof Element,
      [grabX, bar.y + bar.height / 2],
    );
    expect(target, 'the grab point must not be a button').toBe(false);

    await dragFrom(page, { x: grabX, y: bar.y + bar.height / 2 }, 400, 20);
    const back = await box(frame(page, 'qr'));
    expect(back.x).toBeGreaterThan(pushed.x + 300);
  });
});

test.describe('resizing', () => {
  test('the corner handle resizes without moving the window', async ({ page }) => {
    await open(page);
    const before = await box(frame(page, 'qr'));
    const grip = await box(handle(page, 'qr', 'se'));
    await dragFrom(page, { x: grip.x + grip.width / 2, y: grip.y + grip.height / 2 }, 60, 40);
    const after = await box(frame(page, 'qr'));
    expect(after.x).toBeCloseTo(before.x, 0);
    expect(after.y).toBeCloseTo(before.y, 0);
    expect(after.width).toBeCloseTo(before.width + 60, 0);
    expect(after.height).toBeCloseTo(before.height + 40, 0);
  });

  test('the east and south edges resize one direction each', async ({ page }) => {
    await open(page);
    const start = await box(frame(page, 'qr'));
    const east = await box(handle(page, 'qr', 'e'));
    await dragFrom(page, { x: east.x + east.width / 2, y: east.y + east.height / 2 }, 50, 80);
    let now = await box(frame(page, 'qr'));
    expect(now.width).toBeCloseTo(start.width + 50, 0);
    expect(now.height).toBeCloseTo(start.height, 0);

    const south = await box(handle(page, 'qr', 's'));
    await dragFrom(page, { x: south.x + south.width / 2, y: south.y + south.height / 2 }, 90, 30);
    now = await box(frame(page, 'qr'));
    expect(now.width).toBeCloseTo(start.width + 50, 0);
    expect(now.height).toBeCloseTo(start.height + 30, 0);
  });

  test('stops at the minimum size', async ({ page }) => {
    await open(page);
    const grip = await box(handle(page, 'qr', 'se'));
    await dragFrom(page, { x: grip.x + 8, y: grip.y + 8 }, -3000, -3000);
    const after = await box(frame(page, 'qr'));
    expect(after.width).toBeCloseTo(320, 0);
    expect(after.height).toBeCloseTo(200, 0);
  });

  test('stops at the edge of the window area', async ({ page }) => {
    await open(page);
    const area = await box(workspace(page));
    const grip = await box(handle(page, 'qr', 'se'));
    await dragFrom(page, { x: grip.x + 8, y: grip.y + 8 }, 3000, 3000);
    const after = await box(frame(page, 'qr'));
    expect(after.x + after.width).toBeCloseTo(area.x + area.width, 0);
    expect(after.y + after.height).toBeCloseTo(area.y + area.height, 0);
  });

  test('the contents of a resized window follow its size', async ({ page }) => {
    await open(page);
    const grip = await box(handle(page, 'qr', 'se'));
    await dragFrom(page, { x: grip.x + 8, y: grip.y + 8 }, -400, -150);
    // A window smaller than its contents scrolls inside itself instead of overflowing.
    const scrolls = await frame(page, 'qr').evaluate((element) => {
      const body = element.querySelector<HTMLElement>('[data-titlebar] ~ div')!;
      return body.scrollHeight > body.clientHeight || body.scrollWidth > body.clientWidth;
    });
    expect(scrolls).toBe(true);
    const outer = await box(frame(page, 'qr'));
    const area = await box(workspace(page));
    expect(outer.x + outer.width).toBeLessThanOrEqual(area.x + area.width + 1);
  });

  test('a maximized window has no handles', async ({ page }) => {
    await open(page);
    await frame(page, 'qr').getByRole('button', { name: 'Maximize QR Tool' }).click();
    await expect(frame(page, 'qr').locator('[data-resize-handle]')).toHaveCount(0);
  });
});

test.describe('the keyboard', () => {
  test('Alt and the arrows move the focused window 16 pixels at a time', async ({ page }) => {
    await open(page);
    await frame(page, 'qr').getByRole('button', { name: 'Close QR Tool' }).focus();
    const before = await box(frame(page, 'qr'));
    await page.keyboard.press('Alt+ArrowRight');
    await page.keyboard.press('Alt+ArrowRight');
    await page.keyboard.press('Alt+ArrowDown');
    const after = await box(frame(page, 'qr'));
    expect(after.x).toBeCloseTo(before.x + 32, 0);
    expect(after.y).toBeCloseTo(before.y + 16, 0);
    await page.keyboard.press('Alt+ArrowLeft');
    await page.keyboard.press('Alt+ArrowUp');
    const back = await box(frame(page, 'qr'));
    expect(back.x).toBeCloseTo(before.x + 16, 0);
    expect(back.y).toBeCloseTo(before.y, 0);
  });

  test('Alt, Shift and the arrows resize it', async ({ page }) => {
    await open(page);
    await frame(page, 'qr').getByRole('button', { name: 'Close QR Tool' }).focus();
    const before = await box(frame(page, 'qr'));
    await page.keyboard.press('Alt+Shift+ArrowRight');
    await page.keyboard.press('Alt+Shift+ArrowDown');
    let after = await box(frame(page, 'qr'));
    expect(after.width).toBeCloseTo(before.width + 16, 0);
    expect(after.height).toBeCloseTo(before.height + 16, 0);
    expect(after.x).toBeCloseTo(before.x, 0);
    await page.keyboard.press('Alt+Shift+ArrowLeft');
    await page.keyboard.press('Alt+Shift+ArrowUp');
    after = await box(frame(page, 'qr'));
    expect(after.width).toBeCloseTo(before.width, 0);
    expect(after.height).toBeCloseTo(before.height, 0);
  });

  test('Alt and Left does not take the page back', async ({ page }) => {
    await page.goto('/projects/');
    await open(page);
    await frame(page, 'qr').getByRole('button', { name: 'Close QR Tool' }).focus();
    await page.keyboard.press('Alt+ArrowLeft');
    await expect(page).toHaveURL(/\/desktop\//);
  });

  test('the text field in the QR window keeps Alt and the arrows', async ({ page }) => {
    await open(page);
    const before = await box(frame(page, 'qr'));
    await frame(page, 'qr').getByLabel('Text or URL').fill('word another');
    await frame(page, 'qr').getByLabel('Text or URL').press('Alt+ArrowLeft');
    await frame(page, 'qr').getByLabel('Text or URL').press('Alt+Shift+ArrowRight');
    expect(await box(frame(page, 'qr'))).toEqual(before);
  });

  test('the window that has focus is the one that moves', async ({ page }) => {
    await open(page);
    const welcomeBefore = await box(frame(page, 'welcome'));
    await frame(page, 'welcome').getByRole('button', { name: 'Close Welcome' }).focus();
    await page.keyboard.press('Alt+ArrowRight');
    const welcomeAfter = await box(frame(page, 'welcome'));
    expect(welcomeAfter.x).toBeCloseTo(welcomeBefore.x + 16, 0);
  });

  test('the shortcuts are explained in the Welcome window', async ({ page }) => {
    await open(page);
    await expect(
      frame(page, 'welcome').getByText('Alt + arrow keys move the focused window.', {
        exact: false,
      }),
    ).toBeVisible();
  });
});

// Review focus 2: the viewport shrinks after a window was dragged near an edge.
test.describe('a smaller browser window', () => {
  test('keeps every titlebar reachable after windows were dragged near the edges', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await open(page);

    // Drag the QR window to the bottom right and the Welcome window to the top right.
    const area = await box(workspace(page));
    const qrGrab = await grabPoint(page, 'qr');
    await dragFrom(page, qrGrab, area.width - qrGrab.x - 150, area.height - qrGrab.y - 60);
    const welcomeGrab = await grabPoint(page, 'welcome');
    await dragFrom(page, welcomeGrab, area.width - welcomeGrab.x - 120, -welcomeGrab.y + 70);

    await page.setViewportSize({ width: 800, height: 520 });
    const smaller = await box(workspace(page));
    for (const id of ['qr', 'welcome']) {
      // These windows were dragged mostly off screen on purpose, so the rule is that the titlebar
      // stays reachable, not that the whole window comes back inside.
      await expect
        .poll(async () => (await box(titlebar(page, id))).x, {
          message: `${id} has been pulled back so its titlebar can be reached`,
        })
        .toBeLessThan(smaller.x + smaller.width - 90);
      const bar = await box(titlebar(page, id));
      expect(bar.x).toBeLessThan(smaller.x + smaller.width - 90);
      expect(bar.x + bar.width).toBeGreaterThan(smaller.x + 90);
      expect(bar.y).toBeGreaterThanOrEqual(smaller.y - 1);
      expect(bar.y + bar.height).toBeLessThanOrEqual(smaller.y + smaller.height + 1);

      // A titlebar that is reachable is one that can really be grabbed. Another window may lie on
      // top of it, which is normal: the way to it is then the dock, which raises the window.
      await dock(page, id).click();
      await expect(frame(page, id)).toHaveAttribute('data-focused', 'true');
      const before = await box(frame(page, id));
      const grab = await visibleGrabPoint(page, id);
      const hit = await page.evaluate(
        ([x, y]) =>
          document.elementFromPoint(x!, y!)?.closest('[data-titlebar]') instanceof Element,
        [grab.x, grab.y],
      );
      expect(hit, `${id}: the point on its titlebar is really on its titlebar`).toBe(true);
      await dragFrom(page, grab, -30, 10);
      expect((await box(frame(page, id))).x).toBeLessThan(before.x);
    }
  });

  test('a maximized window follows the area, and Restore afterwards fits', async ({ page }) => {
    await page.setViewportSize({ width: 1200, height: 800 });
    await open(page);
    await frame(page, 'qr').getByRole('button', { name: 'Maximize QR Tool' }).click();
    await page.setViewportSize({ width: 700, height: 500 });
    const small = await box(workspace(page));
    await expect.poll(async () => (await box(frame(page, 'qr'))).width).toBeCloseTo(small.width, 0);
    await frame(page, 'qr').getByRole('button', { name: 'Restore QR Tool' }).click();
    const restored = await box(frame(page, 'qr'));
    expect(restored.x + restored.width).toBeLessThanOrEqual(small.x + small.width + 1);
    expect(restored.y + restored.height).toBeLessThanOrEqual(small.y + small.height + 1);
  });
});

// Found while chasing a failing test: focusing a window that sticks out of the area made the
// browser scroll the clipped desktop to reveal it, which pushed the status bar off the top.
test.describe('a window that sticks out of the area', () => {
  async function dragWindowDownRight(page: Page) {
    const area = await box(workspace(page));
    const grab = await grabPoint(page, 'qr');
    await dragFrom(page, grab, area.width - grab.x - 150, area.height - grab.y - 60);
  }

  const scrollOffsets = (page: Page) =>
    page.evaluate(() => {
      const main = document.querySelector('main[data-workspace]') as HTMLElement;
      const root = main.parentElement as HTMLElement;
      return {
        root: [root.scrollTop, root.scrollLeft],
        main: [main.scrollTop, main.scrollLeft],
        page: [document.documentElement.scrollTop, document.documentElement.scrollLeft],
      };
    });

  test('focusing it does not scroll the desktop or move the status bar', async ({ page }) => {
    await open(page);
    await dragWindowDownRight(page);
    const bar = page.getByRole('banner');
    const barBefore = await box(bar);

    await dock(page, 'welcome').click();
    await dock(page, 'qr').click(); // focuses the window that sticks out below the area
    await frame(page, 'qr').getByLabel('Text or URL').focus();
    await page.keyboard.press('Tab'); // and keyboard focus moves through it

    const zero = { root: [0, 0], main: [0, 0], page: [0, 0] };
    expect(await scrollOffsets(page)).toEqual(zero);
    expect(await box(bar)).toEqual(barBefore);
  });

  test('is cut off at the edge of the area instead of drawn over the dock', async ({ page }) => {
    await open(page);
    await dragWindowDownRight(page);
    const area = await box(workspace(page));
    const qr = await box(frame(page, 'qr'));
    expect(qr.y + qr.height).toBeGreaterThan(area.y + area.height + 20); // it hangs below the area

    // The dock bar is transparent beside the dock itself, so a window drawn there would show.
    // `elementsFromPoint` lists everything at a point, including what lies under the bar.
    const x = qr.x + 40;
    const below = area.y + area.height + 8;
    // The navigation spans the whole row; the dock itself is the list inside it.
    const dockBox = await box(page.getByRole('navigation', { name: 'Applications' }).locator('ul'));
    expect(x < dockBox.x || x > dockBox.x + dockBox.width).toBe(true); // beside the dock itself
    const windowsAtPoint = await page.evaluate(
      ([px, py]) =>
        document
          .elementsFromPoint(px!, py!)
          .filter((element) => element.closest('[data-window]') !== null).length,
      [x, below],
    );
    expect(windowsAtPoint).toBe(0);
  });
});

test.describe('window contents', () => {
  test('text can be selected, and a window that is too small scrolls', async ({ page }) => {
    await open(page, '/desktop/'); // only the Welcome window, so nothing covers it
    await frame(page, 'welcome').getByRole('heading').dblclick();
    expect(
      await page.evaluate(() => window.getSelection()?.toString().length ?? 0),
    ).toBeGreaterThan(0);

    const grip = await box(handle(page, 'welcome', 'se'));
    await dragFrom(page, { x: grip.x + 8, y: grip.y + 8 }, -400, -300);
    const body = frame(page, 'welcome').locator('[data-titlebar] ~ div').first();
    const overflow = await body.evaluate((element) => getComputedStyle(element).overflowY);
    expect(['auto', 'scroll']).toContain(overflow);
    await body.evaluate((element) => element.scrollTo(0, 9999));
    expect(await body.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
  });

  test('typing in the QR field is not mistaken for a drag', async ({ page }) => {
    await open(page);
    const before = await box(frame(page, 'qr'));
    const field = frame(page, 'qr').getByLabel('Text or URL');
    await field.click();
    await page.keyboard.type('hello world');
    await field.selectText();
    expect(await box(frame(page, 'qr'))).toEqual(before);
  });
});
