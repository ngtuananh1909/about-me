import type { ReactNode } from 'react';
import type { AppId } from '../app-meta';
import type { DesktopStrings } from '../types';

export interface MobileAppViewProps {
  appId: AppId;
  strings: DesktopStrings;
  inert?: boolean;
  onBack: () => void;
  children: ReactNode;
}

export function MobileAppView({
  appId,
  strings,
  inert = false,
  onBack,
  children,
}: MobileAppViewProps) {
  const text = strings.desktop;

  return (
    <div
      inert={inert}
      data-desktop-root
      data-mobile-app={appId}
      className="desktop-wallpaper flex h-dvh flex-col overflow-clip text-on-surface"
    >
      <h1 className="sr-only">{text.apps[appId].name}</h1>
      <header className="flex shrink-0 items-center justify-between gap-2 border-b border-outline-variant bg-surface-container-lowest/95 px-gutter-sm py-1.5 dark:bg-surface-container/95">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-11 items-center gap-1 rounded-control px-3 text-label-md font-medium text-primary hover:bg-surface-container"
        >
          {text.mobile.backToApps}
        </button>
        <span className="truncate font-mono text-mono-sm text-on-surface-variant">
          {text.apps[appId].title}
        </span>
      </header>
      <main
        id="main"
        tabIndex={-1}
        className="min-h-0 flex-1 overflow-y-auto bg-surface outline-none"
      >
        {children}
      </main>
    </div>
  );
}
