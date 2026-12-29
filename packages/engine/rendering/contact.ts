import * as T from 'three';
import { GRIP } from '@world/papa/stove';
import { angleDelta, clamp, lerp, smooth01, type Vec3 } from '@engine/core/math';
import { sampleClip } from '@engine/animation/clip';
import { HUMAN } from '@engine/animation/library/humanoid';
import { blendPose, newPose } from '@engine/animation/pose';
import { HUMANOID } from '@engine/animation/skeleton';
import type { Animator } from '@engine/animation/animator';
import type { Rig } from './rig';

const A = new T.Vector3(), B = new T.Vector3(), C = new T.Vector3(), aim = new T.Vector3();
const dir = new T.Vector3(), bend = new T.Vector3(), tmp = new T.Vector3(), dst = new T.Vector3(), pole = new T.Vector3();
const before = new T.Quaternion(), q = new T.Quaternion(), inv = new T.Quaternion(), end = new T.Quaternion();
const rotate = (bone:T.Bone, delta:T.Quaternion) => {
  bone.getWorldQuaternion(before);
  bone.parent!.getWorldQuaternion(inv).invert();
  bone.quaternion.copy(inv).multiply(delta).multiply(before).normalize();
};
function orient(bone:T.Bone, world:T.Quaternion) {
  bone.parent!.getWorldQuaternion(inv).invert();
  bone.quaternion.copy(inv).multiply(world).normalize();
}

/** Analytic two-link reach. The pole is a direction in world space. Never
 * stretch a bone, even on a short child rig or a fully extended stride. */
export function reach(a:T.Bone, b:T.Bone, c:T.Bone, target:T.Vector3, guide:T.Vector3, mix=1) {
  a.getWorldPosition(A); b.getWorldPosition(B); c.getWorldPosition(C);
  const upper = A.distanceTo(B), lower = B.distanceTo(C);
  if (upper<.0001 || lower<.0001) return;
  c.getWorldQuaternion(end);
  aim.copy(C).lerp(target,mix);
  dir.subVectors(aim,A);
  const distance = dir.length();
  if (distance < .001) return;
  const d = clamp(distance,Math.abs(upper-lower)+.0001,upper+lower-.0001);
  dir.multiplyScalar(1/distance);
  const along = (d*d+upper*upper-lower*lower)/(2*d);
  bend.copy(guide).addScaledVector(dir,-guide.dot(dir));
  if (bend.lengthSq()<1e-6) { bend.subVectors(B,A); bend.addScaledVector(dir,-bend.dot(dir)); }
  // A straight limb and a parallel pole leave the bend plane undefined.
  // Choose a stable perpendicular instead of freezing on a straight leg.
  if (bend.lengthSq()<1e-6) bend.crossVectors(dir,Math.abs(dir.y)>.8?FORWARD:UP);
  bend.normalize().multiplyScalar(Math.sqrt(Math.max(0,upper*upper-along*along))).addScaledVector(dir,along);
  q.setFromUnitVectors(tmp.subVectors(B,A).normalize(),bend.normalize());
  rotate(a,q);
  b.getWorldPosition(B); c.getWorldPosition(C);
  aim.copy(A).addScaledVector(dir,d);
  q.setFromUnitVectors(tmp.subVectors(C,B).normalize(),aim.sub(B).normalize());
  rotate(b,q);
  orient(c,end);
}
const sides = ['L','R'] as const;
const UP = new T.Vector3(0,1,0), FORWARD = new T.Vector3(0,0,1);
const angle = new T.Quaternion(), yaw = new T.Quaternion();
const frame = (x:number,y:number,z:number) => dst.set(x,y,z).applyQuaternion(angle).applyQuaternion(yaw);

