// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TerminalApp, type TerminalHost } from '../../../src/features/terminal/TerminalApp';
import { MAX_INPUT_LENGTH } from '../../../src/features/terminal/parser';
import { makeContent } from './fixtures';

function setup(locale: 'en' | 'vi' = 'en', host?: TerminalHost) {
  const user = userEvent.setup();
  render(<TerminalApp content={makeContent(locale)} locale={locale} host={host} />);
  return { user };
}

const input = () => screen.getByRole<HTMLInputElement>('textbox');
const log = () => screen.getByRole('log');
const lines = () =>
  Array.from(log().querySelectorAll('[data-line]')).map((line) => line.textContent);

async function run(user: ReturnType<typeof userEvent.setup>, line: string) {
  await user.click(input());
  await user.paste(line);
  await user.keyboard('{Enter}');
}

const paste = (text: string) =>
  fireEvent.paste(input(), { clipboardData: { getData: () => text } as unknown as DataTransfer });

beforeEach(() => localStorage.clear());
afterEach(() => cleanup());

describe('the terminal window', () => {
  it('has a labelled input, a prompt and a log of output', () => {
    setup();
    expect(input()).toHaveAccessibleName('Terminal command');
    expect(input()).toHaveAccessibleDescription('billy@arch:~$');
    expect(screen.getByText('billy@arch:~$')).toBeVisible();
    expect(log()).toHaveAccessibleName('Terminal output');
  });

  // A page that opens with the cursor in a field skips past the links before it, and on a phone it
  // raises the keyboard. The desktop asks for focus when the visitor opens the window.
  it('does not take focus by itself when it is drawn', () => {
    setup();
    expect(input()).not.toHaveFocus();
  });
  it('is the control the desktop hands focus to (data-autofocus)', () => {
    setup();
    expect(input()).toHaveAttribute('data-autofocus');
  });

  it('starts with a banner that says it is a read-only simulation, and points at help', () => {
    setup();
    expect(lines().join('\n')).toContain('a simulated terminal');
    expect(lines().join('\n')).toContain('read-only');
    expect(lines().join('\n')).toContain('Type "help"');
  });

  it('limits the line length in the field itself', () => {
    setup();
    expect(input()).toHaveAttribute('maxlength', String(MAX_INPUT_LENGTH));
  });

  it('turns off the browser helpers that would get in the way of typing commands', () => {
    setup();
    expect(input()).toHaveAttribute('autocomplete', 'off');
    expect(input()).toHaveAttribute('autocapitalize', 'off');
    expect(input()).toHaveAttribute('autocorrect', 'off');
    expect(input()).toHaveAttribute('spellcheck', 'false');
  });
});

describe('running commands', () => {
  it('shows the typed line under its prompt and then the output, and empties the field', async () => {
    const { user } = setup();
    await run(user, 'whoami');
    const text = lines();
    expect(text).toContain('billy@arch:~$ whoami');
    expect(text).toContain('Nguyen Tuan Anh (Billy)');
    expect(input()).toHaveValue('');
    expect(input()).toHaveFocus();
  });

  it('keeps the old output above the new', async () => {
    const { user } = setup();
    await run(user, 'pwd');
    await run(user, 'whoami');
    const text = lines();
    expect(text.indexOf('billy@arch:~$ pwd')).toBeLessThan(text.indexOf('billy@arch:~$ whoami'));
  });

  it('prints just a new prompt for an empty line', async () => {
    const { user } = setup();
    const before = lines().length;
    await user.click(input());
    await user.keyboard('{Enter}');
    expect(lines().length).toBe(before + 1);
    expect(lines().at(-1)).toBe('billy@arch:~$ ');
  });

  it('follows cd: the prompt shows where you are and ls lists there', async () => {
    const { user } = setup();
    await run(user, 'cd projects');
    expect(screen.getAllByText('billy@arch:~/projects$')[0]).toBeVisible();
    expect(input()).toHaveAccessibleDescription('billy@arch:~/projects$');
    await run(user, 'ls');
    expect(lines()).toContain('finpilot.md  scrum.md  smart5.md');
  });

  it('keeps the prompt each earlier line was typed under', async () => {
    const { user } = setup();
    await run(user, 'cd projects');
    await run(user, 'pwd');
    expect(lines()).toContain('billy@arch:~$ cd projects');
    expect(lines()).toContain('billy@arch:~/projects$ pwd');
  });

  it('reads a file (cat finpilot.md)', async () => {
    const { user } = setup();
    await run(user, 'cd projects');
    await run(user, 'cat finpilot.md');
    expect(lines()).toContain('# FinPilot');
    expect(lines()).toContain('Stack: Next.js, Supabase, TypeScript');
  });

  it('says when a command does not exist and suggests one, marking the error', async () => {
    const { user } = setup();
    await run(user, 'lss');
    expect(lines()).toContain('zsh: command not found: lss');
    expect(lines()).toContain('zsh: did you mean "ls"?');
    expect(screen.getByText('zsh: command not found: lss')).toHaveAttribute('data-tone', 'error');
  });

  it('clear empties the screen, the banner too, and keeps the field ready', async () => {
    const { user } = setup();
    await run(user, 'whoami');
    await run(user, 'clear');
    expect(lines()).toEqual([]);
    expect(input()).toHaveFocus();
    await run(user, 'pwd');
    expect(lines()).toEqual(['billy@arch:~$ pwd', '/home/billy']);
  });

  it('shows the numbered history', async () => {
    const { user } = setup();
    await run(user, 'pwd');
    await run(user, 'history');
    expect(lines()).toContain('1  pwd');
    expect(lines()).toContain('2  history');
  });

  it('keeps only the most recent lines on screen, so a long session stays light', async () => {
    const { user } = setup();
    for (let i = 0; i < 12; i += 1) await run(user, 'help');
    expect(lines().length).toBeLessThanOrEqual(1000);
    await run(user, 'cat README.md');
    expect(lines().at(-1)).toContain('read-only');
  }, 30_000);
});

