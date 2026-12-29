import { clamp, type Vec3 } from '@engine/core/math';
import type { Framing, Part } from './conversation';
import type { Line } from '@gameplay/interactions/dialogue';

export interface Seat {
  point: Vec3;
  yaw: number;
  book: boolean;
  cloth?: {origin:Vec3; yaw:number};
}

// First the four of them share the charpai, then the grown children return
// to the same two places. The post is behind the south rail. Keep all feet
// over the opposite rail and leave a small gap between shoulders.
const front = Math.PI+.1;
const marks = [
  ['cast/bebe', -24.2, 5.3, -.12],
  ['cast/papa-young', -8.6, 8.1, -.02],
  ['cast/sis-girl', 8.1, 4.8, .04],
  ['cast/bapu', 24.1, 7.3, .10]
] as const;
const place = (p:Vec3, across:number, ahead:number, up:number, a=front) => ({
  x:p.x + across*Math.cos(a) + ahead*Math.sin(a),
  y:p.y + up,
  z:p.z - across*Math.sin(a) + ahead*Math.cos(a),
});

type Player = { id:number; model:string };
/** A cut over a stretch of time. Only the character views move to these
 * marks. Never repurpose the player or the folk's collision transforms. */
export function onVerandah(centre:Vec3, cast:Player[], parts:Map<number,Part>,
    line:Line, reading:boolean, age:number, elapsed:number, aspect:number, inBook:boolean, calm:boolean): Framing | null {
  const people = reading ? [
    ['cast/orange-turban-elder', -10.1, 7.6, .30],
    ['cast/sis-elder', 10.4, 5.4, -.32]
  ] as const : marks;
  const row=people.map(([model])=>cast.find(m=>m.model===model));
  if(row.some(m=>!m)) return null;
  const close=reading && !calm && line.focus==='reading' && age>.83;
  people.forEach(([model,x,z,turn],i)=>{
    const m=row[i]!, speaking=!!line.who && model==='cast/'+line.face;
    const book=reading && i===0;
    const seat:Seat={point:place(centre,x,z,0),yaw:front+turn,book};
    if(book || model==='cast/papa-young') seat.cloth={origin:centre,yaw:front};
    const down=close || inBook || reading && !speaking;
    const partner=row[i^1]!;
    const pause=.5+.5*Math.cos(2.24*age+.86*i);
    const watch=reading ? inBook || close ? 0 : speaking ? .85+.15*pause : .55*pause : 0;
    parts.set(m.id,{
      actor:m.id, partner:partner.id, seat, seated:true,
      yaw:seat.yaw+(reading ? (i===0 ? 1 : -1)*(.09+.56*watch) : [.28,.035,-.14,-.26][i]),
      pitch:reading ? (down ? .45-.41*watch : .04+.28*(1-watch)) : [.16,.32,.18,.21][i],
      speaking, greeting:false, hands:false, cap:false, phone:false,
      mood:speaking && line.mood==='glad'?1:!reading || line.mood==='sad'?2:0,
      age,elapsed,words:speaking ? line.text : '',
    });
  });
  if(close) {
    // Over Papa's right shoulder. The page faces him. Show the binding,
    // his thumbs and the blue ticket that has kept his place for years.
    const seat=parts.get(row[0]!.id)!.seat!;
    const centre=place(seat.point,0,11.7,23,seat.yaw);
    const d=aspect<1?1.94:1;
    const eye=place(centre,-15.2*d,-7.2*d,22.3*d,seat.yaw);
    return {eye,at:{...centre, y:centre.y-3.4*d},fov:38,roll:0};
  }
  // Leave the lower third to the two scripts. A phone sees the same row
  // from the end of the cot. No rack, shake or change of axis on a skip.
  const tall=aspect<1, span=reading ? Math.max(68,48/aspect) : Math.max(68,78/aspect);
  const fov=tall ? 39 : 34, distance=.5*span/Math.tan(fov*Math.PI/360);
  const a=front+(reading ? (tall?.35:.14) : (tall?.49:.14));
  const at=place(centre,0,12,44-clamp(span*.294,19,27));
  const eye=place(at,0,distance,reading ? 32 : 21,a);
  return {eye,at,roll:0,fov};
}

