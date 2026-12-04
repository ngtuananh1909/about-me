import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  fetchGithubStats,
  type GithubApiError,
} from '../../../src/features/developer-stats/github';

afterEach(() => {
  vi.useRealTimers();
});

const jsonResponse = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', ...headers },
  });

describe('fetchGithubStats', () => {
  it('returns profile counts, top languages and recent non-fork repos on 200', async () => {
    const fetchImpl = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith('/users/billy')) {
        return jsonResponse({ public_repos: 12, followers: 34 });
      }
      if (url.includes('/repos')) {
        return jsonResponse([
          {
            name: 'forked-repo',
            fork: true,
            language: 'Rust',
            stargazers_count: 99,
            html_url: 'https://github.com/billy/forked-repo',
            updated_at: '2026-11-20T00:00:00Z',
          },
          {
            name: 'finpilot',
            fork: false,
            description: 'Finance app',
            language: 'TypeScript',
            stargazers_count: 5,
            html_url: 'https://github.com/billy/finpilot',
            updated_at: '2026-11-25T00:00:00Z',
          },
          {
            name: 'tkb',
            fork: false,
            description: null,
            language: 'Python',
            stargazers_count: 2,
            html_url: 'https://github.com/billy/tkb',
            updated_at: '2026-11-22T00:00:00Z',
          },
        ]);
      }
      throw new Error(`Unexpected URL: ${url}`);
    });

    const stats = await fetchGithubStats('billy', { fetchImpl });
    expect(stats.publicRepos).toBe(12);
    expect(stats.followers).toBe(34);
    expect(stats.recentRepos.map((r) => r.name)).toEqual(['finpilot', 'tkb']);
    expect(stats.topLanguages).toEqual([
      { name: 'Python', repoCount: 1 },
      { name: 'TypeScript', repoCount: 1 },
    ]);
  });

  it('classifies 403 with x-ratelimit-remaining: 0 as rate-limited', async () => {
    const fetchImpl = vi.fn(async () =>
      jsonResponse({ message: 'API rate limit exceeded' }, 403, { 'x-ratelimit-remaining': '0' }),
    );
    await expect(fetchGithubStats('billy', { fetchImpl })).rejects.toMatchObject({
      name: 'GithubApiError',
      kind: 'rate-limited',
    } satisfies Partial<GithubApiError>);
  });

  it('classifies 500 and malformed JSON as invalid-response', async () => {
    const serverErr = vi.fn(async () => jsonResponse({ message: 'oops' }, 500));
    await expect(fetchGithubStats('billy', { fetchImpl: serverErr })).rejects.toMatchObject({
      kind: 'invalid-response',
    });

    const badJson = vi.fn(async () => new Response('not-json{', { status: 200 }));
    await expect(fetchGithubStats('billy', { fetchImpl: badJson })).rejects.toMatchObject({
      kind: 'invalid-response',
    });
  });

  it('classifies an aborted request as timeout', async () => {
    vi.useFakeTimers();
    const controller = new AbortController();
    const fetchImpl = vi.fn(
      (_url: RequestInfo | URL, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            reject(new DOMException('Aborted', 'AbortError'));
          });
        }),
    );

    const promise = fetchGithubStats('billy', { fetchImpl, signal: controller.signal });
    setTimeout(() => controller.abort(), 8000);
    const expectation = expect(promise).rejects.toMatchObject({ kind: 'timeout' });
    await vi.advanceTimersByTimeAsync(8000);
    await expectation;
  });
});
