import { Rng } from '@engine/core/rng';
import type { SceneBuilder } from '../scenes/builder';
import { CANAL, EDGE, M, inside, lane, toLine, world, type EN } from './geo';

/** A small diesel tubewell. The clay collector fills from a bent iron pipe.
 * Everything shares the ordinary masonry, timber and iron draws. */
function tubewell(b:SceneBuilder) {
  const beam = {mat:'timber' as const,tint:'#725138',bevel:0,solid:false};
  const brick = {mat:'brick' as const,tint:'#b57e61',bevel:0,solid:false,uv:58};
  const metal = {mat:'metal' as const,tint:'#68746a',solid:false,seg:10};
  b.box(0,-9,0,146,18,104,brick);
  b.box(0,8,-39,126,82,10,brick);
  b.box(-58,8,0,10,79,79,brick);
  b.box(-20,8,-31,75,76,9,{...brick,mat:'plaster',tint:'#c4a076'});
  for(const x of [-58,58]) b.box(x,7,39,6,79,6,beam);
  for(const z of [-38,38]) b.box(0,80,z,158,7,6,beam);
  for(let x=-78;x<79;x+=13) b.box(x,83,0,4,5,117,beam);
  for(let x=-80;x<80;x+=10) {
    const z=2.1*Math.sin(x);
    b.box(x,88,z,10.2,2.4,121,{...metal,tint:x%30?'#788982':'#865747',bevel:0});
    b.box(x-5,90,z,2.6,1.25,121,{...metal,bevel:0});
  }
  b.box(1,9,1,45,24,31,{mat:'paint',tint:'#32685b',bevel:2,solid:false});
  b.cyl(17,13,22,14,14,6,{...metal,pitch:Math.PI/2,seg:15});
  b.cyl(17,21,26,4.5,4.5,6,{...metal,pitch:Math.PI/2});
  b.cyl(-9,29,-3,3,2.2,91,metal);
  b.cyl(-9,105,-3,4,4,17,metal);
  b.cyl(52,5,-7,4,4,49,metal);
  b.cyl(83,20,-7,4,4,64,{...metal,roll:Math.PI/2});
  b.cyl(113,40,-7,4.3,4.3,14,metal);
  for(const s of [-1,1]){
    b.box(111,0,-8+s*23,63,23,6,brick);
    b.box(111+s*29,0,-8,5,23,46,brick);
  }
  b.box(111,17,-8,56,2,40,{mat:'paint',tint:'#487673',solid:false});
}

/** Rows of safeda among the square holdings. Keep the survey, the crossing
 * and every story clearing open. These are dressing, with an independent
 * generator so the next household still gets the same props. */
export function windbreaks(b:SceneBuilder, height:(e:number,n:number)=>number,
                          keep: [number,number,number][], unit:EN) {
  const r=new Rng(1642);
  const clear=(e:number,n:number)=>{
    if(inside(e,n,EDGE) || keep.some(([x,z,d])=>Math.hypot(e-x,n-z)<d+4)) return false;
    if(toLine(e,n,CANAL).d<16) return false;
    return lane(e,n,['tertiary','lane','galli','path']).d>4.25;
  };
  function plant(e:number,n:number,species:string,s:number) {
    if(!clear(e,n)) return;
    const a=world(e,n);
    const k=species==='safeda'?'tree-pine':species==='kikar'?'tree-birch':'tree-oak';
    b.place(k,a.x,height(e,n)-2.5,a.z,r.range(0,6.27),s,{species,sy:s*r.range(.91,1.15),tint:r.next()});
  }
  for(let i=-5;i<=10;i++) for(let j=-5;j<=10;j++) {
    if (r.next()<.70) continue;
    const e=i*unit[0],n=(j+r.range(.14,.58))*unit[1];
    const count=r.int(2,6), kind=r.pick(['safeda','tahli','kikar','neem']);
    for(let l=0;l<count;l++) plant(e+r.range(-.85,.85),n+5.7*l,kind,r.range(.78,1.13));
  }
  for (const [e,n,yaw] of [[90,136,-1.22],[-237,-113,1.05],[181,196,-.2],[345,305,2.8],[519,405,1.7],[623,550,-1.1]]) {
    if(!clear(e,n)) continue;
    b.repeat('k-tubewell',tubewell,e*M,height(e,n),-n*M,yaw,1,{near:true,far:4750});
    plant(e-.7,n-4.5,'tahli',1.15);
    plant(e+3.6,n-2.8,'neem',.82);
  }
  // Short, irregular stands either side of the two long traversals.
  for(const [e,n,count] of [[70,158,4],[103,141,5],[-225,-110,4],[-191,-92,3],[-223,-86,3]]) {
    for (let i=0;i<count;i++) plant(e+i*4.8,n+r.range(-.8,.8),i===count-1?'kikar':'safeda',r.range(.85,1.12));
  }
}
