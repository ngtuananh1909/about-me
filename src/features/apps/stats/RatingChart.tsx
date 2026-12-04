import type { CodeforcesStats } from '../../developer-stats/types';

export interface RatingChartProps {
  history: CodeforcesStats['history'];
  label: string;
  summary: string;
}

export function RatingChart({ history, label, summary }: RatingChartProps) {
  if (history.length === 0) {
    return <p className="text-body-sm text-on-surface-variant">{summary}</p>;
  }

  const width = 320;
  const height = 100;
  const pad = 8;
  const ratings = history.map((h) => h.rating);
  const min = Math.min(...ratings);
  const max = Math.max(...ratings);
  const span = Math.max(1, max - min);

  const points = history
    .map((point, index) => {
      const x =
        history.length === 1 ? width / 2 : pad + (index / (history.length - 1)) * (width - pad * 2);
      const y = height - pad - ((point.rating - min) / span) * (height - pad * 2);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <div className="space-y-2">
      <svg
        role="img"
        aria-label={label}
        viewBox={`0 0 ${width} ${height}`}
        className="h-24 w-full rounded-control border border-outline-variant bg-surface-container-lowest"
      >
        <polyline
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          points={points}
          className="text-primary"
        />
      </svg>
      <p className="text-label-xs text-on-surface-variant">{summary}</p>
    </div>
  );
}
