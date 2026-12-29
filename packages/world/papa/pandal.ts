import type { SceneBuilder } from '../scenes/builder';
import { loft } from '../karwal/lived';

type P=[number,number,number];
const V = ([x,y,z]:P)=>({x,y,z});
const sand = '#e6c387';
/** Striped cloth pitched by its middle pole, sewn pennants and a valance.
 * Open on every side. The seams share their edges at the sagging points. */
export function pandal(b:SceneBuilder, primary:string, secondary:string, night:boolean) {
  const stripes=16;
  const at=(i:number,r:number,y:number):P=>{
    const a=i*2*Math.PI/stripes;
    return [Math.sin(a)*r,y,Math.cos(a)*r];
  };
  const panel=(a:P,c:P,d:P,e:P,tint:string) =>
    b.poly('cloth',[a,c,d,e].map(V),[[0,1,2],[1,3,2],[2,1,0],[2,3,1]],{tint,solid:false});
  for (let i=0;i<stripes;i++) {
    const j=i+1, tint=i%2?primary:secondary;
    const edge=(i:number):P=>at(i,138,111+(i%2?0:8));
    panel(at(i,4,189),at(j,4,189),at(i,69,138),at(j,69,138),tint);
    panel(at(i,69,138),at(j,69,138),edge(i),edge(j),tint);
    panel(edge(i),edge(j),at(i,139,99),at(j,139,99),i%2?secondary:primary);
    panel(at(i,139,99),at(j,139,99),at(i+.45,139,87),at(i+.55,139,87),tint);
    if(i%2===0) {
      const [x,,z]=edge(i);
      b.cyl(x,0,z,2.35,1.8,120,{mat:'timber',tint:'#8a6141',seg:6,solid:false});
      b.cyl(x,87,z,3.2,3,9,{mat:'paint',tint:primary,seg:6,solid:false});
      if(night) b.cyl(x,83,z,2.3,3.9,5,{mat:'glow',tint:'#ffbf54',seg:6,solid:false});
    }
  }
  b.cyl(0,0,0,3.6,2,225,{mat:'timber',tint:sand,seg:8,solid:false});
  panel([0,224,0],[37,218,9],[0,203,0],[29,196,11],primary);
  panel([37,218,9],[66,210,4],[29,196,11],[54,195,3],primary);
  b.lathe(0,183,0,[[12,0],[5,8],[3.5,13]],{mat:'paint',seg:12,tint:sand,solid:false});
}
/** The ring has a chalk boundary, old prints in the turned earth and a
 * patched cotton durrie over the lip where the spectators are seated. */
export function ringside(b:SceneBuilder) {
  for(let i=0;i<80;i++) {
    const a=i*Math.PI/40;
    const box=(r:number,y:number,d:number,tint:string,h=.35,w=r*.081)=>{
      b.box(r*Math.sin(a),y,r*Math.cos(a),w,h,d,{mat:'paint',tint,bevel:0,yaw:a,solid:false});
    };
    if(i%13!==0) box(143+.52*Math.sin(i*1.8),10.05,1.35+.26*Math.sin(i*3),'#dac296',.21);
    if(Math.cos(a)>.88 || i%20<2) continue;
    const tint=['#8e463a','#a35b3a','#875131','#874433'][Math.floor(i/20)];
    box(198,12,17,tint,.66);
    box(193,12.66,1.5,sand);
    box(202,12.66,1.2,sand);
    if(i%2) box(198,12.67,2.4,'#c28c56',.41,3);
  }
  // Braided streamers along the four existing flag poles.
  for(let i=0;i<4;i++) b.at(300*Math.sin(i*Math.PI/2),0,300*Math.cos(i*Math.PI/2),i*Math.PI/2,()=>{
    b.cyl(0,167,0,2.5,1.6,43,{mat:'timber',tint:sand,seg:6,solid:false});
    for (let j=0;j<3;j++) {
      loft(b,'cloth',[[[j,200-j*7,0],3.5,2],[[21,201-j*10,-6],3.3,2],[[51,190-j*13,2],1,.78]],
        ['#b52018','#da962c','#dfbc81'][j],{seg:5});
    }
  });
}

