// A standalone viewer of the real world, actors and in-memory simulation.
// Loading it cannot instantiate the app's save store, Next page or session.
import * as THREE from 'three';
import { Game } from '@gameplay/game';
import { newSave } from '@gameplay/inventory/save';
import { SCENES } from '@world/scenes';
import { CollisionWorld } from '@engine/physics/collision-world';
import { DeviceInput } from '@engine/input/devices';
import { makeInput, InputLatch, Btn, neutralInput } from '@engine/input/input';
import { Assets } from '@engine/rendering/assets';
import { WorldRenderer } from '@engine/rendering/world-renderer';
import { QUALITY } from '@engine/rendering/quality';
import { portraitLens } from '../../../packages/papa-art/lens.js';
import { mountArt } from '../../../packages/papa-art/art.js';
import { mountUI } from './interface.js';
import { readState } from './state.js';


import './fonts.css';
import './interface.css';
import { mountTouch } from './touch.js';
import './touch.css';


const params = new URLSearchParams(location.search);
const fixed = params.has('fixed'), base = params.has('base');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const touchDevice=matchMedia('(any-pointer: coarse)').matches;
const quality = (params.get('quality') ?? (touchDevice?'low':'high')) === 'low' ? 'low' : 'high';
const loading = document.querySelector('#loading');
const uiRoot = document.querySelector('#ui');
const stops = ['village','field','festival'];
const stop = stops.includes(params.get('view')) ? params.get('view') : 'village';
const input = new InputLatch(), devices = new InputLatch();

const nextFrame = () => new Promise(resolve=>requestAnimationFrame(resolve));
const vec = (x,y,z)=>({x,y,z});

function cameraFor(game, frame, t) {
  const p = game.player.pos;
  const yaw = game.player.yaw;
  const f = (ahead,side,height) => vec(p.x + Math.sin(yaw)*ahead - Math.cos(yaw)*side,
    p.y + height, p.z + Math.cos(yaw)*ahead + Math.sin(yaw)*side);
  if(frame==='portrait') return {eye:f(65,-23,58),at:f(0,0,51),fov:39,roll:0};
  const title = frame==='title';
  const drift = title && !motion.matches && !document.querySelector('.pu-still') ? 5*Math.sin(t*.21) : 0;
  return title ? {eye:f(76,-47+drift,54),at:f(0,41,48),fov:37,roll:0}
    : stop==='village' ? {eye:f(-43,17,67),at:f(115,-12,22),fov:68,roll:0} : stop==='festival' ? {eye:f(-60,32,66),at:f(140,-38,66),fov:69,roll:0}
    : {eye:f(-87,18,82),at:f(90,-37,59),fov:54,roll:0};
}

function go(query) {
  const u = new URL(location.href);
  for (const [key,val] of Object.entries(query)) {
    if(val==null) u.searchParams.delete(key); else u.searchParams.set(key,val);
  }
  location.assign(u);
}

