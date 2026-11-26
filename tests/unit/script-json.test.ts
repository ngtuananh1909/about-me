import { describe, expect, it } from 'vitest';
import { toScriptJson } from '../../src/lib/script-json';

describe('toScriptJson', () => {
  it('round-trips ordinary data', () => {
    const value = { a: 1, b: ['x', null, true], c: { d: 'Ứng dụng' } };
    expect(JSON.parse(toScriptJson(value))).toEqual(value);
  });

  it('can never close the script element, whatever the text contains', () => {
    const hostile = {
      title: '</script><img src=x onerror=alert(1)>',
      upper: '</SCRIPT>',
      spaced: '</ script >',
    };
    const output = toScriptJson(hostile);
    expect(output.toLowerCase()).not.toContain('</script');
    expect(output).not.toContain('<');
    expect(JSON.parse(output)).toEqual(hostile);
  });

  it('cannot open an HTML comment or be read as markup', () => {
    const value = { text: '<!-- hidden --> & <b>bold</b>' };
    const output = toScriptJson(value);
    expect(output).not.toContain('<!--');
    expect(output).not.toMatch(/[<>&]/);
    expect(JSON.parse(output)).toEqual(value);
  });

  it('escapes the line separators that older parsers treat as newlines', () => {
    const value = { text: 'a\u2028b\u2029c' };
    const output = toScriptJson(value);
    expect(output).not.toContain('\u2028');
    expect(output).not.toContain('\u2029');
    expect(JSON.parse(output)).toEqual(value);
  });

  it('keeps emoji and other astral characters intact', () => {
    const value = { text: 'play 🎮 ok' };
    expect(JSON.parse(toScriptJson(value))).toEqual(value);
  });
});