/** Roadster in model space. Match the crank and fork transforms in karwal-views. */
export function onBicycle(r:Rig, root:T.Group, roll:number, steer:number, lean:number) {
  const crank = roll*.42;
  yaw.copy(root.quaternion);
  angle.setFromAxisAngle(FORWARD,lean);
  for (const side of sides) {
    const s = side==='L'?1:-1;
    const a = r.bone('arm'+side)!, b = r.bone('fore'+side)!, c = r.bone('hand'+side)!;
    const dx = 10.5*s, dz = -15.2, cs = Math.cos(steer*.7), sn = Math.sin(steer*.7);
    const x = dx*cs+dz*sn, z = 18.4+dz*cs-dx*sn;
    const grip = frame(x,37.9,z).add(root.position);
    // The middle knuckles, half a palm down from the wrist, meet the grip.
    pole.set(s*.6,-.36,-1).applyQuaternion(yaw);
    const length=r.curl(side,68)*r.socket('hand'+side).getWorldScale(tmp).y;
    q.setFromAxisAngle(UP,steer*.7);
    const wrist = tmp.set(s*.38*length,.74*length,-.58*length)
      .applyQuaternion(q).applyQuaternion(angle).applyQuaternion(yaw);
    reach(a,b,c,grip.add(wrist),pole);
    const socket = r.socket('hand'+side);
    q.setFromAxisAngle(UP,steer*.7).multiply(before.setFromAxisAngle(right,-.64));
    q.premultiply(angle).premultiply(yaw).multiply(before.copy(socket.quaternion).invert());
    orient(c,q);
    const foot = r.bone('foot'+side)!;
    pole.set(s*.22,0,1).applyQuaternion(yaw);
    frame(5*s,13.6+s*5.8*Math.cos(crank),-5.9+s*5.8*Math.sin(crank)).add(root.position);
    reach(r.bone('leg'+side)!,r.bone('shin'+side)!,foot,dst,pole);
    orient(foot,q.copy(yaw).multiply(angle).multiply(before.setFromAxisAngle(right,.05)));
  }
}
const right = new T.Vector3(1,0,0);

// The near hand closes around the wood, not at the wrist. The working
// pose may lower the shoulders, but neither foot should slide on the soil.
function takeHandle(r:Rig,root:T.Group,side:'L'|'R',target:T.Vector3,grasp:T.Quaternion,
  elbow:T.Vector3,x:number,z:number) {
  const s=side==='L'?1:-1;
  const c=r.bone('hand'+side)!, socket=r.socket('hand'+side);
  const length=r.curl(side,71)*socket.getWorldScale(tmp).y;
  dst.copy(target).sub(tmp.set(-s*.34*length,-.93*length,0).applyQuaternion(grasp));
  angle.copy(grasp).multiply(inv.copy(socket.quaternion).invert());
  reach(r.bone('arm'+side)!,r.bone('fore'+side)!,c,dst,elbow);
  orient(c,angle);
  root.localToWorld(dst.set(x,s===1?1.81:3.85,z));
  pole.set(s*.39,0,1).applyQuaternion(root.quaternion);
  reach(r.bone('leg'+side)!,r.bone('shin'+side)!,r.bone('foot'+side)!,dst,pole);
}

/** Both hands side by side on the crossbar. */
export function pullLever(r:Rig,root:T.Group,lever:T.Group,span:number) {
  for(const side of sides) {
    const left=side==='L', s=left?1:-1;
    lever.localToWorld(dst.set(s*4.05,0,-span));
    pole.set(s,-.69,-.56).applyQuaternion(root.quaternion);
    q.copy(root.quaternion).multiply(before.setFromAxisAngle(right,-.52));
    takeHandle(r,root,side,dst,q,pole,left?6:-4.7,left?-3.54:-10.8);
  }
}

/** A split grip with the left hand nearest the iron. */
export function gripSpade(r:Rig,root:T.Group,shaft:T.Group) {
  for(const side of sides) {
    const left=side==='L';
    shaft.localToWorld(dst.set(0,left?-8.51:0,0));
    pole.set(left?1:-1,-.48,-.79).applyQuaternion(root.quaternion);
    shaft.getWorldQuaternion(q).multiply(before.setFromAxisAngle(right,-Math.PI/2));
    takeHandle(r,root,side,dst,q,pole,left?5.7:-4.7,left?-2.89:-10.25);
  }
}

/** Fingers curl around the spoon shaft and the front handle of the pan.
 * Transform the point on the handle back through the hand socket to find
 * the wrist, then solve the elbow without stretching either segment. */
