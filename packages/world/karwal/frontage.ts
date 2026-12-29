import type { SceneBuilder } from '../scenes/builder';
import { Rng } from '@engine/core/rng';
import { loft } from './lived';

type Place = (x:number,y:number,z:number) => void;
const shade = '#443029', teak = '#895739', ochre = '#c08a53', wash = '#dbbd89', jade = '#336360';
// Most of the mouldings are laid flush to another piece. Omit the
// hidden backs and sides of flush trim. The projecting sills retain depth.
function plank(b:SceneBuilder,x:number,y:number,z:number,w:number,h:number,d:number,tint:string,roll=0) {
  if(d>2.55) return b.box(x,y,z,w,h,d,{mat:'paint',tint,roll,solid:false,bevel:0});
  const c=Math.cos(roll),s=Math.sin(roll);
  const corners=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>({
    x:x+.5*(c*w*i-s*h*j), y:y+.5*(h+s*w*i+c*h*j), z:z+d*.5
  }));
  b.poly('paint',corners,[[0,1,2],[0,2,3]],{tint,solid:false});
}
function band(b:SceneBuilder,w:number,d:number,y:number,h:number,tint:string) {
  const corners=[[-1,-1],[-1,1],[1,1],[1,-1]].flatMap(([i,j])=>
    [y,y+h].map(y=>({x:i*w*.5,y,z:j*d*.5})));
  b.poly('paint',corners,[0,2,4,6].flatMap(i=>[[i,(i+2)%8,i+1],[i+1,(i+2)%8,(i+3)%8]]),{tint,solid:false});
}

/** A wall pocket, set below its own little chajja. This is one instanced
 * mesh, including the grille, edge of the shutters and chipped lime surround. */
