import { useEffect, useRef } from 'react';
import type { Locale } from '../../i18n/locales';
import { MAX_INPUT_LENGTH } from './parser';
import { useTerminal, type TerminalHost } from './useTerminal';
import type { VfsContent } from './vfs';

export type { TerminalHost };

export interface TerminalAppProps {
  content: VfsContent;
  locale: Locale;
  host?: TerminalHost;
}

const TONE_CLASS = {
  normal: 'text-on-surface',
  muted: 'text-on-surface-variant',
  error: 'text-error',
} as const;

// Plain text, with the spaces and indentation of the output kept (tree, ls columns).
const TEXT_STYLE = { whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' } as const;

export function TerminalApp({ content, locale, host }: TerminalAppProps) {
  const {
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
  } = useTerminal(content, locale, host);
  const scroller = useRef<HTMLDivElement>(null);
  const text = content.text;

  // Keep the newest line in view.
  useEffect(() => {
    const element = scroller.current;
    if (element) element.scrollTop = element.scrollHeight;
  }, [entries]);

  const withFocus = (action: () => void) => () => {
    action();
    inputRef.current?.focus();
  };

  const quickButtons = [
    { label: text.quickKeys.tab, ariaLabel: text.quickKeys.tabLabel, onPress: () => complete() },
    {
      label: text.quickKeys.up,
      ariaLabel: text.quickKeys.upLabel,
      onPress: () => stepHistory('up'),
    },
    {
      label: text.quickKeys.down,
      ariaLabel: text.quickKeys.downLabel,
      onPress: () => stepHistory('down'),
    },
    {
      label: text.quickKeys.help,
      ariaLabel: text.quickKeys.helpLabel,
      onPress: () => runLine('help', false),
    },
    {
      label: text.quickKeys.clear,
      ariaLabel: text.quickKeys.clearLabel,
      onPress: () => runLine('clear', false),
    },
  ];

  return (
    <div className="flex h-full min-h-0 flex-col bg-surface-container-lowest font-mono text-mono-sm text-on-surface">
      {/* The click only hands the pointer user back to the field; the keyboard user is already in it. */}
      {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions */}
      <div
        ref={scroller}
        onClick={focusInput}
        className="min-h-0 flex-1 cursor-text overflow-y-auto p-gutter-md"
      >
        <div role="log" aria-live="polite" aria-label={text.outputLabel}>
          {entries.map((entry) =>
            entry.kind === 'input' ? (
              <div key={entry.id} data-line style={TEXT_STYLE}>
                <span className="text-primary">{entry.prompt}</span> {entry.text}
              </div>
            ) : (
              <div
                key={entry.id}
                data-line
                data-tone={entry.tone ?? 'normal'}
                style={TEXT_STYLE}
                className={TONE_CLASS[entry.tone ?? 'normal']}
              >
                {entry.text}
              </div>
            ),
          )}
        </div>
        <div className="flex items-baseline gap-gutter-sm">
          <span id={promptId} className="shrink-0 text-primary">
            {prompt}
          </span>
          <input
            ref={inputRef}
            data-autofocus
            type="text"
            value={value}
            maxLength={MAX_INPUT_LENGTH}
            aria-label={text.inputLabel}
            aria-describedby={promptId}
            autoComplete="off"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="go"
            onKeyDown={onKeyDown}
            onChange={onChange}
            onPaste={onPaste}
            className="min-w-0 flex-1 bg-transparent font-mono text-mono-sm text-on-surface caret-primary"
          />
        </div>
      </div>

      <div
        role="toolbar"
        aria-label={text.quickKeys.groupLabel}
        className="hidden shrink-0 items-center gap-gutter-xs border-t border-outline-variant bg-surface-container px-gutter-sm py-1.5 pointer-coarse:flex"
      >
        {quickButtons.map((button) => (
          <button
            key={button.label}
            type="button"
            aria-label={button.ariaLabel}
            onClick={withFocus(button.onPress)}
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-control border border-outline-variant bg-surface-container-lowest px-gutter-sm font-mono text-mono-xs text-on-surface hover:bg-surface-container-high"
          >
            {button.label}
          </button>
        ))}
      </div>
    </div>
  );
}
