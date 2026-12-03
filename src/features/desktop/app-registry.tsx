/**
 * The components and icons behind each app id. Kept apart from `app-meta.ts` so that the window
 * manager and the command palette never import React components.
 */
import { Hand, QrCode, SquareTerminal } from 'lucide-react';
import type { ComponentType, ReactNode } from 'react';
import { WelcomeApp } from '../apps/WelcomeApp';
import { QrGenerator } from '../qr-generator/QrGenerator';
import { TerminalApp } from '../terminal/TerminalApp';
import type { VfsContent } from '../terminal/vfs';
import type { Locale } from '../../i18n/locales';
import type { AppId } from './app-meta';
import type { AnimeAvatar, DesktopStrings } from './types';

export interface IconProps {
  size?: number;
  className?: string;
}

export const APP_ICONS: Record<AppId, ComponentType<IconProps>> = {
  welcome: Hand,
  terminal: SquareTerminal,
  qr: QrCode,
};

export interface AppContext {
  strings: DesktopStrings;
  locale: Locale;
  homeHref: string;
  /** What the terminal's file system is built from. */
  terminalContent: VfsContent;
  openApp: (appId: AppId) => void;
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
            exit: () => window.location.assign(context.homeHref),
          }}
        />
      );
    case 'qr':
      return <QrGenerator dict={context.strings.qr} variant="window" />;
  }
}
