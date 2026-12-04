/**
 * The desktop (Developer Mode) registers a function here so that "open app" commands can open a
 * window in place instead of navigating. Without a desktop, nothing is registered and the palette
 * falls back to the desktop page.
 */
type AppOpener = (appId: string) => boolean;

let current: AppOpener | null = null;

/** Register the opener. Returns a function that removes it, but only if it is still the current one. */
export function registerAppOpener(opener: AppOpener): () => void {
  current = opener;
  return () => {
    if (current === opener) current = null;
  };
}

/** True when a running desktop opened the app. */
export function openAppInPlace(appId: string): boolean {
  return current?.(appId) ?? false;
}
