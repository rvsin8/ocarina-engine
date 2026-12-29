import type { SceneBuilder } from '../scenes/builder';
import { PLACE, world } from './geo';

// The plinth and iron column keep their original ten-sided collision
// hull. The lip of the spout faces the pot, the lever faces the path.
const p=PLACE.home.plot;
export const PUMP_ACTION='Pump', PUMP_PERIOD=26;
export const PUMP={
  ...world(p.e+4.9,p.n-p.w/2+2), yaw:Math.atan2(26,22),
  yoke:43, pin:-4.65, handle:29.2, lip:17, water:16.5,
};
const hardware={mat:'paint' as const, tint:'#416d65', solid:false as const, seg:14};
const trim={...hardware,tint:'#9e9474'};
const nut={...hardware,tint:'#705f4e',seg:6};

/** A short hardwood crosspiece where the red enamel has worn through. */
export function pumpLever(b:SceneBuilder,angle=0) {
  const {handle}=PUMP;
  const z=(l:number)=>-Math.cos(angle)*l, y=(l:number)=>Math.sin(angle)*l;
  b.box(0,y(13)-.96,z(13),2.44,1.92,31,{...hardware,tint:'#784932',bevel:.41,pitch:angle});
  b.box(0,y(24)-1.02,z(24),2.59,2.04,2.2,{...trim,pitch:angle,bevel:.31});
  b.cyl(0,y(handle)-7.5,z(handle),.89,.89,15,{...hardware,roll:Math.PI/2,tint:'#bb8050'});
  for(const s of [-1,1]) b.cyl(7.22*s,y(handle)-.26,z(handle),1.04,1.04,.52,{...trim,roll:Math.PI/2});
}

export function handpump(b:SceneBuilder,morning:boolean) {
  const {x,z,yaw,yoke,pin,lip}=PUMP;
  b.at(x,0,z,Math.PI*.75,()=>{
    b.cyl(0,0,0,34,34,3,{mat:'plaster',tint:'#ae9980',seg:20,solid:false});
    b.lathe(0,3,0,[[5,0],[4,4],[4,34],[6,36],[6,44],[3,48]],
      {...hardware,seg:10,solid:{mat:'metal'}});
  });
  b.at(x,0,z,yaw,()=>{
    // Flange, four bolt heads, stepped foot and bright edges on the casting.
    b.lathe(0,3,0,[[8.2,0],[8.2,1.1],[7.8,1.5],[5.1,1.65],[4.25,6]],hardware);
    for(const s of [-1,1]) for(const t of [-1,1]) b.cyl(s*4.53,4.4,t*4.53,.78,.72,.92,nut);
    for(const h of [8,31,36]) b.cyl(0,h,0,4.27,4.32,.77,h===8?hardware:trim);
    b.cyl(0,46.3,0,6.21,6.09,.91,trim);
    b.cyl(0,51,0,3.1,2.22,.78,nut);
    for (const s of [-1,1]) {
      b.box(s*2.1,40,pin,1.45,6,5.45,{...hardware,bevel:.65});
      b.cyl(s*3.4,yoke-.88,pin,1.27,1.27,1.76,{...nut,roll:Math.PI/2});
    }
    // Outlet, reinforced collar and turned down mouth.
    b.cyl(0,27.7,10,2.24,2.05,15,{...hardware,pitch:Math.PI/2+.09});
    b.cyl(0,34.06,5.06,2.78,2.74,2.74,{...hardware,pitch:Math.PI/2});
    b.lathe(0,29.7,lip,[[2.28,0],[2.24,1.08],[1.91,1.31],[2.12,5.22],[1.7,6.59],[.3,6.81]],hardware);
    b.cyl(0,29.64,lip,1.68,1.68,.16,{...nut,tint:'#332b26'});
    if(!morning) {
      b.at(0,yoke,pin,0,()=>pumpLever(b,-.29));
      return;
    }
    // Old copper ghara. A turned-in rim leaves the water visible.
    b.cyl(0,3.06,lip,7.8,7.9,.09,{mat:'plaster',tint:'#5b4538',seg:20,solid:false});
    b.lathe(0,3.16,lip,[[4.75,0],[7.65,1.87],[8.62,5.55],[8.06,8.61],[6.6,10.4],[4.22,11.71],[4.27,13.4],
      [5.51,13.94],[5.59,14.47],[4.55,14.53],[3.91,13.64],[3.79,12.93]],{...hardware,tint:'#c47d42',seg:20});
    b.cyl(0,16.29,lip,4.69,5.63,.98,{...trim,tint:'#f6c17b',seg:20,open:true});
    b.cyl(0,16.3,lip,4.11,4.11,.2,{...hardware,tint:'#638484',seg:20});
  });
}
