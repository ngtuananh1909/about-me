/**
 * Validation for the QR generator. Pure functions, no DOM, so the limits are easy to test.
 *
 * The size limit is the capacity of the largest QR code (version 40) at error correction level M,
 * which the renderer uses: 2331 bytes. It is a limit on UTF-8 BYTES, not characters. A Vietnamese
 * letter such as "ứ" is one character but three bytes, so counting characters would accept text
 * that cannot be encoded. This module must never use the search normaliser, which strips accents.
 */

export const QR_MAX_BYTES = 2331;

export type QrValidation =
  { ok: true; value: string; isUrl: boolean } | { ok: false; error: 'empty' | 'too-long' };

const encoder = new TextEncoder();

/** The number of bytes the text takes in UTF-8, which is how the QR encoder stores it. */
export function utf8ByteLength(text: string): number {
  return encoder.encode(text).length;
}

/** True for a plain http or https link with a host and no spaces. */
function isHttpUrl(value: string): boolean {
  if (!/^https?:\/\/\S+$/i.test(value)) return false;
  try {
    const { protocol, hostname } = new URL(value);
    return (protocol === 'http:' || protocol === 'https:') && hostname !== '';
  } catch {
    return false;
  }
}

/** Decide whether the text can become a QR code. The text is trimmed; line breaks inside stay. */
export function validateQrInput(raw: string): QrValidation {
  const value = raw.trim();
  if (value === '') return { ok: false, error: 'empty' };
  if (utf8ByteLength(value) > QR_MAX_BYTES) return { ok: false, error: 'too-long' };
  return { ok: true, value, isUrl: isHttpUrl(value) };
}
