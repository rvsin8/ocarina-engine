// Stage the album with the same cast, scenery and lighting as the game.
// npm run build && node tools/papa/memories.mjs [id ...]    Requires Chromium.
import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import sharp from 'sharp';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { launch } from '../preview/play.mjs';

const tmp = process.env.ALBUM_RAW ?? await mkdtemp(path.join(tmpdir(),'papa-prints-'));
const dest = process.env.ALBUM_OUT ?? 'apps/web/public/memories';
const only = process.argv.slice(2);
for (const dir of [tmp,dest]) await mkdir(dir,{recursive:true});
// Every scene is held still: the stage stops directing and each person simply keeps their pose.
const HELP = `(()=>{const g=window.game.game,s=[...g.actors.all()].find(a=>a.type==='stage');g.dialogue.close();g.camera.clearShot();s.update=()=>{};s.mode=null;g.panel=null;const M=36,F=s.folk,pl=g.player;
const W=(e,n,h=0)=>({x:e*M,y:h*M+g.scene.height(e*M,-n*M),z:-n*M});
const ground=p=>{
  const hit=g.col.floor(p.x,p.y+34,p.z);
  return hit && Math.abs(hit.point.y-p.y)<24 ? {...p,y:hit.point.y} : p;
};
window.k={g,s,F,pl,W,ground,yaw:(a,b)=>Math.atan2(b.x-a.x,b.z-a.z),off:(p,a,d,h=0)=>({x:p.x+Math.sin(a)*d*M,y:p.y+h*M,z:p.z+Math.cos(a)*d*M}),
put(f,p,yaw,clip,tag){f.view.hidden=false;f.update=function(){this.an.advance();};f.put(p,yaw);f.act(clip,0);f.look.yaw=f.look.pitch=0;f.view.tag=tag?{handR:tag}:{};},
me(p,yaw,clip,tag){pl.view.hidden=false;pl.update=()=>{};pl.teleport(p,yaw);pl.script(clip,yaw,'scripted');pl.view.tag=tag?{handR:tag}:{};const an=pl.anim;pl.update=()=>an.advance();},
hide(...ids){for(const i of ids)if(F[i])F[i].view.hidden=true;},
// Keep the in-game seats and turn the lens up for a print without subtitles.
family(){
  const dir=window.game.world.direction,frame=dir.frame.bind(dir);
  dir.frame=(...a)=>{
    const shot=frame(...a);
    if(!shot || !dir.parts.get(g.player.id)?.seat)throw new Error('Family missing from photograph');
    shot.at.y+=3.7;
    return shot;
  };
},cam(eye,at,fov=40){g.camera.view=()=>({eye,at,fov,roll:0});}};document.querySelectorAll('.story,.touch').forEach(e=>e.style.display='none');})()`;
const S = {
  'photo-boy': ['2.1', `const p=W(-55.6,66.9);s.props.bike.pos=W(-55.2,66.1);s.props.bike.prevPos=s.props.bike.pos;s.props.bike.yaw=s.props.bike.prevYaw=.5;me(p,1.35,'idle');cam(W(-51.9,67.4,1.05),W(-55.4,66.5,.72),36)`],
  pump: ['2.0', `
    const P=W(-61.52,61.5),p=W(-62.1,62.1);
    me(p,k.yaw(p,P),'pump');
    g.panel={kind:'beat',label:'Pump',mark:.61,done:4,need:7,from:.55,to:.88,pa:''};
    const d=window.game.world.direction,f=d.frame.bind(d);
    d.frame=(...args)=>{
      const s=f(...args);
      if(!s)throw new Error('No pump in courtyard');
      s.at.y=24;
      s.fov=39;
      return s;
    }`],
  lassi: ['2.0', `
    const a=F.aunty.pos,y=F.aunty.yaw;
    put(F.aunty,a,y,'talk');
    me(off(a,y,1.31),y+3.14,'idle','can');
    cam(off(a,y+.92,3.26,1.21),off(a,y,.66,.81),40)`],
  water: ['2.0', `
    s.props.flow.view.ch.fill=1;s.props.flow.view.prevCh.fill=1;
    const a=W(-214,-100),p=W(-210,-96.4);
    put(F.bapu,a,k.yaw(a,p),'idle');
    me(p,-2.2,'pump');
    g.panel={kind:'beat',label:'Cut the bank',mark:.49,done:4,need:5,from:.55,to:.88,pa:''};`],
  's-tubewell': ['2.1', `me(W(220.4,146.6),k.yaw(W(220.4,146.6),W(226,142)),'handsPockets');cam(W(217.6,149.2,1.7),W(226,142,1.0),46)`],
  's-chakki': ['2.1', `me(W(404.6,315.4),k.yaw(W(404.6,315.4),W(402,324)),'handsPockets');cam(W(410,309.5,1.7),W(402,323,1.7),48)`],
  's-safeda': ['2.1', `me(W(494.6,386.4),2.4,'idle');cam(W(489.6,381.8,1.0),W(500,394,3.5),56)`],
  'p-mustard': ['2.1', `const m=W(438.4,340.4);me(m,k.yaw(m,W(453,330)),'toast');cam(W(434.6,342.6,1.6),W(446,335.6,.85),46)`],
  'p-sparrows': ['2.1', `cam(W(557.6,482.6,2.2),W(560,486,2.35),34)`],
  masterji: ['2.1', `
    const a=W(701,627),b=W(699.72,627.07);
    put(F.masterji,ground(a),-1.36,'talk');
    me(ground(b),1.37,'handsPockets');
    cam(W(699.67,624.26,1.37),W(700.39,627,1.05),39)`],
  six: ['2.2', `me(W(-205,-32),1.57,'batSwing','bat');const b=s.props.ball;b.view.hidden=false;b.teleport(W(-202.6,-31.4,2.15),0);cam(W(-208.8,-34.6,.75),W(-203.4,-31.8,1.25),44)`],
  sparrow: ['2.3', `const m=s.props.mark2;m.view.hidden=false;const p=m.pos,a=m.yaw;cam({x:p.x+Math.sin(a+.35)*46,y:p.y+7,z:p.z+Math.cos(a+.35)*46},{x:p.x,y:p.y+1,z:p.z},36)`],
  akhara: ['4.0', `
    hide('challenger');
    const a=W(-36,-127);
    const f=F.pehlwan;
    put(f,ground(off(a,Math.PI/2,.557)),-Math.PI/2,'clinch');
    me(ground(off(a,-Math.PI/2,.557)),Math.PI/2,'clinch');
    g.panel={kind:'bout',foe:f.id,grip:.2,ring:1,tell:null,wind:42,them:'Bittu',round:'Practice',call:''};
    cam(W(-34.86,-130.48,1.42),W(-36,-127,.94),36)`],
  friends: ['4.1', `
    hide('photo');
    me(W(11.46,-20.70),-1.56,'support');
    put(F.pehlwan,W(11.46,-21.30),-1.56,'support');
    F.pehlwan.look.pitch=-.39;
    pl.look.pitch=-.28;
    pl.look.yaw=-.26;
    pl.view.ch.mood=F.pehlwan.view.ch.mood=1;
    cam(W(9.83,-21,1.66),W(11.39,-21,1.39),49)`],
  mala: ['4.3&bits=final:fight,mela:won', `hide('rival');me(W(0,0,.23),.29,'cheer');cam(W(1.37,-3.47,1.49),W(0,0,1.43),39)`],
  dust: ['4.3&bits=final:fight', `me(W(0,0,.30),1.2,'pinned');put(F.rival,W(.96,.96,.28),-2.2,'idle');F.rival.look.pitch=.69;cam(W(-1.68,-3.5,1.13),W(.3,.3,.94),40)`],
  carried: ['4.3&bits=final:help', `const a=W(8,-13),y=2.4;me(a,y,'support');put(F.pehlwan,off(a,y+1.57,.58),y,'support');cam(off(a,y+.5,3.7,1.25),off(a,y+1.2,.3,.9),42)`],
  ticket: ['5.1&bits=fare:village', `
    for (const f of Object.values(F)) if (f!==F.bapu && f.view) f.view.hidden=true;
    const a=W(30,-92);
    put(F.bapu,a,-2.2,'idle');
    F.bapu.view.ch.ticket=1;
    me(off(a,-2.2,1.03),.95,'idle');
    pl.look.pitch=.30;
    F.bapu.look.pitch=.08;
    cam(off(a,-1.61,2.45,1.43),off(a,-2.2,.45,1.46),39)`],
  cot: ['5.2', `
    s.set('clock',21.32);
    g.dialogue.start([{text:'',cot:W(-67.62,62.3)}],F.bapu);
    k.family()`],
  cap: ['5.3', `
    const a=W(-57.0,65.6);
    put(F['sis-girl'],a,2.2,'idle','gateLamp');
    me(off(a,2.2,.95),-.94,'idle');
    pl.view.ch.cap=1;
    cam(off(a,1,2.61,1.38),off(a,2.2,.46,1.245),43)`],
  river: ['6.4', `
    const c=s.props.cab;
    c.update=()=>{};
    c.teleport(W(-308.45,100.63),-1.01);
    me(W(-311.48,97.09),-1.57,'handsPockets');
    cam(W(-301.9,98.9,2.06),W(-310,99.2,1.6),38)`],
  saag: ['6.5', `me({x:104,y:0,z:-62},Math.PI,'stir');cam({x:62,y:77,z:-109},{x:106,y:50,z:-78},43)`],
  logbook: ['6.5', `me({x:52,y:0,z:92},3.14,'sitCot');cam({x:96,y:70,z:92},{x:54,y:32,z:46},40)`],
  page: ['7.3', `
    const d=F['sis-elder'];
    g.dialogue.start([{text:'',face:'sis-elder'}],d);
    k.family()`],
  charpai: ['8.2&bits=met-son', `
    const c=W(-211.2,-100.2), a=Math.PI*.6;
    c.y=F['orange-turban-elder'].pos.y;
    const front=off(c,a,.16);
    put(F['orange-turban-elder'],off(front,a-Math.PI/2,.35),a+.17,'sitCot');
    me(off(front,a+Math.PI/2,.35),a-.19,'sitCot');
    cam(off(c,a-.08,3.31,1.28),off(c,a,.18,.79),37)`],
  lamp: ['8.3', `
    const lamp=s.props.lamp, t={...lamp.pos,y:0};
    lamp.view.hidden=false;
    lamp.view.ch.steady=lamp.view.prevCh.steady=1;
    hide('aunty','kid-red','kid-shawl','blue-polo-elder');
    put(F['sis-elder'],off(t,.78,1.23),2.85,'idle');
    put(F['orange-turban-elder'],off(t,2.33,1.17),-.48,'idle');
    me(off(t,2.60,1.72),-.02,'idle');
    cam(off(t,1.36,4.48,1.28),off(t,1.95,.52,.91),37)`],
};
const shots = only.length ? only : [...Object.keys(S),'canal'];
for (const key of shots) if (!Object.hasOwn(S,key) && key!=='canal') throw new Error('Unknown memory '+key);
const {page,open,errors,close}=await launch({w:600,h:400});
const timeout=300000;
page.setDefaultTimeout(timeout);
page.on('pageerror',e=>console.error('Page error',e.message));
async function capture(id) {
  const first=errors.length;
  const [at,pose]=S[id]??['3.0'];
  await page.setViewportSize({width:600,height:400});
  await open('?papa='+at+'&debug=1&q=high');
  console.log('Opened',id,at);
  // A full-size software-rendered print can need more than thirty seconds
  // for the first sun shadow. This changes only the authoring tab.
  await page.waitForFunction(()=>!!window.game?.world);
  await page.evaluate(()=>{window.game.world.warmup.frameLimitMs=180000;});
  await page.waitForFunction(()=>{
    const w=window.game?.world;
    if (w?.warmup?.phase==='failed') throw new Error(w.warmup.error);
    return w?.ready;
  },null,{polling:200});
  console.log('Loaded',id);
  if (id==='canal') {
    // Keep the campaign flag so the crossing has the same twilight and clothes.
    await page.evaluate(()=>window.game.game.load('gate-light','start'));
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  }
  await page.waitForFunction(()=>{
    const s=window.game;
    if(s.world.warmup.phase==='failed') throw new Error(s.world.warmup.error);
    return s.artFailed || s.world.ready && s.art && !s.artBusy && s.veil<.02;
  },null,{polling:200});
  console.log('Settled',id);
  await page.addStyleTag({ content: '.story,.touch,.hud,.banner,.talk,nextjs-portal{display:none!important}' });
  // Freeze the story before setting the mark. Use the regular camera
  // accessor, retaining the cast's posture, lamps and other held objects.
  await page.evaluate(()=>{
    const s=window.game;
    if(s.artFailed) throw new Error('Art failed');
    s.printFrame=s.frame.bind(s);
    s.frame=()=>{};
    s.game.frame=()=>1;
    s.adapt=()=>{};
  });
  if (id==='canal') {
    await page.evaluate(()=>{
      const g=window.game.game;
      g.dialogue.close();
      const p=g.player.pos;
      g.camera.view=()=>({eye:{x:p.x+130,y:p.y+92,z:p.z+150},at:{x:p.x-30,y:p.y+22,z:p.z-190},fov:46,roll:0});
    });
  } else {
    await page.evaluate(HELP+';(()=>{const {g,s,F,pl,W,ground,off,put,me,hide,cam}=k;'+pose+'})()');
  }
  await page.evaluate(()=>{
    const s=window.game,g=s.game;
    for(let i=0;i<7;i++)g.step({x:0,y:0,angle:0,mag:0,held:0,pressed:0,released:0,lookX:0,lookY:0});
    s.printFrame(.19);
  });
  // Some family members first enter on the opening simulation tick of a
  // checkpoint. Their meshes can arrive after the scene has warmed. Allow
  // asynchronous body attachment and another pass for items on sockets.
  for(let pass=0;pass<2;pass++){
    await page.waitForFunction(()=>{
      const {assets}=window.game.world;
      if(assets.failed.length) throw new Error('Missing '+assets.failed.join(','));
      return assets.loaded===assets.pending;
    },null,{polling:100});
    await page.evaluate(async()=>{
      const s=window.game;
      s.printFrame(.19);
      await s.art?.settle?.();
    });
  }
  // Frame at half size so a software renderer can finish the full warmup.
  // Resize before the final draw, retaining the composition and 3:2 aspect.
  await page.setViewportSize({width:1200,height:800});
  await page.waitForFunction(()=>{
    const canvas=window.game.world.gl.domElement;
    return canvas.width===1200 && canvas.height===800;
  },null,{polling:150});
  const scene=await page.evaluate(async()=>{
    const s=window.game,g=s.game;
    await new Promise(requestAnimationFrame);
    s.printFrame(.19);
    for(const a of g.actors.all()){
      if(!a.view?.model.startsWith('cast/')||a.view.hidden) continue;
      const v=s.world.views.live.get(a.id)?.v;
      if(v?.root.visible && (!v.joints || !v.body || v.body.scale.x<2))
        throw new Error('Unposed '+a.view.model+' in '+g.sceneId);
    }
    if(!s.world.ready || s.artBusy || !s.art || s.veil>.01 || s.world.gl.getContext().isContextLost()) throw new Error('Unsettled camera in '+g.sceneId);
    return g.sceneId;
  });
  if(process.env.ALBUM_TRACE) console.log(id,await page.evaluate(()=>{
    const s=window.game,g=s.game;
    const out=[];
    for (const a of g.actors.all()) {
      const v=s.world.views.live.get(a.id)?.v;
      if(v && a.view?.model.startsWith('cast/') && v.root.position.distanceTo(s.world.camera.position)<300){
        const p=v.root.position.clone();
        const head=v.joints?.bone('lids');
        if(head) head.getWorldPosition(p);
        out.push([a.view.model,!!a.view.hidden,v.root.visible,p.project(s.world.camera).toArray().map(x=>x.toFixed(2)),
          v.body?.visible,v.body?.scale.x,v.mats?.[0]?.userData?.fx?.uFade?.value]);
      }
    }
    return JSON.stringify(out);
  }));
  const bad=errors.slice(first).filter(e=>!/GL Driver Message|THREE.Clock|ScriptProcessorNode/.test(e));
  if(bad.length)throw new Error(bad.join('\n'));
  const frame = await page.screenshot({ path: path.join(tmp,id+'.png'),timeout });
  const { channels } = await sharp(frame).stats();
  if (channels.slice(0,3).every(c => c.stdev < 8 || c.mean < 12)) throw new Error('Empty photograph: '+id);
  console.log('Captured',id,scene);
}

try {
  for (const id of shots) {
    try {
      await capture(id);
      await sharp(path.join(tmp,id+'.png')).webp({quality:88,effort:5,smartSubsample:true}).toFile(path.join(dest,id+'.webp'));
    } catch(error) {
      process.exitCode=1;
      const state=await page.evaluate(()=>{
        const s=window.game;
        return {scene:s?.game?.sceneId,art:!!s?.art,veil:s?.veil,phase:s?.world?.warmup?.phase,failed:s?.assets?.failed};
      }).catch(()=>null);
      console.error('FAILED',id,String(error.message).slice(0,500),state,errors.slice(-2));
    }
  }
} finally {
  await close();
  if (!process.env.ALBUM_RAW) await rm(tmp,{recursive:true,force:true});
}
