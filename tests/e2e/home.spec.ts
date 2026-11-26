import { expect, test, type Page } from '@playwright/test';

const FEATURED = [
  { title: 'FinPilot', size: 'feature' },
  { title: 'Tool-Check-TKB', size: 'medium' },
  { title: 'Scrum', size: 'compact' },
  { title: 'Deadline Slayer', size: 'compact' },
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
    await expect(hero).toContainText('Arch Linux');
  });

  test('uses the optimized portrait at an explicit 80x80 and loads it eagerly', async ({
    page,
  }) => {
    await page.goto('/');
    const portrait = page.getByRole('img', { name: /Portrait of Nguyen Tuan Anh/ });
    await expect(portrait).toHaveAttribute(
      'src',
      /\/_astro\/portrait-headshot\..+\.(webp|avif|jpg)/,
    );
    await expect(portrait).toHaveAttribute('width', '80');
    await expect(portrait).toHaveAttribute('height', '80');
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
  test('shows the six approved projects in order with the right card sizes', async ({ page }) => {
    await page.goto('/');
    await expect(cards(page)).toHaveCount(6);
    const titles = await cards(page).getByRole('heading', { level: 3 }).allTextContents();
    expect(titles).toEqual(FEATURED.map((item) => item.title));
    const sizes = await cards(page).evaluateAll((nodes) =>
      nodes.map((node) => node.getAttribute('data-size')),
    );
    expect(sizes).toEqual(FEATURED.map((item) => item.size));
  });

  test('the first card is the dominant FinPilot card', async ({ page }) => {
    await page.goto('/');
    const first = cards(page).first();
    await expect(first).toHaveAttribute('data-size', 'feature');
    await expect(first).toHaveAttribute('data-slug', 'finpilot');
    await expect(first).toContainText('MoMo Tech Contest 2026');
  });

  test('puts the project section within the first 1280x800 viewport', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');
    const heading = await page.locator('#projects-heading').boundingBox();
    expect(heading!.y).toBeLessThan(500);
    const feature = await cards(page).first().boundingBox();
    expect(feature!.y).toBeLessThan(800);
  });

  test('lays out the Bento grid on a 1280px screen: 8+4 then four compact cards', async ({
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
    const [feature, medium, ...compact] = boxes;
    expect(feature.y).toBe(medium.y);
    expect(feature.width).toBeGreaterThan(medium.width * 1.8);
    expect(new Set(compact.map((box) => box.y)).size).toBe(1);
    expect(compact[0].y).toBeGreaterThan(feature.y);
    expect(compact.every((box) => Math.abs(box.width - compact[0].width) <= 1)).toBe(true);
  });

  test('aligns the titles and footers of the four compact cards', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');
    const cardsBySize = page.locator('[data-testid="project-card"][data-size="compact"]');
    expect(await cardsBySize.count()).toBe(4);
    const titleTops = await cardsBySize
      .getByRole('heading', { level: 3 })
      .evaluateAll((nodes) => nodes.map((node) => Math.round(node.getBoundingClientRect().top)));
    // A card without a context tag (Scrum) must not pull its title above its neighbours.
    expect(new Set(titleTops).size).toBe(1);
    const linkTops = await cardsBySize
      .getByRole('link', { name: 'Case Study' })
      .evaluateAll((nodes) => nodes.map((node) => Math.round(node.getBoundingClientRect().top)));
    expect(new Set(linkTops).size).toBe(1);
  });

  test('keeps every Case Study link on a single line', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');
    const heights = await cards(page)
      .getByRole('link', { name: 'Case Study' })
      .evaluateAll((nodes) => nodes.map((node) => node.getBoundingClientRect().height));
    expect(heights).toHaveLength(6);
    for (const height of heights) expect(height).toBeLessThanOrEqual(40);
  });

  test('keeps the hero name on one line at tablet width', async ({ page }) => {
    await page.setViewportSize({ width: 768, height: 1024 });
    await page.goto('/');
    const box = await page.locator('#hero-heading').boundingBox();
    expect(box!.height).toBeLessThanOrEqual(48);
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
    const finpilot = cards(page).filter({ hasText: 'FinPilot' });
    await expect(finpilot.getByRole('link', { name: /Repository/ })).toHaveAttribute(
      'href',
      'https://github.com/ngtuananh1909/FinPilot',
    );
    await expect(finpilot.getByRole('link', { name: /Live demo/ })).toHaveCount(0);
    await expect(finpilot.getByRole('link', { name: 'Case Study' })).toHaveAttribute(
      'href',
      '/projects/finpilot/',
    );

    const slayer = cards(page).filter({ hasText: 'Deadline Slayer' });
    await expect(slayer.getByRole('link', { name: /Live demo/ })).toHaveAttribute(
      'href',
      'https://deadlineslayer.vercel.app/',
    );

    const scrum = cards(page)
      .filter({ hasText: /^Scrum|Scrum/ })
      .first();
    await expect(scrum.getByRole('link', { name: /Live demo/ })).toHaveCount(0);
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
    await expect(cards(page).first()).toContainText('Competition');
    await expect(cards(page).filter({ hasText: 'Deadline Slayer' })).toContainText('Team');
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
    await expect(cards(page).first()).toContainText('trợ lý ra quyết định tài chính');
    await expect(cards(page).first().getByRole('link', { name: 'Chi tiết dự án' })).toHaveAttribute(
      'href',
      '/vi/projects/finpilot/',
    );
    await expect(page.getByRole('link', { name: 'Xem tất cả dự án' })).toHaveAttribute(
      'href',
      '/vi/projects/',
    );
    await expect(cards(page).first()).toContainText('Cuộc thi');
  });

  test('keeps the same six projects in the same order', async ({ page }) => {
    await page.goto('/vi/');
    const titles = await cards(page).getByRole('heading', { level: 3 }).allTextContents();
    expect(titles).toEqual(FEATURED.map((item) => item.title));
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
