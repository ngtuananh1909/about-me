import type { Dictionary } from '../../i18n';
import type { Locale } from '../../i18n/locales';
import { getAlternatePath, localizePath } from '../../i18n/paths';
import type { ThemePreference } from '../../lib/preferences/theme';

export type PaletteGroup = 'navigation' | 'projects' | 'profiles' | 'preferences';

/** Display order of the groups. Empty groups are dropped. */
export const GROUP_ORDER: readonly PaletteGroup[] = [
  'navigation',
  'projects',
  'profiles',
  'preferences',
];

export type PaletteIconName =
  | 'section'
  | 'list'
  | 'terminal'
  | 'qr'
  | 'project'
  | 'github'
  | 'external'
  | 'contrast'
  | 'sun'
  | 'moon'
  | 'monitor'
  | 'language'
  | 'app';

/** What happens when a command is chosen. Plain data, so it can travel as JSON. */
export type PaletteAction =
  | { type: 'navigate'; href: string }
  | { type: 'external'; href: string }
  | { type: 'theme'; value: ThemePreference }
  | { type: 'toggle-theme' }
  | { type: 'switch-locale'; href: string }
  | { type: 'open-app'; appId: string; fallbackHref: string };

export interface PaletteCommand {
  id: string;
  group: PaletteGroup;
  label: string;
  /** Short right-hand badge such as "Page" or "Case study". */
  hint?: string;
  /** Extra searchable words that are not shown. */
  keywords: string;
  icon: PaletteIconName;
  action: PaletteAction;
}

export interface PaletteProject {
  slug: string;
  title: string;
  summary: string;
  stack: readonly string[];
  /** Mock content for a private project. Shown with a "Sample content" badge. */
  sample: boolean;
}

/** A desktop application the palette can open. Registered by the desktop feature. */
export interface PaletteApp {
  id: string;
  label: string;
  keywords: string;
  /** Where to go when no desktop is running (for example "/desktop/?app=terminal"). */
  fallbackHref: string;
}

/** The interface text the open palette needs. Command labels are already inside each command. */
export type PaletteStrings = Pick<
  Dictionary['palette'],
  | 'title'
  | 'inputLabel'
  | 'placeholder'
  | 'empty'
  | 'results'
  | 'footerNavigate'
  | 'footerSelect'
  | 'footerClose'
  | 'groups'
>;

export function paletteStrings(dict: Dictionary): PaletteStrings {
  const {
    title,
    inputLabel,
    placeholder,
    empty,
    results,
    footerNavigate,
    footerSelect,
    footerClose,
    groups,
  } = dict.palette;
  return {
    title,
    inputLabel,
    placeholder,
    empty,
    results,
    footerNavigate,
    footerSelect,
    footerClose,
    groups,
  };
}

export interface PaletteInput {
  locale: Locale;
  dict: Dictionary;
  projects: readonly PaletteProject[];
  /** Only links the owner has provided; a missing link produces no command. */
  links: { github: string; leetcode?: string; codeforces?: string };
  apps: readonly PaletteApp[];
  /** The page the palette was opened on, used to switch language in place. */
  currentPath: string;
}