export function stir(r:Rig,root:T.Group,spoon:T.Object3D) {
  for(const side of sides){
    const left=side==='L', sign=left ? 1 : -1;
    const hand=r.bone('hand'+side)!,socket=r.socket('hand'+side);
    const length=r.curl(side,72)*socket.getWorldScale(tmp).y;
    if(left) {
      dst.copy(GRIP);
      q.setFromAxisAngle(UP,-.895).multiply(before.setFromAxisAngle(FORWARD,-1.1));
    } else {
      spoon.localToWorld(dst.set(0,14.1,0));
      spoon.getWorldQuaternion(q).multiply(before.setFromAxisAngle(right,Math.PI/2));
      q.multiply(before.setFromAxisAngle(FORWARD,.9));
    }
    dst.sub(tmp.set(-sign*.34*length,-.93*length,.18).applyQuaternion(q));
    pole.set(sign*1.1,-.74,-.50).applyQuaternion(root.quaternion);
    angle.copy(q).multiply(inv.copy(socket.quaternion).invert());
    reach(r.bone('arm'+side)!,r.bone('fore'+side)!,hand,dst,pole);
    orient(hand,angle);
  }
}

/** A lamp's bail crosses the palm along local Z. A small wrist turn
 * lets the handle hang free of the forearm while its carrier walks. */
export function hangLamp(r:Rig,root:T.Group,prop:T.Object3D) {
  const wrist=r.bone('handR')!, socket=r.socket('handR');
  const length=r.curl('R',74);
  q.copy(root.quaternion).multiply(before.setFromAxisAngle(right,-.15));
  q.multiply(inv.copy(socket.quaternion).invert());
  orient(wrist,q);
  prop.position.set(.34*length,-.93*length,.005);
}

/** Roll the forearm from the pocket to the presentation pose. In the
 * unbound right-hand socket +X is the palm normal and -Y runs towards
 * the knuckles. Seat the base of the lid against that plane throughout. */
export function showCap(r:Rig, root:T.Group, prop:T.Object3D, progress:number) {
  const wrist=r.bone('handR')!, socket=r.socket('handR');
  const k=smooth01(clamp(progress,0,1));
  const length=r.curl('R',lerp(35,7,k));
  const tilt=lerp(-.33,-1.35,k), roll=lerp(-.35,-Math.PI/2,k);
  q.copy(root.quaternion).multiply(angle.setFromAxisAngle(UP,.21))
    .multiply(before.setFromAxisAngle(right,tilt))
    .multiply(end.setFromAxisAngle(UP,roll))
    .multiply(inv.copy(socket.quaternion).invert());
  orient(wrist,q);
  prop.position.set(.22*length,-.82*length,.002);
  prop.quaternion.setFromAxisAngle(FORWARD,-Math.PI/2);
}

/** Let the dish travel forward, stay level and come back to rest. */
export function offer(r:Rig, root:T.Group, prop:T.Object3D, host:number, age?:number) {
  const time=age??0;
  const extend=smooth01((time-.11)/.64)*(1-smooth01((time-1.3)/1.67));
  // Banto recognises him, Tari beckons, the others indicate the food.
  const greet=smooth01(time/.33)*(1-smooth01((time-.55)/.89));
  const lifting=host===2 ? 39 : host===1 ? 21 : 12;
  r.arm('L',1,-6-(17+lifting)*greet,-19-75*greet,11+12*greet,-39*greet,-18);
  r.arm('R',1,-16-18*extend,-79+8*extend,13,-17,-8);
  const socket=r.socket('handR'), length=r.curl('R',4);
  q.copy(root.quaternion).multiply(before.setFromAxisAngle(right,-Math.PI/2))
    .multiply(end.setFromAxisAngle(UP,-Math.PI/2))
    .multiply(inv.copy(socket.quaternion).invert());
  orient(r.bone('handR')!,q);
  prop.position.set(.215*length,-.97*length,.002);
  prop.quaternion.setFromAxisAngle(FORWARD,-Math.PI/2);
}

/** The shot rises after 40 ticks. Approach the open edge, turn, settle
 * on the rope, and leave six ticks of stillness before the crane moves. */
