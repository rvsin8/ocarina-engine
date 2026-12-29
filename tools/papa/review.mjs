// Visual regression pass over a recording made with record.ts. Use the
// real WebGL page at every selected moment. A range saves one JPEG per
// 20 Hz tick, suitable for silent playback or checking individual poses.
//   npx tsx tools/papa/record.ts run.json 0 46
//   CHROMIUM_PATH=/usr/bin/chromium node tools/papa/review.mjs run.json out 156,202,1514-1570
//   SIZE=390x844 TOUCH=1 CALM=1 Q=high node tools/papa/review.mjs run.json phone 156,31486
//   SIDE_STOP=396 CLEAN=1 node tools/papa/review.mjs run.json running 367-429
//   WALK_STOP=402 CLEAN=1 node tools/papa/review.mjs run.json walking 353-424
//   SAMPLES=25 SIZE=768x432 node tools/papa/review.mjs run.json timing 156,375,9430
//   TURN_AT=396 node tools/papa/review.mjs run.json reverse 402,416,440
// TURN_AT releases the stick, turns with ordinary look input, then walks
// back up the road. HOLD_AT releases all controls, e.g. for long pauses.
// SAMPLES times rendering only, including a blocking pixel read.
// For slow offline exports FRAME_LIMIT_MS may give the first three
// frames more time. This is never used for performance or startup tests.
// SNAPSHOT selects another static export. EARLIER=1 supports builds
// before Chapter 3 used campaign art. End ticks are inclusive.
import { launch } from '../preview/play.mjs';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

