import { describe, expect, it } from 'vitest';
import {
  STATS_CACHE_KEY,
  STATS_CACHE_TTL_MS,
  readStatsCache,
  writeStatsCache,
} from '../../../src/features/developer-stats/cache';
import type { GithubStats } from '../../../src/features/developer-stats/types';

function makeStorage(initial: Record<string, string> = {}): Storage {
  const map = new Map(Object.entries(initial));
  return {
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
    getItem: (key) => map.get(key) ?? null,
    key: (i) => [...map.keys()][i] ?? null,
    removeItem: (key) => {
      map.delete(key);
    },
    setItem: (key, value) => {
      map.set(key, value);
    },
  };
}

const SAMPLE_GITHUB: GithubStats = {
  login: 'billy',
  publicRepos: 8,
  followers: 10,
  topLanguages: [{ name: 'TypeScript', repoCount: 4 }],
  recentRepos: [],
};

describe('stats cache', () => {
  it('returns fresh hit, misses when absent, and marks expired entries stale', () => {
    const storage = makeStorage();
    expect(readStatsCache(storage, 10_000)).toBeNull();

    writeStatsCache(storage, {
      fetchedAt: new Date(10_000).toISOString(),
      github: SAMPLE_GITHUB,
      codeforces: 'not-configured',
    });

    const hit = readStatsCache(storage, 10_000 + STATS_CACHE_TTL_MS - 1);
    expect(hit?.fresh).toBe(true);
    expect(hit?.github?.login).toBe('billy');

    const expired = readStatsCache(storage, 10_000 + STATS_CACHE_TTL_MS + 1);
    expect(expired?.fresh).toBe(false);
  });

  it('rejects malformed JSON or invalid shape without throwing', () => {
    const corrupt = makeStorage({ [STATS_CACHE_KEY]: '{bad' });
    expect(readStatsCache(corrupt, 10_000)).toBeNull();

    const wrongShape = makeStorage({
      [STATS_CACHE_KEY]: JSON.stringify({ fetchedAt: '2026-01-01T00:00:00Z', github: { foo: 1 } }),
    });
    expect(readStatsCache(wrongShape, 10_000)).toBeNull();
  });

  it('handles throwing storage gracefully', () => {
    const throwing: Storage = {
      length: 0,
      clear: () => {},
      key: () => null,
      removeItem: () => {},
      getItem: () => {
        throw new Error('SecurityError');
      },
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
    };
    expect(readStatsCache(throwing, 10_000)).toBeNull();
    expect(() =>
      writeStatsCache(throwing, {
        fetchedAt: new Date(10_000).toISOString(),
        github: SAMPLE_GITHUB,
        codeforces: 'not-configured',
      }),
    ).not.toThrow();
  });
});
