import type { Mat, SceneBuilder } from '../scenes/builder';

/** Frame is local to the gate. Positive z faces the lane. The lintel,
 * piers, wall and seat are the existing solids. All joinery is cosmetic. */
export function threshold(b:SceneBuilder, x:number, z:number, now:boolean) {
  const indigo = now ? '#397a77' : '#537267', inset = now ? '#215451' : '#3a584f';
  const edge = now ? '#7c9e8f' : '#a7a880', brass = '#be8848', wood = '#64402b';
  const panel = (x:number,y:number,z:number,w:number,h:number,d:number,tint:string,mat:Mat='paint',bevel=.24,roll=0) =>
    b.box(x,y,z,w,h,d,{mat,tint,bevel,uv:43,solid:false,roll});
  b.at(x,0,z,Math.PI/2,()=>{
    // Two leaves stand open against the inside walls. Neither spans the walkable passage.
    for (const s of [-1,1]) {
      const post = s*57.6;
      panel(post,1,5.4,20,94,2.2,indigo);
      panel(post,9,6.7,13.8,77,1.3,inset);
      panel(post,17,7.4,9.4,63,1,indigo);
      for (const y of [6,82,92]) panel(post,y,7.4,24,2.1,3,edge);
      for (const y of [22,74]) {
        panel(post,y,8.6,8,8,.8,edge,'paint',.2,.785);
        panel(post,y+1.4,9.3,5.2,5.2,.65,inset,'paint',.2,.785);
      }
      b.at(s*46,0,-4,s*1.62,()=>{
        panel(s*22,1,0,43,91,3,wood,'planks');
        for(let i=0;i<6;i++) panel(s*(4+i*7.2),3,1.8,6.9,88,1.1,i%2 ? indigo : inset);
        for(const y of [4,43,83]) {
          panel(22*s,y,2.9,44,5,2.5,indigo);
          // The approach along the lane looks at the backs of the leaves.
          // A broad rail and diagonal brace break up the dark silhouette.
          panel(22*s,y,-2.1,43,4.1,1.5,'#946344','timber');
          for(const i of [5,38]) panel(i*s,y+1,-3,1.9,1.91,.72,brass,'metal');
        }
        panel(22*s,23,-2.43,49,3.54,1.27,'#996d4e','timber',.04,s*.76);
        panel(22*s,63,-2.43,49,3.54,1.27,'#996d4e','timber',.04,-s*.76);
        panel(42.64*s,2,-.71,1.63,88,3.3,'#b38e5a','timber');
        for(const y of [13,52]) panel(22*s,y,2.8,28,26,.9,edge,'paint',.15);
        for(const y of [15,54]) panel(22*s,y,3.2,24,22,1.1,indigo);
        b.cyl(37*s,42,5,1.9,2.4,3,{mat:'gold',seg:10,pitch:Math.PI/2,tint:brass,solid:false});
      });
    }
    panel(0,93,-1,115,5.8,12,inset);
    panel(0,100,7,147,10.5,2,indigo);
    panel(0,110,8,158,3.8,16,edge);
    panel(0,113,6,164,2.4,24,'#c3a481','plaster');
    for(let i=-8;i<=8;i++) panel(i*8,102,8.4,5.7,5.7,.75,i%2 ? edge : '#d4ae75','paint',.15,.785);
    // A mended split, recognisable even after the wall has been rebuilt.
    for(const y of [36,47]) {
      panel(57.5,y,8.5,24,2.9,1.2,'#8d693c','metal',.16,-.06);
      for(const u of [-9,8]) panel(57+u,y+.65,9.3,1.65,1.65,.7,brass,'gold',.1);
    }
    // Lime wash ends at a lip of warm sandstone. A smaller cut in the
    // front brick receives the scratch. Keep the original step collider.
    const seat=122.4;
    panel(seat,16.6,19.8,113,1.4,30,'#b08962','tile',.32);
    panel(seat,13.8,33.9,109,1.7,1.25,'#7b432b','timber');
    panel(seat,2.2,34.1,31,11.7,.8,'#975639','paint');
    panel(seat,12.9,34.6,32,.48,.6,'#e5b989','tile',.08);
    for(const s of [-1,1]) {
      for (let i=0;i<4;i++) panel(seat+s*(19+i*9),4,34.05,8.5,8.6,.65,
        ['#975335','#813d2d','#b26846','#8b4a39'][i],'paint',.21);
    }
    b.cyl(seat,17.97,20,8.1,8.3,.12,{mat:'paint',tint:'#77503c',seg:20,solid:false});
    // One hinge was moved up. The old recess remains, with a stripe of chipped paint.
    if(now) {
      panel(57,33,8.9,12,1.6,.35,wood,'paint',.1,.085);
      panel(68,21,6.8,2.4,9,.46,'#ba9364','paint',.1,-.05);
    }
  });
}
