// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { APP_ICONS } from '../../../src/features/desktop/app-registry';
import { APP_IDS, type AppId } from '../../../src/features/desktop/app-meta';
import { Launcher, type LauncherItem } from '../../../src/features/desktop/Launcher';
import type { Dictionary } from '../../../src/i18n';
import { en } from '../../../src/i18n/en';
import { vi as viDict } from '../../../src/i18n/vi';

function itemsFor(dict: Dictionary['desktop'], open: AppId[] = []): LauncherItem[] {
  return APP_IDS.map((id) => ({
    id,
    name: dict.apps[id].name,
    title: dict.apps[id].title,
    keywords: dict.apps[id].keywords,
    Icon: APP_ICONS[id],
    open: open.includes(id),
  }));
}

function setup(options: { locale?: 'en' | 'vi'; open?: AppId[] } = {}) {
  const dict = options.locale === 'vi' ? viDict.desktop : en.desktop;
  const user = userEvent.setup();
  const onOpenApp = vi.fn();
  render(
    <div>
      <Launcher
        strings={dict.launcher}
        openText={dict.dock.open}
        items={itemsFor(dict, options.open)}
        onOpenApp={onOpenApp}
      />
      <button type="button">outside</button>
    </div>,
  );
  const button = screen.getByRole('button', { name: dict.launcher.button });
  return { user, onOpenApp, button, dict };
}

const field = () => screen.getByRole('combobox');
const options = () => screen.getAllByRole('option');
const active = () => options().find((option) => option.getAttribute('aria-selected') === 'true');

afterEach(() => cleanup());

describe('the Apps button', () => {
  it('starts closed, and says it opens a popup', () => {
    const { button } = setup();
    expect(button).toHaveAttribute('aria-haspopup', 'true');
    expect(button).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('combobox')).toBeNull();
  });

  it('opens the launcher, moves focus to the search field and lists every app', async () => {
    const { user, button } = setup();
    await user.click(button);
    expect(button).toHaveAttribute('aria-expanded', 'true');
    expect(field()).toHaveFocus();
    expect(field()).toHaveAccessibleName('Search apps');
    expect(options().map((option) => option.textContent)).toEqual([
      'Welcomewelcome.md',
      'Terminalterminal',
      'Projectsprojects/',
      'Statsdev-stats',
      'My Setupmy-setup',
      'Hobbieshobbies',
      'QR Toolqr-gen',
    ]);
    expect(active()).toBe(options()[0]);
  });

  it('closes on a second press and keeps focus on the button', async () => {
    const { user, button } = setup();
    await user.click(button);
    await user.click(button);
    expect(screen.queryByRole('combobox')).toBeNull();
    expect(button).toHaveAttribute('aria-expanded', 'false');
    expect(button).toHaveFocus();
  });

  it('is a labelled group of controls: the field is bound to the list', async () => {
    const { user, button } = setup();
    await user.click(button);
    const list = screen.getByRole('listbox');
    expect(field().getAttribute('aria-controls')).toBe(list.id);
    expect(button.getAttribute('aria-controls')).toBe(list.closest('[data-launcher-panel]')!.id);
    expect(field()).toHaveAttribute('aria-autocomplete', 'list');
    expect(field().getAttribute('aria-activedescendant')).toBe(active()!.id);
  });

  it('opens with a fresh search each time', async () => {
    const { user, button } = setup();
    await user.click(button);
    await user.type(field(), 'qr');
    await user.keyboard('{Escape}');
    await user.click(button);
    expect(field()).toHaveValue('');
    expect(options()).toHaveLength(APP_IDS.length);
  });
});