export function cotPath(ch:Record<string,number>, seat:Vec3, yaw:number, tick:number) {
  const t=clamp(tick-ch.cotTick,0,40);
  const dx=ch.cotX-seat.x, dz=ch.cotZ-seat.z;
  const sx=Math.sin(yaw),sz=Math.cos(yaw);
  const x=dx*sz-dz*sx, z=dx*sx+dz*sz;
  // Plan in cot coordinates. The two nearer posts are 30 units from
  // the centre. Leave clearance for each foot around the closer end.
  const route=[{x,z}], end=x<0?-44:44;
  if(z<11) {
    if(Math.abs(x)<40 && z< -24) route.push({x:end,z:Math.min(z*.48,-33)});
    route.push({x:end,z:20});
  }
  route.push({x:0,z:16});
  const length=(i:number)=>Math.hypot(route[i].x-route[i-1].x,route[i].z-route[i-1].z);
  let distance=0;
  for(let i=1;i<route.length;i++) distance+=length(i);
  const steps=clamp(distance/4.35,6,21), approach=clamp(t/steps,0,1);
  const settle=Math.max(19,steps+2);
  const sit=smooth01((t-settle)/Math.min(13,34-settle));
  const press=smooth01((t-settle+6)/6);
  const weight=smooth01((t-settle+6)/7)*(1-smooth01((t-settle-4)/(30-settle)));
  let px=x, pz=z, heading=ch.cotYaw, last=heading, traveled=0;
  for(let i=1;i<route.length;i++) {
    const len=length(i);
    if(len<.001) continue;
    const ax=route[i].x-route[i-1].x, az=route[i].z-route[i-1].z;
    const d=distance*approach-traveled;
    // Round the two changes of direction over a few footsteps.
    const round=(v:number,w:number)=>w && Math.abs(v)<w ? (v+w)**2/(4*w) : Math.max(0,v);
    const into=i===1?0:Math.min(11,.45*len,.45*length(i-1));
    const out=i===route.length-1?0:Math.min(11,.45*len,.45*length(i+1));
    const u=(round(d,into)-round(d-len,out))/len;
    px+=ax*u; pz+=az*u;
    // Unwrap the fixed headings once. Interpolating a moving atan2 can
    // reverse the turn midway whenever it crosses the opposite bearing.
    const next=yaw+Math.atan2(ax,az);
    const turn=i===1 ? smooth01(t/4)
      : smooth01((t-steps*traveled/distance+2.5)/5);
    const delta=angleDelta(last,next)*(i===1?smooth01(distance/26):1);
    heading+=delta*turn;
    last+=delta;
    traveled+=len;
  }
  heading+=angleDelta(last,yaw)*smooth01((t-steps*.63)/(settle+1-steps*.63));
  return {
    x:seat.x+px*sz+(pz-16*sit)*sx,
    z:seat.z-px*sx+(pz-16*sit)*sz,
    y:lerp(ch.cotY,seat.y,approach),
    yaw:heading, walk:approach*distance/44,
    stride:(1-smooth01((approach-.72)/.28))*smooth01(distance/20),
    sit,weight,press,brace:smooth01((t-settle+5)/6),
  };
}

/** One instance per sitting person. The body uses the same authored rest
 * pose for an uninterrupted walk, a late-loaded model and a resumed save. */
