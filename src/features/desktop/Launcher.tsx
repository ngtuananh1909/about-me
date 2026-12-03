/**
 * The Apps launcher of the status bar: a button that opens a small searchable list of the
 * desktop's apps. It is a combobox, like the command palette: focus stays in the search field, the
 * arrows move through the list and Enter opens the highlighted app.
 */
import { LayoutGrid, SearchX } from 'lucide-react';
import { useEffect, useId, useMemo, useRef, useState, type ComponentType } from 'react';
import { formatMessage, selectPlural } from '../../i18n/format';
import { isComposing } from '../../lib/ime';
import { rankItems } from '../../lib/search/rank';
import type { AppId } from './app-meta';
import type { IconProps } from './app-registry';
import type { DesktopStrings } from './types';

export interface LauncherItem {
  id: AppId;
  name: string;
  /** The window's title, shown beside the name, for example "qr-gen". */
  title: string;
  /** Extra words the search also reads. */
  keywords: string;
  Icon: ComponentType<IconProps>;
  /** The app already has a window. */
  open: boolean;
}

export interface LauncherProps {
  strings: DesktopStrings['desktop']['launcher'];
  /** Spoken after the name of an open app, for example "(open)". */
  openText: string;
  items: readonly LauncherItem[];
  onOpenApp: (appId: AppId) => void;
}

export function Launcher({ strings, openText, items, onOpenApp }: LauncherProps) {
  const ids = useId();
  const panelId = `${ids}-panel`;
  const listId = `${ids}-list`;
  const optionId = (id: AppId) => `${ids}-option-${id}`;

  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  const results = useMemo(
    () => rankItems(items, query, (item) => [item.name, item.title, item.keywords]),
    [items, query],
  );
  const hasResults = results.length > 0;
  const active = results[activeIndex];

  const openLauncher = () => {
    setQuery('');
    setActiveIndex(0);
    setOpen(true);
  };

  /** `returnFocus` is false when the visitor is going somewhere else: a new window, another control. */
  const closeLauncher = (returnFocus: boolean) => {
    setOpen(false);
    if (returnFocus) buttonRef.current?.focus();
  };

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  /**
   * True for something that belongs to the same desktop as the launcher. Layers above the desktop,
   * the command palette for one, are outside it: opening the palette must not close the launcher,
   * because the palette gives focus back to the element that opened it when it closes, and that
   * element would be gone. Without a desktop around it (in a test), everything counts as the same.
   */
  const inSameDesktop = (node: Node) => {
    const desktop = rootRef.current?.closest('[data-desktop-root]');
    return desktop ? desktop.contains(node) : true;
  };

  // A press elsewhere on the desktop closes it, without taking focus from whatever was pressed.
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!rootRef.current?.contains(target) && inSameDesktop(target)) setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [open]);

  const choose = (item: LauncherItem | undefined) => {
    if (!item) return;
    // The new window takes keyboard focus, so it must not be pulled back to the button.
    closeLauncher(false);
    onOpenApp(item.id);
  };

  const move = (to: number) => {
    if (results.length === 0) return;
    setActiveIndex((to + results.length) % results.length);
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
      // Home and End jump between apps, as in the command palette, not within the text.
      case 'Home':
        event.preventDefault();
        move(0);
        return;
      case 'End':
        event.preventDefault();
        move(results.length - 1);
        return;
      case 'Enter':
        event.preventDefault();
        choose(active);
        return;
      case 'Escape':
        event.preventDefault();
        closeLauncher(true);
        return;
    }
  };

  const count = formatMessage(selectPlural(strings.results, results.length), {
    count: results.length,
  });

  return (
    <div
      ref={rootRef}
      className="relative"
      // Keyboard focus that leaves for another control closes the launcher. A null target (the
      // window lost focus, or a press on plain text) does not: the pointer listener handles presses.
      onBlur={(event) => {
        const next = event.relatedTarget;
        if (
          open &&
          next instanceof Node &&
          !rootRef.current?.contains(next) &&
          inSameDesktop(next)
        ) {
          setOpen(false);
        }
      }}
    >
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="true"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onClick={() => (open ? closeLauncher(true) : openLauncher())}
        className="inline-flex min-h-9 shrink-0 items-center gap-gutter-xs rounded-sm bg-primary/15 px-gutter-sm font-mono text-mono-sm text-primary transition-state hover:bg-primary/30"
      >
        <LayoutGrid size={15} aria-hidden="true" />
        {/* On a narrow screen only the icon shows, as for the Professional Mode link. The name
            stays in the markup, so the button keeps its accessible name. */}
        <span className="whitespace-nowrap max-sm:sr-only">{strings.button}</span>
      </button>

      {open && (
        <div
          id={panelId}
          data-launcher-panel
          role="group"
          aria-label={strings.label}
          className="absolute left-0 top-full z-40 mt-gutter-xs flex w-72 max-w-[calc(100vw-2rem)] flex-col gap-gutter-xs rounded-md border border-outline-variant bg-surface-container-lowest p-gutter-xs shadow-lg dark:bg-surface-container-high"
        >
          <input
            ref={inputRef}
            type="text"
            role="combobox"
            aria-expanded={hasResults}
            aria-controls={hasResults ? listId : undefined}
            aria-autocomplete="list"
            aria-activedescendant={active ? optionId(active.id) : undefined}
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
            className="min-h-9 w-full rounded-control border border-outline-variant bg-surface-container-low px-gutter-sm text-body-md text-on-surface placeholder:text-on-surface-variant"
          />

          {hasResults ? (
            <div id={listId} role="listbox" aria-label={strings.label} className="flex flex-col">
              {results.map((item) => {
                const isActive = item.id === active?.id;
                return (
                  // As in the command palette: focus stays in the field and the active option is
                  // announced through aria-activedescendant, so options are not focusable, and the
                  // keyboard chooses with Enter in the field.
                  // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/interactive-supports-focus
                  <div
                    key={item.id}
                    id={optionId(item.id)}
                    role="option"
                    aria-selected={isActive}
                    onMouseMove={() => setActiveIndex(results.indexOf(item))}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => choose(item)}
                    className={`flex min-h-10 cursor-pointer items-center justify-between gap-gutter-sm rounded-md border px-gutter-sm transition-state ${
                      isActive
                        ? 'border-primary/50 bg-surface-container dark:bg-surface-container-highest'
                        : 'border-transparent'
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-gutter-sm text-label-lg text-on-surface">
                      <item.Icon
                        size={18}
                        className={
                          isActive ? 'shrink-0 text-primary' : 'shrink-0 text-on-surface-variant'
                        }
                      />
                      <span className="truncate">
                        {item.name}
                        {item.open && ' '}
                        {item.open && <span className="sr-only">{openText}</span>}
                      </span>
                    </span>
                    <span className="shrink-0 font-mono text-mono-sm text-on-surface-variant">
                      {item.title}
                    </span>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="flex flex-col items-center gap-gutter-xs p-gutter-md text-center">
              <SearchX size={24} className="text-on-surface-variant" aria-hidden="true" />
              <p className="text-body-md text-on-surface-variant">{strings.empty}</p>
            </div>
          )}

          <p role="status" aria-live="polite" className="sr-only">
            {count}
          </p>
        </div>
      )}
    </div>
  );
}
