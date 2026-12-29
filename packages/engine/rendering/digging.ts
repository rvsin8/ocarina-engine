import * as T from 'three';
import { sampleClip } from '@engine/animation/clip';
import { HUMAN } from '@engine/animation/library/humanoid';
import { newPose } from '@engine/animation/pose';
import { BANK } from '@world/papa/irrigation';
import type { SceneBuilder } from '@world/scenes/builder';
import { gripSpade } from './contact';
import type { Framing } from './conversation';
import type { Rig } from './rig';
import type { ActorViews } from './views';

const c=Math.cos(BANK.yaw), s=Math.sin(BANK.yaw);
function local(x:number,y:number,z:number) {
  return {x:BANK.x+x*c+z*s,y:BANK.y+y,z:BANK.z-x*s+z*c};
}

export function bankCamera(aspect:number):Framing {
  const tall=aspect<1;
  return {
    eye:local(-92,42,16), at:local(0,tall?21:19,-27),
    fov:2*Math.atan(Math.max(.43,.46/aspect))*180/Math.PI, roll:0
  };
}

function makeSpade(b:SceneBuilder) {
  const wood={mat:'tool' as const, tint:'#ce945c', seg:10, solid:false as const};
  const iron={...wood,mat:'pewter' as const,tint:'#948978'};
  b.cyl(0,-20,0,.78,.64,27,wood);
  for(const y of [-15.6,-15.12,4.9]) b.cyl(0,y,0,.801,.801,.25,{...wood,tint:'#854a29'});
  b.lathe(0,7,0,[[.64,0],[.74,.38],[.67,.82],[.18,.99]],wood);
  b.cyl(0,-21.5,0,1.04,.87,4.32,iron);
  b.cyl(0,-17.6,0,.95,.96,.41,{...iron,tint:'#aa9272'});
  b.cyl(0,-25.6,0,.19,1.04,4.1,iron);
  // Shallow dish, a raised central rib and a strip rubbed bright by silt.
  const blade=[
    [-20.4,2.42,.08],[-21.3,3.76,.45],[-27.5,4.38,1.26],
    [-28.25,4.03,1.35],[-28.86,3.62,1.47]
  ];
  for(const side of [-1,1]) {
    const vs=blade.flatMap(([y,w,z])=>[{x:0,y,z:z-.62},{x:side*w,y,z}]);
    for(let i=0;i<vs.length-2;i+=2) {
      const tint=i===6?'#e9dabb':side>0?'#93826d':'#a08f78';
      b.tri('pewter',vs[i],vs[i+1],vs[i+3],{tint});
      b.tri('pewter',vs[i],vs[i+3],vs[i+2],{tint});
    }
  }
}

/** The view alone places him on the near side of the bank. Both wrists
 * follow the same rigid shaft through the downstroke and the short lift. */
export class Spade {
  readonly shaft:T.Group;
  private pose=newPose(HUMAN.pump.skel);
  constructor(views:Pick<ActorViews,'piece'>,root:T.Group) {
    this.shaft=views.piece('field-spade',makeSpade);
    root.add(this.shaft);
  }
  swing(root:T.Group,mark:number) {
    const t=.5-.5*Math.cos((mark-.17)*Math.PI*2);
    root.rotation.y=BANK.yaw;
    root.position.copy(local(0,0,-42));
    this.shaft.rotation.set(-.678+.35*t,0,.263,'ZXY');
    this.shaft.position.set(-2.38,32.8-5*t,10.4+1.75*t);
    return sampleClip(HUMAN.pump,18*t,this.pose);
  }
  grip(r:Rig,root:T.Group) { gripSpade(r,root,this.shaft); }
}
