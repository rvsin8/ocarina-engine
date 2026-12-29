import * as T from 'three';
import { sampleClip } from '@engine/animation/clip';
import { HUMAN } from '@engine/animation/library/humanoid';
import { newPose } from '@engine/animation/pose';
import type { Game } from '@gameplay/game';
import type { Line } from '@gameplay/interactions/dialogue';
import { BANK, RIVER } from '@world/papa/city';
import { address, bundle, upholstery } from '@world/papa/upholstery';
import type { Assets, Model } from './assets';
import { reach } from './contact';
import type { Framing, Part } from './conversation';
import { Expression } from './face';
import { Performance } from './performance';
import { Rig } from './rig';
import type { ActorViews } from './views';

const moods = ['calm','glad','sad','stern','shy','tired','awe'];
const driver = 'papa-cab';
const up = new T.Vector3(0,1,0);
const noShadow = (o:T.Object3D) => { o.castShadow = o.receiveShadow = false; };

function seats(id:string): readonly [number,number,number] {
  switch (id) {
    case driver: return [13.5,8.1,5] as const;
    case 'fare-nurse': return [-13,6.8,-27] as const;
    case 'fare-suit': return [-13,5.5,-27] as const;
    default: return [-13,6.2,-27] as const;
  }
}

/** Two positions either side of the same eyeline. Do not cross the
 * centreline when Papa answers. Leave the rear bench empty at the river. */
export function cabWindow(rider:string,face:string|undefined,aspect:number) {
  const solo=rider==='river', front=face===driver || solo || !face && rider==='father';
  const tall=aspect<1.25;
  const broad=rider==='harpal' || rider==='father';
  const at=front
    ? new T.Vector3(tall?12.2:solo?4.8:3.1,tall?40.45:43.22,5)
    : new T.Vector3(tall?-11.6:broad?-8:-8.6,tall?39.9:broad?42.15:41.45,-24);
  const eye=front
    ? new T.Vector3(tall?-11.5:solo?-3.5:-.5,47.4,33.6)
    : new T.Vector3(broad?1.2:.4,46.55,broad?8.9:6.8);
  // In landscape the driver and the listener share the frame, with the
  // listener just above the headrest. In portrait keep a clean single.
  const fov=tall ? (broad && !front ? 70 : 63)
    : (front ? (solo ? 51 : 49) : broad ? 53 : 45) + (aspect>1.95 ? 3 : 0);
  return { front, eye, at, fov, roll:0 };
}

/** No simulation actors, ids, or collision. Each person keeps their own
 * blink and expression across cuts. They sit in the cab's local space. */
