import { useMemo } from 'react';
import { toHeatmapCells } from '../../developer-stats/heatmap';
import type { ContributionWeek } from '../../developer-stats/types';

export interface HeatmapProps {
  total: number;
  weeks: readonly ContributionWeek[];
  label: string;
  summary: string;
}

const LEVEL_CLASS = [
  'fill-surface-container-high',
  'fill-primary/25',
  'fill-primary/50',
  'fill-primary/75',
  'fill-primary',
] as const;

export function Heatmap({ weeks, label, summary }: HeatmapProps) {
  const levelByDate = useMemo(
    () => new Map(toHeatmapCells(weeks).map((cell) => [cell.date, cell.level])),
    [weeks],
  );
  const cols = Math.max(1, weeks.length);
  const size = 10;
  const gap = 2;
  const width = cols * (size + gap);
  const height = 7 * (size + gap);

  return (
    <div className="space-y-2">
      <div className="overflow-x-auto">
        <svg
          role="img"
          aria-label={label}
          viewBox={`0 0 ${width} ${height}`}
          className="h-auto w-full min-w-[320px] max-w-full"
        >
          {weeks.map((week, col) =>
            week.days.map((day, row) => {
              const level = levelByDate.get(day.date) ?? 0;
              return (
                <rect
                  key={day.date}
                  x={col * (size + gap)}
                  y={row * (size + gap)}
                  width={size}
                  height={size}
                  rx={2}
                  className={LEVEL_CLASS[level]}
                >
                  <title>{`${day.date}: ${day.count}`}</title>
                </rect>
              );
            }),
          )}
        </svg>
      </div>
      <p className="text-label-xs text-on-surface-variant">{summary}</p>
    </div>
  );
}
