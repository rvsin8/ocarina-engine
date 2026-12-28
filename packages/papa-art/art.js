import * as THREE from 'three';
import { gradeHills, sunAngle, contact, lantern } from './light.js';
import { look } from '@engine/rendering/look';
import { HERO } from '@gameplay/inventory/save';
import { dressPapa } from './hero.js';
import { courtyard } from './courtyard.js';
import { countryside } from './landscape.js';
import { createKit, groves } from './groves.js';
import { canalAgrees, canalZ, onBridge } from './layout.js';
import { masonry } from './masonry.js';
import { soil, sward, stones } from './land.js';
import { water } from './water.js';
import { bridge } from './bridge.js';
import { detail } from './detail.js';
import { people } from './skin.js';

const within=(root,o)=>{for(;o;o=o.parent)if(o===root)return true;return false;};

// Match the hero by the loaded geometry, independent of actor ordering and ids.
function heroRoot(world,id){
  const original=world.assets.ready('cast/'+id);
  if (!original) return;
  const geo=new Set();
  original.scene.traverse(o=>{if(o.isSkinnedMesh)geo.add(o.geometry);});
  let root;
  world.views.group.traverse(o=>{
    if(!root && o.isSkinnedMesh && geo.has(o.geometry)){
      root=o;
      while(root.parent && root.parent.parent!==world.views.group) root=root.parent;
    }
  });
  return root;
}

/** Mount after WorldRenderer.ready. Detach before replacing a scene or quality preset. */
export function mountArt(world, game, quality='high', shared=null){
  const {scene}=world, data=game.scene;
  if(!['village','field'].includes(game.sceneId)) return {update(){},dispose(){}};
  const dusk=data.env.sky==='dusk', field=game.sceneId==='field';
  const undo=[],layers=[],frames=[];
  // The kit (atlas, grown meshes, distance cards) can outlive one scene. Without an owner it is ours.
  const kit=shared??createKit(world.gl,quality);
  const change=(obj,key,value)=>{const old=obj[key];obj[key]=value;undo.push(()=>obj[key]=old);};
  const tint=(color,value)=>{const old=color.clone();color.set(value);undo.push(()=>color.copy(old));};
  const dir=new THREE.Vector3(field?.64:-.56,dusk?.17:field?.24:.56,field?.74:.75).normalize();
  scene.traverse(o=>{
    if(o.isHemisphereLight){
      tint(o.color,dusk?'#8fa6f5':'#a9d7ff');
      tint(o.groundColor,dusk?'#ad705e':'#c99165');
      change(o,'intensity',dusk?1.18:1.03);
    }
    if(o.isDirectionalLight){
      tint(o.color,dusk?'#ffb16c':'#ffe2a3');
      change(o,'intensity',dusk?1.16:4.1);
    }
    const u=o.material?.uniforms;
    if(u?.zen && u?.mid && u?.glow){
      const p=dusk?['#0c1b4d','#394782','#ed8462','#ffa364','#dc98a0','#594680']:
        ['#235cac','#67b9db','#ffe3ab','#ffdda0','#fff2cc','#c8adc0'];
      ['zen','mid','hor','glow','cl','cs'].forEach((k,i)=>tint(u[k].value,p[i]));
      change(u.uSun,'value',dir);
    }
    if(u?.deep && u?.shal) {
      tint(u.deep.value,dusk?'#1b2a52':'#256a66');
      tint(u.shal.value,dusk?'#535691':'#6db3a0');
    }
  });
  change(look.uSunDir,'value',dir);
  undo.push(sunAngle(scene,dir));
  // Level of detail follows the camera that is really about to draw, after the engine has placed it.
  const before=scene.onBeforeRender;
  scene.onBeforeRender=function(gl,s,camera,target){before.call(this,gl,s,camera,target);for(const f of frames)f(camera);};
  undo.push(()=>{scene.onBeforeRender=before;});
  tint(look.uRim.value,dusk?'#ffd395':'#fff1cf');
  tint(look.uFogSun.value,dusk?'#b97e84':field?'#afb4cf':'#ffdfad');
  if(scene.fog) {
    tint(scene.fog.color,dusk?'#70648f':'#91b5d3');
    change(scene.fog,'near',field?620:480);
    change(scene.fog,'far',field?4580:3470);
  }
  const visited=new Set(), high=quality==='high';
  scene.traverse(o=>{
    const m=o.material;
    if(!m?.isMeshStandardMaterial||visited.has(m))return;
    visited.add(m);
    const key=m.customProgramCacheKey();
    if(o.geometry?.attributes.splat){undo.push(soil(m,{field,brick:kit.brick,high,night:dusk}));undo.push(gradeHills(m,dusk));}
    else if(key.startsWith('look:grass'))undo.push(sward(m,{field,night:dusk}));
  });
  undo.push(stones(world,data));
  undo.push(masonry(world,{field,brick:kit.brick,night:dusk,bridge:onBridge}));
  // Everything drawn from the canal's curve waits on the real ground agreeing with it.
  const canal=field&&canalAgrees(data);
  if(canal||!field)undo.push(water(world,{field,night:dusk,high,ripple:kit.ripple,brick:kit.brick}));
  if(canal){const span=bridge(scene,{brick:kit.brick});undo.push(()=>span.dispose());}
  const hero=heroRoot(world,game.save.hero);
  // Only the authored elder is dressed; other save heroes keep their original identity.
  const papa=hero&&game.save.hero===HERO;
  if(papa) layers.push(dressPapa(hero,{quality,crease:kit.ripple}));
  if(!field) layers.push(courtyard(scene,data,quality));
  layers.push(groves(world,data,{kit,canal:canal?canalZ:null,frames}));
  layers.push(countryside(scene,data,quality),contact(scene,game));
  if(dusk)undo.push(lantern(world,frames,9));
  let sun=null;scene.traverse(o=>{if(o.isDirectionalLight&&o.castShadow)sun=o;});
  // Round faces sat inside their own blurred shadow, which showed as a fine screen-door pattern.
  if(sun){const texel=sun.shadow.camera.right*2/sun.shadow.mapSize.x;change(sun.shadow,'normalBias',Math.max(1.6,1.9*texel));change(sun.shadow,'radius',1.5);}
  const lod=detail(world,{high,frames,sun,dress:m=>m.material.isMeshStandardMaterial&&!(papa&&within(hero,m))?people(m):null});if(hero)lod.hero=hero;layers.push({update(){},dispose:()=>lod.dispose()});
  let active=true;
  return {
    heroAttached:!!hero,
    settle:()=>lod.settle(),
    update(seconds){if(active)for(const l of layers)l.update(seconds);},
    dispose(){if(!active)return; active=false;for(const l of layers)l.dispose();undo.reverse().forEach(fn=>fn());if(!shared)kit.dispose();}
  };
}
