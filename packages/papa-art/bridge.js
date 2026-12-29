import * as T from 'three';
import { patch } from '@engine/rendering/look';
import { BRICK, TO_VIEW } from './masonry.js';
import { after, extend, glsl } from './shade.js';
import { BRIDGE } from './layout.js';

// A brick face for the stock span: three true arches, cutwaters on the piers, a string course and
// a coping that follow the deck. It sits a hand's width outside the colliders and adds none.
const { sin, cos, sqrt, abs, PI } = Math;
const deck = z => BRIDGE.deck(Math.min(1, Math.max(0, z / BRIDGE.length + .5))), FACE = 68.6, WET = -30;
const ARCHES = [{ c: 0, r: 49, h: 43 }, { c: -111.5, r: 36.5, h: 25 }, { c: 111.5, r: 36.5, h: 25 }];
const soffit = z => { for (const a of ARCHES) { const q = (z - a.c) / a.r; if (abs(q) < 1) return WET + a.h * sqrt(1 - q * q); } return -52; };

function build() {
  const p = [], n = [], u = [], m = [], ix = [];
  const quad = (v, normal, uv, mode) => { const k = p.length / 3; v.forEach((q, i) => { p.push(...q); n.push(...(Array.isArray(normal[0]) ? normal[i] : normal)); u.push(...uv[i]); m.push(mode); }); ix.push(k, k + 1, k + 2, k, k + 2, k + 3); };
  // Mode 0 reads brick courses from the world, 1 from its own unrolled coordinates, 2 is dressed stone.
  const cuts = new Set([-178, 178]); for (let z = -170; z <= 170; z += 12) cuts.add(z);
  for (const a of ARCHES) for (let i = 0; i <= 16; i++) cuts.add(a.c - a.r * cos(PI * i / 16));
  const zs = [...cuts].sort((a, b) => a - b).filter((z, i, l) => !i || z - l[i - 1] > .4);
  for (const s of [-1, 1]) {
    for (let i = 0; i + 1 < zs.length; i++) { const a = zs[i], b = zs[i + 1], e = .02, v = [[s * FACE, soffit(a + e), a], [s * FACE, soffit(b - e), b], [s * FACE, deck(b) + 27, b], [s * FACE, deck(a) + 27, a]]; quad(s > 0 ? [v[1], v[0], v[3], v[2]] : v, [s, 0, 0], [[0, 0], [0, 0], [0, 0], [0, 0]], 0); }
    // Two bands along the deck: the string course below the parapet and the coping on top.
    for (const [lo, hi, out, inner, mode] of [[-5, 0, 72.4, 66, 2], [27, 32.5, 71.6, 50.4, 1]]) for (let i = 0; i < 26; i++) {
      const a = -172 + i * 344 / 26, b = a + 344 / 26, ya = deck(a), yb = deck(b), x0 = s * inner, x1 = s * out, A = [[x1, ya + lo, a], [x1, yb + lo, b], [x1, yb + hi, b], [x1, ya + hi, a]], B = [[x1, ya + hi, a], [x1, yb + hi, b], [x0, yb + hi, b], [x0, ya + hi, a]], C = [[x0, ya + hi, a], [x0, yb + hi, b], [x0, yb + lo, b], [x0, ya + lo, a]], D = [[x0, ya + lo, a], [x0, yb + lo, b], [x1, yb + lo, b], [x1, ya + lo, a]];
      const uv = [[0, a], [0, b], [hi - lo, b], [hi - lo, a]], wide = [[0, a], [0, b], [out - inner, b], [out - inner, a]];
      const put = (v, normal, w) => quad(s > 0 ? [v[1], v[0], v[3], v[2]] : v, normal, s > 0 ? [w[1], w[0], w[3], w[2]] : w, mode);
      put(A, [s, 0, 0], uv); put(B, [0, 1, 0], wide); put(D, [0, -1, 0], wide); if (mode === 1) put(C, [-s, 0, 0], uv);
    }
    // Rings of brick set on edge about each opening.
    for (const a of ARCHES) { let run = 0; const N = a.r > 40 ? 18 : 12, th = 8.5, x = s * (FACE + 1.5), pt = (t, o) => [x, WET + (a.h + o) * sin(t), a.c - (a.r + o) * cos(t)]; for (let i = 0; i < N; i++) { const t0 = PI * i / N, t1 = PI * (i + 1) / N, l = PI * (a.r + a.h) / 2 / N, v = [pt(t0, 0), pt(t1, 0), pt(t1, th), pt(t0, th)], w = [[0, run], [0, run + l], [th, run + l], [th, run]]; quad(s > 0 ? [v[1], v[0], v[3], v[2]] : v, [s, 0, 0], s > 0 ? [w[1], w[0], w[3], w[2]] : w, 1); run += l; } }
    // Cutwaters split the current ahead of each pier.
    for (const z of [-62, 62]) { const x0 = s * FACE, x1 = s * 94, y0 = -64, y1 = 0, y2 = 20, l = 1 / Math.hypot(25, 14.5); for (const e of [-1, 1]) { const v = [[x0, y0, z + e * 14.5], [x1, y0, z], [x1, y1, z], [x0, y1, z + e * 14.5]]; quad(s * e > 0 ? v : [v[1], v[0], v[3], v[2]], [s * 14.5 * l, 0, e * 25 * l], [[0, 0], [0, 0], [0, 0], [0, 0]], 0); const c = [[x0, y1, z + e * 14.5], [x1, y1, z], [x0, y2, z], [x0, y2, z]]; quad(s * e > 0 ? c : [c[1], c[0], c[3], c[2]], [s * .45, .72, e * .53], [[0, 0], [30, 0], [15, 20], [15, 20]], 1); } }
    for (const z of [-165, 165]) { const h = 14.5, y0 = 38.4, y1 = 42.6, X = s * 62, c = [[-h, -h], [h, -h], [h, h], [-h, h]]; quad(c.map(([a, b]) => [X + a, y1, z + b]).reverse(), [0, 1, 0], [[0, 0], [29, 0], [29, 29], [0, 29]], 2); for (let i = 0; i < 4; i++) { const [a, b] = c[i], [d, e] = c[(i + 1) % 4], nn = [(a + d) / 2 / h, 0, (b + e) / 2 / h]; quad([[X + d, y0, z + e], [X + a, y0, z + b], [X + a, y1, z + b], [X + d, y1, z + e]], nn, [[0, 0], [29, 0], [29, 4], [0, 4]], 2); } }
  }
  // Vaults: the undersides that carry the light off the water.
  for (const a of ARCHES) { let run = 0; const N = a.r > 40 ? 16 : 10, pt = (t, x) => [x, WET + a.h * sin(t), a.c - a.r * cos(t)], nn = t => { const v = [0, -sin(t) / a.h, cos(t) / a.r], l = 1 / Math.hypot(...v); return v.map(q => q * l); }; for (let i = 0; i < N; i++) { const t0 = PI * i / N, t1 = PI * (i + 1) / N, l = PI * (a.r + a.h) / 2 / N; quad([pt(t0, -FACE), pt(t0, FACE), pt(t1, FACE), pt(t1, -FACE)], [nn(t0), nn(t0), nn(t1), nn(t1)], [[-FACE, run], [FACE, run], [FACE, run + l], [-FACE, run + l]], 1); run += l; } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); g.setAttribute('aMode', new T.Float32BufferAttribute(m, 1)); g.setIndex(ix); g.computeBoundingSphere();
  return g;
}

