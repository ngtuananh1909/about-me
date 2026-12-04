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

Tasks 1 to 11 are recorded in `docs/task-log.md` and the commit history, one commit per task. The detail for Tasks 12 to 24 is in the section below.

## Task detail, Tasks 12 to 24

Recorded here because the approved plan message is not in the repository. Tasks 1 to 11 are in `docs/task-log.md`. Items marked "Review 1" were added after the first phase review.

### Task 12: QR generator

- Files: `src/features/qr-generator/{validate.ts, render.ts, QrGenerator.tsx}`, `src/views/QrToolView.astro`, routes `/tools/qr/` and `/vi/tools/qr/`, `public/qr.html` (meta refresh plus a link).
- `validateQrInput(raw)` returns `{ok:true; value; isUrl}` or `{ok:false; error:'empty'|'too-long'}`. `QR_MAX_BYTES = 2331`, counted as UTF-8 bytes with `TextEncoder` (never `.length`, never the search normaliser).
- `renderQrToCanvas(canvas, text)` lazy-imports `qrcode` (error correction M, margin 2, 512px). `downloadCanvasAsPng(canvas, 'qrcode-billy.png')`.
- `QrGenerator {dict; variant: 'page'|'window'}`. Enter generates. Inline errors use `aria-invalid` and `aria-describedby`. The preview canvas has `role="img"`. Clear resets and focuses the input. Download is disabled until generated. Layout 7/5 at md and up. Copy: "All QR encoding runs locally in your browser."
- Tests: empty, whitespace, Vietnamese bytes, the max-size boundary (`QRCode.create` succeeds at the limit); the component with `qrcode` mocked; e2e download event with a `.png` name and PNG magic bytes; `/qr.html` lands on `/tools/qr/`.
- Remove the `/tools/qr/` pending entries. Restore the QR claim in `src/content/projects/billy-portfolio.yaml` (see Review 1, I-4).

### Task 13: Desktop route, shell, window-manager core

- Files: `src/features/desktop/{app-meta.ts, app-registry.tsx, window-manager.ts, geometry.ts, Desktop.tsx, DesktopShell.tsx, Waybar.tsx, Dock.tsx, Window.tsx}`, `src/features/apps/WelcomeApp.tsx`, `src/views/DesktopView.astro` (its own full-bleed layout), routes `/desktop/` and `/vi/desktop/`, `public/wallpapers/arch-abstract-{dark,light}.svg` (own design, not the Arch logo). The page uses `client:only="react"` with a static fallback.
- `AppId`, `APP_META` (welcome and qr to start), `desktopReducer(state, action)`, `createInitialDesktopState(viewport, openApps)`.
- `WindowState {appId; rect; restoreRect: Rect|null; z; status:'normal'|'minimized'|'maximized'}`. Actions: open, close, focus, minimize, toggleMaximize, move, resize, viewport. The z counter compacts past 1000.
- Waybar: static "1" workspace label, the focused window title, `billy@arch · Hyprland` with a live local clock, language link, theme menu and the Professional Mode exit. No fake hardware stats.
- Dock: open dot and active marker; focus returns to the dock button on close. `?app=` is parsed and unknown ids are ignored. The Welcome window shows a labelled "Anime avatar placeholder".
- Wire the palette's `apps` list and `registerAppOpener`. Review 1: move the palette data block out of `BaseLayout.astro` into one function or component that takes `apps`, so the desktop layout does not copy it.
- Tests: reducer (open focuses and raises, reopening a minimized window restores it, close refocuses the top window, maximize saves and restores the rect, z compaction); e2e (Welcome open by default, dock opens QR, click raises, minimize and restore, maximize and restore, the exit link goes to `/`).
- Remove the desktop pending entries.

### Task 14: Drag, resize, bounds, keyboard

- `useWindowDrag.ts`, `useWindowResize.ts`, `Window.tsx`. Geometry: `getWorkspaceRect`, `clampRect` (keeps at least 96px of the titlebar visible and enforces a minimum size), `cascadeRect`.
- Drag uses pointer events on the titlebar only, ignores buttons, links and inputs, sets `touch-action:none` and throttles with rAF. Resize handles: E, S, SE.
- Keyboard: Alt+Arrows move 16px; Alt+Shift+Arrows resize.
- Tests: `clampRect`; the `viewport` action re-clamps all windows and refits maximized ones; e2e (dragging a titlebar button does not drag, a drag off-screen clamps, the SE corner resizes, Alt+Arrow moves 16px, shrinking the viewport from 1440 to 800 keeps every titlebar visible, window text is selectable and scrollable).
- Review 1: scroll locking goes through the shared `lockScroll()` helper, never a direct `documentElement.style.overflow` write.

### Task 15: Launcher, boot screen, desktop palette

