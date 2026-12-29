import type { Mat, SceneBuilder } from '../scenes/builder';
import { GRIP, PAN } from './stove';
import { loft } from '../karwal/lived';

type P = [number,number,number];
const v = (x:number,y:number,z:number)=>({x,y,z});

/** Above the laundry. Everything is drawn within the original prop bounds.
 * The envelope, wall phone, bed and stove remain the four things you can use.
 * A square of lit glass is repeated from the avenue outside. */
export function lodging(b: SceneBuilder) {
  const box = (mat:Mat,tint:string,x:number,y:number,z:number,w:number,h:number,d:number,bevel=0) =>
    b.box(x,y,z,w,h,d,{mat,tint,solid:false,bevel});
  const wood = (x:number,y:number,z:number,w:number,h:number,d:number,tint='#8b5332') =>
    box('timber',tint,x,y,z,w,h,d,.35);
  const rod = (a:P,c:P,r:number,tint:string,mat:Mat='paint') => loft(b,mat,[[a,r,r],[c,r,r]],tint,{seg:6});
  const cream='#ebe2c7', brass='#e0b469', navy='#263347', dark='#201e2a';
  for (const side of [-1,1]) {
    wood(side*149,0,0,2.4,8,250,'#61402e');
    wood(side*149,125,0,3.5,6,250,cream);
  }
  wood(0,125,-123,300,6,4,cream);
  // The underside of the ceiling is visible from the cutaway, and never
  // covers an elevated camera. A strip of floor continues under the viewer.
  b.poly('paint',[v(-150,132,-125),v(150,132,-125),v(150,132,125),v(-150,132,125)],
    [[0,1,2],[0,2,3]],{tint:'#ad9b89',solid:false});
  box('planks','#755237',0,-10,166,300,9.95,82);
  // The reverse angle from the stove sees a shadowed fourth wall. Its
  // back face remains open to the ordinary camera outside the flat.
  for(const [low,high,colour] of [[0,8,'#6b4638'],[8,126,'#968578'],[126,132,cream]] as const)
    b.poly('paint',[v(150,low,125),v(-150,low,125),v(-150,high,125),v(150,high,125)],
      [[0,1,2],[0,2,3]],{tint:colour,solid:false});

  // Frosted sash. Rows of tiny rooms across the street, a pair of figures
  // in the warm one and bare branches in front of the glass.
  box('glow','#445287',-52,50,-120.9,61,49,.7);
  for (const x of [-76,-59,-42,-25]) for(const y of [55,78]) {
    const lit = x===-42 && y===55;
    box('paint','#3b455f',x,y,-120.25,12,17,.6);
    box('glow',lit?'#fac47d':'#344780',x,y+1,-119.85,10,15,.4);
    box('timber','#22243b',x,y+10,-119.6,10,.55,.4);
  }
  for(const [x,h] of [[-44,5.5],[-40,3.3]]) {
    box('paint','#543c43',x,56,-119.42,2.4,h,.45,.2);
    b.cyl(x,56+h,-119.42,1.3,.98,2.3,{seg:7,mat:'paint',tint:'#4e3742',solid:false});
  }
  for(const [x,y,xx,yy] of [[-78,50,-68,70],[-68,70,-65,97],[-69,68,-81,85],[-67,84,-57,98],[-76,77,-82,79]])
    rod([x,y,-118.9],[xx,yy,-118.9],.52,navy);
  for(const x of [-82,-52,-22]) wood(x,49.4,-117.9,2.5,51,2.4,'#ddceb3');
  for(const y of [49,74,98]) wood(-52,y,-117.6,62.5,2.1,2.6,'#ddceb3');
  rod([-100,108,-114],[-4,108,-114],1.2,brass,'gold');
  for (const side of [-1,1]) for(let i=0;i<8;i++) {
    const x=-52+side*(25+i*2.5),z=-110+Math.cos(i*1.8)*1.5;
    loft(b,'cloth',[[[x,107,z],2.2,2],[[x+side*2,89,z-1],2.35,2],[[x+side*3,66,z],1.9,1.8],
      [[x+side,36+Math.sin(i),z+1],2.7,2.35]],i%3?'#635266':'#8e6c77',{seg:6});
    box('cloth','#bd8f63',x+side*3,64,z+1,4.4,2.4,3.4,.5);
  }
  for(let j=0;j<10;j++) box('paint','#959897',-69+4.8*j,7,-116.5,3.8,27,9,1);
  for(const y of [9,29]) box('metal','#c0b7a4',-47,y,-116,56,3,6,.6);
  // A folded quilt with a border from home. Woven diamonds echo the jumpers.
  for(let k=0;k<3;k++) {
    const x=-104+(.6-k*.35);
    box('cloth',k%2?'#ae4c39':'#304655',x,32.6+k*2,-4,70-k,2.5,25,.95);
  }
  for(const z of [-14,4]) box('cloth','#d79952',-104,39.12,z,67,.26,1.7);
  for(let i=0;i<7;i++) {
    const x=-132+i*9.3, z=-5;
    for(const [r,c] of [[4.45,'#db8446'],[2.45,'#f8d88b'],[1.1,'#324864']] as const) {
      const y=39.55-r*.055;
      b.poly('cloth',[v(x-r,y,z),v(x,y,z+r),v(x+r,y,z),v(x,y,z-r)],[[0,1,2],[0,2,3]],{tint:c,solid:false});
    }
  }
  wood(-104,20,-114,76,32,4,'#624438');
  for (const s of [-1,1]) {
    wood(-104+s*36,0,-114,4,57,5,'#785139');
    wood(-104+s*36,0,13,4,29,5,'#785139');
  }
  for(const x of [-122,-104,-86]) {
    box('cloth','#6e4237',x,2,16,17,15,1.8,1);
    box('gold',brass,x,10,17.6,3.8,2,1,.4);
  }
  // Airmail, an account book, one tumbler of tea. The original solid boxes
  // are preserved for the feet, with open space under the tabletop.
  b.boxCollider(56,0,46,74,30,50,'planks');
  b.boxCollider(56,0,84,26,17,24,'timber');
  wood(56,27,46,74,3,50);
  wood(56,21,46,69,6,46,'#73412d');
  wood(56,14.4,84,26,2.6,24);
  for (const x of [-1,1]) for(const z of [-1,1]) {
    wood(56+32*x,0,46+21*z,4,22,4);
    wood(56+10*x,0,84+9*z,3,15,3);
    if(z<0) wood(56,4,84+9*x,22,2.2,2.3);
  }
  box('cloth','#243953',50,30,46,22,2.5,16,.6);
  box('paint','#d6bc8f',50,30.7,46.4,21.8,1.1,16);
  box('cloth','#9d382b',49,30,46,1.65,2.78,16.4,.15);
  b.at(76,30,42,-.18,()=>{
    box('paint','#f4e7cd',0,0,0,18,.45,12,.18);
    for(let j=0;j<9;j++) for(const s of [-1,1])
      box('paint',j%2?'#92312c':'#285181',-8+j*2,.47,s*5.45,1.6,.13,.8);
    box('paint','#c14539',6,.5,-3,2.6,.18,3.1);
    for(let j=0;j<3;j++) box('paint','#413131',-.6,.5,-1+j*1.3,8-j,.11,.27);
  });
  b.cyl(66,30,58,3,3.6,6.8,{mat:'metal',tint:cream,solid:false,seg:14});
  b.cyl(66,36.8,58,3.1,3.1,.1,{mat:'paint',tint:'#6d3920',solid:false,seg:14});
  rod([45,30.6,60],[58,30.6,55],.55,brass);
  // The same print the boy sees in Chapter 3, now on the other side
  // of the ocean. A narrow paper margin keeps the edge visible at night.
  b.at(57,30,27,-.25,()=>{
    wood(0,0,0,17,15,1.9,'#442b23');
    box('paint',cream,0,1,1,15,13,.35);
    b.poly('siblings',[v(-6.6,2,1.42),v(6.6,2,1.42),v(6.6,13.37,1.42),v(-6.6,13.37,1.42)],
      [[0,1,2],[0,2,3]],{solid:false,nrm:Array(4).fill(v(0,0,1)),uvs:[[0,0],[1,0],[1,1],[0,1]]});
    for(let i=0;i<5;i++) box('timber',navy,-7+i*3.5,0,-1.9,1.6,15,2.8,.16);
  });
  // One practical, positioned above the desk to pool light on the envelope.
  b.lathe(84,30,29,[[5.6,0],[5.6,1.3],[1,3],[.85,21],[3,24]],{mat:'gold',seg:14,solid:false});
  b.cyl(84,50,29,10.1,6.4,13.7,{mat:'glow',tint:'#ffbd75',solid:false,seg:18});
  for(const [y,r] of [[50,10.25],[63,6.8]]) b.cyl(84,y,29,r,r,1.1,{mat:'cloth',tint:'#8f5b37',solid:false,seg:18});
  b.light(82,51,30,'#ffb062',1.75,135);

  // A worn enamel kitchen, shelf, tea tin and one pot on a low flame.
  for (let i=0;i<4;i++){
    for (const y of [5,86]){
      const x=y===5 ? 52+26.8*i : 37+31.4*i, w=y===5?26:30.8;
      const z=y===5?-77.6:-101.4;
      box('paint','#746751',x,y,z,w,30,1,.15);
      box('paint','#b3b19e',x,y+.6,z+.6,w-1.2,28.8,1,.25);
      box('paint','#c7c4ac',x,y+3,z+1.2,w-5.8,24,.6,.25);
      box('metal',brass,x+(i%2?-10:10),y===5?25:90,z+2.5,1.6,5.2,1.9,.42);
    }
  }
  box('paint','#556567',93,38,-99,112,3,45,.65);
  box('timber','#655043',84,80,-102,128,3.75,11,.4);
  box('glow','#e5b777',98,79,-102,66,.85,3,.26);
  for(let i=0;i<3;i++){
    const x=46+12.6*i;
    b.cyl(x,41,-112,4.7,4.5,10+i,{mat:'paint',tint:['#d59f51','#b45538','#78a68c'][i],seg:10,solid:false});
    b.cyl(x,51+i,-112,5,5,2,{mat:'metal',tint:cream,seg:10,solid:false});
  }
  // The lid lies on the other burner. The short handle reaches back
  // toward the player's left hand. Do not change the counter collider.
  const {x,y,z,radius:r}=PAN;
  // Flame tips between blackened cast iron supports.
  b.cyl(x,43,z,8.25,8.34,.75,{mat:'metal',tint:dark,seg:24,solid:false});
  for(let i=0;i<32;i++){
    const a=i*Math.PI/16;
    if(i%8){
      b.cyl(x+8.33*Math.sin(a),43.4,z+8.33*Math.cos(a),.51,.83,.83,
        {mat:'glow',tint:'#3d8ce8',seg:5,open:true,solid:false});
    }else b.at(x,0,z,a,()=>box('paint',dark,0,43,9.8,1.59,1.16,7.17,.14));
  }
  // A lathe closes its first and last rings. Roll a continuous open lip
  // instead, so the greens and the tip of the spoon are visible from above.
  b.cyl(x,y,z,8.33,r-.25,1.6,{mat:'paint',tint:'#40635f',solid:false,seg:28});
  const rings = [
    [r-.29,1.41],[r-.12,1.56],[r-.1,2.09],[r,7.42],[r+.05,7.97],
    [r+.02,8.33],[r+.48,8.64],[r+.51,9.05],[r+.13,9.29],
    [r-.53,9.28],[r-.61,8.88],[r-.63,8.53],[r-.94,1.54],
  ];
  for (let j=0;j<rings.length-1;j++){
    const [a,h]=rings[j], [c,k]=rings[j+1];
    const points=[], norms=[], tris=[], uvs=[];
    const len=Math.hypot(k-h,c-a);
    for (let i=0;i<=28;i++) {
      const theta=i*Math.PI/14, dx=Math.cos(theta), dz=Math.sin(theta);
      for(const [w,u] of [rings[j],rings[j+1]]){
        points.push(v(x+w*dx,y+u,z+w*dz));
        norms.push(v((k-h)*dx/len,(a-c)/len,(k-h)*dz/len));
        uvs.push([i/28,u/45]);
      }
      const q=2*i;
      if(i<28) tris.push([q,q+1,q+2],[q+2,q+1,q+3]);
    }
    const tint=j===2||j===4?'#477475':j===11?'#385757':'#dfd2af';
    b.poly('paint',points,tris,{solid:false,tint,nrm:norms,uvs});
  }
  for(const i of [-1,1]) {
    const a=x+i*(x-GRIP.x);
    rod([x+i*8.7,y+6.6,z+4.6],[a-i*3,GRIP.y,GRIP.z-2.4],.69,brass);
    rod([a-i*3,GRIP.y,GRIP.z-2.4],[a+i*2.7,GRIP.y,GRIP.z+2.16],1.07,dark);
  }
  b.lathe(82,41,-89,[[.05,0],[10.9,0],[10.9,.8],[5.86,2.32],[.11,2.42]],{mat:'paint',tint:'#688d8d',solid:false,seg:22});
  b.cyl(82,43,-89,1.61,2.2,2.5,{mat:'timber',tint:dark,seg:12,solid:false});
  for(const [x,y] of [[68,63],[91,62]]) {
    rod([x,78,-111],[x,y,-111],1.5,'#533b29','timber');
    b.cyl(x,y-3,-111,7,8,4,{mat:'metal',pitch:Math.PI/2,tint:'#a29e9c',seg:16,solid:false});
  }
  box('cloth','#315961',50,23,-75,13,16,1.8,.5);
  for(const y of [25,27]) box('cloth',cream,50,y,-73.95,13,.7,.5);

  // Phone cord, dial, and the edge of a paper note under the wall set.
  box('paint','#352c30',144.4,49,0,6.5,32,21,1.8);
  for(const y of [59,70]) box('paint','#221c25',140,y,6,4.1,1.3,5,.35);
  b.cyl(140,63,-3,5.85,5.85,2.4,{mat:'paint',tint:'#baac8d',seg:18,roll:Math.PI/2,solid:false});
  for(let i=0;i<10;i++) {
    const a=i*Math.PI/5;
    box('paint',dark,138.53,63.45+Math.cos(a)*4.3,-3+Math.sin(a)*4.3,1,1.4,1.4,.25);
  }
  box('paint',cream,149.3,58,18,.7,11,10);
  for(let i=0;i<3;i++) box('paint','#846456',148.8,61+i*2,18,.35,.48,6);
}