describe('hostile input (Review focus 3)', () => {
  it('shows an HTML tag typed as a command as plain text, and never creates an element', async () => {
    const { user } = setup();
    await run(user, '<img src=x onerror=alert(1)>');
    expect(lines()).toContain('billy@arch:~$ <img src=x onerror=alert(1)>');
    expect(lines()).toContain('zsh: command not found: <img');
    expect(document.querySelector('img')).toBeNull();
    expect(log().querySelector('*:not(div):not(span)')).toBeNull();
  });

  it('shows a script tag, quoted or not, as text', async () => {
    const { user } = setup();
    await run(user, 'echo "<script>window.__xss = 1</script>"');
    expect(lines()).toContain('<script>window.__xss = 1</script>');
    expect(document.querySelector('script')).toBeNull();
    expect((window as unknown as { __xss?: number }).__xss).toBeUndefined();
  });

  it('shows markup in the output of echo as text', async () => {
    const { user } = setup();
    await run(user, 'echo <b>bold</b> <a href=javascript:alert(1)>x</a>');
    expect(lines().at(-1)).toBe('<b>bold</b> <a href=javascript:alert(1)>x</a>');
    expect(log().querySelector('b, a')).toBeNull();
  });

  it('runs no JavaScript for $(…), backticks, eval-like words or javascript: URLs', async () => {
    const { user } = setup();
    (window as unknown as { __ran?: boolean }).__ran = false;
    await run(user, 'echo $(window.__ran=true) `window.__ran=true` eval("window.__ran=true")');
    await run(user, 'eval window.__ran=true');
    await run(user, 'javascript:window.__ran=true');
    expect((window as unknown as { __ran?: boolean }).__ran).toBe(false);
  });

  it('does not let a command name reach the prototype', async () => {
    const { user } = setup();
    await run(user, '__proto__');
    await run(user, 'constructor');
    expect(lines()).toContain('zsh: command not found: __proto__');
    expect(lines()).toContain('zsh: command not found: constructor');
  });

  it('never uses innerHTML or dangerouslySetInnerHTML in the output', async () => {
    const { user } = setup();
    await run(user, 'echo <i>x</i>');
    for (const element of log().querySelectorAll('[data-line]')) {
      expect(element.children.length, element.outerHTML).toBeLessThanOrEqual(2);
      expect(element.querySelector('i')).toBeNull();
    }
  });

  describe('pasted text', () => {
    it('collapses line breaks to spaces, so a pasted block becomes one line that is not run', async () => {
      setup();
      paste('ls\nwhoami\r\npwd');
      expect(input()).toHaveValue('ls whoami pwd');
      expect(lines().join('\n')).not.toContain('billy@arch:~$ ls');
    });

    it('does not run anything because of a pasted newline', () => {
      setup();
      const before = lines().length;
      paste('echo hi\n');
      expect(lines().length).toBe(before);
    });

    it('inserts at the caret and replaces the selection', async () => {
      const { user } = setup();
      await user.click(input());
      await user.paste('abcdef');
      input().setSelectionRange(2, 4);
      paste('X\nY');
      expect(input()).toHaveValue('abX Yef');
    });

    it('removes control characters and the escape that starts colour codes', () => {
      setup();
      paste('a\u001b[31mb\u0000c');
      expect(input()).toHaveValue('a[31mbc');
    });

    it('caps 10,000 pasted characters at the limit and runs nothing', () => {
      setup();
      const before = lines().length;
      paste('x'.repeat(10_000));
      expect(input().value.length).toBe(MAX_INPUT_LENGTH);
      expect(lines().length).toBe(before);
    });

    it('never ends the line in half an emoji when it cuts', () => {
      setup();
      paste('😀'.repeat(400)); // 800 UTF-16 units
      const value = input().value;
      expect(value.length).toBeLessThanOrEqual(MAX_INPUT_LENGTH);
      expect(value).toMatch(/^(?:😀)+$/u);
    });

    it('ignores a paste with no text (an image, say)', () => {
      setup();
      paste('');
      expect(input()).toHaveValue('');
    });
  });

  describe('typing and other ways in', () => {
    it('turns line breaks that arrive through the field into spaces', () => {
      setup();
      fireEvent.change(input(), { target: { value: 'a\nb' } });
      expect(input().value).not.toContain('\n');
    });

    it('caps a value set all at once (autofill, drag and drop) at the limit', () => {
      setup();
      fireEvent.change(input(), { target: { value: 'z'.repeat(10_000) } });
      expect(input().value.length).toBe(MAX_INPUT_LENGTH);
    });

    it('says nothing is run if a very long line is entered some other way', async () => {
      const { user } = setup();
      await user.click(input());
      fireEvent.change(input(), { target: { value: `echo ${'a'.repeat(MAX_INPUT_LENGTH - 5)}` } });
      await user.keyboard('{Enter}');
      expect(lines().at(-1)).toBe('a'.repeat(MAX_INPUT_LENGTH - 5));
    });
  });
});

