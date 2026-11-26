import type { Dictionary } from '../../i18n';

/** The interface text the desktop needs. The page passes these sections, not the whole dictionary. */
export interface DesktopStrings {
  desktop: Dictionary['desktop'];
  qr: Dictionary['qr'];
  theme: Dictionary['theme'];
  language: Dictionary['language'];
}

/** The anime avatar, once the owner supplies one (see CONTENT-TODO.md). */
export interface AnimeAvatar {
  src: string;
  alt: string;
}