async function boot() {
  await CollisionWorld.init();
  const save = newSave();
  const views = {...SCENES};
  // An isolated camera inspection spawn, with the original terrain and collision.
  // Neither the supplied scene nor the player's stored position is changed.
  if(stop==='field') {
    Object.assign(save, {scene:'field',spawn:'vista',flags:{quest:['started']}});
    views.field = state => {
      const s=SCENES.field(state);
      const x=Number(params.get('x')??-1018),z=Number(params.get('z')??-820);
      return {...s, spawns:{...s.spawns, vista:{pos:vec(x,s.height(x,z)+2,z),yaw:Number(params.get('yaw')??.835)}}};
    };
  } else if(stop==='festival') Object.assign(save,{won:true,spawn:'festival'});
  const game = new Game(views,save);
  for(let i=0;i<7;i++) game.step(neutralInput());
  const gl = new THREE.WebGLRenderer({canvas:document.querySelector('canvas'),
    antialias:quality==='high', preserveDrawingBuffer:fixed, powerPreference:'high-performance'});
  const shaderErrors=[];
  gl.debug.onShaderError=(ctx,program,vertex,fragment)=>{
    const message=[ctx.getProgramInfoLog(program),ctx.getShaderInfoLog(vertex),ctx.getShaderInfoLog(fragment)].join(' ');
    shaderErrors.push(message);console.error(message);
  };
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50,1,6,24000);
  const assets = new Assets('',quality==='low'?1:4,globalThis.papaAsset);
  // Hold the same engine preset on both sides of each comparison.
  const preset={...QUALITY.low,shadow:quality==='low'?512:1536,grassFar:quality==='low'?270:560,
    grassStep:quality==='low'?30:17,treeFar:quality==='low'?1800:3500};
  const world = new WorldRenderer(gl,scene,camera,assets,preset);
  let art, elapsed=0, ready=false, walking=false, portrait=params.has('portrait');
  const screen=params.get('screen') || (stop==='village'?'title':'hud');
  // The first print shows the current in-memory journey. No access to saved slots.
  const slots = [{name:'Current journey',subtitle:game.scene.name},null,null];
  let requestedChoice=null, releaseStick=false;
  function consume(){
    const frame=input.consume(), other=devices.consume();
    const axes=makeInput(tx || ty ? tx : other.x, tx || ty ? ty : other.y);
    Object.assign(frame, { x:axes.x, y:axes.y, mag:axes.mag, angle:axes.angle });
    frame.held |= other.held;
    frame.pressed |= other.pressed;
    frame.released = (frame.released | other.released) & ~frame.held;
    frame.lookX += other.lookX; frame.lookY += other.lookY;
    const line=game.dialogue.line;
    if(requestedChoice!==null){
      if(!line?.choices?.[requestedChoice]) requestedChoice=null;
      else if(game.dialogue.choice===requestedChoice){
        frame.pressed|=Btn.Action;
        requestedChoice=null;
      } else {
        // Pulse the game's normal menu axis, then release before another move.
        frame.y=releaseStick?0:-1;
        releaseStick=!releaseStick;
      }
    }
    return frame;
  }
  let touch,tx=0,ty=0;
  const startWalking=()=>{walking=true;world.view=null;portrait=false;};
  const controller = new DeviceInput(devices, gl.domElement,
    {mouseSensitivity:1, invertY:false, padLook:1.4}, () => ready && ui.screen==='hud');
  let waitForPadRelease = false;
  function action(type,value) {
    if(type==='choice'){requestedChoice=value;releaseStick=false;}
    if(type==='next' && game.dialogue.open) {
      input.setButton(Btn.Action,true); input.setButton(Btn.Action,false);
    }
    if(type==='screen') {touch?.clear(); controller.release(); input.clear(); waitForPadRelease=true;}
  }
  const ui=mountUI(uiRoot,{onAction:action});
  ui.update(readState(game,slots,screen==='dialogue'));
  ui.show(screen);
  if(!base) document.body.classList.add('art');
  uiRoot.hidden=base || params.has('clean');
  uiRoot.querySelector('.papa-ui').dataset.touch=String(touchDevice);
  touch=mountTouch(document.body,{
    enabled:()=>ready && ui.screen==='hud' && !uiRoot.hidden,
    move:(x,y)=>{tx=x;ty=y;if(x||y)startWalking();},
    look:(x,y)=>{startWalking();input.look(x,y);},
    button:(name,on)=>{if(on)startWalking();input.setButton(Btn[name],on);},
    menu:()=>ui.show('journal'),
    cycle:()=>go({view:stops[(stops.indexOf(stop)+1)%3],screen:'hud',portrait:null})
  });
  function resize(){
    gl.setPixelRatio(quality==='low'?.66:1);gl.setSize(innerWidth,innerHeight,false);world.resize(innerWidth,innerHeight);
  }
  resize();
  const lens = ()=>portrait?'portrait':ui.screen==='title'?'title':'wide';
  world.view = () => cameraFor(game,lens(),elapsed);
  const depth=!base && quality==='high' && gl.extensions.has('EXT_color_buffer_float') ? portraitLens(gl,camera) : null;
  const paint = (dt,alpha=1)=>{
    elapsed+=dt;
    art?.update(elapsed);
    const render=()=>world.render(game,alpha,dt,input.pendingLook);
    if(depth && art && !walking && lens()!=='wide') depth.draw(render,game.player);
    else render();
    if(shaderErrors.length)throw Error('WebGL shader failed: '+shaderErrors.join(' '));
  };
  paint(0);
  const deadline=performance.now()+120000;
  while (!world.ready || assets.loaded<assets.pending) {
    if(assets.failed.length) throw Error('Could not load '+assets.failed.join(', '));
    if(performance.now()>deadline) throw Error('Scene loading timed out');
    await nextFrame();
    if(assets.loaded===assets.pending) paint(0);
  }
  if(assets.failed.length) throw Error('Missing models or textures');
  if(!base) art=mountArt(world,game,quality);
  if(fixed) await art?.settle?.();
  paint(.05);
  await document.fonts.ready;
  loading.hidden=true;
  window.dispatchEvent(new Event('pointermove'));
  if(ui.screen==='title') uiRoot.querySelector('button')?.focus({preventScroll:true});
  ready=true;
  let last=performance.now(),version=game.sceneVersion;
  function tick(dt){
    let alpha=1;
    const still=motion.matches || !!uiRoot.querySelector('.pu-still');
    if (ui.screen === 'hud') {
      const pad = Array.from(navigator.getGamepads?.() || []).find(p => p?.connected && p.mapping === 'standard');
      if (!pad?.buttons.some(b => b.pressed)) waitForPadRelease = false;
      if (!waitForPadRelease) controller.poll(dt);
      if (devices.stickX || devices.stickY || devices.pendingLook.x || devices.pendingLook.y ||
          (!waitForPadRelease && pad?.buttons.some(b => b.pressed))) startWalking();
    }
    if((walking && ui.screen==='hud') || (ui.screen==='title' && !still && !fixed && !walking) || game.dialogue.open) {

      alpha=game.frame(dt,consume);
      world.handle(game.events.drain());
      if(game.sceneVersion!==version){
        art?.dispose();
        // The next render rebuilds the world. Reattach once its assets are ready.
        art=null; version=game.sceneVersion; slots[0].subtitle=game.scene.name;
      }
      ui.update(readState(game,slots));
      if(game.dialogue.open && ui.screen==='hud') ui.show('dialogue');
      if(!game.dialogue.open && ui.screen==='dialogue') ui.show('hud');
    }
    paint(still && !walking?0:dt,alpha);
    if (!base && !art && world.ready) art=mountArt(world,game,quality);
  }
  const animate=now=>{
    tick(Math.max(0,Math.min(.1,(now-last)/1000)));
    last=now;requestAnimationFrame(animate);
  };
  const onKey=e=>{
    const k=e.key.toLowerCase();
    if(e.repeat||e.metaKey||e.ctrlKey||e.altKey) return;
    if(k==='b') go({base:base?null:1,screen:ui.screen});
    if(k==='v') go({view:stops[(stops.indexOf(stop)+1)%3],screen:'hud',portrait:null});
    if(k==='t') go({view:'village',screen:'title',portrait:null});
    if(k==='p'){portrait=!portrait;walking=false;world.view=()=>cameraFor(game,lens(),elapsed);}
    if(ui.screen==='hud' && ['w','a','s','d','e','j','k','q','l','f','r','h','c',' ','arrowup','arrowdown','arrowleft','arrowright'].includes(k)) {
      startWalking();
    }
  };
  addEventListener('keydown',onKey);
  addEventListener('blur',()=>{touch.clear();input.clear();});
  addEventListener('resize',()=>{resize();paint(0);});
  const ctx=gl.getContext(),debug=ctx.getExtension('WEBGL_debug_renderer_info');
  window.papa = {
    get ready(){return ready;},
    info:()=>({renderer:debug?ctx.getParameter(debug.UNMASKED_RENDERER_WEBGL):ctx.getParameter(ctx.RENDERER),
      calls:gl.info.render.calls,triangles:gl.info.render.triangles,...gl.info.memory,shaderErrors,jsHeapBytes:performance.memory?.usedJSHeapSize??null,
      screen:ui.screen,view:stop,quality,base,attached:art?.heroAttached,tick:game.tick,eye:camera.position.toArray(),
      size:[gl.domElement.width,gl.domElement.height],hero:{...game.player.pos},loaded:assets.loaded,
      failed:assets.failed}),
    show(s){ui.update(readState(game,slots,s==='dialogue'));ui.show(s);paint(0);window.dispatchEvent(new Event('pointermove'));},
    frame:tick,
    async profile(n=60) {
      if(!fixed) throw Error('Use ?fixed to avoid a competing animation loop');
      const samples=[],pixel=new Uint8Array(4);
      for(let i=0;i<n+2;i++){
        await nextFrame();
        const t=performance.now();
        tick(1/60);
        // Include GPU completion, not just WebGL command submission.
        ctx.readPixels(0,0,1,1,ctx.RGBA,ctx.UNSIGNED_BYTE,pixel);
        if(i>=2) samples.push(performance.now()-t);
      }
      samples.sort((a,b)=>a-b);
      return {n,medianMs:(samples[Math.floor((n-1)/2)]+samples[Math.floor(n/2)])/2,p95Ms:samples[Math.ceil(n*.95)-1],samples};
    }
  };
  if(!fixed) requestAnimationFrame(animate);
}
boot().catch(error=>{loading.hidden=false;loading.textContent=error.message;console.error(error);});
