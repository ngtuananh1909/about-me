import type { ImageMetadata } from 'astro';
import type { z } from 'astro/zod';
import type { Locale } from '../../i18n/locales';
import type { createProjectSchema } from './schemas';
import type { ProjectDetailView, ProjectView } from './types';

/** Parsed project data as produced by the content collection schema. */
export type ProjectData = z.output<
  ReturnType<typeof createProjectSchema<z.ZodType<ImageMetadata>>>
>;

export function toProjectView(slug: string, data: ProjectData, locale: Locale): ProjectView {
  return {
    slug,
    title: data.title,
    summary: data.summary[locale],
    kind: data.kind,
    context: data.context,
    status: data.status,
    sample: data.sample,
    stack: [...data.stack],
    links: { ...data.links },
    featured: data.featured ? { ...data.featured } : undefined,
    cover: data.cover,
    coverAlt: data.cover && data.coverAlt ? data.coverAlt[locale] : undefined,
    period: data.period?.[locale],
    updatedAt: data.updatedAt,
  };
}

export function toProjectDetailView(
  slug: string,
  data: ProjectData,
  locale: Locale,
  related: ProjectView[] = [],
): ProjectDetailView {
  return {
    ...toProjectView(slug, data, locale),
    problem: data.problem?.[locale],
    contribution: data.contribution?.[locale],
    approach: [...(data.approach?.[locale] ?? [])],
    architecture: data.architecture?.[locale],
    decisions: [...(data.decisions?.[locale] ?? [])],
    results: [...(data.results?.[locale] ?? [])],
    related: [...related],
  };
}

/** Featured projects first, by order; everything else alphabetically by title. */
export function sortProjectViews<T extends ProjectView>(projects: readonly T[]): T[] {
  return [...projects].sort((a, b) => {
    if (a.featured && b.featured) return a.featured.order - b.featured.order;
    if (a.featured) return -1;
    if (b.featured) return 1;
    return a.title.localeCompare(b.title, 'en', { sensitivity: 'base' });
  });
}
