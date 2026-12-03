/**
 * Walking through earlier lines with the up and down arrows. Pure functions with no DOM.
 *
 * `index` is where the walk is: a line of the history, or `history.length` for the new line the
 * visitor is typing. `draft` is that new line, kept while walking so it can come back.
 */
export interface HistoryCursor {
  index: number;
  draft: string;
}

export interface HistoryStep extends HistoryCursor {
  /** What the input field should show now. */
  value: string;
}

/**
 * The next step, or null when the arrow has nowhere to go (so the key keeps its other meaning).
 * `current` is what the field shows now; it becomes the draft when leaving the new line, and is
 * never taken as the draft while an earlier line is on show.
 */
export function navigateHistory(
  history: readonly string[],
  cursor: HistoryCursor,
  direction: 'up' | 'down',
  current: string,
): HistoryStep | null {
  // The history can have lost its oldest lines since the cursor was set.
  const index = Math.min(Math.max(cursor.index, 0), history.length);
  const onNewLine = index >= history.length;

  if (direction === 'up') {
    if (history.length === 0 || index === 0) return null;
    const next = index - 1;
    return {
      index: next,
      draft: onNewLine ? current : cursor.draft,
      value: history[next]!,
    };
  }

  if (onNewLine) return null;
  const next = index + 1;
  return {
    index: next,
    draft: cursor.draft,
    value: next >= history.length ? cursor.draft : history[next]!,
  };
}
