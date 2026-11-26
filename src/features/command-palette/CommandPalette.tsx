import {
  AppWindow,
  Contrast,
  ExternalLink,
  FileText,
  FolderOpen,
  Languages,
  List,
  Monitor,
  Moon,
  QrCode,
  Search,
  SearchX,
  SquareTerminal,
  Sun,
} from 'lucide-react';
import { useEffect, useId, useMemo, useRef, useState, type ComponentType } from 'react';
import { GithubIcon } from '../../components/ui/brand-icons';
import { formatMessage, selectPlural } from '../../i18n/format';
import { lockScroll } from '../../lib/scroll-lock';
import { rankItems } from '../../lib/search/rank';
import {
  groupCommands,
  type PaletteCommand,
  type PaletteIconName,
  type PaletteStrings,
} from './commands';

type IconComponent = ComponentType<{ size?: number; className?: string }>;

const ICONS: Record<PaletteIconName, IconComponent> = {
  section: FolderOpen,
  list: List,
  terminal: SquareTerminal,
  qr: QrCode,
  project: FileText,
  github: GithubIcon,
  external: ExternalLink,
  contrast: Contrast,
  sun: Sun,
  moon: Moon,
  monitor: Monitor,
  language: Languages,
  app: AppWindow,
};

export interface CommandPaletteProps {
  commands: readonly PaletteCommand[];
  strings: PaletteStrings;
  onRun: (command: PaletteCommand) => void;
  onClose: () => void;
}

/**
 * True while an input method is composing text (Vietnamese Telex or VNI, for example). Enter then
 * commits the syllable and Escape cancels it, so neither belongs to the palette. Safari reports the
 * Enter that ends a composition with `isComposing` already false, but with the legacy keyCode 229,
 * which is why that deprecated field is still read here.
 */
function isComposing(event: React.KeyboardEvent): boolean {
  const legacy = event.nativeEvent as { keyCode?: number };
  return event.nativeEvent.isComposing || legacy.keyCode === 229;
}

