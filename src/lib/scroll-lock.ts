/**
 * Locks page scrolling while something modal is open. The palette, the image viewer and later
 * the desktop all need this, so one counter owns `overflow` on <html>: the page is unlocked only
 * when every holder has released, and the value from before the first lock is what comes back.
 */
let holders = 0;
let previous = '';

/** Returns a release function. Calling it more than once has no further effect. */
export function lockScroll(): () => void {
  const root = document.documentElement;
  if (holders === 0) {
    previous = root.style.overflow;
    root.style.overflow = 'hidden';
  }
  holders += 1;

  let released = false;
  return () => {
    if (released) return;
    released = true;
    holders -= 1;
    if (holders === 0) root.style.overflow = previous;
  };
}
