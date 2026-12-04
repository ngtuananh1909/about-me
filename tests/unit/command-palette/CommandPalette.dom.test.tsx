// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CommandPalette } from '../../../src/features/command-palette/CommandPalette';
import {
  buildPaletteCommands,
  type PaletteCommand,
} from '../../../src/features/command-palette/commands';
import { en } from '../../../src/i18n/en';
import { vi as viDict } from '../../../src/i18n/vi';

const projects = [
  {
    slug: 'finpilot',
    title: 'FinPilot',
    summary: 'Finance assistant.',
    stack: ['Next.js'],
    sample: false,
  },
  {
    slug: 'scrum',
    title: 'Scrum',
    summary: 'A game about Scrum.',
    stack: ['Zustand'],
    sample: false,
  },
];
const links = { github: 'https://github.com/ngtuananh1909' };

function commandsFor(locale: 'en' | 'vi' = 'en'): PaletteCommand[] {
  return buildPaletteCommands({
    locale,
    dict: locale === 'en' ? en : viDict,
    projects,
    links,
    apps: [],
    currentPath: locale === 'en' ? '/' : '/vi/',
  });
}

function setup(options: { locale?: 'en' | 'vi'; commands?: PaletteCommand[] } = {}) {
  const locale = options.locale ?? 'en';
  const dict = locale === 'en' ? en : viDict;
  const onRun = vi.fn();
  const onClose = vi.fn();
  const user = userEvent.setup();
  render(
    <CommandPalette
      commands={options.commands ?? commandsFor(locale)}
      strings={dict.palette}
      onRun={onRun}
      onClose={onClose}
    />,
  );
  return { user, onRun, onClose, input: screen.getByRole<HTMLInputElement>('combobox') };
}

const options = () => screen.getAllByRole('option');
const activeOption = () =>
  options().find((option) => option.getAttribute('aria-selected') === 'true');

afterEach(() => {
  cleanup();
  document.documentElement.style.overflow = '';
});

