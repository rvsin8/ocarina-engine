import * as THREE from 'three';
import type { SceneBuilder } from '@world/scenes/builder';
import type { Mat } from '@world/scenes/builder';
import { patch } from './look';
import { taxiFinish, taxiTrim, tailLights } from './taxi';
import { lightBonfire } from './lohri';
import { streamMaterial, streamGeometry } from './stream';

export interface Out { root: THREE.Object3D; update(v: (k: string) => number, time: number, dt: number, emit: (id: string, p: { x: number; y: number; z: number }, o?: { scale?: number; color?: string }) => void): void; dispose?(): void }
type Piece = (key: string, make: (b: SceneBuilder) => void) => THREE.Group;
const V = (x: number, y: number, z: number) => ({ x, y, z });

/** A side view pushed across: how every panel of the cab is made. Outline in [z, y], anticlockwise seen from +x. */
export function prism(b: SceneBuilder, mat: Mat, pts: [number, number][], half: number, tint: string, o: { inset?: number; x?: number } = {}) {
  const x0 = o.x ?? 0, n = pts.length, inset = o.inset ?? 0, mid = pts.reduce((s, p) => [s[0] + p[0] / n, s[1] + p[1] / n], [0, 0]), top = Math.max(...pts.map((p) => p[1])), low = Math.min(...pts.map((p) => p[1])), W = (y: number) => half - inset * ((y - low) / Math.max(1, top - low));
  for (let i = 0; i < n; i++) { const p = pts[i], q = pts[(i + 1) % n], dz = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dz, dy) || 1, nn = V(0, -dz / l, dy / l), out = (p[0] + q[0]) / 2 - mid[0], up = (p[1] + q[1]) / 2 - mid[1], f = nn.z * out + nn.y * up < 0 ? -1 : 1, N = V(0, nn.y * f, nn.z * f); b.poly(mat, [V(x0 - W(p[1]), p[1], p[0]), V(x0 + W(p[1]), p[1], p[0]), V(x0 + W(q[1]), q[1], q[0]), V(x0 - W(q[1]), q[1], q[0])], [[0, 1, 2], [0, 2, 3], [0, 2, 1], [0, 3, 2]].slice(0, 4), { tint, nrm: [N, N, N, N], solid: false }); }
  const tri = THREE.ShapeUtils.triangulateShape(pts.map((p) => new THREE.Vector2(p[0], p[1])), []); for (const s of [-1, 1]) b.poly(mat, pts.map((p) => V(x0 + s * W(p[1]), p[1], p[0])), tri.flatMap(([a, c, d]) => [[a, c, d], [a, d, c]]), { tint, nrm: pts.map(() => V(s, inset / 60, 0)), solid: false });
}
const bar = (b: SceneBuilder, a: [number, number, number], c: [number, number, number], r: number, mat: Mat, tint: string, seg = 8) => { const n = 1, d = new THREE.Vector3(c[0] - a[0], c[1] - a[1], c[2] - a[2]), L = d.length(); d.normalize(); const u = Math.abs(d.y) > 0.95 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0), s = new THREE.Vector3().crossVectors(d, u).normalize(), t = new THREE.Vector3().crossVectors(s, d), v: ReturnType<typeof V>[] = [], nr: typeof v = [], ix: number[][] = []; for (let i = 0; i <= seg; i++) { const w = (i / seg) * 6.2832, e = s.clone().multiplyScalar(Math.cos(w)).addScaledVector(t, Math.sin(w)); for (const k of [0, L]) { v.push(V(a[0] + d.x * k + e.x * r, a[1] + d.y * k + e.y * r, a[2] + d.z * k + e.z * r)); nr.push(V(e.x, e.y, e.z)); } if (i < seg) { const q = i * 2; ix.push([q, q + 2, q + 1], [q + 1, q + 2, q + 3], [q, q + 1, q + 2], [q + 1, q + 3, q + 2]); } } b.poly(mat, v, ix, { tint, nrm: nr, solid: false }); void n; };
const ring = (b: SceneBuilder, z: number, y: number, R: number, r: number, mat: Mat, tint: string, x = 0, N = 26) => { const v: ReturnType<typeof V>[] = [], nr: typeof v = [], ix: number[][] = [], S = 6; for (let i = 0; i <= N; i++) { const a = (i / N) * 6.2832; for (let j = 0; j <= S; j++) { const c = (j / S) * 6.2832, nx = Math.sin(c), k = Math.cos(c); v.push(V(x + nx * r, y + Math.sin(a) * (R + k * r), z + Math.cos(a) * (R + k * r))); nr.push(V(nx, Math.sin(a) * k, Math.cos(a) * k)); if (i < N && j < S) { const q = i * (S + 1) + j; ix.push([q, q + 1, q + S + 1], [q + 1, q + S + 2, q + S + 1], [q, q + S + 1, q + 1], [q + 1, q + S + 1, q + S + 2]); } } } b.poly(mat, v, ix, { tint, nrm: nr, solid: false }); };

