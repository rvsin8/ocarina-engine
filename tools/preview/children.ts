import * as T from 'three';
import { Assets } from '@engine/rendering/assets';
import { Rig } from '@engine/rendering/rig';
import { sampleClip } from '@engine/animation/clip';
import { HUMAN } from '@engine/animation/library/humanoid';
import { newPose } from '@engine/animation/pose';

/** A small hand-tinted studio print for the frame next to the gate.
 * Develop a negative of the two real rigs. No picture from a save is read. */
export async function children(renderer:T.WebGLRenderer, assets:Assets) {
  const w=616,h=532;
  renderer.setSize(w,h);
  renderer.setScissorTest(false);
  const scene=new T.Scene();
  const camera=new T.PerspectiveCamera(31,w/h,.05,15);
  camera.position.set(.038,1.36,1.57);
  camera.lookAt(0,1.199,0);
  scene.background=new T.Color('#878f80');
  scene.add(new T.HemisphereLight('#fff2d8','#947059',2.32));
  const key=new T.DirectionalLight('#ffefd4',3.25);
  key.position.set(-1.35,1.73,1.25);
  const edge=new T.DirectionalLight('#ffe8bf',2.88);
  edge.position.set(1.4,1.8,-2.5);
  scene.add(key,edge);

  for(const boy of [true,false]){
    const m=await assets.model(boy?'cast/papa-boy':'cast/sis-girl');
    const {root}=assets.instance(m,.11,new T.Vector4(.23,.08,boy?.66:.5,0),
      new T.Vector3(boy?-.09:.10,.024,.06));
    const rig=new Rig(root,'humanoid',42), clip=HUMAN.idle;
    const pose=sampleClip(clip,boy?8:38,newPose(clip.skel));
    rig.apply(pose,pose,0);
    rig.add('head',boy?-.08:.04,boy?-.16:.22,boy?-.054:.079);
    rig.add('chest',0,0,boy?.05:-.064);
    if(!boy) rig.arm('R',1,8,-7,11,16,-19);
    root.rotation.y=boy?.28:-.32;
    root.position.set(boy?-.19:.176,0,boy?.099:-.069);
    scene.add(root);
  }
  renderer.render(scene,camera);

  const paper=document.createElement('canvas');
  paper.width=w; paper.height=h;
  const c=paper.getContext('2d')!;
  c.drawImage(renderer.domElement,0,0);
  const image=c.getImageData(0,0,w,h), pixels=image.data;
  let seed=153;
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223|0)>>>0)/4294967296;
  for(let j=0;j<h;j++) for(let i=0;i<w;i++){
    const k=(j*w+i)*4;
    const x=2*i/w-1, y=2*j/h-1;
    const fade=1-.19*(x*x+y*y);
    const lum=pixels[k]*.32+pixels[k+1]*.55+pixels[k+2]*.13;
    const grain=8*(random()-.5)+5*(random()-.5);
    const crease=Math.abs(x+.75-.03*y-.02*Math.sin(y*3));
    const mottling=3*Math.sin(i*.027)*Math.cos(j*.13)+grain+(crease<.005?18:0);
    const frame=Math.min(i,j,w-i,h-j);
    for(let ch=0;ch<3;ch++){
      const value=frame<18 ? [236,219,181][ch] : frame<21 ? [103,75,48][ch] :
        [29,20,13][ch]+(lum*.56+pixels[k+ch]*.44)*fade*[1.12,.98,.79][ch];
      pixels[k+ch]=value+mottling+(random()<.001?32:0);
    }
  }
  c.putImageData(image,0,0);
  return paper.toDataURL('image/webp',.89);
}
