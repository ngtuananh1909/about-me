/**
 * Behaviour for the site shell: theme menu, mobile menu, language memory and the one-time
 * redirect to the saved language. Plain DOM code, no framework, so every page stays light.
 */
import { isLocale, type Locale } from '../i18n/locales';
import { setupPalette } from '../features/command-palette/loader';
import { setupImageViewer } from '../lib/image-viewer';
import {
  LOCALE_STORAGE_KEY,
  redirectTarget,
  saveLocalePreference,
} from '../lib/preferences/locale-preference';
import { browserStorage } from '../lib/preferences/storage';
import {
  applyTheme,
  currentThemePreference,
  readThemePreference,
  setThemePreference,
  watchSystemTheme,
  type ThemePreference,
} from '../lib/preferences/theme';
import { setupReveal } from './reveal';

function currentLocale(): Locale {
  const lang = document.documentElement.lang;
  return isLocale(lang) ? lang : 'en';
}

/** Visitors from another site land on their saved language; internal links never bounce. */
function redirectToSavedLanguage(): void {
  const target = redirectTarget({
    stored: browserStorage.get(LOCALE_STORAGE_KEY),
    current: currentLocale(),
    referrer: document.referrer,
    origin: location.origin,
    path: `${location.pathname}${location.search}${location.hash}`,
  });
  if (target) location.replace(target);
}

function setupLanguageLinks(): void {
  document.querySelectorAll<HTMLAnchorElement>('[data-locale-link]').forEach((link) => {
    if (link.dataset.localeBound === 'true') return;
    link.dataset.localeBound = 'true';
    link.addEventListener('click', () => {
      const target = link.dataset.localeLink;
      if (isLocale(target)) saveLocalePreference(target);
    });
  });
}

let themeGlobalBound = false;

function setupThemeMenu(): void {
  const root = document.querySelector<HTMLElement>('[data-theme-menu]');
  if (!root || root.dataset.themeBound === 'true') return;
  const toggle = root.querySelector<HTMLButtonElement>('[data-theme-toggle]');
  const menu = root.querySelector<HTMLElement>('[role="menu"]');
  const items = [...root.querySelectorAll<HTMLButtonElement>('[role="menuitemradio"]')];
  if (!toggle || !menu || items.length === 0) return;
  root.dataset.themeBound = 'true';

  const syncChecked = () => {
    const active = currentThemePreference();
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

  if (!themeGlobalBound) {
    themeGlobalBound = true;
    document.addEventListener('pointerdown', (event) => {
      const currentRoot = document.querySelector<HTMLElement>('[data-theme-menu]');
      const currentMenu = currentRoot?.querySelector<HTMLElement>('[role="menu"]');
      const currentToggle = currentRoot?.querySelector<HTMLButtonElement>('[data-theme-toggle]');
      if (
        currentRoot &&
        currentMenu &&
        currentToggle &&
        !currentMenu.hidden &&
        !currentRoot.contains(event.target as Node)
      ) {
        currentMenu.hidden = true;
        currentToggle.setAttribute('aria-expanded', 'false');
      }
    });
  }
}

let mobileGlobalBound = false;

function setupMobileMenu(): void {
  const toggle = document.querySelector<HTMLButtonElement>('[data-menu-toggle]');
  const menu = document.getElementById('mobile-menu');
  if (!toggle || !menu || toggle.dataset.menuBound === 'true') return;
  toggle.dataset.menuBound = 'true';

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

  if (!mobileGlobalBound) {
    mobileGlobalBound = true;
    const closeActiveMobileMenu = (returnFocus = false) => {
      const activeToggle = document.querySelector<HTMLButtonElement>('[data-menu-toggle]');
      const activeMenu = document.getElementById('mobile-menu');
      if (!activeToggle || !activeMenu || activeMenu.hidden) return;
      activeMenu.hidden = true;
      activeToggle.setAttribute('aria-expanded', 'false');
      activeToggle.setAttribute('aria-label', activeToggle.dataset.labelOpen ?? '');
      if (returnFocus) activeToggle.focus();
    };
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') closeActiveMobileMenu(true);
    });
    document.addEventListener('pointerdown', (event) => {
      const activeToggle = document.querySelector<HTMLButtonElement>('[data-menu-toggle]');
      const activeMenu = document.getElementById('mobile-menu');
      const target = event.target as Node;
      if (
        activeToggle &&
        activeMenu &&
        !activeMenu.hidden &&
        !activeMenu.contains(target) &&
        !activeToggle.contains(target)
      ) {
        closeActiveMobileMenu(false);
      }
    });
    // A resize past the breakpoint hides the toggle; make sure the panel does not linger open.
    window.matchMedia('(min-width: 1024px)').addEventListener('change', (query) => {
      if (query.matches) closeActiveMobileMenu(false);
    });
  }
}

