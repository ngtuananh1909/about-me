# Billy Portfolio V2 — Implementation Plan (Tasks 17–24)

Continuation from `feat/portfolio-v2` at `720c60e` (`feat(terminal): terminal engine and app`).

## Global Invariants & Process (Every Task)

1. **Test-First (RED → GREEN):** Write failing unit/DOM/e2e tests first, observe the failure reason, then implement.
2. **Mutation Checks:** For critical logic, apply a deliberate mutation, verify with `grep -c`, run the targeted test to confirm it fails, restore, and `diff` against a backup.
3. **Visual Checks:** Capture and inspect real screenshots at 1280×800 and 390×844 (EN + VI, light + dark) for UI tasks.
4. **Ledger & Commits:**
   - Append `Task N` entry (and `Task N: Ruling: ...` lines) to `docs/task-log.md` **before** committing.
   - Update `docs/design-deviations.md` and `CONTENT-TODO.md` whenever applicable.
   - Run `npx prettier --write src tests scripts docs`, `ASTRO_TELEMETRY_DISABLED=1 npm run verify`, and `npm run format:check`.
   - Stage explicitly (`git add docs scripts src tests public ...` — never `git add -A`, never stage `stitch_billy_portfolio_v2*`).
   - Verify `git show --stat HEAD | grep -c task-log` equals `1`.
   - Ensure no `zz-*` temporary test files remain and `scripts/pending-routes.json` stays `[]`.

---

## Task 17: Portfolio Commands, Easter Eggs & Mobile Quick Keys

- `src/features/terminal/registry.ts`:
  - Extend `CommandContext` with `content: VfsContent`, `startedAt: Date`, `random: () => number`.
  - Extend `TerminalEffect`: `'clear' | 'open-app' | 'navigate' | 'exit'`.
  - Keep `coreCommands` separate from `allCommands` (or `portfolioCommands` + `funCommands`) and update `tests/unit/terminal/registry.test.ts` intentionally.
- `src/features/terminal/commands/portfolio.ts`:
  - `projects`, `skills`, `neofetch` (verified setup only, `Host: web browser (simulated)`, session uptime, no CPU/GPU), `open <app|slug|github|leetcode>` (with `complete` hook and unknown-target help), `exit` (emits `{ type: 'exit' }`).
- `src/features/terminal/commands/fun.ts`:
  - `fortune` (fixed self-written bilingual quotes, no attributed authors), `sudo` (simulated sudoers joke), `pacman -Syu` (simulated progress, rejects other flags).
- `src/features/terminal/useTerminal.ts` & `TerminalApp.tsx`:
  - Accept `host?: { openApp, navigate, exit }`.
  - Extract `runLine(line)` and `complete()` for shared keyboard + quick-key use.
  - Add mobile quick-key row (`Tab`, `↑`, `↓`, `help`, `clear`) on coarse pointers (`pointer-coarse`), minimum 44px targets, `aria-label`, returning focus to input.
- `src/features/desktop/DesktopShell.tsx` / `Desktop.tsx`: pass `host` to `TerminalApp`.
- `src/i18n/en.ts` & `src/i18n/vi.ts`: add `summaries`, `portfolio`, `neofetch`, `open`, `fortunes`, `sudo`, `pacman`, `quickKeys`.
- `src/content/projects/billy-portfolio.yaml`: manually restore Developer Mode and terminal claims in `approach` (`en` and `vi`).
- Tests: unit (`context.ts`, `portfolio.test.ts`, `fun.test.ts`), DOM (`TerminalApp.dom.test.tsx`), e2e (`terminal.spec.ts` including `@mobile` quick keys and axe EN/VI light/dark).

## Task 18: Projects, My Setup, and Hobbies Apps (+ Phase Review 2)

- Register `'projects'`, `'setup'`, `'hobbies'` in `APP_IDS`, `APP_META`, `app-registry.tsx`.
- `src/features/apps/{ProjectsApp, SetupApp, HobbiesApp}.tsx`.
- `public/game.html` (meta refresh to `/desktop/?app=hobbies` with `noindex`).
- Phase Review 2: fresh read-only reviewer, report to `/tmp/review-2-feat-portfolio-v2.md`, fix Critical/Important test-first, commit `fix(review): ...`.

## Task 19: Stats Data Layer & Homepage Developer Activity

- Check Codeforces CORS with `curl -I` and record in `docs/task-log.md`.
- `src/features/developer-stats/{types, github, codeforces, cache, load, heatmap, snapshot.server}.ts`.
- `src/pages/data/stats.json.ts`, `src/components/home/DeveloperActivity.astro`, `tests/fixtures/stats-snapshot.json`, `.env.example`.
- Unit, build secret-leak check, and e2e (blocked `api.github.com` fallback).

## Task 20: Developer Stats App & Terminal `github` / `codeforces`

- Register `'stats'` in `APP_IDS`, `APP_META`, `app-registry.tsx`.
- `src/features/apps/stats/{useDeveloperStats.ts, Heatmap.tsx, RatingChart.tsx}`, `src/features/apps/StatsApp.tsx`.
- Terminal commands `github` and `codeforces`.

## Task 21: Mobile Developer Mode

- `src/features/desktop/mobile/{MobileLauncher.tsx, MobileAppView.tsx}`; `Desktop.tsx` switches on `matchMedia('(max-width: 767px)')`.
- `history.pushState` / `popstate` back navigation, >=44px targets, no drag/resize, e2e `@mobile` at 390px and 320px.

## Task 22: 404, SEO, Headers, & Full Sweep (+ Phase Review 3)

- `src/pages/404.astro`, `public/robots.txt`, `vercel.json` (`trailingSlash: true`, 308 redirects, `Referrer-Policy: strict-origin-when-cross-origin`, security headers).
- Evaluate Astro `csp` (hash `THEME_INIT_SCRIPT`), enable only if all e2e pass.
- `scripts/report-bundle.mjs` (homepage initial JS <= 15 KB gzip).
- `tests/e2e/{a11y, responsive, seo}.spec.ts`.
- Lighthouse mobile run against preview, record actual scores.
- Phase Review 3: fresh read-only reviewer, report to `/tmp/review-3-feat-portfolio-v2.md`, fix Critical/Important test-first, commit `fix(review): ...`.

## Task 23: Visual Fidelity Pass Against Stitch

- Opt-in Playwright `visual` project capturing Stitch `code.html` and built routes at 1280 and 390 in matching themes, inspect screenshots, fix regressions, update `docs/design-deviations.md`.

## Task 24: Docs, Final Verification, Whole-Branch Review

- `README.md`, `.github/workflows/refresh-stats.yml`, `CONTENT-TODO.md`, `docs/test-results.md`, `docs/audit/final-audit.md`.
- Full `npm run verify` + `npm run format:check`.
- Whole-branch review by fresh reviewer, fix CRITICAL and HIGH, re-run verify.
- Final report with `Rulings I made` and `Deferred minors`.
