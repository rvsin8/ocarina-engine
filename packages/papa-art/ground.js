import * as T from 'three';
import { after, extend, glsl, reliefTexture, tileNoise } from './shade.js';

// Village ground as people leave it: trodden earth with grit and broken straw in it, wheel ruts in the open, and a darker, dirtier
// strip along the foot of every wall. The walls are found from the scene's own shapes, so nothing has to be placed by hand.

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

/** Distance from the foot of the nearest wall, over the built-up part of a place. One byte a cell; 255 is 96 units or more. */
export function footprint(data, kinds, finest = 10) {
  const segs = [], P = [];
  for (const b of data.batches) if (kinds.has(b.mat)) for (let i = 0; i < b.idx.length; i += 3) {
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, y0 = 1e9, y1 = -1e9; for (let k = 0; k < 3; k++) { const o = b.idx[i + k] * 3, x = b.pos[o], y = b.pos[o + 1], z = b.pos[o + 2]; P[k * 3] = x; P[k * 3 + 1] = y; P[k * 3 + 2] = z; x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    if (y1 - y0 < 10) continue; const g = data.height((x0 + x1) / 2, (z0 + z1) / 2); if (y0 > g + 14 || y1 < g + 8) continue; // stands on the ground and rises from it
    let far = 0, a = 0, c = 0; for (const [p, q] of [[0, 1], [1, 2], [2, 0]]) { const d = Math.hypot(P[p * 3] - P[q * 3], P[p * 3 + 2] - P[q * 3 + 2]); if (d >= far) { far = d; a = p; c = q; } }
    segs.push([P[a * 3], P[a * 3 + 2], P[c * 3], P[c * 3 + 2], far]);
  }
  if (!segs.length) return null;
  // The built-up part only: a lone tube well or the canal's lining far out would stretch the map until a wall is one cell wide.
  const span = (i, j) => { const v = segs.flatMap(q => [q[i], q[j]]).sort((p, q) => p - q), n = v.length; const a = v[Math.floor(n * .12)], b = v[Math.floor(n * .88)], m = (b - a) * .28; return [Math.max(v[0], a - m), Math.min(v[n - 1], b + m)]; }, [xa, xb] = span(0, 2), [za, zb] = span(1, 3), pad = 110, W = xb - xa + pad * 2, H = zb - za + pad * 2;
  const cell = Math.max(finest, Math.max(W, H) / 1536), w = Math.ceil(W / cell), h = Math.ceil(H / cell), X = xa - pad, Z = za - pad, d = new Float32Array(w * h).fill(1e6);
  // Cells a wall passes through get their true distance to it, so a slanted wall has a straight edge and not a staircase.
  for (const [ax, az, bx, bz, l] of segs) {
    const n = Math.ceil(l / cell), ux = bx - ax, uz = bz - az, L = ux * ux + uz * uz || 1;
    for (let i = 0; i <= n; i++) { const t = n ? i / n : 0, cx = Math.floor((ax + ux * t - X) / cell), cz = Math.floor((az + uz * t - Z) / cell); if (cx < 1 || cz < 1 || cx >= w - 1 || cz >= h - 1) continue; for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) { const px = X + (cx + k + .5) * cell - ax, pz = Z + (cz + j + .5) * cell - az, q = Math.min(1, Math.max(0, (px * ux + pz * uz) / L)), e = Math.hypot(px - ux * q, pz - uz * q) / cell, o = (cz + j) * w + cx + k; if (e < d[o]) d[o] = e; } }
  }
  const D = Math.SQRT2; for (let j = 1; j < h; j++) for (let i = 1; i < w - 1; i++) { const k = j * w + i; d[k] = Math.min(d[k], d[k - 1] + 1, d[k - w] + 1, d[k - w - 1] + D, d[k - w + 1] + D); }
  for (let j = h - 2; j >= 0; j--) for (let i = w - 2; i > 0; i--) { const k = j * w + i; d[k] = Math.min(d[k], d[k + 1] + 1, d[k + w] + 1, d[k + w + 1] + D, d[k + w - 1] + D); }
  const out = new Uint8Array(w * h); for (let i = 0; i < out.length; i++) out[i] = Math.min(255, d[i] * cell * 255 / 96); const e = (i) => { out[i] = 255; }; for (let i = 0; i < w; i++) { e(i); e((h - 1) * w + i); } for (let j = 0; j < h; j++) { e(j * w); e(j * w + w - 1); }
  const t = new T.DataTexture(out, w, h, T.RedFormat); t.minFilter = t.magFilter = T.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true;
  return { t, w, h, cell, at: new T.Vector4(X, Z, 1 / (w * cell), 1 / (h * cell)) };
}

