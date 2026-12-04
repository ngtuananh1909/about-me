/**
 * Reading a line typed into the terminal. Pure functions with no DOM.
 *
 * The terminal never runs what is typed as code. The parser only splits a line into a command name
 * and its arguments, with the quoting rules of a shell; pipes, `$VARIABLES`, redirections and
 * wildcards are not shell syntax here, they are ordinary words that a command may print back. The
 * result is always plain strings, and the UI shows them as text.
 */

/** The longest line the terminal accepts, in characters. Longer lines are refused, not shortened. */
export const MAX_INPUT_LENGTH = 512;

export type ParseResult =
  | { kind: 'empty' }
  | { kind: 'command'; name: string; args: string[] }
  | { kind: 'error'; error: 'too-long' }
  | { kind: 'error'; error: 'unterminated-quote'; quote: '"' | "'" };

const WHITESPACE = /\s/;

/**
 * Split a line into a command name and its arguments. Single quotes keep everything inside as
 * written. Inside double quotes a backslash only escapes `"` and `\`. Outside quotes a backslash
 * escapes the next character. A quoted part joins the text next to it, so `a"b c"d` is one word.
 * The length is checked first, so a huge paste is never read.
 */
export function parseCommandLine(input: string): ParseResult {
  if (input.length > MAX_INPUT_LENGTH) return { kind: 'error', error: 'too-long' };

  const words: string[] = [];
  let current = '';
  // A word that has begun, even if still empty: `""` is an empty argument, not nothing.
  let inWord = false;
  let quote: '"' | "'" | null = null;

  for (let index = 0; index < input.length; index += 1) {
    const char = input[index]!;

    if (quote === "'") {
      if (char === "'") quote = null;
      else current += char;
    } else if (quote === '"') {
      if (char === '"') {
        quote = null;
      } else if (char === '\\' && (input[index + 1] === '"' || input[index + 1] === '\\')) {
        current += input[index + 1];
        index += 1;
      } else {
        current += char;
      }
    } else if (WHITESPACE.test(char)) {
      if (inWord) {
        words.push(current);
        current = '';
        inWord = false;
      }
    } else if (char === '"' || char === "'") {
      quote = char;
      inWord = true;
    } else if (char === '\\') {
      inWord = true;
      if (index + 1 < input.length) {
        current += input[index + 1];
        index += 1;
      } else {
        current += char; // a lone trailing backslash is just a backslash
      }
    } else {
      current += char;
      inWord = true;
    }
  }

  if (quote !== null) return { kind: 'error', error: 'unterminated-quote', quote };
  if (inWord) words.push(current);
  if (words.length === 0) return { kind: 'empty' };
  const [name, ...args] = words;
  return { kind: 'command', name: name!, args };
}

// Characters that move, hide or reorder text. Zero-width joiners (200C, 200D) are kept: emoji
// sequences and some scripts need them.
const INVISIBLE = /[\u200b\u200e\u200f\u202a-\u202e\u2060-\u2064\u2066-\u2069\ufeff]/g;
// Matching control characters is the point of this pattern.
// eslint-disable-next-line no-control-regex
const CONTROL = /[\u0000-\u001f\u007f-\u009f]/g;
const LINE_BREAKS = /[\r\n\t\v\f\u2028\u2029]+/g;

/**
 * Clean a value on its way into the input field. Pasted line breaks and tabs become one space
 * (a block of text is read as one line), and control characters, the escape that starts terminal
 * colour codes, and characters that reorder or hide text are removed. Ordinary text is untouched,
 * and nothing is trimmed, so the caret does not jump while the visitor types.
 */
export function sanitizeInput(value: string): string {
  return value.replace(LINE_BREAKS, ' ').replace(CONTROL, '').replace(INVISIBLE, '');
}

/**
 * Cut text to the longest line the terminal accepts. A character made of two UTF-16 units (an
 * emoji) is kept whole or dropped whole, never split, so the line cannot end in half a character.
 */
export function limitInput(value: string): string {
  if (value.length <= MAX_INPUT_LENGTH) return value;
  let end = MAX_INPUT_LENGTH;
  const last = value.charCodeAt(end - 1);
  // A high surrogate at the cut has lost its pair: leave it out.
  if (last >= 0xd800 && last <= 0xdbff) end -= 1;
  return value.slice(0, end);
}

/** Everything a value goes through on its way into the field: cleaned first, then limited. */
export function normalizeInput(value: string): string {
  return limitInput(sanitizeInput(value));
}
