import { expect, test, type Page } from '@playwright/test';

const categories = (page: Page) => page.getByTestId('skill-category');
const viewer = (page: Page) => page.locator('#image-viewer');

test.describe('tech stack', () => {
  test('lists the seven practical categories in order', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#tech-stack').getByRole('heading', { level: 2 })).toHaveText(
      'Technical Stack & Practical Skills',
    );
    const titles = await categories(page).getByRole('heading', { level: 3 }).allTextContents();
    expect(titles).toEqual([
      'Programming languages',
      'Frontend engineering',
      'Backend engineering',
      'Databases',
      'Systems and DevOps',
      'Testing and practices',
      'Algorithms and data structures',
    ]);
  });

  test('shows skills as tags, never as percentages or bars', async ({ page }) => {
    await page.goto('/');
    const languages = categories(page).first();
    for (const skill of ['TypeScript', 'Python', 'C++', 'Bash']) {
      await expect(
        languages.getByRole('listitem').filter({ hasText: skill }).first(),
      ).toBeVisible();
    }
    const text = await page.locator('#tech-stack').innerText();
    expect(text).not.toMatch(/\d+\s?%/);
    await expect(
      page.locator('#tech-stack [role="progressbar"], #tech-stack progress'),
    ).toHaveCount(0);
  });

  test('links each category to the projects that show the skill', async ({ page }) => {
    await page.goto('/');
    const frontend = categories(page).filter({ hasText: 'Frontend engineering' });
    await expect(frontend.getByText('Used in')).toBeVisible();
    await expect(frontend.getByRole('link', { name: 'FinPilot' })).toHaveAttribute(
      'href',
      '/projects/finpilot/',
    );
    await expect(frontend.getByRole('link', { name: 'Billy Portfolio' })).toHaveAttribute(
      'href',
      '/projects/billy-portfolio/',
    );
  });

  test('omits the "Used in" line when a category has no project evidence', async ({ page }) => {
    await page.goto('/');
    const algorithms = categories(page).filter({ hasText: 'Algorithms and data structures' });
    await expect(algorithms).toHaveCount(1);
    await expect(algorithms.getByText('Used in')).toHaveCount(0);
  });

  test('keeps the old #skills link working', async ({ page }) => {
    await page.goto('/#skills');
    // Smooth scrolling may still be animating when the page loads, so wait for it to settle.
    await expect
      .poll(() =>
        page.evaluate(() =>
          Math.round(document.getElementById('skills')!.getBoundingClientRect().top),
        ),
      )
      .toBeLessThan(200);
    expect(
      await page.evaluate(() => document.getElementById('skills')!.getBoundingClientRect().top),
    ).toBeGreaterThanOrEqual(0);
  });

  test('is translated in Vietnamese with the same data', async ({ page }) => {
    await page.goto('/vi/');
    await expect(page.locator('#tech-stack').getByRole('heading', { level: 2 })).toHaveText(
      'Công nghệ và kỹ năng thực tế',
    );
    await expect(categories(page)).toHaveCount(7);
    await expect(categories(page).first()).toContainText('Ngôn ngữ lập trình');
    await expect(
      categories(page)
        .filter({ hasText: 'Phát triển Frontend' })
        .getByRole('link', { name: 'FinPilot' }),
    ).toHaveAttribute('href', '/vi/projects/finpilot/');
  });
});

