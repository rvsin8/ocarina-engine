import * as T from 'three';
import { M } from '@world/karwal/geo';
import { BANK, RIVER, BZ, NZ, QUAY } from '@world/papa/city';
import { GRADE, look } from '@engine/rendering/look';

// Across from the last kerb. The city has a solid floor, so the water must
// start behind its west barrier and lie just above it. One world-space
// surface, including on low. It can be seen from the road between fares.
export function tide(world, game, frames) {
  const {scene,air}=world, sky=air.dome.material.uniforms;
  const geometry=new T.PlaneGeometry(3200,19600).rotateX(-Math.PI/2);
  const time={value:0}, dawn={value:0};
  const material=new T.ShaderMaterial({
    uniforms:{ time,dawn,uHdr:look.uHdr,uExposure:look.uExposure,centre:{value:new T.Vector2(BANK,RIVER.z)} },
    vertexShader:`
      varying vec3 point;
      void main() {
        point=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
      }`,
    fragmentShader:`
      varying vec3 point;
      uniform float time, dawn;
      uniform vec2 centre;
      ${GRADE}
      float hash(vec2 p) {
        vec3 h=fract(p.xyx*vec3(.1148,.1027,.1223));
        h+=dot(h,h.zyx+31.27);
        return fract((h.x+h.z)*h.y);
      }
      float noise(vec2 p) {
        vec2 i=floor(p),f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
      }
      void main() {
        vec2 d=point.xz-cameraPosition.xz, p=point.xz-centre;
        float r=max(12.,-d.x), h=max(1.,cameraPosition.y-point.y);
        float crosswind=noise(p*vec2(.014,.002)+vec2(time*.34,.0));
        float wake=noise(p*vec2(.091,.009)-vec2(time*.71,.1*time)+crosswind*1.85);
        float silk=noise(p*vec2(.35,.044)+vec2(time*.39,time*.19)+wake*2.4);
        float ripple=(crosswind-.5)*.3+(wake-.5)*.92+(silk-.5)*.44;
        float slope=d.y/r+ripple*.084, eyeX=cameraPosition.x-centre.x;
        float bankZ=(eyeX+2070.)*slope+cameraPosition.z-centre.y;
        float elevation=h*(eyeX+2070.)/r-h+126.*ripple;
        // Short broken strokes travel down from the opposite warehouse windows.
        float house=floor(bankZ/167.+.5);
        float roof=113.+218.*hash(vec2(house,2.));
        float building=1.-smoothstep(roof-12.,roof+7.,elevation);
        float stripe=abs(fract(bankZ/167.+.5)-.5);
        float blink=hash(vec2(house,floor(elevation/38.)));
        float filament=smoothstep(.25,.5,silk)*smoothstep(.21,.8,wake);
        vec3 horizon=mix(vec3(.35,.31,.51),vec3(.98,.68,.49),dawn);
        vec3 deep=mix(vec3(.067,.094,.196),vec3(.26,.292,.414),dawn);
        vec3 ink=mix(horizon,deep,.48*building+.42*smoothstep(.03,.32,h/r));
        ink+=ripple*.18+vec3(.05,.054,.07)*silk;
        float bulbs=(1.-smoothstep(.02,.19,stripe))*(.10+.94*blink)*building;
        // Reflect the two main piers in their proper direction from any
        // viewpoint. The upright amber strokes narrow as the chop subsides.
        vec2 dist=vec2(1190.,2359.)+eyeX;
        vec2 tower=abs(slope*dist+cameraPosition.z-centre.y-vec2(502.,-827.));
        vec2 below=h*dist/r-h+ripple*112.;
        vec2 shadow=(1.-smoothstep(vec2(20.),vec2(131.),tower))*(1.-smoothstep(vec2(471.),vec2(537.),below));
        ink*=1.-.39*max(shadow.x,shadow.y);
        vec2 lights=exp(-tower*.017)*(1.-smoothstep(vec2(240.),vec2(540.),below));
        bulbs+=max(lights.x,lights.y)*1.8;
        ink+=vec3(1.,.66,.31)*bulbs*filament*(1.1-.6*dawn);
        ink+=vec3(1.,.8,.46)*pow(max(0.,wake+.31*silk-.42),3.)*dawn;
        ink=mix(ink,horizon*.86,smoothstep(2430.,5100.,length(d)));
        gl_FragColor=vec4(uHdr>.5?dIn(ink):ink,1.);
      }`
  });
  const mesh=new T.Mesh(geometry,material);
  mesh.name='New York | west bank';
  mesh.position.set(BANK-1600,1.7,0);
  scene.add(mesh);

  // Only the last narration reaches morning. Interruption and reloading
  // another shift must leave all the street lighting at its original hour.
  const morning={zen:'#3e5688',mid:'#afa0b3',hor:'#ffb584',cl:'#ffb7a4',cs:'#8c779d',fogc:'#da9b93'};
  const palette=Object.entries(morning).map(([key,value])=>[
    sky[key].value, sky[key].value.clone(), new T.Color(value).convertLinearToSRGB()
  ]);
  const fog=new T.Color('#c28e94');
  if (look.uHdr.value) fog.convertLinearToSRGB();
  palette.push([air.fog.color,air.fog.color.clone(),fog]);
  const stars=sky.stars.value;
  const apply=value=>{
    if(dawn.value===value) return;
    dawn.value=value;
    for(const [colour,night,day] of palette) colour.lerpColors(night,day,value);
    sky.stars.value=stars*(1-value);
  };
  frames.push(camera=>{
    mesh.visible=camera.position.x-BANK<5300;
    const firstLight=game.dialogue.line?.focus==='dawn';
    const u=game.camera.calm?1:Math.min(1,game.dialogue.lineTicks/51);
    apply(firstLight ? .55+.45*u*u*(3-2*u) : 0);
  });
  return {
    update(t) { if(!game.camera.calm) time.value=t; },
    dispose() { apply(0); mesh.removeFromParent(); material.dispose(); geometry.dispose(); }
  };

}

