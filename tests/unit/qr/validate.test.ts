import QRCode from 'qrcode';
import { describe, expect, it } from 'vitest';
import {
  QR_MAX_BYTES,
  utf8ByteLength,
  validateQrInput,
} from '../../../src/features/qr-generator/validate';

describe('utf8ByteLength', () => {
  it('counts bytes, not characters', () => {
    expect(utf8ByteLength('abc')).toBe(3);
    expect(utf8ByteLength('ứ')).toBe(3); // one character, three bytes
    expect(utf8ByteLength('đ')).toBe(2);
    expect(utf8ByteLength('😀')).toBe(4); // two UTF-16 units, four bytes
    expect(utf8ByteLength('')).toBe(0);
  });

  it('counts a combining accent as the extra bytes it really takes', () => {
    // "ứ" written as u + horn + acute (three code points) is 1 + 2 + 2 = 5 bytes, not 3.
    const decomposed = 'ứ'.normalize('NFD');
    expect(decomposed.length).toBeGreaterThan(1);
    expect(utf8ByteLength(decomposed)).toBe(new TextEncoder().encode(decomposed).length);
  });
});

describe('validateQrInput', () => {
  it('rejects empty input', () => {
    expect(validateQrInput('')).toEqual({ ok: false, error: 'empty' });
  });

  it.each([' ', '   ', '\t', '\n', ' \n\t '])('rejects whitespace-only input %j', (raw) => {
    expect(validateQrInput(raw)).toEqual({ ok: false, error: 'empty' });
  });

  it('trims the text it will encode', () => {
    expect(validateQrInput('  hello  ')).toEqual({ ok: true, value: 'hello', isUrl: false });
  });

  it('keeps line breaks inside the text', () => {
    expect(validateQrInput('a\nb')).toMatchObject({ ok: true, value: 'a\nb' });
  });

  it('recognises http and https links', () => {
    expect(validateQrInput('https://example.com')).toMatchObject({ ok: true, isUrl: true });
    expect(validateQrInput('http://example.com/a?b=c#d')).toMatchObject({ ok: true, isUrl: true });
    expect(validateQrInput('  https://example.com  ')).toMatchObject({
      ok: true,
      value: 'https://example.com',
      isUrl: true,
    });
  });

  it.each([
    'example.com',
    'ftp://example.com',
    'javascript:alert(1)',
    'https://',
    'https://exa mple.com',
    'hello https://example.com',
    'mailto:nta1909k7@gmail.com',
  ])('does not call %j a link', (raw) => {
    expect(validateQrInput(raw)).toMatchObject({ ok: true, isUrl: false });
  });

  it('accepts Vietnamese text', () => {
    expect(validateQrInput('Xin chào, Việt Nam')).toMatchObject({ ok: true, isUrl: false });
  });

  it('accepts text that would not parse as a link but is plain content', () => {
    expect(validateQrInput('<img src=x onerror=alert(1)>')).toMatchObject({ ok: true });
  });
});

describe('the size limit', () => {
  it('is the capacity of the largest QR code at error correction M', () => {
    expect(QR_MAX_BYTES).toBe(2331);
  });

  it('accepts exactly the limit and rejects one byte more (ASCII)', () => {
    expect(validateQrInput('a'.repeat(QR_MAX_BYTES)).ok).toBe(true);
    expect(validateQrInput('a'.repeat(QR_MAX_BYTES + 1))).toEqual({
      ok: false,
      error: 'too-long',
    });
  });

  // Review focus 4: the limit is in UTF-8 bytes. 777 Vietnamese characters already fill it, and
  // a check on `.length` would wrongly let 778 through.
  it('counts Vietnamese characters in UTF-8 bytes, not in characters', () => {
    const atLimit = 'ứ'.repeat(777);
    const overLimit = 'ứ'.repeat(778);
    expect(atLimit.length).toBe(777);
    expect(utf8ByteLength(atLimit)).toBe(QR_MAX_BYTES);
    expect(validateQrInput(atLimit).ok).toBe(true);
    expect(overLimit.length).toBeLessThan(QR_MAX_BYTES);
    expect(validateQrInput(overLimit)).toEqual({ ok: false, error: 'too-long' });
  });

  it('counts emoji as four bytes each', () => {
    const atLimit = '😀'.repeat(582) + 'abc'; // 582 * 4 + 3 = 2331
    expect(utf8ByteLength(atLimit)).toBe(QR_MAX_BYTES);
    expect(validateQrInput(atLimit).ok).toBe(true);
    expect(validateQrInput(`${atLimit}a`)).toEqual({ ok: false, error: 'too-long' });
  });

  it('measures the trimmed text, so padding cannot push valid text over the limit', () => {
    expect(validateQrInput(`   ${'a'.repeat(QR_MAX_BYTES)}   `).ok).toBe(true);
  });

  it('agrees with the real library: the library encodes exactly what validation accepts', () => {
    const accepted = ['a'.repeat(QR_MAX_BYTES), 'ứ'.repeat(777), '😀'.repeat(582) + 'abc'];
    for (const text of accepted) {
      expect(validateQrInput(text).ok).toBe(true);
      expect(() => QRCode.create(text, { errorCorrectionLevel: 'M' })).not.toThrow();
    }
    const rejected = ['a'.repeat(QR_MAX_BYTES + 1), 'ứ'.repeat(778), '😀'.repeat(583)];
    for (const text of rejected) {
      expect(validateQrInput(text).ok).toBe(false);
      expect(() => QRCode.create(text, { errorCorrectionLevel: 'M' })).toThrow();
    }
  });
});