test.describe('experience', () => {
  test('is a timeline of three university team projects', async ({ page }) => {
    await page.goto('/');
    const items = page.locator('#experience ol > li');
    await expect(items).toHaveCount(3);
    const names = await items.getByRole('heading', { level: 3 }).allTextContents();
    expect(names).toEqual(['Smart5', 'SWT-TB', 'SWT-CMN']);
    for (const item of await items.all()) {
      await expect(item).toContainText('University team project');
    }
  });

  test('never presents team projects as employment', async ({ page }) => {
    await page.goto('/');
    // The section intro says "not formal employment" on purpose; the entries must not imply it.
    const text = (await page.locator('#experience ol').innerText()).toLowerCase();
    for (const word of ['employee', 'employer', 'employment', 'intern', 'salary', 'company']) {
      expect(text, word).not.toContain(word);
    }
  });

  test('shows roles, periods and stacks from the data', async ({ page }) => {
    await page.goto('/');
    const first = page.locator('#experience ol > li').first();
    await expect(first).toContainText('Full-Stack Developer');
    await expect(first).toContainText('11/2026 – 05/2027');
    await expect(first.getByRole('listitem').filter({ hasText: 'FastAPI' }).first()).toBeVisible();
  });

  test('lists the private repositories as plain text, not as dead links', async ({ page }) => {
    await page.goto('/');
    const first = page.locator('#experience ol > li').first();
    await expect(first).toContainText('smart5-frontend');
    await expect(first.locator('a')).toHaveCount(0);
  });

  test('translates the labels and summaries', async ({ page }) => {
    await page.goto('/vi/');
    await expect(page.locator('#experience').getByRole('heading', { level: 2 })).toHaveText(
      'Kinh nghiệm kỹ thuật',
    );
    await expect(page.locator('#experience ol > li').first()).toContainText(
      'Dự án nhóm ở trường đại học',
    );
  });
});

test.describe('current focus and Developer Mode', () => {
  test('current focus lists the most recently updated featured projects', async ({ page }) => {
    await page.goto('/');
    const focus = page.getByTestId('current-focus');
    await expect(focus.getByRole('heading', { level: 2 })).toHaveText('Current Focus');
    const links = (await focus.getByRole('link').allTextContents()).map((text) => text.trim());
    expect(links).toEqual(['Smart5', 'Tool-Check-TKB']);
    await expect(focus.getByRole('link', { name: 'Smart5' })).toHaveAttribute(
      'href',
      '/projects/smart5/',
    );
    await expect(focus).toContainText('11/2026 – 05/2027');
    await expect(focus).toContainText('07/2025 – Present');
  });

  test('the Developer Mode card looks like a terminal prompt and links to the desktop', async ({
    page,
  }) => {
    await page.goto('/');
    const card = page.locator('#developer-mode');
    await expect(card).toContainText('billy@arch:~$ startx');
    await expect(card.getByRole('heading', { level: 2 })).toHaveText('Enter Developer Mode');
    await expect(card.getByRole('link', { name: 'Launch Arch Desktop' })).toHaveAttribute(
      'href',
      '/desktop/',
    );
  });

  test('the Vietnamese Developer Mode card links to the Vietnamese desktop', async ({ page }) => {
    await page.goto('/vi/');
    await expect(
      page.locator('#developer-mode').getByRole('link', { name: 'Mở Arch Desktop' }),
    ).toHaveAttribute('href', '/vi/desktop/');
  });
});