describe('the up and down arrows', () => {
  it('recall earlier lines, newest first', async () => {
    const { user } = setup();
    await run(user, 'pwd');
    await run(user, 'whoami');
    await user.keyboard('{ArrowUp}');
    expect(input()).toHaveValue('whoami');
    await user.keyboard('{ArrowUp}');
    expect(input()).toHaveValue('pwd');
  });

  it('stop at the oldest line, and come back to what was being typed', async () => {
    const { user } = setup();
    await run(user, 'pwd');
    await user.click(input());
    await user.paste('half typed');
    await user.keyboard('{ArrowUp}');
    expect(input()).toHaveValue('pwd');
    await user.keyboard('{ArrowUp}');
    expect(input()).toHaveValue('pwd');
    await user.keyboard('{ArrowDown}');
    expect(input()).toHaveValue('half typed');
  });

  it('recall a line that can be edited and run again', async () => {
    const { user } = setup();
    await run(user, 'echo one');
    await user.keyboard('{ArrowUp}{Backspace}{Backspace}{Backspace}two{Enter}');
    expect(lines().at(-1)).toBe('two');
  });

  it('start again from the newest line after a line is run', async () => {
    const { user } = setup();
    await run(user, 'pwd');
    await run(user, 'whoami');
    await user.keyboard('{ArrowUp}{ArrowUp}{Enter}');
    await user.keyboard('{ArrowUp}');
    expect(input()).toHaveValue('pwd');
  });

  it('do nothing, and do not stop the key, when there is no history', async () => {
    const { user } = setup();
    await user.click(input());
    const notPrevented = fireEvent.keyDown(input(), { key: 'ArrowUp', cancelable: true });
    expect(notPrevented).toBe(true);
    expect(input()).toHaveValue('');
    await user.keyboard('{ArrowDown}');
    expect(input()).toHaveValue('');
  });

  it('stop the key when they recall a line, so the caret does not jump', async () => {
    const { user } = setup();
    await run(user, 'pwd');
    expect(fireEvent.keyDown(input(), { key: 'ArrowUp', cancelable: true })).toBe(false);
  });

  it('leave the keys alone while an input method is composing', async () => {
    const { user } = setup();
    await run(user, 'pwd');
    fireEvent.keyDown(input(), { key: 'ArrowUp', isComposing: true });
    expect(input()).toHaveValue('');
    void user;
  });
});

