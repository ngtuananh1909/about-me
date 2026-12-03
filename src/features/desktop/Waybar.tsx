import { LogOut } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { Locale } from '../../i18n/locales';
import { saveLocalePreference } from '../../lib/preferences/locale-preference';
import type { AppId } from './app-meta';
import { Launcher, type LauncherItem } from './Launcher';
import { ThemeMenu } from './ThemeMenu';
import type { DesktopStrings } from './types';

export interface WaybarProps {
  locale: Locale;
  strings: DesktopStrings;
  launcherItems: readonly LauncherItem[];
  onOpenApp: (appId: AppId) => void;
  /** Title of the focused window, or the "no window" text. */
  focusedTitle: string;
  homeHref: string;
  languageHref: string;
}

const LOCALE_TAGS: Record<Locale, string> = { en: 'en-US', vi: 'vi-VN' };

/** A local date and time in the form an <time> element accepts, for example 2026-11-26T07:28. */
function toLocalDateTime(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours(),
  )}:${pad(date.getMinutes())}`;
}

/** The current time, refreshed when the minute changes. */
function useNow(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const schedule = () => {
      // Wake just after the next minute starts, so the clock changes when the minute does.
      const wait = 60_000 - (Date.now() % 60_000) + 50;
      timer = setTimeout(() => {
        setNow(new Date());
        schedule();
      }, wait);
    };
    schedule();
    return () => clearTimeout(timer);
  }, []);
  return now;
}

export function Waybar({
  locale,
  strings,
  launcherItems,
  onOpenApp,
  focusedTitle,
  homeHref,
  languageHref,
}: WaybarProps) {
  const text = strings.desktop;
  const now = useNow();
  const clock = new Intl.DateTimeFormat(LOCALE_TAGS[locale], {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(now);

  return (
    <header
      aria-label={text.statusBar}
      className="relative z-30 m-gutter-sm flex items-center justify-between gap-gutter-md rounded-md border border-outline-variant bg-surface-container-lowest/85 px-gutter-md py-gutter-xs backdrop-blur-md dark:bg-surface-container/85"
    >
      <div className="flex min-w-0 items-center gap-gutter-sm font-mono text-mono-sm">
        <Launcher
          strings={text.launcher}
          openText={text.dock.open}
          items={launcherItems}
          onOpenApp={onOpenApp}
        />
        <span className="rounded-sm bg-primary px-gutter-sm py-gutter-xs text-on-primary">
          <span aria-hidden="true">1</span>
          <span className="sr-only">{text.workspace}</span>
        </span>
        <span className="truncate text-on-surface">{focusedTitle}</span>
      </div>

      <div className="hidden items-center gap-gutter-xs font-mono text-mono-sm text-on-surface md:flex">
        <span>{text.host}</span>
        <span aria-hidden="true">·</span>
        <time dateTime={toLocalDateTime(now)}>{clock}</time>
      </div>

      <div className="flex items-center gap-gutter-sm">
        <a
          href={languageHref}
          hrefLang={locale === 'en' ? 'vi' : 'en'}
          onClick={() => saveLocalePreference(locale === 'en' ? 'vi' : 'en')}
          aria-label={`${strings.language.current} / ${strings.language.other}: ${strings.language.switchTo}`}
          className="inline-flex min-h-9 items-center gap-gutter-xs rounded-sm bg-surface-container-lowest px-gutter-sm font-mono text-mono-sm text-on-surface-variant transition-state hover:text-on-surface"
        >
          <span aria-hidden="true" className="font-semibold text-primary">
            {strings.language.current}
          </span>
          <span aria-hidden="true">/</span>
          <span aria-hidden="true">{strings.language.other}</span>
        </a>
        <ThemeMenu strings={strings.theme} />
        <a
          href={homeHref}
          className="inline-flex min-h-9 items-center gap-gutter-xs rounded-sm border border-primary/60 bg-surface-container px-gutter-sm text-label-md text-primary transition-state hover:bg-primary hover:text-on-primary"
        >
          <LogOut size={15} aria-hidden="true" />
          <span className="max-sm:sr-only">{text.professionalMode}</span>
        </a>
      </div>
    </header>
  );
}
