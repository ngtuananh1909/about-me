import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { gzipSync } from 'node:zlib';

const MAX_HOMEPAGE_JS_GZIP = 15 * 1024;
const distDir = resolve(process.cwd(), 'dist');
const html = readFileSync(resolve(distDir, 'index.html'), 'utf8');

const scriptSrcs = [...html.matchAll(/<script[^>]+src="([^"]+)"/g)].map((m) => m[1]);
const uniqueSrcs = [...new Set(scriptSrcs)].filter((src) => src.startsWith('/'));

let totalRaw = 0;
let totalGzip = 0;

for (const src of uniqueSrcs) {
  const filePath = resolve(distDir, src.slice(1));
  if (!existsSync(filePath)) continue;
  const buf = readFileSync(filePath);
  const gz = gzipSync(buf).length;
  totalRaw += buf.length;
  totalGzip += gz;
  console.log(`${src}: ${buf.length} B raw, ${gz} B gzip`);
}

console.log(
  `Homepage initial JS total: ${totalRaw} B raw, ${totalGzip} B gzip (limit ${MAX_HOMEPAGE_JS_GZIP} B)`,
);
if (totalGzip > MAX_HOMEPAGE_JS_GZIP) {
  console.error(
    `ERROR: Homepage initial JS (${totalGzip} B gzip) exceeds ${MAX_HOMEPAGE_JS_GZIP} B`,
  );
  process.exit(1);
}