describe('searching', () => {
  it('filters by name as the visitor types', async () => {
    const { user, button } = setup();
    await user.click(button);
    await user.type(field(), 'qr');
    expect(options().map((option) => option.textContent)).toEqual(['QR Toolqr-gen']);
    expect(screen.getByRole('status')).toHaveTextContent('1 app');
  });

  it('also searches the keywords, such as "home" for Welcome', async () => {
    const { user, button } = setup();
    await user.click(button);
    await user.type(field(), 'home');
    expect(options().map((option) => option.textContent)).toEqual(['Welcomewelcome.md']);
  });

  it('finds Vietnamese names typed without accents', async () => {
    const { user, button } = setup({ locale: 'vi' });
    await user.click(button);
    await user.type(field(), 'ma qr');
    expect(options().map((option) => option.textContent)).toEqual(['Mã QRqr-gen']);
    await user.clear(field());
    await user.type(field(), 'chao');
    expect(options().map((option) => option.textContent)).toEqual(['Chào mừngwelcome.md']);
  });

  it('shows an empty state, without an empty listbox, when nothing matches', async () => {
    const { user, button } = setup();
    await user.click(button);
    await user.type(field(), 'zzzz');
    expect(screen.getByText('No apps match your search.')).toBeInTheDocument();
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(field()).toHaveAttribute('aria-expanded', 'false');
    expect(field()).not.toHaveAttribute('aria-activedescendant');
    await user.keyboard('{Enter}'); // does nothing
    expect(screen.getByRole('combobox')).toBeInTheDocument();
  });

  it('treats regular-expression characters as plain text', async () => {
    const { user, button } = setup();
    await user.click(button);
    await user.click(field());
    await user.paste('(.*[');
    expect(screen.getByText('No apps match your search.')).toBeInTheDocument();
  });

  it('announces the number of matches politely', async () => {
    const { user, button } = setup();
    await user.click(button);
    const status = screen.getByRole('status');
    expect(status).toHaveAttribute('aria-live', 'polite');
    expect(status).toHaveTextContent('7 apps');
  });
});

describe('choosing an app', () => {
  it('Enter opens the highlighted app and closes the launcher', async () => {
    const { user, button, onOpenApp } = setup();
    await user.click(button);
    await user.type(field(), 'qr{Enter}');
    expect(onOpenApp).toHaveBeenCalledTimes(1);
    expect(onOpenApp).toHaveBeenCalledWith('qr');
    expect(screen.queryByRole('combobox')).toBeNull();
    // The new window takes focus, so the launcher must not pull it back to the button.
    expect(button).not.toHaveFocus();
  });

  it('a click on an app opens it', async () => {
    const { user, button, onOpenApp } = setup();
    await user.click(button);
    await user.click(within(screen.getByRole('listbox')).getByText('QR Tool'));
    expect(onOpenApp).toHaveBeenCalledWith('qr');
    expect(screen.queryByRole('combobox')).toBeNull();
  });

  it('opens the first match by default, so typing a word and Enter is enough', async () => {
    const { user, button, onOpenApp } = setup();
    await user.click(button);
    await user.keyboard('{Enter}');
    expect(onOpenApp).toHaveBeenCalledWith('welcome');
  });

  it('says in text which apps are already open', async () => {
    const { user, button } = setup({ open: ['qr'] });
    await user.click(button);
    expect(options().map((option) => option.textContent)).toEqual([
      'Welcomewelcome.md',
      'Terminalterminal',
      'Projectsprojects/',
      'Statsdev-stats',
      'My Setupmy-setup',
      'Hobbieshobbies',
      'QR Tool (open)qr-gen',
    ]);
  });
});

describe('the keyboard', () => {
  it('moves through the apps with the arrows, wrapping at both ends', async () => {
    const { user, button } = setup();
    await user.click(button);
    const total = options().length;
    await user.keyboard('{ArrowDown}');
    expect(active()).toBe(options()[1]);
    await user.keyboard('{ArrowDown}');
    expect(active()).toBe(options()[2]);
    await user.keyboard('{End}');
    expect(active()).toBe(options()[total - 1]);
    await user.keyboard('{ArrowDown}');
    expect(active()).toBe(options()[0]);
    await user.keyboard('{ArrowUp}');
    expect(active()).toBe(options()[total - 1]);
  });

  it('jumps to the first and last app with Home and End', async () => {
    const { user, button } = setup();
    await user.click(button);
    expect(options()).toHaveLength(7);
    await user.keyboard('{End}');
    expect(active()).toBe(options()[6]);
    await user.keyboard('{Home}');
    expect(active()).toBe(options()[0]);
  });

  it('leaves the text caret where it was when Home and End are used', async () => {
    const { user, button } = setup();
    await user.click(button);
    await user.type(field(), 'w'); // one match, so the keys have nothing to move; the caret is the point
    expect((field() as HTMLInputElement).selectionStart).toBe(1);
    await user.keyboard('{Home}');
    await user.keyboard('{End}');
    expect((field() as HTMLInputElement).selectionStart).toBe(1);
  });

  it('Escape closes it and returns focus to the Apps button', async () => {
    const { user, button } = setup();
    await user.click(button);
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('combobox')).toBeNull();
    expect(button).toHaveFocus();
  });

  it('leaves Enter, Escape and the arrows to an input method that is composing', async () => {
    const { user, button, onOpenApp } = setup();
    await user.click(button);
    for (const key of ['Enter', 'Escape', 'ArrowDown']) {
      fireEvent.keyDown(field(), { key, isComposing: true });
    }
    fireEvent.keyDown(field(), { key: 'Enter', keyCode: 229 });
    expect(onOpenApp).not.toHaveBeenCalled();
    expect(screen.getByRole('combobox')).toBeInTheDocument();
    expect(active()).toBe(options()[0]);
  });
});

