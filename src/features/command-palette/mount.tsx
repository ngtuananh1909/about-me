/**
 * Mounts the palette into the page on demand. This module and React are loaded by the loader only
 * when a visitor first opens the palette, so no page ships them up front.
 */
import { createRoot, type Root } from 'react-dom/client';
import { saveLocalePreference } from '../../lib/preferences/locale-preference';
import { setThemePreference } from '../../lib/preferences/theme';
import { openAppInPlace } from './app-opener';
import { CommandPalette } from './CommandPalette';
import type { PaletteCommand, PaletteStrings } from './commands';
import { runPaletteAction, type ActionEnv } from './run-action';

interface PaletteData {
  commands: PaletteCommand[];
  strings: PaletteStrings;
}

interface Session {
  root: Root;
  container: HTMLElement;
  opener: HTMLElement | null;
  /** Elements made inert while the palette is open, so the page behind cannot be reached. */
  inerted: HTMLElement[];
}

let session: Session | null = null;

function readData(): PaletteData | null {
  try {
    const raw = document.getElementById('palette-data')?.textContent;
    return raw ? (JSON.parse(raw) as PaletteData) : null;
  } catch {
    return null;
  }
}

function makeInert(except: HTMLElement): HTMLElement[] {
  const changed: HTMLElement[] = [];
  for (const child of Array.from(document.body.children)) {
    if (!(child instanceof HTMLElement) || child === except) continue;
    if (child.tagName === 'SCRIPT' || child.hasAttribute('inert')) continue;
    child.setAttribute('inert', '');
    changed.push(child);
  }
  return changed;
}

export function isPaletteOpen(): boolean {
  return session !== null;
}

export function closePalette(): void {
  if (!session) return;
  const { root, container, opener, inerted } = session;
  session = null;
  root.unmount();
  container.remove();
  for (const element of inerted) element.removeAttribute('inert');
  if (opener && document.contains(opener)) opener.focus();
}

const env: ActionEnv = {
  navigate: (href) => location.assign(href),
  // noopener keeps the new page from reaching back into this one through window.opener.
  openExternal: (href) => void window.open(href, '_blank', 'noopener,noreferrer'),
  setTheme: (preference) => setThemePreference(preference),
  isDark: () => document.documentElement.classList.contains('dark'),
  saveLocale: (locale) => saveLocalePreference(locale),
  openApp: openAppInPlace,
};

export function openPalette(opener: HTMLElement | null): void {
  if (session) return;
  // A modal <dialog> (the image viewer) sits in the top layer: a palette drawn beneath it could
  // not take focus and the page would look frozen. The palette waits until the dialog closes.
  if (document.querySelector('dialog[open]')) return;
  const data = readData();
  if (!data) return;

  const container = document.createElement('div');
  container.id = 'palette-root';
  document.body.append(container);
  const root = createRoot(container);
  session = { root, container, opener, inerted: makeInert(container) };

  root.render(
    <CommandPalette
      commands={data.commands}
      strings={data.strings}
      onClose={closePalette}
      onRun={(command) => {
        closePalette();
        runPaletteAction(command.action, env);
      }}
    />,
  );
}
