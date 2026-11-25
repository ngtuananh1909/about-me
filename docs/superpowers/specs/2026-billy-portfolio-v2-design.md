# Billy Portfolio V2: design spec

Approved by the owner on 2026-11-25. Source brief: the "Master Task" prompt. This file records the decisions that govern the build.

## Goal

Rebuild the portfolio as a static Astro + React + TypeScript + Tailwind site that follows the Google Stitch design. Two modes share one typed content layer: a project-first Professional Mode and a Hyprland/Waybar-style Developer Mode. English is the default; Vietnamese lives under `/vi/`.

## Owner decisions

1. Featured order: FinPilot (dominant), tool-check-tkb, Scrum, Deadline Slayer, form-filled, My-Hyprland.
2. No Codeforces handle. The card reads "Codeforces profile not linked yet" and links to LeetCode.
3. Contact email `nta1909k7@gmail.com`. No phone number anywhere.
4. Hero photo: `public/assets/avatar4.png` (a JPEG with a `.png` extension).
5. Smart5 is a private repo: ship clearly labelled sample content, no repo link, no metrics, no outcomes.
6. Execution: native, with fresh-reviewer phase reviews after Tasks 11, 18 and 22 and a whole-branch review at the end. Local commits are allowed on `feat/portfolio-v2`. Never push, merge or deploy.

## Scope

- Professional Mode: `/`, `/projects/`, `/projects/[slug]/`.
- Developer Mode: `/desktop/` with Waybar, launcher, dock, floating windows and six apps (Terminal, Projects, Developer Stats, My Setup, Hobbies, QR Generator) plus a Welcome window. Below 768px it becomes a launcher with full-screen apps.
- `/tools/qr/`, a bilingual 404, and a command palette on Ctrl/Cmd+K.
- Legacy URLs `/qr.html` and `/game.html` keep working.

## Excluded

Backend, API routes, serverless functions, databases, auth, CMS, analytics, a file-manager app, a settings app, standalone biography/experience/achievements/resume/contact pages, tiling or multi-workspace management, fake hardware telemetry, achievement filters.

## Architecture

- Astro `output: 'static'`, `trailingSlash: 'always'`, i18n `en` (default, no prefix) and `vi`.
- Tailwind 4 through `@tailwindcss/vite`, semantic CSS variables for light and dark themes, class-based dark mode.
- Content in YAML under `src/content/`, validated by Zod schemas in `src/content.config.ts`; each item carries a non-rendered `sources` list.
- Professional pages ship small vanilla scripts. React loads only for the palette (on demand), the QR tool and the desktop (`client:only`).
- Desktop: pure window-manager reducer, pointer-event drag/resize, keyboard alternatives.
- Terminal: pure parser, read-only virtual filesystem and command registry. No `eval`, no `innerHTML`.
- Stats: build-time snapshot plus a browser path (cache, then live GitHub, then snapshot). The site renders when the APIs fail.

## Content rules

- Do not invent metrics, skills, achievements, contacts or social URLs.
- Missing optional data hides its UI (no Resume button, no LinkedIn, no empty case-study sections).
- Placeholders are always labelled. Fixture stats show a "Fixture data" badge.
- Vietnamese copy is written by the assistant and flagged for owner review in `CONTENT-TODO.md`.

## Non-functional targets

WCAG AA; touch targets of at least 44px on mobile; no horizontal overflow from 320px to 1920px; no console errors; homepage initial JS at most 15 KB gzip (measured); Lighthouse mobile scores measured and reported, not claimed.
