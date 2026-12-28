// No routes or project configuration added to Next. Keep the dev server in memory.
import { build } from 'esbuild';
import { createServer } from 'node:http';
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join, extname } from 'node:path';

const dir = fileURLToPath(new URL('.', import.meta.url));
const gameRoot = join(dir, '../../..');
const assets = join(dir, '../public');
const result = await build({
  entryPoints: [join(dir, 'preview.js')], absWorkingDir: gameRoot,
  bundle: true, write: false, outdir: '/memory', format: 'esm', target: 'es2022',
  tsconfig: join(gameRoot, 'tsconfig.json'), loader: {'.woff2':'dataurl'}
});
const files = new Map(result.outputFiles.map(f => [f.path.slice('/memory'.length), f.contents]));
files.set('/', `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Papa · The Last Light of Karwal</title><link rel="icon" href="data:,">
<link rel="stylesheet" href="/preview.css"><style>
html,body,canvas,#ui{margin:0;width:100%;height:100%;overflow:hidden}
body{background:#0e2126;color:#ffebbf}canvas,#ui{position:absolute;inset:0}
#loading{z-index:3;position:absolute;inset:0;display:grid;place-content:center;background:#0f232a;font:20px Marcellus,serif}
#loading[hidden]{display:none}</style></head><body>
<canvas aria-label="Karwal"></canvas><div id="ui"></div>
<div role="status" id="loading">Lighting the courtyard…</div>
<script type="module" src="/preview.js"></script></body></html>`);
const types = {'.js':'text/javascript','.css':'text/css','.glb':'model/gltf-binary','.webp':'image/webp'};
// Private, self-contained review build. Blob fragments preserve material names
// for the weather shaders. No service worker, hosting or external asset calls.
if (process.argv[2]==='--offline') {
  const target=process.argv[3];
  if(!target?.endsWith('.html')) throw Error('Specify a new .html file');
  const archive={};
  for (const folder of ['tex','portraits','models']) {
    for(const entry of await readdir(join(assets,folder),{recursive:true})){
      const key=folder+'/'+entry.replaceAll('\\','/');
      if(!/\.(glb|webp)$/.test(key)) continue;
      archive[key]=(await readFile(join(assets,key))).toString('base64');
    }
  }
  const resolver=`{
    const entries=${JSON.stringify(archive)}, cache=new Map();
    globalThis.papaAsset=key=>{
      if(cache.has(key)) return cache.get(key);
      if(!entries[key]) throw Error("Missing asset "+key);
      const binary=atob(entries[key]), bytes=new Uint8Array(binary.length);
      for(let i=0;i<bytes.length;i++) bytes[i]=binary.charCodeAt(i);
      const type=key.endsWith(".glb")?"model/gltf-binary":"image/webp";
      const src=URL.createObjectURL(new Blob([bytes],{type}))+"#/"+key;
      cache.set(key,src); delete entries[key]; return src;
    };
  }`;
  const code=Buffer.from(files.get('/preview.js')).toString();
  const style=Buffer.from(files.get('/preview.css')).toString();
  const page=files.get('/')
    .replace('<link rel="stylesheet" href="/preview.css">',()=>'<style>'+style+'</style>')
    .replace('<script type="module" src="/preview.js"></script>',
      ()=>'<script>'+resolver+'</script><script type="module">'+code+'</script>');
  await writeFile(target,page,{flag:'wx'});
  console.log('Wrote '+target);
  process.exit(0);
}
const port = Number(process.env.PORT || 4177);
const server = createServer(async (req,res) => {
  const path = new URL(req.url,'http://localhost').pathname;
  let data = files.get(path);
  if (!data && /^\/(tex|models|portraits)\/[\w/-]+\.(glb|webp)$/.test(path)) {
    try { data = await readFile(join(assets,path)); } catch {}
  }
  if (!data) {res.writeHead(404); res.end(); return;}
  res.setHeader('Content-Type', types[extname(path)] || 'text/html');
  res.end(data);
});
server.listen(port, '127.0.0.1', () => console.log('Papa preview http://127.0.0.1:'+port));
