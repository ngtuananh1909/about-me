import { z } from 'astro/zod';
import { describe, expect, it } from 'vitest';
import {
  createAchievementSchema,
  createProfileSchema,
  createProjectSchema,
  experienceSchema,
  safeUrl,
} from '../../../src/lib/content/schemas';

const imageStub = () => z.string().min(1);
const projectSchema = createProjectSchema(imageStub);
const profileSchema = createProfileSchema(imageStub);
const achievementSchema = createAchievementSchema(imageStub);

const validProject = {
  title: 'Example',
  summary: { en: 'English summary', vi: 'Tóm tắt tiếng Việt' },
  kind: 'web-app',
  sources: ['unit test'],
};

describe('project schema', () => {
  it('accepts a minimal project and fills defaults', () => {
    const parsed = projectSchema.parse(validProject);
    expect(parsed.stack).toEqual([]);
    expect(parsed.links).toEqual({});
    expect(parsed.sample).toBe(false);
  });

  it.each([
    ['an http: demo link', { links: { demo: 'http://example.com' } }],
    ['a javascript: repo link', { links: { repo: 'javascript:alert(1)' } }],
    ['an unknown link key', { links: { repo: 'https://github.com/a/b', phone: '123' } }],
    ['a blank Vietnamese summary', { summary: { en: 'ok', vi: '   ' } }],
    ['an unknown kind', { kind: 'blockchain' }],
    ['a missing sources list', { sources: [] }],
    ['featured order 0', { featured: { order: 0, size: 'feature' } }],
    ['an unknown featured size', { featured: { order: 1, size: 'huge' } }],
  ])('rejects %s', (_label, override) => {
    expect(projectSchema.safeParse({ ...validProject, ...override }).success).toBe(false);
  });

  it('rejects misspelled or unknown fields so content typos fail the build', () => {
    expect(projectSchema.safeParse({ ...validProject, sumary: 'typo' }).success).toBe(false);
    expect(
      experienceSchema.safeParse({
        order: 1,
        name: 'SWT-TB',
        role: { en: 'Dev', vi: 'Dev' },
        period: '2026',
        type: 'university-team-project',
        summary: { en: 'Text', vi: 'Văn bản' },
        stack: ['TypeScript'],
        verification: 'existing',
        sources: ['unit test'],
        employer: 'Acme',
      }).success,
    ).toBe(false);
  });

  it('accepts optional case-study sections only when both languages are present', () => {
    const withProblem = {
      ...validProject,
      problem: { en: 'A problem', vi: 'Một vấn đề' },
      approach: { en: ['Step'], vi: ['Bước'] },
    };
    expect(projectSchema.safeParse(withProblem).success).toBe(true);
    expect(
      projectSchema.safeParse({ ...validProject, problem: { en: 'only English' } }).success,
    ).toBe(false);
  });
});

const validProfile = {
  name: 'Nguyen Tuan Anh',
  nickname: 'Billy',
  roles: { en: ['Software Engineer'], vi: ['Kỹ sư phần mềm'] },
  intro: { en: 'Intro', vi: 'Giới thiệu' },
  education: { en: 'TDTU', vi: 'TDTU' },
  portrait: '../assets/profile/portrait.jpg',
  portraitAlt: { en: 'Portrait', vi: 'Ảnh chân dung' },
  links: { github: 'https://github.com/ngtuananh1909', email: 'mailto:nta1909k7@gmail.com' },
  githubLogin: 'ngtuananh1909',
  setup: {
    os: 'Arch Linux',
    desktop: 'Hyprland',
    terminal: 'Kitty',
    shell: 'zsh',
    editor: 'VS Code',
    dotfilesRepo: 'https://github.com/ngtuananh1909/My-Hyprland',
    dotfilesProject: 'my-hyprland',
  },
  sources: ['unit test'],
};

describe('profile schema', () => {
  it('accepts a valid profile without a Codeforces handle', () => {
    const parsed = profileSchema.parse(validProfile);
    expect(parsed.codeforcesHandle).toBeUndefined();
  });

  it('rejects any phone field so the number can never be published by accident', () => {
    expect(profileSchema.safeParse({ ...validProfile, phone: '+84 000 000 000' }).success).toBe(
      false,
    );
    expect(
      profileSchema.safeParse({
        ...validProfile,
        links: { ...validProfile.links, phone: 'tel:+84000000000' },
      }).success,
    ).toBe(false);
  });

  it('accepts the optional fields CONTENT-TODO.md tells the owner to add', () => {
    const extended = {
      ...validProfile,
      codeforcesHandle: 'my_handle',
      links: { ...validProfile.links, codeforces: 'https://codeforces.com/profile/my_handle' },
      animeAvatar: '../assets/profile/anime-avatar.png',
      animeAvatarAlt: { en: 'Anime avatar', vi: 'Ảnh đại diện anime' },
      currentFocus: { en: 'Learning X', vi: 'Đang học X' },
      setup: {
        ...validProfile.setup,
        hardware: { cpu: 'Intel Core i7-12650H', memory: '16 GB' },
        screenshot: '../assets/setup/desktop.png',
        screenshotAlt: { en: 'My desktop', vi: 'Màn hình desktop của mình' },
      },
    };
    const result = profileSchema.safeParse(extended);
    expect(result.success, result.success ? '' : JSON.stringify(result.error.issues)).toBe(true);
  });

  it('requires alt text whenever an image is supplied', () => {
    expect(
      profileSchema.safeParse({ ...validProfile, animeAvatar: '../assets/profile/a.png' }).success,
    ).toBe(false);
  });

  it('rejects a resume path outside /assets/resume/', () => {
    const links = { ...validProfile.links, resume: '/etc/passwd' };
    expect(profileSchema.safeParse({ ...validProfile, links }).success).toBe(false);
  });
});

describe('experience schema', () => {
  it('only allows university team projects, never employment', () => {
    const base = {
      order: 1,
      name: 'SWT-TB',
      role: { en: 'Full-Stack Developer', vi: 'Lập trình viên Full-Stack' },
      period: '2026',
      summary: { en: 'Text', vi: 'Văn bản' },
      stack: ['TypeScript'],
      verification: 'existing',
      sources: ['unit test'],
    };
    expect(experienceSchema.safeParse({ ...base, type: 'university-team-project' }).success).toBe(
      true,
    );
    expect(experienceSchema.safeParse({ ...base, type: 'employment' }).success).toBe(false);
  });
});

describe('achievement schema', () => {
  it('requires alt text in both languages', () => {
    const base = {
      order: 1,
      title: { en: 'Bronze medal', vi: 'Huy chương đồng' },
      caption: { en: 'Caption', vi: 'Chú thích' },
      image: '../assets/achievements/a.png',
      verification: 'verified',
      sources: ['unit test'],
    };
    expect(achievementSchema.safeParse({ ...base, alt: { en: 'Alt', vi: 'Mô tả' } }).success).toBe(
      true,
    );
    expect(achievementSchema.safeParse({ ...base, alt: { en: 'Alt' } }).success).toBe(false);
  });
});

describe('safeUrl', () => {
  it('accepts https and mailto only', () => {
    expect(safeUrl.safeParse('https://example.com').success).toBe(true);
    expect(safeUrl.safeParse('mailto:a@b.co').success).toBe(true);
    expect(safeUrl.safeParse('http://example.com').success).toBe(false);
  });
});
