export interface RelatableProject {
  slug: string;
  title: string;
  kind: string;
  stack: readonly string[];
  featured?: { order: number };
}

const normalizeTech = (name: string): string => name.trim().toLowerCase();

function sharedTechnologies(a: RelatableProject, b: RelatableProject): number {
  const mine = new Set(a.stack.map(normalizeTech));
  const theirs = new Set(b.stack.map(normalizeTech));
  return [...theirs].filter((name) => mine.has(name)).length;
}

/**
 * Projects worth reading next: same kind first, then the most shared technologies, then featured
 * order and title so the result never depends on input order. A project qualifies only if it
 * shares a kind or at least one technology, so unrelated work is never presented as related.
 */
export function getRelatedProjects<T extends RelatableProject>(
  all: readonly T[],
  slug: string,
  max = 2,
): T[] {
  const target = all.find((project) => project.slug === slug);
  if (!target || max <= 0) return [];

  return all
    .filter((project) => project.slug !== slug)
    .map((project) => ({
      project,
      sameKind: project.kind === target.kind,
      shared: sharedTechnologies(target, project),
    }))
    .filter((entry) => entry.sameKind || entry.shared > 0)
    .sort((a, b) => {
      if (a.sameKind !== b.sameKind) return a.sameKind ? -1 : 1;
      if (a.shared !== b.shared) return b.shared - a.shared;
      const orderA = a.project.featured?.order ?? Number.POSITIVE_INFINITY;
      const orderB = b.project.featured?.order ?? Number.POSITIVE_INFINITY;
      if (orderA !== orderB) return orderA - orderB;
      return (
        a.project.title.localeCompare(b.project.title, 'en', { sensitivity: 'base' }) ||
        a.project.slug.localeCompare(b.project.slug)
      );
    })
    .slice(0, max)
    .map((entry) => entry.project);
}