class Seat {
  readonly root = new T.Group();
  private gaze = new T.Vector3();
  private look = new Expression();
  private rig: Rig;
  private acting: Performance;
  private mats: T.Material[];
  private clip;
  private pose;
  private held?: T.Group;
  constructor(readonly id:string, model:Model, assets:Assets, views:ActorViews) {
    const view=assets.instance(model,.2,this.look.now,this.gaze);
    view.root.scale.setScalar(33);
    view.root.traverse(o=>{ noShadow(o); o.frustumCulled=false; });
    this.root.add(view.root);
    this.root.position.set(...seats(id));
    this.root.rotation.y=id===driver?0:.135;
    this.mats=view.mats;
    this.rig=new Rig(view.root,'humanoid',Number(model.extras.armBind??42));
    this.acting=new Performance('cast/'+id);
    this.clip=id===driver?HUMAN.drive:HUMAN.sit;
    this.pose=newPose(this.clip.skel);
    if (id==='fare-father') this.held=views.piece('cab-bundle',bundle);
    if (id==='fare-old' || id==='fare-harpal') this.held=views.piece('cab-address',address);
    if(this.held) { this.held.traverse(noShadow); this.root.add(this.held); }
  }
  play(line:Line,tick:number,age:number,dt:number,solo:boolean) {
    const r=this.rig, atWheel=this.id===driver, father=this.id==='fare-father';
    const active=line.face===this.id;
    const rock=Math.sin(tick*.084)*.19;
    const glance=father?Math.max(0,Math.min(1,(age-.5)*1.55)):0;
    const part:Part = {
      actor:atWheel?1:2,partner:atWheel?2:1,seated:true,speaking:active,
      yaw:atWheel?(solo?-.17:-.62):father?.54+.21*glance:this.held?.58:.65,
      pitch:atWheel?(solo?.19:-.045):father?.04+.46*glance:this.held&&!active?.34:.025,
      greeting:false,hands:false,cap:false,phone:false,
      mood:active?moods.indexOf(line.mood??'calm'):solo?2:0,
      age,elapsed:age,words:active?line.text:'',
    };
    const bl=this.acting.blink(tick,part);
    const pose=sampleClip(this.clip,tick*1.5%this.clip.len,this.pose);
    r.apply(pose,pose,1,{blink:bl});
    this.acting.play(r,this.root,part,this.look,this.gaze,tick,dt,this.clip.name,bl,0,0,0);
    if (father) this.gaze.y-=.12*glance;
    if (atWheel && !solo) r.add('chest',0,-.14,0);
    if(this.held) {
      if (father) {
        this.held.position.set(1.25,30.65+rock,7.9);
        this.held.rotation.set(.035,-.09,.15+rock*.115);
      } else {
        const lift=1-Math.max(0,1-age*2.9)**2;
        this.held.position.set(6.75,29.2+rock+lift*4.75,9.5);
        this.held.rotation.set(-.71+.34*lift,.09,.19+rock*.2);
      }
    }
    if (atWheel || this.held) for(const side of ['L','R'] as const) {
      const s=side==='L'?1:-1;
      if(!atWheel && !father && s<0) continue;
      let target:T.Vector3;
      if(atWheel) target=this.root.localToWorld(new T.Vector3(s*6.8,26.1,14));
      else if(father) target=this.held!.localToWorld(new T.Vector3(s*6,-2.37+s*1.3,1));
      else target=this.held!.localToWorld(new T.Vector3(3.2,-1.66,.3));
      const pole=new T.Vector3(s*.74,-1,-.37).transformDirection(this.root.matrixWorld);
      reach(r.bone('arm'+side)!,r.bone('fore'+side)!,r.bone('hand'+side)!,target,pole);
    }
  }
  dispose() {
    for(const m of this.mats) m.dispose();
    this.root.traverse(o=>(o as T.SkinnedMesh).skeleton?.dispose());
  }
}

export class Cabin {
  readonly group = new T.Group();
  readonly seats = new Map<string,Seat>();
  private front = false;
  private alone = false;
  private glass = windows();
  constructor(scene:T.Scene, private assets:Assets, private views:ActorViews) {
    const interior=views.piece('cab-interior',upholstery);
    interior.traverse(noShadow);
    this.group.name='New York | at the kerb';
    this.group.visible=false;
    this.group.add(interior,this.glass);
    scene.add(this.group);
  }
  frame(g:Game,aspect:number,alpha:number,dt:number,campaign:boolean):Framing|null {
    this.group.visible=false;
    const panel=g.panel, line=g.dialogue.line;
    if (!campaign || !line || !g.player.view?.hidden) return null;
    // The last sentence unlocks a photograph. Its memory panel temporarily
    // replaces the cab meter, even though the journey is still on this line.
    if (line.focus==='shore' || line.focus==='dawn') {
      const narrow=aspect<1;
      return {
        eye:{x:BANK+482,y:168,z:RIVER.z+20},
        at:{x:BANK-2310,y:136,z:RIVER.z+(narrow?598:98)},
        fov:narrow ? 48 : 32, roll:0,
      };
    }
    if (panel?.kind!=='cab') return null;
    const taxi=g.actors.find(a=>a.type==='taxi');
    if (!taxi) return null;
    const id=panel.rider, solo=id==='river';
    const lens=cabWindow(id,line.face,aspect);
    this.group.position.copy(taxi.pos);
    this.group.rotation.y=taxi.yaw;
    this.group.updateMatrixWorld();
    for (const seat of this.seats.values()) seat.root.visible=false;
    for(const model of solo?[driver]:[driver,'fare-'+id]) {
      let seat=this.seats.get(model);
      if (!seat) {
        const asset=this.assets.ready('cast/'+model);
        if (!asset) return null;
        this.seats.set(model,seat=new Seat(model,asset,this.assets,this.views));
        this.group.add(seat.root);
      }
      seat.root.visible=true;
      seat.play(line,g.tick+alpha,(g.dialogue.lineTicks+alpha)/20,dt,solo);
    }
    this.front=lens.front;
    this.alone=solo;
    this.group.visible=true;
    const world = (p:T.Vector3)=>p.applyAxisAngle(up,taxi.yaw).add(this.group.position);
    return {eye:world(lens.eye),at:world(lens.at),fov:lens.fov,roll:0};
  }
  /** Borrow the street pool only while the taxi is stopped. Its normal
   * update restores all the properties below on the very next frame. */
  illuminate(lights:T.PointLight[]) {
    const key=lights[0], edge=lights[1], s=this.front?1:-1;
    if (key) {
      key.position.set(0,54,this.front?18:-12).applyMatrix4(this.group.matrixWorld);
      key.color.set(this.alone?'#ffc28b':'#ffe1b7');
      key.intensity=this.alone?84:141; key.distance=52;
    }
    if (edge) {
      edge.position.set(27*s,49,this.front?5:-29).applyMatrix4(this.group.matrixWorld);
      edge.color.set('#8aaffe');
      edge.intensity=95; edge.distance=37;
    }
  }
  dispose() {
    for(const seat of this.seats.values()) seat.dispose();
    this.seats.clear();
    this.glass.geometry.dispose(); this.glass.material.dispose();
    this.group.removeFromParent();
  }
}

