import type { SceneBuilder } from '../scenes/builder';
import { Rng } from '@engine/core/rng';
import { loft } from '../karwal/lived';

/** A remembered crossing, like the invented grid. The near end lands
 * behind the west fence. No part of it enters the streets or physics. */
export function waterfront(b:SceneBuilder, bank:number, north:number) {
  const was=b.region;
  b.region='@waterfront';
  const iron='#46536c', shade='#24283a', rim='#9a949f';
  const section={mat:'paint',tint:iron,bevel:0,solid:false} as const;
  const dot=(x:number,y:number,z:number,size=6,tint='#ffe7ac') =>
    b.box(x,y,z,size,size,size,{mat:'glow',tint,solid:false,bevel:0});
  // Work from the nearer of two towers, looking diagonally out over the tide.
  b.at(bank-1190,0,north+502,Math.atan2(-.66,-.75),()=>{
    const length=1770;
    const girder=(x:number,y:number,z:number,w:number,h:number,d:number,tint=iron)=>
      b.box(x,y,z,w,h,d,{...section,tint});
    const line=(x:number,y0:number,z0:number,y1:number,z1:number,r:number,c=iron) =>
      loft(b,'paint',[[[x,y0,z0],r,r],[[x,y1,z1],r,r]],c,{seg:4});
    for (const z of [0,length]) {
      girder(0,-5,z,208,53,126,shade);
      girder(0,45,z,217,9,134,rim);
      girder(0,51,z,185,36,110,shade);
      for(const x of [-68,68]) {
        girder(x,83,z,53,80,79);
        girder(x,161,z,30,340,53);
        for(const s of [-1,1]) girder(x+s*15,166,z,4,335,56,rim);
        for(let j=0;j<8;j++) girder(x,183+j*40,z,34,4,58,rim);
        girder(x,497,z,53,15,74,rim);
        girder(x,512,z,45,12,61);
        girder(x,524,z,26,9,36,shade);
        girder(x,532,z,3,24,3);
        dot(x,556,z,7,'#ff7435');
      }
      // Cross bracing visible through the open ironwork.
      for(const y of [237,321,405]) {
        girder(0,y,z,138,13,46,shade);
        for(const side of [-1,1]) b.box(0,y-2,z+side*11,9,124,8,{...section,roll:side*.89});
      }
      girder(0,489,z,157,18,54);
    }
    girder(0,151,length/2,151,24,length+2940,shade);
    for(const x of [-75,75]) {
      for(const y of [147,175]) girder(x,y,length/2,8,6,length+2940,rim);
      for(let j=-25;j<55;j++) {
        const z=j*59;
        line(x,154,z,175,z+29,2.8,iron);
        line(x,175,z+29,154,z+59,2.8,iron);
        if(j%2===0) { girder(x,180,z,2.5,22,2.5); dot(x,202,z,5.8); }
      }
      for(const [start,end,a,bend,height] of [
        [-1440,0,233,124,518],[0,length,518,285,518],[length,length+1440,518,124,233],
      ]) {
        const path=(t:number)=>a+(height-a)*t-4*bend*t*(1-t);
        const count=Math.round((end-start)/54);
        for(let i=0;i<count;i++) {
          const t=i/count,z=start+(end-start)*t,y=path(t);
          line(x,y,z,path((i+1)/count),start+(end-start)*(i+1)/count,5,iron);
          if(y>187) line(x,175,z,y,z,1.33,rim);
          if(i%2===0 && x<0) dot(x,y+4,z,6.5);
        }
      }
    }
  });
  // Thin waterfront warehouses and the irregular lights of their upper
  // floors interrupt the larger silhouettes across the river.
  const dice=new Rng(802);
  for(let j=-13;j<15;j++) {
    const z=north+j*167+dice.range(-12,12),x=bank-dice.range(2010,2100);
    const width=dice.range(116,174),h=dice.range(104,261)+(j===-4||j===9?153:0);
    b.box(x,-3,z,108,h,width,{...section,tint:dice.pick(['#343248','#343951','#3d3e57'])});
    b.box(x,h-4,z,116,7,width+6,{...section,tint:shade});
    if(j%3===0) {
      b.box(x,h,z,65,24,width*.72,section);
      b.cyl(x,h+23,z,17,17,37,{mat:'paint',tint:shade,seg:7,solid:false});
    }
    for(let y=30;y<h-25;y+=31) {
      for(let k=-2;k<=2;k++) if(dice.chance(.29))
        dot(x+54,y,z+k*width*.17,dice.range(7,12),dice.pick(['#ffd895','#ed9755','#b1c1eb']));
    }
    if(j%2===0) dot(x+95,22,z,13,'#ffe2ac');
  }
  // A low landing on piles, striped tide marker and two mooring posts.
  b.box(bank-134,18,north-224,280,10,79,{...section,tint:shade});
  for(const s of [-1,1]) for(const i of [0,1,2,3,4])
    b.cyl(bank-10-i*63,-8,north-224+30*s,6,6,45,{mat:'paint',tint:shade,solid:false,seg:8});
  for(let i=0;i<5;i++)
    b.cyl(bank-264,22+i*12,north-255,3,3,12,{mat:'paint',tint:i%2?rim:shade,solid:false,seg:8});
  dot(bank-264,82,north-255,9,'#ef763c');
  b.region=was;
}
