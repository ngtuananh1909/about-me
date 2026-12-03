// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { SetupApp } from '../../../src/features/apps/SetupApp';
import type { DesktopSetupInfo } from '../../../src/features/desktop/types';
import { en } from '../../../src/i18n/en';

afterEach(() => cleanup());

const BASE_SETUP: DesktopSetupInfo = {
  os: 'Arch Linux',
  desktop: 'Hyprland',
  terminal: 'Kitty',
  shell: 'zsh / fish',
  editor: 'VS Code',
  dotfilesRepo: 'https://github.com/ngtuananh1909/My-Hyprland',
};

describe('SetupApp', () => {
  it('shows verified setup, dotfiles link, labelled screenshot placeholder, and hides absent hardware', () => {
    render(<SetupApp setup={BASE_SETUP} strings={en.desktop.setupApp} />);

    expect(screen.getByText('Arch Linux')).toBeVisible();
    expect(screen.getByText('Hyprland')).toBeVisible();
    expect(screen.getByText('Kitty')).toBeVisible();
    expect(screen.getByText('zsh / fish')).toBeVisible();
    expect(screen.getByText('VS Code')).toBeVisible();
    expect(screen.getByRole('link', { name: /My-Hyprland/i })).toHaveAttribute(
      'href',
      BASE_SETUP.dotfilesRepo,
    );
    expect(screen.getByText(en.desktop.setupApp.screenshotPlaceholder)).toBeVisible();
    expect(screen.queryByText(en.desktop.setupApp.hardware)).not.toBeInTheDocument();
  });

  it('shows hardware and screenshot when provided', () => {
    render(
      <SetupApp
        setup={{
          ...BASE_SETUP,
          hardware: { cpu: 'Ryzen 7', memory: '16 GB' },
          screenshot: { src: '/setup.webp', alt: 'Hyprland desktop screenshot' },
        }}
        strings={en.desktop.setupApp}
      />,
    );

    expect(screen.getByText('Ryzen 7 · 16 GB')).toBeVisible();
    expect(screen.getByRole('img', { name: 'Hyprland desktop screenshot' })).toBeVisible();
  });
});
