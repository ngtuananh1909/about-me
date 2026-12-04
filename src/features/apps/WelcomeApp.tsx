import { UserRound } from 'lucide-react';
import { APP_IDS, type AppId } from '../desktop/app-meta';
import type { AnimeAvatar, DesktopStrings } from '../desktop/types';
import { formatMessage } from '../../i18n/format';

export interface WelcomeAppProps {
  strings: DesktopStrings['desktop'];
  /** The app that is showing this window, left out of the list of apps to open. */
  self: AppId;
  openApp: (appId: AppId) => void;
  avatar?: AnimeAvatar;
}

export function WelcomeApp({ strings, self, openApp, avatar }: WelcomeAppProps) {
  const text = strings.welcome;
  return (
    <div className="flex flex-col gap-gutter-md p-gutter-lg">
      <div className="flex items-center gap-gutter-md">
        {avatar ? (
          <img
            src={avatar.src}
            alt={avatar.alt}
            width={64}
            height={64}
            className="size-16 shrink-0 rounded-lg border border-outline-variant object-cover"
          />
        ) : (
          // An honest placeholder: no anime image has been provided yet (see CONTENT-TODO.md).
          <div
            data-avatar-placeholder
            className="flex min-h-16 w-28 shrink-0 flex-col items-center justify-center gap-gutter-xs rounded-lg border border-dashed border-outline bg-surface-container p-gutter-sm text-center text-on-surface-variant"
          >
            <UserRound size={20} aria-hidden="true" />
            <span className="text-mono-sm leading-tight">{text.avatarPlaceholder}</span>
          </div>
        )}
        <div className="min-w-0">
          <h2 className="font-display text-headline-sm text-on-surface">{text.heading}</h2>
          <p className="font-mono text-mono-sm text-primary">{text.subtitle}</p>
        </div>
      </div>
      <p className="text-body-md text-on-surface-variant">{text.body}</p>
      <p className="text-body-sm text-on-surface-variant">{text.keyboardHint}</p>
      <div className="flex flex-wrap gap-gutter-xs">
        {APP_IDS.filter((id) => id !== self).map((id) => (
          <button
            key={id}
            type="button"
            onClick={() => openApp(id)}
            className="inline-flex min-h-9 items-center rounded-control border border-outline-variant bg-surface-container px-gutter-sm py-gutter-xs text-label-md text-on-surface transition-state hover:border-primary"
          >
            {formatMessage(text.openApp, { app: strings.apps[id].name })}
          </button>
        ))}
      </div>
    </div>
  );
}
