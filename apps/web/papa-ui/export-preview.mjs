// Build the isolated preview before Next exports its public directory.
import { build } from 'esbuild';
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const dir = fileURLToPath(new URL('.', import.meta.url));
const root = join(dir, '../../..');
const out = join(dir, '../public/papa-preview');
await mkdir(out, { recursive: true });
await build({
  entryPoints: [join(dir, 'preview.js')], absWorkingDir: root,
  bundle: true, outdir: out, format: 'esm', target: 'es2022',
  minify: true, legalComments: 'linked',
  tsconfig: join(root, 'tsconfig.json'), loader: { '.woff2': 'dataurl' },
});
await writeFile(join(dir, '../public/papa-preview.html'), `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Papa · The Last Light of Karwal</title><link rel="icon" href="data:,">
<link rel="stylesheet" href="/papa-preview/preview.css"><style>
html,body,canvas,#ui{margin:0;width:100%;height:100%;overflow:hidden}
body{background:#0e2126;color:#ffebbf}canvas,#ui{position:absolute;inset:0}
#loading{z-index:3;position:absolute;inset:0;display:grid;place-content:center;background:#0f232a;font:20px Marcellus,serif}
#loading[hidden]{display:none}</style></head><body>
<canvas aria-label="Karwal"></canvas><div id="ui"></div>
<div role="status" id="loading">Lighting the courtyard…</div>
<script type="module" src="/papa-preview/preview.js"></script></body></html>`);
