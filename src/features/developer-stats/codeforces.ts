import type { CodeforcesStats } from './types';

export interface FetchCodeforcesOptions {
  fetchImpl?: typeof fetch;
  signal?: AbortSignal;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

export async function fetchCodeforcesStats(
  handle: string | undefined,
  { fetchImpl = fetch, signal }: FetchCodeforcesOptions = {},
): Promise<CodeforcesStats | 'not-configured'> {
  if (!handle || handle.trim().length === 0) return 'not-configured';

  const encoded = encodeURIComponent(handle.trim());
  const [infoRes, ratingRes] = await Promise.all([
    fetchImpl(`https://codeforces.com/api/user.info?handles=${encoded}`, { signal }),
    fetchImpl(`https://codeforces.com/api/user.rating?handle=${encoded}`, { signal }),
  ]);

  if (!infoRes.ok || !ratingRes.ok) {
    throw new Error(`Codeforces API error (${infoRes.status}/${ratingRes.status})`);
  }

  const infoJson = (await infoRes.json()) as unknown;
  const ratingJson = (await ratingRes.json()) as unknown;
  if (
    !isRecord(infoJson) ||
    infoJson.status !== 'OK' ||
    !Array.isArray(infoJson.result) ||
    !isRecord(infoJson.result[0])
  ) {
    throw new Error('Invalid Codeforces user.info payload');
  }

  const user = infoJson.result[0];
  const historyRows =
    isRecord(ratingJson) && ratingJson.status === 'OK' && Array.isArray(ratingJson.result)
      ? ratingJson.result.filter(isRecord)
      : [];

  return {
    handle: String(user.handle ?? handle),
    rating: typeof user.rating === 'number' ? user.rating : 0,
    maxRating: typeof user.maxRating === 'number' ? user.maxRating : 0,
    rank: typeof user.rank === 'string' ? user.rank : 'unrated',
    maxRank: typeof user.maxRank === 'string' ? user.maxRank : 'unrated',
    history: historyRows
      .filter(
        (row) =>
          typeof row.contestName === 'string' &&
          typeof row.newRating === 'number' &&
          typeof row.ratingUpdateTimeSeconds === 'number',
      )
      .map((row) => ({
        contestName: row.contestName as string,
        rating: row.newRating as number,
        timestamp: (row.ratingUpdateTimeSeconds as number) * 1000,
      })),
  };
}