// A strip of open water and the opposite shore. Like the invented city, this is
// a remembered silhouette rather than a literal view from a particular pier.
export function waterfront() {
  const quay = QUAY - 5, bank = quay - 2050;
  const end = (NZ / 2 + .6) * BZ * M + 3400;
  const p = [], detail = [], indices = [];
  function quad(a, b, c, d, face, id) {
    const i = p.length / 3;
    for (const v of [a,b,c,d]) { p.push(...v); detail.push(face,id); }
    indices.push(i,i+1,i+2, i+2,i+3,i);
  }
  // Sit just above the procedural road's overscan, outside the rail.
  quad([quay,1,-end],[bank-1250,1,-end],[bank-1250,1,end],[quay,1,end],-1,0);

  function block(x, z, y, w, top, id, solid = false) {
    const base = [[x,z-w],[x,z+w],[x-1.8*w,z+w],[x-1.8*w,z-w]];
    const edge = (i,h) => [base[i][0],h,base[i][1]];
    for (const side of [0,1,3]) {
      const next = (side+1)%4;
      quad(edge(side,y), edge(next,y), edge(next,top), edge(side,top), solid ? 3 : side === 0 ? 1 : 2, id);
    }
    quad(edge(0,top),edge(1,top),edge(2,top),edge(3,top),3,id);
  }
  let seed = 945;
  const roll = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < 2; i++) {
    for (let z = -end, n = 0; z < end; n++) {
      const w = 53 + roll() * 95;
      const x = bank - roll() * 80 - i * 375;
      const tall = i && n % 7 === 2;
      const h = 120 + roll() * (i ? 510 : 260) + i * 213 + (tall ? 270 : 0);
      const id = roll();
      block(x, z + w, 0, w, h, id);
      if (tall) {
        block(x - 15,z + w,h,w * .66,h + 72,id);
        block(x - 27,z + w,h + 72,w * .39,h + 123,id);
        block(x - 39,z + w,h + 123,5,h + 230,id,true);
        block(x - 38,z + w,h + 230,6,h + 242,-1,true);
      } else if (roll() < .4) {
        block(x - 23, z + w, h, w * .34, h + 25, id, true);
      }
      z += w * 2 + roll() * 65;
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(p,3));
  geo.setAttribute('facade', new T.Float32BufferAttribute(detail,2));
  geo.setIndex(indices);
  const mat = new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: { clock: { value: 0 }, bank: { value: bank }, uHdr: look.uHdr, uExposure: look.uExposure },
    vertexShader: `
      attribute vec2 facade;
      varying vec2 face;
      varying vec3 world;
      void main() {
        face = facade;
        world = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      uniform float bank, clock;
      varying vec2 face;
      varying vec3 world;
      ${GRADE}
      float hash(vec2 k) {
        vec3 p = fract(k.xyx * vec3(.1031,.103,.0973));
        p += dot(p, p.yzx + 33.33);
        return fract((p.x + p.y) * p.z);
      }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
      }
      vec3 buildings() {
        vec3 blue = mix(vec3(.117,.14,.245), vec3(.24,.245,.37), face.y);
        if (face.x > 2.5) return face.y < 0. ? vec3(1.,.4,.2) : blue * .86;
        bool east = face.x < 1.5;
        vec2 uv = vec2(east ? world.z : world.x, world.y) / vec2(38.,43.) + face.y * 17.;
        vec2 edge = abs(fract(uv) - .5);
        float glass = 1. - smoothstep(.16,.31, max(edge.x, edge.y));
        vec2 flatId = floor(uv);
        float bulb = hash(flatId + floor(world.x / 780.) * 193.);
        float level = .34 + .64 * hash(vec2(flatId.y,face.y));
        float on = smoothstep(.58,.97,bulb) * level;
        vec3 glow = mix(vec3(.41,.57,.9),vec3(1.,.67,.27),step(.27,hash(flatId+4.)));
        return blue * (east ? 1. : .69) + glow * on * (.07 + 1.45 * glass);
      }
      vec3 water(vec3 ray) {
        float farZ = cameraPosition.z + (bank - cameraPosition.x) * ray.z / min(-.005,ray.x);
        float depth = clamp((world.x-bank)/2050., 0., 1.);
        vec2 p = world.xz * vec2(.074,.009);
        float r = noise(p + vec2(clock*.8,clock*.14)) + .42 * noise(p*3.7 - clock*.56);
        float line = noise(vec2(farZ / 81. + (r-.72)*1.7, 1.7));
        float glitter = smoothstep(.40,.78,line) * (.17 + .83 * smoothstep(.71,1.18,r));
        vec3 sky = mix(vec3(.34,.32,.49),vec3(.08,.135,.26),smoothstep(0.,1.,depth));
        return sky * (.68 + .48 * r) + vec3(1.,.64,.27) * glitter * (1.-depth*.86);
      }
      void main() {
        vec3 ray = world - cameraPosition;
        float dist = length(ray);
        vec3 c = face.x < 0. ? water(normalize(ray)) : buildings();
        float fog = smoothstep(2700., 8300., dist);
        c = mix(c, vec3(.29,.29,.43), .95 * fog);
        gl_FragColor = vec4(uHdr > .5 ? dIn(c) : c, 1.);
      }`,
  });
  const shore = new T.Mesh(geo,mat);
  shore.name = 'New York | west bank';
  return shore;
}
