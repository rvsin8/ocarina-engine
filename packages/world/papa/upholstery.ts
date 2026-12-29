import type { SceneBuilder } from '../scenes/builder';
import { loft } from '../karwal/lived';

type XYZ = [number,number,number];
const brass = '#be9472', trim = '#a76849', seam = '#d49e75', leather = '#632f29', shadow = '#2a202f';
const cord = (b:SceneBuilder,points:XYZ[],r:number,tint:string,metal=false) =>
  loft(b,metal?'metal':'paint',points.map(p=>[p,r,r]),tint,{seg:7,shade:.1});
const curve=(n:number,fn:(j:number)=>XYZ) => Array.from({length:n+1},(_,j)=>fn(j/n));

/** Interior of the sedan. Forward is +z. The rear window slopes at the
 * same angle as the one seen from the street. The city beyond it is live. */
export function upholstery(b:SceneBuilder) {
  b.box(0,6,0,64,5,116,{mat:'cloth',tint:shadow});
  b.box(0,58,-3,61,3,84,{mat:'cloth',tint:'#67514b',uv:25});
  for (const z of [-32,-19,-6,7,20,33]) {
    b.box(0,57.55,z,56,.65,.39,{mat:'cloth',tint:'#85655b'});
  }
  // Warm Bakelite lamp, chrome lip, two screws.
  b.box(0,56.7,-6,8.3,1.5,4.9,{mat:'metal',tint:brass});
  b.box(0,56.26,-6,6,.8,3.9,{mat:'glow',tint:'#ffdda8'});
  for(const sign of [-1,1]) b.cyl(sign*3.58,56.5,-6,.2,.2,.45,{mat:'metal',tint:shadow,seg:8});
  b.box(0,11,-49,65,26,13,{mat:'cloth',tint:shadow});
  b.box(0,35.75,-46,66,2,23,{mat:'paint',tint:'#413134'});
  for(const j of [-1,1]) b.box(j*18,37.6,-47,9,.55,5.5,{mat:'cloth',tint:'#201e2a',uv:4});
  for(let j=0;j<9;j++) {
    const y=38.35+j*2.32,z=-55.5+j*2.04;
    b.box(0,y,z,59-j*.61,.069,.094,{mat:'metal',tint:'#876451',bevel:0});
  }
  for(const s of [-1,1]) {
    // Slanted pillars, window bead, sill, lock pin and half-wound handle.
    const x=s*30.3;
    b.box(x,10,-5,4,26.8,102,{mat:'cloth',tint:'#472930',uv:34});
    b.box(x,35.65,-6,4.75,2.4,97,{mat:'paint',tint:'#6e3931'});
    b.box(x,37.62,-6,4,.76,98,{mat:'paint',tint:'#d08c2d'});
    b.box(x,37.91,-6,1.5,.91,98,{mat:'paint',tint:shadow});
    b.box(x,37.6,-5,3.55,21.1,3.6,{mat:'cloth',tint:'#322731'});
    b.box(x,37.25,-43,5.65,22,12,{mat:'cloth',tint:'#503237',pitch:.37});
    b.box(x,37.7,35,4.3,23,5,{mat:'paint',tint:shadow,pitch:-.51});
    b.box(s*28.6,55,-3,3.8,6,82,{mat:'cloth',tint:'#544249'});
    for(const z of [-39,-21,-9,1,33]) {
      const rear=z<-30,front=z>32;
      cord(b,[[x*.96,38,z],[x*.94,56,z+(front?-10:rear?6:0)]],z===-21?.29:.51,brass,true);
    }
    cord(b,[[s*27.37,37.36,-55.6],[s*26,57.2,-38.25]],.92,shadow);
    for(const z of [-23,13]) {
      b.box(s*28.8,33.1,z,1.4,.28,34,{mat:'metal',tint:brass});
      b.box(s*28,27.8,z,3.35,2.2,14.75,{mat:'paint',tint:trim});
      b.box(s*27.9,31,z+1,1.09,2.1,7.7,{mat:'paint',tint:shadow});
      b.box(s*27.46,31.7,z+1,1,.76,5.2,{mat:'metal',tint:'#dfb78e'});
      b.cyl(s*29,37.3,z-11,.18,.18,2.9,{mat:'metal',tint:brass,seg:7});
      b.cyl(s*29,39.7,z-11,.35,.46,.68,{mat:'paint',tint:'#352836',seg:8});
      cord(b,[[s*28,56,z-4],[s*26.9,54.9,z-3.6],[s*26.9,54.9,z+3.6],[s*28,56,z+4]],.36,trim);
    }
  }
  // Split in front, a bench in the back. Rolled pleats flatten near the
  // middle. Each piping strip picks up one thin line of the dome light.
  for (const s of [-1,1]) for(const rear of [true,false]) {
    const x=s*13.65,z=rear?-35:-3;
    const w=rear?27.6:25.4,top=rear?39:36.5;
    b.box(x,12,z+9,w,7,22,{mat:'cloth',tint:leather,bevel:2,uv:14});
    b.box(x,14,z,w,top-14,5.9,{mat:'cloth',tint:leather,bevel:1.6,uv:24,pitch:-.12});
    for(let i=-3;i<=3;i++) b.box(x+i*3.12,20,z+2.82,3.09,top-22,1.12,
      {mat:'cloth',tint:i%2?'#743a32':'#854636',bevel:.43,pitch:-.12,uv:11});
    for(const a of [-1,1]) {
      const e=x+a*(w*.5-1.83);
      b.box(e,19,z+2.16,3.64,top-19,3.68,{mat:'paint',tint:leather,bevel:1.1,pitch:-.12});
      cord(b,[[e,21,z+4.79],[e,top-2,z+3],[e-a,top-.64,z+2.05]],.18,trim);
    }
    const half=w*.5-1.6;
    for(const side of [-1,1]) cord(b,[[x-half,top-1,z-1.3+side*1.61],[x-half+.87,top-.39,z-1.3+side*1.58],
      [x+half-.87,top-.39,z-1.3+side*1.58],[x+half,top-1,z-1.3+side*1.61]],.16,trim);
    if(!rear) {
      for (const a of [-1,1]) b.cyl(x+a*3.42,top-1,z-1,.37,.37,4.5,{mat:'metal',tint:'#d9c3af',seg:9});
      b.box(x,top+1.34,z-1.05,15.3,7.1,5.3,{mat:'cloth',tint:leather,bevel:1.6,pitch:-.13,uv:17});
      for(const a of [-1,1]) cord(b,[[x-6.85,top+6,z-1+a*1.84],[x,top+6.16,z-1+a*2.04],
        [x+6.85,top+6,z-1+a*1.84]],.13,trim);
      for(let i=-8;i<=8;i++) b.box(x+i*.7,top+5.96,z+.98,.41,.083,.15,{mat:'paint',tint:seam,bevel:0});
    }
  }
  // Thin two-spoke wheel. The two hand targets share this centre.
  b.box(0,17,36,63,21,10,{mat:'paint',tint:shadow,bevel:2});
  const rim=(j:number):XYZ=>{
    const a=2*Math.PI*j;
    return [13.5+6.8*Math.cos(a),33.6+6.38*Math.sin(a),20+2.35*Math.sin(a)];
  };
  cord(b,curve(40,rim),.72,'#271f25');
  cord(b,[[13.5,33.6,20],[13.5,29,35]],1.49,shadow);
  for(const j of [0,.5]) cord(b,[[13.5,32,20],rim(j)],.71,brass,true);
  b.box(13.5,31.3,19.7,5.2,3.7,2.3,{mat:'paint',tint:'#472c29',pitch:.34});
}