export function buildPaletteCommands(input: PaletteInput): PaletteCommand[] {
  const { locale, dict, projects, links, apps, currentPath } = input;
  const text = dict.palette;
  const go = (path: string) => localizePath(path, locale);
  const commands: PaletteCommand[] = [];

  const navigate = (
    id: string,
    label: string,
    hint: string,
    path: string,
    icon: PaletteIconName,
    keywords = '',
  ) =>
    commands.push({
      id,
      group: 'navigation',
      label,
      hint,
      keywords,
      icon,
      action: { type: 'navigate', href: go(path) },
    });

  navigate(
    'nav:projects',
    text.commands.jumpToProjects,
    text.hints.section,
    '/#projects',
    'section',
  );
  navigate(
    'nav:tech-stack',
    text.commands.jumpToTechStack,
    text.hints.section,
    '/#tech-stack',
    'section',
    'skills languages frameworks',
  );
  navigate(
    'nav:experience',
    text.commands.jumpToExperience,
    text.hints.section,
    '/#experience',
    'section',
    'team university',
  );
  navigate(
    'nav:achievements',
    text.commands.jumpToAchievements,
    text.hints.section,
    '/#achievements',
    'section',
    'certificates awards medals',
  );
  navigate('nav:all-projects', text.commands.allProjects, text.hints.page, '/projects/', 'list');
  navigate(
    'mode:desktop',
    text.commands.enterDeveloperMode,
    text.hints.mode,
    '/desktop/',
    'terminal',
    text.keywords.desktop,
  );

  // The desktop registers a QR app of its own; then the static page command would be a duplicate.
  if (!apps.some((app) => app.id === 'qr')) {
    navigate(
      'tool:qr',
      text.commands.openQr,
      text.hints.tool,
      '/tools/qr/',
      'qr',
      text.keywords.qr,
    );
  }

  for (const app of apps) {
    commands.push({
      id: `app:${app.id}`,
      group: 'navigation',
      label: app.label,
      hint: text.hints.app,
      keywords: app.keywords,
      icon: app.id === 'qr' ? 'qr' : app.id === 'terminal' ? 'terminal' : 'app',
      action: { type: 'open-app', appId: app.id, fallbackHref: app.fallbackHref },
    });
  }

  for (const project of projects) {
    commands.push({
      id: `project:${project.slug}`,
      group: 'projects',
      label: project.title,
      hint: project.sample ? dict.common.sampleContent : text.hints.project,
      keywords: [project.summary, ...project.stack].join(' '),
      icon: 'project',
      action: { type: 'navigate', href: go(`/projects/${project.slug}/`) },
    });
  }

  const profile = (id: string, label: string, href: string, icon: PaletteIconName) =>
    commands.push({
      id,
      group: 'profiles',
      label,
      hint: text.hints.external,
      keywords: text.keywords.profile,
      icon,
      action: { type: 'external', href },
    });

  profile('link:github', text.commands.openGithub, links.github, 'github');
  if (links.leetcode)
    profile('link:leetcode', text.commands.openLeetcode, links.leetcode, 'external');
  if (links.codeforces) {
    profile('link:codeforces', text.commands.openCodeforces, links.codeforces, 'external');
  }

  const preference = (
    id: string,
    label: string,
    icon: PaletteIconName,
    action: PaletteAction,
    keywords = text.keywords.theme,
  ) =>
    commands.push({
      id,
      group: 'preferences',
      label,
      hint: text.hints.preference,
      keywords,
      icon,
      action,
    });

  preference('pref:theme-toggle', text.commands.toggleTheme, 'contrast', { type: 'toggle-theme' });
  preference('pref:theme-light', text.commands.themeLight, 'sun', {
    type: 'theme',
    value: 'light',
  });
  preference('pref:theme-dark', text.commands.themeDark, 'moon', { type: 'theme', value: 'dark' });
  preference('pref:theme-system', text.commands.themeSystem, 'monitor', {
    type: 'theme',
    value: 'system',
  });
  preference(
    'pref:language',
    dict.language.switchTo,
    'language',
    { type: 'switch-locale', href: getAlternatePath(currentPath) },
    text.keywords.language,
  );

  return commands;
}

export interface CommandGroup {
  group: PaletteGroup;
  commands: PaletteCommand[];
}

export interface GroupOptions {
  /**
   * Order groups by where their first command appears in the input, instead of the fixed order.
   * Used while searching, so the best match is drawn (and highlighted) first.
   */
  followInputOrder?: boolean;
}

/**
 * Split commands into display groups, dropping empty ones. The incoming order is kept inside each
 * group. Groups follow the fixed order, or the input order when `followInputOrder` is set.
 */
export function groupCommands(
  commands: readonly PaletteCommand[],
  { followInputOrder = false }: GroupOptions = {},
): CommandGroup[] {
  const order: readonly PaletteGroup[] = followInputOrder
    ? [...new Set(commands.map((command) => command.group))]
    : GROUP_ORDER;
  return order
    .map((group) => ({ group, commands: commands.filter((command) => command.group === group) }))
    .filter((entry) => entry.commands.length > 0);
}
