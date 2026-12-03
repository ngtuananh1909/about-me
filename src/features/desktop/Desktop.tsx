/**
 * Developer Mode: a Hyprland-style desktop. This component owns the window state (the reducer in
 * window-manager.ts), measures the window area, connects the command palette, and looks after
 * keyboard focus when windows open, close and hide.
 */
import { useCallback, useEffect, useLayoutEffect, useReducer, useRef, useState } from 'react';
import type { Locale } from '../../i18n/locales';
import { registerAppOpener } from '../command-palette/app-opener';
import { browserStorage } from '../../lib/preferences/storage';
import { isAppId, parseAppParam, type AppId } from './app-meta';
import { renderApp } from './app-registry';
import { markBooted, shouldShowBoot } from './boot';
import type { StatsSnapshot } from '../developer-stats/types';
import type { VfsContent } from '../terminal/vfs';
import { BootScreen } from './BootScreen';
import { DesktopShell } from './DesktopShell';
import { MobileAppView } from './mobile/MobileAppView';
import { MobileLauncher } from './mobile/MobileLauncher';
import type {
  AnimeAvatar,
  DesktopHobbyItem,
  DesktopProjectItem,
  DesktopSetupInfo,
  DesktopStrings,
} from './types';
import { createInitialDesktopState, desktopReducer, getFocusedAppId } from './window-manager';

export interface DesktopProps {
  locale: Locale;
  strings: DesktopStrings;
  /** Professional Mode, in the page's language. */
  homeHref: string;
  /** This desktop in the other language. */
  languageHref: string;
  /** Apps open at the start. Defaults to Welcome and the terminal. */
  initialApps?: readonly AppId[];
  animeAvatar?: AnimeAvatar;
  /** The portfolio's content, as the terminal's file system is built from it. */
  terminalContent: VfsContent;
  projects?: readonly DesktopProjectItem[];
  setup?: DesktopSetupInfo;
  hobbies?: readonly DesktopHobbyItem[];
  statsSnapshot?: StatsSnapshot;
}

// The terminal opens last, so it is the focused window.
const DEFAULT_APPS: readonly AppId[] = ['welcome', 'terminal'];

/** Keyboard focus to place after the next render: on a window, or back on its dock button. */
interface FocusRequest {
  kind: 'window' | 'dock';
  appId: AppId;
}

/** True when the visitor's system asks for less motion. A browser without matchMedia counts as no. */
function prefersReducedMotion(): boolean {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}

const MOBILE_QUERY = '(max-width: 767px)';

function matchesMobileViewport(): boolean {
  return window.matchMedia?.(MOBILE_QUERY).matches ?? false;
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
  terminalContent,
  projects = [],
  setup = terminalContent.profile.setup,
  hobbies = [],
  statsSnapshot = terminalContent.stats,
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
  const [isMobile, setIsMobile] = useState(matchesMobileViewport);
  const [mobileApp, setMobileApp] = useState<AppId | null>(() =>
    parseAppParam(window.location.search),
  );

  useEffect(() => {
    const mq = window.matchMedia?.(MOBILE_QUERY);
    if (!mq) return;
    const onChange = (event: MediaQueryListEvent) => setIsMobile(event.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    const onPopState = () => setMobileApp(parseAppParam(window.location.search));
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // The boot screen plays on the first visit only, and never for a visitor who asks for less motion.
  const [booting, setBooting] = useState(() =>
    shouldShowBoot({ storage: browserStorage, reducedMotion: prefersReducedMotion() }),
  );
  // Remember the visit as soon as the desktop starts, so leaving in the middle of the boot, or
  // skipping it, both count as having seen it.
  useEffect(() => markBooted(browserStorage), []);

  const finishBoot = () => {
    setBooting(false);
    // The Skip button held focus. Hand it to the focused window on desktop; on mobile avoid raising
    // the soft keyboard unexpectedly.
    if (!isMobile && focusedAppId) setFocusRequest({ kind: 'window', appId: focusedAppId });
  };

  // Keep the reducer's idea of the window area equal to the real one (re-attach when switching back from mobile).
  useLayoutEffect(() => {
    if (isMobile) return;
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
  }, [isMobile]);

  // Each request is a new object, so asking twice for the same place still runs the effect.
  const openApp = useCallback(
    (appId: AppId) => {
      if (isMobile) {
        const nextUrl = `${window.location.pathname}?app=${appId}`;
        try {
          window.history.pushState({ mobileApp: appId }, '', nextUrl);
        } catch {
          // Ignore history limits.
        }
        setMobileApp(appId);
        return;
      }
      dispatch({ type: 'open', appId });
      setFocusRequest({ kind: 'window', appId });
    },
    [isMobile],
  );
  const closeMobileApp = useCallback(() => {
    const historyState = window.history.state as { mobileApp?: unknown } | null;
    if (historyState?.mobileApp) {
      window.history.back();
      return;
    }
    try {
      window.history.replaceState(null, '', window.location.pathname);
    } catch {
      // Ignore history limits.
    }
    setMobileApp(null);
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
      // An app can name the control that should take focus (the terminal's input field).
      const target = element?.querySelector<HTMLElement>('[data-autofocus]') ?? element;
      if (element && target && !element.contains(document.activeElement)) target.focus();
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
    <>
      {isMobile ? (
        mobileApp ? (
          <MobileAppView
            appId={mobileApp}
            strings={strings}
            inert={booting}
            onBack={closeMobileApp}
          >
            {renderApp(mobileApp, {
              strings,
              locale,
              homeHref,
              terminalContent,
              projects,
              setup,
              hobbies,
              statsSnapshot,
              openApp,
              onExitTerminal: closeMobileApp,
              animeAvatar,
            })}
          </MobileAppView>
        ) : (
          <MobileLauncher
            locale={locale}
            strings={strings}
            homeHref={homeHref}
            languageHref={languageHref}
            animeAvatar={animeAvatar}
            nickname={terminalContent.profile.nickname}
            fullName={terminalContent.profile.name}
            inert={booting}
            onOpenApp={openApp}
          />
        )
      ) : (
        <DesktopShell
          locale={locale}
          strings={strings}
          state={state}
          focusedAppId={focusedAppId}
          homeHref={homeHref}
          languageHref={languageHref}
          animeAvatar={animeAvatar}
          terminalContent={terminalContent}
          projects={projects}
          setup={setup}
          hobbies={hobbies}
          statsSnapshot={statsSnapshot}
          inert={booting}
          workspaceRef={workspaceRef}
          onOpen={openApp}
          onFocus={(appId) => dispatch({ type: 'focus', appId })}
          onMinimize={minimizeApp}
          onToggleMaximize={(appId) => dispatch({ type: 'toggleMaximize', appId })}
          onClose={closeApp}
          onMove={(appId, x, y) => dispatch({ type: 'move', appId, x, y })}
          onResize={(appId, rect) => dispatch({ type: 'resize', appId, rect })}
        />
      )}
      {booting && <BootScreen strings={strings.desktop.boot} onDone={finishBoot} />}
    </>
  );
}
