/**
 * Search and filter for the /projects grid. All cards are rendered at build time with their
 * searchable text in `data-search`; this script only shows and hides them, so the page is complete
 * without JavaScript. The matching rule is the same module the unit tests cover.
 */
import { formatMessage, selectPlural } from '../i18n/format';
import { matchesKind } from '../lib/projects/filter';
import { matchesWords, parseQueryWords } from '../lib/search/match';

const QUERY_PARAM = 'q';
const TYPE_PARAM = 'type';

function setup(): void {
  const root = document.querySelector<HTMLElement>('[data-project-filters]');
  const search = document.querySelector<HTMLInputElement>('[data-project-search]');
  const status = document.querySelector<HTMLElement>('[data-results-status]');
  const empty = document.querySelector<HTMLElement>('[data-empty-state]');
  const grid = document.querySelector<HTMLElement>('[data-project-grid]');
  const resetButton = document.querySelector<HTMLButtonElement>('[data-reset-filters]');
  if (!root || !search || !status || !empty || !grid) return;

  const chips = [...root.querySelectorAll<HTMLButtonElement>('[data-kind-filter]')];
  const cards = [...grid.querySelectorAll<HTMLElement>('[data-testid="project-card"]')];
  const knownKinds = new Set(chips.map((chip) => chip.dataset.kindFilter));
  const plural = { one: status.dataset.one ?? '{count}', other: status.dataset.other ?? '{count}' };

  let kind = 'all';

  const apply = () => {
    const words = parseQueryWords(search.value);
    let shown = 0;
    for (const card of cards) {
      const match =
        matchesKind(card.dataset.kind ?? '', kind) &&
        matchesWords(card.dataset.search ?? '', words);
      card.hidden = !match;
      if (match) shown += 1;
    }
    for (const chip of chips) {
      chip.setAttribute('aria-pressed', String(chip.dataset.kindFilter === kind));
    }
    empty.hidden = shown > 0;
    status.textContent = formatMessage(selectPlural(plural, shown), { count: shown });
    writeUrl();
  };

  // Keep the address in sync so a filtered view can be shared. replaceState adds no history entries.
  const writeUrl = () => {
    const params = new URLSearchParams();
    const text = search.value.trim();
    if (text) params.set(QUERY_PARAM, text);
    if (kind !== 'all') params.set(TYPE_PARAM, kind);
    const query = params.toString();
    history.replaceState(null, '', `${location.pathname}${query ? `?${query}` : ''}`);
  };

  const readUrl = () => {
    const params = new URLSearchParams(location.search);
    search.value = params.get(QUERY_PARAM) ?? '';
    const requested = params.get(TYPE_PARAM) ?? 'all';
    // An unknown type is ignored rather than hiding every project.
    kind = knownKinds.has(requested) ? requested : 'all';
  };

  search.addEventListener('input', apply);
  for (const chip of chips) {
    chip.addEventListener('click', () => {
      kind = chip.dataset.kindFilter ?? 'all';
      apply();
    });
  }
  resetButton?.addEventListener('click', () => {
    search.value = '';
    kind = 'all';
    apply();
    search.focus();
  });

  readUrl();
  root.hidden = false;
  apply();
}

setup();