const GROUND = `uniform sampler2D uLitter, uFeet; uniform vec4 uFeetAt;
vec3 litterN = vec3(0.);
/** Units to the foot of the nearest wall, up to 96. */
float footAt(vec2 p){ vec2 q = (p - uFeetAt.xy) * uFeetAt.zw; return q.x < 0. || q.y < 0. || q.x > 1. || q.y > 1. ? 96. : texture2D(uFeet, q).r * 96.; }
/** Earth, as trodden: 'lay' is how much of it is bare. */
vec3 trodden(vec3 c, float lay, float fair){
  vec2 p = vWPos.xz; float far_ = length(vWPos - cameraPosition), near_ = 1. - smoothstep(420., 1500., far_), d = footAt(p), n2 = vn3(vec3(p * .047, 8.));
  vec4 a = texture2D(uLitter, p / ${TILE}.); vec2 r = vec2(p.x * .819 - p.y * .574, p.x * .574 + p.y * .819); vec4 b = texture2D(uLitter, r / ${TILE * 3.7}, 2.6); // the wide layer is read blurred: clods and hollows, not giant straw
 
  float n1 = clamp((texture2D(uLitter, p / 1650., 3.4).b - .455) * 5.2 + .5, 0., 1.);
  // Feet pack the open ground pale and hard; what they do not tread stays loose and dark. Carts leave two grooves an axle apart.
  float bend = sin(p.x * .0031 + 1.7) * 90. + sin(p.x * .0011) * 170., lane = p.x * .43 + p.y * .90 + bend, k = lane / 760.; float off = abs((fract(k) - .5) * 760.), used = smoothstep(.34, .66, .5 + .5 * sin(p.x * .0043 + floor(k) * 2.1)) * smoothstep(40., 90., d);
  float g1 = (1. - smoothstep(2.6, 6.4, abs(off - 23.))) * used * smoothstep(.22, .62, n2), packed_ = smoothstep(.46, .72, n1) * (1. - g1);
  c *= mix(.86, 1.10, packed_) * (1. - .15 * g1); c = mix(c, c * ${glsl('#d9c3a6')} * 1.42, .30 * packed_);
  float grit = (a.b - .42) * near_ + (b.b - .42) * .75; c *= 1. + grit * 1.05;
  // The strip along a wall: splashed, shaded, never swept clean. Straw and dust gather there.
  float foot_ = 1. - smoothstep(0., 30. + 26. * n2, d), tight = exp(-d / 7.5); c *= 1. - .30 * foot_ * (.6 + .5 * n2) - .34 * tight; c = mix(c, c * ${glsl('#b9b39a')} * 1.35, .35 * foot_);
  float lies = clamp(.16 + .75 * smoothstep(.50, .74, n2 * .5 + n1 * .5) + .55 * foot_ - .5 * packed_, 0., 1.) * near_;
  c = mix(c, ${glsl('#cdb98a')} * (.62 + .5 * a.a), smoothstep(.62, .76, a.a) * lies * .82); c = mix(c, ${glsl('#8c8276')} * (.55 + .9 * a.b), (1. - smoothstep(.30, .42, a.a)) * (.35 + .5 * lies) * near_);
  // A fair leaves marigold petals and paper behind it.
  if (fair > .5 && near_ > .02) { vec2 q = p / 9.5, i = floor(q); float id = h13(vec3(i, 4.)); vec2 e = fract(q) - .5 - (vec2(h13(vec3(i, 6.)), h13(vec3(i, 7.))) - .5) * .7; float on = step(.90 - .10 * n1, id) * (1. - smoothstep(.10, .15, length(e * vec2(1., 1.5 + id)))) * near_; c = mix(c, mix(${glsl('#e58a1f')}, mix(${glsl('#c23b55')}, ${glsl('#efe6d2')}, step(.985, id)), step(.96, id)), on * .85); }
  vec2 tilt = (a.xy * 2. - 1.) * .95 * near_ + (b.xy * 2. - 1.) * .55; litterN = vec3(tilt.x, 0., tilt.y) * lay; return c;
}`;

/** The same trodden earth on the engine's terrain and on any flat 'dirt' the scene has laid by hand. */
export function lived(material, kit, feet, { fair = false, terrain = true } = {}) {
  const blank = feet ?? kit.nowhere, uniforms = { uLitter: { value: kit.litter }, uFeet: { value: blank.t }, uFeetAt: { value: blank.at } };
  return extend(material, `karwal-lived${fair}${terrain}`, s => {
    Object.assign(s.uniforms, uniforms); let f = s.fragmentShader.replace('void main() {', `${GROUND}\nvoid main() {`);
    if (terrain) {
      f = f.replace('al *= 1. - .42 * wet; diffuseColor.rgb = al;', `float bare_ = wS.x * (1. - wS.z) * (1. - wS.y); if (bare_ > .02) al = mix(al, trodden(al, bare_, ${fair ? '1.' : '0.'}), bare_); al *= 1. - .42 * wet; diffuseColor.rgb = al;`);
      f = f.replace('+ kTilt)', '+ kTilt + litterN)');
    } else {
      f = after(f, 'roughnessmap_fragment', 'float flat_ = smoothstep(.7, .9, abs(normalize(cross(dFdx(vWPos), dFdy(vWPos))).y)); diffuseColor.rgb = mix(diffuseColor.rgb, trodden(diffuseColor.rgb, flat_, 0.), flat_);');
      f = after(f, 'normal_fragment_maps', 'normal = normalize(normal + (viewMatrix * vec4(litterN * .8, 0.)).xyz);');
    }
    s.fragmentShader = f;
  });
}
/** What the ground needs once per game: the close detail, and an empty map for places without walls. */
export function groundKit(high) { const t = new T.DataTexture(new Uint8Array([255]), 1, 1, T.RedFormat); t.unpackAlignment = 1; t.needsUpdate = true; return { litter: litterRelief(high ? 512 : 256), nowhere: { t, at: new T.Vector4(0, 0, 1e-9, 1e-9) }, dispose() { this.litter.dispose(); t.dispose(); } }; }
