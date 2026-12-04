# Billy Portfolio V2 (`ngtuananh.vercel.app`)

Static, bilingual (**English** and **Vietnamese**) engineering portfolio for **Nguyen Tuan Anh (Billy)**, featuring **Professional Mode** and a browser-based Hyprland-style **Developer Mode** (`/desktop/`). Built with Astro 7, React 19, TypeScript 6, and Tailwind CSS 4.

## Prerequisites & Install

- **Node.js:** `>= 22.23.4` (Vercel configured with Node 24)
- **Install dependencies:**

```bash
npm install
```

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start Astro dev server |
| `npm run build` | Build static site into `dist/` |
| `npm run preview` | Preview built `dist/` locally |
| `npm run check` | Run `astro check` (TypeScript + Astro diagnostics) |
| `npm run lint` | Run ESLint 9 |
| `npm run format:check` | Check Prettier formatting |
| `npm run format` | Format with Prettier |
| `npm test` | Run Vitest unit & DOM tests |
| `npm run test:links` | Check internal links & palette actions across `dist/` |
| `npm run test:e2e` | Run Playwright end-to-end & axe accessibility tests |
| `npm run verify:quick` | `check` + `lint` + `test` |
| `npm run verify` | `verify:quick` + `build` + `test:links` + `test:e2e` |
| `node scripts/report-bundle.mjs` | Measure homepage initial JS bundle (limit: 15 KB gzip) |

> **Opt-in visual comparison against Stitch:** `npx playwright test --project=visual` (requires network for Stitch's Tailwind CDN).

## Editing Content

All portfolio data lives in `src/content/` with `en` and `vi` fields side by side:

- **Profile & links:** `src/content/profile.yaml`
- **Projects:** `src/content/projects/<slug>.yaml`
- **Skills, experience, achievements, hobbies:** `src/content/{skills,experience,achievements,hobbies}.yaml`
- **UI dictionary:** `src/i18n/en.ts` and `src/i18n/vi.ts` (type-checked + tested for key and `{placeholder}` parity by `tests/unit/i18n.test.ts`).

### Adding a project

1. Create `src/content/projects/<slug>.yaml` following the strict schema in `src/content/config.ts`.
2. Add any screenshots under `src/assets/projects/` and reference them with a relative path.
3. Run `npm run verify:quick` and `npm run build` to validate schema, links, and i18n.

### Replacing placeholders

Pending content items (resume PDF, LinkedIn, Codeforces handle, project screenshots, anime avatar, setup screenshot) are tracked in [`CONTENT-TODO.md`](./CONTENT-TODO.md). Adding the fields in YAML updates both Professional Mode and Developer Mode automatically.

## GitHub Stats & Deployment (Vercel)

- Copy `.env.example` to `.env` if needed locally.
- **`GITHUB_TOKEN`** (optional, server/build-only): set in Vercel Environment Variables to include the GitHub GraphQL contribution calendar in the build snapshot. Never expose it to client code.
- **`STATS_SOURCE`**: `live` (default), `fixture` (used by Playwright), or `none`.
- **Optional scheduled rebuild:** `.github/workflows/refresh-stats.yml` triggers `VERCEL_DEPLOY_HOOK_URL` daily when that repository secret is configured (and skips cleanly when absent).
- **Vercel:** static output (`dist/`), `vercel.json` configures `trailingSlash: true`, 308 redirects (`/qr`, `/qr.html`, `/game`, `/game.html`), and security headers (`Referrer-Policy: strict-origin-when-cross-origin`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Permissions-Policy`).
