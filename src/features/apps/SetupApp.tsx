import { ExternalLink, Monitor } from 'lucide-react';
import type { Dictionary } from '../../i18n';
import type { DesktopSetupInfo } from '../desktop/types';

export interface SetupAppProps {
  setup: DesktopSetupInfo;
  strings: Dictionary['desktop']['setupApp'];
  opensInNewTab?: string;
}

export function SetupApp({ setup, strings, opensInNewTab = '(opens in new tab)' }: SetupAppProps) {
  const hardwareParts = [setup.hardware?.cpu, setup.hardware?.memory, setup.hardware?.gpu].filter(
    (part): part is string => Boolean(part),
  );
  const rows: Array<[string, string]> = [
    [strings.os, setup.os],
    [strings.desktop, setup.desktop],
    [strings.terminal, setup.terminal],
    [strings.shell, setup.shell],
    [strings.editor, setup.editor],
    ...(hardwareParts.length > 0
      ? [[strings.hardware, hardwareParts.join(' · ')] as [string, string]]
      : []),
  ];

  return (
    <div className="flex h-full min-h-0 flex-col gap-gutter-md overflow-y-auto p-gutter-md text-on-surface">
      <div className="flex items-center gap-gutter-sm">
        <Monitor size={18} aria-hidden="true" className="text-primary" />
        <h2 className="font-display text-title-md font-semibold">{strings.heading}</h2>
      </div>

      <dl className="grid grid-cols-1 gap-2 rounded-md border border-outline-variant bg-surface-container p-gutter-md sm:grid-cols-2">
        {rows.map(([label, value]) => (
          <div key={label} className="flex flex-col gap-0.5">
            <dt className="text-label-xs text-on-surface-variant">{label}</dt>
            <dd className="font-mono text-mono-sm text-on-surface">{value}</dd>
          </div>
        ))}
      </dl>

      {setup.screenshot ? (
        <figure className="overflow-hidden rounded-md border border-outline-variant bg-surface-container-lowest">
          <img
            src={setup.screenshot.src}
            alt={setup.screenshot.alt}
            className="h-auto w-full object-cover"
          />
        </figure>
      ) : (
        <div className="flex min-h-36 items-center justify-center rounded-md border border-dashed border-outline-variant bg-surface-container-lowest p-gutter-md text-center text-body-sm text-on-surface-variant">
          {strings.screenshotPlaceholder}
        </div>
      )}

      <div>
        <a
          href={setup.dotfilesRepo}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-11 items-center gap-2 rounded-control border border-outline-variant bg-surface-container px-4 py-2 text-label-md font-medium text-primary hover:bg-surface-container-high"
        >
          {strings.dotfiles}
          <ExternalLink size={15} aria-hidden="true" />
          <span className="sr-only"> {opensInNewTab}</span>
        </a>
      </div>
    </div>
  );
}
