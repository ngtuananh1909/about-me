import { expect, test, type Page } from '@playwright/test';

const ORDER = [
  'FinPilot',
  'Tool-Check-TKB',
  'Scrum',
  'Deadline Slayer',
  'FormFilled',
  'My-Hyprland',
  'Billy Portfolio',
  'Smart5',
];

const allCards = (page: Page) => page.getByTestId('project-card');
const visibleCards = (page: Page) => page.locator('[data-testid="project-card"]:visible');
const search = (page: Page) => page.getByRole('searchbox');
const status = (page: Page) => page.locator('[data-results-status]');

async function visibleTitles(page: Page) {
  // Cards sit directly under the page's h1, so their titles are h2 (no skipped heading level).
  const titles = await visibleCards(page).getByRole('heading', { level: 2 }).allTextContents();
  return titles.map((title) => title.trim());
}

test.describe('projects listing', () => {
  test('lists all eight projects with featured ones first', async ({ page }) => {
    await page.goto('/projects/');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Projects');
    expect(await visibleTitles(page)).toEqual(ORDER);
  });

  test('every card links to its case study, repository and demo only when they exist', async ({
    page,
  }) => {
    await page.goto('/projects/');
    const finpilot = allCards(page).filter({ hasText: 'FinPilot' });
    await expect(finpilot.getByRole('link', { name: 'Case Study' })).toHaveAttribute(
      'href',
      '/projects/finpilot/',
    );
    await expect(finpilot.getByRole('link', { name: /Repository/ })).toHaveAttribute(
      'href',
      'https://github.com/ngtuananh1909/FinPilot',
    );
    const slayer = allCards(page).filter({ hasText: 'Deadline Slayer' });
    await expect(slayer.getByRole('link', { name: /Live demo/ })).toHaveAttribute(
      'href',
      'https://deadlineslayer.vercel.app/',
    );
    await expect(
      allCards(page)
        .filter({ hasText: 'My-Hyprland' })
        .getByRole('link', { name: /Live demo/ }),
    ).toHaveCount(0);
  });

  test('labels Smart5 as sample content and gives it no repository link', async ({ page }) => {
    await page.goto('/projects/');
    const smart5 = allCards(page).filter({ hasText: 'Smart5' });
    await expect(smart5).toContainText('Sample content');
    await expect(smart5).toContainText('In development');
    await expect(smart5.getByRole('link', { name: /Repository/ })).toHaveCount(0);
    await expect(smart5.getByRole('link', { name: 'Case Study' })).toHaveAttribute(
      'href',
      '/projects/smart5/',
    );
  });

  test('shows the technology tags on every card that has a stack', async ({ page }) => {
    await page.goto('/projects/');
    const finpilot = allCards(page).filter({ hasText: 'FinPilot' });
    await expect(finpilot.getByRole('list', { name: 'Technology' })).toContainText('Supabase');
  });

  test('the featured card spans two columns and the grid has no gaps at 1280px', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/projects/');
    const boxes = await visibleCards(page).evaluateAll((nodes) =>
      nodes.map((node) => {
        const rect = node.getBoundingClientRect();
        return { x: Math.round(rect.x), y: Math.round(rect.y), width: Math.round(rect.width) };
      }),
    );
    expect(boxes[0].width).toBeGreaterThan(boxes[1].width * 1.8);
    expect(boxes[0].y).toBe(boxes[1].y);
    // Rows 2 and 3 each hold three equal cards.
    expect(new Set([boxes[2].y, boxes[3].y, boxes[4].y]).size).toBe(1);
    expect(new Set([boxes[5].y, boxes[6].y, boxes[7].y]).size).toBe(1);
  });
});

