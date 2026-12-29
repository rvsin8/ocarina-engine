import * as T from 'three';
import type { ActorViews } from './views';
import type { Rig } from './rig';
import { reach } from './contact';

const N = 52, sides = 4;
const halfTurn = new T.Quaternion().setFromEuler(new T.Euler(Math.PI-.31,0,.23));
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
      b.box(0,-4.5,0,1.55,9,2.3,{mat:'paint',tint:'#251c21',bevel:.6,solid:false});
      for(const y of [-4.25,4.25]){
        b.cyl(.68,y-1.62,0,1.36,1.9,3.24,{roll:-Math.PI*.5,mat:'paint',tint:'#21191f',seg:14,solid:false});
        b.cyl(2.3,y-.25,0,1.91,1.9,.5,{roll:-Math.PI*.5,mat:'paint',tint:'#594444',seg:14,solid:false});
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
      this.handle.position.add(this.p.set(-6.14,1.42,2.23).applyQuaternion(this.q));
      this.handle.quaternion.copy(this.q).multiply(tilt);
      r.arm('R',1,-34,-120,28,-26,-86);
      this.p.set(-1.56,-2.02,-.46).applyQuaternion(this.q).add(this.handle.position);
      this.elbow.set(-.52,-1,.64).applyQuaternion(this.q);
      reach(r.bone('armR')!,r.bone('foreR')!,hand,this.p,this.elbow);
      hand.parent!.getWorldQuaternion(this.elbowQ).invert();
      hand.quaternion.copy(this.elbowQ).multiply(this.q).multiply(halfTurn);
      hand.quaternion.multiply(this.q.copy(r.socket('handR').quaternion).invert());
    } else {
      this.handle.position.set(136.5,65,6);
      this.handle.quaternion.identity();
    }
    this.offHook=use;
    const start=this.p.set(0,-4.65,0).applyQuaternion(this.handle.quaternion).add(this.handle.position);
    for(let i=0;i<=N;i++){
      const a=i/N, sag=4*a*(1-a);
      const x=start.x+(140-start.x)*a+.35*Math.cos(a*76);
      const y=start.y+(52-start.y)*a-sag*(use?16:21);
      const z=start.z+(-5-start.z)*a+.32*Math.sin(a*76);
      for(let k=0;k<sides;k++){
        const c=Math.cos(k*Math.PI*.5), s=Math.sin(k*Math.PI*.5);
        this.wire.setXYZ(i*sides+k,x+.33*c,y+.31*c,z+.36*s);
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