- `Launcher.tsx`, `BootScreen.tsx`. The Waybar "Apps" button opens a searchable launcher (`rankItems`, arrows, Enter, Escape).
- The boot screen shows short `[ OK ] … (simulated)` lines, is skippable by key, click or button, appears on the first visit only (`billy:desktop-booted`) and is skipped under reduced motion.
- Ctrl+K on the desktop opens the palette in place, and open-app actions open windows.
- Tests: first visit only, skip works, no boot under `reducedMotion:'reduce'`, launcher "qr" plus Enter opens QR, the palette's "Open QR Generator" opens the window.

### Task 16: Terminal engine

- Files under `src/features/terminal/`: `parser.ts`, `vfs.ts`, `registry.ts`, `complete.ts`, `commands/core.ts`, `useTerminal.ts`, `TerminalApp.tsx`. Terminal joins the dock; default open apps `['welcome','terminal']`; palette "Open Terminal".
- `parseCommandLine(input)` returns `{name,args}` or a parse error; `MAX_INPUT_LENGTH = 512`. The input element also carries `maxLength`, and pasted newlines are rejected or collapsed (Review focus 3).
- `buildVirtualFs(content)`, `resolvePath(cwd, target)`, `lookup(root, path)`, `HOME = '/home/billy'`.
- `TerminalCommand {name; summaryKey; run(args, ctx):{lines; effect?}; complete?}`; `executeLine(input, state, ctx)`; `completeInput(input, ctx):{value; candidates}`.
- Read-only VFS under `/home/billy/{README.md, projects/, skills/, dotfiles/, achievements.txt}`. Prompt `billy@arch:~$`.
- Commands: help, whoami, pwd, ls, cd, cat, tree, clear, history, echo, date. Arrow-key history; Tab completes. An unknown command prints `zsh: command not found: x` plus a Levenshtein suggestion at distance 2 or less.
- Output is React text nodes: no `eval`, no `innerHTML`.
- Tests: parser (quotes, empty, over-length), `resolvePath` (`~`, `..` at `/`, absolute, trailing slash), every command, autocomplete, a hostile-input component test, e2e (`cd projects`, `ls`, `cat finpilot.md`, arrow up recalls).

### Task 17: Portfolio commands and Easter eggs

- `commands/{portfolio.ts, fun.ts}` and a mobile quick-key row (Tab, up, down, help, clear).
- Commands: projects, skills, neofetch (verified setup only: Arch Linux, Hyprland, Kitty, zsh; session uptime; host "web browser"; no CPU or GPU), `open <app|project-slug|github|leetcode>`, exit (desktop goes to the localized home, mobile to the launcher), fortune (fixed quotes), sudo, `pacman -Syu`.
- Tests: effect types; `open` with an unknown target prints help; `exit` emits an exit effect; `open scrum` navigates to the case study.
- Restore the Developer Mode and terminal claims in `billy-portfolio.yaml` once the desktop and terminal exist (Review 1, I-4).

### Task 18: Projects, My Setup, Hobbies apps (then phase review 2)

- `src/features/apps/{ProjectsApp, SetupApp, HobbiesApp}.tsx`, registry, meta, palette additions, `public/game.html` (meta refresh to `/desktop/?app=hobbies`).
- The Projects app reuses `filterProjects`. Setup shows verified Arch Linux, Hyprland, Kitty, zsh/fish, VS Code, the My-Hyprland link and a labelled screenshot placeholder; hardware is hidden unless `profile.setup.hardware` is set. Hobbies shows the Genshin and Lien Quan images through `openImageViewer`, Wuthering Waves as text, and a labelled anime placeholder.
- Tests: projects filter, placeholders labelled, e2e `/game.html` lands on the desktop with Hobbies focused.

### Task 19: Stats data layer and homepage Developer Activity

