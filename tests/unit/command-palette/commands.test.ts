import { describe, expect, it } from 'vitest';
import { en } from '../../../src/i18n/en';
import { vi } from '../../../src/i18n/vi';
import {
  GROUP_ORDER,
  buildPaletteCommands,
  groupCommands,
  type PaletteCommand,
  type PaletteInput,
} from '../../../src/features/command-palette/commands';

const project = (
  slug: string,
  title: string,
  summary: string,
  stack: string[],
  sample = false,
) => ({
  slug,
  title,
  summary,
  stack,
  sample,
});

const projects = [
  project('finpilot', 'FinPilot', 'Personal-finance decision assistant.', ['Next.js', 'Supabase']),
  project('scrum', 'Scrum', 'A real-time game about Scrum teams.', ['Next.js', 'Zustand']),
  project('smart5', 'Smart5', 'Sample content.', [], true),
];

const links = {
  github: 'https://github.com/ngtuananh1909',
  leetcode: 'https://leetcode.com/u/nta1909k7/',
};

function input(overrides: Partial<PaletteInput> = {}): PaletteInput {
  return {
    locale: 'en',
    dict: en,
    projects,
    links,
    apps: [],
    currentPath: '/',
    ...overrides,
  };
}

const byId = (commands: PaletteCommand[], id: string) => commands.find((c) => c.id === id);

