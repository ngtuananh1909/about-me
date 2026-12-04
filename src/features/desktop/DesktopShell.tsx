import type { RefObject } from 'react';
import type { Locale } from '../../i18n/locales';
import { APP_ICONS, renderApp } from './app-registry';
import { APP_IDS, type AppId } from './app-meta';
import type { StatsSnapshot } from '../developer-stats/types';
import type { VfsContent } from '../terminal/vfs';
import { Dock } from './Dock';
import type { Rect } from './geometry';
import type {
  AnimeAvatar,
  DesktopHobbyItem,
  DesktopProjectItem,
  DesktopSetupInfo,
  DesktopStrings,
} from './types';
import { Waybar } from './Waybar';
import { Window } from './Window';
import { getWindow, type DesktopState } from './window-manager';

export interface DesktopShellProps {
  locale: Locale;
  strings: DesktopStrings;
  state: DesktopState;
  focusedAppId: AppId | null;
  homeHref: string;
  languageHref: string;
  animeAvatar?: AnimeAvatar;
  terminalContent: VfsContent;
  projects: readonly DesktopProjectItem[];
  setup: DesktopSetupInfo;
  hobbies: readonly DesktopHobbyItem[];
  statsSnapshot?: StatsSnapshot;
  /** True while the boot screen covers the desktop: nothing behind it can be reached. */
  inert?: boolean;
  workspaceRef: RefObject<HTMLElement | null>;
  onOpen: (appId: AppId) => void;
  onFocus: (appId: AppId) => void;
  onMinimize: (appId: AppId) => void;
  onToggleMaximize: (appId: AppId) => void;
  onClose: (appId: AppId) => void;
  onMove: (appId: AppId, x: number, y: number) => void;
  onResize: (appId: AppId, rect: Rect) => void;
}

/** The layout of the desktop: status bar on top, the window area, and the dock below. */
export function DesktopShell({
  locale,
  strings,
  state,
  focusedAppId,
  homeHref,
  languageHref,
  animeAvatar,
  terminalContent,
  projects,
  setup,
  hobbies,
  statsSnapshot,
  inert = false,
  workspaceRef,
  onOpen,
  onFocus,
  onMinimize,
  onToggleMaximize,
  onClose,
  onMove,
  onResize,
}: DesktopShellProps) {
  const text = strings.desktop;
  const focusedTitle = focusedAppId ? text.apps[focusedAppId].title : text.noWindow;

  return (
    <div
      inert={inert}
      data-desktop-root
      className="desktop-wallpaper relative flex h-dvh flex-col overflow-clip text-on-surface"
    >
      <h1 className="sr-only">{text.title}</h1>
      <Waybar
        locale={locale}
        strings={strings}
        focusedTitle={focusedTitle}
        homeHref={homeHref}
        languageHref={languageHref}
        launcherItems={APP_IDS.map((id) => ({
          id,
          name: text.apps[id].name,
          title: text.apps[id].title,
          keywords: text.apps[id].keywords,
          Icon: APP_ICONS[id],
          open: getWindow(state, id) !== undefined,
        }))}
        onOpenApp={onOpen}
      />

      {/* The window layer. `isolate` keeps window stacking numbers below the status bar and dock. */}
      <main
        id="main"
        ref={workspaceRef}
        tabIndex={-1}
        data-workspace
        aria-label={text.workspaceLabel}
        // `overflow-clip`, not `hidden`: a window that sticks out is cut off at the edge, and the
        // browser cannot scroll this area to reveal it when the window gets focus (hidden can).
        className="relative isolate min-h-0 flex-1 overflow-clip outline-none"
      >
        {state.windows.map((window) => (
          <Window
            key={window.appId}
            state={window}
            workspace={state.workspace}
            title={text.apps[window.appId].title}
            appName={text.apps[window.appId].name}
            Icon={APP_ICONS[window.appId]}
            focused={window.appId === focusedAppId}
            strings={text.window}
            onFocus={() => onFocus(window.appId)}
            onMinimize={() => onMinimize(window.appId)}
            onToggleMaximize={() => onToggleMaximize(window.appId)}
            onClose={() => onClose(window.appId)}
            onMove={(x, y) => onMove(window.appId, x, y)}
            onResize={(rect) => onResize(window.appId, rect)}
          >
            {renderApp(window.appId, {
              strings,
              locale,
              homeHref,
              terminalContent,
              projects,
              setup,
              hobbies,
              statsSnapshot,
              openApp: onOpen,
              animeAvatar,
            })}
          </Window>
        ))}
      </main>

      <Dock
        label={text.dock.label}
        openText={text.dock.open}
        onOpen={onOpen}
        items={APP_IDS.map((id) => ({
          id,
          name: text.apps[id].name,
          Icon: APP_ICONS[id],
          open: getWindow(state, id) !== undefined,
          focused: focusedAppId === id,
        }))}
      />
    </div>
  );
}
