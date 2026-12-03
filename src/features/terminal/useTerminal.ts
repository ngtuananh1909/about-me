/**
 * The terminal's state and key handling, kept apart from the markup. The session (what is on the
 * screen, the working directory, the history) lives here; every rule about text lives in the pure
 * modules next to this file.
 */
import {
  useCallback,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type ClipboardEvent,
  type KeyboardEvent,
} from 'react';
import type { Locale } from '../../i18n/locales';
import { isComposing } from '../../lib/ime';
import type { AppId } from '../desktop/app-meta';
import { allCommands } from './commands';
import { completeInput } from './complete';
import { navigateHistory, type HistoryCursor } from './history-nav';
import { normalizeInput, sanitizeInput } from './parser';
import { promptFor } from './prompt';
import { executeLine, type CommandContext, type OutputLine, type TerminalState } from './registry';
import { appendEntries, type ScreenEntry } from './screen';
import { HOME, buildVirtualFs, type VfsContent } from './vfs';

export interface TerminalHost {
  openApp?: (appId: AppId) => void;
  navigate?: (href: string, external?: boolean) => void;
  exit?: () => void;
}

const BANNER_LINES = 2;

function outputEntries(lines: readonly OutputLine[], nextId: () => number): ScreenEntry[] {
  return lines.map((line) => ({
    id: nextId(),
    kind: 'output',
    text: line.text,
    ...(line.tone ? { tone: line.tone } : {}),
  }));
}

export function useTerminal(content: VfsContent, locale: Locale, host?: TerminalHost) {
  const promptId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  // The banner takes ids 1 and 2.
  const counter = useRef(BANNER_LINES);
  const nextId = useCallback(() => (counter.current += 1), []);
  const startedAt = useMemo(() => new Date(), []);

  const context = useMemo<CommandContext>(
    () => ({
      root: buildVirtualFs(content),
      content,
      profile: {
        name: content.profile.name,
        nickname: content.profile.nickname,
        roles: content.profile.roles,
      },
      text: content.text,
      locale,
      commands: allCommands,
      now: () => new Date(),
      startedAt,
      random: () => Math.random(),
    }),
    [content, locale, startedAt],
  );

  const [entries, setEntries] = useState<ScreenEntry[]>(() => [
    { id: 1, kind: 'output', text: content.text.banner },
    { id: 2, kind: 'output', text: content.text.bannerHint, tone: 'muted' },
  ]);
  const [state, setState] = useState<TerminalState>({ cwd: HOME, history: [] });
  const [value, setValue] = useState('');
  const [cursor, setCursor] = useState<HistoryCursor>({ index: 0, draft: '' });
  // The line the last Tab listed choices for. A second Tab on the same line moves focus on.
  const listedFor = useRef<string | null>(null);
  // Where the caret goes after the next render, when the code (not the visitor) changed the value.
  const caretAt = useRef<number | null>(null);

  // Runs after every render, so a caret position that did not change the value is not kept for later.
  useLayoutEffect(() => {
    const field = inputRef.current;
    if (field && caretAt.current !== null) {
      field.setSelectionRange(caretAt.current, caretAt.current);
      caretAt.current = null;
    }
  });

  const prompt = promptFor(state.cwd);

  function show(next: string, caret: number = next.length) {
    caretAt.current = caret;
    setValue(next);
  }

  function runLine(line: string, clearInput = true) {
    const outcome = executeLine(line, state, context);
    const typed: ScreenEntry = { id: nextId(), kind: 'input', prompt, text: line };
    if (outcome.effect?.type === 'clear') {
      setEntries([]);
    } else {
      setEntries((current) =>
        appendEntries(current, [typed, ...outputEntries(outcome.lines, nextId)]),
      );
    }
    setState(outcome.state);
    setCursor({ index: outcome.state.history.length, draft: '' });
    listedFor.current = null;
    if (clearInput) setValue('');

    if (outcome.effect?.type === 'open-app') {
      host?.openApp?.(outcome.effect.appId);
    } else if (outcome.effect?.type === 'navigate') {
      host?.navigate?.(outcome.effect.href, Boolean(outcome.effect.external));
    } else if (outcome.effect?.type === 'exit') {
      host?.exit?.();
    }
  }

  /** Complete the current input. Returns true when Tab changed the line or printed a new list. */
  function complete(): boolean {
    const result = completeInput(value, context, state);
    const changed = result.value !== value;
    const listing = result.candidates.length > 1;
    // Never keep the key: with nothing to do, or a list already shown for this line, Tab moves on.
    if (!changed && (!listing || listedFor.current === value)) return false;
    const finished = normalizeInput(result.value);
    if (changed) show(finished);
    if (listing) {
      listedFor.current = finished;
      setEntries((current) =>
        appendEntries(current, [
          { id: nextId(), kind: 'input', prompt, text: value },
          ...outputEntries([{ text: result.candidates.join('  '), tone: 'muted' }], nextId),
        ]),
      );
    }
    return true;
  }

  function stepHistory(direction: 'up' | 'down'): boolean {
    const step = navigateHistory(state.history, cursor, direction, value);
    if (!step) return false;
    setCursor({ index: step.index, draft: step.draft });
    show(step.value);
    return true;
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (isComposing(event)) return;
    if (event.key === 'Enter') {
      event.preventDefault();
      runLine(value);
      return;
    }
    const plain = !event.shiftKey && !event.ctrlKey && !event.altKey && !event.metaKey;
    if (!plain) return;
    if (event.key === 'Tab') {
      if (complete()) event.preventDefault();
    } else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      if (stepHistory(event.key === 'ArrowUp' ? 'up' : 'down')) event.preventDefault();
    }
  }

  function onChange(event: ChangeEvent<HTMLInputElement>) {
    listedFor.current = null;
    setValue(normalizeInput(event.target.value));
  }

  function onPaste(event: ClipboardEvent<HTMLInputElement>) {
    const pasted = event.clipboardData.getData('text');
    // Nothing to read as text (an image, say): leave the field alone.
    event.preventDefault();
    if (!pasted) return;
    const field = event.currentTarget;
    const start = field.selectionStart ?? value.length;
    const end = field.selectionEnd ?? start;
    const inserted = sanitizeInput(pasted);
    const joined = `${value.slice(0, start)}${inserted}${value.slice(end)}`;
    const next = normalizeInput(joined);
    listedFor.current = null;
    show(next, Math.min(start + inserted.length, next.length));
  }

  /** Clicking the output puts the cursor back in the field, unless the visitor is selecting text. */
  function focusInput() {
    const selected = window.getSelection()?.toString() ?? '';
    if (selected === '') inputRef.current?.focus();
  }

  return {
    entries,
    prompt,
    promptId,
    value,
    inputRef,
    onKeyDown,
    onChange,
    onPaste,
    focusInput,
    runLine,
    complete,
    stepHistory,
  };
}
