import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync('src/styles/global.css', 'utf8');

/** Returns the declarations of the first rule whose selector is exactly `selector`. */
function readTokenBlock(selector: string): Map<string, string> {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = new RegExp(`(?:^|\\n)${escaped}\\s*\\{([^}]*)\\}`).exec(css);
  if (!match) throw new Error(`No ${selector} block found in global.css`);
  const tokens = new Map<string, string>();
  for (const declaration of match[1].matchAll(/--([a-z0-9-]+)\s*:\s*(#[0-9a-fA-F]{6})\s*;/g)) {
    tokens.set(declaration[1], declaration[2]);
  }
  return tokens;
}

function luminance(hex: string): number {
  const channels = [1, 3, 5].map((index) => parseInt(hex.slice(index, index + 2), 16) / 255);
  const [r, g, b] = channels.map((value) =>
    value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4,
  );
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(foreground: string, background: string): number {
  const [lighter, darker] = [luminance(foreground), luminance(background)].sort((a, b) => b - a);
  return (lighter + 0.05) / (darker + 0.05);
}

/** Foreground/background pairs the UI actually renders as text. */
const textPairs: Array<[foreground: string, background: string]> = [
  ['on-surface', 'surface'],
  ['on-surface-variant', 'surface-container-lowest'],
  ['on-surface-variant', 'surface-container'],
  ['primary', 'surface-container-lowest'],
  ['on-primary', 'primary'],
  ['tertiary', 'surface-container'],
  ['error', 'surface-container-lowest'],
];

describe.each([
  ['light', ':root'],
  ['dark', '.dark'],
])('%s theme tokens', (_name, selector) => {
  const tokens = readTokenBlock(selector);

  it.each(textPairs)('%s on %s meets WCAG AA (4.5:1)', (foreground, background) => {
    const fg = tokens.get(foreground);
    const bg = tokens.get(background);
    expect(fg, `--${foreground} is defined`).toBeDefined();
    expect(bg, `--${background} is defined`).toBeDefined();
    expect(contrast(fg!, bg!)).toBeGreaterThanOrEqual(4.5);
  });
});

describe('theme parity', () => {
  it('defines the same token names in light and dark', () => {
    const light = [...readTokenBlock(':root').keys()].sort();
    const dark = [...readTokenBlock('.dark').keys()].sort();
    expect(dark).toEqual(light);
  });

  it('keeps the Arch brand colours from the design system', () => {
    const light = readTokenBlock(':root');
    expect(light.get('arch-blue')?.toLowerCase()).toBe('#1793d1');
    expect(light.get('primary')?.toLowerCase()).toBe('#00628e');
  });
});