export class Cot {
  private gait=newPose(HUMANOID);
  private wait=newPose(HUMANOID);
  private rest=newPose(HUMANOID);
  private pose=newPose(HUMANOID);
  private contact=new T.Vector3();
  private sit=1;
  private weight=0;
  private press=1;
  private support=1;
  private row=false;
  // The courtyard conversation opens on an already seated row. Sample the
  // cot clip in the renderer so dialogue can end on any frame.
  seated(root:T.Group,point:Vec3,yaw:number,tick:number) {
    this.row=true;
    root.position.copy(point);
    root.rotation.y=yaw;
    this.contact.copy(root.position);
    this.sit=this.press=this.support=1;
    this.weight=0;
    return sampleClip(HUMAN.sitCot,tick,this.rest);
  }
  sample(root:T.Group,ch:Record<string,number>,seat:Vec3,yaw:number,tick:number) {
    this.row=false;
    this.contact.copy(root.position);
    if(ch.cotTick===undefined || tick-ch.cotTick>=40){
      this.sit=this.press=this.support=1; this.weight=0;
      return null;
    }
    const p=cotPath(ch,seat,yaw,tick);
    const stand=16*(1-p.sit);
    this.contact.set(p.x-stand*Math.sin(p.yaw),seat.y,p.z-stand*Math.cos(p.yaw));
    root.position.set(p.x,p.y,p.z);
    root.rotation.y=p.yaw;
    this.sit=p.sit; this.weight=p.weight; this.press=p.press; this.support=p.brace;
    sampleClip(HUMAN.walk,30*p.walk,this.gait);
    sampleClip(HUMAN.idle,tick%72,this.wait);
    sampleClip(HUMAN.sitCot,1.5*(tick-ch.cotTick),this.rest);
    blendPose(this.wait,this.gait,p.stride,this.pose);
    blendPose(this.pose,this.rest,p.sit,this.pose);
    return this.pose;
  }
  plant(r:Rig,root:T.Group) {
    const w=this.weight;
    // First hinge at the hips. Lowering the pelvis while the ankles
    // stay put sends the right knee forward into the waiting palm.
    const crouch=w*(1-this.sit);
    // The rope is at a fixed height under all four members of the
    // family. Raise the shorter rigs before reaching for the ground.
    root.position.y+=this.row
      ? this.contact.y+19.46-r.bone('hips')!.getWorldPosition(tmp).y
      : this.sit*2.68-6.9*crouch;
    root.position.add(tmp.set(0,0,-5.4*crouch).applyQuaternion(root.quaternion));
    r.add('hips',.57*crouch,0,0);
    r.add('spine',.37*w,0,.076*w);
    r.add('chest',.099*w,0,0);
    r.add('head',-.08*w-.31*crouch,0,-.054*w);
    for(const side of sides) {
      const s=side==='L'?1:-1;
      const amount=side==='R'?this.support:smooth01((this.press-.52)/.48);
      if(amount<=0) continue;
      const foot=r.bone('foot'+side)!;
      dst.set(s*4.8,2.53,15.55+s*1.4).applyQuaternion(root.quaternion).add(this.contact);
      pole.set(s*.19,0,1).applyQuaternion(root.quaternion);
      reach(r.bone('leg'+side)!,r.bone('shin'+side)!,foot,dst,pole,this.press);
      orient(foot,foot.getWorldQuaternion(end).slerp(root.quaternion,this.press*.96));
      r.bone('shin'+side)!.getWorldPosition(dst);
      if(this.row) dst.set(s*6.29,22.78,10.35).applyQuaternion(root.quaternion).add(this.contact);
      else dst.add(tmp.set(.55*s,3.5,-3.2).applyQuaternion(root.quaternion));
      pole.set(s*.6,-.36,-1).applyQuaternion(root.quaternion);
      const hand=r.bone('hand'+side)!;
      reach(r.bone('arm'+side)!,r.bone('fore'+side)!,hand,dst,pole,amount);
      // Palm down, fingers just over the top of the bent knee.
      q.setFromAxisAngle(UP,-s*Math.PI/2).multiply(before.setFromAxisAngle(FORWARD,s*Math.PI/2));
      q.premultiply(root.quaternion).multiply(inv.copy(r.socket('hand'+side).quaternion).invert());
      orient(hand,hand.getWorldQuaternion(end).slerp(q,amount));
      r.curl(side,18,amount);
    }
  }
}

// Account for the rig's height and the actual position of each knee. The
// lower edge rests across the thighs, with both thumbs on the margins.
export function readBook(r:Rig,root:T.Group,book:T.Object3D) {
  r.bone('shinL')!.getWorldPosition(A);
  r.bone('shinR')!.getWorldPosition(B);
  book.position.copy(A).lerp(B,.5);
  root.worldToLocal(book.position);
  book.position.y+=6.56;
  book.position.z-=3.27;
  book.rotation.set(-.111,-.075,.02);
  for(const side of sides){
    const sign=side==='R'?-1:1;
    dst.set(sign*6.65,2.74,-1.47);
    book.localToWorld(dst);
    pole.set(sign*.88,-.57,-1).applyQuaternion(root.quaternion);
    const hand=r.bone('hand'+side)!;
    reach(r.bone('arm'+side)!,r.bone('fore'+side)!,hand,dst,pole);
    q.setFromAxisAngle(UP,-sign*1.81).multiply(before.setFromAxisAngle(FORWARD,sign*1.33));
    q.premultiply(book.getWorldQuaternion(end)).multiply(inv.copy(r.socket('hand'+side).quaternion).invert());
    orient(hand,q);
    r.curl(side,11);
  }
}

/** The simulation walks and idles on its own clock. Its outgoing leg can
 * be the opposite of the one in the displayed stride. Save the actual
 * ankle placement, let the free foot land, then bring the other one in.
 * Any new input or cut can interrupt this without holding up movement. */
class LastStep {
  private readonly startPose;
  private readonly idle = newPose(HUMANOID);
  private readonly support:number;
  private readonly from;
  private readonly to;
  private readonly landing?:T.Vector3;
  private readonly duration:number;
  private u=0;

