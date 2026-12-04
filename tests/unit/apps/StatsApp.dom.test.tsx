// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { StatsApp } from '../../../src/features/apps/StatsApp';
import { Heatmap } from '../../../src/features/apps/stats/Heatmap';
import { RatingChart } from '../../../src/features/apps/stats/RatingChart';
import type { StatsSnapshot } from '../../../src/features/developer-stats/types';
import { en } from '../../../src/i18n/en';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const SNAPSHOT: StatsSnapshot = {
  version: 1,
  generatedAt: '2026-11-25T12:00:00.000Z',
  origin: 'fixture',
  github: {
    login: 'ngtuananh1909',
    publicRepos: 8,
    followers: 12,
    topLanguages: [{ name: 'TypeScript', repoCount: 4 }],
    recentRepos: [],
  },
  codeforces: 'not-configured',
};

describe('Heatmap and RatingChart', () => {
  it('renders Heatmap SVG with accessible text alternative', () => {
    render(
      <Heatmap
        total={5}
        weeks={[{ days: [{ date: '2026-11-25', count: 5 }] }]}
        label="Contribution heatmap"
        summary="5 contributions"
      />,
    );
    expect(screen.getByRole('img', { name: 'Contribution heatmap' })).toBeVisible();
    expect(screen.getByText('5 contributions')).toBeVisible();
  });

  it('renders RatingChart SVG with accessible text alternative', () => {
    render(
      <RatingChart
        history={[
          { contestName: 'Round 1', rating: 1200, timestamp: 1 },
          { contestName: 'Round 2', rating: 1350, timestamp: 2 },
        ]}
        label="Codeforces rating history"
        summary="Peak 1350"
      />,
    );
    expect(screen.getByRole('img', { name: 'Codeforces rating history' })).toBeVisible();
    expect(screen.getByText('Peak 1350')).toBeVisible();
  });
});

describe('StatsApp', () => {
  it('shows loading then falls back to snapshot with rate-limited notice and last updated', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response(JSON.stringify({ message: 'rate limit' }), {
            status: 403,
            headers: { 'x-ratelimit-remaining': '0' },
          }),
      ),
    );

    render(
      <StatsApp
        snapshot={SNAPSHOT}
        githubLogin="ngtuananh1909"
        githubUrl="https://github.com/ngtuananh1909"
        leetcodeUrl="https://leetcode.com/u/nta1909k7/"
        strings={en.desktop.statsApp}
        common={en.common}
      />,
    );

    expect(screen.getByText(en.common.loading)).toBeVisible();
    expect(await screen.findByText(en.desktop.statsApp.rateLimited)).toBeVisible();
    expect(screen.getByText(/Last updated 2026-11-25/)).toBeVisible();
    expect(screen.getByText(en.desktop.statsApp.codeforcesUnlinked)).toBeVisible();
  });

  it('shows unavailable when snapshot is empty and live fetch fails', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new Error('offline');
      }),
    );

    render(
      <StatsApp
        snapshot={{ ...SNAPSHOT, origin: 'none', github: null }}
        githubLogin="ngtuananh1909"
        githubUrl="https://github.com/ngtuananh1909"
        strings={en.desktop.statsApp}
        common={en.common}
      />,
    );

    expect(await screen.findByText(en.common.unavailable)).toBeVisible();
  });
});
