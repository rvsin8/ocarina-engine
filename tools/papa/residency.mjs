// Cycle nonpersistent campaign saves through a SINGLE world and WebGL context.
// Run against the production export. An older export can be measured with
// SNAPSHOT=/path/to/out EARLIER=1. This is a resource test, not a playthrough.
// CAB_SEATS=1 visits the cab at the first, fourth and fifth pickups,
// exercising seat rigs, the folded address and the bundle across rebuilds.
import { launch } from '../preview/play.mjs';
import { writeFile } from 'node:fs/promises';

const { ROUNDS='4', Q='low', EARLIER, CAB_SEATS }=process.env;
const file=process.argv[2];
const seats=CAB_SEATS==='1';
const visits=seats ? [
  [6,0,'k-cab',0,'nurse'], [6,2,'k-cab',1,'harpal'], [6,4,'k-cab',0,'father'], [8,1,'k-last'],
] : [
  [1,1,'k-lohri'], [3,0,'gate-court'], [4,1,'k-mela'], [6,0,'k-cab'], [8,1,'k-last']
];
const rounds=Number(ROUNDS);
if(!file || !Number.isInteger(rounds) || rounds<1 || !['high','low'].includes(Q))
  throw new Error('Expected a JSON output path, a positive round count and a valid quality');
const run={quality:Q,rounds,size:'640x360',seats,data:[]};
const b=await launch({w:640,h:360});
try{
  const {page}=b;
  page.setDefaultTimeout(240000);
  await b.open('?papa=1.1&debug&q='+Q);
  await b.ready(240000);
  await page.evaluate(()=>{
    const s=window.game, w=s.world, gl=w.gl, draw=s.frame.bind(s);
    const gpu=gl.getContext(), pixel=new Uint8Array(4);
    const original=structuredClone(s.game.save);
    s.frame=()=>{};
    s.adapt=()=>{};
    window.visit=(ch,beat,fare)=>{
      const save=structuredClone(original);
      Object.assign(save.papa,{ch,beat});
      if(fare!==undefined){
        save.papa.n.fare=fare;
        save.papa.bits.push('in:6.shift'+(1+beat/2));
      }
      s.start(save,0,false);
      s.game.frame=()=>1;
      // Populate each stage on its first tick. With the real-time loop
      // paused, warmup otherwise waits indefinitely for stage.ready.
      const g=s.game;
      const wait={x:0,y:0,mag:0,angle:0,lookX:0,lookY:0,held:0,pressed:0,released:0};
      g.step(wait);
      if(fare!==undefined){
        const {mode}=g.actors.find(a=>a.type==='stage');
        mode.cab.teleport(mode.fares[fare].from,Math.PI);
        for(let i=0;i<12&&!g.dialogue.line;i++)g.step(wait);
        if(!g.dialogue.line) throw new Error('Failed to pick up passenger');
      }
      if(s.world!==w || w.gl!==gl) throw new Error('Renderer was replaced');
    };
    window.nextDraw=()=>{
      draw(.12);
      gpu.readPixels(0,0,1,1,gpu.RGBA,gpu.UNSIGNED_BYTE,pixel);
      if(gpu.isContextLost()) throw new Error('WebGL context lost');
      return w.ready && s.veil<.02 && !s.artBusy;
    };
    window.counts=()=>({
      scene:s.game.sceneId, painted:!!s.art, ...gl.info.memory,
      programs:gl.info.programs.length, draws:w.info.calls, triangles:w.info.triangles,
      rider:w.cabin?.group.visible ? s.game.panel?.rider : undefined,
      seats:w.cabin?.seats.size, failed:s.assets.failed
    });
  });
  const draw=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>r(window.nextDraw()))));
  for(let i=1;i<=rounds;i++) for(const [ch,beat,scene,fare,rider] of visits){
    await page.evaluate(([c,b,f])=>window.visit(c,b,f??undefined),[ch,beat,fare]);
    for(let j=0;j<300;j++) {
      if(await draw() && j>2) break;
      if(j===299) throw new Error('Loading stalled in '+scene);
    }
    await page.evaluate(async()=>{ await window.game.art?.settle?.(); });
    // Include all visible clothes, tree cards and late texture uploads.
    for(let j=0;j<4;j++) await draw();
    const data=await page.evaluate(()=>window.counts());
    if(seats && (data.rider!==rider || (rider && data.seats!==2))) throw new Error('Wrong passengers '+JSON.stringify(data));
    if(data.scene!==scene || data.failed?.length ||
       (!data.painted && !(EARLIER==='1' && scene.startsWith('gate-'))))
      throw new Error('Unexpected scene '+JSON.stringify(data));
    const errors=b.errors.filter(e=>!/GL Driver Message|THREE.Clock|ScriptProcessorNode/.test(e));
    if(errors.length) throw new Error([...new Set(errors)].join('\n'));
    run.data.push({round:i,...data});
    await writeFile(file,JSON.stringify(run,null,2)+'\n');
    console.log(i,scene,data.geometries,data.textures,data.programs);
  }
}finally{ await b.close(); }
