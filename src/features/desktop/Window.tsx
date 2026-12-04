import { Copy, Minus, Square, X } from 'lucide-react';
import { useId, type ComponentType, type KeyboardEvent, type ReactNode } from 'react';
import { formatMessage } from '../../i18n/format';
import type { IconProps } from './app-registry';
import { resizeRect, type Rect } from './geometry';
import { getWindowKeyAction, isEditableTarget } from './keyboard';
import type { DesktopStrings } from './types';
import { useWindowDrag } from './useWindowDrag';
import { useWindowResize } from './useWindowResize';
import type { WindowState } from './window-manager';

export interface WindowProps {
  state: WindowState;
  /** The area windows live in, which limits how far a window can be resized. */
  workspace: Rect;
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
  onMove: (x: number, y: number) => void;
  onResize: (rect: Rect) => void;
  children: ReactNode;
}

const controlClass =
  'inline-flex size-7 items-center justify-center rounded-sm bg-surface-container-lowest text-on-surface-variant transition-state hover:text-on-surface hover:bg-surface-container-high';

export function Window({
  state,
  workspace,
  title,
  appName,
  Icon,
  focused,
  strings,
  onFocus,
  onMinimize,
  onToggleMaximize,
  onClose,
  onMove,
  onResize,
  children,
}: WindowProps) {
  const titleId = useId();
  const { rect, status } = state;
  const maximized = status === 'maximized';
  const free = status === 'normal';

  const drag = useWindowDrag({ x: rect.x, y: rect.y, enabled: free, onMove });
  const resize = useWindowResize({ rect, workspace, enabled: free, onResize });

  // Alt and the arrows move the window, Alt+Shift and the arrows resize it. The key press comes up
  // from whatever inside the window has focus; text fields keep the keys for themselves.
  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    const action = getWindowKeyAction(event.nativeEvent, isEditableTarget(event.target));
    if (!action || !free) return;
    event.preventDefault(); // Alt and Left would otherwise take the browser back a page
    if (action.kind === 'move') onMove(rect.x + action.dx, rect.y + action.dy);
    else onResize(resizeRect(rect, 'se', action.dx, action.dy, workspace));
  };

  return (
    // The handler only listens for key presses that bubble up from the controls inside; the
    // window itself is not a control.
    // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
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
      onKeyDown={onKeyDown}
      style={{
        left: rect.x,
        top: rect.y,
        width: rect.width,
        height: rect.height,
        zIndex: state.z,
      }}
      className={`motion-safe:animate-[window-enter_180ms_var(--ease-surface-enter)] absolute flex flex-col overflow-hidden border bg-surface-container-lowest/90 backdrop-blur-md outline-none focus-visible:ring-2 focus-visible:ring-primary dark:bg-surface-container/90 ${
        maximized ? 'rounded-none' : 'rounded-lg'
      } ${focused ? 'border-primary/60 shadow-xl' : 'border-outline-variant shadow-md'}`}
    >
      <div
        data-titlebar
        onPointerDown={drag.onPointerDown}
        className={`flex h-9 shrink-0 touch-none select-none items-center justify-between gap-gutter-sm border-b border-outline-variant bg-surface-container-low px-gutter-sm ${
          free ? 'cursor-grab active:cursor-grabbing' : ''
        }`}
      >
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

      {/* Pointer handles only. The keyboard resizes with Alt+Shift and the arrows (above), so these
          are not tab stops and are hidden from assistive technology. */}
      {free && (
        <>
          <div
            aria-hidden="true"
            data-resize-handle="e"
            {...resize.handleProps('e')}
            className="absolute inset-y-0 right-0 w-1.5 cursor-ew-resize touch-none"
          />
          <div
            aria-hidden="true"
            data-resize-handle="s"
            {...resize.handleProps('s')}
            className="absolute inset-x-0 bottom-0 h-1.5 cursor-ns-resize touch-none"
          />
          <div
            aria-hidden="true"
            data-resize-handle="se"
            {...resize.handleProps('se')}
            className="absolute bottom-0 right-0 size-4 cursor-nwse-resize touch-none"
          />
        </>
      )}
    </div>
  );
}
