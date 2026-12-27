import { readFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';

const page = await readFile('dist/index.html', 'utf8');
const scripts = new Set(Array.from(page.matchAll(/(?:src|href)="(\/[^"]+\.js)"/g), m => m[1]));
if (!scripts.size || ![...scripts].some(file => file.startsWith('/assets/'))) {
  throw new Error('Missing application entry in dist/index.html');
}
let bytes = 0;
for (const file of scripts) {
  bytes += gzipSync(await readFile('dist' + file)).byteLength;
}
console.log('First-load JS including module preloads and registration', bytes, 'gzip bytes');
if (bytes >= 500_000) throw new Error('Initial JavaScript exceeds the 500 KB budget in PRD §11.');
