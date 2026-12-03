import { afterEach, describe, expect, it } from 'vitest';
import { getBuildStatsSnapshot } from '../../../src/features/developer-stats/snapshot.server';

const origSource = process.env.STATS_SOURCE;
const origToken = process.env.GITHUB_TOKEN;

afterEach(() => {
  process.env.STATS_SOURCE = origSource;
  process.env.GITHUB_TOKEN = origToken;
});

describe('getBuildStatsSnapshot', () => {
  it('reads fixture snapshot when STATS_SOURCE=fixture without leaking any token', async () => {
    process.env.STATS_SOURCE = 'fixture';
    process.env.GITHUB_TOKEN = 'ghp_secret_test_token_12345';

    const snapshot = await getBuildStatsSnapshot('ngtuananh1909');
    expect(snapshot.origin).toBe('fixture');
    expect(snapshot.github?.publicRepos).toBe(8);
    expect(snapshot.codeforces).toBe('not-configured');
    expect(JSON.stringify(snapshot)).not.toContain('ghp_secret_test_token_12345');
  });

  it('returns empty none snapshot when STATS_SOURCE=none', async () => {
    process.env.STATS_SOURCE = 'none';
    const snapshot = await getBuildStatsSnapshot('ngtuananh1909');
    expect(snapshot.origin).toBe('none');
    expect(snapshot.github).toBeNull();
  });
});