function recess(b:SceneBuilder) {
  plank(b,0,-2,.4,44,46,1.5,'#b49068');
  plank(b,0,0,1.8,39,42,2,teak);
  plank(b,0,2.1,3,34,37,.8,'#302526');
  for (const s of [-1,1]) {
    plank(b,s*16.8,2,3.8,3,36,1.2,jade);
    plank(b,s*22,32,6,2.4,12,2.6,teak,s*.18);
  }
  for (let i=-2;i<=2;i++) plank(b,i*5.5,5,3.8,.95,31,1.1,'#79543c');
  for (const y of [5,18,34]) plank(b,0,y,4.2,33,1.7,1.75,teak);
  plank(b,0,-1,5.8,48,4,12,ochre);
  plank(b,0,41,7,52,2.8,15,shade);
  plank(b,0,43,7.4,55,2.4,16,wash);
}
function shutters(b:SceneBuilder) {
  for(const s of [-1,1]) {
    plank(b,s*18,0,3.7,4,41,4,teak);
    plank(b,s*17.5,2.5,5.8,1.1,35,1,ochre);
    plank(b,s*17,35,8,3,3.5,13,teak);
  }
  plank(b,0,-3,6,45,4,12,ochre);
  plank(b,0,2,5.6,38,2.5,2,shade);
  plank(b,0,14,5.8,36,2,2,teak);
  plank(b,0,30,5.8,36,1.8,2,teak);
  plank(b,0,38,6,45,1.6,11,shade);
  // Cotton curtains lead into the shadow of the reveals.
  for(const s of [-1,1]) {
    plank(b,11.7*s,4,4.7,5.3,29,.5,'#b98054',-.035*s);
    plank(b,13*s,5,4.9,2.1,29,.5,'#dfa359');
  }
}
function jaali(b:SceneBuilder) {
  plank(b,0,0,.4,42,15,1.4,'#b28c66');
  plank(b,0,2,1.5,39,11,1.2,shade);
  for(let i=-3;i<=3;i++) {
    const x=i*5.4;
    plank(b,x,3,2.5,1.3,10.5,1.4,ochre,.46);
    plank(b,x,3,2.5,1.3,10.5,1.4,ochre,-.46);
  }
  plank(b,0,13,2.8,46,2.7,6.5,wash);
}
/** Brass studs, two hook hinges and a latch bolted into the moving leaf. */
function irons(b:SceneBuilder) {
  for (const sign of [-1,1]) {
    plank(b,sign*4,34,0,3.8,11,1.1,'#473932');
    for (const y of [34.5,43.3]) plank(b,sign*4,y,.64,1.4,1.3,.8,ochre);
    plank(b,sign*4,36,.95,1.3,6,1.5,'#dba761');
  }
  plank(b,0,27,.8,21,2.7,2.1,'#3c3430');
  plank(b,-2,27.8,2.3,18,1.1,1.2,'#b29672');
}
function pots(b:SceneBuilder) {
  for(const [x,scale] of [[-6,.74],[5,.94]]) {
    b.lathe(x,0,0,[[3.2*scale,0],[5.9*scale,9*scale],[6.4*scale,10*scale],[6.5*scale,11*scale],[5.4*scale,11*scale],[5.4*scale,10*scale],[0,10*scale]],
      {mat:'paint',tint:'#9f5439',seg:10,solid:false});
    for(let j=0;j<9;j++) {
      const a = 2.4*j, u = Math.cos(a)*6, v = Math.sin(a)*6;
      const y = scale*(16+2*(j%4));
      const tint=j%2?'#52663b':'#77813a';
      const a1={x,y:9*scale,z:0},a2={x:x+u*.72+v*.25,y:y-3,z:v*.72-u*.25};
      const a3={x:x+u,y,z:v},a4={x:x+u*.72-v*.25,y:y-3,z:v*.72+u*.25};
      b.poly('paint',[a1,a2,a3,a4],[[0,1,2],[0,2,3],[2,1,0],[3,2,0]],{tint,solid:false});
      if(j%2===0) b.cyl(x+u*.9,y-.5,v*.9,1.5,1.95,2,{mat:'paint',tint:j%4?'#e57b24':'#ffc13a',seg:6,solid:false});
    }
  }
}
// A woody climber trained along the parapet. Brass-coloured new growth
// catches the sun above the wall. Only a few of the winter tips have bracts.
// Keep the entire branch in a single double-sided, instanced material.
const climber = (flowers:boolean) => (b:SceneBuilder) => {
  const r = new Rng(flowers ? 815 : 747);
  type P = [number,number,number];
  const leaves = ['#697537','#8c913d','#969440','#536334','#475231','#798647'];
  const flush = ['#ac4541','#d37252','#a13949','#e78464'];
  function leaf([x,y,z]:P, angle:number, width:number, length:number, tint:string) {
    const dx = Math.cos(angle), dy = Math.sin(angle), tilt = r.range(-.66,.72);
    const point = (t:number, s:number, fold:number) => ({
      x:x+dx*t*length-dy*s*width, y:y+dy*t*length+dx*s*width,
      z:z+t*length*tilt + s*width*.32 + fold,
    });
    b.poly('cloth', [
      point(0,0,0),point(.39,-1,0),point(1,0,0),point(.41,1,0),point(.34,0,.93),
    ],[[0,1,4],[4,1,2],[4,2,3],[0,4,3]],{solid:false,tint});
  }
  for (let i=0;i<9;i++) {
    const side = i%2 ? -1 : 1;
    const reach = side*(8+i*6.9), fall = i<2 ? r.range(33,59) : r.range(8,36);
    const tip = i>4 ? 7 : 0;
    const bend = r.range(6,14), branch:[P,number,number][]=[];
    for (let j=0;j<=8;j++) {
      const t=j/8;
      const p:P = !j ? [0,-5,-6] : [
        reach*t + 3.1*Math.sin(i+7*t), 1 + Math.sin(t*4.1)*bend - fall*t*t + tip,
        -8 + 22*Math.min(1,t*3.3) + 4*Math.sin(5*t+i),
      ];
      const radius = .89-.65*t;
      branch.push([p,radius,radius]);
      if (!j) continue;
      const blooming = flowers && j>5 && r.chance(.25);
      const start = r.range(0,Math.PI*2);
      for (let k=0;k<(blooming ? 5 : 3);k++) {
        const col = blooming && k>1 ? r.pick(flush) : r.pick(leaves);
        const len = r.range(4.3,10.6)*(blooming ? .78 : 1);
        leaf(p,start+2.4*k,len*r.range(.27,.5),len,col);
      }
    }
    loft(b,'cloth',branch,'#68503a',{seg:4});
  }
};

// The mouth is also the starting point for the evening smoke in hearths.js.
function flue(b:SceneBuilder) {
  const clay = {mat:'paint',solid:false,bevel:0} as const;
  b.box(0,-2,0,21,13,21,{...clay,tint:'#91644e'});
  b.box(0,9,0,23,3,23,{...clay,tint:'#d2a270'});
  b.lathe(0,11,0,[[7.5,0],[6,7],[5.1,22],[6.2,23],[6.2,25],[5,26],[5,37],[6.1,38],[6.1,41]],
    {...clay,seg:8,tint:'#774e3b'});
  b.cyl(0,50,0,6.5,6.5,3,{...clay,seg:8,tint:'#342925'});
}

function spout(b:SceneBuilder) {
  for(let i=0;i<3;i++) plank(b,0,27*i,2.45,3.6,26.9,4.4,'#846d55');
  for(const y of [4,28,68,79]) plank(b,0,y,2.5,5,1.6,5.6,shade);
  plank(b,0,0,6,4.1,4.4,11,'#ad9273');
}

