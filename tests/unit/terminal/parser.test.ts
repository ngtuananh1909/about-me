import { describe, expect, it } from 'vitest';
import {
  MAX_INPUT_LENGTH,
  limitInput,
  normalizeInput,
  parseCommandLine,
  sanitizeInput,
} from '../../../src/features/terminal/parser';

const command = (name: string, ...args: string[]) => ({ kind: 'command', name, args });

describe('parseCommandLine', () => {
  it('has a limit of 512 characters', () => {
    expect(MAX_INPUT_LENGTH).toBe(512);
  });

  it.each(['', ' ', '   ', '\t', ' \t ', '\n', ' \r\n '])('treats %j as an empty line', (input) => {
    expect(parseCommandLine(input)).toEqual({ kind: 'empty' });
  });

  it('splits a name and its arguments on whitespace', () => {
    expect(parseCommandLine('ls')).toEqual(command('ls'));
    expect(parseCommandLine('cat a.md b.md')).toEqual(command('cat', 'a.md', 'b.md'));
    expect(parseCommandLine('  cd   projects  ')).toEqual(command('cd', 'projects'));
    expect(parseCommandLine('echo\ta\tb')).toEqual(command('echo', 'a', 'b'));
  });

  describe('quotes and escapes', () => {
    it('keeps spaces inside double quotes', () => {
      expect(parseCommandLine('echo "hello world"')).toEqual(command('echo', 'hello world'));
    });

    it('keeps spaces inside single quotes and does not read escapes there', () => {
      expect(parseCommandLine("echo 'a b\\n'")).toEqual(command('echo', 'a b\\n'));
    });

    it('joins a quoted part to the text next to it, as a shell does', () => {
      expect(parseCommandLine('echo a"b c"d')).toEqual(command('echo', 'ab cd'));
      expect(parseCommandLine("echo 'a b'c")).toEqual(command('echo', 'a bc'));
    });

    it('reads a backslash before a space as part of the word', () => {
      expect(parseCommandLine('echo a\\ b')).toEqual(command('echo', 'a b'));
    });

    it('reads \\" and \\\\ inside double quotes, and leaves other backslashes alone', () => {
      expect(parseCommandLine('echo "say \\"hi\\""')).toEqual(command('echo', 'say "hi"'));
      expect(parseCommandLine('echo "a\\\\b"')).toEqual(command('echo', 'a\\b'));
      expect(parseCommandLine('echo "a\\nb"')).toEqual(command('echo', 'a\\nb'));
    });

    it('keeps an empty quoted argument', () => {
      expect(parseCommandLine('echo "" x')).toEqual(command('echo', '', 'x'));
    });

    it('allows a quoted command name', () => {
      expect(parseCommandLine('"ls" projects')).toEqual(command('ls', 'projects'));
    });

    it('keeps a lone trailing backslash as a character', () => {
      expect(parseCommandLine('echo a\\')).toEqual(command('echo', 'a\\'));
    });

    it.each([
      ['echo "unfinished', '"'],
      ["echo 'unfinished", "'"],
      ['echo "a\\"', '"'],
    ])('reports an unmatched quote in %j', (input, quote) => {
      expect(parseCommandLine(input)).toEqual({
        kind: 'error',
        error: 'unterminated-quote',
        quote,
      });
    });
  });

  describe('shell syntax is plain text here, because nothing is ever interpreted', () => {
    it.each([
      ['ls | grep a', 'ls', ['|', 'grep', 'a']],
      ['echo a; rm -rf /', 'echo', ['a;', 'rm', '-rf', '/']],
      ['echo $HOME $(whoami) `id`', 'echo', ['$HOME', '$(whoami)', '`id`']],
      ['echo > file', 'echo', ['>', 'file']],
      ['echo *', 'echo', ['*']],
      ['echo ~root', 'echo', ['~root']],
    ])('%j', (input, name, args) => {
      expect(parseCommandLine(input)).toEqual(command(name, ...args));
    });
  });

  describe('hostile input stays text', () => {
    it('does not treat markup as anything but words', () => {
      expect(parseCommandLine('<img src=x onerror=alert(1)>')).toEqual(
        command('<img', 'src=x', 'onerror=alert(1)>'),
      );
      expect(parseCommandLine('<script>alert(1)</script>')).toEqual(
        command('<script>alert(1)</script>'),
      );
    });

    it.each(['__proto__', 'constructor', 'toString', 'hasOwnProperty'])(
      'returns %s as an ordinary name',
      (name) => {
        expect(parseCommandLine(`${name} x`)).toEqual(command(name, 'x'));
      },
    );
  });

  describe('length', () => {
    it('accepts exactly the limit', () => {
      const line = `echo ${'a'.repeat(MAX_INPUT_LENGTH - 5)}`;
      expect(line.length).toBe(MAX_INPUT_LENGTH);
      expect(parseCommandLine(line).kind).toBe('command');
    });

    it('refuses one character more', () => {
      const line = `echo ${'a'.repeat(MAX_INPUT_LENGTH - 4)}`;
      expect(parseCommandLine(line)).toEqual({ kind: 'error', error: 'too-long' });
    });

    it('refuses 10,000 characters without reading them', () => {
      expect(parseCommandLine('x'.repeat(10_000))).toEqual({ kind: 'error', error: 'too-long' });
      expect(parseCommandLine(`"${'y'.repeat(10_000)}`)).toEqual({
        kind: 'error',
        error: 'too-long',
      });
    });

    it('decides about length before it reports a quote error', () => {
      expect(parseCommandLine(`"${'y'.repeat(600)}`)).toEqual({ kind: 'error', error: 'too-long' });
    });
  });

  it('keeps Vietnamese letters and emoji in words', () => {
    expect(parseCommandLine('echo Xin chào 😀 ứng-dụng')).toEqual(
      command('echo', 'Xin', 'chào', '😀', 'ứng-dụng'),
    );
  });
});

