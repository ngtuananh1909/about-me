import { describe, expect, it } from 'vitest';
import { isSafeExternalUrl } from '../../src/lib/url';

describe('isSafeExternalUrl', () => {
  it.each([
    'https://github.com/ngtuananh1909',
    'https://scrum-kappa-eight.vercel.app',
    'mailto:nta1909k7@gmail.com',
  ])('accepts %s', (url) => {
    expect(isSafeExternalUrl(url)).toBe(true);
  });

  it.each([
    'http://example.com',
    'javascript:alert(1)',
    'data:text/html,<script>alert(1)</script>',
    'vbscript:msgbox(1)',
    '//example.com',
    '/relative/path',
    'github.com/ngtuananh1909',
    '',
    '  https://example.com',
  ])('rejects %j', (url) => {
    expect(isSafeExternalUrl(url)).toBe(false);
  });
});
