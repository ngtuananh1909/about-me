/**
 * Content URLs must be absolute https: or mailto: links. Anything else (http:, javascript:,
 * data:, protocol-relative or relative paths) is rejected before it reaches an href.
 */
export function isSafeExternalUrl(value: string): boolean {
  return /^(https:\/\/[^\s/]|mailto:[^\s@]+@[^\s@]+)/.test(value) && !/\s/.test(value);
}