/** Inside each shelter a seller keeps their stock against a low windbreak.
 * Rotate the open side towards the footpath. Cloth, stock and rugs use
 * the same batches as the existing roof. */
export function bazaar(b: SceneBuilder, dye:string, kind:number) {
  const cloth = {mat:'cloth' as const,solid:false,bevel:0};
  const paint = {mat:'paint' as const,solid:false,bevel:0};
  const timber = {mat:'timber' as const,solid:false,bevel:0,tint:'#8e4c2c'};
  const palette = [dye,'#ecae3c','#3d836c','#a8492e','#ced2ba','#334669'];
  // A durrie on the ground, with a short border at the entrance.
  b.box(0,.4,-11,160,.6,144,{...cloth,tint:'#864032'});
  for(const z of [-76,52]) for(const v of [0,3,6]) {
    b.box(0,1,z+v,160,.16,2.4,{...cloth,tint:v===3?dye:sand});
  }
  // Suspended cotton lengths break up the view through the tent poles.
  for(let i=0;i<7;i++) {
    const x=23*(i-3),z=-87+Math.abs(x)*.21,h=70+12*Math.cos(2*i);
    const tint=palette[(i*5+kind)%6];
    b.box(x,5,z,24,h,1.5,{...cloth,tint});
    b.box(x-9,5,z+1,2,h,1.1,{...cloth,tint:sand});
    for(const y of [9,14]) b.box(x,y,z+1.4,20,1.7,1.3,{...cloth,tint:sand});
    b.box(x,4+h,z,25,3.2,3.4,timber);
  }
  for(const x of [-84,84]) b.box(x,1,-66,4,89,4,timber);
  b.box(0,1,-31,128,23,31,timber);
  b.box(0,23,-31,132,3,33,{...cloth,tint:palette[kind]});
  b.box(0,13,-15,130,9,1.5,{...cloth,tint:dye});
  if(kind===0 || kind===3) {
    for(let i=0;i<5;i++) {
      const x=i*24-48;
      for(let j=0;j<3+(i+kind)%3;j++) {
        b.box(x+1.6*Math.cos(j),26+j*5,-31,23,5,26,
          {...cloth,tint:palette[(i+kind+2*j)%6],yaw:Math.sin(i+j)*.08});
      }
    }
  } else {
    for(let i=0;i<5;i++) {
      const h=10+7*Math.cos(i*2);
      b.lathe(i*23-47,26,-30,[[4,0],[9,4],[10,h*.63+4],[6,h+6],[3,h+9],[5,h+10]],
        {...paint,tint:i%2?'#b76038':'#d99650',seg:8});
    }
  }
  // Clusters of marigolds strung between the open sides.
  for (const x of [-88,88]) for(let i=0;i<6;i++){
    b.cyl(x,66+i*5.5,90,3.6,4.4,5.4,{mat:'paint',tint:i%3?'#fcaf23':'#cc4525',seg:6,solid:false});
  }
}

export const MARQUEES = [
  [18,15,1.26],[27,14,.88],[7,28,1.1],[-19,28,.89],[-33,15,1.3],[-24,-8,.92],
  [24,-24,1.06],[-36,-5,1.15],[4,-48,.91],[-34,38,1.4],[37,35,1.5],[47,18,.9],[42,-10,1.3],[-45,-14,1.1],
  // Keep the green shelter south of the camera on the cut to the wheel.
  [-9,29,1.04],[0,24,.9],[16,32,1.03],[-17,36,1.11],[-29,-32,.93],[27,26,1.09],
] as const;

/** A fringe of safeda and spreading trees at the limits of the fair.
 * Leave both the road in and the gap towards the vaid open. */
export function shadeTrees(b:SceneBuilder) {
  for(let i=0;i<61;i++){
    const a=i*2*Math.PI/61;
    if(Math.cos(a)>.91 || Math.sin(5*a)>.68) continue;
    const r=50+7*Math.cos(i*6.9);
    const x=Math.sin(a)*r*41, z=Math.cos(a)*r*36;
    const n=i%8, species=n<3?'safeda':n<6?'tahli':'kikar';
    b.place(n<3?'tree-pine':'tree-oak',x,b.heightAt(x,z)-3,z,i*.144,1.11+.23*Math.sin(i*5.7),{species, tint:(i*7%12)/12});
  }
}
