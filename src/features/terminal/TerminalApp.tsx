import { useEffect, useRef } from 'react';
import type { Locale } from '../../i18n/locales';
import { MAX_INPUT_LENGTH } from './parser';
import { useTerminal } from './useTerminal';
import type { VfsContent } from './vfs';

export interface TerminalAppProps {
  content: VfsContent;
  locale: Locale;
}

const TONE_CLASS = {
  normal: 'text-on-surface',
  muted: 'text-on-surface-variant',
  error: 'text-error',
} as const;

// Plain text, with the spaces and indentation of the output kept (tree, ls columns).
const TEXT_STYLE = { whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' } as const;

export function TerminalApp({ content, locale }: TerminalAppProps) {
  const { entries, prompt, promptId, value, inputRef, onKeyDown, onChange, onPaste, focusInput } =
    useTerminal(content, locale);
  const scroller = useRef<HTMLDivElement>(null);
  const text = content.text;

  // Keep the newest line in view.
  useEffect(() => {
    const element = scroller.current;
    if (element) element.scrollTop = element.scrollHeight;
  }, [entries]);

  return (
    // The click only hands the pointer user back to the field; the keyboard user is already in it.
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions
    <div
      ref={scroller}
      onClick={focusInput}
      className="h-full min-h-0 cursor-text overflow-y-auto bg-surface-container-lowest p-gutter-md font-mono text-mono-sm text-on-surface"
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
  );
}