describe('leaving without choosing', () => {
  it('closes when the pointer goes down outside it', async () => {
    const { user, button } = setup();
    await user.click(button);
    await user.click(screen.getByRole('button', { name: 'outside' }));
    expect(screen.queryByRole('combobox')).toBeNull();
    expect(button).toHaveAttribute('aria-expanded', 'false');
  });

  it('closes when keyboard focus moves out of it, and does not steal it back', async () => {
    const { user, button } = setup();
    await user.click(button);
    const outside = screen.getByRole('button', { name: 'outside' });
    await user.tab(); // from the field to whatever follows
    await user.tab();
    expect(screen.queryByRole('combobox')).toBeNull();
    expect([outside, document.body].some((element) => element === document.activeElement)).toBe(
      true,
    );
    expect(button).not.toHaveFocus();
  });

  it('stays open while focus moves between its own parts', async () => {
    const { user, button } = setup();
    await user.click(button);
    await user.click(options()[1]!.closest('[data-launcher-panel]')!); // a press on the panel itself
    expect(screen.queryByRole('combobox')).not.toBeNull();
  });

  // The command palette is a layer above the desktop, outside it in the page. Opening it moves
  // focus away from the launcher, and when it closes it gives focus back to the element that
  // opened it, so that element must still be there.
  describe('with another layer above the desktop', () => {
    function setupLayered() {
      const dict = en.desktop;
      const user = userEvent.setup();
      render(
        <div>
          <div data-desktop-root>
            <Launcher
              strings={dict.launcher}
              openText={dict.dock.open}
              items={itemsFor(dict)}
              onOpenApp={vi.fn()}
            />
            <button type="button">in desktop</button>
          </div>
          <div data-testid="layer">
            <input aria-label="in layer" />
          </div>
        </div>,
      );
      return { user, button: screen.getByRole('button', { name: 'Apps' }) };
    }

    it('stays open when focus moves to the other layer', async () => {
      const { user, button } = setupLayered();
      await user.click(button);
      await user.click(screen.getByLabelText('in layer'));
      expect(screen.queryByRole('combobox', { name: 'Search apps' })).not.toBeNull();
    });

    it('stays open when the pointer goes down in the other layer', async () => {
      const { user, button } = setupLayered();
      await user.click(button);
      fireEvent.pointerDown(screen.getByTestId('layer'));
      expect(screen.queryByRole('combobox', { name: 'Search apps' })).not.toBeNull();
    });

    it('still closes when focus or the pointer goes to another control of the desktop', async () => {
      const { user, button } = setupLayered();
      await user.click(button);
      await user.click(screen.getByRole('button', { name: 'in desktop' }));
      expect(screen.queryByRole('combobox', { name: 'Search apps' })).toBeNull();
      await user.click(button);
      fireEvent.pointerDown(screen.getByRole('button', { name: 'in desktop' }));
      expect(screen.queryByRole('combobox', { name: 'Search apps' })).toBeNull();
    });
  });

  it('removes its document listeners when it is removed', async () => {
    const { user, button } = setup();
    await user.click(button);
    cleanup();
    expect(() => fireEvent.pointerDown(document.body)).not.toThrow();
  });
});
