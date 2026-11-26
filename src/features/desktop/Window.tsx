import { Copy, Minus, Square, X } from 'lucide-react';
import { useId, type ReactNode } from 'react';
import { formatMessage } from '../../i18n/format';
import type { IconProps } from './app-registry';
import type { DesktopStrings } from './types';
import type { WindowState } from './window-manager';
import type { ComponentType } from 'react';

export interface WindowProps {
  state: WindowState;
  /** Shown in the titlebar, for example "qr-gen". */
  title: string;
  /** The app's plain name, used in the names of the control buttons. */
  appName: string;
  Icon: ComponentType<IconProps>;
  focused: boolean;
  strings: DesktopStrings['desktop']['window'];
  onFocus: () => void;
  onMinimize: () => void;
  onToggleMaximize: () => void;
  onClose: () => void;
  children: ReactNode;
}

const controlClass =
  'inline-flex size-7 items-center justify-center rounded-sm bg-surface-container-lowest text-on-surface-variant transition-state hover:text-on-surface hover:bg-surface-container-high';

export function Window({
  state,
  title,
  appName,
  Icon,
  focused,
  strings,
  onFocus,
  onMinimize,
  onToggleMaximize,
  onClose,
  children,
}: WindowProps) {
  const titleId = useId();
  const { rect, status } = state;
  const maximized = status === 'maximized';

  return (
    <div
      role="group"
      aria-labelledby={titleId}
      tabIndex={-1}
      hidden={status === 'minimized'}
      data-window={state.appId}
      data-focused={focused}
      data-status={status}
      // A press or keyboard focus anywhere inside the window brings it to the front.
      onPointerDownCapture={onFocus}
      onFocusCapture={onFocus}
      style={{
        left: rect.x,
        top: rect.y,
        width: rect.width,
        height: rect.height,
        zIndex: state.z,
      }}
      className={`absolute flex flex-col overflow-hidden border bg-surface-container-lowest/90 shadow-lg backdrop-blur-md outline-none focus-visible:ring-2 focus-visible:ring-primary dark:bg-surface-container/90 ${
        maximized ? 'rounded-none' : 'rounded-lg'
      } ${focused ? 'border-primary/60' : 'border-outline-variant'}`}
    >
      <div className="flex h-9 shrink-0 items-center justify-between gap-gutter-sm border-b border-outline-variant bg-surface-container-low px-gutter-sm">
        <div className="flex min-w-0 items-center gap-gutter-xs">
          <Icon size={16} className="shrink-0 text-primary" />
          <span id={titleId} className="truncate font-mono text-mono-sm text-on-surface">
            {title}
          </span>
        </div>
        <div className="flex items-center gap-gutter-xs">
          <button
            type="button"
            onClick={onMinimize}
            aria-label={formatMessage(strings.minimize, { app: appName })}
            className={controlClass}
          >
            <Minus size={14} aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onToggleMaximize}
            aria-label={formatMessage(maximized ? strings.restore : strings.maximize, {
              app: appName,
            })}
            className={controlClass}
          >
            {maximized ? (
              <Copy size={13} aria-hidden="true" />
            ) : (
              <Square size={13} aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label={formatMessage(strings.close, { app: appName })}
            className={`${controlClass} text-error hover:text-error`}
          >
            <X size={14} aria-hidden="true" />
          </button>
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-auto">{children}</div>
    </div>
  );
}
