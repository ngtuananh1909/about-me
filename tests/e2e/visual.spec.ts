import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { test } from '@playwright/test';
import { skipBoot } from './desktop-helpers';

const PAIRS = [
  {
    name: 'home-light-1280',
    stitch: 'professional_homepage_light',
    route: '/',
    width: 1280,
    height: 800,
    scheme: 'light' as const,
  },
  {
    name: 'home-dark-1280',
    stitch: 'professional_homepage_desktop',
    route: '/',
    width: 1280,
    height: 800,
    scheme: 'dark' as const,
  },
  {
    name: 'home-light-390',
    stitch: 'professional_homepage_mobile',
    route: '/',
    width: 390,
    height: 844,
    scheme: 'light' as const,
  },
  {
    name: 'projects-light-1280',
    stitch: 'projects_listing',
    route: '/projects/',
    width: 1280,
    height: 800,
    scheme: 'light' as const,
  },
  {
    name: 'case-study-light-1280',
    stitch: 'project_case_study_template',
    route: '/projects/finpilot/',
    width: 1280,
    height: 800,
    scheme: 'light' as const,
  },
  {
    name: 'qr-light-1280',
    stitch: 'qr_generator',
    route: '/tools/qr/',
    width: 1280,
    height: 800,
    scheme: 'light' as const,
  },
  {
    name: 'desktop-light-1280',
    stitch: 'developer_desktop_light',
    route: '/desktop/',
    width: 1280,
    height: 800,
    scheme: 'light' as const,
    desktop: true,
  },
  {
    name: 'desktop-dark-1280',
    stitch: 'developer_desktop',
    route: '/desktop/',
    width: 1280,
    height: 800,
    scheme: 'dark' as const,
    desktop: true,
  },
  {
    name: 'stats-light-1280',
    stitch: 'developer_stats_application',
    route: '/desktop/?app=stats',
    width: 1280,
    height: 800,
    scheme: 'light' as const,
    desktop: true,
  },
  {
    name: 'mobile-launcher-dark-390',
    stitch: 'mobile_developer_launcher',
    route: '/desktop/',
    width: 390,
    height: 844,
    scheme: 'dark' as const,
    desktop: true,
  },
];

for (const pair of PAIRS) {
  test(`visual comparison: ${pair.name}`, async ({ page }) => {
    await page.setViewportSize({ width: pair.width, height: pair.height });
    await page.emulateMedia({ colorScheme: pair.scheme });

    const stitchUrl = pathToFileURL(
      resolve(process.cwd(), 'stitch_billy_portfolio_v2', pair.stitch, 'code.html'),
    ).href;
    await page.goto(stitchUrl, { waitUntil: 'networkidle' });
    await page.screenshot({ path: `test-results/visual/compare/${pair.name}-stitch.png` });

    if (pair.desktop) await skipBoot(page);
    await page.goto(pair.route, { waitUntil: 'networkidle' });
    await page.screenshot({ path: `test-results/visual/compare/${pair.name}-build.png` });
  });
}
