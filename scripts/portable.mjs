import react from '@vitejs/plugin-react';
import { readFile, writeFile } from 'node:fs/promises';
import { build } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// A separate build for offline distribution. The hosted app stays code-split.
const { output } = await build({
  configFile: false,
  plugins: [react(), viteSingleFile()],
  publicDir: false,
  build: { write: false },
});
const page = output.find(file => file.fileName === 'index.html');
const mark = await readFile('public/favicon.svg', 'base64');
const html = page.source.replaceAll('/favicon.svg', 'data:image/svg+xml;base64,' + mark);
await writeFile('RoboArena.html', html);
