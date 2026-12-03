import type { Page } from '@playwright/test';

/** The storage key the desktop uses to remember that the boot screen has played. */
export const BOOT_KEY = 'billy:desktop-booted';

/**
 * Make the browser look like it has seen the desktop before, so the boot screen stays out of the
 * way. A fresh browser context starts with empty storage, which is a first visit: the boot would
 * cover the desktop for a second and a half and block the pointer. The boot has its own tests in
 * desktop-boot.spec.ts, which do not call this.
 */
export async function skipBoot(page: Page): Promise<void> {
  await page.addInitScript((key) => {
    try {
      localStorage.setItem(key, '1');
    } catch {
      // Blocked storage: the boot plays, and a test that needs it gone has to skip it itself.
    }
  }, BOOT_KEY);
}