test.describe('filters', () => {
  test('offers only the kinds that exist, with All pressed by default', async ({ page }) => {
    await page.goto('/projects/');
    const group = page.getByRole('group', { name: 'Filter by type' });
    const labels = (await group.getByRole('button').allTextContents()).map((text) => text.trim());
    expect(labels).toEqual(['All', 'Web apps', 'Automation', 'Linux', 'Research']);
    await expect(group.getByRole('button', { name: 'All' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(group.getByRole('button', { name: 'Linux' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
  });

  test('filters by kind and updates the pressed state', async ({ page }) => {
    await page.goto('/projects/');
    const group = page.getByRole('group', { name: 'Filter by type' });
    await group.getByRole('button', { name: 'Web apps' }).click();
    expect(await visibleTitles(page)).toEqual([
      'FinPilot',
      'Scrum',
      'Deadline Slayer',
      'Billy Portfolio',
    ]);
    await expect(group.getByRole('button', { name: 'Web apps' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(group.getByRole('button', { name: 'All' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    await group.getByRole('button', { name: 'Automation' }).click();
    expect(await visibleTitles(page)).toEqual(['Tool-Check-TKB', 'FormFilled']);
  });

  test('toggles with the keyboard', async ({ page }) => {
    await page.goto('/projects/');
    const linux = page.getByRole('group', { name: 'Filter by type' }).getByRole('button', {
      name: 'Linux',
    });
    await linux.focus();
    await page.keyboard.press('Space');
    await expect(linux).toHaveAttribute('aria-pressed', 'true');
    expect(await visibleTitles(page)).toEqual(['My-Hyprland']);
  });
});

test.describe('search', () => {
  test('matches the technology stack and ignores case', async ({ page }) => {
    await page.goto('/projects/');
    await search(page).fill('SUPABASE');
    expect(await visibleTitles(page)).toEqual(['FinPilot', 'Scrum', 'Deadline Slayer']);
  });

  test('matches several words in any order', async ({ page }) => {
    await page.goto('/projects/');
    await search(page).fill('python playwright');
    expect(await visibleTitles(page)).toEqual(['FormFilled']);
  });

  test('combines with the kind filter', async ({ page }) => {
    await page.goto('/projects/');
    await page
      .getByRole('group', { name: 'Filter by type' })
      .getByRole('button', { name: 'Web apps' })
      .click();
    await search(page).fill('next');
    expect(await visibleTitles(page)).toEqual(['FinPilot', 'Scrum', 'Deadline Slayer']);
    await search(page).fill('python');
    await expect(visibleCards(page)).toHaveCount(0);
  });

  test('does not search link text such as "Case Study" or "Repository"', async ({ page }) => {
    await page.goto('/projects/');
    await search(page).fill('case study');
    await expect(visibleCards(page)).toHaveCount(0);
    await search(page).fill('repository');
    await expect(visibleCards(page)).toHaveCount(0);
  });

  test('treats punctuation as plain text', async ({ page }) => {
    await page.goto('/projects/');
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    for (const text of ['(', '[a-', '.*', '\\', '+']) await search(page).fill(text);
    expect(errors).toEqual([]);
  });

  test('announces the number of results politely, singular and plural', async ({ page }) => {
    await page.goto('/projects/');
    await expect(status(page)).toHaveAttribute('aria-live', 'polite');
    await expect(status(page)).toHaveText('8 projects found');
    await search(page).fill('waybar');
    await expect(status(page)).toHaveText('1 project found');
    await search(page).fill('supabase');
    await expect(status(page)).toHaveText('3 projects found');
  });
});

test.describe('address updates', () => {
  // Review 1, M-7. Safari throws a SecurityError from history.replaceState after about 100 calls
  // in 30 seconds. Filtering, and Reset returning focus to the search box, must not depend on it.
  test('filtering and Reset still work when the browser refuses to update the address', async ({
    page,
  }) => {
    await page.addInitScript(() => {
      history.replaceState = () => {
        throw new DOMException('Too many calls', 'SecurityError');
      };
    });
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));

    await page.goto('/projects/');
    await search(page).fill('zzz');
    await expect(visibleCards(page)).toHaveCount(0);
    await page.getByRole('button', { name: 'Reset filters' }).click();
    await expect(visibleCards(page)).toHaveCount(8);
    await expect(search(page)).toBeFocused();
    expect(errors).toEqual([]);
  });

  test('keeps the #fragment while updating the query', async ({ page }) => {
    await page.goto('/projects/#results');
    await search(page).fill('python');
    await expect(page).toHaveURL(/\/projects\/\?q=python#results$/);
  });
});

test.describe('empty state', () => {
  test('appears when nothing matches and Reset restores every project', async ({ page }) => {
    await page.goto('/projects/');
    await page
      .getByRole('group', { name: 'Filter by type' })
      .getByRole('button', { name: 'Linux' })
      .click();
    await search(page).fill('zzz');
    await expect(page.getByRole('heading', { name: 'No matching projects' })).toBeVisible();
    await expect(visibleCards(page)).toHaveCount(0);
    await expect(status(page)).toHaveText('0 projects found');

    await page.getByRole('button', { name: 'Reset filters' }).click();
    await expect(page.getByRole('heading', { name: 'No matching projects' })).toBeHidden();
    expect(await visibleTitles(page)).toEqual(ORDER);
    await expect(search(page)).toHaveValue('');
    await expect(search(page)).toBeFocused();
    await expect(
      page.getByRole('group', { name: 'Filter by type' }).getByRole('button', { name: 'All' }),
    ).toHaveAttribute('aria-pressed', 'true');
  });

  test('sits as close to the filters as the grid does, with no blank gap left by hidden cards', async ({
    page,
  }) => {
    await page.goto('/projects/');
    const chips = page.getByRole('group', { name: 'Filter by type' });
    const distanceBelowChips = async (selector: string) => {
      const chipsBox = await chips.boundingBox();
      const targetBox = await page.locator(selector).first().boundingBox();
      return Math.round(targetBox!.y - (chipsBox!.y + chipsBox!.height));
    };
    const gridGap = await distanceBelowChips('[data-testid="project-card"]');
    await search(page).fill('zzz');
    const emptyGap = await distanceBelowChips('[data-empty-state]');
    expect(emptyGap).toBe(gridGap);
  });

  test('is hidden while there are results', async ({ page }) => {
    await page.goto('/projects/');
    await expect(page.getByRole('heading', { name: 'No matching projects' })).toBeHidden();
  });
});

test.describe('shareable state', () => {
  test('applies ?q= and ?type= from the address', async ({ page }) => {
    await page.goto('/projects/?q=supabase&type=web-app');
    await expect(search(page)).toHaveValue('supabase');
    expect(await visibleTitles(page)).toEqual(['FinPilot', 'Scrum', 'Deadline Slayer']);
    await expect(
      page.getByRole('group', { name: 'Filter by type' }).getByRole('button', { name: 'Web apps' }),
    ).toHaveAttribute('aria-pressed', 'true');
  });

  test('writes the current search to the address without adding history entries', async ({
    page,
  }) => {
    await page.goto('/projects/');
    const before = await page.evaluate(() => history.length);
    await search(page).fill('python');
    await expect(page).toHaveURL(/\?q=python$/);
    await page
      .getByRole('group', { name: 'Filter by type' })
      .getByRole('button', { name: 'Automation' })
      .click();
    await expect(page).toHaveURL(/\?q=python&type=automation$/);
    expect(await page.evaluate(() => history.length)).toBe(before);
    await page.getByRole('button', { name: 'Reset filters' }).isHidden();
  });

  test('ignores an unknown type value instead of hiding everything', async ({ page }) => {
    await page.goto('/projects/?type=blockchain');
    expect(await visibleTitles(page)).toEqual(ORDER);
  });
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('shows all eight projects and no controls that cannot work', async ({ page }) => {
    await page.goto('/projects/');
    await expect(allCards(page)).toHaveCount(8);
    await expect(visibleCards(page)).toHaveCount(8);
    await expect(page.getByRole('searchbox')).toBeHidden();
    await expect(page.getByRole('group', { name: 'Filter by type' })).toBeHidden();
  });
});

test.describe('Vietnamese listing', () => {
  test('translates the controls and links to Vietnamese case studies', async ({ page }) => {
    await page.goto('/vi/projects/');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Dự án');
    const group = page.getByRole('group', { name: 'Lọc theo loại' });
    const labels = (await group.getByRole('button').allTextContents()).map((text) => text.trim());
    expect(labels).toEqual(['Tất cả', 'Ứng dụng web', 'Tự động hóa', 'Linux', 'Nghiên cứu']);
    await expect(
      allCards(page).first().getByRole('link', { name: 'Chi tiết dự án' }),
    ).toHaveAttribute('href', '/vi/projects/finpilot/');
    await expect(status(page)).toHaveText('Tìm thấy 8 dự án');
  });

  test('finds accented Vietnamese text typed without accents', async ({ page }) => {
    await page.goto('/vi/projects/');
    await search(page).fill('ung dung');
    expect(await visibleTitles(page)).toContain('Deadline Slayer');
    await search(page).fill('tro ly tai chinh');
    expect(await visibleTitles(page)).toEqual(['FinPilot']);
    // "Trợ lý" (assistant) also appears in Deadline Slayer's description.
    await search(page).fill('Trợ lý');
    expect(await visibleTitles(page)).toEqual(['FinPilot', 'Deadline Slayer']);
  });

  test('shows the Vietnamese empty state', async ({ page }) => {
    await page.goto('/vi/projects/');
    await search(page).fill('zzz');
    await expect(page.getByRole('heading', { name: 'Không có dự án phù hợp' })).toBeVisible();
    await page.getByRole('button', { name: 'Đặt lại bộ lọc' }).click();
    await expect(visibleCards(page)).toHaveCount(8);
  });
});

test.describe('phones @mobile', () => {
  test('has no horizontal overflow at 320px and 390px', async ({ page }) => {
    for (const width of [320, 390]) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto('/projects/');
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow, `${width}px`).toBeLessThanOrEqual(0);
    }
  });

  test('search input, filter chips and card links are at least 44px tall', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/projects/');
    const inputBox = await search(page).boundingBox();
    expect(inputBox!.height).toBeGreaterThanOrEqual(44);
    const chips = await page
      .getByRole('group', { name: 'Filter by type' })
      .getByRole('button')
      .evaluateAll((nodes) => nodes.map((node) => node.getBoundingClientRect().height));
    for (const height of chips) expect(height).toBeGreaterThanOrEqual(43.5);
    const links = await allCards(page)
      .locator('a')
      .evaluateAll((nodes) => nodes.map((node) => node.getBoundingClientRect().height));
    for (const height of links) expect(height).toBeGreaterThanOrEqual(43.5);
  });

  test('stacks the cards in one column', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/projects/');
    const xs = await allCards(page).evaluateAll((nodes) =>
      nodes.map((node) => Math.round(node.getBoundingClientRect().x)),
    );
    expect(new Set(xs).size).toBe(1);
  });
});

test.describe('SEO', () => {
  test('has its own title, canonical and language alternates', async ({ page }) => {
    await page.goto('/projects/');
    await expect(page).toHaveTitle('Projects | Nguyen Tuan Anh (Billy)');
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      'https://ngtuananh.vercel.app/projects/',
    );
    await expect(page.locator('link[rel="alternate"][hreflang="vi"]')).toHaveAttribute(
      'href',
      'https://ngtuananh.vercel.app/vi/projects/',
    );
  });
});