function bicycle(piece: Piece): Out {
  const R = 12.6, g = new THREE.Group(), lean = new THREE.Group(), steel = '#1f2a24', chrome = '#d9dcd8';
  const wheel = () => piece('bike-wheel', (b) => { ring(b, 0, 0, R - 1, 1.1, 'dark', '#ffffff'); ring(b, 0, 0, R - 2.2, 0.5, 'metal', chrome); for (let i = 0; i < 14; i++) { const a = (i / 14) * 6.2832; bar(b, [0.7 * (i % 2 ? 1 : -1), Math.sin(a + 0.5) * 1.4, Math.cos(a + 0.5) * 1.4], [0, Math.sin(a) * (R - 2.4), Math.cos(a) * (R - 2.4)], 0.13, 'metal', chrome, 4); } b.cyl(0, -4 / 2, 0, 1.2, 1.2, 4, { mat: 'metal', tint: chrome, roll: Math.PI / 2, seg: 10, solid: false }); });
  const frame = piece('bike-frame', (b) => {
    const rear: [number, number, number] = [0, R, -20], crank: [number, number, number] = [0, 11, -3], seat: [number, number, number] = [0, 31, -9.5], head: [number, number, number] = [0, 32, 13]; for (const [p, q] of [[crank, seat], [seat, head], [crank, [0, 26, 14.5]], [head, [0, 25, 14.8]]] as [typeof rear, typeof rear][]) bar(b, p, q, 1.05, 'paint', steel); for (const s of [-1, 1]) { bar(b, [s * 1.8, rear[1], rear[2]], [s * 1.2, crank[1], crank[2]], 0.6, 'paint', steel, 6); bar(b, [s * 1.8, rear[1], rear[2]], [s * 0.9, 30, -9.6], 0.55, 'paint', steel, 6); }
    // Spring saddle, carrier, chain case, bell: a village roadster of the sixties.
    b.box(0, 34, -11.5, 6.4, 2.6, 9, { mat: 'timber', tint: '#6b4327', bevel: 1.1, solid: false }); b.box(0, 34.4, -5.4, 3, 2, 6, { mat: 'timber', tint: '#6b4327', bevel: 0.8, solid: false }); for (const s of [-1, 1]) b.cyl(s * 2, 31, -13, 0.9, 0.9, 3.4, { mat: 'metal', tint: chrome, seg: 7, solid: false }); for (const s of [-1, 1]) bar(b, [s * 4, 27, -12], [s * 4, 27, -30], 0.45, 'metal', chrome, 5); for (let i = 0; i < 5; i++) bar(b, [-4, 27, -14 - i * 3.8], [4, 27, -14 - i * 3.8], 0.35, 'metal', chrome, 5); for (const s of [-1, 1]) bar(b, [s * 4, 27, -28], [s * 1.8, R, -20], 0.35, 'metal', chrome, 5);
    b.box(2.6, 9.5, -11.5, 1, 4.6, 21, { mat: 'paint', tint: steel, bevel: 0.6, solid: false }); for (let i = 0; i < 9; i++) { const a = 0.35 + (i / 9) * 2.6; b.box(0, R + Math.sin(a) * (R + 1.6) - 0.3, -20 - Math.cos(a) * (R + 1.6), 3.4, 0.6, 5.2, { mat: 'paint', tint: steel, pitch: -(a - Math.PI / 2), bevel: 0, solid: false }); }
  }), fork = piece('bike-fork', (b) => { for (const s of [-1, 1]) bar(b, [s * 1.6, 0, 0], [s * 1.4, 15, -4.4], 0.6, 'metal', chrome, 6); bar(b, [0, 14, -4.2], [0, 27, -7.6], 0.9, 'metal', chrome); bar(b, [-9, 27, -8], [9, 27, -8], 0.6, 'metal', chrome, 7); for (const s of [-1, 1]) { bar(b, [s * 9, 27, -8], [s * 10.4, 25.4, -15], 0.6, 'metal', chrome, 7); bar(b, [s * 10.3, 25.6, -13], [s * 10.6, 25, -17.4], 1.0, 'dark', '#ffffff', 7); } b.lathe(5, 27.6, -9, [[2, 0], [2, 1], [1.2, 2]], { mat: 'metal', tint: chrome, seg: 12, solid: false }); for (let i = 0; i < 8; i++) { const a = 0.2 + (i / 8) * 2.1; b.box(0, Math.sin(a) * (R + 1.5) - 0.3, Math.cos(a) * -(R + 1.5) + 0.6, 3.2, 0.6, 4.8, { mat: 'paint', tint: steel, pitch: -(a - Math.PI / 2), bevel: 0, solid: false }); } }), stand = piece('bike-stand', (b) => { for (const s of [-1, 1]) bar(b, [s * 4, 0, 0], [s * 2.2, 13, 4], 0.5, 'metal', '#8b8f8c', 6); });
  const w0 = wheel(), w1 = wheel(), cr = piece('bike-crank', (b) => { b.cyl(1.6, -0.7 / 2, 0, 3.4, 3.4, 0.7, { mat: 'metal', tint: chrome, roll: -Math.PI / 2, seg: 16, solid: false }); for (const s of [-1, 1]) { bar(b, [s * 2.6, 0, 0], [s * 3.2, s * 5.8, 0], 0.5, 'metal', chrome, 6); b.box(s * 5, s * 5.8 - 0.7, 0, 3.6, 1.4, 2.6, { mat: 'dark', bevel: 0.3, solid: false }); } }); w0.position.set(0, R, -20); cr.position.set(0, 11, -3); stand.position.set(0, 0, -22); const st = new THREE.Group(); st.position.set(0, R, 18.4); st.add(fork, w1); lean.add(frame, w0, cr, st, stand); g.add(lean);
  return { root: g, update(v) { const r = v('roll'); w0.rotation.x = r; w1.rotation.x = r; cr.rotation.x = r * 0.42; st.rotation.y = v('steer') * 0.7; lean.rotation.z = v('lean'); stand.visible = v('stand') > 0.5; } };
}
let PLATE: THREE.CanvasTexture | null = null, TAXI: THREE.CanvasTexture | null = null, CHECK: THREE.CanvasTexture | null = null;
const canvas = (w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; return t; };
/** A sculpted prop, in a colour of its own, shared by everything that asks for the same one. `spare` stands in if the file cannot be had. */
export type Part = (id: string, o?: { tint?: string; glass?: boolean; /** Light from inside: a dome lamp, a meter. */ lit?: string; /** Street light running over it. */ shine?: boolean; spare?: () => THREE.Object3D }) => THREE.Object3D;
function sedan(piece: Piece, key: string, paint: string, cab: boolean, part_?: Part): Out {
  const g = new THREE.Group(), tilt = new THREE.Group(), chrome = '#cfd3d6'; const plain = () => piece('sedan-' + key, (b) => {
    // Long bonnet, upright glass, a boot you could sleep in.
    prism(b, 'paint', [[92, 13], [94, 24], [90, 33], [34, 38], [-40, 38], [-88, 35], [-92, 25], [-90, 13]], 33, paint, { inset: 2.5 }); prism(b, 'dark', [[88, 9], [88, 14], [-88, 14], [-88, 9]], 31, '#ffffff'); prism(b, 'glass', [[31, 37.5], [14, 56.5], [-38, 57], [-56, 37.5]], 29.6, '#8fa6b0', { inset: 5 }); prism(b, 'paint', [[13, 56], [9, 60], [-34, 60.4], [-39, 56]], 25.6, paint, { inset: 1.5 }); for (const s of [-1, 1]) for (const [z0, y0, z1, y1] of [[31, 37.5, 13.4, 57], [-10, 38, -11, 57.5], [-56, 37.5, -38.4, 57]] as const) bar(b, [s * 29.4, y0, z0], [s * 25, y1, z1], 1.3, 'paint', paint, 6);
    b.box(0, 13, 95, 68, 6, 5, { mat: 'metal', tint: chrome, bevel: 1.4, solid: false }); b.box(0, 13, -94, 68, 6, 5, { mat: 'metal', tint: chrome, bevel: 1.4, solid: false }); b.box(0, 21, 93.6, 34, 9, 1.6, { mat: 'metal', tint: '#6d7276', bevel: 0.4, solid: false }); for (let i = -4; i <= 4; i++) b.box(i * 3.6, 21, 94.6, 0.9, 9, 0.8, { mat: 'metal', tint: chrome, bevel: 0, solid: false });
    for (const s of [-1, 1]) { b.cyl(s * 25, 26 - 2.4 / 2, 93, 5, 5, 2.4, { mat: 'glow', tint: '#fff3cf', pitch: Math.PI / 2, seg: 16, solid: false }); b.cyl(s * 25, 26 - 2.4 / 2, 92.4, 5.9, 5.9, 2.4, { mat: 'metal', tint: chrome, pitch: Math.PI / 2, seg: 16, solid: false }); b.box(s * 33, 27, 0, 0.8, 1.4, 170, { mat: 'metal', tint: chrome, bevel: 0, solid: false }); b.box(s * 35.6, 40, 26, 6, 4, 2, { mat: 'metal', tint: chrome, bevel: 0.6, solid: false }); for (const z of [-24, 12]) b.box(s * 33.4, 31, z, 1.4, 1.4, 5, { mat: 'metal', tint: chrome, bevel: 0.3, solid: false }); }
    b.box(0, 38, -28, 46, 13, 9, { mat: 'cloth', tint: '#5a2a26', bevel: 3, solid: false }); b.box(0, 38, 2, 46, 13, 8, { mat: 'cloth', tint: '#5a2a26', bevel: 3, solid: false }); ring(b, 18, 42, 5.4, 0.6, 'dark', '#ffffff', -13, 16);
    if (cab) taxiTrim(b);
  }), disc = () => piece('sedan-wheel', (b) => { b.cyl(0, -9 / 2, 0, 12, 12, 9, { mat: 'dark', roll: -Math.PI / 2, seg: 22, solid: false }); for (const s of [-1, 1]) { b.cyl(s * 4.4, -0.7 / 2, 0, 7, 6.4, 0.7, { mat: 'metal', tint: chrome, roll: (-s * Math.PI) / 2, seg: 18, solid: false }); for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.2832; b.box(s * 5.1, Math.sin(a) * 4 - 0.8, Math.cos(a) * 4, 0.5, 1.6, 1.6, { mat: 'dark', bevel: 0, solid: false }); } } }), wheel = () => { const w = new THREE.Group(); w.add(part_ ? part_('car-wheel', { spare: disc }) : disc()); return w; }, ws = [wheel(), wheel(), wheel(), wheel()], hubs = ws.map((w, i) => { const h = new THREE.Group(); h.position.set((i % 2 ? 1 : -1) * (part_ ? 27.6 : 29), 12, i < 2 ? 58 : -56); h.add(w); return h; }); g.add(tilt, ...hubs);
  if (part_) tilt.add(part_(cab ? 'cab-paint' : 'sedan-paint', { tint: paint, shine: cab, spare: plain }), part_(cab ? 'cab-trim' : 'sedan-trim'), ...(cab ? [part_('cab-inside', { lit: '#ff9a5a' }), part_('cab-glass', { glass: true, shine: true })] : [])); else tilt.add(plain());
  // Body and wheels come from the shared piece cache. Lamps, taxi sign, checks and beam belong to this car.
  const owned = new Set<THREE.Material | THREE.BufferGeometry>();
  const part = (geometry: THREE.BufferGeometry, material: THREE.Material) => {
    owned.add(geometry);
    owned.add(material);
    return new THREE.Mesh(geometry, material);
  };
  const spill = cab ? (part_ ? tailLights(18.2, -90.8) : tailLights()) : null;
  if (spill) {
    g.add(spill);
    owned.add(spill.material);
    owned.add(spill.geometry);
    if (!part_) taxiFinish(tilt.children[0] as THREE.Group, owned); // the sculpted cab wears the same shine through its own paint
    PLATE ??= canvas(180, 80, (c) => {
      c.fillStyle = '#ebb04d'; c.fillRect(0, 0, 180, 80);
      c.fillStyle = '#1b233c'; c.font = '700 54px Arial, sans-serif'; c.textAlign = 'center';
      c.fillText('5K74', 90, 59);
      for (const x of [12, 168]) c.fillRect(x - 2, 37, 5, 6);
    });
    const badge = part(new THREE.PlaneGeometry(14, 6.25),
      new THREE.MeshStandardMaterial({ map: PLATE, emissiveMap: PLATE, emissive: '#d7ae81', emissiveIntensity: .36 }));
    badge.rotation.y = Math.PI;
    badge.position.set(0, part_ ? 27.4 : 22.1, part_ ? -90.4 : -93.1);
    tilt.add(badge);
  }
  const tail = new THREE.MeshStandardMaterial({ color: part_ ? '#4a0f0c' : '#7a1712', emissive: '#ff2a18', emissiveIntensity: 0.5, roughness: 0.4 }); patch(tail, { key: 'tail' }); for (const s of [-1, 1]) { const m = part(part_ ? new THREE.BoxGeometry(20, 5.6, 1.2) : new THREE.BoxGeometry(12, 6, 1.6), tail); m.position.set(s * (part_ ? 18.2 : 25), 27.4, part_ ? -89.4 : -91.4); tilt.add(m); }
  if (part_) { const lit = part(new THREE.BoxGeometry(10.4, 3.8, 0.8), patch(new THREE.MeshStandardMaterial({ color: '#fff3d6', emissive: '#ffe2ae', emissiveIntensity: 1.9, roughness: 0.3 }), { key: 'lamp' })); lit.position.set(-22.4, 26.5, 88.2); const two = lit.clone(); two.position.x = 22.4; tilt.add(lit, two); }
  let roof: THREE.MeshStandardMaterial | null = null; if (cab) { TAXI ??= canvas(256, 80, (c) => { c.fillStyle = '#fff2c4'; c.fillRect(0, 0, 256, 80); c.fillStyle = '#1d1a16'; c.font = '800 62px Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('TAXI', 128, 43); }); CHECK ??= canvas(128, 16, (c) => { for (let i = 0; i < 16; i++) for (let j = 0; j < 2; j++) { c.fillStyle = (i + j) % 2 ? '#17150f' : '#f4d98a'; c.fillRect(i * 8, j * 8, 8, 8); } }); roof = patch(new THREE.MeshStandardMaterial({ map: TAXI, emissive: '#ffd98a', emissiveMap: TAXI, emissiveIntensity: 1.3 }), { key: 'taxi-roof' }); const r = part(new THREE.BoxGeometry(26, 8, 9), roof); r.position.set(0, part_ ? 62.2 : 65, -6); tilt.add(r); if (!part_) { const cm = patch(new THREE.MeshStandardMaterial({ map: CHECK, roughness: 0.6 }), { key: 'taxi-check' }); CHECK.repeat.set(2, 1); for (const s of [-1, 1]) { const q = part(new THREE.PlaneGeometry(120, 3.6), cm); q.rotation.y = (s * Math.PI) / 2; q.position.set(s * 33.2, 23.6, -4); tilt.add(q); } } }
  // Pools of light on the road. Two soft cards cost far less than two spot lights.
  const beam = part(new THREE.PlaneGeometry(150, 260).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 u; void main(){ float d = 1. - u.y; float w = abs(u.x - .5) * 2.; float a = (1. - smoothstep(.1, 1., w / (.35 + d * .65))) * (1. - smoothstep(.25, 1., d)) * smoothstep(0., .12, d); gl_FragColor = vec4(vec3(1., .86, .6) * a * .42, 1.); }' })); beam.position.set(0, 1.2, 218); beam.renderOrder = 3; g.add(beam);
  g.traverse((o) => { if ((o as THREE.Mesh).isMesh && o !== beam && o !== spill) o.castShadow = true; }); return { root: g, update(v) { const r = v('roll'); for (const w of ws) w.rotation.x = r; hubs[0].rotation.y = hubs[1].rotation.y = -v('steer'); tilt.rotation.x = v('pitch'); tail.emissiveIntensity = (part_ ? 0.28 : 0.45) + v('brake') * 2.4; if (spill) spill.material.uniforms.brake.value = v('brake'); if (roof) roof.emissiveIntensity = 0.3 + v('roof') * 1.1; }, dispose() { for (const resource of owned) resource.dispose(); owned.clear(); } };
}
/** Wood that has settled, flames that lean with the wind, and the light they throw. */
function bonfire(piece: Piece): Out {
  // Clay, ash and seasoned wood. Split the pile at the base so light falls between the sticks.
  return lightBonfire(piece('fire-logs', (b) => {
    const tau = Math.PI * 2;
    b.lathe(0, -2, 0, [[53, 0], [46, 3], [32, 4], [7, 6]], { mat: 'rock', tint: '#48403d', seg: 25, solid: false });
    b.lathe(0, 1, 0, [[33, 0], [28, 3], [13, 5]], { mat: 'ember', tint: '#c26039', seg: 18, solid: false });
    for (let i = 0; i < 17; i++) {
      const a = i * tau / 17, x = Math.sin(a), z = Math.cos(a), r = 23 + (i * 29 % 23);
      const tip = 15 + (i * 9 % 29), w = 1.8 + (i * 7 % 5) * .56;
      bar(b, [x * r, 4, z * r], [x * 6 - z * 9, tip, z * 6 + x * 9], w, 'timber', i % 3 ? '#63412d' : '#382022', 7);
      bar(b, [x * r * .65, 4 + tip * .39, z * r * .65], [x * 5 - z * 7, tip + 3, z * 5 + x * 7], .62, 'ember', '#e08145', 4);
    }
    for (let i = 0; i < 26; i++) {
      const a = i * tau / 26, r = 47 + 2.2 * Math.sin(i * 2.71);
      b.box(Math.sin(a) * r, -2, Math.cos(a) * r, 10 + i % 3, 6 + i % 5, 8 + i % 4, {
        mat: 'rock', tint: i % 3 ? '#735946' : '#887c74', yaw: a + .19 * Math.sin(i), bevel: 2, solid: false,
      });
    }
  }));
}
/** Water let into a furrow. It arrives, rather than appearing. */
function flow(tag: Record<string, string>): Out {
  const pts = tag.pts.split(';').map((q) => q.split(',').map(Number) as [number, number, number]), geo = streamGeometry(pts, Number(tag.half)), mat = streamMaterial({ shallow: '#8a7a58', deep: '#5c5338', fill: true }), m = new THREE.Mesh(geo, mat); m.renderOrder = 2; const g = new THREE.Group(); g.add(m); return { root: g, update(v) { mat.uniforms.uReach.value = v('fill'); }, dispose() { geo.dispose(); mat.dispose(); } };
}
function sparrow(piece: Piece): Out {
  const g = piece('sparrow', (b) => { b.lathe(0, 0, 0, [[0.4, 0], [2.4, 1.4], [2.7, 3.4], [1.8, 5.4], [0.5, 6.2]], { mat: 'cloth', tint: '#a8805a', seg: 10, solid: false }); b.lathe(0, 4.6, 1.1, [[0.5, 0], [1.6, 0.9], [1.5, 2.1], [0.3, 3]], { mat: 'cloth', tint: '#7a5238', seg: 10, solid: false }); b.box(0, 5.7, 3, 0.6, 0.6, 1.4, { mat: 'dark', bevel: 0.1, solid: false }); b.box(0, 2.2, -4, 1.6, 0.6, 5, { mat: 'cloth', tint: '#5f4330', bevel: 0.2, pitch: 0.3, solid: false }); for (const s of [-1, 1]) { b.box(s * 2.3, 2, -0.6, 0.7, 2.6, 4.6, { mat: 'cloth', tint: '#6d4a32', bevel: 0.3, solid: false }); b.cyl(s * 0.8, -1.4, 0.2, 0.15, 0.15, 1.8, { mat: 'dark', seg: 4, solid: false }); } }), id = Math.random() * 9; const w = new THREE.Group(); w.add(g); return { root: w, update(_v, t) { const k = Math.sin(t * 2.1 + id * 7), hop = Math.max(0, Math.sin(t * 5.3 + id * 3)) * (Math.sin(t * 0.7 + id) > 0.6 ? 1.6 : 0); g.position.y = hop; g.rotation.y = Math.round(k * 1.4) * 0.7; g.rotation.x = Math.sin(t * 3 + id) > 0.8 ? 0.5 : 0; } };
}
/** The motif: seven strokes of a nail, fresh brick showing through the dirt. */
function mark(tag: Record<string, string>): Out {
  const s = new THREE.Shape(), line = (pts: [number, number][], w: number) => { const h = new THREE.Path(pts.map((p) => new THREE.Vector2(...p))); const c = new THREE.CatmullRomCurve3(h.getPoints().map((p) => new THREE.Vector3(p.x, p.y, 0))); return new THREE.TubeGeometry(c, 14, w, 5, false); }; void s; const mat = patch(new THREE.MeshStandardMaterial({ color: '#f3d9bd', roughness: 1, emissive: tag.lit ? '#ffb968' : '#5a3a22', emissiveIntensity: tag.lit ? 0.5 : 0.25 }), { key: 'mark' }), g = new THREE.Group(), parts: [[number, number][], number][] = [[[[-7, 0.5], [-3, -2.6], [2, -2.2], [5, 1], [5.4, 3.6]], 0.36], [[[5.4, 3.6], [4, 5.6], [1.8, 5], [0.4, 2.8], [-3, 1.6], [-7, 0.5]], 0.34], [[[5.4, 4.4], [7.2, 3.9]], 0.3], [[[-2.6, 1.2], [-0.4, -0.6], [2.2, 0.2]], 0.28], [[[-0.6, -2.6], [-0.9, -5]], 0.26], [[[1, -2.4], [0.9, -4.8]], 0.26], [[[-7, 0.5], [-10, 1.8]], 0.34]]; if (tag.lamp) parts.push([[[7.4, 3.4], [7.6, 0.6]], 0.2], [[[6.2, 0.4], [7.6, -1.4], [9, 0.4], [6.2, 0.4]], 0.3], [[[7.6, 1.2], [7.2, 2.2], [7.7, 3]], 0.2]); for (const [p, w] of parts) g.add(new THREE.Mesh(line(p, w), mat)); g.scale.setScalar(1.25); return { root: g, update(_v, t) { if (tag.lit) mat.emissiveIntensity = 0.45 + 0.2 * Math.sin(t * 1.7); }, dispose() { g.children.forEach((c) => (c as THREE.Mesh).geometry.dispose()); mat.dispose(); } };
}
function lamp(piece: Piece): Out { const g = piece('ledge-lamp', (b) => { b.cyl(0, 0, 0, 6.6, 7, 3, { mat: 'gold', seg: 14, solid: false }); b.cyl(0, 3, 0, 5, 5, 11, { mat: 'glow', tint: '#ffc765', seg: 14, solid: false }); for (let i = 0; i < 4; i++) { const a = (i / 4) * 6.2832; b.cyl(Math.sin(a) * 6, 3, Math.cos(a) * 6, 0.5, 0.5, 11, { mat: 'gold', seg: 5, solid: false }); } b.lathe(0, 14, 0, [[6.8, 0], [5, 2.4], [2, 4.4], [1.6, 6.4]], { mat: 'gold', seg: 14, solid: false }); ring(b, 0, 23, 3, 0.4, 'metal', '#caa24a', 0, 14); }), l = new THREE.PointLight('#ffb35c', 1500, 460, 1.3); l.position.y = 22; const w = new THREE.Group(); w.add(g, l); return { root: w, update(_v, t) { l.intensity = 1500 * (1 + 0.05 * Math.sin(t * 7) + 0.04 * Math.sin(t * 17)); } }; }

/** Everything the story puts in a scene that the first game had no need of. */
export function karwalView(m: string, tag: Record<string, string>, piece: Piece, part?: Part): Out | null {
  switch (m) {
    case 'bicycle': return bicycle(piece); case 'taxi': return sedan(piece, 'taxi', '#e8ac1e', true, part); case 'car': return sedan(piece, tag.tint, tag.tint, false, part); case 'bonfire': return bonfire(piece); case 'flow': return flow(tag); case 'sparrow': return sparrow(piece); case 'sparrow-mark': return mark(tag); case 'ledge-lamp': return lamp(piece);
    case 'ball': return { root: piece('cricket-ball', (b) => { b.lathe(0, -3, 0, [[0.4, 0], [2.4, 0.9], [3.1, 3], [2.4, 5.1], [0.4, 6]], { mat: 'paint', tint: '#a8322a', seg: 14, solid: false }); ring(b, 0, 0, 3.05, 0.24, 'cloth', '#f2e6cf', 0, 18); }), update() {} };
    case 'can': { const g = new THREE.Group(); g.add(karwalItem('can', piece)!); g.children[0].position.y = 8; return { root: g, update() {} }; } case 'stump': return { root: piece('stump', (b) => b.cyl(0, 0, 0, 1.1, 0.9, 26, { mat: 'timber', tint: '#d8b98a', seg: 8, solid: false })), update() {} };
  } return null;
}
/** What people carry. */
export function karwalItem(k: string, piece: Piece): THREE.Object3D | null {
  switch (k) {
    case 'bat': return piece('i-bat', (b) => { b.box(0, -30, 0, 4.4, 21, 1.7, { mat: 'planks', tint: '#dcbf8f', bevel: 0.5, uv: 30, solid: false }); b.cyl(0, -9, 0, 1, 0.9, 11, { mat: 'cloth', tint: '#8a3a2e', seg: 8, solid: false }); });
    case 'can': { const g = piece('i-can', (b) => { b.lathe(0, -13, 0, [[5, 0], [5.4, 1], [5.4, 9], [3.6, 11.4], [3.9, 13]], { mat: 'metal', tint: '#d7dad6', seg: 16, solid: false }); b.cyl(0, -1, 0, 3.4, 3, 1.6, { mat: 'metal', tint: '#c2c6c2', seg: 14, solid: false }); ring(b, 0, 1.2, 4.6, 0.32, 'metal', '#9da19d', 0, 16); }); g.scale.setScalar(0.62); return g; }
    case 'bundle': return piece('i-bundle', (b) => { b.lathe(0, -12, 0, [[1, 0], [6, 1.6], [7.4, 5], [5, 8.4], [1.6, 10]], { mat: 'cloth', tint: '#f0e4c8', seg: 12, solid: false }); for (const s of [-1, 1]) b.box(s * 2.6, -3.4, 0, 5, 2.6, 1.8, { mat: 'cloth', tint: '#c8463a', bevel: 0.7, roll: s * 0.5, solid: false }); });
    case 'mugdar': return piece('i-mugdar', (b) => { b.lathe(0, -34, 0, [[2, 0], [5.6, 2.4], [6.6, 12], [4.4, 19], [1.5, 23], [1.4, 32], [2.1, 34]], { mat: 'timber', tint: '#a5723f', seg: 14, solid: false }); for (const y of [-26, -20]) b.cyl(0, y, 0, 6.8, 6.6, 1, { mat: 'metal', tint: '#6f6a5e', seg: 14, solid: false }); });
    case 'dhol': return piece('i-dhol', (b) => { b.lathe(-6, -14, 0, [[8.6, 0], [10.4, 7], [10.4, 13], [8.6, 20]], { mat: 'timber', tint: '#a4512f', seg: 18, solid: false }); for (const y of [-14.6, 5.4]) b.cyl(-6, y, 0, 8.9, 8.9, 1.2, { mat: 'cloth', tint: '#efe0c0', seg: 18, solid: false }); for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.2832; bar(b, [-6 + Math.sin(a) * 9, -14, Math.cos(a) * 9], [-6 + Math.sin(a + 0.34) * 9, 6, Math.cos(a + 0.34) * 9], 0.3, 'cloth', '#e8d9b0', 4); } });
    case 'bangles': return piece('i-bangles', (b) => { for (let i = 0; i < 5; i++) b.cyl(0, 4 + i * 0.9, -1, 2.5, 2.5, 0.6, { mat: 'glow', tint: '#4fae6a', seg: 14, open: true, solid: false }); });
  } return null;
}
