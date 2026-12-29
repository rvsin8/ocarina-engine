import * as T from 'three';
import { ROOTS } from './fields.js';
import { crop, ground } from '@world/karwal/village';

// Botanical silhouettes, drawn once in four adjoining panels. Each panel
// sits on a separate bent strip in a tuft. The ears, flowers and seed heads
// move with their own stems, including when the rider parts them.
function sprays() {
  const canvas = document.createElement('canvas');
  const w = 256, h = 256;
  canvas.width = 4*w; canvas.height = h;
  const d = canvas.getContext('2d');
  let seed = 978;
  const random = () => ((seed = (Math.imul(1664525,seed)+1013904223)>>>0) / 4294967296);
  const leaf = (x,y,dx,dy,size,c) => {
    d.beginPath(); d.moveTo(x,y);
    d.bezierCurveTo(x+dx*.2-size,y+dy*.48-8,x+dx*.78-size,y+dy-9,x+dx,y+dy);
    d.bezierCurveTo(x+dx*.78+size,y+dy-2,x+dx*.4+size,y+dy*.4,x,y);
    d.fillStyle = c; d.fill();
  };
  for(let i=0;i<4;i++) {
    const petals = i===1;
    const reeds = i===3;
    d.save(); d.translate(i*w,0); d.beginPath(); d.rect(5,4,w-10,h-4); d.clip();
    for(let j=0;j<(petals?11:17);j++) {
      const x = 24+random()*207, y = 27+random()*95, bend = 35*(random()-.5);
      const green = ['#526520','#678330','#769244','#96a341'][j%4];
      d.lineWidth = petals || reeds ? 3.8 : 2.8;
      d.beginPath(); d.moveTo(x,260); d.quadraticCurveTo(x-bend*.7,y+72,x+bend,y);
      d.strokeStyle=green; d.stroke();
      const dx = x+bend;
      for(let l=0;l<6;l++) {
        const s = (j+l)%2 ? 1 : -1, k = .14+l*.138;
        leaf(x+bend*k*k,252-(250-y)*k,s*(21+random()*33),-(18+random()*(reeds?94:54)),petals?9:reeds?5:3,green);
      }
      if(petals) {
        for(let l=0;l<12;l++) {
          d.beginPath();
          d.ellipse(dx+Math.sin(l*2.4)*(3+l*.93),y-17+l*2.1,3+random()*3,4+random()*2,l,0,Math.PI*2);
          d.fillStyle=l%4===0?'#ffe572':l%2?'#e5aa23':'#ffca32'; d.fill();
        }
      } else if(i===2) {
        for(let l=0;l<9;l++) leaf(dx,y+2*l,l%2?-6:6,-14,2.9,l%2?'#abb550':'#ccbd57');
      }
    }
    d.restore();
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  map.anisotropy=2;
  return map;
}
const random = (x,y,s) => {
  let n=Math.imul(x,374761393)+Math.imul(y,668265263)+Math.imul(s,974634777);
  n=Math.imul(n^(n>>>13),1274126177);
  return ((n^(n>>>16))>>>0)/4294967296;
};
const kinds = {berseem:0,mustard:1,wheat:2,cane:3};
const NEAR=360, DISTANT=1080;

/** Only the agricultural scenes stream these patches. All of a field's
 * fine silhouettes share one material. Destroy chunks as they leave view. */
export function harvest(scene, game, high, shade) {
  const data=game.scene, then=/^k-(then|leave)/.test(game.sceneId);
  const map=sprays(), group=new T.Group(), now={value:0}, focus={value:new T.Vector3()};
  const path={value:new T.Vector3()}, rider=game.actors.find(a=>a.type==='bicycle');
  const material=new T.MeshLambertMaterial({
    map,side:T.DoubleSide,alphaTest:.39,color:'#fff8e2',emissive:'#282322',emissiveMap:map,
    emissiveIntensity:data.env.sky==='dusk'?.86:1.45
  });
  const far=high?1050:730;
  material.onBeforeCompile=s=>{
    Object.assign(s.uniforms,shade,{uHarvest:now,uHere:focus,uTrail:path});
    s.vertexShader=s.vertexShader.replace('#include <common>',`
      #include <common>
      ${ROOTS}
      attribute vec4 aStem;
      uniform float uHarvest;
      uniform vec3 uHere, uTrail;
      varying float vShade;
    `).replace('#include <uv_vertex>',`
      #include <uv_vertex>
      float field=step(4.,aStem.w), plant=floor(aStem.w)-4.*field;
      float scale=fract(aStem.w);
      vMapUv.x=(plant+.022+.956*uv.x)*.25;
      vEmissiveMapUv=vMapUv;
    `).replace('#include <begin_vertex>',`
      float rnd=scale*69.;
      float co=cos(rnd), si=sin(rnd);
      float wind=sin(uHarvest*1.68+.017*aStem.x+.02*aStem.z);
      vec2 delta=aStem.xz-uHere.xz;
      float dist=length(delta);
      // A short wake behind feet or wheels. Flatten the stems at the
      // centre and push those at the margins out to the sides.
      vec2 back=uTrail.xz;
      float k=clamp(dot(delta,back)/max(1.,dot(back,back)),-.18,1.);
      vec2 fromTrail=delta-k*back;
      float near_=1.-smoothstep(9.,47.+8.*uTrail.y,length(fromTrail));
      vec2 view_=normalize(cameraPosition.xz-uHere.xz+vec2(.001));
      float along_=dot(view_,delta);
      float over_=1.-smoothstep(7.,32.,length(delta-view_*clamp(along_,0.,104.)));
      float part_=max(near_,over_*.87);
      float band=.5+.5*sin(.009*aStem.z+.003*aStem.x);
      float strip=sin(.021*aStem.x+.11*band);
      float course=smoothstep(.78,1.,strip)*(.12+.43*band);
      float end_=dist/(.83+.19*band+.23*scale);
      float extent=1.-smoothstep(.44,1.,end_/${far}.);
      if(field>.5) extent=smoothstep(.32,.67,end_/${far}.)*(1.-smoothstep(1180.,2340.,end_));
      vec3 transformed=position;
      transformed.xz=mat2(co,si,-si,co)*transformed.xz;
      transformed.xz+=(wind*vec2(2.3,1.4)+.7*sin(.7*wind+uHarvest*2.6+rnd)+
        part_*15.*normalize(fromTrail+vec2(.01)))*uv.y*uv.y;
      transformed.y*=extent*(1.-.81*part_)*(.82+.33*scale)*(1.-course);
      transformed.y*=plant<.5?12.:plant<1.5?31.:plant<2.5?24.:49.;
      transformed+=aStem.xyz;
      vShade=(.43+uv.y*.68)*(.76+.21*scale+.12*band)+.072*wind;
      vShade*=(1.-.61*rootsAt(aStem.xz))*(1.-.32*course);
      vShade=mix(vShade,.99,field*.31);
    `);
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying float vShade;')
      .replace('#include <map_fragment>','#include <map_fragment>\n diffuseColor.rgb*=vShade;')
      .replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\n normal = normalize((viewMatrix*vec4(.06,1.,.08,0.)).xyz);');
  };
  material.customProgramCacheKey=()=> 'karwal-harvest-'+far;
  // A narrow, broken skyline of low-detail sprays continues each field
  // beyond the detailed tufts. Only the nearest panels have a midrib.
  function shape(distant) {
    const pos=[],uv=[],normal=[],index=[];
    const count=distant?1:3, width=distant?(high?64:79):(high?16:21);
    for(let i=0;i<count;i++) {
      const a=i*Math.PI/count,dx=Math.sin(a),dz=Math.cos(a);
      // Split the long spans in thirds so ears of wheat and flowers
      // keep their aspect. UV seams keep mip derivatives continuous.
      const panels=distant?3:1;
      for(let k=0;k<panels;k++) {
        const first=pos.length/3;
        for(const y of distant?[0,1]:[0,.54,1]) for(const sign of [-1,1]) {
          const x=width*((sign+1+2*k)/panels-1);
          pos.push(x*dx-dz*5,y,x*dz+dx*5); uv.push(sign>0?1:0,y); normal.push(0,1,0);
        }
        for(let j=first;j<pos.length/3-2;j+=2) index.push(j,j+1,j+2,j+1,j+3,j+2);
      }
    }
    return {pos,uv,normal,index};
  }
  const nearby=shape(false), horizon=shape(true);
  const build=(cx,cz,distant)=>{
    const size=distant?DISTANT:NEAR;
    const n=high?13:10, step=size/n, stems=[];
    for(let i=0;i<n;i++) for(let j=0;j<n;j++) {
      const a=cx*n+i,c=cz*n+j;
      const x=(a+.5+.42*(random(a,c,1)-.5))*step;
      const z=(c+random(a,c,2))*step;
      const k=kinds[crop(x/36,-z/36,then?'then':'now')];
      if(k===undefined || k===0 && (distant || random(a,c,4)<.72)) continue;
      if(data.grass.mask(x,z)<.35) continue;
      stems.push(x,ground(x/36,-z/36)-.5,z,(distant?4:0)+k+.01+.98*random(a,c,3));
    }
    if(!stems.length) return null;
    const {pos,uv,normal,index}=distant?horizon:nearby;
    const g=new T.InstancedBufferGeometry();
    g.setIndex(index);
    for(const [name,v,k] of [['position',pos,3],['normal',normal,3],['uv',uv,2]]) g.setAttribute(name,new T.Float32BufferAttribute(v,k));
    g.setAttribute('aStem',new T.InstancedBufferAttribute(new Float32Array(stems),4));
    g.instanceCount=stems.length/4;
    g.boundingSphere=new T.Sphere(new T.Vector3(cx*size+size/2,24,cz*size+size/2),size*.86);
    const m=new T.Mesh(g,material); m.receiveShadow=high && !distant;
    group.add(m); return m;
  };
  scene.add(group);
  let lastKey='',pending=[],lastTick=-1;
  const chunks=new Map();
  function stream(p) {
    const around=new Set();
    pending=[];
    for(const size of [NEAR,DISTANT]) {
      const distant=size===DISTANT;
      const cx=Math.floor(p.x/size),cz=Math.floor(p.z/size);
      const reach=Math.ceil((distant?2470:far)/size);
      for(let i=-reach;i<=reach;i++) for(let j=-reach;j<=reach;j++) {
        const d2=i*i+j*j;
        if(d2>(reach+.34)**2) continue;
        const id=[size,cx+i,cz+j].join('/');
        around.add(id);
        if(!chunks.has(id)) pending.push({x:cx+i,z:cz+j,id,distant,order:(distant?1:0)+size*size*d2});
      }
    }
    for(const [k,m] of chunks) if(!around.has(k)) {
      if(m) { m.removeFromParent();m.geometry.dispose(); }
      chunks.delete(k);
    }
    pending.sort((a,b)=>a.order-b.order);
  }
  function update(t) {
    const p=game.player.pos;
    if(lastTick!==game.tick) {
      const prev=focus.value,dx=prev.x-p.x,dz=prev.z-p.z;
      const fork=path.value, current=game.player.yaw;
      const len=rider?.ridden?136:79;
      if(lastTick<0 || game.tick-lastTick>8 || dx*dx+dz*dz>3600) {
        fork.set(-Math.sin(current)*len,rider?.ridden?1:0,-Math.cos(current)*len);
      } else {
        const f=Math.pow(.929,game.tick-lastTick);
        fork.set((fork.x+dx)*f,rider?.ridden?1:0,(fork.z+dz)*f);
        const k=Math.min(1,len/Math.max(1,Math.hypot(fork.x,fork.z)));
        fork.x*=k; fork.z*=k;
      }
      lastTick=game.tick;
    }
    focus.value.set(p.x,p.y,p.z);
    if(!game.camera.calm) now.value=t;
    const key=Math.floor(p.x/NEAR)+','+Math.floor(p.z/NEAR);
    if(lastKey!==key) { stream(p);lastKey=key; }
    fill(4);
  }
  function fill(budget) {
    while(pending.length && budget-->0) {
      const {x,z,id,distant}=pending.shift(); chunks.set(id,build(x,z,distant));
    }
  }
  return {update,settle:()=>fill(Infinity),dispose() {
    group.removeFromParent();group.children.forEach(m=>m.geometry.dispose());
    map.dispose(); material.dispose(); chunks.clear();
  }};
}
