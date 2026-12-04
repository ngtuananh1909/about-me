import { useCallback, useEffect, useState } from 'react';
import { loadDeveloperStats } from '../../developer-stats/load';
import type { LoadedStats, StatsSnapshot } from '../../developer-stats/types';
import { browserStorage } from '../../../lib/preferences/storage';

export type StatsHookState = { status: 'loading' } | LoadedStats;

export function useDeveloperStats(
  snapshot: StatsSnapshot,
  login: string,
  codeforcesHandle?: string,
) {
  const [state, setState] = useState<StatsHookState>({ status: 'loading' });
  const [generation, setGeneration] = useState(0);

  const reload = useCallback(() => {
    setState({ status: 'loading' });
    setGeneration((n) => n + 1);
  }, []);

  useEffect(() => {
    let active = true;
    loadDeveloperStats({
      snapshot,
      storage: {
        getItem: (key) => browserStorage.get(key),
        setItem: (key, value) => {
          browserStorage.set(key, value);
        },
      },
      login,
      codeforcesHandle,
      force: generation > 0,
    }).then((result) => {
      if (active) setState(result);
    });
    return () => {
      active = false;
    };
  }, [snapshot, login, codeforcesHandle, generation]);

  return { state, reload };
}
