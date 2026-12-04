import { useMemo, useState } from 'react';
import { ExternalLink, FolderGit2, Search } from 'lucide-react';
import type { Dictionary } from '../../i18n';
import { formatMessage, selectPlural } from '../../i18n/format';
import { filterProjects } from '../../lib/projects/filter';
import type { DesktopProjectItem } from '../desktop/types';

export interface ProjectsAppProps {
  projects: readonly DesktopProjectItem[];
  strings: Dictionary['desktop']['projectsApp'];
  allLabel: string;
  opensInNewTab?: string;
}

export function ProjectsApp({
  projects,
  strings,
  allLabel,
  opensInNewTab = '(opens in new tab)',
}: ProjectsAppProps) {
  const [query, setQuery] = useState('');
  const [kind, setKind] = useState('all');

  const kinds = useMemo(() => {
    const map = new Map<string, string>();
    for (const item of projects) {
      if (!map.has(item.kind)) map.set(item.kind, item.kindLabel);
    }
    return [...map.entries()];
  }, [projects]);

  const filtered = useMemo(
    () => filterProjects(projects, { text: query, kind }),
    [projects, query, kind],
  );

  const countText = formatMessage(selectPlural(strings.count, filtered.length), {
    count: filtered.length,
  });

  return (
    <div className="flex h-full min-h-0 flex-col gap-gutter-md overflow-y-auto p-gutter-md text-on-surface">
      <div className="flex flex-col gap-gutter-sm">
        <div className="relative">
          <Search
            aria-hidden="true"
            size={16}
            className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-on-surface-variant"
          />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            aria-label={strings.searchLabel}
            placeholder={strings.searchPlaceholder}
            className="min-h-11 w-full rounded-control border border-outline-variant bg-surface-container-lowest py-2 pr-3 pl-9 text-body-sm text-on-surface placeholder:text-on-surface-variant"
          />
        </div>

        <div
          role="group"
          aria-label={strings.filterGroupLabel}
          className="flex flex-wrap items-center gap-gutter-xs"
        >
          <button
            type="button"
            aria-pressed={kind === 'all'}
            onClick={() => setKind('all')}
            className={`min-h-9 rounded-full border px-3 text-label-sm transition-colors ${
              kind === 'all'
                ? 'border-primary bg-primary text-on-primary'
                : 'border-outline-variant bg-surface-container text-on-surface hover:bg-surface-container-high'
            }`}
          >
            {allLabel}
          </button>
          {kinds.map(([key, label]) => (
            <button
              key={key}
              type="button"
              aria-pressed={kind === key}
              onClick={() => setKind(key)}
              className={`min-h-9 rounded-full border px-3 text-label-sm transition-colors ${
                kind === key
                  ? 'border-primary bg-primary text-on-primary'
                  : 'border-outline-variant bg-surface-container text-on-surface hover:bg-surface-container-high'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <p aria-live="polite" className="text-label-sm text-on-surface-variant">
          {countText}
        </p>
      </div>

      {filtered.length === 0 ? (
        <p className="rounded-md border border-dashed border-outline-variant p-gutter-md text-body-sm text-on-surface-variant">
          {strings.empty}
        </p>
      ) : (
        <ul className="grid gap-gutter-sm sm:grid-cols-2">
          {filtered.map((project) => (
            <li
              key={project.slug}
              className="flex flex-col justify-between gap-gutter-sm rounded-md border border-outline-variant bg-surface-container p-gutter-md"
            >
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display text-title-sm font-semibold text-on-surface">
                    {project.title}
                  </h2>
                  <span className="rounded-full bg-surface-container-high px-2 py-0.5 text-label-xs text-on-surface-variant">
                    {project.kindLabel}
                  </span>
                  {project.statusLabel && (
                    <span className="rounded-full bg-surface-container-high px-2 py-0.5 text-label-xs text-on-surface-variant">
                      {project.statusLabel}
                    </span>
                  )}
                  {project.sample && (
                    <span className="rounded-full border border-warning bg-surface-container-high px-2 py-0.5 text-label-xs text-on-surface">
                      {strings.sample}
                    </span>
                  )}
                </div>
                <p className="text-body-sm text-on-surface-variant">{project.summary}</p>
                {project.stack.length > 0 && (
                  <p className="font-mono text-mono-xs text-on-surface-variant">
                    {project.stack.join(' · ')}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-gutter-sm pt-1 text-label-sm">
                <a
                  href={project.href}
                  className="inline-flex min-h-9 items-center font-medium text-primary hover:underline"
                >
                  {strings.caseStudy}
                </a>
                {project.repo && (
                  <a
                    href={project.repo}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-9 items-center gap-1 text-on-surface-variant hover:text-on-surface hover:underline"
                  >
                    <FolderGit2 size={14} aria-hidden="true" />
                    {strings.repo}
                    <span className="sr-only"> {opensInNewTab}</span>
                  </a>
                )}
                {project.demo && (
                  <a
                    href={project.demo}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-9 items-center gap-1 text-on-surface-variant hover:text-on-surface hover:underline"
                  >
                    <ExternalLink size={14} aria-hidden="true" />
                    {strings.demo}
                    <span className="sr-only"> {opensInNewTab}</span>
                  </a>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
