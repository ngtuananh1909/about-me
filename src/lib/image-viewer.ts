/**
 * One shared <dialog id="image-viewer"> (rendered by BaseLayout) shows enlarged images for the
 * achievement gallery and, later, the Hobbies app. The native modal dialog provides the focus
 * trap, Escape handling and inert background; this module adds focus restoration, backdrop
 * clicks and page-scroll locking.
 */

export interface ViewerContent {
  src: string;
  alt: string;
  title?: string;
  caption?: string;
}

const VIEWER_ID = 'image-viewer';

function getViewer(): HTMLDialogElement | null {
  const element = document.getElementById(VIEWER_ID);
  return element instanceof HTMLDialogElement ? element : null;
}

/** Remembers the element to refocus; kept per dialog so repeated opens never leak listeners. */
const openers = new WeakMap<HTMLDialogElement, HTMLElement | null>();

function setText(dialog: HTMLDialogElement, selector: string, value: string | undefined): void {
  const element = dialog.querySelector<HTMLElement>(selector);
  if (!element) return;
  element.textContent = value ?? '';
  element.hidden = !value;
}

export function openImageViewer(content: ViewerContent, opener?: HTMLElement | null): void {
  const dialog = getViewer();
  if (!dialog) return;
  const image = dialog.querySelector<HTMLImageElement>('[data-viewer-image]');
  if (!image) return;

  image.src = content.src;
  image.alt = content.alt;
  setText(dialog, '[data-viewer-title]', content.title);
  setText(dialog, '[data-viewer-caption]', content.caption);

  openers.set(dialog, opener ?? (document.activeElement as HTMLElement | null));
  document.documentElement.style.overflow = 'hidden';
  if (!dialog.open) dialog.showModal();
}

function handleClose(dialog: HTMLDialogElement): void {
  document.documentElement.style.overflow = '';
  const image = dialog.querySelector<HTMLImageElement>('[data-viewer-image]');
  // Drop the image so a slow connection never shows the previous picture on the next open.
  if (image) image.removeAttribute('src');
  const opener = openers.get(dialog);
  openers.delete(dialog);
  if (opener && document.contains(opener)) opener.focus();
}

let bound = false;

/** Wire the dialog and every [data-viewer-open] trigger. Safe to call more than once. */
export function setupImageViewer(): void {
  if (bound) return;
  const dialog = getViewer();
  if (!dialog) return;
  bound = true;

  dialog.addEventListener('close', () => handleClose(dialog));
  dialog.querySelector('[data-viewer-close]')?.addEventListener('click', () => dialog.close());
  // A click on the backdrop is reported with the dialog itself as the target.
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });

  document.addEventListener('click', (event) => {
    const trigger = (event.target as Element | null)?.closest<HTMLElement>('[data-viewer-open]');
    if (!trigger) return;
    const { src, alt, title, caption } = trigger.dataset;
    if (!src || !alt) return;
    openImageViewer({ src, alt, title, caption }, trigger);
  });
}