/** Profile of a woven khes. A shorter width is folded over the two
 * remaining seats. Each change in colour follows the same draped surface. */
export function coverlet(b:import('@world/scenes/builder').SceneBuilder, folded:boolean) {
  const half=folded ? 23 : 36;
  const navy=folded ? '#405566' : '#203750';
  const red=folded ? '#ae6149' : '#b3422a';
  const gold=folded ? '#dbb280' : '#ffc675';
  const body=folded ? '#396367' : '#21645e';
  // Position of each weft, height, angle of its normal, colour to next band.
  const rows:[number,number,number,string][]=[
    [7,22.8,.25,navy],[11,21.75,.12,body],[14,21.56,0,body],
    [17,21.44,.03,navy],[17.52,21.41,.07,body],[18.3,21.34,.1,gold],
    [18.57,21.30,.12,navy],[20.5,21.2,.16,navy],[22.7,20.78,.28,red],
    [24.5,19.74,.78,red],[25.35,18.5,1.12,gold],[25.48,18.1,1.24,navy],
    [25.62,17.32,1.39,body],[25.76,16.43,1.45,red],[25.82,16,1.52,navy],
    [25.9,13.50,1.6,gold],[25.83,13.11,1.67,red],[25.71,12.54,1.7,navy],
    [25.52,11.31,1.7,navy],
  ];
  const at=(x:number,row:number,above=0)=>{
    const j=Math.floor(row), [z,y,a]=rows[j], [nz,ny,na]=rows[Math.min(j+1,rows.length-1)];
    const u=row-j, angle=a+(na-a)*u, up=Math.cos(angle), forward=Math.sin(angle);
    const fall=Math.max(0,Math.abs(x)-half+3.5);
    const wave=.22*Math.sin(.77*x+j*.063)+.18*Math.cos(1.41*x-.5*j)
      +.42*Math.cos(.38*x-.33)+.32*Math.sin(.13*x);
    const sag=wave*(.47+.74*forward)+above;
    return {
      p:{x:x-Math.sign(x)*fall*fall*.16,y:y+(ny-y)*u-.29*fall*fall+sag*up,
        z:z+(nz-z)*u+sag*forward+.58*Math.sin(.31*x)+Math.min(4,Math.max(0,(row-5)*.9))},
      n:{x:.15*Math.sin(.63*x)+Math.sign(x)*fall*.24,y:up,z:forward}
    };
  };
  for(let j=0;j<rows.length-1;j++) {
    const v=[],n=[],uv=[],tris=[];
    for(let i=-half;i<=half;i++) {
      const k=v.length;
      for (const y of [j,j+1]) {
        const q=at(i,y);
        v.push(q.p); n.push(q.n); uv.push([i/23,y/17]);
      }
      if(i!==half) tris.push([k,k+1,k+2],[k+1,k+3,k+2]);
    }
    b.poly('cloth',v,tris,{solid:false,tint:rows[j][3],uvs:uv,nrm:n});
  }
  for(let i=-half+4;i<half-2;i+=5) {
    // Diamonds over the knee. Keep their backing cloth visible between them.
    for(const [w,h,tint,raise] of [[2.11,1.15,gold,.19],[1.32,.65,red,.27]] as const){
      const points=[at(i-w,7,raise),at(i,7+h,raise),at(i+w,7,raise),at(i,7-h,raise)];
      b.poly('cloth',points.map(a=>a.p),[[0,1,2],[0,2,3]],{nrm:points.map(a=>a.n),solid:false,tint});
    }
  }
  for(let i=-half+1;i<half;i+=1.25){
    const {p}=at(i,rows.length-1);
    const h=1.31+.59*Math.sin(14*i);
    b.box(p.x,p.y-h+.16,p.z-.09,.36,h,.32,{mat:'cloth',tint:i%4<1?navy:gold,bevel:0,solid:false});
  }
}