describe('sanitizeInput', () => {
  it('turns line breaks and tabs into single spaces, as a pasted block is read as one line', () => {
    expect(sanitizeInput('a\nb')).toBe('a b');
    expect(sanitizeInput('a\r\nb')).toBe('a b');
    expect(sanitizeInput('a\n\n\nb')).toBe('a b');
    expect(sanitizeInput('a\tb')).toBe('a b');
    expect(sanitizeInput('line one\nline two\nline three')).toBe('line one line two line three');
  });

  it('removes control characters, including the escape that starts terminal colour codes', () => {
    expect(sanitizeInput('a\u0000b')).toBe('ab');
    expect(sanitizeInput('\u001b[31mred')).toBe('[31mred');
    expect(sanitizeInput('a\u007fb')).toBe('ab');
    expect(sanitizeInput('a\u0007b')).toBe('ab');
  });

  it('removes characters that reorder or hide text', () => {
    expect(sanitizeInput('a\u202eb')).toBe('ab'); // right-to-left override
    expect(sanitizeInput('a\u2066b\u2069')).toBe('ab');
    expect(sanitizeInput('a\u200bb')).toBe('ab'); // zero-width space
    expect(sanitizeInput('\ufeffa')).toBe('a');
  });

  it('keeps ordinary text, Vietnamese letters and emoji exactly as typed', () => {
    for (const text of ['ls -la ~/projects', 'Xin chào, Việt Nam', 'ứng dụng 😀', '<b>hi</b>']) {
      expect(sanitizeInput(text)).toBe(text);
    }
  });

  it('does not trim, so the caret does not jump while typing', () => {
    expect(sanitizeInput('ls ')).toBe('ls ');
    expect(sanitizeInput(' ls')).toBe(' ls');
  });

  it('is idempotent', () => {
    const once = sanitizeInput('a\n\u202eb\u0000\tc');
    expect(sanitizeInput(once)).toBe(once);
  });

  it('never makes the text longer', () => {
    const input = 'a\r\n\r\nb\u0000\tc'.repeat(50);
    expect(sanitizeInput(input).length).toBeLessThanOrEqual(input.length);
  });
});

describe('limitInput', () => {
  it('leaves text up to the limit exactly as it is', () => {
    expect(limitInput('')).toBe('');
    expect(limitInput('ls')).toBe('ls');
    expect(limitInput('a'.repeat(MAX_INPUT_LENGTH))).toBe('a'.repeat(MAX_INPUT_LENGTH));
  });

  it('cuts longer text to the limit', () => {
    expect(limitInput('a'.repeat(MAX_INPUT_LENGTH + 1)).length).toBe(MAX_INPUT_LENGTH);
    expect(limitInput('b'.repeat(10_000)).length).toBe(MAX_INPUT_LENGTH);
  });

  it('never ends in half of an emoji: a pair of surrogates stays whole or goes entirely', () => {
    // 511 plain letters leave room for one unit, so a two-unit emoji cannot fit and must not be split.
    const text = `${'a'.repeat(MAX_INPUT_LENGTH - 1)}😀`;
    const cut = limitInput(text);
    expect(cut).toBe('a'.repeat(MAX_INPUT_LENGTH - 1));
    expect(cut).not.toMatch(/[\ud800-\udbff]$/);
    const emoji = limitInput('😀'.repeat(400));
    expect(emoji.length).toBeLessThanOrEqual(MAX_INPUT_LENGTH);
    expect(emoji).toMatch(/^(?:😀)+$/u);
  });

  it('keeps an emoji that ends exactly at the limit', () => {
    const text = `${'a'.repeat(MAX_INPUT_LENGTH - 2)}😀`;
    expect(limitInput(text)).toBe(text);
  });
});

describe('normalizeInput', () => {
  it('cleans first and cuts after, so removed characters do not count against the limit', () => {
    const text = `${'\u200b'.repeat(100)}${'a'.repeat(MAX_INPUT_LENGTH)}`;
    expect(normalizeInput(text)).toBe('a'.repeat(MAX_INPUT_LENGTH));
  });

  it('turns a pasted block into one line within the limit', () => {
    const block = Array.from({ length: 50 }, (_, i) => `line ${i}`).join('\n');
    const result = normalizeInput(block);
    expect(result).not.toContain('\n');
    expect(result.length).toBeLessThanOrEqual(MAX_INPUT_LENGTH);
  });
});
