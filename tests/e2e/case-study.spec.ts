import { expect, test, type Page } from '@playwright/test';

const SLUGS = [
  'finpilot',
  'tool-check-tkb',
  'scrum',
  'deadline-slayer',
  'form-filled',
  'my-hyprland',
  'billy-portfolio',
  'smart5',
];

const TITLES: Record<string, string> = {
  finpilot: 'FinPilot',
  'tool-check-tkb': 'Tool-Check-TKB',
  scrum: 'Scrum',
  'deadline-slayer': 'Deadline Slayer',
  'form-filled': 'FormFilled',
  'my-hyprland': 'My-Hyprland',
  'billy-portfolio': 'Billy Portfolio',
  smart5: 'Smart5',
};

const sectionHeadings = async (page: Page) =>
  (await page.locator('main h2').allTextContents()).map((text) => text.trim());

test.describe('every case study resolves', () => {
  for (const slug of SLUGS) {
    test(`/projects/${slug}/ and its Vietnamese twin render the project`, async ({ page }) => {
      for (const prefix of ['', '/vi']) {
        const response = await page.goto(`${prefix}/projects/${slug}/`);
        expect(response?.status(), `${prefix}/projects/${slug}/`).toBe(200);
        await expect(page.getByRole('heading', { level: 1 })).toHaveText(TITLES[slug]);
        await expect(page.locator('html')).toHaveAttribute('lang', prefix ? 'vi' : 'en');
      }
    });
  }

  test('an unknown slug is not found', async ({ page }) => {
    const response = await page.goto('/projects/does-not-exist/');
    expect(response?.status()).toBe(404);
  });
});

test.describe('page anatomy', () => {
  test('has a back link, summary, technology tags and no duplicated h1', async ({ page }) => {
    await page.goto('/projects/finpilot/');
    await expect(page.getByRole('link', { name: 'Back to Projects' })).toHaveAttribute(
      'href',
      '/projects/',
    );
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
    await expect(page.locator('main')).toContainText('MoMo Tech Contest 2026');
    const stack = page.getByRole('list', { name: 'Technology' });
    await expect(stack).toContainText('Supabase');
    await expect(stack).toContainText('Playwright');
  });

  test('shows repository and demo links only when they exist', async ({ page }) => {
    await page.goto('/projects/finpilot/');
    await expect(page.getByRole('link', { name: /Repository/ }).first()).toHaveAttribute(
      'href',
      'https://github.com/ngtuananh1909/FinPilot',
    );
    await expect(page.getByRole('link', { name: /Live demo/ })).toHaveAttribute(
      'href',
      'https://finpilot-five-theta.vercel.app/',
    );

    await page.goto('/projects/tool-check-tkb/');
    await expect(page.getByRole('link', { name: /Live demo/ })).toHaveCount(0);

    await page.goto('/projects/deadline-slayer/');
    await expect(page.getByRole('link', { name: /Live demo/ }).first()).toHaveAttribute(
      'href',
      'https://deadlineslayer.vercel.app/',
    );
    await page.goto('/projects/scrum/');
    await expect(page.getByRole('link', { name: /Live demo/ })).toHaveCount(0);
  });

  test('every external link is safe and announces the new tab', async ({ page }) => {
    await page.goto('/projects/deadline-slayer/');
    const external = page.locator('main a[target="_blank"]');
    expect(await external.count()).toBeGreaterThan(1);
    for (const rel of await external.evaluateAll((nodes) =>
      nodes.map((n) => n.getAttribute('rel')),
    )) {
      expect(rel).toBe('noopener noreferrer');
    }
    await expect(external.first().locator('.sr-only')).toHaveText('(opens in new tab)');
  });

  test('shows a labelled cover placeholder only when there is no screenshot', async ({ page }) => {
    await page.goto('/projects/finpilot/');
    await expect(page.locator('[data-placeholder]')).toHaveCount(0);
    await page.goto('/projects/tool-check-tkb/');
    await expect(page.locator('[data-placeholder]')).toHaveCount(1);
    await expect(page.locator('[data-placeholder]')).toContainText(
      'Project screenshot coming soon',
    );
  });
});

