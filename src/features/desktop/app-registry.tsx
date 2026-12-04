/**
 * The components and icons behind each app id. Kept apart from `app-meta.ts` so that the window
 * manager and the command palette never import React components.
 */
import {
  Activity,
  FolderGit2,
  Gamepad2,
  Hand,
  Monitor,
  QrCode,
  SquareTerminal,
} from 'lucide-react';
import type { ComponentType, ReactNode } from 'react';
import { HobbiesApp } from '../apps/HobbiesApp';
import { ProjectsApp } from '../apps/ProjectsApp';
import { SetupApp } from '../apps/SetupApp';
import { StatsApp } from '../apps/StatsApp';
import { WelcomeApp } from '../apps/WelcomeApp';
import type { StatsSnapshot } from '../developer-stats/types';
import { QrGenerator } from '../qr-generator/QrGenerator';
import { TerminalApp } from '../terminal/TerminalApp';
import type { VfsContent } from '../terminal/vfs';
import type { Locale } from '../../i18n/locales';
import type { AppId } from './app-meta';
import type {
  AnimeAvatar,
  DesktopHobbyItem,
  DesktopProjectItem,
  DesktopSetupInfo,
  DesktopStrings,
} from './types';

export interface IconProps {
  size?: number;
  className?: string;
}

export const APP_ICONS: Record<AppId, ComponentType<IconProps>> = {
  welcome: Hand,
  terminal: SquareTerminal,
  projects: FolderGit2,
  stats: Activity,
  setup: Monitor,
  hobbies: Gamepad2,
  qr: QrCode,
};

export interface AppContext {
  strings: DesktopStrings;
  locale: Locale;
  homeHref: string;
  /** What the terminal's file system is built from. */
  terminalContent: VfsContent;
  projects: readonly DesktopProjectItem[];
  setup: DesktopSetupInfo;
  hobbies: readonly DesktopHobbyItem[];
  statsSnapshot?: StatsSnapshot;
  openApp: (appId: AppId) => void;
  onExitTerminal?: () => void;
  animeAvatar?: AnimeAvatar;
}

/** The content of an app's window. */
export function renderApp(appId: AppId, context: AppContext): ReactNode {
  switch (appId) {
    case 'welcome':
      return (
        <WelcomeApp
          strings={context.strings.desktop}
          self="welcome"
          openApp={context.openApp}
          avatar={context.animeAvatar}
        />
      );
    case 'terminal':
      return (
        <TerminalApp
          content={context.terminalContent}
          locale={context.locale}
          host={{
            openApp: context.openApp,
            navigate: (href, external) => {
              if (external) window.open(href, '_blank', 'noopener,noreferrer');
              else window.location.assign(href);
            },
            exit: () => {
              if (context.onExitTerminal) context.onExitTerminal();
              else window.location.assign(context.homeHref);
            },
          }}
        />
      );
    case 'projects':
      return (
        <ProjectsApp
          projects={context.projects}
          strings={context.strings.desktop.projectsApp}
          allLabel={context.strings.projectsFilterAll ?? 'All'}
          opensInNewTab={context.strings.common?.opensInNewTab}
        />
      );
    case 'stats': {
      const snapshot: StatsSnapshot = context.statsSnapshot ?? {
        version: 1,
        generatedAt: new Date().toISOString(),
        origin: 'none',
        github: null,
        codeforces: 'not-configured',
      };
      const githubUrl = context.terminalContent.profile.github;
      const login = githubUrl.split('/').filter(Boolean).pop() ?? 'ngtuananh1909';
      return (
        <StatsApp
          snapshot={snapshot}
          githubLogin={login}
          githubUrl={githubUrl}
          leetcodeUrl={context.terminalContent.profile.leetcode}
          strings={context.strings.desktop.statsApp}
          common={
            context.strings.common ?? {
              loading: 'Loading…',
              unavailable: 'Unavailable',
              retry: 'Try again',
              lastUpdated: 'Last updated {time}',
              opensInNewTab: '(opens in new tab)',
            }
          }
        />
      );
    }
    case 'setup':
      return (
        <SetupApp
          setup={context.setup}
          strings={context.strings.desktop.setupApp}
          opensInNewTab={context.strings.common?.opensInNewTab}
        />
      );
    case 'hobbies':
      return (
        <HobbiesApp
          hobbies={context.hobbies}
          strings={context.strings.desktop.hobbiesApp}
          avatarPlaceholder={context.strings.desktop.welcome.avatarPlaceholder}
          animeAvatar={context.animeAvatar}
        />
      );
    case 'qr':
      return <QrGenerator dict={context.strings.qr} variant="window" />;
  }
}