export function bridge(scene, { brick }) {
  const material = patch(new T.MeshStandardMaterial({ roughness: .95, envMapIntensity: .55, side: T.DoubleSide }), { key: 'karwal-bridge', rim: .03, vpars: 'attribute float aMode; varying float vMode; varying vec2 vUnrolled;', vertex: 'vMode = aMode; vUnrolled = uv;', extra: { uBrick: { value: brick } }, pars: 'varying float vMode; varying vec2 vUnrolled;' });
  extend(material, 'karwal-bridge', s => {
    s.fragmentShader = s.fragmentShader.replace('void main() {', `${BRICK}\nvoid main() {`);
    s.fragmentShader = after(s.fragmentShader, 'roughnessmap_fragment', `findFace(); vec3 smoothN = inverseTransformDirection(normalize(vNormal) * (gl_FrontFacing ? 1. : -1.), viewMatrix);
      vec4 bk = bricks(vMode > .5 ? vUnrolled : faceUv(vWPos)); float age = vn3(vWPos * .034) * .6 + vn3(vWPos * .12) * .4, streak = vn3(vec3(vWPos.xz * .16, vWPos.y * .035)) * .7 + vn3(vWPos * .21) * .3;
      vec3 br = fired(bk, .30 + .55 * age); br = mix(br, ${glsl('#d9c9a4')} * (.62 + .4 * bk.b), smoothstep(.62, .82, streak) * .30 * step(vMode, .5));
      vec3 dressed = mix(${glsl('#b99a72')}, ${glsl('#e0c79c')}, age) * (.84 + .22 * vn3(vWPos * .5)); diffuseColor.rgb = mix(br, dressed, step(1.5, vMode));
      float tide = (1. - smoothstep(-29., -8., vWPos.y + 6. * (age - .5))); diffuseColor.rgb *= mix(vec3(1.), vec3(.42, .50, .38), tide); roughnessFactor = mix(.95, .55, tide);`);
    s.fragmentShader = after(s.fragmentShader, 'normal_fragment_maps', 'vec3 kN = vMode > 1.5 ? smoothN : relief(bk, smoothN, .9); ' + TO_VIEW);
  });
  const mesh = new T.Mesh(build(), material); mesh.name = 'Karwal | brick arches'; mesh.position.set(BRIDGE.x, 0, BRIDGE.z); mesh.rotation.y = BRIDGE.yaw; mesh.receiveShadow = true; scene.add(mesh);
  return { mesh, dispose() { mesh.removeFromParent(); mesh.geometry.dispose(); material.dispose(); } };
}
