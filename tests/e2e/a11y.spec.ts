import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

// WCAG 2.x A and AA rules. Task 22 extends this list to every route type.
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

const pages = [
  { name: 'English home', path: '/' },
  { name: 'Vietnamese home', path: '/vi/' },
];

for (const { name, path } of pages) {
  for (const scheme of ['light', 'dark'] as const) {
    test(`${name} has no axe violations in the ${scheme} theme`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme });
      await page.goto(path);
      const results = await new AxeBuilder({ page }).withTags(TAGS).analyze();
      const summary = results.violations.map((violation) => ({
        id: violation.id,
        impact: violation.impact,
        nodes: violation.nodes.slice(0, 3).map((node) => node.target.join(' ')),
      }));
      expect(summary).toEqual([]);
    });
  }
}

// Review 1, M-9. The listing and the case studies shipped in Tasks 9 and 10; Task 22 extends this
// to every route type. Smart5 is included for its amber "Sample content" tag and banner.
const contentPages = [
  { name: 'English projects list', path: '/projects/' },
  { name: 'Vietnamese projects list', path: '/vi/projects/' },
  { name: 'English case study', path: '/projects/finpilot/' },
  { name: 'Vietnamese case study', path: '/vi/projects/scrum/' },
  { name: 'English sample case study (Smart5)', path: '/projects/smart5/' },
  { name: 'Vietnamese sample case study (Smart5)', path: '/vi/projects/smart5/' },
  { name: 'English QR tool', path: '/tools/qr/' },
  { name: 'Vietnamese QR tool', path: '/vi/tools/qr/' },
  { name: '404 page', path: '/404.html' },
];

for (const { name, path } of contentPages) {
  for (const scheme of ['light', 'dark'] as const) {
    test(`${name} has no axe violations in the ${scheme} theme`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme });
      await page.goto(path);
      const results = await new AxeBuilder({ page }).withTags(TAGS).analyze();
      const summary = results.violations.map((violation) => ({
        id: violation.id,
        impact: violation.impact,
        nodes: violation.nodes.slice(0, 3).map((node) => node.target.join(' ')),
      }));
      expect(summary).toEqual([]);
    });
  }
}

// Axe lists heading-order as a best practice, not a WCAG rule, so it is checked directly: a page
// should never jump from an h1 to an h3.
for (const path of [
  '/',
  '/vi/',
  '/projects/',
  '/vi/projects/',
  '/projects/finpilot/',
  '/tools/qr/',
  '/vi/tools/qr/',
  '/404.html',
]) {
  test(`${path} does not skip heading levels`, async ({ page }) => {
    await page.goto(path);
    const levels = await page.$$eval('h1, h2, h3, h4, h5, h6', (headings) =>
      headings
        .filter((heading) => (heading as HTMLElement).offsetParent !== null)
        .map((heading) => Number(heading.tagName.slice(1))),
    );
    expect(levels[0]).toBe(1);
    for (let i = 1; i < levels.length; i += 1) {
      expect(levels[i]!, `heading #${i + 1} follows level ${levels[i - 1]}`).toBeLessThanOrEqual(
        levels[i - 1]! + 1,
      );
    }
  });
}

test('the image viewer dialog has no axe violations when open', async ({ page }) => {
  await page.goto('/');
  await page.locator('#achievements [data-viewer-open]').first().click();
  await expect(page.locator('#image-viewer')).toBeVisible();
  const results = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  expect(results.violations.map((violation) => violation.id)).toEqual([]);
});

test('the command palette has no axe violations when open, with results and when empty', async ({
  page,
}) => {
  await page.goto('/');
  await page.keyboard.press('Control+k');
  await expect(page.getByRole('dialog')).toBeVisible();
  let results = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  expect(results.violations.map((violation) => violation.id)).toEqual([]);

  await page.getByRole('combobox').fill('zzzz');
  results = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  expect(results.violations.map((violation) => violation.id)).toEqual([]);
});

test('the command palette has no axe violations in dark Vietnamese', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/vi/');
  await page.keyboard.press('Control+k');
  await expect(page.getByRole('dialog')).toBeVisible();
  const results = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  expect(results.violations.map((violation) => violation.id)).toEqual([]);
});
