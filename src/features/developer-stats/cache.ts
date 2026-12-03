import type { CodeforcesStats, GithubStats } from './types';

export const STATS_CACHE_TTL_MS = 21_600_000;
export const STATS_CACHE_KEY = 'billy:stats:v1';

export interface CachedStatsEntry {
  fetchedAt: string;
  github: GithubStats | null;
  codeforces: CodeforcesStats | 'not-configured';
  fresh: boolean;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

function isValidContributions(value: unknown): boolean {
  if (value === undefined) return true;
  if (!isRecord(value) || typeof value.total !== 'number' || !Array.isArray(value.weeks)) {
    return false;
  }
  return value.weeks.every(
    (week) =>
      isRecord(week) &&
      Array.isArray(week.days) &&
      week.days.every(
        (day) => isRecord(day) && typeof day.date === 'string' && typeof day.count === 'number',
      ),
  );
}

function isValidGithubStats(value: unknown): value is GithubStats {
  if (!isRecord(value)) return false;
  return (
    typeof value.login === 'string' &&
    typeof value.publicRepos === 'number' &&
    typeof value.followers === 'number' &&
    Array.isArray(value.topLanguages) &&
    Array.isArray(value.recentRepos) &&
    isValidContributions(value.contributions)
  );
}

function isValidCodeforces(value: unknown): value is CodeforcesStats | 'not-configured' {
  if (value === 'not-configured') return true;
  if (!isRecord(value)) return false;
  return (
    typeof value.handle === 'string' &&
    typeof value.rating === 'number' &&
    typeof value.maxRating === 'number' &&
    Array.isArray(value.history)
  );
}

export type StatsStorage = Pick<Storage, 'getItem' | 'setItem'>;

export function readStatsCache(storage: StatsStorage | null, now: number): CachedStatsEntry | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(STATS_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    if (!isRecord(parsed) || typeof parsed.fetchedAt !== 'string') return null;
    const timestamp = Date.parse(parsed.fetchedAt);
    if (!Number.isFinite(timestamp)) return null;
    if (parsed.github !== null && !isValidGithubStats(parsed.github)) return null;
    if (!isValidCodeforces(parsed.codeforces)) return null;

    return {
      fetchedAt: parsed.fetchedAt,
      github: parsed.github,
      codeforces: parsed.codeforces,
      fresh: now - timestamp < STATS_CACHE_TTL_MS,
    };
  } catch {
    return null;
  }
}

export function writeStatsCache(
  storage: StatsStorage | null,
  entry: {
    fetchedAt: string;
    github: GithubStats | null;
    codeforces: CodeforcesStats | 'not-configured';
  },
): void {
  if (!storage) return;
  try {
    storage.setItem(STATS_CACHE_KEY, JSON.stringify(entry));
  } catch {
    // Ignore storage errors (private mode / quota exceeded).
  }
}
