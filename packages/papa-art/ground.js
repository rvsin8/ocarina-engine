import { after, extend, glsl, reliefTexture, tileNoise } from './shade.js';

// Village ground as people leave it, seen from close by: trodden earth with grit and broken straw in it.
// The shade along the foot of a wall comes from the contact map in fields.js.

const TILE = 104; // units a tile of close detail covers, about 2.9 metres
/** Close detail. Height is grit, clods and a cracked crust; the extra channel is what lies on it: under .4 a stone, over .6 a straw. */
export function litterRelief(size = 512) {
  const coarse = tileNoise(16, 41), fine = tileNoise(128, 23), rnd = tileNoise(256, 9), at = (k, j) => rnd(k * 3.17 + .5, j * 7.31 + .5), wrap = d => d - Math.round(d);
  const stones = Array.from({ length: 190 }, (_, k) => [at(k, 1), at(k, 2), (.0032 + .0105 * at(k, 3) ** 3), .7 + .5 * at(k, 4), at(k, 5) * 3.14]), straws = Array.from({ length: 150 }, (_, k) => [at(k, 11), at(k, 12), at(k, 13) * 3.14, .012 + .030 * at(k, 14), .0016 + .0012 * at(k, 15), (at(k, 16) - .5) * 9]);
  // Things are put into the cells they touch, so a texel only looks at its neighbours.
  const N = 16, cells = Array.from({ length: N * N }, () => [[], []]), put = (list, kind, r) => list.forEach(q => { const n = Math.ceil(r(q) * N), a = Math.floor(q[0] * N), b = Math.floor(q[1] * N); for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) cells[((b + j + N) % N) * N + (a + i + N) % N][kind].push(q); }); put(stones, 0, q => q[2] * 1.4); put(straws, 1, q => q[3]);
  return reliefTexture(size, (u, v) => {
    const c = cells[Math.floor(v * N) * N + Math.floor(u * N)], grit = fine(u * 128, v * 128) * .6 + fine(u * 256 + 7, v * 256) * .4, clod = coarse(u * 16, v * 16) * .55 + coarse(u * 32 + 5, v * 32) * .45;
    let h = .30 + .20 * clod + .10 * grit, what = .5;
    for (const [x, y, r, k, a] of c[0]) { const dx = wrap(u - x), dy = wrap(v - y), p = dx * Math.cos(a) + dy * Math.sin(a), q = (dy * Math.cos(a) - dx * Math.sin(a)) * (1 + .5 * k), d = Math.hypot(p, q) / r; if (d < 1) { h = Math.max(h, .40 + .42 * Math.sqrt(1 - d * d) * Math.min(1, r / .008)); what = Math.min(what, .12 + .20 * k * d); } }
    for (const [x, y, a, l, w, bend] of c[1]) { const dx = wrap(u - x), dy = wrap(v - y), p = dx * Math.cos(a) + dy * Math.sin(a), q = dy * Math.cos(a) - dx * Math.sin(a) + bend * p * p, d = Math.abs(q) / w; if (Math.abs(p) < l && d < 1) { h = Math.max(h, h + .07 * (1 - d * d)); what = .82 + .18 * (1 - d) - .1 * at(Math.floor(p * 300), 3); } }
    return [h, what];
  }, size / 512 * 5.2, 2);
}

const GROUND = `uniform sampler2D uLitter;
vec3 litterN = vec3(0.);
/** Earth, as trodden: 'lay' is how much of it is bare. */
vec3 trodden(vec3 c, float lay){
  vec2 p = vWPos.xz; float far_ = length(vWPos - cameraPosition), near_ = 1. - smoothstep(420., 1500., far_), n2 = vn3(vec3(p * .047, 8.));
  vec4 a = texture2D(uLitter, p / ${TILE}.); vec2 r = vec2(p.x * .819 - p.y * .574, p.x * .574 + p.y * .819); vec4 b = texture2D(uLitter, r / ${TILE * 3.7}, 2.6); // the wide layer is read blurred: clods and hollows, not giant straw
  float n1 = clamp((texture2D(uLitter, p / 1650., 3.4).b - .455) * 5.2 + .5, 0., 1.);
  // Feet pack the open ground pale and hard; what they do not tread stays loose and dark.
  float packed_ = smoothstep(.46, .72, n1); c *= mix(.86, 1.10, packed_); c = mix(c, c * ${glsl('#d9c3a6')} * 1.42, .30 * packed_);
  float grit = (a.b - .42) * near_ + (b.b - .42) * .75; c *= 1. + grit * 1.05;
  float lies = clamp(.16 + .75 * smoothstep(.50, .74, n2 * .5 + n1 * .5) - .5 * packed_, 0., 1.) * near_;
  c = mix(c, ${glsl('#cdb98a')} * (.62 + .5 * a.a), smoothstep(.62, .76, a.a) * lies * .82); c = mix(c, ${glsl('#8c8276')} * (.55 + .9 * a.b), (1. - smoothstep(.30, .42, a.a)) * (.35 + .5 * lies) * near_);
  vec2 tilt = (a.xy * 2. - 1.) * .95 * near_ + (b.xy * 2. - 1.) * .55; litterN = vec3(tilt.x, 0., tilt.y) * lay; return c;
}`;

/** The same trodden earth on the engine's terrain and on any flat 'dirt' the scene has laid by hand. */
export function lived(material, litter, terrain = true) {
  return extend(material, `karwal-lived${terrain}`, s => {
    s.uniforms.uLitter = { value: litter }; let f = s.fragmentShader.replace('void main() {', `${GROUND}\nvoid main() {`);
    if (terrain) {
      f = f.replace('al *= 1. - .42 * wet; diffuseColor.rgb = al;', 'float bare_ = wS.x * (1. - wS.z) * (1. - wS.y); if (bare_ > .02) al = mix(al, trodden(al, bare_), bare_); al *= 1. - .42 * wet; diffuseColor.rgb = al;');
      f = f.replace('+ kTilt)', '+ kTilt + litterN)');
    } else {
      f = after(f, 'roughnessmap_fragment', 'float flat_ = smoothstep(.7, .9, abs(normalize(cross(dFdx(vWPos), dFdy(vWPos))).y)); diffuseColor.rgb = mix(diffuseColor.rgb, trodden(diffuseColor.rgb, flat_), flat_);');
      f = after(f, 'normal_fragment_maps', 'normal = normalize(normal + (viewMatrix * vec4(litterN * .8, 0.)).xyz);');
    }
    s.fragmentShader = f;
  });
}
