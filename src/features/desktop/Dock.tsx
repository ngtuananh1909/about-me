import type { ComponentType } from 'react';
import type { IconProps } from './app-registry';
import type { AppId } from './app-meta';

export interface DockItem {
  id: AppId;
  name: string;
  Icon: ComponentType<IconProps>;
  /** The app has a window, visible or minimized. */
  open: boolean;
  /** The app's window is the one with focus. */
  focused: boolean;
}

export interface DockProps {
  label: string;
  /** Spoken after the name of an open app, for example "(open)". */
  openText: string;
  items: DockItem[];
  onOpen: (appId: AppId) => void;
}

export function Dock({ label, openText, items, onOpen }: DockProps) {
  return (
    <nav
      aria-label={label}
      className="relative z-30 flex justify-center px-gutter-md pb-gutter-md pt-gutter-xs"
    >
      <ul className="flex max-w-full items-end gap-gutter-md overflow-x-auto rounded-xl border border-outline-variant bg-surface-container-lowest/85 px-gutter-md py-gutter-sm backdrop-blur-md dark:bg-surface-container/85">
        {items.map(({ id, name, Icon, open, focused }) => (
          <li key={id}>
            <button
              type="button"
              data-dock-app={id}
              aria-current={focused ? 'true' : undefined}
              onClick={() => onOpen(id)}
              className={`group flex min-w-14 flex-col items-center gap-gutter-xs rounded-md px-gutter-xs py-gutter-xs transition-state ${
                focused ? 'text-primary' : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              <span
                className={`flex size-10 items-center justify-center rounded-md border transition-state motion-safe:transition-transform motion-safe:duration-150 motion-safe:group-hover:-translate-y-1 group-active:scale-95 ${
                  focused
                    ? 'border-primary bg-primary/15'
                    : 'border-outline-variant bg-surface-container-lowest group-hover:border-primary/60'
                }`}
              >
                <Icon size={20} aria-hidden="true" />
              </span>
              <span className="font-mono text-mono-sm">
                {name}
                {/* The space is a text node of its own: engines differ in whether they keep a leading space inside a nested span. */}
                {open && ' '}
                {open && <span className="sr-only">{openText}</span>}
              </span>
              {/* A dot under every open app, including minimized ones. */}
              <span
                aria-hidden="true"
                className={`h-1 rounded-full transition-all duration-150 ${open ? 'w-3 bg-primary' : 'w-1 bg-transparent'}`}
              />
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}
