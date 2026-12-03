import { describe, expect, it } from 'vitest';
import { toHeatmapCells } from '../../../src/features/developer-stats/heatmap';

describe('toHeatmapCells', () => {
  it('maps contribution counts to levels 0 through 4', () => {
    const cells = toHeatmapCells([
      {
        days: [
          { date: '2026-11-01', count: 0 },
          { date: '2026-11-02', count: 1 },
          { date: '2026-11-03', count: 4 },
          { date: '2026-11-04', count: 8 },
          { date: '2026-11-05', count: 12 },
        ],
      },
    ]);

    expect(cells.map((c) => c.level)).toEqual([0, 1, 2, 3, 4]);
  });
});
