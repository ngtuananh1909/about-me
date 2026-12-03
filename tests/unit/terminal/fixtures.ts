import type { VfsContent } from '../../../src/features/terminal/vfs';
import { en } from '../../../src/i18n/en';
import { vi } from '../../../src/i18n/vi';

/** A small, fixed copy of the portfolio's content, so the terminal tests do not depend on the YAML. */
export function makeContent(locale: 'en' | 'vi' = 'en'): VfsContent {
  return {
    profile: {
      name: 'Nguyen Tuan Anh',
      nickname: 'Billy',
      roles: ['Software Engineer', 'Linux Enthusiast'],
      intro: 'I build practical software and Linux workflows.',
      education: 'Software engineering student at Ton Duc Thang University',
      email: 'mailto:nta1909k7@gmail.com',
      github: 'https://github.com/ngtuananh1909',
      leetcode: 'https://leetcode.com/u/ngtuananh1909/',
      setup: {
        os: 'Arch Linux',
        desktop: 'Hyprland',
        terminal: 'Kitty',
        shell: 'zsh / fish',
        editor: 'VS Code',
        dotfilesRepo: 'https://github.com/ngtuananh1909/My-Hyprland',
      },
    },
    projects: [
      {
        slug: 'finpilot',
        title: 'FinPilot',
        summary: 'Personal-finance decision assistant for students.',
        kindLabel: 'Web app',
        statusLabel: undefined,
        stack: ['Next.js', 'Supabase', 'TypeScript'],
        repo: 'https://github.com/ngtuananh1909/FinPilot',
        sample: false,
      },
      {
        slug: 'scrum',
        title: 'Scrum',
        summary: 'A game about Scrum.',
        kindLabel: 'Web app',
        stack: ['Zustand'],
        sample: false,
      },
      {
        slug: 'smart5',
        title: 'Smart5',
        summary: 'Sample content for a private project.',
        kindLabel: 'Research',
        statusLabel: 'In development',
        stack: [],
        sample: true,
      },
    ],
    skills: [
      {
        id: 'languages',
        title: 'Programming languages',
        description: 'Languages used in projects.',
        skills: ['TypeScript', 'Python', 'C++'],
      },
      {
        id: 'systems-devops',
        title: 'Systems and DevOps',
        description: 'Linux and tooling.',
        skills: ['Linux', 'Docker'],
      },
    ],
    achievements: [
      { id: 'olympic', title: 'Olympic bronze', caption: 'Informatics, 2024', year: '2024' },
      { id: 'hackathon', title: 'Hackathon', caption: 'A hackathon entry' },
    ],
    text: (locale === 'vi' ? vi : en).desktop.terminal,
  };
}
