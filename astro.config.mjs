// @ts-check
import { defineConfig, envField, fontProviders } from 'astro/config';
import react from '@astrojs/react';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';
import { sitemapFilter } from './src/lib/seo/sitemap-filter.ts';

const googleFont = fontProviders.google();

export default defineConfig({
  site: 'https://ngtuananh.vercel.app',
  output: 'static',
  trailingSlash: 'always',
  // 'jsx' (the Astro 7 default) strips whitespace between inline elements.
  compressHTML: true,
  i18n: {
    locales: ['en', 'vi'],
    defaultLocale: 'en',
    routing: { prefixDefaultLocale: false },
  },
  integrations: [
    react(),
    sitemap({
      // Leaves out the 404 page and the noindex sample case studies.
      filter: sitemapFilter,
      i18n: {
        defaultLocale: 'en',
        locales: { en: 'en-US', vi: 'vi-VN' },
      },
    }),
  ],
  fonts: [
    {
      provider: googleFont,
      name: 'Space Grotesk',
      cssVariable: '--font-space-grotesk',
      weights: [500, 600, 700],
      styles: ['normal'],
      subsets: ['latin', 'latin-ext', 'vietnamese'],
      fallbacks: ['ui-sans-serif', 'system-ui', 'sans-serif'],
    },
    {
      provider: googleFont,
      name: 'Inter',
      cssVariable: '--font-inter',
      weights: [400, 500, 600],
      styles: ['normal'],
      subsets: ['latin', 'latin-ext', 'vietnamese'],
      fallbacks: ['ui-sans-serif', 'system-ui', 'sans-serif'],
    },
    {
      provider: googleFont,
      name: 'JetBrains Mono',
      cssVariable: '--font-jetbrains-mono',
      weights: [400, 500],
      styles: ['normal'],
      subsets: ['latin', 'latin-ext', 'vietnamese'],
      fallbacks: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
    },
  ],
  env: {
    schema: {
      // Optional build-time token for the GitHub GraphQL contribution calendar. Never sent to the browser.
      GITHUB_TOKEN: envField.string({ context: 'server', access: 'secret', optional: true }),
      // live: call APIs at build time. fixture: use tests/fixtures. none: skip network entirely.
      STATS_SOURCE: envField.enum({
        context: 'server',
        access: 'public',
        values: ['live', 'fixture', 'none'],
        default: 'live',
      }),
    },
  },
  vite: {
    plugins: [tailwindcss()],
  },
  security: {
    csp: true,
  },
});
