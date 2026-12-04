// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { HobbiesApp } from '../../../src/features/apps/HobbiesApp';
import type { DesktopHobbyItem } from '../../../src/features/desktop/types';
import { en } from '../../../src/i18n/en';

const openViewerMock = vi.fn();
vi.mock('../../../src/lib/image-viewer', () => ({
  openImageViewer: (...args: unknown[]) => openViewerMock(...args),
}));

afterEach(() => {
  cleanup();
  openViewerMock.mockReset();
});

const HOBBIES: DesktopHobbyItem[] = [
  {
    id: 'genshin',
    title: 'Genshin Impact',
    description: 'Open-world RPG.',
    image: {
      thumbSrc: '/genshin-thumb.webp',
      fullSrc: '/genshin-full.webp',
      alt: 'Genshin screenshot',
    },
  },
  {
    id: 'wuthering-waves',
    title: 'Wuthering Waves',
    description: 'Action RPG.',
  },
];

describe('HobbiesApp', () => {
  it('renders hobbies, opens image viewer on image click, and shows labelled anime placeholder', async () => {
    const user = userEvent.setup();
    render(
      <HobbiesApp
        hobbies={HOBBIES}
        strings={en.desktop.hobbiesApp}
        avatarPlaceholder={en.desktop.welcome.avatarPlaceholder}
      />,
    );

    expect(screen.getByText('Genshin Impact')).toBeVisible();
    expect(screen.getByText('Wuthering Waves')).toBeVisible();
    expect(screen.getByText(en.desktop.welcome.avatarPlaceholder)).toBeVisible();

    await user.click(screen.getByRole('button', { name: /Genshin Impact/i }));
    expect(openViewerMock).toHaveBeenCalledWith(
      {
        src: '/genshin-full.webp',
        alt: 'Genshin screenshot',
        title: 'Genshin Impact',
        caption: 'Open-world RPG.',
      },
      expect.any(HTMLElement),
    );
  });
});
