/**
 * The desktop's apps, as plain data. No React and no icons here, so the window manager and the
 * command palette can import it without loading any components. Names and descriptions live in the
 * dictionaries (`desktop.apps`); the components and icons are in `app-registry.tsx`.
 */
import type { Size } from './geometry';

export const APP_IDS = [
  'welcome',
  'terminal',
  'projects',
  'stats',
  'setup',
  'hobbies',
  'qr',
] as const;
export type AppId = (typeof APP_IDS)[number];

export interface AppMeta {
  id: AppId;
  /** Size of a newly opened window, before it is fitted to the workspace. */
  defaultSize: Size;
  /** `right` opens the window against the right margin instead of in the cascade. */
  anchor?: 'right';
}

export const APP_META: Record<AppId, AppMeta> = {
  welcome: { id: 'welcome', defaultSize: { width: 520, height: 380 } },
  terminal: {
    id: 'terminal',
    defaultSize: { width: 600, height: 420 },
    anchor: 'right',
  },
  projects: { id: 'projects', defaultSize: { width: 680, height: 480 } },
  stats: { id: 'stats', defaultSize: { width: 680, height: 480 } },
  setup: { id: 'setup', defaultSize: { width: 580, height: 440 } },
  hobbies: { id: 'hobbies', defaultSize: { width: 620, height: 460 } },
  qr: { id: 'qr', defaultSize: { width: 660, height: 440 } },
};

export function isAppId(value: unknown): value is AppId {
  return typeof value === 'string' && (APP_IDS as readonly string[]).includes(value);
}

/** The app named in a `?app=` address, or null. Unknown names are ignored, never an error. */
export function parseAppParam(search: string): AppId | null {
  const value = new URLSearchParams(search).get('app');
  return isAppId(value) ? value : null;
}
