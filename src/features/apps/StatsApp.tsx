import { Activity, ExternalLink, RefreshCw } from 'lucide-react';
import type { Dictionary } from '../../i18n';
import { formatMessage } from '../../i18n/format';
import type { StatsSnapshot } from '../developer-stats/types';
import { Heatmap } from './stats/Heatmap';
import { RatingChart } from './stats/RatingChart';
import { useDeveloperStats } from './stats/useDeveloperStats';

export interface StatsAppProps {
  snapshot: StatsSnapshot;
  githubLogin: string;
  githubUrl: string;
  codeforcesHandle?: string;
  leetcodeUrl?: string;
  strings: Dictionary['desktop']['statsApp'];
  common: Pick<Dictionary['common'], 'loading' | 'unavailable' | 'retry' | 'lastUpdated'> & {
    opensInNewTab?: string;
  };
}

export function StatsApp({
  snapshot,
  githubLogin,
  githubUrl,
  codeforcesHandle,
  leetcodeUrl,
  strings,
  common,
}: StatsAppProps) {
  const { state, reload } = useDeveloperStats(snapshot, githubLogin, codeforcesHandle);

  if (state.status === 'loading') {
    return (
      <div className="flex h-full items-center justify-center p-gutter-md text-body-sm text-on-surface-variant">
        <span role="status">{common.loading}</span>
      </div>
    );
  }

  if (state.status === 'unavailable') {
    return (
      <div className="flex h-full flex-col items-start justify-center gap-gutter-sm p-gutter-md text-on-surface">
        <p className="text-body-md font-medium">{common.unavailable}</p>
        <button
          type="button"
          onClick={reload}
          className="inline-flex min-h-11 items-center gap-2 rounded-control border border-outline-variant bg-surface-container px-4 text-label-md text-primary hover:bg-surface-container-high"
        >
          <RefreshCw size={15} aria-hidden="true" />
          {common.retry}
        </button>
      </div>
    );
  }

  const { github, codeforces } = state.data;
  const sourceLabel =
    state.source === 'live'
      ? strings.live
      : state.source === 'cache'
        ? strings.cached
        : strings.snapshot;
  const badgeTone = state.stale ? 'border-warning' : 'border-success';
  const noticeText =
    state.notice === 'rate-limited'
      ? strings.rateLimited
      : state.notice === 'offline'
        ? strings.offline
        : state.notice === 'unavailable'
          ? strings.unavailableNotice
          : undefined;

  return (
    <div className="flex h-full min-h-0 flex-col gap-gutter-md overflow-y-auto p-gutter-md text-on-surface">
      <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
        <div className="flex items-center gap-gutter-sm">
          <Activity size={18} aria-hidden="true" className="text-primary" />
          <h2 className="font-display text-title-md font-semibold">{strings.heading}</h2>
          <span
            className={`rounded-full border ${badgeTone} bg-surface-container-high px-2.5 py-0.5 text-label-xs text-on-surface`}
          >
            {sourceLabel}
          </span>
        </div>
        <div className="flex items-center gap-gutter-sm">
          <span className="font-mono text-mono-xs text-on-surface-variant">
            {formatMessage(common.lastUpdated, { time: state.fetchedAt.slice(0, 10) })}
          </span>
          <button
            type="button"
            onClick={reload}
            aria-label={strings.refresh}
            className="inline-flex min-h-9 min-w-9 items-center justify-center rounded-control border border-outline-variant bg-surface-container px-2 text-on-surface hover:bg-surface-container-high"
          >
            <RefreshCw size={14} aria-hidden="true" />
          </button>
        </div>
      </div>

      {noticeText && (
        <p
          role="status"
          className="rounded-control border border-warning bg-surface-container-high px-3 py-2 text-body-sm text-on-surface"
        >
          {noticeText}
        </p>
      )}

      {github && (
        <section className="space-y-gutter-sm rounded-md border border-outline-variant bg-surface-container p-gutter-md">
          <div className="flex items-center justify-between">
            <a
              href={githubUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 font-display text-title-sm font-semibold text-primary hover:underline"
            >
              @{github.login}
              <ExternalLink size={14} aria-hidden="true" />
              <span className="sr-only"> {common.opensInNewTab ?? '(opens in new tab)'}</span>
            </a>
          </div>

          <dl className="grid grid-cols-2 gap-gutter-sm sm:grid-cols-3">
            <div>
              <dt className="text-label-xs text-on-surface-variant">{strings.publicRepos}</dt>
              <dd className="font-display text-headline-sm font-semibold">{github.publicRepos}</dd>
            </div>
            <div>
              <dt className="text-label-xs text-on-surface-variant">{strings.followers}</dt>
              <dd className="font-display text-headline-sm font-semibold">{github.followers}</dd>
            </div>
            {github.topLanguages.length > 0 && (
              <div className="col-span-2 sm:col-span-1">
                <dt className="text-label-xs text-on-surface-variant">{strings.topLanguages}</dt>
                <dd className="text-body-sm">
                  {github.topLanguages
                    .slice(0, 3)
                    .map((l) => l.name)
                    .join(', ')}
                </dd>
              </div>
            )}
          </dl>

          {github.contributions ? (
            <Heatmap
              total={github.contributions.total}
              weeks={github.contributions.weeks}
              label={strings.heatmapLabel}
              summary={formatMessage(strings.heatmapSummary, {
                total: github.contributions.total,
              })}
            />
          ) : (
            <p className="text-label-xs text-on-surface-variant">{strings.heatmapUnavailable}</p>
          )}
        </section>
      )}

      <section className="space-y-gutter-sm rounded-md border border-outline-variant bg-surface-container p-gutter-md">
        <h3 className="font-display text-title-sm font-semibold">{strings.codeforcesHeading}</h3>
        {codeforces === 'not-configured' ? (
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
            <p className="text-body-sm text-on-surface-variant">{strings.codeforcesUnlinked}</p>
            {leetcodeUrl && (
              <a
                href={leetcodeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-9 items-center gap-1 text-label-sm font-medium text-primary hover:underline"
              >
                {strings.leetcodeLink}
                <ExternalLink size={14} aria-hidden="true" />
                <span className="sr-only"> {common.opensInNewTab ?? '(opens in new tab)'}</span>
              </a>
            )}
          </div>
        ) : (
          <RatingChart
            history={codeforces.history}
            label={strings.ratingLabel}
            summary={formatMessage(strings.ratingSummary, {
              rating: codeforces.rating,
              maxRating: codeforces.maxRating,
            })}
          />
        )}
      </section>
    </div>
  );
}
