import * as T from 'three';
import { Assets } from '@engine/rendering/assets';
import { Rig } from '@engine/rendering/rig';
import { reach } from '@engine/rendering/contact';
import { sampleClip } from '@engine/animation/clip';
import { HUMAN } from '@engine/animation/library/humanoid';
import { newPose } from '@engine/animation/pose';
import { rippleRelief } from '../../packages/papa-art/water.js';
import { CLOTH, dastarGeometry, colouredWrap } from '../../packages/papa-art/dastar.js';

const w=896,h=560;
const V=(x:number,y:number,z:number)=>new T.Vector3(x,y,z);

/** Three prints that Deepo kept, long before the return to the roof.
 * Only the people and the objects they touch go on this layer. The skyline
 * is always the projection of the actual buildings in the scene. */
export async function prints(assets:Assets) {
  const r=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});
  r.setSize(w,h);
  r.toneMapping=T.ACESFilmicToneMapping;
  r.toneMappingExposure=1.12;
  r.shadowMap.enabled=true;
  r.shadowMap.type=T.PCFShadowMap;
  const cloth=rippleRelief(256);
  const wrap=dastarGeometry(true);
  const results:Record<string,string>={};
  for (const id of ['wall','corner','field']) {
    const scene=new T.Scene(), paper=new T.OrthographicCamera(-1.72,1.72,1.075,-1.075,.05,40);
    paper.position.set(.05,id==='wall'?2.34:1.29,6.3);
    paper.lookAt(0,.96,0);
    const sun=new T.DirectionalLight('#fff1d6',3.63);
    sun.position.set(-1.9,3.6,2.8);
    Object.assign(sun.shadow.camera,{left:-2.3,right:2.3,top:2.8,bottom:-2.8,near:.1,far:14});
    sun.shadow.mapSize.set(1024,1024);
    sun.shadow.normalBias=.003;
    sun.castShadow=true;
    const hair=new T.DirectionalLight('#ffd392',2.3);
    hair.position.set(2.5,2.5,-1.92);
    scene.add(new T.HemisphereLight('#f4e5ce','#9a704d',1.48),sun,hair);
    const floor=new T.Mesh(new T.PlaneGeometry(6,7),new T.ShadowMaterial({opacity:.86}));
    floor.rotation.x=-Math.PI/2;
    floor.receiveShadow=true;
    scene.add(floor);

    function prop(g:T.BufferGeometry, colour:string, x:number,y:number,z:number) {
      const m=new T.Mesh(g,new T.MeshStandardMaterial({color:colour,roughness:.88}));
      m.position.set(x,y,z);
      m.castShadow=m.receiveShadow=true;
      scene.add(m);
      return m;
    }
    const slab=(x:number,y:number,z:number,a:number,b:number,c:number,tint:string) =>
      prop(new T.BoxGeometry(a,b,c),tint,x,y,z);
    async function cast(name:string,x:number,z:number,yaw:number,action='idle') {
      const model=await assets.model('cast/'+name);
      const {root}=assets.instance(model,.1,new T.Vector4(-.12,-.13,-.18,0),
        new T.Vector3(-.06,.03,name==='papa-boy'?.31:.055));
      if(CLOTH[name]) {
        const hat=new T.Mesh(wrap,colouredWrap(cloth,CLOTH[name]));
        hat.scale.setScalar(root.getObjectByName('lids')!.position.y/.1187*1.012);
        root.getObjectByName('head')!.add(hat);
      }
      root.traverse(m=>{
        if ((m as T.Mesh).isMesh) {m.castShadow=m.receiveShadow=true;m.frustumCulled=false;}
      });
      scene.add(root);
      const rig=new Rig(root,'humanoid',42), clip=HUMAN[action];
      const pose=sampleClip(clip,5,newPose(clip.skel));
      rig.apply(pose,pose,0);
      root.rotation.y=yaw;
      root.position.set(x,0,z);
      rig.add('head',.05,-yaw*.83,name==='bapu'?.097:-.042);
      const joint=(key:string)=>rig.bone(key)!.getWorldPosition(new T.Vector3());
      const hand=(side:'L'|'R',target:T.Vector3,pole:T.Vector3) =>
        reach(rig.bone('arm'+side)!,rig.bone('fore'+side)!,rig.bone('hand'+side)!,target,pole);
      return {root,rig,joint,hand};
    }
    if(id==='wall') {
      const boy=await cast('papa-boy',-.117,.033,-.22,'sit');
      boy.root.position.y=1.04-boy.joint('hips').y;
      boy.rig.add('head',-.08,.14,-.06);
      const temple=boy.joint('lids').add(V(-.102,.036,.011));
      boy.hand('R',temple,V(-1,.03,1));
      boy.rig.bone('handR')!.quaternion.setFromEuler(new T.Euler(-.09,.52,.9));
      boy.rig.curl('R',6);
      const colours=['#8f6554','#794939','#af7354','#754c3c','#905836'];
      for(let j=0;j<11;j++) for(let i=-9;i<9;i++) {
        const x=.222*(i+.5*(j%2));
        slab(x,.041+.082*j,-.1,.216,.077,.44,colours[(i+9+j*3+Math.abs(i*j))%5]);
      }
      slab(0,.922,-.1,3.6,.045,.49,'#a67e5d');
      const step=boy.joint('hips').add(V(.225,-.08,.03));
      boy.hand('L',step,V(.4,.22,-1));
    } else if(id==='corner') {
      const young=await cast('papa-young',-.275,.027,.18);
      const friend=await cast('pehlwan',.286,-.046,-.185);
      young.rig.add('chest',-.033,0,-.023);
      friend.rig.add('chest',-.057,0,.064);
      friend.hand('R',young.joint('armR').add(V(.081,.105,.021)),V(0,.3,-1));
      young.hand('L',friend.joint('hips').add(V(-.071,.14,-.136)),V(0,.15,-1));
      friend.rig.curl('R',31);
      friend.rig.arm('L',1,-2,-9,9,2,-19);
      const knee=friend.joint('shinL');
      for(let i=0;i<3;i++) prop(new T.CylinderGeometry(.099,.098,.051,19),
        i===2?'#c9bea9':'#ece5ce',knee.x,knee.y+.01+i*.032,knee.z).rotation.z=.049*i;
    } else {
      const bapu=await cast('bapu',-.124,.03,.31);
      const stem=prop(new T.CylinderGeometry(.017,.021,1.26,12),'#764938',.335,.78,.2);
      stem.rotation.z=-.086;
      const blade=new T.Shape();
      blade.moveTo(-.122,.156); blade.lineTo(.122,.156);
      blade.lineTo(.097,-.066); blade.quadraticCurveTo(.03,-.144,-.103,-.103);
      blade.closePath();
      const spade=prop(new T.ExtrudeGeometry(blade,{depth:.014,bevelThickness:.005,bevelSize:.005,bevelSegments:1}),
        '#676159',.282,.127,.219);
      spade.rotation.y=-.52;
      prop(new T.CylinderGeometry(.025,.036,.14,9),'#5c514b',.29,.274,.2);
      bapu.hand('L',V(.354,1.255,.163),V(.6,-1,-.5));
      bapu.rig.curl('L',91);
      bapu.hand('R',bapu.joint('hips').add(V(-.19,.066,.18)),V(-1,.4,-1));
    }
    r.render(scene,paper);
    results[id]=develop(r.domElement);
    sun.shadow.dispose();
  }
  wrap.dispose();
  cloth.dispose();
  r.dispose();
  return results;
}