describe('structure and ARIA', () => {
  it('is a labelled modal dialog containing a combobox bound to a listbox', () => {
    const { input } = setup();
    const dialog = screen.getByRole('dialog', { name: 'Command palette' });
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(within(dialog).getByRole('combobox')).toBe(input);
    expect(input).toHaveAttribute('aria-expanded', 'true');
    expect(input).toHaveAttribute('aria-autocomplete', 'list');
    const listbox = screen.getByRole('listbox');
    expect(input.getAttribute('aria-controls')).toBe(listbox.id);
    expect(input).toHaveAccessibleName('Search commands, projects and pages');
  });

  it('focuses the input as soon as it opens', () => {
    const { input } = setup();
    expect(input).toHaveFocus();
  });

  it('shows the groups in order with labelled headings', () => {
    setup();
    const groups = screen.getAllByRole('group');
    const names = groups.map((group) => group.getAttribute('aria-labelledby'));
    for (const id of names) expect(document.getElementById(id!)).not.toBeNull();
    const headings = groups.map(
      (group) => document.getElementById(group.getAttribute('aria-labelledby')!)!.textContent,
    );
    expect(headings).toEqual(['Navigation & Mode', 'Projects', 'Profiles', 'Preferences']);
  });

  it('marks the first option active and points aria-activedescendant at it', () => {
    const { input } = setup();
    const first = options()[0];
    expect(first).toHaveAttribute('aria-selected', 'true');
    expect(input).toHaveAttribute('aria-activedescendant', first.id);
    expect(options().filter((o) => o.getAttribute('aria-selected') === 'true')).toHaveLength(1);
  });

  it('gives every option a unique id', () => {
    setup();
    const ids = options().map((option) => option.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('lists the commands with their hint badges', () => {
    setup();
    const finpilot = options().find((option) => option.textContent?.includes('FinPilot'))!;
    expect(finpilot).toHaveTextContent('Case study');
  });

  it('shows keyboard hints in the footer', () => {
    setup();
    expect(screen.getByText(/↑↓ Navigate/)).toBeInTheDocument();
    expect(screen.getByText(/↵ Select/)).toBeInTheDocument();
    expect(screen.getByText(/Esc Close/)).toBeInTheDocument();
  });
});

describe('keyboard', () => {
  it('moves the active option with the arrow keys and wraps around', async () => {
    const { user, input } = setup();
    const all = options();
    await user.keyboard('{ArrowDown}');
    expect(activeOption()).toBe(all[1]);
    expect(input).toHaveAttribute('aria-activedescendant', all[1].id);
    await user.keyboard('{ArrowUp}{ArrowUp}');
    expect(activeOption()).toBe(all[all.length - 1]);
    await user.keyboard('{ArrowDown}');
    expect(activeOption()).toBe(all[0]);
  });

  it('jumps to the first and last option with Home and End', async () => {
    const { user } = setup();
    const all = options();
    await user.keyboard('{End}');
    expect(activeOption()).toBe(all[all.length - 1]);
    await user.keyboard('{Home}');
    expect(activeOption()).toBe(all[0]);
  });

  it('Home and End move between results and leave the text caret where it was', async () => {
    const { user, input } = setup();
    await user.type(input, 'pro');
    expect(options().length).toBeGreaterThan(1);
    const all = options();
    expect(input.selectionStart).toBe(3);
    await user.keyboard('{End}');
    expect(activeOption()).toBe(all[all.length - 1]);
    await user.keyboard('{Home}');
    expect(activeOption()).toBe(all[0]);
    // Without preventDefault, Home would move the caret to the start of the text.
    expect(input.selectionStart).toBe(3);
    expect(input).toHaveValue('pro');
  });

  it('runs the active command on Enter', async () => {
    const { user, onRun } = setup();
    await user.keyboard('{ArrowDown}{Enter}');
    expect(onRun).toHaveBeenCalledTimes(1);
    expect(onRun.mock.calls[0][0].id).toBe(commandsFor()[1].id);
  });

  it('closes on Escape', async () => {
    const { user, onClose } = setup();
    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('keeps focus inside the dialog on Tab and Shift+Tab', async () => {
    const { user, input } = setup();
    await user.tab();
    expect(input).toHaveFocus();
    await user.tab({ shift: true });
    expect(input).toHaveFocus();
  });
});

describe('mouse', () => {
  it('runs a command when it is clicked', async () => {
    const { user, onRun } = setup();
    const target = options().find((option) => option.textContent?.includes('Scrum'))!;
    await user.click(target);
    expect(onRun).toHaveBeenCalledTimes(1);
    expect(onRun.mock.calls[0][0].id).toBe('project:scrum');
  });

  it('moves the highlight on hover without running anything', async () => {
    const { user, onRun } = setup();
    const target = options()[3];
    await user.hover(target);
    expect(activeOption()).toBe(target);
    expect(onRun).not.toHaveBeenCalled();
  });

  it('closes when the backdrop is clicked but not when the dialog is', async () => {
    const { user, onClose } = setup();
    await user.click(screen.getByRole('dialog'));
    expect(onClose).not.toHaveBeenCalled();
    await user.click(screen.getByTestId('palette-backdrop'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe('filtering', () => {
  it('narrows the list and hides groups with no match', async () => {
    const { user, input } = setup();
    await user.type(input, 'scrum');
    expect(options().map((o) => o.textContent)).toEqual([expect.stringContaining('Scrum')]);
    expect(screen.getAllByRole('group')).toHaveLength(1);
  });

  it('resets the highlight to the first result when the query changes', async () => {
    const { user, input } = setup();
    await user.keyboard('{ArrowDown}{ArrowDown}');
    await user.type(input, 'o');
    expect(activeOption()).toBe(options()[0]);
  });

  // Review 1, M-2. A Telex or VNI syllable that is still being composed is committed with Enter or
  // cancelled with Escape. Those keys belong to the input method, not to the palette.
  it('leaves Enter, Escape and the arrows to the input method while composing', () => {
    const { input, onRun, onClose } = setup();
    for (const key of ['Enter', 'Escape', 'ArrowDown', 'ArrowUp']) {
      fireEvent.keyDown(input, { key, isComposing: true });
    }
    fireEvent.keyDown(input, { key: 'Enter', keyCode: 229 });
    expect(onRun).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
    expect(activeOption()).toBe(options()[0]);
  });

  it('handles Enter and Escape normally once composition has ended', () => {
    const { input, onRun, onClose } = setup();
    fireEvent.keyDown(input, { key: 'Enter', isComposing: false });
    expect(onRun).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(input, { key: 'Escape', isComposing: false });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('shows an empty state and does nothing on Enter when nothing matches', async () => {
    const { user, input, onRun } = setup();
    await user.type(input, 'zzzz');
    expect(screen.getByText('No commands found for your query.')).toBeInTheDocument();
    expect(screen.queryAllByRole('option')).toHaveLength(0);
    expect(input).not.toHaveAttribute('aria-activedescendant');
    await user.keyboard('{Enter}');
    expect(onRun).not.toHaveBeenCalled();
  });

  it('drops the empty listbox, and the combobox says it is collapsed, when nothing matches', async () => {
    // axe: a listbox must own options, so an empty one is invalid. Found by the palette a11y e2e.
    const { user, input } = setup();
    await user.type(input, 'zzzz');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(input).toHaveAttribute('aria-expanded', 'false');
    expect(input).not.toHaveAttribute('aria-controls');
    await user.clear(input);
    expect(screen.getByRole('listbox')).toBeInTheDocument();
    expect(input).toHaveAttribute('aria-expanded', 'true');
  });

  it('announces the number of results politely', async () => {
    const { user, input } = setup();
    const status = screen.getByRole('status');
    expect(status).toHaveAttribute('aria-live', 'polite');
    await user.type(input, 'scrum');
    expect(status).toHaveTextContent('1 result');
    await user.clear(input);
    expect(status.textContent).toMatch(/\d+ results/);
  });

  it('matches Vietnamese typed without accents (review focus)', async () => {
    const { user, input } = setup({ locale: 'vi' });
    await user.type(input, 'chuyen sang');
    const labels = options().map((option) => option.textContent ?? '');
    expect(labels).toHaveLength(1);
    expect(labels[0]).toContain('Chuyển sang tiếng Anh');
  });

  it('matches accented Vietnamese typed with accents', async () => {
    const { user, input } = setup({ locale: 'vi' });
    await user.type(input, 'Đổi giao diện');
    expect(
      options()
        .map((o) => o.textContent)
        .join(' '),
    ).toContain('Đổi giao diện sáng / tối');
  });

  it('puts the best match first even when it belongs to a later group', async () => {
    const commands = buildPaletteCommands({
      locale: 'en',
      dict: en,
      projects: [
        {
          slug: 'tool-check-tkb',
          title: 'Tool-Check-TKB',
          summary: 'Syncs a schedule.',
          stack: ['Python', 'GitHub Actions'],
          sample: false,
        },
      ],
      links,
      apps: [],
      currentPath: '/',
    });
    const user = userEvent.setup();
    const onRun = vi.fn();
    render(
      <CommandPalette commands={commands} strings={en.palette} onRun={onRun} onClose={vi.fn()} />,
    );
    // Empty query: the fixed group order puts Navigation before Profiles.
    const headingsBefore = screen
      .getAllByRole('group')
      .map((group) => document.getElementById(group.getAttribute('aria-labelledby')!)!.textContent);
    expect(headingsBefore).toEqual(['Navigation & Mode', 'Projects', 'Profiles', 'Preferences']);

    await user.type(screen.getByRole('combobox'), 'github');
    // "Open GitHub profile" is the label match; the project only matches through its stack.
    expect(options()[0]).toHaveTextContent('Open GitHub profile');
    expect(activeOption()).toBe(options()[0]);
    await user.keyboard('{Enter}');
    expect(onRun.mock.calls[0][0].id).toBe('link:github');
  });

  it('does not match inside words ("um" must not find Scrum)', async () => {
    const { user, input } = setup();
    await user.type(input, 'um');
    expect(screen.queryAllByRole('option')).toHaveLength(0);
  });

  it('treats regular-expression characters as plain text', async () => {
    const { user, input } = setup();
    // userEvent.type reads "[" as the start of a key name, so paste the literal text instead.
    await user.click(input);
    await user.paste('(.*[');
    expect(screen.queryAllByRole('option')).toHaveLength(0);
    expect(screen.getByText('No commands found for your query.')).toBeInTheDocument();
  });
});

describe('page behaviour', () => {
  it('stops the page behind from scrolling while open and restores it on close', () => {
    const { unmount } = render(
      <CommandPalette
        commands={commandsFor()}
        strings={en.palette}
        onRun={vi.fn()}
        onClose={vi.fn()}
      />,
    );
    expect(document.documentElement.style.overflow).toBe('hidden');
    unmount();
    expect(document.documentElement.style.overflow).toBe('');
  });

  it('renders text, never markup, from command labels', () => {
    const hostile: PaletteCommand = {
      id: 'x',
      group: 'projects',
      label: '<img src=x onerror=alert(1)>',
      keywords: '',
      icon: 'project',
      action: { type: 'navigate', href: '/' },
    };
    setup({ commands: [hostile] });
    expect(document.querySelector('img')).toBeNull();
    expect(options()[0]).toHaveTextContent('<img src=x onerror=alert(1)>');
  });
});