  constructor(r:Rig, stride:Float32Array, down:boolean[],
              private readonly length:number, private readonly start:number) {
    this.startPose=stride.slice();
    const marks=()=>sides.map(side=>{
      const foot=r.bone('foot'+side)!;
      return {at:foot.getWorldPosition(new T.Vector3()),turn:foot.getWorldQuaternion(new T.Quaternion())};
    });
    this.from=marks();
    const lowest = this.from[0].at.y < this.from[1].at.y ? 0 : 1;
    const support = down.findIndex(Boolean);
    this.support=support>=0 && this.from[support].at.y < this.from[lowest].at.y + .62 ? support : lowest;
    sampleClip(HUMAN.idle,0,this.idle);
    r.apply(this.idle,this.idle,1);
    this.to=marks();
    // A sprint can end in its flight phase. Catch the nearer foot first
    // and keep that landing within reach as the hips come to rest.
    const foot = this.from[this.support].at, rest = this.to[this.support].at;
    if (foot.y>rest.y+.45) {
      this.landing=foot.clone().sub(rest).setY(0).clampLength(0,length*.24).add(rest);
    }
    const distance=this.from[1-this.support].at.distanceTo(this.to[1-this.support].at);
    this.duration=clamp(7.5+5*distance/length,8,13);
  }

  sample(tick:number, out:Float32Array) {
    this.u=clamp((tick-this.start)/this.duration,0,1);
    if(this.u>=1) return null;
    blendPose(this.startPose,this.idle,smooth01(this.u/.93),out);
    // A little compression on landing, then rise over the supporting leg.
    const weight=Math.sin(Math.PI*smooth01(this.u/.87));
    out[1]-=.038*weight;
    out[2]+=.023*weight;
    return out;
  }

  plant(r:Rig, root:T.Group) {
    for(const [i,side] of sides.entries()) {
      const planted=i===this.support, t=planted ? smooth01((this.u-.5)/.5) : smooth01(this.u/.56);
      const a=this.from[i], b=this.to[i], foot=r.bone('foot'+side)!;
      const land=planted && this.landing ? smooth01(this.u/.22) : 0;
      dst.copy(a.at);
      if (this.landing && planted) dst.lerp(this.landing,land);
      dst.lerp(b.at,t);
      const lift=Math.min(this.length*(planted?.044:.079),a.at.distanceTo(b.at)*.26);
      dst.y+=4*t*(1-t)*lift;
      pole.set(i ? -.1 : .1,0,1).applyQuaternion(root.quaternion);
      reach(r.bone('leg'+side)!,r.bone('shin'+side)!,foot,dst,pole);
      orient(foot,end.slerpQuaternions(a.turn,b.turn,Math.max(land,t)));
    }
  }
}

/** Measure the distance actually drawn rather than playing every child's
 * run at one clock rate. A planted ankle remains fixed until toe-off. */