export function CommandPalette({ commands, strings, onRun, onClose }: CommandPaletteProps) {
  const baseId = useId();
  const listId = `${baseId}-list`;
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  const groups = useMemo(
    () =>
      groupCommands(
        rankItems(commands, query, (command) => [command.label, command.keywords]),
        {
          // While searching, the best match leads; with no query the groups keep their fixed order.
          followInputOrder: query.trim() !== '',
        },
      ),
    [commands, query],
  );
  // The keyboard moves through options in the order they are drawn, which is group by group.
  const ordered = useMemo(() => groups.flatMap((group) => group.commands), [groups]);
  const active = ordered[activeIndex];
  const optionId = (command: PaletteCommand) => `${baseId}-option-${command.id}`;

  useEffect(() => {
    inputRef.current?.focus();
    // Stop the page behind from scrolling while the palette is open.
    return lockScroll();
  }, []);

  useEffect(() => {
    if (active) document.getElementById(optionId(active))?.scrollIntoView?.({ block: 'nearest' });
    // optionId is derived from baseId and the command, so the active command is the only input.
  }, [active]); // eslint-disable-line react-hooks/exhaustive-deps

  const move = (to: number) => {
    if (ordered.length === 0) return;
    setActiveIndex((to + ordered.length) % ordered.length);
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (isComposing(event)) return;
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        move(activeIndex + 1);
        return;
      case 'ArrowUp':
        event.preventDefault();
        move(activeIndex - 1);
        return;
      // Home and End jump between results, as in other command palettes, not within the text.
      case 'Home':
        event.preventDefault();
        move(0);
        return;
      case 'End':
        event.preventDefault();
        move(ordered.length - 1);
        return;
      case 'Enter':
        event.preventDefault();
        if (active) onRun(active);
        return;
      case 'Escape':
        event.preventDefault();
        onClose();
        return;
      case 'Tab':
        // The input is the only stop inside the dialog, so Tab keeps focus here.
        event.preventDefault();
        return;
    }
  };

  const count = ordered.length;
  const hasResults = count > 0;
  const status = formatMessage(selectPlural(strings.results, count), { count });

  return (
    // Clicking the backdrop is a mouse convenience only. Keyboard users close with Escape, so the
    // backdrop is presentational and not a control.
    <div
      role="presentation"
      data-testid="palette-backdrop"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-start justify-center bg-on-surface/35 px-gutter-md pt-gutter-lg backdrop-blur-sm sm:pt-20"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={strings.title}
        className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-primary/60 bg-surface-container-lowest text-on-surface shadow-2xl dark:bg-surface-container"
      >
        <div className="flex items-center gap-gutter-sm border-b border-outline-variant px-gutter-md py-gutter-md">
          <Search size={20} className="shrink-0 text-primary" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            role="combobox"
            aria-expanded={hasResults}
            aria-controls={hasResults ? listId : undefined}
            aria-autocomplete="list"
            aria-activedescendant={active ? optionId(active) : undefined}
            aria-label={strings.inputLabel}
            autoComplete="off"
            spellCheck={false}
            placeholder={strings.placeholder}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={onKeyDown}
            className="min-h-11 w-full bg-transparent text-body-lg text-on-surface outline-none placeholder:text-on-surface-variant"
          />
          <kbd className="hidden shrink-0 rounded-sm border border-outline-variant bg-surface-container px-gutter-sm py-gutter-xs font-mono text-mono-sm text-on-surface-variant sm:inline">
            ESC
          </kbd>
        </div>

        <div className="flex min-h-0 flex-1 flex-col">
          {/* An empty listbox is invalid ARIA, so with no results there is no listbox at all. */}
          {hasResults && (
            <div
              id={listId}
              role="listbox"
              aria-label={strings.title}
              className="flex min-h-0 flex-1 flex-col gap-gutter-md overflow-y-auto p-gutter-sm"
            >
              {groups.map(({ group, commands: items }) => {
                const headingId = `${baseId}-group-${group}`;
                return (
                  <div
                    key={group}
                    role="group"
                    aria-labelledby={headingId}
                    className="flex flex-col gap-gutter-xs"
                  >
                    <div
                      id={headingId}
                      className="px-gutter-sm font-mono text-mono-sm uppercase text-on-surface-variant"
                    >
                      {strings.groups[group]}
                    </div>
                    {items.map((command) => {
                      const Icon = ICONS[command.icon];
                      const isActive = command === active;
                      return (
                        // In the combobox pattern, focus stays in the input and the active option is
                        // announced through aria-activedescendant, so options are not focusable and
                        // keyboard selection is handled by the input's Enter key above.
                        // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/interactive-supports-focus
                        <div
                          key={command.id}
                          id={optionId(command)}
                          role="option"
                          aria-selected={isActive}
                          onMouseMove={() => setActiveIndex(ordered.indexOf(command))}
                          onMouseDown={(event) => event.preventDefault()}
                          onClick={() => onRun(command)}
                          className={`flex min-h-11 cursor-pointer items-center justify-between gap-gutter-sm rounded-md border px-gutter-sm py-gutter-sm transition-state ${
                            isActive
                              ? 'border-primary/50 bg-surface-container dark:bg-surface-container-high'
                              : 'border-transparent'
                          }`}
                        >
                          <span className="flex min-w-0 items-center gap-gutter-sm">
                            <Icon
                              size={18}
                              className={
                                isActive
                                  ? 'shrink-0 text-primary'
                                  : 'shrink-0 text-on-surface-variant'
                              }
                            />
                            <span className="truncate text-label-lg">{command.label}</span>
                          </span>
                          {command.hint && (
                            <span
                              className={`shrink-0 font-mono text-mono-sm ${
                                isActive ? 'text-primary' : 'text-on-surface-variant'
                              }`}
                            >
                              {command.hint}
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          )}
          {!hasResults && (
            <div className="flex flex-col items-center gap-gutter-xs p-gutter-xl text-center">
              <SearchX size={28} className="text-on-surface-variant" aria-hidden="true" />
              <p className="text-body-md text-on-surface-variant">{strings.empty}</p>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between gap-gutter-md border-t border-outline-variant bg-surface-container-low px-gutter-md py-gutter-sm font-mono text-mono-sm text-on-surface-variant dark:bg-surface-container-high">
          <span className="hidden sm:inline">
            ↑↓ {strings.footerNavigate} · ↵ {strings.footerSelect}
          </span>
          <span>Esc {strings.footerClose}</span>
        </div>

        <div role="status" aria-live="polite" className="sr-only">
          {status}
        </div>
      </div>
    </div>
  );
}
