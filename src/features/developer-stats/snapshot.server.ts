import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fetchCodeforcesStats } from './codeforces';
import { fetchGithubStats } from './github';
import type { StatsSnapshot } from './types';

let cachedPromise: Promise<StatsSnapshot> | null = null;

function readEnv(key: string): string | undefined {
  return process.env[key];
}

async function readFixtureSnapshot(): Promise<StatsSnapshot> {
  const filePath = resolve(process.cwd(), 'tests/fixtures/stats-snapshot.json');
  const raw = await readFile(filePath, 'utf8');
  return JSON.parse(raw) as StatsSnapshot;
}

export async function getBuildStatsSnapshot(
  login: string,
  codeforcesHandle?: string,
): Promise<StatsSnapshot> {
  const source = readEnv('STATS_SOURCE') ?? 'live';

  if (source === 'none') {
    return {
      version: 1,
      generatedAt: new Date().toISOString(),
      origin: 'none',
      github: null,
      codeforces: 'not-configured',
    };
  }

  if (source === 'fixture') {
    return readFixtureSnapshot();
  }

  const token = readEnv('GITHUB_TOKEN')?.trim() || undefined;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);

  try {
    const [github, codeforces] = await Promise.all([
      fetchGithubStats(login, { signal: controller.signal, token }),
      fetchCodeforcesStats(codeforcesHandle, { signal: controller.signal }).catch(() =>
        codeforcesHandle ? ('not-configured' as const) : ('not-configured' as const),
      ),
    ]);
    return {
      version: 1,
      generatedAt: new Date().toISOString(),
      origin: 'build-fetch',
      github,
      codeforces,
    };
  } catch {
    return {
      version: 1,
      generatedAt: new Date().toISOString(),
      origin: 'none',
      github: null,
      codeforces: 'not-configured',
    };
  } finally {
    clearTimeout(timer);
  }
}

export function getCachedBuildStatsSnapshot(
  login: string,
  codeforcesHandle?: string,
): Promise<StatsSnapshot> {
  if (!cachedPromise) {
    cachedPromise = getBuildStatsSnapshot(login, codeforcesHandle);
  }
  return cachedPromise;
}
