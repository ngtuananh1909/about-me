import { expect, test, type Page } from '@playwright/test';

const FEATURED = [
  { title: 'Smart5', size: 'feature' },
  { title: 'Deadline Slayer', size: 'medium' },
  { title: 'Tool-Check-TKB', size: 'compact' },
  { title: 'FinPilot', size: 'compact' },
  { title: 'Scrum', size: 'compact' },
  { title: 'FormFilled', size: 'compact' },
  { title: 'My-Hyprland', size: 'compact' },
] as const;

const cards = (page: Page) => page.getByTestId('project-card');

test.describe('hero', () => {
  test('introduces Nguyen Tuan Anh, the Billy nickname and the three roles', async ({ page }) => {
    await page.goto('/');
    const hero = page.locator('#about');
    await expect(hero.getByRole('heading', { level: 1 })).toHaveText('Nguyen Tuan Anh');
    await expect(hero.getByText('@Billy')).toBeVisible();
    await expect(hero).toContainText('Software Engineer');
    await expect(hero).toContainText('Linux Enthusiast');
    await expect(hero).toContainText('Competitive Programmer');
    await expect(hero).toContainText('Becoming yourself who you want');
  });

  test('uses the optimized portrait at an explicit 240x240 and loads it eagerly', async ({
    page,
  }) => {
    await page.goto('/');
    const portrait = page.getByRole('img', { name: /Portrait of Nguyen Tuan Anh/ });
    await expect(portrait).toHaveAttribute(
      'src',
      /\/_astro\/portrait-headshot\..+\.(webp|avif|jpg)/,
    );
    await expect(portrait).toHaveAttribute('width', '240');
    await expect(portrait).toHaveAttribute('height', '240');
    await expect(portrait).toHaveAttribute('loading', 'eager');
    await expect(portrait).toHaveAttribute('fetchpriority', 'high');
  });

  test('offers Explore Projects and GitHub, and no Resume without a PDF', async ({ page }) => {
    await page.goto('/');
    const hero = page.locator('#about');
    await expect(hero.getByRole('link', { name: 'Explore Projects' })).toHaveAttribute(
      'href',
      '#projects',
    );
    const github = hero.getByRole('link', { name: /GitHub/ });
    await expect(github).toHaveAttribute('href', 'https://github.com/ngtuananh1909');
    await expect(github).toHaveAttribute('target', '_blank');
    await expect(github).toHaveAttribute('rel', 'noopener noreferrer');
    await expect(page.getByRole('link', { name: /resume|cv/i })).toHaveCount(0);
    await expect(page.getByText(/resume/i)).toHaveCount(0);
  });

  test('is compact: not a full-screen hero', async ({ page }) => {
    await page.goto('/');
    const box = await page.locator('#about').boundingBox();
    expect(box!.height).toBeLessThan(400);
  });
});