/** The father's arm supports the fold underneath the wool. A knitted cap
 * and a sliver of cheek face his chest, out of the draught at the door. */
export function bundle(b:SceneBuilder) {
  const wool='#dd9958', cap='#efe2bd', piping='#f4cd83';
  loft(b,'cloth',[
    [[-9,-2.1,0],1.8,1.2],[[-8,-1.81,0],2.89,2.25],[[-5,-.94,0],3.2,2.75],
    [[-.4,.26,0],3.75,3.31],[[3.8,1,0],3.76,3.59],[[6,1.65,0],3.43,3.06],
    [[7.1,1.9,0],2.7,2.5],[[7.6,2,0],1.9,1.8]
  ],wool,{seg:18});
  for(const dx of [-4,0,2.35]) {
    const r=dx===-4?3.19:3.72;
    cord(b,curve(21,j=>{
      const a=(j-.52)*Math.PI*1.36;
      return [dx+1.7*Math.sin(a),r*.85*Math.cos(a)+.24*dx+.64,r*Math.sin(a)];
    }),.23,piping);
  }
  b.lathe(5.55,1.97,-.55,[[1.5,0],[2.44,1.12],[2.76,2.27],[2.4,3.64],[1,4.22]],
    {mat:'paint',tint:'#bc7357',seg:16});
  b.lathe(6.39,2.68,.04,[[2.76,0],[2.99,.65],[2.9,1.94],[2.48,2.98],[1.7,3.61],[.76,3.97],[.3,4.17]],
    {mat:'cloth',tint:cap,seg:18,uv:5});
  b.lathe(6.39,2.59,.04,[[2.73,0],[3.17,.33],[3.16,1.18],[2.89,1.41]],
    {mat:'cloth',tint:'#e6ba79',seg:18,uv:4});
  // Raised ribs spiral very slightly into a soft tuft.
  for(let i=0;i<25;i++) {
    const a=i*Math.PI*2/25;
    const stitch=(y:number,r:number,q:number):XYZ=>[6.39+r*Math.cos(a+q),y,.04+r*Math.sin(a+q)];
    cord(b,[stitch(3.84,2.98,0),stitch(4.64,2.9,.06),stitch(5.65,2.48,.09),
      stitch(6.27,1.72,.14),stitch(6.72,.72,.18)],.064,i%2?'#f0ddbd':'#efd8ad');
    cord(b,[stitch(2.86,3.18,0),stitch(3.8,3.17,0)],.075,'#eec383');
  }
  b.lathe(6.32,6.28,.04,[[.7,0],[1,.45],[.88,1.14],[.2,1.7]],{mat:'cloth',tint:cap,seg:12});
}