describe('the Tab key', () => {
  it('finishes a command name', async () => {
    const { user } = setup();
    await user.click(input());
    await user.paste('he');
    await user.keyboard('{Tab}');
    expect(input()).toHaveValue('help ');
  });

  it('finishes a folder name and a file name', async () => {
    const { user } = setup();
    await user.click(input());
    await user.paste('cd pro');
    await user.keyboard('{Tab}');
    expect(input()).toHaveValue('cd projects/');
    await user.keyboard('{Enter}');
    await user.paste('cat fin');
    await user.keyboard('{Tab}');
    expect(input()).toHaveValue('cat finpilot.md ');
  });

  it('lists the choices under the line when there are several', async () => {
    const { user } = setup();
    await user.click(input());
    await user.paste('c');
    await user.keyboard('{Tab}');
    expect(input()).toHaveValue('c');
    expect(lines()).toContain('billy@arch:~$ c');
    expect(lines()).toContain('cat  cd  clear  codeforces');
  });

  it('keeps focus in the field and the line in place after listing', async () => {
    const { user } = setup();
    await user.click(input());
    await user.paste('c');
    await user.keyboard('{Tab}');
    expect(input()).toHaveFocus();
  });

  // The keyboard must never get stuck in the terminal (WCAG 2.1.2).
  describe('does not trap the keyboard', () => {
    it('on an empty line, Tab is left alone and moves focus on', async () => {
      const { user } = setup();
      await user.click(input());
      expect(fireEvent.keyDown(input(), { key: 'Tab', cancelable: true })).toBe(true);
      void user;
    });

    it('when there is nothing to complete, Tab is left alone', async () => {
      const { user } = setup();
      await user.click(input());
      await user.paste('zzz');
      expect(fireEvent.keyDown(input(), { key: 'Tab', cancelable: true })).toBe(true);
      expect(input()).toHaveValue('zzz');
    });

    it('a second Tab on the same list of choices is left alone, so focus moves on', async () => {
      const { user } = setup();
      await user.click(input());
      await user.paste('c');
      expect(fireEvent.keyDown(input(), { key: 'Tab', cancelable: true })).toBe(false);
      expect(fireEvent.keyDown(input(), { key: 'Tab', cancelable: true })).toBe(true);
      // The list is not printed a second time.
      expect(lines().filter((line) => line === 'cat  cd  clear  codeforces')).toHaveLength(1);
    });
    it('Shift+Tab is always left alone, so focus can always go back', async () => {
      const { user } = setup();
      await user.click(input());
      await user.paste('he');
      expect(fireEvent.keyDown(input(), { key: 'Tab', shiftKey: true, cancelable: true })).toBe(
        true,
      );
      expect(input()).toHaveValue('he');
    });

    it('Tab with a modifier is left alone', async () => {
      const { user } = setup();
      await user.click(input());
      await user.paste('he');
      expect(fireEvent.keyDown(input(), { key: 'Tab', ctrlKey: true, cancelable: true })).toBe(
        true,
      );
      expect(fireEvent.keyDown(input(), { key: 'Tab', altKey: true, cancelable: true })).toBe(true);
    });

    it('a line that is completed in full lets the next Tab move on', async () => {
      const { user } = setup();
      await user.click(input());
      await user.paste('help ');
      // "help " completes to every command (a choice list), but "ls" has nothing to add: it moves on.
      await user.clear(input());
      await user.paste('pwd ');
      expect(fireEvent.keyDown(input(), { key: 'Tab', cancelable: true })).toBe(true);
    });
  });

  it('does nothing while an input method is composing', async () => {
    const { user } = setup();
    await user.click(input());
    await user.paste('he');
    fireEvent.keyDown(input(), { key: 'Tab', isComposing: true });
    expect(input()).toHaveValue('he');
  });
});

describe('the screen', () => {
  it('draws errors and quiet lines in their own tones, as data and not as markup', async () => {
    const { user } = setup();
    await run(user, 'lss');
    expect(screen.getByText('zsh: did you mean "ls"?')).toHaveAttribute('data-tone', 'muted');
  });

  it('keeps the spaces and indentation of the output', async () => {
    const { user } = setup();
    await run(user, 'tree projects');
    const row = within(log()).getByText('├── finpilot.md');
    expect(getComputedStyle(row).whiteSpace).toContain('pre');
  });

  it('is announced politely to assistive technology as lines are added', () => {
    setup();
    expect(log()).toHaveAttribute('aria-live', 'polite');
  });

  it('can be focused by clicking its output, but not while text is being selected', async () => {
    const { user } = setup();
    await run(user, 'whoami');
    (document.activeElement as HTMLElement).blur();
    await user.click(log());
    expect(input()).toHaveFocus();
  });
});

