import { z } from 'astro/zod';
import { isSafeExternalUrl } from '../url';

/**
 * Schema factories for src/content. They take Astro's `image()` helper as a parameter so unit tests
 * can pass a stub and parse the YAML files without the Astro runtime.
 */

const nonEmpty = z.string().trim().min(1);

export const safeUrl = z.string().refine(isSafeExternalUrl, {
  error: 'must be an https: or mailto: URL',
});

export const localizedText = z.object({ en: nonEmpty, vi: nonEmpty });
export const localizedList = z.object({
  en: z.array(nonEmpty),
  vi: z.array(nonEmpty),
});

/** Where a fact came from, kept for auditing. Never rendered. */
const sources = z.array(nonEmpty).min(1);

/** How well a fact is backed. Mirrors the content classification in CONTENT-TODO.md. */
export const verification = z.enum(['verified', 'existing', 'placeholder']);

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, { error: 'use YYYY-MM-DD' });

export const PROJECT_KINDS = ['web-app', 'automation', 'linux', 'research'] as const;
export const PROJECT_CONTEXTS = ['personal', 'team', 'competition', 'academic'] as const;
export const PROJECT_STATUSES = ['live', 'in-development', 'archived'] as const;
export const FEATURED_SIZES = ['feature', 'medium', 'compact'] as const;

export function createProjectSchema<Image extends z.ZodType>(image: () => Image) {
  return z
    .object({
      title: nonEmpty,
      summary: localizedText,
      kind: z.enum(PROJECT_KINDS),
      context: z.enum(PROJECT_CONTEXTS).optional(),
      status: z.enum(PROJECT_STATUSES).optional(),
      /** True when the text is mock content standing in for a private project. */
      sample: z.boolean().default(false),
      stack: z.array(nonEmpty).default([]),
      links: z.object({ repo: safeUrl.optional(), demo: safeUrl.optional() }).strict().default({}),
      featured: z
        .object({ order: z.number().int().min(1), size: z.enum(FEATURED_SIZES) })
        .optional(),
      cover: image().optional(),
      coverAlt: localizedText.optional(),
      problem: localizedText.optional(),
      contribution: localizedText.optional(),
      approach: localizedList.optional(),
      architecture: localizedText.optional(),
      decisions: localizedList.optional(),
      results: localizedList.optional(),
      period: localizedText.optional(),
      updatedAt: isoDate.optional(),
      sources,
    })
    .strict();
}

export const profileLinksSchema = z
  .object({
    github: safeUrl,
    email: safeUrl,
    leetcode: safeUrl.optional(),
    discord: safeUrl.optional(),
    facebook: safeUrl.optional(),
    gravatar: safeUrl.optional(),
    kofi: safeUrl.optional(),
    linkedin: safeUrl.optional(),
    codeforces: safeUrl.optional(),
    resume: z.string().startsWith('/assets/resume/').optional(),
  })
  .strict();

export function createProfileSchema<Image extends z.ZodType>(image: () => Image) {
  return z
    .object({
      name: nonEmpty,
      nickname: nonEmpty,
      roles: localizedList,
      intro: localizedText,
      education: localizedText,
      portrait: image(),
      portraitAlt: localizedText,
      /** Optional anime avatar for the Welcome window and mobile launcher. */
      animeAvatar: image().optional(),
      animeAvatarAlt: localizedText.optional(),
      links: profileLinksSchema,
      /** Codeforces handle. Absent until the owner provides a valid one. */
      codeforcesHandle: nonEmpty.optional(),
      githubLogin: nonEmpty,
      setup: z
        .object({
          os: nonEmpty,
          desktop: nonEmpty,
          terminal: nonEmpty,
          shell: nonEmpty,
          editor: nonEmpty,
          dotfilesRepo: safeUrl,
          dotfilesProject: nonEmpty,
          /** Shown in My Setup only when the owner adds it. */
          hardware: z
            .object({
              cpu: nonEmpty.optional(),
              memory: nonEmpty.optional(),
              gpu: nonEmpty.optional(),
            })
            .strict()
            .optional(),
          screenshot: image().optional(),
          screenshotAlt: localizedText.optional(),
        })
        .strict(),
      currentFocus: localizedText.optional(),
      sources,
    })
    .strict()
    .refine((profile) => !profile.animeAvatar || profile.animeAvatarAlt, {
      error: 'animeAvatar needs animeAvatarAlt',
      path: ['animeAvatarAlt'],
    })
    .refine((profile) => !profile.setup.screenshot || profile.setup.screenshotAlt, {
      error: 'setup.screenshot needs setup.screenshotAlt',
      path: ['setup', 'screenshotAlt'],
    });
}

export const skillCategorySchema = z
  .object({
    order: z.number().int().min(1),
    title: localizedText,
    description: localizedText,
    skills: z.array(nonEmpty).min(1),
    /** Project slugs that demonstrate this category. */
    evidence: z.array(nonEmpty).default([]),
    sources,
  })
  .strict();

export const experienceSchema = z
  .object({
    order: z.number().int().min(1),
    name: nonEmpty,
    role: localizedText,
    period: nonEmpty,
    /** Team projects are never presented as employment. */
    type: z.literal('university-team-project'),
    summary: localizedText,
    stack: z.array(nonEmpty).min(1),
    repos: z.array(nonEmpty).default([]),
    verification,
    sources,
  })
  .strict();

export function createAchievementSchema<Image extends z.ZodType>(image: () => Image) {
  return z
    .object({
      order: z.number().int().min(1),
      title: localizedText,
      caption: localizedText,
      year: nonEmpty.optional(),
      image: image(),
      alt: localizedText,
      verification,
      sources,
    })
    .strict();
}

export function createHobbySchema<Image extends z.ZodType>(image: () => Image) {
  return z
    .object({
      order: z.number().int().min(1),
      kind: z.enum(['game']),
      title: nonEmpty,
      description: localizedText,
      image: image().optional(),
      alt: localizedText.optional(),
      verification,
      sources,
    })
    .strict();
}
