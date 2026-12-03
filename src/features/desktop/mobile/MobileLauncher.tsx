import { LogOut } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { Locale } from '../../../i18n/locales';
import { saveLocalePreference } from '../../../lib/preferences/locale-preference';
import { APP_IDS, type AppId } from '../app-meta';
import { APP_ICONS } from '../app-registry';
import { ThemeMenu } from '../ThemeMenu';
import type { AnimeAvatar, DesktopStrings } from '../types';

export interface MobileLauncherProps {
  locale: Locale;
  strings: DesktopStrings;
  homeHref: string;
  languageHref: string;
  animeAvatar?: AnimeAvatar;
  nickname: string;
  fullName: string;
  inert?: boolean;
  onOpenApp: (appId: AppId) => void;
}

const LOCALE_TAGS: Record<Locale, string> = { en: 'en-US', vi: 'vi-VN' };

function formatTime(date: Date, locale: Locale): string {
  return new Intl.DateTimeFormat(LOCALE_TAGS[locale], {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(date);
}

export function MobileLauncher({
  locale,
  strings,
  homeHref,
  languageHref,
  animeAvatar,
  nickname,
  fullName,
  inert = false,
  onOpenApp,
}: MobileLauncherProps) {
  const text = strings.desktop;
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div
      inert={inert}
      data-desktop-root
      data-mobile-desktop
      className="desktop-wallpaper flex min-h-dvh flex-col gap-gutter-md p-gutter-sm text-on-surface"
    >
      <h1 className="sr-only">{text.title}</h1>

      <header
        aria-label={text.statusBar}
        className="flex items-center justify-between gap-2 rounded-md border border-outline-variant bg-surface-container-lowest/90 px-3 py-1.5 backdrop-blur-md dark:bg-surface-container/90"
      >
        <div className="flex min-w-0 items-center gap-2 font-mono text-mono-xs">
          <span className="truncate font-semibold text-primary">billy@arch</span>
          <time dateTime={now.toISOString()} className="shrink-0 text-on-surface-variant">
            {formatTime(now, locale)}
          </time>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <a
            href={languageHref}
            hrefLang={locale === 'en' ? 'vi' : 'en'}
            aria-label={`${locale === 'en' ? 'EN/VI' : 'VI/EN'}: ${strings.language.switchTo}`}
            onClick={() => saveLocalePreference(locale === 'en' ? 'vi' : 'en')}
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-sm bg-surface-container px-2 font-mono text-mono-xs text-on-surface"
          >
            {locale === 'en' ? 'EN/VI' : 'VI/EN'}
          </a>
          <div className="[&_button]:min-h-11 [&_button]:min-w-11">
            <ThemeMenu strings={strings.theme} />
          </div>
          <a
            href={homeHref}
            aria-label={text.professionalMode}
            className="inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-sm border border-outline-variant bg-surface-container px-2.5 text-label-sm text-on-surface"
          >
            <LogOut size={16} aria-hidden="true" />
            <span className="sr-only">{text.professionalMode}</span>
          </a>
        </div>
      </header>

      <main id="main" tabIndex={-1} className="flex flex-1 flex-col gap-gutter-md outline-none">
        <section className="flex items-center gap-gutter-md rounded-lg border border-outline-variant bg-surface-container-lowest/90 p-gutter-md backdrop-blur-md dark:bg-surface-container/90">
          {animeAvatar ? (
            <img
              src={animeAvatar.src}
              alt={animeAvatar.alt}
              className="h-16 w-16 shrink-0 rounded-md border border-outline-variant object-cover"
            />
          ) : (
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-md border border-dashed border-outline-variant bg-surface-container p-1 text-center text-[10px] leading-tight text-on-surface-variant">
              {text.welcome.avatarPlaceholder}
            </div>
          )}
          <div className="min-w-0">
            <p className="font-display text-title-md font-semibold text-on-surface">
              {fullName} ({nickname})
            </p>
            <p className="text-body-sm text-on-surface-variant">{text.welcome.subtitle}</p>
          </div>
        </section>

        <section aria-label={text.mobile.appsLabel}>
          <div className="grid grid-cols-2 gap-gutter-sm">
            {APP_IDS.map((id) => {
              const Icon = APP_ICONS[id];
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onOpenApp(id)}
                  className="flex min-h-16 flex-col items-center justify-center gap-1.5 rounded-lg border border-outline-variant bg-surface-container-lowest/90 p-gutter-sm text-on-surface transition-state hover:border-primary hover:bg-surface-container dark:bg-surface-container/90"
                >
                  <Icon size={22} aria-hidden="true" className="text-primary" />
                  <span className="font-display text-label-md font-medium">
                    {text.apps[id].name}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
}
