import * as THREE from 'three';
import { gradeHills, sunAngle, contact } from './light.js';
import { look } from '@engine/rendering/look';
import { dressPapa } from './hero.js';
import { courtyard } from './courtyard.js';
import { orchard } from './canal.js';
import { countryside } from './landscape.js';

// Patch only the active renderer. Preserve all stock shader injections and references.
function weather(material,kind,night){
  const before=material.onBeforeCompile, key=material.customProgramCacheKey;
  const wet = ['stone','cobble','tile'].includes(kind);
  const oldNormal=material.normalScale.clone();
  material.normalScale.setScalar(wet?.72:.87);
  material.customProgramCacheKey=()=>key.call(material)+':karwal:'+kind+night;
  material.onBeforeCompile=function(shader,renderer){
    before.call(this,shader,renderer);
    const field = `float patina = vn3(vWPos*.033)*.6+vn3(vWPos*.11)*.3+vn3(vWPos*.44)*.1;`;
    const surface= wet ? `
      float slick = smoothstep(.40,.61,patina)*smoothstep(.45,.89,abs(normalize(cross(dFdx(vWPos),dFdy(vWPos))).y));
      diffuseColor.rgb *= mix(vec3(.95,.94,.97),vec3(.45,.55,.62),slick);
      roughnessFactor = mix(.85,.24,slick);` : `
      float scuff=smoothstep(.20,.63,patina+min(.26,max(0.,vWPos.y)*.003));
      diffuseColor.rgb *= mix(vec3(.49,.40,.32),vec3(1.03,.99,.89),scuff);
      roughnessFactor = mix(.76,.99,scuff);`;
    shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',
      '#include <roughnessmap_fragment>\n'+field+surface);
  };
  material.needsUpdate=true;
  return ()=>{material.normalScale.copy(oldNormal);material.onBeforeCompile=before;material.customProgramCacheKey=key;material.needsUpdate=true;};
}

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
export function mountArt(world, game, quality='high'){
  const {scene}=world, data=game.scene;
  if(!['village','field'].includes(game.sceneId)) return {update(){},dispose(){}};
  const dusk=data.env.sky==='dusk', field=game.sceneId==='field';
  const undo=[],layers=[];
  const change=(obj,key,value)=>{const old=obj[key];obj[key]=value;undo.push(()=>obj[key]=old);};
  const tint=(color,value)=>{const old=color.clone();color.set(value);undo.push(()=>color.copy(old));};
  const dir=new THREE.Vector3(field?.64:-.56,dusk?.17:field?.24:.56,field?.74:.75).normalize();
  scene.traverse(o=>{
    if(o.isHemisphereLight){
      tint(o.color,dusk?'#a8bdff':'#a9d7ff');
      tint(o.groundColor,dusk?'#ad705e':'#c99165');
      change(o,'intensity',dusk?1.42:1.03);
    }
    if(o.isDirectionalLight){
      tint(o.color,dusk?'#ffb16c':'#ffe2a3');
      change(o,'intensity',dusk?1.44:4.1);
    }
    const u=o.material?.uniforms;
    if(u?.zen && u?.mid && u?.glow){
      const p=dusk?['#0c1b4d','#394782','#ed8462','#ffa364','#dc98a0','#594680']:
        ['#235cac','#67b9db','#ffe3ab','#ffdda0','#fff2cc','#c8adc0'];
      ['zen','mid','hor','glow','cl','cs'].forEach((k,i)=>tint(u[k].value,p[i]));
      change(u.uSun,'value',dir);
    }
    if(u?.deep && u?.shal) {
      tint(u.deep.value,dusk?'#152855':'#315c63');
      tint(u.shal.value,dusk?'#535691':'#82a692');
    }
  });
  change(look.uSunDir,'value',dir);
  undo.push(sunAngle(scene,dir));
  tint(look.uRim.value,dusk?'#ffd395':'#fff1cf');
  tint(look.uFogSun.value,dusk?'#b97e84':field?'#afb4cf':'#ffdfad');
  if(scene.fog) {
    tint(scene.fog.color,dusk?'#70648f':'#91b5d3');
    change(scene.fog,'near',field?620:480);
    change(scene.fog,'far',field?4580:3470);
  }
  // Use the sky-probe reflection for selectively damp surfaces.
  const names=['cobble','tile','stone','brick','plaster','timber'];
  const visited=new Set();
  scene.traverse(o=>{
    const m=o.material;
    if(!m?.isMeshStandardMaterial||visited.has(m))return;
    if(o.geometry?.attributes.splat || (o.isInstancedMesh && m.customProgramCacheKey().startsWith('look:') && (m.map?.image?.src?.includes('c-pine') || m.map?.image?.src?.includes('bark') || m.customProgramCacheKey().includes('core')))){visited.add(m);undo.push(gradeHills(m,dusk));return;}
    const path=m.map?.image?.src||'';
    const name=names.find(k=>path.endsWith('/tex/'+k+'.webp'));
    if(name){visited.add(m);undo.push(weather(m,name,dusk));}
  });
  undo.push(orchard(world, quality));
  const hero=heroRoot(world,game.save.hero);
  if(hero && game.save.hero === 'orange-turban-elder') layers.push(dressPapa(hero,quality));
  if(!field) layers.push(courtyard(scene,data,quality));
  layers.push(countryside(scene,data,quality),contact(scene,game));
  let active=true;
  return {
    heroAttached:!!hero,
    update(seconds){if(active)for(const l of layers)l.update(seconds);},
    dispose(){if(!active)return; active=false;for(const l of layers)l.dispose();undo.reverse().forEach(fn=>fn());}
  };
}
