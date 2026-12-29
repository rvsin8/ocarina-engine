import { M, toLine, world, type EN } from '../karwal/geo';
import { ground, ribbon } from '../karwal/village';
import type { SceneBuilder } from '../scenes/builder';

/** The crop, the bank, the current and the blade share one local
 * frame. The path of this little branch furrow is part of the story. */
export const IRRIGATION:EN[]=[[-141,-92.6],[-170,-92.8],[-206,-93.2],[-210,-96.4],[-216,-106],[-236,-112]];
const [e,n]=IRRIGATION[3];
export const BANK={...world(e,n,ground(e,n)),yaw:Math.atan2(-.77,-.638)};
export const CUT_BANK='Cut the bank', DIG_PERIOD=28;

export function earthwork(b:SceneBuilder) {
  // The water runs inside the bed. Low clay ridges rise
  // above it on both sides and run back into the planted earth.
  ribbon(b,IRRIGATION,[[-.85,-.77],[-.59,4.63],[-.48,5.28],[-.33,.87],[.32,.87],
    [.49,5.54],[.62,4.75],[.84,-1]],'dirt','#93643d',{uv:47});
  ribbon(b,IRRIGATION,[[-.396,3.32],[-.31,1.07],[.31,1.07],[.396,3.32]],'dirt','#60432c',{uv:31});
  // Embed the broken clay along both shoulders of the dogleg. A single
  // straight row would cross the stream or float above the lower field.
  const ochres=['#855335','#ae784a','#83502f','#99613b','#6f492e'];
  for(let i=0;i<57;i++){
    const [u,v]=IRRIGATION[i%2?2:4], d=Math.hypot(u-e,v-n);
    const run=.08+2.64*Math.abs(Math.sin(i*2.85));
    const off=(i%5<2?1:-1)*(.513+.062*Math.cos(i*1.43));
    const x=e+((u-e)*run-(v-n)*off)/d, z=n+((v-n)*run+(u-e)*off)/d;
    const a=1.47+.89*Math.cos(i*1.8), h=3.72+.83*Math.cos(i*2.5);
    b.cyl(x*M,ground(x,z)+3.36,-z*M,a*1.63,a*.6,h,{mat:'dirt',tint:ochres[i%5],
      seg:5,pitch:.13*Math.cos(i),roll:.22*Math.sin(i),solid:false});
  }
  const grass=b.grass;
  if(!grass) return;
  const planted=grass.mask;
  grass.mask=(x,z)=>{
    const a=x/M,c=-z/M;
    if(a<-138 && a>-239 && c<-89 && c>-115) {
      const r=Math.hypot(a-e,c-n);
      if(r<2.37 || Math.hypot(a+214,c+100)<1.65 || toLine(a,c,IRRIGATION).d<1.11) return 0;
    }
    return planted(x,z);
  };
}
