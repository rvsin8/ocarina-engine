import * as T from 'three';
import { PAN } from '@world/papa/stove';
import type { Framing } from './conversation';
import type { ActorViews } from './views';
import type { Rig } from './rig';
import type { Particles } from './fx';
import { stir } from './contact';

/** A view across the front of the stove. Hold through both reading and
 * stirring, leaving room for Bebe's letter and the controls. */
export function kitchen(aspect:number):Framing {
  // The letter is on the left on a wide screen, below the hands on
  // a phone. Leave the composition still when the player starts to stir.
  const tall=aspect<1.22;
  return {
    eye:{x:tall ? 34 : 44, y:77, z:-104},
    at:tall ? {x:108,y:18,z:-76} : {x:107,y:43,z:-98},
    fov:tall ? 70 : Math.max(46, Math.min(63, 51 * 1.66/aspect)),
    roll:0,
  };
}

export function writingDesk(aspect:number):Framing {
  const tall=aspect<1;
  return {eye:{x:96,y:71,z:92},at:{x:58,y:27,z:47},fov:tall ? 61 : 42,roll:0};
}

/** Local geometry attached under the room's cast, using shared materials
 * and one cached mesh per surface. The spoon moves, the saucepan stays put. */
export class Supper {
  readonly group=new T.Group();
  readonly spoon:T.Group;
  private dish:T.Group;
  private lastPuff=-10;

  constructor(views:Pick<ActorViews,'piece'>,root:T.Group) {
    this.spoon=views.piece('saag-spoon',b=>{
      const wood={mat:'timber' as const,tint:'#ca8843',solid:false as const,seg:12};
      b.lathe(0,0,0,[[.06,0],[1.84,.21],[2.16,1.2],[1.6,1.42],[.5,1.18],[.43,18.8],[.67,20],[.4,20.52],[.05,20.59]],wood);
      b.cyl(0,9,0,.51,.51,1.38,{...wood,tint:'#5a3723'});
    });
    this.dish=views.piece('saag',b=>{
      b.cyl(0,0,0,9.28,9.48,4,{mat:'cloth',tint:'#70732a',seg:24,solid:false});
      const green=['#47632b','#5e7528','#627128','#69812d','#8b9337'];
      // Fold each torn leaf around a vein. The oil between the leaves
      // stays at a single level while the player moves the spoon.
      for(let i=0;i<117;i++){
        const a=2.395*i,d=8.54*Math.sqrt(i/117), c=Math.cos(a*5.4), s=Math.sin(a*5.4);
        const verts=[{x:d*Math.sin(a),y:4.19+.11*Math.cos(i*3.57),z:d*Math.cos(a)}];
        const tris=[];
        for(let j=0;j<6;j++) {
          const u=Math.PI*j/3, x=Math.cos(u)*(.9+.3*Math.cos(i*7.33)), z=Math.sin(u)*.88;
          verts.push({x:verts[0].x+c*x+s*z,y:3.99+.051*Math.sin(i*4+j),z:verts[0].z+c*z-s*x});
          tris.push([0,1+(j+1)%6,1+j]);
        }
        b.poly('cloth',verts,tris,{tint:i%15===4?'#c77e37':green[i%5],solid:false});
      }
    });
    this.group.add(this.dish,this.spoon);
    root.add(this.group);
  }

  update(r:Rig,root:T.Group,tick:number,fill:number,ingredients:number,particles?:Particles) {
    root.worldToLocal(this.group.position.set(PAN.x,PAN.y,PAN.z));
    this.group.quaternion.copy(root.quaternion).invert();
    const height=5.45+Math.min(1,ingredients/6)*.92;
    this.dish.visible=ingredients>0;
    if(particles && ingredients && (tick-this.lastPuff>=2 || tick<this.lastPuff)){
      this.lastPuff=tick;
      particles.emit('steam',{x:PAN.x+4.6*Math.sin(tick*.42),y:PAN.rim-.9,z:PAN.z+3.12*Math.cos(tick*.21)});
    }
    this.dish.position.y=height-4;
    // A short float while the player studies the letter. One visible
    // circle for one turn of the progress dial, including button play.
    const turn=fill*Math.PI*2+.27*Math.sin(tick*.097);
    this.dish.rotation.y=turn;
    this.spoon.position.set(Math.sin(turn)*3.85,height-.26,Math.cos(turn)*3.85);
    this.spoon.rotation.set(1.036-.16*Math.cos(turn),.037*Math.sin(turn),-.106-.137*Math.cos(turn));
    stir(r,root,this.spoon);
  }
}
