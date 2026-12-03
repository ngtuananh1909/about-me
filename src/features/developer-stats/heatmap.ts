import type { ContributionWeek } from './types';

export interface HeatmapCell {
  date: string;
  count: number;
  level: 0 | 1 | 2 | 3 | 4;
}

export function levelForCount(count: number): 0 | 1 | 2 | 3 | 4 {
  if (count <= 0) return 0;
  if (count <= 3) return 1;
  if (count <= 6) return 2;
  if (count <= 9) return 3;
  return 4;
}

export function toHeatmapCells(weeks: readonly ContributionWeek[]): HeatmapCell[] {
  return weeks.flatMap((week) =>
    week.days.map((day) => ({
      date: day.date,
      count: day.count,
      level: levelForCount(day.count),
    })),
  );
}
