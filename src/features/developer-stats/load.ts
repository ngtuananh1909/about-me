import { readStatsCache, writeStatsCache, type StatsStorage } from './cache';
import { fetchCodeforcesStats } from './codeforces';
import { GithubApiError, fetchGithubStats } from './github';
import type { LoadedStats, StatsNotice, StatsSnapshot } from './types';

export interface LoadStatsOptions {
  snapshot: StatsSnapshot;
  storage: StatsStorage | null;
  fetchImpl?: typeof fetch;
  now?: () => number;
  timeoutMs?: number;
  login: string;
  codeforcesHandle?: string;
}

function noticeForError(err: unknown): StatsNotice {
  if (err instanceof GithubApiError) {
    if (err.kind === 'rate-limited') return 'rate-limited';
    if (err.kind === 'network' || err.kind === 'timeout') return 'offline';
  }
  return 'unavailable';
}

export async function loadDeveloperStats({
  snapshot,
  storage,
  fetchImpl = fetch,
  now = () => Date.now(),
  timeoutMs = 8000,
  login,
  codeforcesHandle,
}: LoadStatsOptions): Promise<LoadedStats> {
  const currentTime = now();
  const cached = readStatsCache(storage, currentTime);
  if (cached?.fresh) {
    return {
      status: 'ready',
      source: 'cache',
      data: { github: cached.github, codeforces: cached.codeforces },
      fetchedAt: cached.fetchedAt,
      stale: false,
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const [github, codeforces] = await Promise.all([
      fetchGithubStats(login, { fetchImpl, signal: controller.signal }),
      fetchCodeforcesStats(codeforcesHandle, { fetchImpl, signal: controller.signal }).catch(() =>
        codeforcesHandle ? snapshot.codeforces : ('not-configured' as const),
      ),
    ]);

    const fetchedAt = new Date(currentTime).toISOString();
    writeStatsCache(storage, { fetchedAt, github, codeforces });
    return {
      status: 'ready',
      source: 'live',
      data: { github, codeforces },
      fetchedAt,
      stale: false,
    };
  } catch (err) {
    const notice = noticeForError(err);
    if (cached) {
      return {
        status: 'ready',
        source: 'cache',
        data: { github: cached.github, codeforces: cached.codeforces },
        fetchedAt: cached.fetchedAt,
        stale: true,
        notice,
      };
    }
    if (snapshot.github) {
      return {
        status: 'ready',
        source: 'snapshot',
        data: { github: snapshot.github, codeforces: snapshot.codeforces },
        fetchedAt: snapshot.generatedAt,
        stale: true,
        notice,
      };
    }
    return {
      status: 'unavailable',
      reason: notice,
    };
  } finally {
    clearTimeout(timer);
  }
}
