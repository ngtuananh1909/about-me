// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { ProjectsApp } from '../../../src/features/apps/ProjectsApp';
import type { DesktopProjectItem } from '../../../src/features/desktop/types';
import { en } from '../../../src/i18n/en';

afterEach(() => cleanup());

const PROJECTS: DesktopProjectItem[] = [
  {
    slug: 'finpilot',
    title: 'FinPilot',
    summary: 'Personal-finance decision assistant for students.',
    kind: 'web-app',
    kindLabel: 'Web app',
    stack: ['Next.js', 'TypeScript'],
    repo: 'https://github.com/ngtuananh1909/FinPilot',
    sample: false,
    featured: true,
    href: '/projects/finpilot/',
  },
  {
    slug: 'smart5',
    title: 'Smart5',
    summary: 'Sample content for a private project.',
    kind: 'research',
    kindLabel: 'Research',
    statusLabel: 'In development',
    stack: [],
    sample: true,
    featured: false,
    href: '/projects/smart5/',
  },
];

describe('ProjectsApp', () => {
  it('renders projects, marks sample content, and filters by text and kind', async () => {
    const user = userEvent.setup();
    render(<ProjectsApp projects={PROJECTS} strings={en.desktop.projectsApp} allLabel="All" />);

    expect(screen.getByText('FinPilot')).toBeVisible();
    expect(screen.getByText('Smart5')).toBeVisible();
    const sampleBadge = screen.getByText('Sample content');
    expect(sampleBadge).toBeVisible();
    expect(sampleBadge.className).toContain('text-on-surface');
    expect(sampleBadge.className).not.toContain('text-warning');

    await user.click(screen.getByRole('button', { name: 'Research' }));
    expect(screen.queryByText('FinPilot')).not.toBeInTheDocument();
    expect(screen.getByText('Smart5')).toBeVisible();

    await user.click(screen.getByRole('button', { name: 'All' }));
    await user.type(screen.getByRole('searchbox'), 'fin');
    expect(screen.getByText('FinPilot')).toBeVisible();
    expect(screen.queryByText('Smart5')).not.toBeInTheDocument();

    await user.type(screen.getByRole('searchbox'), 'zzz');
    expect(screen.getByText(en.desktop.projectsApp.empty)).toBeVisible();
  });
});
