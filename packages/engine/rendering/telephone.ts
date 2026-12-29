import * as T from 'three';
import type { ActorViews } from './views';
import type { Rig } from './rig';
import { reach } from './contact';

const N = 52, sides = 4;
const grip = new T.Quaternion().setFromEuler(new T.Euler(-Math.PI/2,0,0));
const tilt = new T.Quaternion().setFromEuler(new T.Euler(-.58,.09,-.04));

/** One handset. It can be on the wall or carried at the ear. The cord is
 * rebuilt in place only at the moment of use, without allocating new meshes. */
export class Telephone {
  private handle:T.Group;
  private flex:T.Mesh<T.BufferGeometry,T.MeshBasicMaterial>;
  private wire=new T.BufferAttribute(new Float32Array((N+1)*sides*3),3).setUsage(T.DynamicDrawUsage);
  private offHook=true;
  private q=new T.Quaternion();
  private p=new T.Vector3();
  private elbow=new T.Vector3();
  constructor(views: ActorViews) {
    this.handle=views.piece('telephone',b=>{
      const bakelite = { mat:'paint' as const, tint:'#221a20', solid:false };
      b.box(0,-3.57,0,1.16,7.14,1.64,{...bakelite,bevel:.46});
      const shell = { ...bakelite, roll:-Math.PI*.5, seg:18 };
      for(const y of [-3.48,3.48]){
        b.cyl(.56,y-1.24,0,1.03,1.43,2.48,shell);
        b.cyl(1.73,y-.095,0,1.44,1.44,.19,{...shell,tint:'#614840'});
        b.cyl(1.94,y-.16,0,1.48,1.40,.32,shell);
        b.cyl(2.10,y-.03,0,1.16,1.08,.06,{...shell,tint:'#403035'});
      }
    });
    const g=new T.BufferGeometry(), idx:number[]=[];
    for(let i=0;i<N;i++) for(let j=0;j<sides;j++){
      const a=i*sides+j,b=i*sides+(j+1)%sides;
      idx.push(a,b,b+sides,a,b+sides,a+sides);
    }
    g.setIndex(idx);
    g.setAttribute('position',this.wire);
    this.flex=new T.Mesh(g,new T.MeshBasicMaterial({color:'#231a22',side:T.DoubleSide}));
    this.flex.frustumCulled=false;
    views.group.add(this.handle,this.flex);
  }
  update(r:Rig, use:boolean) {
    if(!use && !this.offHook) return;
    if(use){
      const head=r.bone('head')!, hand=r.bone('handR')!;
      head.getWorldQuaternion(this.q);
      head.getWorldPosition(this.handle.position);
      this.handle.position.add(this.p.set(-5.78,.09,2.16).applyQuaternion(this.q));
      this.handle.quaternion.copy(this.q).multiply(tilt);
      // Measure the palm on the posed rig. The knuckles fold across the
      // front of the grip and the base of the thumb sits behind it.
      const socket=r.socket('handR');
      const length=r.curl('R',98)*socket.getWorldScale(this.p).y;
      this.p.set(-1.28,-.16,-.49*length).applyQuaternion(this.handle.quaternion).add(this.handle.position);
      this.elbow.set(-.52,-1,.64).applyQuaternion(this.q);
      reach(r.bone('armR')!,r.bone('foreR')!,hand,this.p,this.elbow);
      hand.parent!.getWorldQuaternion(this.elbowQ).invert();
      hand.quaternion.copy(this.elbowQ).multiply(this.handle.quaternion).multiply(grip);
      hand.quaternion.multiply(this.q.copy(socket.quaternion).invert());
    } else {
      this.handle.position.set(136.3,64.5,6);
      this.handle.quaternion.identity();
    }
    this.offHook=use;
    const start=this.p.set(.03,-4.38,0).applyQuaternion(this.handle.quaternion).add(this.handle.position);
    for(let i=0;i<=N;i++){
      const a=i/N, sag=4*a*(1-a);
      const x=start.x+(140-start.x)*a+.35*Math.cos(a*76);
      const y=start.y+(52-start.y)*a-sag*(use?16:21);
      const z=start.z+(-5-start.z)*a+.32*Math.sin(a*76);
      for(let k=0;k<sides;k++){
        const c=Math.cos(k*Math.PI*.5), s=Math.sin(k*Math.PI*.5);
        this.wire.setXYZ(i*sides+k,x+.17*c,y+.16*c,z+.19*s);
      }
    }
    this.wire.needsUpdate=true;
  }
  private elbowQ=new T.Quaternion();
  dispose() {
    this.handle.removeFromParent();
    this.flex.removeFromParent();
    this.flex.geometry.dispose();
    this.flex.material.dispose();
  }
}
