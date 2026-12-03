import type { Dictionary } from '../../i18n';

/** The interface text the desktop needs. The page passes these sections, not the whole dictionary. */
export interface DesktopStrings {
  desktop: Dictionary['desktop'];
  qr: Dictionary['qr'];
  theme: Dictionary['theme'];
  language: Dictionary['language'];
  common?: Dictionary['common'];
  projectsFilterAll?: string;
}

/** The anime avatar, once the owner supplies one (see CONTENT-TODO.md). */
export interface AnimeAvatar {
  src: string;
  alt: string;
}

export interface DesktopProjectItem {
  slug: string;
  title: string;
  summary: string;
  kind: string;
  kindLabel: string;
  statusLabel?: string;
  stack: string[];
  repo?: string;
  demo?: string;
  sample: boolean;
  featured: boolean;
  href: string;
}

export interface DesktopSetupInfo {
  os: string;
  desktop: string;
  terminal: string;
  shell: string;
  editor: string;
  dotfilesRepo: string;
  hardware?: { cpu?: string; memory?: string; gpu?: string };
  screenshot?: { src: string; alt: string };
}

export interface DesktopHobbyItem {
  id: string;
  title: string;
  description: string;
  image?: { thumbSrc: string; fullSrc: string; alt: string };
}
