import type { ContributionWeek, GithubApiErrorKind, GithubStats } from './types';

export class GithubApiError extends Error {
  readonly kind: GithubApiErrorKind;
  readonly status?: number;

  constructor(kind: GithubApiErrorKind, message: string, status?: number) {
    super(message);
    this.name = 'GithubApiError';
    this.kind = kind;
    this.status = status;
  }
}

export interface FetchGithubOptions {
  fetchImpl?: typeof fetch;
  signal?: AbortSignal;
  /** Optional server/build-time token for GraphQL contribution calendar. Never pass in browser. */
  token?: string;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

async function fetchJson(
  url: string,
  init: RequestInit,
  fetchImpl: typeof fetch,
): Promise<unknown> {
  let response: Response;
  try {
    response = await fetchImpl(url, init);
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new GithubApiError('timeout', 'GitHub request timed out');
    }
    if (err instanceof Error && err.name === 'AbortError') {
      throw new GithubApiError('timeout', 'GitHub request timed out');
    }
    throw new GithubApiError('network', 'GitHub network request failed');
  }

  if (response.status === 404) {
    throw new GithubApiError('not-found', `GitHub user not found (${response.status})`, 404);
  }
  if (
    response.status === 429 ||
    (response.status === 403 && response.headers.get('x-ratelimit-remaining') === '0')
  ) {
    throw new GithubApiError('rate-limited', 'GitHub API rate limit exceeded', response.status);
  }
  if (!response.ok) {
    throw new GithubApiError(
      'invalid-response',
      `GitHub API returned status ${response.status}`,
      response.status,
    );
  }

  try {
    return (await response.json()) as unknown;
  } catch {
    throw new GithubApiError('invalid-response', 'Malformed JSON from GitHub API');
  }
}

async function fetchContributions(
  login: string,
  token: string,
  fetchImpl: typeof fetch,
  signal?: AbortSignal,
): Promise<GithubStats['contributions']> {
  const query = `query($login:String!){user(login:$login){contributionsCollection{contributionCalendar{totalContributions weeks{contributionDays{date contributionCount}}}}}}`;
  const response = await fetchImpl('https://api.github.com/graphql', {
    method: 'POST',
    signal,
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${token}`,
      'user-agent': 'billy-portfolio-v2',
    },
    body: JSON.stringify({ query, variables: { login } }),
  });
  if (!response.ok) return undefined;
  const payload = (await response.json()) as unknown;
  if (!isRecord(payload) || !isRecord(payload.data) || !isRecord(payload.data.user)) {
    return undefined;
  }
  const collection = payload.data.user.contributionsCollection;
  if (!isRecord(collection) || !isRecord(collection.contributionCalendar)) return undefined;
  const cal = collection.contributionCalendar;
  const total = typeof cal.totalContributions === 'number' ? cal.totalContributions : 0;
  const rawWeeks = Array.isArray(cal.weeks) ? cal.weeks : [];
  const weeks: ContributionWeek[] = rawWeeks
    .filter(isRecord)
    .map((week) => ({
      days: (Array.isArray(week.contributionDays) ? week.contributionDays : [])
        .filter(isRecord)
        .filter((d) => typeof d.date === 'string' && typeof d.contributionCount === 'number')
        .map((d) => ({ date: d.date as string, count: d.contributionCount as number })),
    }))
    .filter((week) => week.days.length > 0);
  return { total, weeks };
}

export async function fetchGithubStats(
  login: string,
  { fetchImpl = fetch, signal, token }: FetchGithubOptions = {},
): Promise<GithubStats> {
  const headers: Record<string, string> = {
    accept: 'application/vnd.github+json',
    'user-agent': 'billy-portfolio-v2',
    ...(token ? { authorization: `Bearer ${token}` } : {}),
  };

  const [userRaw, reposRaw] = await Promise.all([
    fetchJson(
      `https://api.github.com/users/${encodeURIComponent(login)}`,
      { headers, signal },
      fetchImpl,
    ),
    fetchJson(
      `https://api.github.com/users/${encodeURIComponent(login)}/repos?per_page=100&sort=updated`,
      { headers, signal },
      fetchImpl,
    ),
  ]);

  if (!isRecord(userRaw) || typeof userRaw.public_repos !== 'number' || !Array.isArray(reposRaw)) {
    throw new GithubApiError('invalid-response', 'Unexpected GitHub payload shape');
  }

  const followers = typeof userRaw.followers === 'number' ? userRaw.followers : 0;
  const nonForks = reposRaw
    .filter(isRecord)
    .filter(
      (repo) =>
        repo.fork !== true && typeof repo.name === 'string' && typeof repo.html_url === 'string',
    );

  const langCounts = new Map<string, number>();
  for (const repo of nonForks) {
    if (typeof repo.language === 'string' && repo.language.length > 0) {
      langCounts.set(repo.language, (langCounts.get(repo.language) ?? 0) + 1);
    }
  }

  const topLanguages = [...langCounts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 6)
    .map(([name, repoCount]) => ({ name, repoCount }));

  const recentRepos = nonForks.slice(0, 4).map((repo) => ({
    name: repo.name as string,
    description: typeof repo.description === 'string' ? repo.description : undefined,
    language: typeof repo.language === 'string' ? repo.language : undefined,
    stars: typeof repo.stargazers_count === 'number' ? repo.stargazers_count : 0,
    url: repo.html_url as string,
    updatedAt: typeof repo.updated_at === 'string' ? repo.updated_at : '',
  }));

  const contributions = token
    ? await fetchContributions(login, token, fetchImpl, signal).catch(() => undefined)
    : undefined;

  return {
    login,
    publicRepos: userRaw.public_repos,
    followers,
    topLanguages,
    recentRepos,
    ...(contributions ? { contributions } : {}),
  };
}
