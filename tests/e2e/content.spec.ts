import { expect, test } from '@playwright/test';

// Temporary: exercises the content queries through the demo pages until the real homepage (Task 7).
test.describe('content layer', () => {
  test('English page lists the six featured projects in the approved order', async ({ page }) => {
    await page.goto('/');
    const titles = await page.getByTestId('featured-check').locator('li').allTextContents();
    expect(titles).toEqual([
      'FinPilot',
      'Tool-Check-TKB',
      'Scrum',
      'Deadline Slayer',
      'FormFilled',
      'My-Hyprland',
    ]);
  });

  test('profile data reaches the page and the portrait is an optimized image', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByTestId('profile-check')).toHaveText('mailto:nta1909k7@gmail.com');
    const portrait = page.getByRole('img', { name: /Portrait of Nguyen Tuan Anh/ });
    await expect(portrait).toHaveAttribute('src', /\/_astro\/portrait\..+\.(webp|avif|jpg)/);
    await expect(portrait).toHaveAttribute('width', '80');
    await expect(portrait).toHaveAttribute('height', '80');
  });

  test('Vietnamese page serves Vietnamese project text from the same data', async ({ page }) => {
    await page.goto('/vi/');
    await expect(page.getByTestId('summary-check')).toContainText('trợ lý');
    await expect(page.getByTestId('summary-check')).not.toContainText('assistant');
  });

  test('no page exposes the phone number or the unapproved email', async ({ page }) => {
    for (const path of ['/', '/vi/']) {
      await page.goto(path);
      const html = await page.content();
      expect(html).not.toMatch(/799\s?389\s?161/);
      expect(html).not.toContain('tuananh190907');
    }
  });
});
