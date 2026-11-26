/**
 * The components and icons behind each app id. Kept apart from `app-meta.ts` so that the window
 * manager and the command palette never import React components.
 */
import { Hand, QrCode } from 'lucide-react';
import type { ComponentType, ReactNode } from 'react';
import { WelcomeApp } from '../apps/WelcomeApp';
import { QrGenerator } from '../qr-generator/QrGenerator';
import type { AppId } from './app-meta';
import type { AnimeAvatar, DesktopStrings } from './types';

export interface IconProps {
  size?: number;
  className?: string;
}

export const APP_ICONS: Record<AppId, ComponentType<IconProps>> = {
  welcome: Hand,
  qr: QrCode,
};

export interface AppContext {
  strings: DesktopStrings;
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
    case 'qr':
      return <QrGenerator dict={context.strings.qr} variant="window" />;
  }
}