test.describe('optional sections never render empty containers', () => {
  test('a real project shows only the sections it has', async ({ page }) => {
    await page.goto('/projects/tool-check-tkb/');
    const headings = await sectionHeadings(page);
    expect(headings).toContain('Technical approach');
    // Content that does not exist yet must not appear, not even as an empty heading.
    for (const missing of [
      'Problem',
      'Personal contribution',
      'Architecture',
      'Implementation decisions',
      'Results',
    ]) {
      expect(headings, missing).not.toContain(missing);
    }
  });

  test('every heading on every page is followed by content', async ({ page }) => {
    for (const slug of SLUGS) {
      await page.goto(`/projects/${slug}/`);
      const sections = page.locator('main section[aria-labelledby]');
      for (const section of await sections.all()) {
        const text = (await section.innerText()).trim();
        const heading = (await section.locator('h2').first().innerText()).trim();
        expect(text.length, `${slug}: "${heading}" is empty`).toBeGreaterThan(heading.length + 10);
      }
    }
  });

  test('lists approach items from the data in order', async ({ page }) => {
    await page.goto('/projects/tool-check-tkb/');
    const items = page.locator('#approach li');
    await expect(items).toHaveCount(4);
    await expect(items.first()).toContainText('Google Calendar is the only storage');
  });

  test('never shows a Results section because no project has verified results', async ({
    page,
  }) => {
    for (const slug of SLUGS) {
      await page.goto(`/projects/${slug}/`);
      await expect(page.locator('main h2', { hasText: /^Results$/ })).toHaveCount(0);
    }
  });
});

test.describe('Smart5 NCKH case study', () => {
  test('links to NCKH-Ethostech and shows period and sub-repositories', async ({ page }) => {
    await page.goto('/projects/smart5/');
    await expect(page.getByTestId('sample-banner')).toHaveCount(0);
    await expect(page.getByRole('link', { name: /Repository/ })).toHaveAttribute(
      'href',
      'https://github.com/NCKH-Ethostech',
    );
    await expect(page.locator('main')).toContainText('11/2026 – 05/2027');
    await expect(page.locator('main')).toContainText('smart5-frontend');
  });

  test('shows the authored case study sections', async ({ page }) => {
    await page.goto('/projects/smart5/');
    const headings = await sectionHeadings(page);
    expect(headings).toEqual(
      expect.arrayContaining([
        'Problem',
        'Personal contribution',
        'Technical approach',
        'Architecture',
      ]),
    );
  });

  test('is translated in Vietnamese', async ({ page }) => {
    await page.goto('/vi/projects/smart5/');
    await expect(page.locator('main')).toContainText('Sinh viên 5 Tốt');
    await expect(page.getByTestId('sample-banner')).toHaveCount(0);
  });

  test('other projects have no sample banner', async ({ page }) => {
    await page.goto('/projects/finpilot/');
    await expect(page.getByTestId('sample-banner')).toHaveCount(0);
  });
});

test.describe('related projects', () => {
  test('links to genuinely related projects, never itself', async ({ page }) => {
    await page.goto('/projects/finpilot/');
    const related = page.locator('#related');
    await expect(related.getByRole('heading', { level: 2 })).toHaveText('Related projects');
    const links = related.getByRole('link');
    expect(await links.count()).toBe(2);
    const hrefs = await links.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('href')));
    expect(hrefs).not.toContain('/projects/finpilot/');
    for (const href of hrefs) expect(href).toMatch(/^\/projects\/[a-z0-9-]+\/$/);
    await expect(links.first()).toHaveAttribute('href', '/projects/deadline-slayer/');
  });

  test('omits the section when nothing is related', async ({ page }) => {
    await page.goto('/projects/my-hyprland/');
    await expect(page.locator('#related')).toHaveCount(0);
  });

  test('Vietnamese related links stay in Vietnamese', async ({ page }) => {
    await page.goto('/vi/projects/finpilot/');
    const related = page.locator('#related');
    await expect(related.getByRole('heading', { level: 2 })).toHaveText('Dự án liên quan');
    await expect(related.getByRole('link').first()).toHaveAttribute(
      'href',
      '/vi/projects/deadline-slayer/',
    );
  });

  test('following a related link opens that case study', async ({ page }) => {
    await page.goto('/projects/finpilot/');
    await page.locator('#related').getByRole('link').first().click();
    await expect(page).toHaveURL(/\/projects\/deadline-slayer\/$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Deadline Slayer');
  });
});