export class Footfalls {
  private phase = 0;
  private last = -1;
  private prev = new T.Vector3();
  private contact = [new T.Vector3(),new T.Vector3()];
  private down = [false,false];
  private mix = 0;
  private length = 0;
  private stride = newPose(HUMANOID);
  private run = newPose(HUMANOID);
  private pose = newPose(HUMANOID);
  private velocity = 0;
  private sprint = 0;
  private stopping:LastStep|null = null;
  private restart:Float32Array|null = null;
  constructor(private model:string) {}
  sample(r:Rig, root:T.Group, an:Animator, tick:number, alpha:number, dt:number, travel:number) {
    const gap = tick-this.last, d = this.prev.distanceTo(root.position);
    this.prev.copy(root.position);
    this.last = tick;
    const gait = /^(walk|run|support)$/.test(an.clip.name);
    const cut=gap<0 || gap>3 || d>22;
    if (!cut && an.clip.name==='idle' && travel<.15 && (this.stopping || this.mix>.12)) {
      this.stopping ??= new LastStep(r,this.pose,this.down,this.length,tick-gap);
      this.down.fill(false);
      this.restart=null;
      this.mix=this.velocity=0;
      const pose=this.stopping.sample(tick,this.pose);
      if(!pose) this.stopping=null;
      return pose;
    }
    if(this.stopping && gait && !cut) this.restart=this.pose.slice();
    this.stopping=null;
    if (cut || !gait) {
      this.restart=null;
      this.down.fill(false);
      this.mix = 0;
      this.velocity = travel;
      return null;
    }
    this.velocity = lerp(this.velocity,travel,1-Math.exp(-dt*12));
    if (!this.length) {
      this.length = (r.bone('shinL')!.position.length()+r.bone('footL')!.position.length())*r.root.scale.y;
      this.phase = an.clip.name==='support' ? .17 : (this.model.length%4)*.17;
    }
    this.sprint = clamp((this.velocity-3.4)/3.45,0,1);
    const period = this.length*lerp(1.46,3.08,this.sprint);
    this.phase = (this.phase+d/Math.max(12,period))%1;
    this.mix = lerp(this.mix,clamp(this.velocity/1.25,0,1),1-Math.exp(-dt*16));
    if (this.mix<.04) return null;
    sampleClip(HUMAN.walk,this.phase*30,this.stride);
    sampleClip(HUMAN.run,this.phase*20,this.run);
    blendPose(this.stride,this.run,this.sprint,this.stride);
    if (this.restart) {
      this.pose.set(this.restart);
      if(this.mix>.99) this.restart=null;
    } else blendPose(an.prevPose,an.pose,alpha,this.pose);
    blendPose(this.pose,this.stride,this.mix,this.pose);
    return this.pose;
  }
  plant(r:Rig, root:T.Group) {
    if(this.stopping) return this.stopping.plant(r,root);
    const contactEnd = lerp(.49,.245,this.sprint);
    for (const [i,side] of sides.entries()) {
      const p = (this.phase+i*.5)%1;
      if (p>contactEnd || this.mix<.6) { this.down[i]=false; continue; }
      const at = this.contact[i], foot = r.bone('foot'+side)!;
      if (!this.down[i]) {
        foot.getWorldPosition(at);
        at.y = root.position.y+this.length*.091;
        this.down[i] = true;
      }
      const strength = clamp(Math.min((p+.02)*16,(contactEnd-p)*14),0,1);
      pole.set(i ? -.1:.1,0,1).applyQuaternion(root.quaternion);
      reach(r.bone('leg'+side)!,r.bone('shin'+side)!,foot,at,pole,strength);
      foot.getWorldQuaternion(end).slerp(root.quaternion,strength*.94);
      orient(foot,end);
    }
  }
}

export interface Wrestler {
  root:T.Group; rig:Rig; clip:string; frame:number; lean:number; side:number;
}
const axis=new T.Vector3(), across=new T.Vector3(), grip=new T.Vector3();

// The walk to the vaid is a different kind of hold. Bittu is on
// Papa's left. Keep his forearm over the shoulder and give the lower
// back a supporting hand, even as the player turns or stops to listen.
export function helpBittu(papa:Wrestler, bittu:Wrestler, tick:number, pain:number) {
  const gap=papa.root.position.distanceTo(bittu.root.position);
  if(gap<10 || gap>32) return;
  const exertion=.5+.5*Math.sin(.088*tick);
  const me=papa.rig, mate=bittu.rig;
  me.add('spine',.067,.045,.116);
  me.add('head',-.045,.246,.09);
  mate.add('spine',.065+.082*pain,-.052,.203);
  mate.add('head',.146+.14*pain,-.16,-.035);
  mate.arm('L',1,-13-6*exertion,-8,17,10,-25);
  me.arm('R',.72,-7,-18,12,2,-27);
  const shoulder=me.bone('chest')!, back=mate.bone('chest')!;
  shoulder.localToWorld(dst.set(.046,.037,.155));
  pole.set(-.5,1,.515).applyQuaternion(shoulder.getWorldQuaternion(before));
  reach(mate.bone('armR')!,mate.bone('foreR')!,mate.bone('handR')!,dst,pole);
  q.setFromAxisAngle(UP,1.17).multiply(before.setFromAxisAngle(FORWARD,-.38));
  q.premultiply(papa.root.quaternion).multiply(inv.copy(mate.socket('handR').quaternion).invert());
  orient(mate.bone('handR')!,q);
  mate.curl('R',28);
  back.localToWorld(dst.set(.004,-.084,-.133));
  pole.set(0,-.47,-1).applyQuaternion(bittu.root.quaternion);
  reach(me.bone('armL')!,me.bone('foreL')!,me.bone('handL')!,dst,pole);
  q.setFromAxisAngle(FORWARD,1.71);
  q.premultiply(bittu.root.quaternion).multiply(inv.copy(me.socket('handL').quaternion).invert());
  orient(me.bone('handL')!,q);
  me.curl('L',17);
}

/** Both halves of a hold use one pair of points in the air between the
 * opponents. The game owns all positions, tells, timing and outcomes. */
