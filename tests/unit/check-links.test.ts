import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

const SCRIPT = path.resolve('scripts/check-links.mjs');
const made: string[] = [];

afterEach(() => {
  for (const dir of made.splice(0)) rmSync(dir, { recursive: true, force: true });
});

interface Site {
  pages: Record<string, string>;
  pending?: string[];
}

/** Writes a tiny built site and runs the real checker against it. */
function check({ pages, pending = [] }: Site) {
  const root = mkdtempSync(path.join(tmpdir(), 'check-links-'));
  made.push(root);
  const dist = path.join(root, 'dist');
  for (const [route, html] of Object.entries(pages)) {
    const dir = path.join(dist, route);
    mkdirSync(dir, { recursive: true });
    writeFileSync(path.join(dir, 'index.html'), html);
  }
  const pendingFile = path.join(root, 'pending.json');
  writeFileSync(pendingFile, JSON.stringify(pending));
  const result = spawnSync(process.execPath, [SCRIPT, dist, pendingFile], { encoding: 'utf8' });
  return { status: result.status, output: `${result.stdout}${result.stderr}` };
}

const page = (body: string) => `<!doctype html><html><body>${body}</body></html>`;
const palette = (commands: unknown[]) =>
  `<script type="application/json" id="palette-data">${JSON.stringify({ commands })}</script>`;
const navigate = (href: string) => ({ id: href, action: { type: 'navigate', href } });

// Every test starts a real Node process that loads jsdom. Alone that takes about a second; beside
// the rest of the suite on a busy machine it can pass the default 5 seconds.
describe('check-links', { timeout: 60_000 }, () => {
  it('passes when every link and every palette command points at a built page', () => {
    const result = check({
      pages: {
        '': page(`<a href="/projects/">Projects</a>${palette([navigate('/projects/')])}`),
        projects: page('<h1>Projects</h1>'),
      },
    });
    expect(result.output).toContain('no broken links');
    expect(result.status).toBe(0);
  });

  // Review 1, M-12. The palette's addresses live in embedded JSON, not in an href attribute.
  it('fails when a palette command navigates to a page that does not exist', () => {
    const result = check({ pages: { '': page(palette([navigate('/nowhere/')])) } });
    expect(result.status).toBe(1);
    expect(result.output).toContain('/nowhere/');
    expect(result.output).toMatch(/palette/i);
  });

  it('checks the fallback address of an open-app command too', () => {
    const result = check({
      pages: {
        '': page(
          palette([
            { id: 'app:qr', action: { type: 'open-app', appId: 'qr', fallbackHref: '/gone/' } },
          ]),
        ),
      },
    });
    expect(result.status).toBe(1);
    expect(result.output).toContain('/gone/');
  });

  it('checks an anchor inside a built page', () => {
    const result = check({
      pages: {
        '': page(palette([navigate('/#skills')]) + '<h2 id="skills">Skills</h2>'),
      },
    });
    expect(result.status).toBe(0);
    const missing = check({
      pages: { '': page(palette([navigate('/#missing')]) + '<h2 id="skills">Skills</h2>') },
    });
    expect(missing.status).toBe(1);
    expect(missing.output).toContain('#missing');
  });

  it('skips palette commands that point at a pending route, like any other link', () => {
    const result = check({
      pages: { '': page(palette([navigate('/desktop/')])) },
      pending: ['/desktop/'],
    });
    expect(result.status).toBe(0);
    expect(result.output).toContain('pending routes skipped');
  });

  it('ignores external commands', () => {
    const result = check({
      pages: {
        '': page(
          palette([{ id: 'gh', action: { type: 'external', href: 'https://github.com/x' } }]),
        ),
      },
    });
    expect(result.status).toBe(0);
  });

  it('fails loudly on palette data that is not valid JSON instead of skipping it', () => {
    const result = check({
      pages: {
        '': page('<script type="application/json" id="palette-data">{not json</script>'),
      },
    });
    expect(result.status).toBe(1);
    expect(result.output).toMatch(/palette-data/);
  });

  it('still reports an ordinary broken href', () => {
    const result = check({ pages: { '': page('<a href="/missing/">x</a>') } });
    expect(result.status).toBe(1);
    expect(result.output).toContain('/missing/');
  });
});