describe('buildPaletteCommands', () => {
  it('has unique ids', () => {
    const ids = buildPaletteCommands(input()).map((command) => command.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('offers a case study command for every project, localized', () => {
    const english = buildPaletteCommands(input());
    expect(byId(english, 'project:finpilot')?.action).toEqual({
      type: 'navigate',
      href: '/projects/finpilot/',
    });
    expect(english.filter((c) => c.id.startsWith('project:'))).toHaveLength(3);

    const vietnamese = buildPaletteCommands(input({ locale: 'vi', dict: vi }));
    expect(byId(vietnamese, 'project:finpilot')?.action).toEqual({
      type: 'navigate',
      href: '/vi/projects/finpilot/',
    });
  });

  it('puts the project title first in the label and the stack in the keywords', () => {
    const command = byId(buildPaletteCommands(input()), 'project:finpilot')!;
    expect(command.label).toBe('FinPilot');
    expect(command.keywords).toContain('Supabase');
    expect(command.keywords).toContain('Personal-finance');
  });

  it('marks sample projects instead of presenting them as real', () => {
    const command = byId(buildPaletteCommands(input()), 'project:smart5')!;
    expect(command.hint).toBe('Sample content');
    expect(byId(buildPaletteCommands(input()), 'project:finpilot')!.hint).not.toBe(
      'Sample content',
    );
  });

  it('has no Codeforces command while no handle is configured', () => {
    const commands = buildPaletteCommands(input());
    expect(commands.some((command) => /codeforces/i.test(command.id + command.label))).toBe(false);
  });

  it('adds a Codeforces command only when a link exists', () => {
    const commands = buildPaletteCommands(
      input({ links: { ...links, codeforces: 'https://codeforces.com/profile/someone' } }),
    );
    expect(byId(commands, 'link:codeforces')?.action).toEqual({
      type: 'external',
      href: 'https://codeforces.com/profile/someone',
    });
  });

  it('offers GitHub and LeetCode as external links', () => {
    const commands = buildPaletteCommands(input());
    expect(byId(commands, 'link:github')?.action).toEqual({ type: 'external', href: links.github });
    expect(byId(commands, 'link:leetcode')?.action).toEqual({
      type: 'external',
      href: links.leetcode,
    });
  });

  it('omits LeetCode when the profile has none', () => {
    const commands = buildPaletteCommands(input({ links: { github: links.github } }));
    expect(byId(commands, 'link:leetcode')).toBeUndefined();
  });

  it('navigates to the homepage sections, the desktop and the QR tool', () => {
    const commands = buildPaletteCommands(input());
    expect(byId(commands, 'nav:projects')?.action).toEqual({
      type: 'navigate',
      href: '/#projects',
    });
    expect(byId(commands, 'nav:tech-stack')?.action).toEqual({
      type: 'navigate',
      href: '/#tech-stack',
    });
    expect(byId(commands, 'nav:all-projects')?.action).toEqual({
      type: 'navigate',
      href: '/projects/',
    });
    expect(byId(commands, 'mode:desktop')?.action).toEqual({ type: 'navigate', href: '/desktop/' });
    expect(byId(commands, 'tool:qr')?.action).toEqual({
      type: 'navigate',
      href: '/tools/qr/',
    });
  });

  it('uses the Vietnamese routes and labels in Vietnamese', () => {
    const commands = buildPaletteCommands(input({ locale: 'vi', dict: vi }));
    expect(byId(commands, 'nav:projects')?.action).toEqual({
      type: 'navigate',
      href: '/vi/#projects',
    });
    expect(byId(commands, 'mode:desktop')?.action).toEqual({
      type: 'navigate',
      href: '/vi/desktop/',
    });
    expect(byId(commands, 'mode:desktop')?.label).toBe(vi.palette.commands.enterDeveloperMode);
  });

  it('switches language to the same page in the other language', () => {
    const english = byId(
      buildPaletteCommands(input({ currentPath: '/projects/scrum/' })),
      'pref:language',
    )!;
    expect(english.action).toEqual({ type: 'switch-locale', href: '/vi/projects/scrum/' });
    const vietnamese = byId(
      buildPaletteCommands(input({ locale: 'vi', dict: vi, currentPath: '/vi/projects/scrum/' })),
      'pref:language',
    )!;
    expect(vietnamese.action).toEqual({ type: 'switch-locale', href: '/projects/scrum/' });
  });

  it('offers the three theme choices and a toggle', () => {
    const commands = buildPaletteCommands(input());
    expect(byId(commands, 'pref:theme-toggle')?.action).toEqual({ type: 'toggle-theme' });
    expect(byId(commands, 'pref:theme-light')?.action).toEqual({ type: 'theme', value: 'light' });
    expect(byId(commands, 'pref:theme-dark')?.action).toEqual({ type: 'theme', value: 'dark' });
    expect(byId(commands, 'pref:theme-system')?.action).toEqual({ type: 'theme', value: 'system' });
  });

  it('turns registered desktop apps into open-app commands with a page fallback', () => {
    const commands = buildPaletteCommands(
      input({
        apps: [
          {
            id: 'terminal',
            label: 'Terminal',
            keywords: 'shell zsh',
            fallbackHref: '/desktop/?app=terminal',
          },
        ],
      }),
    );
    expect(byId(commands, 'app:terminal')?.action).toEqual({
      type: 'open-app',
      appId: 'terminal',
      fallbackHref: '/desktop/?app=terminal',
    });
  });

  it('drops the static QR page command when the desktop QR app is registered', () => {
    const withApp = buildPaletteCommands(
      input({
        apps: [
          {
            id: 'qr',
            label: 'QR Generator',
            keywords: 'qr code',
            fallbackHref: '/desktop/?app=qr',
          },
        ],
      }),
    );
    expect(byId(withApp, 'tool:qr')).toBeUndefined();
    expect(byId(withApp, 'app:qr')?.action.type).toBe('open-app');
    expect(new Set(withApp.map((c) => c.id)).size).toBe(withApp.length);
  });

  it('never produces an unsafe external href', () => {
    for (const command of buildPaletteCommands(input())) {
      if (command.action.type === 'external') {
        expect(command.action.href).toMatch(/^https:\/\//);
      }
    }
  });

  // The icon name is a typed union and CommandPalette maps every member to a component, so the
  // compiler already guarantees it; only the group and label need a runtime check.
  it('gives every command a known group and a label', () => {
    for (const command of buildPaletteCommands(input())) {
      expect(GROUP_ORDER).toContain(command.group);
      expect(command.label.trim()).not.toBe('');
    }
  });
});

describe('groupCommands', () => {
  it('orders groups as navigation, projects, profiles, preferences and drops empty ones', () => {
    const grouped = groupCommands(buildPaletteCommands(input()));
    expect(grouped.map((group) => group.group)).toEqual([
      'navigation',
      'projects',
      'profiles',
      'preferences',
    ]);
    const onlyProjects = groupCommands(
      buildPaletteCommands(input()).filter((command) => command.group === 'projects'),
    );
    expect(onlyProjects.map((group) => group.group)).toEqual(['projects']);
  });

  describe('followInputOrder (used while searching)', () => {
    const make = (id: string, group: PaletteCommand['group']): PaletteCommand => ({
      id,
      group,
      label: id,
      keywords: '',
      icon: 'project',
      action: { type: 'navigate', href: '/' },
    });

    it('orders groups by their first appearance, so the best match is drawn first', () => {
      const ranked = [
        make('profile-1', 'profiles'),
        make('project-1', 'projects'),
        make('profile-2', 'profiles'),
        make('nav-1', 'navigation'),
      ];
      const grouped = groupCommands(ranked, { followInputOrder: true });
      expect(grouped.map((g) => g.group)).toEqual(['profiles', 'projects', 'navigation']);
    });

    it('keeps the incoming order inside each group', () => {
      const ranked = [
        make('p-a', 'projects'),
        make('n-a', 'navigation'),
        make('p-b', 'projects'),
        make('n-b', 'navigation'),
      ];
      const grouped = groupCommands(ranked, { followInputOrder: true });
      expect(grouped[0].commands.map((c) => c.id)).toEqual(['p-a', 'p-b']);
      expect(grouped[1].commands.map((c) => c.id)).toEqual(['n-a', 'n-b']);
    });

    it('drops empty groups and handles an empty list', () => {
      expect(groupCommands([], { followInputOrder: true })).toEqual([]);
      const grouped = groupCommands([make('x', 'preferences')], { followInputOrder: true });
      expect(grouped.map((g) => g.group)).toEqual(['preferences']);
    });

    it('leaves the default fixed group order unchanged', () => {
      const ranked = [make('profile-1', 'profiles'), make('nav-1', 'navigation')];
      expect(groupCommands(ranked).map((g) => g.group)).toEqual(['navigation', 'profiles']);
      expect(groupCommands(ranked, { followInputOrder: false }).map((g) => g.group)).toEqual([
        'navigation',
        'profiles',
      ]);
    });
  });

  it('keeps the incoming order within a group', () => {
    const commands = buildPaletteCommands(input());
    const projectIds = commands.filter((c) => c.group === 'projects').map((c) => c.id);
    const grouped = groupCommands(commands).find((group) => group.group === 'projects')!;
    expect(grouped.commands.map((c) => c.id)).toEqual(projectIds);
  });
});