test.describe('achievements', () => {
  const triggers = (page: Page) => page.locator('#achievements [data-viewer-open]');

  test('shows the four certificates with no filter controls', async ({ page }) => {
    await page.goto('/');
    await expect(triggers(page)).toHaveCount(4);
    await expect(page.locator('#achievements [aria-pressed]')).toHaveCount(0);
    await expect(page.locator('#achievements')).toContainText('Bronze medal, Informatics');
    await expect(page.locator('#achievements')).toContainText('TRAE SOLO hackathon');
  });

  test('uses city-level wording that matches the certificates, not "National"', async ({
    page,
  }) => {
    await page.goto('/');
    const text = await page.locator('#achievements').innerText();
    expect(text).toContain('Ho Chi Minh City');
    expect(text.toLowerCase()).not.toContain('national');
  });

  test('every thumbnail is an optimized image with dimensions and alt text', async ({ page }) => {
    await page.goto('/');
    const images = page.locator('#achievements [data-viewer-open] img');
    expect(await images.count()).toBe(4);
    for (const image of await images.all()) {
      await expect(image).toHaveAttribute('src', /\/_astro\//);
      await expect(image).toHaveAttribute('width', /\d+/);
      await expect(image).toHaveAttribute('height', /\d+/);
      expect((await image.getAttribute('alt'))!.length).toBeGreaterThan(10);
    }
  });

  test('opens a dialog with the large image and caption, and restores focus on Escape', async ({
    page,
  }) => {
    await page.goto('/');
    const first = triggers(page).first();
    await first.focus();
    await page.keyboard.press('Enter');
    await expect(viewer(page)).toBeVisible();
    await expect(viewer(page)).toHaveAttribute('aria-modal', 'true');
    const image = viewer(page).locator('img');
    await expect(image).toHaveAttribute('alt', /Tri Duc High School/);
    await expect(image).toHaveAttribute('src', /\/_astro\/.*olympic-2024-bronze/);
    await expect(viewer(page)).toContainText('Ho Chi Minh City April Olympic Festival');
    await page.keyboard.press('Escape');
    await expect(viewer(page)).toBeHidden();
    await expect(first).toBeFocused();
  });

  test('moves focus into the dialog and keeps Tab inside it', async ({ page }) => {
    await page.goto('/');
    await triggers(page).nth(1).click();
    await expect(viewer(page).getByRole('button', { name: 'Close image viewer' })).toBeFocused();
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    const inside = await page.evaluate(() =>
      document.getElementById('image-viewer')!.contains(document.activeElement),
    );
    expect(inside).toBe(true);
  });

  test('closes from the close button and by clicking the backdrop', async ({ page }) => {
    await page.goto('/');
    const second = triggers(page).nth(1);
    await second.click();
    await viewer(page).getByRole('button', { name: 'Close image viewer' }).click();
    await expect(viewer(page)).toBeHidden();
    await expect(second).toBeFocused();

    await triggers(page).nth(2).click();
    await expect(viewer(page)).toBeVisible();
    await page.mouse.click(4, 4);
    await expect(viewer(page)).toBeHidden();
  });

  test('swaps content when a different certificate is opened', async ({ page }) => {
    await page.goto('/');
    await triggers(page).first().click();
    await page.keyboard.press('Escape');
    await triggers(page).nth(3).click();
    await expect(viewer(page).locator('img')).toHaveAttribute('src', /trae-solo-hackathon/);
    await expect(viewer(page)).toContainText('Video Generation Track');
  });

  // Review 1, M-8. Playwright's Chromium draws no scrollbar, so the sideways shift itself cannot
  // be measured here; this pins the style that prevents it on browsers that do draw one.
  test('reserves the scrollbar gutter so locking scroll does not shift the page', async ({
    page,
  }) => {
    await page.goto('/');
    const gutter = await page.evaluate(
      () => getComputedStyle(document.documentElement).scrollbarGutter,
    );
    expect(gutter).toBe('stable');
  });

  test('locks page scrolling while the viewer is open', async ({ page }) => {
    await page.goto('/');
    await triggers(page).first().click();
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).overflow)).toBe(
      'hidden',
    );
    await page.keyboard.press('Escape');
    // The dialog's `close` event, which releases the lock, fires after the key press returns.
    await expect
      .poll(() => page.evaluate(() => getComputedStyle(document.documentElement).overflow))
      .not.toBe('hidden');
  });

  test('the Vietnamese viewer uses Vietnamese labels and alt text', async ({ page }) => {
    await page.goto('/vi/');
    await triggers(page).first().click();
    await expect(viewer(page).getByRole('button', { name: 'Đóng trình xem ảnh' })).toBeVisible();
    await expect(viewer(page).locator('img')).toHaveAttribute('alt', /Poster chúc mừng/);
  });

  test('fits a 320px phone without horizontal overflow @mobile', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto('/');
    await page.locator('#achievements').scrollIntoViewIfNeeded();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
    await triggers(page).first().click();
    const box = await viewer(page).locator('img').boundingBox();
    expect(box!.width).toBeLessThanOrEqual(320);
  });
});

test.describe('anchors', () => {
  test('the footer #contact and hero #about anchors exist', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#contact')).toHaveCount(1);
    await expect(page.locator('#about')).toHaveCount(1);
    await expect(page.locator('#tech-stack')).toHaveCount(1);
    await expect(page.locator('#experience')).toHaveCount(1);
    await expect(page.locator('#achievements')).toHaveCount(1);
    await expect(page.locator('#developer-mode')).toHaveCount(1);
  });
});
