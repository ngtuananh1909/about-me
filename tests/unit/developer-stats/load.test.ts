import { describe, expect, it, vi } from 'vitest';
import { loadDeveloperStats } from '../../../src/features/developer-stats/load';
import type { StatsSnapshot } from '../../../src/features/developer-stats/types';

const SNAPSHOT: StatsSnapshot = {
  version: 1,
  generatedAt: '2026-11-25T00:00:00.000Z',
  origin: 'fixture',
  github: {
    login: 'ngtuananh1909',
    publicRepos: 9,
    followers: 15,
    topLanguages: [{ name: 'TypeScript', repoCount: 5 }],
    recentRepos: [],
  },
  codeforces: 'not-configured',
};

describe('loadDeveloperStats', () => {
  it('falls back to snapshot with rate-limited notice when GitHub returns 403', async () => {
    const fetchImpl = vi.fn(
      async () =>
        new Response(JSON.stringify({ message: 'rate limit' }), {
          status: 403,
          headers: { 'x-ratelimit-remaining': '0' },
        }),
    );

    const result = await loadDeveloperStats({
      snapshot: SNAPSHOT,
      storage: null,
      fetchImpl,
      now: () => 1_764_100_000_000,
      login: 'ngtuananh1909',
    });

    expect(result.status).toBe('ready');
    if (result.status === 'ready') {
      expect(result.source).toBe('snapshot');
      expect(result.stale).toBe(true);
      expect(result.notice).toBe('rate-limited');
      expect(result.data.github?.publicRepos).toBe(9);
    }
  });

  it('returns unavailable when both live fetch and snapshot have no data', async () => {
    const fetchImpl = vi.fn(async () => {
      throw new Error('Network down');
    });

    const result = await loadDeveloperStats({
      snapshot: { ...SNAPSHOT, origin: 'none', github: null },
      storage: null,
      fetchImpl,
      now: () => 1_764_100_000_000,
      login: 'ngtuananh1909',
    });

    expect(result.status).toBe('unavailable');
  });
});
