# Billy Portfolio V2 Implementation Plan

> For agentic workers: use superpowers:executing-plans. Per-task loop: write failing tests, watch them fail, implement, watch them pass, run `npm run verify:quick`, append to `docs/task-log.md`, commit locally.

**Goal:** Build the static Astro portfolio described in `docs/superpowers/specs/2026-billy-portfolio-v2-design.md`.

**Spec:** `docs/superpowers/specs/2026-billy-portfolio-v2-design.md`

## Global constraints

- npm with `package-lock.json`; `engines.node >=22.23.4`; TypeScript `^6`.
- Runtime dependencies: `astro`, `@astrojs/react`, `@astrojs/sitemap`, `react`, `react-dom`, `lucide-react`, `qrcode`. Any other dependency needs a recorded reason.
- External links: `target="_blank" rel="noopener noreferrer"` plus a screen-reader "(opens in new tab)". Data URLs are `https:` or `mailto:` only.
- No `innerHTML`, `eval` or `new Function`. `GITHUB_TOKEN` is read only in server or build code.
- Never edit `stitch_billy_portfolio_v2/`, the `.zip`, `public/assets/*` or `.remember/`.
- Storage keys use the `billy:` prefix. Site URL `https://ngtuananh.vercel.app`. Terminal prompt `billy@arch:~$`.
- Scripts: `dev`, `build`, `preview`, `check`, `lint`, `format:check`, `test`, `test:e2e`, `test:links`, `verify:quick` (check + lint + test), `verify` (quick + build + links + e2e).

## Review focus

1. `localStorage` throws or is unavailable: defaults apply, nothing crashes (Task 6).
2. The viewport shrinks after a window was dragged near an edge: the titlebar stays reachable (Task 14).
3. Terminal input `<img src=x onerror=alert(1)>`, pasted newlines or 10 000 characters is shown as text, capped and harmless (Task 16).
4. Vietnamese diacritics: "ung dung" matches "ứng dụng" in search and palette; QR input length is counted in UTF-8 bytes (Tasks 9, 11, 12).
5. GitHub API returns 403, malformed JSON or hangs: the UI falls back to the snapshot with no console errors (Task 19).

## Tasks

| # | Phase | Task | Depends on |
|---|---|---|---|
| 1 | P00 | Baseline, branch, repository hygiene | none |
| 2 | P00 | Astro scaffold, tooling, smoke tests | 1 |
| 3 | P01 | Design tokens and UI primitives | 2 |
| 4 | P01 | Content model and migrated content | 3 |
| 5 | P01 | i18n dictionaries and path helpers | 4 |
| 6 | P02/P04 | Layout, SEO head, theme and locale preferences, header, footer | 5 |
| 7 | P02 | Hero and Featured Projects Bento | 6 |
| 8 | P02 | Tech stack, experience, focus, Dev Mode card, achievements and image viewer | 7 |
| 9 | P03 | Projects listing with search and filters | 8 |
| 10 | P03 | Case study pages | 9 |
| 11 | P04 | Command palette (phase review 1) | 10 |
| 12 | P05 | QR generator and `/tools/qr` | 11 |
| 13 | P05 | Desktop route, shell, window-manager core | 12 |
| 14 | P05 | Drag, resize, bounds, keyboard control | 13 |
| 15 | P05 | Launcher, boot screen, desktop palette | 14 |
| 16 | P06 | Terminal engine and app | 15 |
| 17 | P06 | Portfolio commands and Easter eggs | 16 |
| 18 | P07 | Projects, My Setup, Hobbies apps (phase review 2) | 17 |
| 19 | P08 | Stats data layer, build snapshot, homepage Developer Activity | 18 |
| 20 | P08 | Developer Stats app, terminal `github` and `codeforces` | 19 |
| 21 | P09 | Mobile Developer Mode | 20 |
| 22 | P10 | 404, SEO, headers, cross-cutting sweep (phase review 3) | 21 |
| 23 | P11 | Visual fidelity pass against Stitch | 22 |
| 24 | P11 | Docs, full verification, whole-branch review, final audit | 23 |

Per-task file lists, interfaces and tests are in the approved plan message and are mirrored in the commit history, one commit per task.