let quickContactGlobalBound = false;

function setupQuickContact(): void {
  const root = document.querySelector<HTMLElement>('[data-quick-contact]');
  if (!root || root.dataset.quickContactBound === 'true') return;
  const toggle = root.querySelector<HTMLButtonElement>('[data-quick-contact-toggle]');
  const popover = root.querySelector<HTMLElement>('[data-quick-contact-popover]');
  const closeBtn = root.querySelector<HTMLButtonElement>('[data-quick-contact-close]');
  const copyBtn = root.querySelector<HTMLButtonElement>('[data-copy-email]');
  if (!toggle || !popover) return;
  root.dataset.quickContactBound = 'true';

  const setOpen = (open: boolean, returnFocus = false) => {
    popover.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
    if (open) {
      closeBtn?.focus();
    } else if (returnFocus) {
      toggle.focus();
    }
  };

  toggle.addEventListener('click', () => setOpen(popover.hidden !== false));
  closeBtn?.addEventListener('click', () => setOpen(false, true));

  if (copyBtn) {
    let resetTimer: number | undefined;
    copyBtn.addEventListener('click', async () => {
      const email = copyBtn.dataset.copyEmail;
      const labelEl = copyBtn.querySelector<HTMLElement>('[data-copy-email-text]');
      if (!email || !labelEl) return;
      try {
        await navigator.clipboard?.writeText(email);
        labelEl.textContent = copyBtn.dataset.copiedLabel ?? 'Copied';
        window.clearTimeout(resetTimer);
        resetTimer = window.setTimeout(() => {
          labelEl.textContent = copyBtn.dataset.copyLabel ?? 'Copy';
        }, 1800);
      } catch {
        // Clipboard permission denied; mailto link remains available right below.
      }
    });
  }

  if (!quickContactGlobalBound) {
    quickContactGlobalBound = true;
    const closeActive = (returnFocus: boolean) => {
      const activeRoot = document.querySelector<HTMLElement>('[data-quick-contact]');
      const activePopover = activeRoot?.querySelector<HTMLElement>('[data-quick-contact-popover]');
      const activeToggle = activeRoot?.querySelector<HTMLButtonElement>(
        '[data-quick-contact-toggle]',
      );
      if (!activePopover || !activeToggle || activePopover.hidden) return;
      activePopover.hidden = true;
      activeToggle.setAttribute('aria-expanded', 'false');
      if (returnFocus) activeToggle.focus();
    };
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') closeActive(true);
    });
    document.addEventListener('pointerdown', (event) => {
      const activeRoot = document.querySelector<HTMLElement>('[data-quick-contact]');
      if (activeRoot && !activeRoot.contains(event.target as Node)) {
        closeActive(false);
      }
    });
  }
}

function initShell(): void {
  setupLanguageLinks();
  setupThemeMenu();
  setupMobileMenu();
  setupQuickContact();
  setupImageViewer();
  setupPalette();
  setupReveal();
}

redirectToSavedLanguage();
watchSystemTheme();
initShell();
document.addEventListener('astro:after-swap', () => applyTheme(readThemePreference()));
document.addEventListener('astro:page-load', initShell);
