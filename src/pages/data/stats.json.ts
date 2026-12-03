import type { APIRoute } from 'astro';
import { getCachedBuildStatsSnapshot } from '../../features/developer-stats/snapshot.server';
import { getProfile } from '../../lib/content/queries';

export const prerender = true;

export const GET: APIRoute = async () => {
  const profile = await getProfile('en');
  const snapshot = await getCachedBuildStatsSnapshot(profile.githubLogin, profile.codeforcesHandle);
  return new Response(JSON.stringify(snapshot), {
    headers: { 'content-type': 'application/json; charset=utf-8' },
  });
};