test.describe('featured projects', () => {
  test('shows the top three featured projects in order as editorial rows', async ({ page }) => {
    await page.goto('/');
    await expect(cards(page)).toHaveCount(3);
    const titles = await cards(page).getByRole('heading', { level: 3 }).allTextContents();
    expect(titles.map((t) => t.trim())).toEqual(FEATURED.slice(0, 3).map((item) => item.title));
  });

  test('the first row is Smart5 (NCKH-Ethostech)', async ({ page }) => {
    await page.goto('/');
    const first = cards(page).first();
    await expect(first).toHaveAttribute('data-slug', 'smart5');
    await expect(first).toContainText('11/2026 – 05/2027');
  });

  test('lays out the featured works as stacked horizontal rows on a 1280px screen', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');
    const boxes = await cards(page).evaluateAll((nodes) =>
      nodes.map((node) => {
        const rect = node.getBoundingClientRect();
        return { x: Math.round(rect.x), y: Math.round(rect.y), width: Math.round(rect.width) };
      }),
    );
    expect(boxes).toHaveLength(3);
    expect(new Set(boxes.map((b) => b.x)).size).toBe(1);
    expect(boxes[1].y).toBeGreaterThan(boxes[0].y);
    expect(boxes[2].y).toBeGreaterThan(boxes[1].y);
  });

  test('keeps every Case Study link on a single line', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');
    const heights = await cards(page)
      .getByRole('link', { name: 'Case Study' })
      .evaluateAll((nodes) => nodes.map((node) => node.getBoundingClientRect().height));
    expect(heights).toHaveLength(3);
    for (const height of heights) expect(height).toBeLessThanOrEqual(40);
  });

  test('keeps the hero name on one line at tablet width', async ({ page }) => {
    await page.setViewportSize({ width: 768, height: 1024 });
    await page.goto('/');
    const box = await page.locator('#hero-heading').boundingBox();
    expect(box!.height).toBeLessThanOrEqual(56);
  });

  test('stacks into one column on a phone with no horizontal overflow @mobile', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    const xs = await cards(page).evaluateAll((nodes) =>
      nodes.map((node) => Math.round(node.getBoundingClientRect().x)),
    );
    expect(new Set(xs).size).toBe(1);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test('has no horizontal overflow at 320px @mobile', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto('/');
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test('every card link is at least 44px tall on a phone @mobile', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    const heights = await cards(page)
      .locator('a')
      .evaluateAll((nodes) => nodes.map((node) => node.getBoundingClientRect().height));
    expect(heights.length).toBeGreaterThan(6);
    for (const height of heights) expect(height).toBeGreaterThanOrEqual(43.5);
  });

  test('each card links to its repository, demo (when it exists) and case study', async ({
    page,
  }) => {
    await page.goto('/');
    const smart5 = cards(page).filter({ hasText: 'Smart5' });
    await expect(smart5.getByRole('link', { name: /Repository/ })).toHaveAttribute(
      'href',
      'https://github.com/NCKH-Ethostech',
    );
    await expect(smart5.getByRole('link', { name: 'Case Study' })).toHaveAttribute(
      'href',
      '/projects/smart5/',
    );

    const slayer = cards(page).filter({ hasText: 'Deadline Slayer' });
    await expect(slayer.getByRole('link', { name: /Live demo/ })).toHaveAttribute(
      'href',
      'https://deadlineslayer.vercel.app/',
    );

    const tkb = cards(page).filter({ hasText: 'Tool-Check-TKB' });
    await expect(tkb.getByRole('link', { name: /Repository/ })).toHaveAttribute(
      'href',
      'https://github.com/ngtuananh1909/tool-check-tkb',
    );
    await expect(tkb.getByRole('link', { name: /Live demo/ })).toHaveCount(0);
  });

  test('all external links are safe', async ({ page }) => {
    await page.goto('/');
    const external = page.locator('main a[target="_blank"]');
    expect(await external.count()).toBeGreaterThan(5);
    for (const rel of await external.evaluateAll((nodes) =>
      nodes.map((n) => n.getAttribute('rel')),
    )) {
      expect(rel).toContain('noopener');
    }
  });

  test('labels placeholders honestly: covers say "coming soon", no sample content on the homepage', async ({
    page,
  }) => {
    await page.goto('/');
    const placeholders = page.locator('[data-placeholder]');
    expect(await placeholders.count()).toBe(2);
    await expect(placeholders.first()).toContainText('Project screenshot coming soon');
    await expect(page.getByText('Sample content')).toHaveCount(0);
  });

  test('shows status and context tags from the data only', async ({ page }) => {
    await page.goto('/');
    await expect(cards(page).first()).toContainText('Academic');
    await expect(cards(page).filter({ hasText: 'Deadline Slayer' })).toContainText('Team');
    await expect(cards(page).filter({ hasText: 'Tool-Check-TKB' })).toContainText('Personal');
    // No project has a verified status, so none may claim "Live".
    await expect(cards(page).getByText('Live', { exact: true })).toHaveCount(0);
  });

  test('links to the full list', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('link', { name: 'View all projects' })).toHaveAttribute(
      'href',
      '/projects/',
    );
  });
});

test.describe('Vietnamese home', () => {
  test('translates headings, buttons and card text from the same data', async ({ page }) => {
    await page.goto('/vi/');
    await expect(page.locator('#about').getByRole('heading', { level: 1 })).toHaveText(
      'Nguyen Tuan Anh',
    );
    await expect(page.locator('#about').getByRole('link', { name: 'Xem dự án' })).toBeVisible();
    await expect(page.locator('#projects-heading')).toHaveText('Dự án nổi bật');
    await expect(cards(page).first()).toContainText('Sinh viên 5 Tốt');
    await expect(cards(page).first().getByRole('link', { name: 'Chi tiết dự án' })).toHaveAttribute(
      'href',
      '/vi/projects/smart5/',
    );
    await expect(page.getByRole('link', { name: 'Xem tất cả dự án' })).toHaveAttribute(
      'href',
      '/vi/projects/',
    );
    await expect(cards(page).first()).toContainText('Học thuật');
  });

  test('keeps the same three featured projects in the same order', async ({ page }) => {
    await page.goto('/vi/');
    const titles = await cards(page).getByRole('heading', { level: 3 }).allTextContents();
    expect(titles.map((t) => t.trim())).toEqual(FEATURED.slice(0, 3).map((item) => item.title));
  });

  test('does not overflow at 320px with Vietnamese text @mobile', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto('/vi/');
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });
});

test.describe('privacy', () => {
  test('no page exposes the phone number or the unapproved email', async ({ page }) => {
    for (const path of ['/', '/vi/']) {
      await page.goto(path);
      const html = await page.content();
      expect(html).not.toMatch(/799\s?389\s?161/);
      expect(html).not.toContain('tuananh190907');
      await expect(page.locator('a[href^="tel:"]')).toHaveCount(0);
    }
  });
});