test.describe('navigation between pages', () => {
  test('the homepage and listing cards open the matching case study', async ({ page }) => {
    await page.goto('/');
    await page
      .getByTestId('project-card')
      .filter({ hasText: 'Tool-Check-TKB' })
      .getByRole('link', { name: 'Case Study' })
      .click();
    await expect(page).toHaveURL(/\/projects\/tool-check-tkb\/$/);
    await page.getByRole('link', { name: 'Back to Projects' }).click();
    await expect(page).toHaveURL(/\/projects\/$/);
  });

  test('the language link keeps the project', async ({ page }) => {
    await page.goto('/projects/scrum/');
    await page.getByRole('link', { name: /Switch to Vietnamese/ }).click();
    await expect(page).toHaveURL(/\/vi\/projects\/scrum\/$/);
  });

  test('the Vietnamese back link returns to the Vietnamese listing', async ({ page }) => {
    await page.goto('/vi/projects/scrum/');
    await expect(page.getByRole('link', { name: 'Quay lại danh sách dự án' })).toHaveAttribute(
      'href',
      '/vi/projects/',
    );
  });
});

test.describe('SEO and structure', () => {
  test('each page has a unique title, description and canonical', async ({ page }) => {
    const titles = new Set<string>();
    const descriptions = new Set<string>();
    for (const slug of SLUGS) {
      await page.goto(`/projects/${slug}/`);
      titles.add(await page.title());
      descriptions.add(
        (await page.locator('meta[name="description"]').getAttribute('content')) ?? '',
      );
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
        'href',
        `https://ngtuananh.vercel.app/projects/${slug}/`,
      );
    }
    expect(titles.size).toBe(SLUGS.length);
    expect(descriptions.size).toBe(SLUGS.length);
  });

  test('the title names the project and the person', async ({ page }) => {
    await page.goto('/projects/finpilot/');
    await expect(page).toHaveTitle('FinPilot | Nguyen Tuan Anh (Billy)');
    await expect(page.locator('link[rel="alternate"][hreflang="vi"]')).toHaveAttribute(
      'href',
      'https://ngtuananh.vercel.app/vi/projects/finpilot/',
    );
  });

  test('published case studies are indexed for search engines', async ({ page }) => {
    await page.goto('/projects/smart5/');
    await expect(page.locator('meta[name="robots"]')).toHaveCount(0);
    await page.goto('/projects/finpilot/');
    await expect(page.locator('meta[name="robots"]')).toHaveCount(0);
  });
});

test.describe('phones @mobile', () => {
  test('no horizontal overflow on any case study at 320px', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    for (const slug of SLUGS) {
      for (const prefix of ['', '/vi']) {
        await page.goto(`${prefix}/projects/${slug}/`);
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        );
        expect(overflow, `${prefix}/projects/${slug}/`).toBeLessThanOrEqual(0);
      }
    }
  });

  test('links in the page body are at least 44px tall', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/projects/deadline-slayer/');
    const heights = await page
      .locator('main a')
      .evaluateAll((nodes) => nodes.map((node) => node.getBoundingClientRect().height));
    expect(heights.length).toBeGreaterThan(3);
    for (const height of heights) expect(height).toBeGreaterThanOrEqual(43.5);
  });
});