- Files under `src/features/developer-stats/`: `types.ts`, `github.ts`, `codeforces.ts`, `cache.ts`, `load.ts`, `heatmap.ts`, `snapshot.server.ts`. Also `src/pages/data/stats.json.ts`, `src/components/home/DeveloperActivity.astro` (server-rendered from the snapshot, then a vanilla refresh; between Tech Stack and Experience), `tests/fixtures/stats-snapshot.json`, `.env.example`.
- `fetchGithubStats(login, {fetchImpl, signal, token?})` returns `{publicRepos, followers, topLanguages:{name, repoCount}[], recentRepos, contributions?}`, forks excluded. `GithubApiError.kind` is rate-limited, not-found, network, timeout or invalid-response.
- `fetchCodeforcesStats(handle, opts)`; `STATS_CACHE_TTL_MS = 21600000`; key `billy:stats:v1`. JSON read back from storage is validated, not trusted (Review 1).
- `loadDeveloperStats({snapshot, storage, fetchImpl, now, timeoutMs = 8000, login, codeforcesHandle})` returns `{status:'ready'; source:'live'|'cache'|'snapshot'; data; fetchedAt; stale; notice?}` or `{status:'unavailable'; reason}`.
- `toHeatmapCells(weeks)` returns levels 0 to 4. The snapshot is `{version:1; generatedAt; origin:'build-fetch'|'fixture'|'none'; github; codeforces: … | 'not-configured'}`.
- Env: `STATS_SOURCE` (live, fixture or none; the Playwright web server sets fixture) and the optional server-only secret `GITHUB_TOKEN`.
- Check Codeforces CORS with curl and record it. With no handle the card says "Codeforces profile not linked yet" and links to LeetCode.
- Tests: mocked fetch for 200, 403 with `x-ratelimit-remaining: 0`, 500, malformed JSON and a timeout (fake timers); cache hit, miss and expiry; throwing storage; the fixture origin shows a "Fixture data" badge; e2e with `api.github.com` blocked still renders the snapshot with a timestamp and no console errors; `dist` contains no `ghp_`, `github_pat_` or token value.

### Task 20: Developer Stats app and terminal `github` / `codeforces`

- `StatsApp.tsx`, `Heatmap.tsx`, `RatingChart.tsx` (hand-written SVG with text alternatives), `useDeveloperStats.ts`.
- States: loading, live, cached, snapshot, unavailable and rate-limited, each with "last updated". Success and warning colours only for these states.
- `github` prints the repo count and URL; `codeforces` prints "not configured".

### Task 21: Mobile Developer Mode

- `src/features/desktop/mobile/{MobileLauncher.tsx, MobileAppView.tsx}`; `Desktop.tsx` switches on `matchMedia('(max-width: 767px)')`.
- Status bar (billy@arch, clock, theme, language, Pro Mode), identity card with an anime placeholder, a two-column grid of six apps. Each app opens full-screen with "← Apps", using `history.pushState` so the back gesture returns to the launcher. No drag or resize; targets at least 44px.
- e2e at 390px and 320px: the grid, open the terminal and run `help`, Back, Pro Mode goes to `/`, no overflow, no target under 44px.

### Task 22: 404, SEO, headers, sweep (then phase review 3)

- `src/pages/404.astro` (bilingual, terminal-styled `cd: no such file or directory`, links home), `public/robots.txt`.
- `vercel.json`: `trailingSlash: true`; 308 redirects from `/qr.html` and `/qr` to `/tools/qr/` and from `/game.html` and `/game` to `/desktop/?app=hobbies`; headers nosniff, `Referrer-Policy: strict-origin-when-cross-origin` (never `no-referrer`: the language redirect reads `document.referrer`), Permissions-Policy, X-Frame-Options DENY. Astro `csp` only if every e2e test still passes (hash the constant `THEME_INIT_SCRIPT`).
- Specs `tests/e2e/{a11y, responsive, seo}.spec.ts` and `scripts/report-bundle.mjs`.
- axe on every route type, two themes and two languages. Responsive at 320, 375, 390, 768, 1024, 1280, 1440 and 1920 (`scrollWidth <= clientWidth`, header controls inside the viewport, Vietnamese nav does not wrap at 1024; screenshots to `test-results/visual`).
- SEO: unique title and description, canonical, hreflang, the sitemap lists both locales, excludes 404 and excludes `noindex` pages.
- Bundle report: homepage initial JS at most 15 KB gzip, measured.
- Lighthouse through `npx lighthouse` against the preview with Playwright's Chromium, mobile profile: record the actual scores.

### Task 23: Visual fidelity pass against Stitch

- An opt-in Playwright `visual` project (needs network for Stitch's Tailwind CDN). Capture each Stitch `code.html` and the matching route at 1280 and 390 in the same theme, compare, fix, and update `docs/design-deviations.md`. No visual claim without screenshots.

### Task 24: Docs, final verification, whole-branch review

- `README.md`: install, dev, build, preview, tests, editing content, adding a project, replacing placeholders, translations, the optional `GITHUB_TOKEN` and deploy hook, Vercel with Node 24.
- `.github/workflows/refresh-stats.yml` (optional daily Vercel deploy hook, skipped when the secret is absent; do not push).
- Finalize `CONTENT-TODO.md`; write `docs/test-results.md` and `docs/audit/final-audit.md` (brief section 28 categories, findings CRITICAL, HIGH, MEDIUM, LOW).
- Run `npm run verify`, dispatch a fresh reviewer on the whole branch, fix CRITICAL and HIGH, re-run. `scripts/pending-routes.json` must end empty.
- Final report: DONE, PARTIAL or BLOCKED, with "Rulings I made" from every `Ruling:` line in the ledger and "Deferred minors".
