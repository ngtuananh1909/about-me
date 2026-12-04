/**
 * Wires the palette's triggers and keyboard shortcut. Only this small file ships with every page;
 * the palette itself (and React) is fetched the first time a visitor asks for it, or earlier when
 * the pointer or keyboard focus reaches a trigger.
 */
import { isMacPlatform, isPaletteShortcut } from './shortcut';

const importPalette = () => import('./mount');
type PaletteModule = Awaited<ReturnType<typeof importPalette>>;

function currentPlatform(): string {
  const withData = navigator as Navigator & { userAgentData?: { platform?: string } };
  return withData.userAgentData?.platform || navigator.platform || '';
}

/** Show the Command symbol instead of "Ctrl" on Apple devices, in the label as well as the text. */
function applyPlatformLabels(triggers: HTMLElement[]): void {
  if (!isMacPlatform(currentPlatform())) return;
  for (const trigger of triggers) {
    const shortcut = trigger.querySelector<HTMLElement>('[data-shortcut]');
    if (shortcut && trigger.dataset.textMac) shortcut.textContent = trigger.dataset.textMac;
    if (trigger.dataset.labelMac) trigger.setAttribute('aria-label', trigger.dataset.labelMac);
  }
}

let paletteModule: PaletteModule | null = null;
let palettePending: Promise<PaletteModule> | null = null;
let paletteLoading = false;
let keydownBound = false;

function loadPalette(): Promise<PaletteModule> {
  palettePending ??= importPalette().catch((error: unknown) => {
    palettePending = null; // allow a retry, for example after a dropped connection
    throw error;
  });
  return palettePending;
}

async function togglePalette(opener: HTMLElement | null): Promise<void> {
  try {
    if (!paletteModule) {
      // Presses made while the first load is still running repeat the same request. Counting
      // them would open the palette and then close it again before the visitor sees it.
      if (paletteLoading) return;
      paletteLoading = true;
      try {
        paletteModule = await loadPalette();
      } finally {
        paletteLoading = false;
      }
    }
    if (paletteModule.isPaletteOpen()) paletteModule.closePalette();
    else paletteModule.openPalette(opener);
  } catch {
    // The palette is an enhancement. If it cannot load, the page keeps working without it.
  }
}

export function setupPalette(): void {
  const triggers = [...document.querySelectorAll<HTMLElement>('[data-palette-trigger]')];
  applyPlatformLabels(triggers);

  for (const trigger of triggers) {
    if (trigger.dataset.paletteBound === 'true') continue;
    trigger.dataset.paletteBound = 'true';
    const prefetch = () => void loadPalette().catch(() => undefined);
    trigger.addEventListener('pointerenter', prefetch, { once: true });
    trigger.addEventListener('focus', prefetch, { once: true });
    trigger.addEventListener('click', () => {
      // A trigger inside the mobile menu is hidden once the menu closes, so focus goes back to
      // the element named in data-palette-return-focus (the menu button) instead.
      const selector = trigger.dataset.paletteReturnFocus;
      const returnTo = selector ? document.querySelector<HTMLElement>(selector) : trigger;
      void togglePalette(returnTo);
    });
  }

  if (keydownBound) return;
  keydownBound = true;

  document.addEventListener('keydown', (event) => {
    if (!isPaletteShortcut(event)) return;
    // Stop the browser's own Ctrl+K (address-bar search) before it acts.
    event.preventDefault();
    // A held key repeats keydown; toggling on every repeat would make the palette flicker.
    if (event.repeat) return;
    void togglePalette(
      document.activeElement instanceof HTMLElement ? document.activeElement : null,
    );
  });
}