export function address(b:SceneBuilder) {
  b.box(0,-2.53,0,7.2,5.08,.1,{mat:'cloth',tint:'#feebc4',bevel:.035,uv:9});
  b.box(0,-.10,0,7.14,.08,.133,{mat:'paint',tint:'#c2ac91',bevel:0});
  // Pen strokes on either side of a fold. Do not give a fictional family
  // a real street address. The dialogue supplies the daughter's words.
  for(let row=0;row<5;row++) {
    const len=[36,28,17,33,26][row];
    for(let i=0;i<len;i++) {
      if((i+row)%8===6) continue;
      const y=1.62-row*.48-(row>2?.65:0);
      const x=-2.84+i*.151;
      const tip=y+.14+.11*Math.sin(i*1.93+row)+.043*Math.cos(i*.46);
      const foot=y-.06+.046*Math.sin(i+.81*row);
      const p=(u:number,v:number)=>({x:x+u,y:v,z:.061});
      b.poly('paint',[p(0,foot),p(.052,foot-.025),p(.101,tip),p(.059,tip+.03),
        p(.152,foot+.063),p(.14,foot+.01)],[[0,1,2],[0,2,3],[1,5,4],[1,4,2]],
        {solid:false,tint:row>2?'#74453e':'#4f4356'});
    }
  }
}