export function clinch(a:Wrestler, b:Wrestler, tick:number, fair:boolean) {
  const p=a.root.position, q=b.root.position;
  const gap=axis.subVectors(q,p).setY(0).length();
  if(gap<1 || gap>116) return;
  // The player stands on the capped base of the raised pit. The
  // challenger uses the flat field's elevation, so join the two here.
  if(fair) q.y=p.y;
  axis.multiplyScalar(1/gap);
  across.set(axis.z,0,-axis.x);
  const winner=a.clip==='throwOver'?a:b.clip==='throwOver'?b:null;
  const release=winner?smooth01((winner.frame-5)/10):0;
  const turn=release*(1-smooth01(((winner?.frame??0)-21)/11));
  const close=smooth01((66-gap)/19), lock=close*(1-release);
  const pressure=clamp(b.lean,-1.1,1.1), twist=clamp(b.side,-1.1,1.1);
  // Keep room for both foreheads under the cloth. The score can pull
  // the simulated centres to thirty units apart. Open the stance about
  // their shared midpoint and pass the near shoulders on opposite sides.
  const space=Math.max(0,49.4-gap)*.5;
  p.addScaledVector(axis,-space).addScaledVector(across,-1.28*close);
  q.addScaledVector(axis,space).addScaledVector(across,1.28*close);
  grip.lerpVectors(p,q,.5).addScaledVector(axis,-3.2*pressure).addScaledVector(across,-3.6*twist);
  grip.y+=26.8-2.3*Math.abs(pressure)+3.7*turn;
  stance(a,tick,close,lock,-.4*pressure,-.52*twist,twist,1,winner===b?turn:0);
  stance(b,tick+3,close,lock,pressure,twist,twist,-1,winner===a?turn:0);
}

function stance(w:Wrestler,tick:number,close:number,lock:number,lean:number,side:number,twist:number,facing:number,recoil:number) {
  const {root,rig:r}=w;
  const hips=r.bone('hips')!, reachLength=r.bone('shinL')!.position.length()+r.bone('footL')!.position.length();
  const scale=r.root.scale.y;
  const lift=w.clip==='throwOver' ? Math.sin(clamp(w.frame/20,0,1)*Math.PI) : 0;
  hips.position.y=.081+reachLength*(.80-.047*close-.048*Math.abs(lean)-.11*lift);
  hips.position.x+=.09*side;
  hips.position.z+=.058*lean-.073*recoil;
  r.add('spine',-.21+.22*lean-.32*recoil,-.14*side+.26*recoil,-.24*side+.15*recoil);
  r.add('head',.09-.13*lean,.07*side,.115*side);
  for(const limb of sides) {
    const s=limb==='L'?1:-1;
    // The planted foot travels back relative to the circling body.
    const p=(tick/18+(s>0?0:.5))%1, swing=clamp((p-.56)/.44,0,1);
    const shuffle=(1-close)*(p<.56?p/.56-.5:.5-smooth01(swing));
    const foot=r.bone('foot'+limb)!;
    dst.set(s*8.6+6.6*shuffle,2.58+2.1*Math.sin(Math.PI*swing)*(1-close),
      s*(8.2+1.9*close)-.6).applyQuaternion(root.quaternion).add(root.position);
    pole.set(s*.32,0,1).applyQuaternion(root.quaternion);
    reach(r.bone('leg'+limb)!,r.bone('shin'+limb)!,foot,dst,pole);
    orient(foot,q.copy(root.quaternion).multiply(angle.setFromAxisAngle(UP,.28*s)));
    if(!lock) continue;
    const hand=r.bone('hand'+limb)!;
    const knuckle=r.curl(limb,54,lock)*scale;
    dst.copy(grip).addScaledVector(across,8.3*s*facing).addScaledVector(axis,-facing*.82*knuckle);
    dst.y+=facing*s*(2.1-2.5*twist)+.73;
    pole.set(s*.72,-.62,-1).applyQuaternion(root.quaternion);
    reach(r.bone('arm'+limb)!,r.bone('fore'+limb)!,hand,dst,pole,lock);
    q.copy(root.quaternion).multiply(angle.setFromAxisAngle(right,-1.27))
      .multiply(inv.copy(r.socket('hand'+limb).quaternion).invert());
    orient(hand,hand.getWorldQuaternion(end).slerp(q,lock));
  }
}
