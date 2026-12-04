# Migration baseline (Task 1)

Recorded before any file was changed, on 2026-11-25.

## Environment

- Node `v26.13.1`, npm `12.2.1` (meets the `>=22.23.4` requirement for Astro 7).

## Git state at start

- Branch: `fix/mobile-responsive` (tracking `origin/fix/mobile-responsive`), 3 commits ahead of local `main` (`931baf7`).
- Tracked files with uncommitted changes: 15 deleted symlinks under `node_modules/.bin/` (dependency artifacts, not user work).
- Untracked: `stitch_billy_portfolio_v2.zip`, `stitch_billy_portfolio_v2/`.
- Ignored by git: `.claude/`, `.remember/`.
- Tracked build output: `dist/` (18 files) and `node_modules/` (5612 files).
- There was no root `.gitignore`.

Ruling: the deleted `node_modules/.bin/*` symlinks are installation artifacts, so they do not trigger the "stop and ask" rule. Both directories are removed from the index with `git rm -r --cached`; the files stay on disk.

## Stitch zip

`stitch_billy_portfolio_v2.zip` holds the same 11 `code.html` files and `billy_portfolio_v2_design_system.md` as the extracted folder. It has no screenshots or extra assets. It was extracted to `/tmp/stitch-zip/` for comparison only.

## What changed in Task 1

- Branch `feat/portfolio-v2` created from `fix/mobile-responsive`.
- `.gitignore` added.
- `dist/` and `node_modules/` untracked (`git rm -r --cached`; nothing deleted from disk).
- Old Vite site moved with `git mv` into `legacy/`: `index.html`, `game.html`, `qr.html`, `src/`, `css/`, `js/`, `vite.config.js`, `tailwind.config.js`, `postcss.config.js`, `responsive-check.mjs`.
- Untouched: `public/assets/*`, `note.txt`, `README.md` (rewritten in Task 24), `stitch_billy_portfolio_v2/`, the `.zip`, `.remember/`.
- `package.json` and `package-lock.json` are rewritten in Task 2.
