import { readFileSync } from 'node:fs';
import { Bone, Group, SkinnedMesh, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { angleDelta } from '@engine/core/math';
import { sampleClip } from '@engine/animation/clip';
import { Animator } from '@engine/animation/animator';
import { HUMAN } from '@engine/animation/library/humanoid';
import { newPose } from '@engine/animation/pose';
import { Telephone } from '@engine/rendering/telephone';
import type { ActorViews } from '@engine/rendering/views';
import { Spade } from '@engine/rendering/digging';
import { Pump } from '@engine/rendering/pumping';
import { handpump, PUMP, pumpLever } from '@world/karwal/pump';
import { SceneBuilder } from '@world/scenes/builder';
import { paranda } from '../../packages/papa-art/paranda.js';
import { Rig } from '@engine/rendering/rig';
import { GRIP, PAN } from '@world/papa/stove';
import { Supper } from '@engine/rendering/supper';
import { Cot, Footfalls, clinch, cotPath, helpBittu, offer, onBicycle, readBook, showCap } from '@engine/rendering/contact';

// Read the bind hierarchy of the production cast. Meshes and maps are
// unnecessary for testing distances between the joints in world space.
function actor(model:string, name:string, frame:number, z=0) {
  const data=readFileSync('apps/web/public/models/cast/'+model+'.glb');
  const gltf=JSON.parse(data.subarray(20,20+data.readUInt32LE(12)).toString());
  const nodes:{name:string;translation?:number[];children?:number[]}[]=gltf.nodes;
  const bones=nodes.map(node=>{
    const b=new Bone(); b.name=node.name;
    if(node.translation) b.position.fromArray(node.translation);
    return b;
  });
  nodes.forEach((node,i)=>node.children?.forEach(j=>bones[i].add(bones[j])));
  const root=new Group(),body=new Group();
  root.add(body); body.add(bones.find(n=>n.name==='hips')!);
  body.scale.setScalar(36);
  root.position.z=z;
  if(z>0) root.rotation.y=Math.PI;
  const rig=new Rig(body,'humanoid',gltf.asset.extras?.armBind??gltf.extras?.armBind);
  const clip=HUMAN[name],pose=sampleClip(clip,frame,newPose(clip.skel));
  rig.apply(pose,pose,1);
  return {root, rig, clip:name, frame, lean:0, side:0,
    point:(n:string)=>rig.bone(n)!.getWorldPosition(new Vector3())};
}

describe('Deepo’s plait',()=>{
  it.each([false,true])('turns at the nape while the tassels stay on the cardigan (high detail = %s)',high=>{
    const {root,rig}=actor('sis-girl','idle',0);
    const chest=rig.bone('chest')!,head=rig.bone('head')!;
    expect(head.parent?.parent).toBe(chest);
    const tie=paranda(chest,head,high);
    root.updateMatrixWorld(true);
    const braid=root.getObjectByName('Deepo | paranda') as SkinnedMesh;
    const point=(i:number)=>braid.getVertexPosition(i,new Vector3());
    const last=braid.geometry.attributes.position.count-1;
    const knot=point(0),tassel=point(last);
    expect(knot.z).toBeLessThan(-.10);
    expect(tassel.z).toBeGreaterThan(.08);
    expect(braid.geometry.attributes.normal.array.every(Number.isFinite)).toBe(true);
    head.rotateY(.43);
    root.updateMatrixWorld(true);
    expect(point(0).distanceTo(knot)).toBeGreaterThan(.035);
    expect(point(last).distanceTo(tassel)).toBeLessThan(.00001);
    tie.dispose();
    expect(braid.parent).toBeNull();
  });
});

describe('contact with the world',()=>{
  it('finishes a step on either foot even when the game clip is half a cycle away',()=>{
    for(const count of [19,26,33,40,47]) {
      const {root,rig,point}=actor('papa-elder','run',0);
      const an=new Animator(HUMAN.run.skel,HUMAN.run);
      const steps=new Footfalls('cast/papa-elder');
      let tick=0;
      function draw(speed:number) {
        an.advance();
        root.position.z+=speed;
        const p=steps.sample(rig,root,an,++tick,1,.05,speed);
        rig.apply(p??an.prevPose,p??an.pose,1);
        if(p) steps.plant(rig,root);
        return [point('footL'),point('footR')];
      }
      for(let i=0;i<count;i++) draw(1.49);
      let last=draw(1.49);
      const stopped=root.position.clone();
      an.play(HUMAN.idle);
      for (let i=0;i<16;i++) {
        const next=draw(0), d=next.map((p,i)=>p.distanceTo(last[i]));
        // No instant leg swap and one ankle remains at the mark.
        expect(Math.max(...d)).toBeLessThan(6);
        expect(Math.min(...d)).toBeLessThan(1);
        expect(root.position.equals(stopped)).toBe(true);
        if(i>=13) expect(Math.max(...d)).toBeLessThan(.12);
        last=next;
      }
      an.play(HUMAN.run);
      draw(3.2);
      expect(root.position.z).toBeCloseTo(stopped.z+3.2);
    }
  });
  it('holds the receiver against the ear and closes the right hand over its grip',()=>{
    const {root,rig,point}=actor('papa-cab','idle',5);
    const group=new Group(),handle=new Group();
    const phone=new Telephone({group,piece:()=>handle} as unknown as ActorViews);
    for (const turn of [-.32,0,.5]) {
      rig.bone('head')!.rotation.y=turn;
      root.updateMatrixWorld(true);
      phone.update(rig,true);
      group.updateMatrixWorld(true);
      root.updateMatrixWorld(true);
      const ear=rig.bone('head')!.localToWorld(new Vector3(-.102,.076,.005));
      expect(handle.localToWorld(new Vector3(2.13,3.48,0)).distanceTo(ear)).toBeLessThan(.6);
      const wrist=handle.worldToLocal(point('handR'));
      const finger=handle.worldToLocal(point('fingR'));
      expect(wrist.z).toBeLessThan(-1);
      expect(finger.z).toBeGreaterThan(1);
      expect(finger.x).toBeCloseTo(-1.28,1);
      // Halfway along the curled fingers must be in front of the bar.
      const pad=rig.socket('fingR').localToWorld(new Vector3(0,-.04,0));
      expect(handle.worldToLocal(pad).z).toBeGreaterThan(1);
      expect(Math.abs(finger.y)).toBeLessThan(.4);
    }
    phone.update(rig,false);
    expect(handle.position.x).toBeGreaterThan(130);
    phone.dispose();
    expect(group.children).toHaveLength(0);
  });

  it('brings the sweets forward without tipping the dish',()=>{
    for(const [kind,id] of ['farmer','aunty','shopkeeper','granthi'].entries()){
      const {rig,root}=actor(id,'wave',3);
      const dish=new Group();
      rig.socket('handR').add(dish);
      const at=(t:number)=>{
        offer(rig,root,dish,kind+1,t);
        root.updateMatrixWorld();
        expect(new Vector3(0,1,0).transformDirection(dish.matrixWorld).y).toBeCloseTo(1,5);
        return dish.getWorldPosition(new Vector3());
      };
      const rest=at(0);
      expect(at(.81).distanceTo(rest)).toBeGreaterThan(2);
      expect(at(12).distanceTo(rest)).toBeLessThan(.001);
    }
  });
  it('seats the cap on the open palm throughout the turn from the pocket',()=>{
    const {rig,root}=actor('papa-elder','handsPockets',8);
    const socket=rig.socket('handR'), lid=new Group();
    socket.add(lid);
    for(const t of [0,.24,.52,.76,1]){
      root.rotation.y=t*2.3;
      rig.arm('R',1,17-39*t,-34-57*t,17,-32,-54);
      showCap(rig,root,lid,t);
      root.updateMatrixWorld();
      const normal=new Vector3(0,1,0).transformDirection(lid.matrixWorld);
      expect(normal.dot(new Vector3(1,0,0).transformDirection(socket.matrixWorld))).toBeCloseTo(1,5);
      expect(lid.position.x).toBeGreaterThan(.015);
      expect(lid.position.x).toBeLessThan(.025);
      expect(lid.position.y).toBeGreaterThan(-rig.bone('fingR')!.position.length());
      if(t===1) expect(normal.y).toBeGreaterThan(.95);
    }
  });
  it('keeps the pump and both handles out of the wall cutaway',()=>{
    const geometry=new SceneBuilder(4);
    handpump(geometry,true);
    pumpLever(geometry);
    new Spade({piece:(_id,make)=>{ make(geometry); return new Group(); }},new Group());
    const materials=geometry.build('tools','',null as never,false).batches.map(x=>x.mat);
    expect([...new Set(materials)].sort()).toEqual(['pewter','stone','tool']);
  });
  it('keeps the boy’s knuckles around the pump bar for a whole stroke',()=>{
    const pump=new Pump({piece:()=>new Group()});
    const boy=actor('papa-boy','pump',0);
    const planted=new Vector3(), stroke=[];
    for(let i=0;i<=36;i++) {
      const p=pump.poseBoy(boy.root,i/36);
      boy.rig.apply(p,p,1);
      pump.grip(boy.rig,boy.root);
      const toe=boy.point('footL');
      if(!i) planted.copy(toe);
      expect(toe.distanceTo(planted)).toBeLessThan(.01);
      for(const side of ['L','R'] as const){
        const sign=side==='L'?1:-1;
        const length=boy.rig.bone('fing'+side)!.position.length();
        const handle=pump.lever.localToWorld(new Vector3(sign*4.05,0,-PUMP.handle));
        const palm=boy.rig.socket('hand'+side).localToWorld(new Vector3(-sign*.34*length,-.93*length,0));
        expect(palm.distanceTo(handle)).toBeLessThan(.02);
        stroke.push(handle.y);
      }
    }
    expect(Math.max(...stroke)-Math.min(...stroke)).toBeGreaterThan(10);
    pump.rest();
    expect(pump.group.children[1].visible).toBe(false);
  });
  it('cuts into the bank with planted feet and a split grip through a whole stroke',()=>{
    const boy=actor('papa-boy','pump',0);
    const spade=new Spade({piece:()=>new Group()},boy.root);
    const planted=[new Vector3(),new Vector3()],heights:number[]=[];
    for(let i=0;i<=56;i++){
      const pose=spade.swing(boy.root,i/56);
      boy.rig.apply(pose,pose,1);
      spade.grip(boy.rig,boy.root);
      for(const side of ['L','R'] as const){
        const left=side==='L', foot=boy.point('foot'+side), start=planted[left?0:1];
        if(!i) start.copy(foot);
        expect(start.distanceTo(foot)).toBeLessThan(.01);
        const length=boy.rig.bone('fing'+side)!.position.length();
        const shaft=spade.shaft.localToWorld(new Vector3(0,left?-8.51:0,0));
        const palm=boy.rig.socket('hand'+side).localToWorld(new Vector3((left?-.34:.34)*length,-.93*length,0));
        expect(palm.distanceTo(shaft)).toBeLessThan(.02);
      }
      const tip=spade.shaft.localToWorld(new Vector3(0,-28.86,.85));
      heights.push(tip.y-boy.root.position.y);
    }
    expect(Math.min(...heights)).toBeLessThan(2);
    expect(Math.max(...heights)).toBeGreaterThan(11);
  });
  it('keeps both feet under the wrestlers and the pressure visible without breaking the hold',()=>{
    const heads=[];
    for(const [lean,side] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      const a=actor('papa-young','clinch',11,-20);
      const b=actor('pehlwan','clinch',11,20);
      a.root.position.y=10;
      b.lean=lean; b.side=side;
      clinch(a,b,174,true);
      heads.push(b.point('head'));
      for(const r of [a,b]) for(const limb of ['L','R']){
        expect(r.point('foot'+limb).y).toBeCloseTo(10+2.58,3);
      }
      for(const [L,R] of [['L','R'],['R','L']]){
        expect(a.point('fing'+L).distanceTo(b.point('fing'+R))).toBeLessThan(3.5);
      }
    }
    expect(heads[1].z-heads[0].z).toBeGreaterThan(4);
    expect(Math.abs(heads[2].x-heads[3].x)).toBeGreaterThan(6);
  });

  it('keeps the two turbans apart even when the score squeezes the ring',()=>{
    for(const offset of [0,14,26]) for(const gap of [30,40,47]) for(const [lean,side] of [[0,0],[1,0],[-1,0],[0,1],[0,-1]]) {
      const a=actor('papa-young','clinch',offset,-gap/2), b=actor('pehlwan','clinch',offset,gap/2);
      b.lean=lean; b.side=side;
      clinch(a,b,offset,false);
      const crown=(w:typeof a)=>w.rig.bone('head')!.localToWorld(new Vector3(0,.167,0));
      expect(crown(a).distanceTo(crown(b))).toBeGreaterThan(10);
      expect(a.point('fingL').distanceTo(b.point('fingR'))).toBeLessThan(3.5);
      expect(a.point('fingR').distanceTo(b.point('fingL'))).toBeLessThan(3.5);
    }
  });
  it('lets Papa approach the front, a turned end or the rear, then settles at a single mark',()=>{
    const seat={x:-300,y:12,z:-140}, yaw=.6*Math.PI;
    const s=Math.sin(yaw),c=Math.cos(yaw);
    for(const [x,z] of [[0,16],[8,77],[0,-88],[-22,-62],[-73,-7],[49,35],[53,-69]]) {
      const ch={cotX:seat.x+x*c+z*s,cotY:11,cotZ:seat.z-x*s+z*c,cotYaw:-1.36,cotTick:120};
      let last=cotPath(ch,seat,yaw,120);
      expect(last.x).toBeCloseTo(ch.cotX);
      expect(last.z).toBeCloseTo(ch.cotZ);
      expect(last.yaw).toBeCloseTo(ch.cotYaw);
      for(let i=1;i<=160;i++) {
        const p=cotPath(ch,seat,yaw,120+i/4);
        expect(Math.abs(angleDelta(last.yaw,p.yaw))).toBeLessThan(.32);
        expect(Math.hypot(last.x-p.x,last.z-p.z)).toBeLessThan(2.4);
        const u=(p.x-seat.x)*c-(p.z-seat.z)*s,v=(p.x-seat.x)*s+(p.z-seat.z)*c;
        if(p.sit===0 && v> -24 && v<11) expect(Math.abs(u)).toBeGreaterThan(36);
        if(p.sit>.1) expect(p.brace).toBe(1);
        last=p;
      }
      expect(last.sit).toBe(1);
      expect(last.weight).toBe(0);
      expect(last.x).toBeCloseTo(seat.x);
      expect(last.z).toBeCloseTo(seat.z);
      expect(angleDelta(last.yaw,yaw)).toBeCloseTo(0);
    }
  });
  it('puts the elder’s right hand on his knee before he sits, with the same final pose after a load',()=>{
    const cot=new Cot(),seat={x:0,y:0,z:0};
    for(const t of [19,20,25,38,41]) {
      const a=actor('papa-elder','sitCot',t*1.5);
      const pose=cot.sample(a.root,{cotTick:0,cotX:1,cotY:0,cotZ:75,cotYaw:Math.PI},seat,0,t);
      if(pose) a.rig.apply(pose,pose,1);
      cot.plant(a.rig,a.root);
      expect(a.point('handR').distanceTo(a.point('shinR'))).toBeLessThan(6.3);
      if(t>20) expect(a.point('footR').y).toBeCloseTo(2.53,2);
    }
  });
  it('keeps Bittu on Papa’s shoulder through the turns on the way to the vaid',()=>{
    for (const angle of [0,1.71,-2.39]) for(const frame of [0,7,15,21,29]){
      const a=actor('papa-young','support',frame), b=actor('pehlwan','support',frame);
      a.root.rotation.y=b.root.rotation.y=angle;
      a.root.position.set(329,5,-216);
      b.root.position.set(21,0,0).applyQuaternion(a.root.quaternion).add(a.root.position);
      helpBittu(a,b,frame,.67);
      const shoulder=a.rig.bone('chest')!.localToWorld(new Vector3(.046,.037,.155));
      const back=b.rig.bone('chest')!.localToWorld(new Vector3(.004,-.084,-.133));
      expect(shoulder.distanceTo(b.point('handR'))).toBeLessThan(.05);
      expect(back.distanceTo(a.point('handL'))).toBeLessThan(.05);
      expect(b.point('foreR').y).toBeGreaterThan(a.point('armL').y);
      expect(a.point('lids').distanceTo(b.point('lids'))).toBeGreaterThan(9.75);
    }
  });
  it('seats figures of different ages at the same rope height, with the book above both knees',()=>{
    const seat={x:-103,y:3,z:502};
    for(const member of ['papa-young','bapu','bebe','sis-girl','sis-elder','papa-elder']){
      const cot=new Cot(),a=actor(member,'idle',0);
      const pose=cot.seated(a.root,seat,3.36,36);
      a.rig.apply(pose,pose,1);
      cot.plant(a.rig,a.root);
      expect(a.point('hips').y-seat.y).toBeCloseTo(19.46,2);
      for(const side of ['L','R']){
        expect(a.point('foot'+side).y-seat.y).toBeCloseTo(2.53,1);
        expect(a.point('hand'+side).y-seat.y).toBeCloseTo(22.78,1);
      }
      if(member!=='papa-elder') continue;
      const book=new Group();
      a.root.add(book);
      readBook(a.rig,a.root,book);
      for(const side of ['L','R']){
        const grip=book.worldToLocal(a.point('hand'+side));
        expect(Math.abs(grip.x)).toBeCloseTo(6.65,2);
        expect(grip.y).toBeCloseTo(2.74,2);
        expect(grip.z).toBeCloseTo(-1.47,2);
        expect(book.worldToLocal(a.point('shin'+side)).y).toBeLessThan(-5);
      }
    }
  });
  it('keeps the spoon inside the rim and the hands on both grips for a complete turn',()=>{
    const b=actor('papa-cab','stir',0);
    b.root.position.set(104,0,-62);
    b.root.rotation.y=Math.PI;
    const supper=new Supper({piece:()=>new Group()},b.root);
    const pose=newPose(HUMAN.stir.skel);
    const grip=(s:'L'|'R')=>{
      const length=b.rig.bone('fing'+s)!.position.length();
      return b.rig.socket('hand'+s).localToWorld(new Vector3((s==='R'?1:-1)*.34*length,-.93*length,.18/36));
    };
    for(let i=0;i<120;i++){
      sampleClip(HUMAN.stir,i%40,pose);
      b.rig.apply(pose,pose,1);
      supper.update(b.rig,b.root,i,(i%40)/40,i%8);
      const end=supper.spoon.localToWorld(new Vector3(0,14.1,0));
      const bowl=supper.spoon.localToWorld(new Vector3());
      expect(grip('R').distanceTo(end)).toBeLessThan(.02);
      expect(grip('L').distanceTo(new Vector3().copy(GRIP))).toBeLessThan(.02);
      expect(bowl.y).toBeLessThan(PAN.rim);
      expect(end.y).toBeGreaterThan(PAN.rim);
      const edge=bowl.lerp(end,(PAN.rim-bowl.y)/(end.y-bowl.y));
      expect(Math.hypot(edge.x-PAN.x,edge.z-PAN.z)).toBeLessThan(PAN.radius-.5);
    }
  });
  it('keeps the boy’s hands together with the handlebars across the crank cycle',()=>{
    for(let i=0;i<8;i++){
      const b=actor('papa-boy','cycle',i*3);
      b.root.rotation.y=.57;
      const steer=.23*Math.sin(i*.8), lean=-.12*Math.cos(i*.8);
      onBicycle(b.rig,b.root,i*Math.PI/4/.42,steer,lean);
      for(const [name,sign] of [['L',1],['R',-1]] as const){
        const world=(p:Vector3)=>p.applyAxisAngle(new Vector3(0,0,1),lean).applyQuaternion(b.root.quaternion);
        const grip=world(new Vector3(10.5*sign,37.9,-15.2).applyAxisAngle(new Vector3(0,1,0),steer*.7).add(new Vector3(0,0,18.4)));
        expect(b.point('fing'+name).distanceTo(grip)).toBeLessThan(3.2);
        const pedal=world(new Vector3(5*sign,13.6+sign*5.8*Math.cos(i*Math.PI/4),-5.9+sign*5.8*Math.sin(i*Math.PI/4)));
        expect(b.point('foot'+name).distanceTo(pedal)).toBeLessThan(2.8);
      }
    }
  });
});
