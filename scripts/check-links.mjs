// Walks dist/**/*.html and verifies that every internal href/src resolves to a built file.
// It also checks the addresses of the command palette, which are embedded as JSON (#palette-data)
// rather than written as href attributes.
// Usage: node scripts/check-links.mjs [distDir] [pendingRoutesFile]
import { readdir, readFile, stat } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { JSDOM } from 'jsdom';

const distDir = path.resolve(process.argv[2] ?? 'dist');
const ORIGIN = 'https://ngtuananh.vercel.app';

async function listHtmlFiles(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = await Promise.all(
    entries.map(async (entry) => {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) return listHtmlFiles(full);
      return entry.name.endsWith('.html') ? [full] : [];
    }),
  );
  return files.flat();
}

async function exists(file) {
  try {
    await stat(file);
    return true;
  } catch {
    return false;
  }
}

/** Map a site-relative pathname to the file Astro would emit for it. */
async function resolvesToFile(pathname) {
  const clean = decodeURIComponent(pathname);
  const target = path.join(distDir, clean);
  if (clean.endsWith('/')) return exists(path.join(target, 'index.html'));
  if (await exists(target))
    return (await stat(target)).isFile() || exists(path.join(target, 'index.html'));
  return exists(`${target}.html`);
}

function isInternal(value) {
  if (!value || value.startsWith('#')) return false;
  if (/^(mailto:|tel:|data:|javascript:)/i.test(value)) return false;
  if (/^https?:\/\//i.test(value)) return value.startsWith(ORIGIN);
  return !value.startsWith('//');
}

// Routes and anchors that a later task will create. Each task removes its own entries; an entry that
// already exists in the build is reported as stale so the list cannot rot. Task 24 requires it empty.
// The optional second argument names another list (the tests use it).
const pendingFile = path.resolve(process.argv[3] ?? 'scripts/pending-routes.json');
const pending = new Set(
  existsSync(pendingFile) ? JSON.parse(await readFile(pendingFile, 'utf8')) : [],
);
let skipped = 0;

const htmlFiles = await listHtmlFiles(distDir);
const problems = [];
let checked = 0;

for (const file of htmlFiles) {
  const pagePath = `/${path
    .relative(distDir, file)
    .replace(/index\.html$/, '')
    .replaceAll(path.sep, '/')}`;
  const dom = new JSDOM(await readFile(file, 'utf8'), { url: `${ORIGIN}${pagePath}` });
  const { document } = dom.window;

  /** Verify one internal reference. `source` says where it was found, for the error message. */
  async function verify(raw, source) {
    if (!isInternal(raw)) return;
    const url = new URL(raw, `${ORIGIN}${pagePath}`);
    if (pending.has(url.pathname) || pending.has(`${url.pathname}${url.hash}`)) {
      skipped += 1;
      return;
    }
    checked += 1;
    if (!(await resolvesToFile(url.pathname))) {
      problems.push(`${pagePath} -> ${raw}${source}`);
      return;
    }
    // Validate in-page anchors on internal pages that exist in the build.
    if (url.hash && url.hash.length > 1 && url.pathname.endsWith('/')) {
      const targetFile = path.join(distDir, decodeURIComponent(url.pathname), 'index.html');
      const targetDom = new JSDOM(await readFile(targetFile, 'utf8'));
      const id = decodeURIComponent(url.hash.slice(1));
      if (!targetDom.window.document.getElementById(id))
        problems.push(`${pagePath} -> ${raw} (missing #${id})${source}`);
    }
  }

  for (const element of document.querySelectorAll('[href], [src]')) {
    if (
      element.tagName === 'LINK' &&
      ['preconnect', 'dns-prefetch'].includes(element.getAttribute('rel') ?? '')
    )
      continue;
    await verify(element.getAttribute('href') ?? element.getAttribute('src') ?? '', '');
  }

  // The command palette keeps its destinations in embedded JSON, so a typo there would not be
  // caught by the loop above.
  const paletteData = document.getElementById('palette-data');
  if (paletteData) {
    let commands;
    try {
      commands = JSON.parse(paletteData.textContent ?? '').commands;
      if (!Array.isArray(commands)) throw new Error('"commands" is not a list');
    } catch (error) {
      problems.push(`${pagePath} -> #palette-data is not valid palette JSON (${error.message})`);
      commands = [];
    }
    for (const command of commands) {
      const action = command?.action ?? {};
      if (action.type === 'navigate') await verify(action.href ?? '', ` (palette: ${command.id})`);
      if (action.type === 'open-app')
        await verify(action.fallbackHref ?? '', ` (palette: ${command.id})`);
    }
  }
}

for (const entry of pending) {
  const [entryPath] = entry.split('#');
  const entryHash = entry.includes('#') ? entry.slice(entry.indexOf('#') + 1) : '';
  const file = path.join(distDir, decodeURIComponent(entryPath), 'index.html');
  if (!(await exists(file))) continue;
  if (!entryHash) {
    problems.push(
      `stale pending route ${entry} now exists: remove it from scripts/pending-routes.json`,
    );
  } else {
    const { document } = new JSDOM(await readFile(file, 'utf8')).window;
    if (document.getElementById(entryHash)) {
      problems.push(
        `stale pending anchor ${entry} now exists: remove it from scripts/pending-routes.json`,
      );
    }
  }
}

if (problems.length > 0) {
  console.error(`Broken internal links (${problems.length}):`);
  for (const problem of [...new Set(problems)]) console.error(`  ${problem}`);
  process.exit(1);
}
const note = skipped > 0 ? ` (${skipped} references to pending routes skipped)` : '';
console.log(
  `Checked ${checked} internal references across ${htmlFiles.length} pages: no broken links${note}.`,
);
