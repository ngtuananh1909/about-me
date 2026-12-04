import { describe, expect, it } from 'vitest';
import config from '../../astro.config.mjs';

describe('astro config', () => {
  it('targets the production site URL', () => {
    expect(config.site).toBe('https://ngtuananh.vercel.app');
  });

  it('builds static output with trailing slashes', () => {
    expect(config.output).toBe('static');
    expect(config.trailingSlash).toBe('always');
  });

  it('uses English as the unprefixed default locale next to Vietnamese', () => {
    expect(config.i18n?.defaultLocale).toBe('en');
    expect(config.i18n?.locales).toEqual(['en', 'vi']);
    expect(config.i18n?.routing).toEqual({ prefixDefaultLocale: false });
  });

  it('self-hosts the three design-system fonts with the Vietnamese subset', () => {
    const fonts = config.fonts ?? [];
    expect(fonts.map((font) => font.name)).toEqual(['Space Grotesk', 'Inter', 'JetBrains Mono']);
    for (const font of fonts) {
      expect(font.subsets).toContain('vietnamese');
    }
  });

  it('keeps the GitHub token a server-side secret', () => {
    const schema = config.env?.schema as Record<string, { context: string; access: string }>;
    expect(schema.GITHUB_TOKEN).toMatchObject({ context: 'server', access: 'secret' });
  });
});
