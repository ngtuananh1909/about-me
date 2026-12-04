# Legacy site

This folder keeps the previous Vite multi-page portfolio (`index.html`, `game.html`, `qr.html`) so nothing is lost during the Astro rebuild.

- The original, runnable version still lives on the `main` branch of the repository.
- These files are excluded from the new build, from TypeScript, from ESLint and from Tailwind scanning.
- Content reused from here (project links, team-project text, contact links) was migrated into `src/content/`.
- Delete this folder only after the owner confirms the new site is complete.
