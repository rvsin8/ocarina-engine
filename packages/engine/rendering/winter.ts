import * as THREE from 'three';
import { clamp, lerp } from '@engine/core/math';
import { look } from './look';

// Chapter five has a story clock. Cast longer shadows across the very same
// wall as the light swings from east to west, including during fast rest.
const stops = [
  { h:7, az:1.22, el:.21, strength:2.18, fill:1.05,
    colours:['#ffcf8d','#b6cadf','#be9068','#86a3b6','#d1cabc','#f8d799','#fff3b7','#f1dcb1','#ae9294','#e3c69f','#ffc783'] },
  { h:12.5, az:.02, el:.79, strength:3.01, fill:1.13,
    colours:['#ffefd3','#c9dbeb','#b29470','#5488b4','#a9c8d4','#e6e1cc','#fff5dd','#f4f1e8','#c6ccd0','#dddccb','#f6e6c0'] },
  { h:16, az:-.86, el:.44, strength:2.62, fill:1.06,
    colours:['#ffce8c','#c3c8de','#bc8054','#6283a7','#b5bccc','#eebf8c','#ffdeb5','#edd2b6','#a59394','#d8b995','#ffc888'] },
  { h:18, az:-1.31, el:.135, strength:2.12, fill:1.06,
    colours:['#ffab62','#c2bed8','#a06e54','#635e91','#c5a1a0','#ffab69','#ffd08b','#facd9d','#97758a','#d9987b','#ffad72'] },
  { h:19.7, az:-1.57, el:.045, strength:.76, fill:.94,
    colours:['#ff9572','#939ccd','#735152','#212856','#625672','#b0756d','#ffadb0','#ad8a8d','#504366','#8d6986','#de887c'] },
  { h:22, az:-2.12, el:.16, strength:.63, fill:1.02,
    colours:['#92a9f1','#737fbc','#705559','#111739','#353957','#65577a','#a9b5f1','#6d6580','#353452','#514965','#8077aa'] },
].map(({colours,...stop})=>({...stop,colours:colours.map(c=>new THREE.Color(c))}));

export function solarTime(hour:number) {
  const h=clamp(hour,7,22);
  const i=stops.findIndex(k=>h<=k.h);
  const b=stops[Math.max(1,i)], a=stops[Math.max(0,i-1)];
  const f=(h-a.h)/(b.h-a.h);
  return {a,b,f,az:lerp(a.az,b.az,f),el:lerp(a.el,b.el,f),h};
}

export function winter(hour:number,dir:THREE.Vector3,sun:THREE.DirectionalLight,
                       hemi:THREE.HemisphereLight,fog:THREE.Fog,sky:THREE.ShaderMaterial) {
  const {a,b,f,az,el,h}=solarTime(hour);
  const blend=(target:THREE.Color,i:number)=>target.lerpColors(a.colours[i],b.colours[i],f);
  const u=sky.uniforms;
  dir.set(Math.sin(az)*Math.cos(el),Math.sin(el),Math.cos(az)*Math.cos(el));
  u.uSun.value.copy(dir);
  look.uSunDir.value.copy(dir);
  blend(sun.color,0); sun.intensity=lerp(a.strength,b.strength,f);
  blend(hemi.color,1); blend(hemi.groundColor,2);
  hemi.intensity=lerp(a.fill,b.fill,f);
  look.uRim.value.copy(hemi.color);
  for(const [i,k] of ['zen','mid','hor','glow','cl','cs','fogc','uFogSun'].entries())
    blend(u[k].value,3+i).convertLinearToSRGB();
  u.stars.value=clamp((h-18.4)/2.4,0,1);
  u.sunset.value=clamp((h-15)*.54,0,1)*clamp((20-h)*.72,0,1);
  blend(fog.color,9);
  if(look.uHdr.value>.5) fog.color.convertLinearToSRGB();
}
