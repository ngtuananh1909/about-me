/**
 * Behaviour for the site shell: theme menu, mobile menu, language memory and the one-time
 * redirect to the saved language. Plain DOM code, no framework, so every page stays light.
 */
import { isLocale, type Locale } from '../i18n/locales';
import { localizePath } from '../i18n/paths';
import { setupPalette } from '../features/command-palette/loader';
import { setupImageViewer } from '../lib/image-viewer';
import {
  LOCALE_STORAGE_KEY,
  saveLocalePreference,
  shouldRedirectToPreferred,
} from '../lib/preferences/locale-preference';
import { browserStorage } from '../lib/preferences/storage';
import {
  readThemePreference,
  setThemePreference,
  watchSystemTheme,
  type ThemePreference,
} from '../lib/preferences/theme';

function currentLocale(): Locale {
  const lang = document.documentElement.lang;
  return isLocale(lang) ? lang : 'en';
}

/** Visitors from another site land on their saved language; internal links never bounce. */
function redirectToSavedLanguage(): void {
  const stored = browserStorage.get(LOCALE_STORAGE_KEY);
  const redirect = shouldRedirectToPreferred({
    stored,
    current: currentLocale(),
    referrer: document.referrer,
    origin: location.origin,
  });
  if (redirect && isLocale(stored)) {
    const here = `${location.pathname}${location.search}${location.hash}`;
    location.replace(localizePath(here, stored));
  }
}

function setupLanguageLinks(): void {
  document.querySelectorAll<HTMLAnchorElement>('[data-locale-link]').forEach((link) => {
    link.addEventListener('click', () => {
      const target = link.dataset.localeLink;
      if (isLocale(target)) saveLocalePreference(target);
    });
  });
}

function setupThemeMenu(): void {
  const root = document.querySelector<HTMLElement>('[data-theme-menu]');
  if (!root) return;
  const toggle = root.querySelector<HTMLButtonElement>('[data-theme-toggle]');
  const menu = root.querySelector<HTMLElement>('[role="menu"]');
  const items = [...root.querySelectorAll<HTMLButtonElement>('[role="menuitemradio"]')];
  if (!toggle || !menu || items.length === 0) return;

  const syncChecked = () => {
    const active = readThemePreference();
    for (const item of items) {
      item.setAttribute('aria-checked', String(item.dataset.themeValue === active));
    }
  };

  const focusItem = (index: number) => {
    const wrapped = (index + items.length) % items.length;
    items.forEach((item, i) => (item.tabIndex = i === wrapped ? 0 : -1));
    items[wrapped].focus();
  };

  const open = () => {
    syncChecked();
    menu.hidden = false;
    toggle.setAttribute('aria-expanded', 'true');
    const checked = items.findIndex((item) => item.getAttribute('aria-checked') === 'true');
    focusItem(checked === -1 ? 0 : checked);
  };

  const close = (returnFocus: boolean) => {
    menu.hidden = true;
    toggle.setAttribute('aria-expanded', 'false');
    if (returnFocus) toggle.focus();
  };

  toggle.addEventListener('click', () => (menu.hidden !== false ? open() : close(true)));

  menu.addEventListener('keydown', (event) => {
    const index = items.indexOf(document.activeElement as HTMLButtonElement);
    if (event.key === 'ArrowDown') focusItem(index + 1);
    else if (event.key === 'ArrowUp') focusItem(index - 1);
    else if (event.key === 'Home') focusItem(0);
    else if (event.key === 'End') focusItem(items.length - 1);
    else if (event.key === 'Escape') close(true);
    else if (event.key === 'Tab') close(false);
    else return;
    if (event.key !== 'Tab') event.preventDefault();
  });

  for (const item of items) {
    item.addEventListener('click', () => {
      setThemePreference(item.dataset.themeValue as ThemePreference);
      close(true);
    });
  }

  document.addEventListener('pointerdown', (event) => {
    if (!menu.hidden && !root.contains(event.target as Node)) close(false);
  });
}

function setupMobileMenu(): void {
  const toggle = document.querySelector<HTMLButtonElement>('[data-menu-toggle]');
  const menu = document.getElementById('mobile-menu');
  if (!toggle || !menu) return;

  const setOpen = (open: boolean, returnFocus = false) => {
    menu.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute(
      'aria-label',
      (open ? toggle.dataset.labelClose : toggle.dataset.labelOpen) ?? '',
    );
    if (open) menu.querySelector<HTMLElement>('a')?.focus();
    else if (returnFocus) toggle.focus();
  };

  toggle.addEventListener('click', () => setOpen(menu.hidden !== false));
  menu.querySelectorAll('[data-menu-link]').forEach((link) => {
    link.addEventListener('click', () => setOpen(false));
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !menu.hidden) setOpen(false, true);
  });
  document.addEventListener('pointerdown', (event) => {
    const target = event.target as Node;
    if (!menu.hidden && !menu.contains(target) && !toggle.contains(target)) setOpen(false);
  });
  // A resize past the breakpoint hides the toggle; make sure the panel does not linger open.
  window.matchMedia('(min-width: 1024px)').addEventListener('change', (query) => {
    if (query.matches && !menu.hidden) setOpen(false);
  });
}

redirectToSavedLanguage();
setupLanguageLinks();
setupThemeMenu();
setupMobileMenu();
setupImageViewer();
setupPalette();
watchSystemTheme();