// The old brick screen is open to the sky. Its sloping stacks are
// individually capped. Small variations in height give the parapets a
// broken silhouette against the bright strip of sky over the fields.
function coping(b:SceneBuilder) {
  const pier=(x:number,y:number,w:number,h:number,d:number,tint:string,roll=0)=>
    b.box(x,y,0,w,h,d,{mat:'paint',tint,bevel:0,solid:false,roll});
  for(let j=-1;j<=1;j++) {
    const x=j*42, up=j===0 ? 4 : 0;
    pier(x,14.4+up,42,3.6,9.1,'#985a42');
    pier(x,17.7+up,43,2.1,11.5,wash);
    for(const a of [-12,-4,4,12]){
      pier(x+a,-.4,3.9,17+up,5.1,'#bc7955',(a+4)%16===0?.37:-.37);
    }
  }
  for(const x of [-63,-21,21,63]) {
    const h=Math.abs(x)===21?23.9:20.2;
    pier(x,-.5,9.4,h,10.4,'#b57b53');
    pier(x,h-1,12,2.7,12.5,'#d5b483');
  }
}

// A shallow clay pigeon shelter in the back corner of a terrace. Each
// dark opening has a lip for the birds. Keep it below nearby clotheslines.
function roost(b:SceneBuilder) {
  for(const x of [-23,23]) plank(b,x,-28,0,7,29,25,shade);
  plank(b,0,-2.4,0,68,3.2,34,teak);
  plank(b,0,-1,0,63,38,31,'#b67953');
  plank(b,0,34,1,69,3.8,37,'#754835');
  plank(b,0,37,2,70,2,38,'#e6c28c');
  for (const y of [4,20]){
    for (const x of [-21,-7,7,21]){
      plank(b,x,y,16.4,8,8.4,1.37,shade);
      plank(b,x,y+.21,17.13,6.6,7,.53,'#231a1e');
      plank(b,x,y+8.4,16.49,6.2,1.3,1.21,shade);
    }
    plank(b,0,y-1.9,18.1,63,2.3,8.3,'#996343');
  }
}

// A bundle of dry grass bound with two strips of dyed cloth. One
// end has flared from use. Rest it against the wall beside the window.
function broom(b:SceneBuilder) {
  const rng=new Rng(85);
  for(let i=-6;i<=6;i++){
    const lean=i*1.25;
    loft(b,'paint',[[[lean,.35,10+rng.range(-2,2)],.93,1.26],
      [[lean*.4+2,19,7.04],.75,1],[[lean*.22+5,36+rng.range(-1,1),3.2],.45,.64]],
      i%3?'#c09159':'#94623c',{seg:4});
  }
  for (const [x,y,z] of [[2.42,21,6.08],[4.12,29,4.26]]){
    b.cyl(x,y,z,4.2,3.8,2.73,{seg:8,mat:'paint',tint:'#8c3734',solid:false});
  }
}

