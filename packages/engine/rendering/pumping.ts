import * as T from 'three';
import { PUMP,pumpLever } from '@world/karwal/pump';
import { newPose } from '@engine/animation/pose';
import { sampleClip } from '@engine/animation/clip';
import { HUMAN } from '@engine/animation/library/humanoid';
import { pullLever } from './contact';
import type { Framing } from './conversation';
import type { Rig } from './rig';
import type { ActorViews } from './views';

const sin=Math.sin(PUMP.yaw), cos=Math.cos(PUMP.yaw);
const local=(x:number,y:number,z:number)=>({
  x:PUMP.x+x*cos+z*sin, y, z:PUMP.z-x*sin+z*cos,
});

export function pumpCamera(aspect:number):Framing {
  const tall=aspect<1;
  const fov=2*Math.atan(Math.max(.45,.53/aspect))*180/Math.PI;
  return {eye:local(92,48,11),at:local(0,tall?20:17,-14),fov,roll:0};
}

/** One fixed pivot. The phase comes from the existing timing bar. The
 * player and camera remain free to leave the moment the last beat lands. */
export class Pump {
  readonly group=new T.Group();
  readonly lever:T.Group;
  private water:T.Group;
  private pose=newPose(HUMAN.pump.skel);
  constructor(views:Pick<ActorViews,'piece'>) {
    this.lever=views.piece('hand-pump',b=>pumpLever(b));
    this.group.position.copy(PUMP);
    this.group.rotation.y=PUMP.yaw;
    this.lever.position.set(0,PUMP.yoke,PUMP.pin);
    this.water=views.piece('pot-stream',b=>{
      const drop={mat:'pewter' as const,tint:'#a6c3c5',solid:false as const,seg:10};
      b.lathe(0,0,0,[[.7,0],[.55,5.7],[.75,11],[.91,13.34]],drop);
      b.cyl(.26,.12,.4,.16,.25,12.91,{...drop,tint:'#eff6ec'});
    });
    this.water.position.set(0,PUMP.water,PUMP.lip);
    this.group.add(this.lever,this.water);
    this.rest();
  }
  rest() { this.lever.rotation.x=-.29; this.water.visible=false; }
  poseBoy(root:T.Group,mark:number) {
    const t=.5-.5*Math.cos((mark-.17)*Math.PI*2);
    this.lever.rotation.x=-.338-.414*t;
    this.water.visible=t>.21;
    this.water.scale.x=this.water.scale.z=Math.max(.1,(t-.18)*1.29);
    // Keep his shoes on the earthen side of the raised apron.
    root.rotation.y=PUMP.yaw;
    root.position.copy(local(0,0,-46.57));
    return sampleClip(HUMAN.pump,18*t,this.pose);
  }
  grip(r:Rig,root:T.Group) { pullLever(r,root,this.lever,PUMP.handle); }
}