/** Four side windows and the rear window share one transparent draw.
 * Condensation stays on the panes. The heater clears narrow bands on the
 * back glass. No screen sampling, blur pass or effect over the occupants. */
function windows() {
  const positions:number[]=[], uvs:number[]=[], indices:number[]=[];
  function pane(a:number[],b:number[],c:number[],d:number[]) {
    const j=positions.length/3;
    positions.push(...a,...b,...c,...d);
    uvs.push(0,0,1,0,1,1,0,1);
    indices.push(j,j+1,j+2,j,j+2,j+3);
  }
  pane([-29,37.5,-56],[29,37.5,-56],[26,57.2,-38],[-26,57.2,-38]);
  for(const side of [-1,1]) {
    const x=side*30;
    pane([x,38,-41],[x,38,-4],[x,56,-4],[x,56,-36]);
    pane([x,38,-5],[x,38,38],[x,56,29],[x,56,-5]);
  }
  const g=new T.BufferGeometry();
  g.setIndex(indices);
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));
  const m=new T.ShaderMaterial({
    side:T.DoubleSide,transparent:true,depthWrite:false,
    vertexShader:`
      varying vec2 pane;
      varying float rear;
      void main() {
        pane=uv;
        rear=step(abs(position.x),29.5);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 pane;
      varying float rear;
      float grain(vec2 p) {
        vec3 h=fract(p.xyx*vec3(.1421,.1689,.1481));
        h+=dot(h,h.zyx+19.82);
        return fract((h.x+h.z)*h.y);
      }
      float mist(vec2 p) {
        vec2 k=floor(p),f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(grain(k),grain(k+vec2(1.,0.)),f.x),
                   mix(grain(k+vec2(0.,1.)),grain(k+1.),f.x),f.y);
      }
      void main() {
        vec2 p=pane*vec2(2.+.34*rear,1.);
        vec2 margins=min(pane,1.-pane)*vec2(1.6,1.);
        float speck=grain(floor(p*305.));
        float trail=mist(p*vec2(133.,6.)+mist(p*4.));
        float frost=1.-smoothstep(.01,.32,min(margins.x,margins.y)
                      +.22*(mist(p*5.)-.52)+.084*(trail-.5));
        float amber=smoothstep(.64,.96,pane.y)*(1.-smoothstep(.08,.37,abs(pane.x-.57)));
        float wire=1.-smoothstep(.04,.38,abs(fract((pane.y+.016)*8.44)-.5));
        float wet=.056+frost*(.27+.21*speck+.12*mist(p*13.))+.04*trail+.12*amber;
        wet*=1.-.44*rear*wire;
        gl_FragColor=vec4(mix(vec3(.167,.212,.36),vec3(.57,.24,.071),amber*.76),wet);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  m.forceSinglePass=true;
  const glass=new T.Mesh(g,m);
  glass.name='New York | breath on glass';
  return glass;
}