const laundered = ['#7b9c92','#a04b3e','#cbac7b','#826355'];
// The four houses on the actual surveyed round, in walking order.
const hosts = [68,159,199,2];
export function frontage(b:SceneBuilder, id:number, W:number, D:number, h:number, yaw:number,
  now:boolean, gate?:{x:number;w:number;h:number}, windows:number[] = [], lohri=false) {
  const place = (name:string, make:(b:SceneBuilder)=>void, rotation=0, range=1150, scale=1):Place =>
    (x,y,z) => {
      const p = b.world(x,y,z);
      b.repeat('lane-'+name,make,p.x,p.y,p.z,rotation+yaw,scale,{near:true,far:range,shadow:false});
    };
  const Z = D/2, X = W/2;
  if (gate && D>130 && W>190 && (id%8===4 || id===205 || id===159)) {
    place('flue',flue,0,2580)(W*(gate.x>0 ? .23 : -.22),h,Z-27);
  }
  if (now && W>270) {
    // Leave the photograph landmarks and the broken entrance clear.
    if (id%8===1 || [30,68,132].includes(id))
      place('coping',coping,0,2760)(id%2 ? X-81 : 81-X,h+28.67,Z-4);
    if (D>180 && (id%19===0 || id===30 || id===205))
      place('roost',roost,0,2280)(id%2 ? X-63 : 63-X,h+28,Z-42);
  }
  // Leave the low mud roofline and the broken opening at the family gate clear.
  if (now && W>211 && (id%9===7 || [205,213,132,159].includes(id))) {
    const side = gate && gate.x>0 ? -1 : 1;
    const flowers = id===213 || id===159 || id%3===0;
    const p = b.world(side*(X-65),h+29,Z);
    b.repeat(flowers ? 'lane-flowering' : 'lane-creeper',climber(flowers),
      p.x,p.y,p.z,yaw,.88+(id%5)*.062,{near:true,far:1660,shadow:true});
  }
  // A narrow section of the limewash was renewed every winter. The stepped
  // boundary and coping run round the corner and survive a reverse view.
  const tint = now ? laundered[id%4] : ['#aa7c53','#b2895c','#936043'][id%3];
  const H = 17+id%5;
  band(b,W+2.7,D+2.7,14,H-14,tint);
  if(now) band(b,W+8.5,D+8.5,h-4,3.8,tint);
  for(const s of [-1,1]) {
    // One small opening high in a blank side wall. Leave party walls alone.
    if (D>122 && (id+s+3)%3) place('j',jaali,s*Math.PI/2,1250)(s*X,h-38,s*D*.23);
    if (D>200 && (id+s+3)%3!==1) place('r',recess,s*Math.PI/2)(s*X,34,-s*D*.2);
  }
  if (W>145) place('r',recess,Math.PI)(W*.19,33,-Z);
  if (W>225) place('j',jaali,Math.PI)(-W*.25,h-39,-Z);
  if (!gate) {
    if (W>130) place('j',jaali)(0,h-38,Z);
    if (W>249) place('r',recess,0,1590)(W*(id%2?.29:-.29),32,Z);
    if (W>374 && id%6===0) place('r',recess,0,1590)(W*.29,32,Z);
    return;
  }
  for(const wx of windows) place('s',shutters)(wx,40,Z);
  const {x,w,h:gh}=gate;
  if (W>244 && (id%11===8 || id===159 || id===205 || id===213))
    place('broom',broom,0,919)((x>0?-1:1)*(X-22),.34,Z+4);
  place('i',irons)(x,0,Z+7);
  if(W>230) place('d',spout,0,950)((x<0?1:-1)*(X-8),18,Z);
  for (const s of [-1,1]) {
    const px=x+s*(w/2+3);
    plank(b,px,6,Z+4.6,2.3,gh-3,2.4,tint);
    plank(b,x+s*(w*.5-3),9,Z+6,1.9,gh-10,1.65,ochre);
    if (now || id%2) for(const y of [13,gh-12])
      plank(b,x+s*(w*.5-7),y,Z+6.5,11,1.9,1.4,shade);
  }
  plank(b,x,gh+3,Z+6,w+12,2.6,13,shade);
  plank(b,x,gh+5,Z+6,w+21,3.5,19,tint);
  const k = hosts.indexOf(id);
  if (k>=0 && now) {
    const room = x>0 ? -1:1;
    // A row of warm glass at the top and a narrow leak under each door.
    // At the fifth house only the dark timber should interrupt this rhythm.
    if (lohri) {
      const base = k===2 ? 59 : gh-12;
      const candle=['#ffdfab','#ffd7a8','#ffbd76','#ffe5ae'][k];
      const lit = (u:number,y:number,w:number,h:number)=>{
        b.box(u,y,Z+7.6,w,h,1,{mat:'glow',tint:candle,solid:false,bevel:0});
      };
      for(const s of [-1,1]){
        const centre=x+s*w/4, width=w*.5-10;
        plank(b,centre,base-1,Z+6.8,width+3,10,1.4,shade);
        lit(centre,base,width,7);
        for(const d of [-1,0,1]) plank(b,centre+d*width*.28,base,Z+8.4,1.15,7,.46,shade);
        lit(centre,5.25,width+4,1.1);
      }
      b.light(x,base,Z+31,'#ffb260',1.54,233);
    }
    // A patched iron strap, marigolds, the sweet shop's scalloped sunshade,
    // and a deep blue hand-painted frame distinguish the stops.
    if(k===0) {
      for(let i=0;i<3;i++) plank(b,x+room*w*.3,12+i*9,Z+7,19,2.7,1.7,'#b58456',.16);
    } else if (k===1) {
      for(let i=0;i<3;i++) place('pots',pots)(x+room*(w*.5+20+24*i),0,Z+12);
    } else if (k===2) {
      for(let i=-6;i<=6;i++) {
        const c=i%2?'#b54832':'#deb579';
        b.box(x+i*9,79,Z+22,9.2,1.4,43,{mat:'paint',tint:c,pitch:.20,solid:false,bevel:0});
        plank(b,x+i*9,69,Z+42,9,7,1,c);
      }
    } else {
      for (const s of [-1,1]) {
        plank(b,x+s*(w/2+6),1,Z+6,6,gh,2,'#324e75');
        for (let i=0;i<6;i++) plank(b,x+s*(w/2+6),10+i*12,Z+7.5,3,3,.7,wash,.785);
      }
    }
  } else if (id%4===1 && W>220) place('pots',pots,0,760)(x+(x>0?-1:1)*(w/2+21),0,Z+11);
}
