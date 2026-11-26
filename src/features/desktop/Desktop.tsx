/**
 * Developer Mode: a Hyprland-style desktop. This component owns the window state (the reducer in
 * window-manager.ts), measures the window area, connects the command palette, and looks after
 * keyboard focus when windows open, close and hide.
 */
import { useCallback, useEffect, useLayoutEffect, useReducer, useRef, useState } from 'react';
import type { Locale } from '../../i18n/locales';
import { registerAppOpener } from '../command-palette/app-opener';
import { isAppId, parseAppParam, type AppId } from './app-meta';
import { DesktopShell } from './DesktopShell';
import type { AnimeAvatar, DesktopStrings } from './types';
import { createInitialDesktopState, desktopReducer, getFocusedAppId } from './window-manager';

export interface DesktopProps {
  locale: Locale;
  strings: DesktopStrings;
  /** Professional Mode, in the page's language. */
  homeHref: string;
  /** This desktop in the other language. */
  languageHref: string;
  /** Apps open at the start. Defaults to the Welcome window. */
  initialApps?: readonly AppId[];
  animeAvatar?: AnimeAvatar;
}

const DEFAULT_APPS: readonly AppId[] = ['welcome'];

/** Keyboard focus to place after the next render: on a window, or back on its dock button. */
interface FocusRequest {
  kind: 'window' | 'dock';
  appId: AppId;
}

/** The apps to open at the start: the defaults, then the one named in `?app=`, which ends up focused. */
function startingApps(initialApps: readonly AppId[]): AppId[] {
  const requested = parseAppParam(window.location.search);
  return requested
    ? [...initialApps.filter((id) => id !== requested), requested]
    : [...initialApps];
}

export function Desktop({
  locale,
  strings,
  homeHref,
  languageHref,
  initialApps = DEFAULT_APPS,
  animeAvatar,
}: DesktopProps) {
  const [state, dispatch] = useReducer(desktopReducer, undefined, () =>
    // The first guess at the window area; the measurement below replaces it as soon as it can.
    createInitialDesktopState(
      { width: window.innerWidth, height: Math.max(0, window.innerHeight - 140) },
      startingApps(initialApps),
    ),
  );
  const workspaceRef = useRef<HTMLElement>(null);
  const [focusRequest, setFocusRequest] = useState<FocusRequest | null>(null);
  const focusedAppId = getFocusedAppId(state);

  // Keep the reducer's idea of the window area equal to the real one.
  useLayoutEffect(() => {
    const element = workspaceRef.current;
    if (!element) return;
    const report = (width: number, height: number) =>
      dispatch({ type: 'viewport', width: Math.round(width), height: Math.round(height) });
    const box = element.getBoundingClientRect();
    report(box.width, box.height);
    const observer = new ResizeObserver((entries) => {
      const entry = entries[entries.length - 1];
      if (entry) report(entry.contentRect.width, entry.contentRect.height);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  // Each request is a new object, so asking twice for the same place still runs the effect.
  const openApp = useCallback((appId: AppId) => {
    dispatch({ type: 'open', appId });
    setFocusRequest({ kind: 'window', appId });
  }, []);
  const closeApp = useCallback((appId: AppId) => {
    dispatch({ type: 'close', appId });
    setFocusRequest({ kind: 'dock', appId });
  }, []);
  const minimizeApp = useCallback((appId: AppId) => {
    dispatch({ type: 'minimize', appId });
    setFocusRequest({ kind: 'dock', appId });
  }, []);

  // A window that closes or hides takes keyboard focus with it, so focus goes back to its dock
  // button. A window that opens or comes forward gets focus, unless something inside already has it.
  useEffect(() => {
    if (!focusRequest) return;
    const { kind, appId } = focusRequest;
    if (kind === 'dock') {
      document.querySelector<HTMLElement>(`[data-dock-app="${appId}"]`)?.focus();
    } else {
      const element = document.querySelector<HTMLElement>(`[data-window="${appId}"]`);
      if (element && !element.contains(document.activeElement)) element.focus();
    }
  }, [focusRequest]);

  // Let the command palette open apps in place instead of navigating to this page again.
  useEffect(
    () =>
      registerAppOpener((appId) => {
        if (!isAppId(appId)) return false;
        openApp(appId);
        return true;
      }),
    [openApp],
  );

  return (
    <DesktopShell
      locale={locale}
      strings={strings}
      state={state}
      focusedAppId={focusedAppId}
      homeHref={homeHref}
      languageHref={languageHref}
      animeAvatar={animeAvatar}
      workspaceRef={workspaceRef}
      onOpen={openApp}
      onFocus={(appId) => dispatch({ type: 'focus', appId })}
      onMinimize={minimizeApp}
      onToggleMaximize={(appId) => dispatch({ type: 'toggleMaximize', appId })}
      onClose={closeApp}
      onMove={(appId, x, y) => dispatch({ type: 'move', appId, x, y })}
      onResize={(appId, rect) => dispatch({ type: 'resize', appId, rect })}
    />
  );
}