// Expose the dark tones onto warm paper. Keep the old lane observable
// through the silver and lose the wall gently towards the print edges.
function develop(source:HTMLCanvasElement) {
  const canvas=document.createElement('canvas');
  canvas.width=w;
  canvas.height=h;
  const c=canvas.getContext('2d')!;
  c.drawImage(source,0,0);
  const image=c.getImageData(0,0,w,h), a=image.data;
  let seed=504;
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223|0)>>>0)/4294967296;
  for(let j=0;j<h;j++) for(let i=0;i<w;i++) {
    const k=4*(j*w+i);
    if (!a[k+3]) continue;
    const x=Math.abs(2*i/w-1);
    const y=j/h;
    const fade=Math.min(1,Math.max(0,(1-x)*2.38),Math.max(0,(1-y)*6.1));
    const l=(a[k]*.276+a[k+1]*.58+a[k+2]*.144)/255;
    const silver=Math.min(1,Math.max(0,(l-.035)*1.09))**1.17;
    const dust=(random()-.5)*14+(random()-.5)*9;
    const mark=dust+(random()<.002?31:0);
    a[k]=42+silver*211+mark;
    a[k+1]=28+silver*207+mark;
    a[k+2]=32+silver*159+mark;
    a[k+3]*=fade;
  }
  c.putImageData(image,0,0);
  return canvas.toDataURL('image/webp',.91);
}