describe('selecting output', () => {
  it('does not pull the cursor into the field while text is selected', async () => {
    const { user } = setup();
    await run(user, 'whoami');
    (document.activeElement as HTMLElement).blur();
    const line = screen.getByText('Nguyen Tuan Anh (Billy)');
    window.getSelection()?.selectAllChildren(line);
    fireEvent.click(line);
    expect(input()).not.toHaveFocus();
    window.getSelection()?.removeAllRanges();
    fireEvent.click(line);
    expect(input()).toHaveFocus();
  });
});
describe('Vietnamese', () => {
  it('uses Vietnamese labels, messages and help', async () => {
    const { user } = setup('vi');
    expect(input()).toHaveAccessibleName('Lệnh terminal');
    expect(lines().join('\n')).toContain('Gõ "help"');
    await run(user, 'lss');
    expect(lines()).toContain('zsh: không tìm thấy lệnh: lss');
    expect(lines()).toContain('zsh: có phải bạn muốn gõ "ls"?');
    await run(user, 'help');
    expect(lines()).toContain('Các lệnh:');
  });

  it('shows typed Vietnamese text and emoji unchanged', async () => {
    const { user } = setup('vi');
    await run(user, 'echo Xin chào 😀 ứng dụng');
    expect(lines().at(-1)).toBe('Xin chào 😀 ứng dụng');
  });
});

describe('portfolio commands, effects and quick keys', () => {
  it('dispatches open-app, navigate and exit effects to the host', async () => {
    const host: TerminalHost = {
      openApp: vi.fn(),
      navigate: vi.fn(),
      exit: vi.fn(),
    };
    const { user } = setup('en', host);

    await run(user, 'open qr');
    expect(host.openApp).toHaveBeenCalledWith('qr');

    await run(user, 'open scrum');
    expect(host.navigate).toHaveBeenCalledWith('/projects/scrum/', false);

    await run(user, 'open github');
    expect(host.navigate).toHaveBeenCalledWith('https://github.com/ngtuananh1909', true);

    await run(user, 'exit');
    expect(host.exit).toHaveBeenCalledTimes(1);
  });

  it('prints neofetch, projects, skills, fortune, sudo and pacman without creating markup', async () => {
    const { user } = setup();
    await run(user, 'neofetch');
    expect(lines().join('\n')).toContain('Arch Linux');
    expect(lines().join('\n')).toContain('web browser (simulated)');

    await run(user, 'open <img src=x onerror=alert(1)>');
    expect(document.querySelector('img')).toBeNull();

    await run(user, 'sudo $(whoami)');
    expect(lines().join('\n').toLowerCase()).toContain('sudoers');

    await run(user, 'pacman -Syu');
    expect(lines().join('\n')).toContain('(simulated)');
  });

  it('quick-key buttons complete, walk history, run help/clear and return focus to the input', async () => {
    const { user } = setup();
    const toolbar = screen.getByRole('group', { name: 'Quick terminal keys' });

    await run(user, 'echo first');
    await run(user, 'echo second');

    await user.click(within(toolbar).getByRole('button', { name: 'Previous command' }));
    expect(input()).toHaveValue('echo second');
    expect(input()).toHaveFocus();

    await user.click(within(toolbar).getByRole('button', { name: 'Previous command' }));
    expect(input()).toHaveValue('echo first');
    expect(input()).toHaveFocus();

    await user.click(within(toolbar).getByRole('button', { name: 'Next command' }));
    expect(input()).toHaveValue('echo second');
    expect(input()).toHaveFocus();

    await user.clear(input());
    await user.type(input(), 'cd pro');
    await user.click(within(toolbar).getByRole('button', { name: 'Autocomplete command or path' }));
    expect(input()).toHaveValue('cd projects/');
    expect(input()).toHaveFocus();

    await user.click(within(toolbar).getByRole('button', { name: 'Run help command' }));
    expect(lines()).toContain('Commands:');
    expect(input()).toHaveFocus();

    await user.click(within(toolbar).getByRole('button', { name: 'Clear terminal screen' }));
    expect(lines()).toEqual([]);
    expect(input()).toHaveFocus();
  });
});
