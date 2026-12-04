export interface GithubLanguage {
  name: string;
  repoCount: number;
}

export interface GithubRepoSummary {
  name: string;
  description?: string;
  language?: string;
  stars: number;
  url: string;
  updatedAt: string;
}

export interface ContributionWeek {
  days: Array<{ date: string; count: number }>;
}

export interface GithubStats {
  login: string;
  publicRepos: number;
  followers: number;
  topLanguages: GithubLanguage[];
  recentRepos: GithubRepoSummary[];
  contributions?: {
    total: number;
    weeks: ContributionWeek[];
  };
}

export interface CodeforcesStats {
  handle: string;
  rating: number;
  maxRating: number;
  rank: string;
  maxRank: string;
  history: Array<{ contestName: string; rating: number; timestamp: number }>;
}

export interface StatsSnapshot {
  version: 1;
  generatedAt: string;
  origin: 'build-fetch' | 'fixture' | 'none';
  github: GithubStats | null;
  codeforces: CodeforcesStats | 'not-configured';
}

export type GithubApiErrorKind =
  'rate-limited' | 'not-found' | 'network' | 'timeout' | 'invalid-response';

export type StatsNotice = 'rate-limited' | 'offline' | 'unavailable';

export type LoadedStats =
  | {
      status: 'ready';
      source: 'live' | 'cache' | 'snapshot';
      data: {
        github: GithubStats | null;
        codeforces: CodeforcesStats | 'not-configured';
      };
      fetchedAt: string;
      stale: boolean;
      notice?: StatsNotice;
    }
  | {
      status: 'unavailable';
      reason: string;
    };
