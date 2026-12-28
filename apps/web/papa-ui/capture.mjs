// With the preview already running, use the repository's Playwright installation.
import { createRequire } from 'node:module';
import { checkControls } from './controls.js';
import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)('playwright');
const out = resolve(process.argv[2] || 'papa-captures');
await mkdir(out, { recursive: true });
const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4177);
const browser = await chromium.launch({
  headless: !process.env.HEADED, executablePath: process.env.CHROMIUM_PATH || undefined
});
const results = {};
async function shot(name, query, width=1920, profile=false) {
  const page=await browser.newPage({viewport:{width,height:1080},deviceScaleFactor:1});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('response',r=>{if(!r.ok())errors.push(r.url());});
  try {
    await page.goto(origin+'/?fixed&'+query,{timeout:150000});
    await page.waitForFunction(()=>window.papa?.ready || document.querySelector('#loading')?.textContent !== 'Lighting the courtyard…',
      null,{timeout:150000});
    const info=await page.evaluate(()=>{
      if (!window.papa?.ready) throw Error(document.querySelector('#loading').textContent);
      return papa.info();
    });
    assert.deepEqual(info.failed,[]);
    assert.deepEqual(info.shaderErrors,[]);
    if (!info.base) assert.equal(info.attached,true);
    await page.evaluate(()=>document.fonts.ready.then(()=>true));
    // Include the CSS overlay and any adjustment to the canvas grade.
    await page.screenshot({path:join(out,name+'.png'),animations:'disabled',timeout:90000});
    const overflow=await page.locator('#ui button, #ui h1, #ui p, #ui .pu-chart').evaluateAll(nodes=>
      nodes.filter(el=>{
        const r=el.getBoundingClientRect();
        return r.width>0 && (r.left < -1 || r.top < -1 || r.right>innerWidth+1 || r.bottom>innerHeight+1);
      }).map(el=>el.textContent));
    assert.deepEqual(overflow,[]);
    if(profile) info.profile=await page.evaluate(n=>papa.profile(n),Number(process.env.FRAMES||60));
    if(name==='title-1920') info.controls=await page.evaluate(checkControls);
    assert.deepEqual(errors,[]);
    results[name]=info;
    console.log(name,info.calls,info.triangles,info.profile?.medianMs);
    await writeFile(join(out,'results.json'),JSON.stringify(results,null,2));
  } finally {await page.close();}
}
try {
  for(const [name,view] of [['canal','field'],['reunion','festival']]) {
    const q='view='+view+'&clean';
    await shot(name+'-before',q+'&base',1920,name==='canal');
    await shot(name+'-after',q,1920,name==='canal');
    for(const key of ['size','quality','eye','hero','tick','view']) {
      assert.deepEqual(results[name+'-before'][key],results[name+'-after'][key],key);
    }
  }
  await shot('canal-low','view=field&clean&quality=low',1920,true);
  await shot('portrait','portrait&clean');
  for(const width of [1920,2560]){
    const screens=width===1920?['title','hud','album','settings','map','dialogue','inventory','journal']:['title','map','dialogue'];
    for(const screen of screens) await shot(screen+'-'+width,'screen='+screen,width);
  }
  await shot('canal-wide','view=field&clean',2560);
} finally {await browser.close();}
