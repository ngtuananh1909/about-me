import type { ImageMetadata } from 'astro';
import type { FEATURED_SIZES, PROJECT_CONTEXTS, PROJECT_KINDS, PROJECT_STATUSES } from './schemas';

export type ProjectKind = (typeof PROJECT_KINDS)[number];
export type ProjectContext = (typeof PROJECT_CONTEXTS)[number];
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];
export type FeaturedSize = (typeof FEATURED_SIZES)[number];

/** A project resolved for one language, ready for cards and lists. */
export interface ProjectView {
  slug: string;
  title: string;
  summary: string;
  kind: ProjectKind;
  context?: ProjectContext;
  status?: ProjectStatus;
  /** True for mock content standing in for a private project. The UI labels it. */
  sample: boolean;
  stack: string[];
  links: { repo?: string; demo?: string };
  featured?: { order: number; size: FeaturedSize };
  cover?: ImageMetadata;
  coverAlt?: string;
  /** Display period such as "11/2026 – 05/2027" or "07/2025 – Present". */
  period?: string;
  /** ISO date (YYYY-MM-DD) of the last meaningful change, used for "current focus". */
  updatedAt?: string;
}

/** The full case study. Empty sections are normalised so views can test `.length` or truthiness. */
export interface ProjectDetailView extends ProjectView {
  problem?: string;
  contribution?: string;
  approach: string[];
  architecture?: string;
  decisions: string[];
  results: string[];
  /** Up to two projects worth reading next; empty when nothing is genuinely related. */
  related: ProjectView[];
}

export interface SkillCategoryView {
  id: string;
  title: string;
  description: string;
  skills: string[];
  evidence: ProjectView[];
}

export interface ExperienceView {
  id: string;
  name: string;
  role: string;
  period: string;
  summary: string;
  stack: string[];
  repos: string[];
}

export interface AchievementView {
  id: string;
  title: string;
  caption: string;
  year?: string;
  image: ImageMetadata;
  alt: string;
  verification: 'verified' | 'existing' | 'placeholder';
}

export interface HobbyView {
  id: string;
  title: string;
  description: string;
  image?: ImageMetadata;
  alt?: string;
}

export interface ProfileView {
  name: string;
  nickname: string;
  roles: string[];
  intro: string;
  education: string;
  portrait: ImageMetadata;
  portraitAlt: string;
  animeAvatar?: ImageMetadata;
  animeAvatarAlt?: string;
  githubLogin: string;
  codeforcesHandle?: string;
  links: {
    github: string;
    email: string;
    leetcode?: string;
    discord?: string;
    facebook?: string;
    gravatar?: string;
    kofi?: string;
    linkedin?: string;
    codeforces?: string;
    resume?: string;
  };
  setup: {
    os: string;
    desktop: string;
    terminal: string;
    shell: string;
    editor: string;
    dotfilesRepo: string;
    dotfilesProject: string;
    hardware?: { cpu?: string; memory?: string; gpu?: string };
    screenshot?: ImageMetadata;
    screenshotAlt?: string;
  };
  currentFocus?: string;
}
