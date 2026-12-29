import * as T from 'three';
import { GRADE, look } from '@engine/rendering/look';
import { BZ, NZ, QUAY } from '@world/papa/city';
import { M } from '@world/karwal/geo';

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
