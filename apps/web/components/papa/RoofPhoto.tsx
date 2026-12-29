import type { Panel } from '@gameplay/papa/panel';

type Roof = Extract<Panel,{kind:'roof'}>;

export function RoofPhoto({ p, subs }: {p:Roof;subs:string}) {
  // Keep the print centred, at the projection of the original 52° camera.
  // Portrait expands vertical FOV. Cropping the paper never scales the line.
  const k=innerWidth<innerHeight ? Math.tan(26*Math.PI/180)/Math.tan(35.1*Math.PI/180) : 1;
  const h=innerHeight*k, w=h*1.5;
  const ok=p.near && Math.abs(p.turn)<.055;
  const line=p.line.map(([x,y])=>projectRoof(x,y,p.pitch).join(',')).join(' ');
  const [pa,en]=ok ? ['ਇੱਥੇ ਹੀ ਰੱਖੋ।','Hold it there.'] : !p.near
    ? ['ਛੱਤਾਂ ਦਾ ਮੇਲ ਬਿਠਾਉਣ ਲਈ ਅੱਗੇ ਜਾਂ ਪਿੱਛੇ ਜਾਓ।','Step until the roofs are the right size']
    : p.turn>0 ? ['ਥੋੜ੍ਹਾ ਸੱਜੇ ਮੁੜੋ।','Turn right a little'] : ['ਥੋੜ੍ਹਾ ਖੱਬੇ ਮੁੜੋ।','Turn left a little'];
  return <div className="roof">
    <div className="old-print" style={{width: Math.min(innerWidth-20,w), height:h-14}} aria-hidden>
      <svg width={w} height={h} viewBox="-150 -100 300 200" preserveAspectRatio="none">
        <defs>
          <linearGradient id="silver-wash" x2="0" y2="1">
            <stop stopColor="#fbe4b9" stopOpacity=".48"/>
            <stop offset=".57" stopColor="#e1b780" stopOpacity=".18"/>
            <stop offset=".84" stopColor="#403231" stopOpacity=".50"/>
            <stop offset="1" stopColor="#271e23" stopOpacity=".81"/>
          </linearGradient>
        </defs>
        <polygon points={line+' 150,104 -150,104'} fill="url(#silver-wash)"/>
        {/* Posed with the same cast as the story. Keep the original roof
            projection and alignment marks in front of the photograph. */}
        <image className="silver" href={`tex/print-${p.id}.webp`} x="-66.4" y="-25" width="132.8" height="83"/>
        <path d="M-149-61L-137-48-138-37-129-28M146 10L133 24 131 34M-143 88L-116 62-113 54" fill="none" stroke="#ffe9c7" opacity=".55" strokeWidth=".54"/>
        <polyline points={line} className="carbon"/>
        <polyline points={line} data-ok={ok}/>
      </svg>
    </div>
    <p aria-live="polite">
      {subs!=='en' && <span lang="pa">{pa}</span>}
      {subs!=='pa' && <span>{en}</span>}
      {ok && <span className="track"><b style={{width:Math.min(100,p.held*100)+'%'}}/></span>}
    </p>
  </div>;
}

const half=Math.tan(26*Math.PI/180);
export function projectRoof(x:number, y:number, pitch:number) {
  const s=Math.sin(pitch), c=Math.cos(pitch), z=Math.max(.01,c+y*half*s);
  return [150*x/z,-100*(y*c-s/half)/z];
}
