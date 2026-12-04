export interface Dated {
  updatedAt?: string;
}

/**
 * The most recently updated projects, newest first. Projects without a date are skipped because
 * claiming they are recent (or old) would be a guess. Ties keep the input order, so passing the
 * featured list lets the featured order break them.
 */
export function pickRecentlyUpdated<T extends Dated>(projects: readonly T[], count: number): T[] {
  if (count <= 0) return [];
  return projects
    .map((project, index) => ({ project, index }))
    .filter((entry): entry is { project: T & { updatedAt: string }; index: number } =>
      Boolean(entry.project.updatedAt),
    )
    .sort((a, b) => {
      if (a.project.updatedAt !== b.project.updatedAt) {
        return a.project.updatedAt < b.project.updatedAt ? 1 : -1;
      }
      return a.index - b.index;
    })
    .slice(0, count)
    .map((entry) => entry.project);
}
