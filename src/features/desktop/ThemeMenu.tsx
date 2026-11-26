/**
 * The theme menu of the status bar: light, dark or follow the system. The same behaviour as the
 * site header's menu (src/scripts/shell.ts), as a React component for the desktop.
 */
import { Check, Monitor, Moon, Sun } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import {
  currentThemePreference,
  setThemePreference,
  type ThemePreference,
} from '../../lib/preferences/theme';
import type { DesktopStrings } from './types';

const OPTIONS: Array<{ value: ThemePreference; icon: typeof Sun }> = [
  { value: 'light', icon: Sun },
  { value: 'dark', icon: Moon },
  { value: 'system', icon: Monitor },
];

export function ThemeMenu({ strings }: { strings: DesktopStrings['theme'] }) {
  const menuId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState<ThemePreference>('system');

  const labels: Record<ThemePreference, string> = {
    light: strings.light,
    dark: strings.dark,
    system: strings.system,
  };

  const openMenu = () => {
    setActive(currentThemePreference());
    setOpen(true);
  };

  const closeMenu = (returnFocus: boolean) => {
    setOpen(false);
    if (returnFocus) toggleRef.current?.focus();
  };

  // On open, focus the item that is in effect.
  useEffect(() => {
    if (!open) return;
    const index = Math.max(
      0,
      OPTIONS.findIndex((option) => option.value === active),
    );
    itemRefs.current[index]?.focus();
    // Only when the menu opens: the checked item does not change while it is open.
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [open]);

  const focusItem = (index: number) => {
    const wrapped = (index + OPTIONS.length) % OPTIONS.length;
    itemRefs.current[wrapped]?.focus();
  };

  const onMenuKeyDown = (event: React.KeyboardEvent) => {
    const index = itemRefs.current.findIndex((item) => item === document.activeElement);
    switch (event.key) {
      case 'ArrowDown':
        focusItem(index + 1);
        break;
      case 'ArrowUp':
        focusItem(index - 1);
        break;
      case 'Home':
        focusItem(0);
        break;
      case 'End':
        focusItem(OPTIONS.length - 1);
        break;
      case 'Escape':
        closeMenu(true);
        break;
      case 'Tab':
        closeMenu(false);
        return; // let Tab move on
      default:
        return;
    }
    event.preventDefault();
  };

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={toggleRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        aria-label={strings.switch}
        onClick={() => (open ? closeMenu(true) : openMenu())}
        className="inline-flex size-9 items-center justify-center rounded-sm bg-surface-container-lowest text-on-surface-variant transition-state hover:text-on-surface"
      >
        <Sun size={16} aria-hidden="true" className="hidden dark:block" />
        <Moon size={16} aria-hidden="true" className="dark:hidden" />
      </button>
      {open && (
        <div
          id={menuId}
          role="menu"
          aria-label={strings.label}
          // Focus lives on the items; the menu itself is only focusable by script.
          tabIndex={-1}
          onKeyDown={onMenuKeyDown}
          className="absolute right-0 top-full z-40 mt-gutter-xs w-max min-w-44 rounded-md border border-outline-variant bg-surface-container-lowest p-gutter-xs shadow-lg dark:bg-surface-container-high"
        >
          {OPTIONS.map(({ value, icon: Icon }, index) => (
            <button
              key={value}
              ref={(element) => {
                itemRefs.current[index] = element;
              }}
              type="button"
              role="menuitemradio"
              aria-checked={value === active}
              tabIndex={-1}
              onClick={() => {
                setThemePreference(value);
                setActive(value);
                closeMenu(true);
              }}
              className="flex min-h-9 w-full items-center gap-gutter-sm rounded-control px-gutter-sm text-left text-label-lg text-on-surface transition-state hover:bg-surface-container aria-checked:font-semibold aria-checked:text-primary"
            >
              <Icon size={16} aria-hidden="true" />
              <span className="whitespace-nowrap">{labels[value]}</span>
              {value === active && <Check size={16} aria-hidden="true" className="ml-auto" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