const {SIZE='864x486',Q='low',TOUCH,CALM,CLEAN,EARLIER,SIDE_STOP,WALK_STOP,SAMPLES,TURN_AT,HOLD_AT} = process.env;
const [w,h] = SIZE.split('x').map(Number);
const [file,out,at] = process.argv.slice(2);
const samples=Number(SAMPLES??0);
if(!Number.isInteger(samples)||samples<0) throw new Error('Use a nonnegative sample count');
const run = JSON.parse(await readFile(file));
const shots = at.split(',').map(range => {
  const [from,to=from]=range.split('-').map(Number);
  return {from,to};
});
let last = 0;
for (const {from,to} of shots) {
  if (!(Number.isInteger(from) && Number.isInteger(to) && from>=last && to>=from && to<=run.tape.length)) {
    throw new Error('Use ordered tick ranges within the recording');
  }
  last=to;
}
if (!['low','high'].includes(Q)) throw new Error('Select low or high');
await mkdir(out,{recursive:true});
const browser=await launch({w,h,touch:TOUCH==='1'}), {page,errors}=browser;
try {
  page.setDefaultTimeout(240000);
  await page.addInitScript(()=>performance.setResourceTimingBufferSize(5000));
  const bytes=()=>page.evaluate(()=>{
    const entries=[...performance.getEntriesByType('navigation'),...performance.getEntriesByType('resource')]
      .filter(entry=>entry.name.startsWith(location.origin+'/') && entry.transferSize>0);
    const sum=key=>entries.reduce((a,b)=>a+b[key],0);
    // The local static server serves uncompressed bodies.
    return {requests:entries.length,bodyBytes:sum('encodedBodySize'),withHeaders:sum('transferSize')};
  });
  await browser.open('?debug&q='+Q);
  const limit=samples ? 0 : Number(process.env.FRAME_LIMIT_MS)||0;
  if(limit>0) {
    await page.waitForFunction(()=>!!window.game?.world);
    await page.evaluate(ms=>{ window.game.world.warmup.frameLimitMs=ms; },limit);
  }
  await browser.ready(240000);
  const title=samples?await bytes():undefined;
  await page.evaluate((calm)=>{
    const s=window.game;
    s.setSettings({calm,subs:'both'});
    // The recording advances the clock. Disable real time and the auto
    // quality controller, which would otherwise time the offline captures.
    s.renderReview=s.frame.bind(s);
    s.frame=()=>{};
    s.adapt=()=>{};
  },CALM==='1');
  await page.locator('[data-testid=begin]').evaluate(b=>b.click());
  if(CLEAN==='1') await page.addStyleTag({content:'.story,.touch,.hud {visibility:hidden!important}'});
  await page.evaluate(({tape,earlier,stop,turn,hold,walk})=>{
    const s=window.game, g=s.game, gl=s.world.gl, gpu=gl.getContext(), pixel=new Uint8Array(4);
    let at=0, yaw=null;
    g.frame=()=>1;
    g.camera.follow=.6;
    if(stop) {
      // Side-on inspection rig only. Let the stick go in an open part of
      // the lane. No cinematic overrides in the regular campaign passes.
      g.camera.view=()=>{
        const p=g.player.pos;
        yaw??=g.player.yaw+(walk?-1:1)*Math.PI/2;
        return { eye:{x:p.x+103*Math.sin(yaw),y:p.y+29,z:p.z+103*Math.cos(yaw)},
          at:{x:p.x,y:p.y+32,z:p.z},fov:46,roll:0 };
      };
    }
    function input(at) {
      if(turn && at>=turn) {
        const t=at-turn;
        if(t<26) return [0,0,0,0,0,0,0,Math.PI/26,0];
        if(t>=33 && t<68) return [0,.75,45,0,0,0,0,0,0];
        return [0,0,0,0,0,0,0,0,0];
      }
      if(stop && at>=stop || hold && at>=hold) return [0,0,0,0,0,0,0,0,0];
      if(walk && at>=stop-65) {
        const [x,y,mag,angle]=tape[at];
        return [x*.47,y*.47,mag*.47,angle,0,0,0,0,0];
      }
      return tape[at];
    }
    function step(to) {
      while(at<to) {
        const [x,y,mag,angle,held,pressed,released,lookX,lookY]=input(at);
        g.step({x,y,mag,angle,held,pressed,released,lookX,lookY});
        if(++at%60===0 && at<to-40) g.events.drain();
      }
      return at;
    }
    function draw(dt) {
      s.latch.clear(); s.touch.clear();
      s.renderReview(dt);
      if (gpu.isContextLost()) throw new Error('Lost the graphics context at tick '+at);
      if (s.world.warmup.phase==='failed') throw new Error(s.world.warmup.error+' at tick '+at);
      if (s.artFailed) throw new Error('The art layer failed in '+g.sceneId);
      // Force completion on SwiftShader before recording the frame.
      gpu.readPixels(0,0,1,1,gpu.RGBA,gpu.UNSIGNED_BYTE,pixel);
      const painted=g.sceneId.startsWith('k-') || (!earlier && g.sceneId.startsWith('gate-'));
      return s.world.ready && !s.artBusy && (!painted||!!s.art) && s.veil<.02;
    }
    function state() {
      const cam=s.world.camera, p=g.player;
      const v=stop && s.world.views.live.get(p.id)?.v;
      const point=name=>{
        const b=v?.rig?.bone(name);
        if(!b) return;
        b.updateWorldMatrix(true,false);
        return b.matrixWorld.elements.slice(12,15);
      };
      const feet=v?{origin:v.root.position.toArray(),left:point('footL'),right:point('footR'),
        hip:point('hips'),front:point('toeL'),back:point('toeR')}:undefined;
      return {at, feet,tick:g.tick,scene:g.sceneId,chapter:g.save.papa?.ch, beat:g.save.papa?.beat,
        art:!!s.art, veil:s.veil, calm:g.camera.calm, panel:g.panel?.kind,hour:g.save.papa?.n?.clock,who:g.dialogue.line?.who,
        line:g.dialogue.line?.text, age:g.dialogue.lineTicks,
        pos:{...p.pos}, yaw:p.yaw, speed:p.speed, camera:cam.position.toArray(), fov:cam.fov,
        draws:s.world.info.calls, triangles:s.world.info.triangles,...gl.info.memory};
    }
    function sample(n) {
      const ms=[];
      for(let i=0;i<n;i++) {
        const t=performance.now();
        if(!draw(.05)) throw new Error('Scene changed during timing');
        ms.push(performance.now()-t);
      }
      return ms;
    }
    window.review={step,draw,state,sample};
  },{tape:run.tape,earlier:EARLIER==='1',stop:Number(SIDE_STOP||WALK_STOP)||0,walk:!!WALK_STOP,turn:Number(TURN_AT)||0,hold:Number(HOLD_AT)||0});

  const cdp=await browser.ctx.newCDPSession(page);
  let now=0;
  async function advance(to) {
    while(now<to){
      const start=now;
      now=await page.evaluate(n=>window.review.step(n),Math.min(now+4000,to));
      if(now-start>2000) await cdp.send('HeapProfiler.collectGarbage');
    }
  }
  const draw=dt=>page.evaluate(dt=>new Promise(resolve=>{
    requestAnimationFrame(()=>resolve(window.review.draw(dt)));
  }),dt);
  const state=()=>page.evaluate(()=>window.review.state());
  async function settle(){
    for(let i=0;i<300;i++) {
      if(await draw(.15) && i>=2) {
        await page.evaluate(async()=>{
          await document.fonts.ready;
          await window.game.art?.settle?.();
        });
        return;
      }
      if(i===299) throw new Error('Failed to settle '+JSON.stringify(await state()));
    }
  }
  const report={size:SIZE,quality:Q,frameLimitMs:limit||undefined,touch:TOUCH==='1',clean:CLEAN==='1',sideStop:Number(SIDE_STOP)||null,walkStop:Number(WALK_STOP)||null,
    turnAt:Number(TURN_AT)||null,holdAt:Number(HOLD_AT)||null,samples,title,frames:[]};
  for(const {from,to} of shots){
    await advance(Math.max(0,from-16));
    await settle();
    // Short run-in establishes gait and transitions before the first still.
    while(now<from-1) {
      const n=Math.min(3,from-now-1);
      await advance(now+n);
      await draw(n/20);
    }
    for(let i=from;i<=to;i++){
      await advance(i);
      if(!await draw(.05)) { await settle(); await draw(.05); }
      const r=await state();
      report.frames.push(r);
      const name=String(i).padStart(5,'0');
      await page.screenshot({path:path.join(out,name+'.jpg'),type:'jpeg',quality:95});
      if(samples) {
        if(report.frames.length===1) {
          await page.waitForLoadState('networkidle');
          report.throughFirstShot=await bytes();
          report.gpu=await page.evaluate(()=>{
            const gpu=window.game.world.gl.getContext(), ext=gpu.getExtension('WEBGL_debug_renderer_info');
            return gpu.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gpu.RENDERER);
          });
        }
        await page.evaluate(()=>window.review.sample(4));
        const ms=[];
        while(ms.length<samples) {
          ms.push(...await page.evaluate(n=>window.review.sample(n),Math.min(4,samples-ms.length)));
        }
        const sorted=ms.slice().sort((a,b)=>a-b);
        const percentile=x=>sorted[Math.ceil(x*sorted.length)-1];
        const end=await state();
        r.profile={median:percentile(.5),p95:percentile(.95),ms,draws:end.draws,
          triangles:end.triangles,geometries:end.geometries,textures:end.textures};
      }
      if(i===from || i===to || i%40===0) console.log(name,r.scene,r.panel||r.who||'',r.draws,r.triangles);
      const bad=errors.filter(e=>!/GL Driver Message|THREE.Clock|ScriptProcessorNode/.test(e));
      if(bad.length) throw new Error([...new Set(bad)].join('\n'));
    }
    await writeFile(path.join(out,'review.json'),JSON.stringify(report,null,1));
  }
} finally {
  await browser.close();
}
