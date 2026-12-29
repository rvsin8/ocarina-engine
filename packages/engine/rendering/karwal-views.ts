import * as THREE from 'three';
import type { SceneBuilder } from '@world/scenes/builder';
import type { Mat } from '@world/scenes/builder';
import { patch } from './look';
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
function sedan(piece: Piece, key: string, paint: string, cab: boolean): Out {
  const g = new THREE.Group(), tilt = new THREE.Group(), chrome = '#cfd3d6'; const body = piece('sedan-' + key, (b) => {
    // Long bonnet, upright glass, a boot you could sleep in.
    const shell: [number,number][] = [[92,13],[94,24],[92,31],[88,33.6],[49,37.5],[34,38.5],
      [-40,38.5],[-84,35.7],[-89,34.3],[-91,31],[-92,19],[-89,12.4]];
    // Cut actual wheel wells. The sill falls between the two arches.
    for (const z of [-56,58]) for(let j=0;j<=10;j++) {
      const a = Math.PI*(1-j/10);
      shell.push([z+14.6*Math.cos(a),11.2+15.8*Math.sin(a)]);
    }
    prism(b, 'paint', shell, 33.4, paint, {inset:2.3});
    prism(b, 'dark', [[89,8],[88,30],[-88,30],[-89,8]], 23.7, '#ffffff');
    prism(b, 'glass', [[32,37.5],[14,56.5],[-38,57],[-56,37.5]],29.6,'#8394ae',{inset:5});
    prism(b, 'paint', [[15,56],[13,58.1],[9,59.5],[-7,60.5],[-33,60],[-38,58.4],[-40,56]],26.1,paint,{inset:1.8});
    for(const s of [-1,1]) for(const [z0,y0,z1,y1] of [[32,37.5,13.4,57],[-10,38,-11,57.5],[-56,37.5,-38.4,57]])
      bar(b,[s*29.4,y0,z0],[s*25,y1,z1],1.45,'paint',paint,6);
    b.box(0, 13, 95, 68, 6, 5, { mat: 'metal', tint: chrome, bevel: 1.4, solid: false }); b.box(0, 13, -94, 68, 6, 5, { mat: 'metal', tint: chrome, bevel: 1.4, solid: false }); b.box(0, 21, 93.6, 34, 9, 1.6, { mat: 'metal', tint: '#6d7276', bevel: 0.4, solid: false }); for (let i = -4; i <= 4; i++) b.box(i * 3.6, 21, 94.6, 0.9, 9, 0.8, { mat: 'metal', tint: chrome, bevel: 0, solid: false });
    for (const s of [-1, 1]) { b.cyl(s * 25, 26 - 2.4 / 2, 93, 5, 5, 2.4, { mat: 'glow', tint: '#fff3cf', pitch: Math.PI / 2, seg: 16, solid: false }); b.cyl(s * 25, 26 - 2.4 / 2, 92.4, 5.9, 5.9, 2.4, { mat: 'metal', tint: chrome, pitch: Math.PI / 2, seg: 16, solid: false }); b.box(s * 33, 27, 0, 0.8, 1.4, 170, { mat: 'metal', tint: chrome, bevel: 0, solid: false }); b.box(s * 35.6, 40, 26, 6, 4, 2, { mat: 'metal', tint: chrome, bevel: 0.6, solid: false }); for (const z of [-24, 12]) b.box(s * 33.4, 31, z, 1.4, 1.4, 5, { mat: 'metal', tint: chrome, bevel: 0.3, solid: false }); }
    if (cab) {
      // The rolled steel arches, the return of the bumper and the black
      // overriders catch different pools of light as we pass a shop.
      for (const side of [-1,1]) {
        for (const z of [-56,58]) {
          const rim: [number,number][] = [];
          for (const [r,dir] of [[15.4,1],[13.65,-1]]) for(let i=0;i<=12;i++){
            const a=Math.PI*(dir>0?i/12:1-i/12);
            rim.push([z+Math.cos(a)*r,11.65+Math.sin(a)*(r+.8)]);
          }
          prism(b,'metal',rim,.74,chrome,{x:side*33.1});
        }
        b.box(side*31.9,13,-87.8,4.6,6,13,{mat:'metal',tint:chrome,bevel:1,solid:false});
        b.box(side*18.4,11.3,-95.1,3.8,9.6,4.1,{mat:'dark',bevel:.85,solid:false});
        b.box(side*25,12.6,-82.2,10,1,12,{mat:'dark',solid:false});
        b.box(side*31.9,37.65,-10.7,1.1,1.1,95,{mat:'metal',tint:chrome,solid:false});
        b.box(side*25.3,56.3,-12.5,1.8,1.1,55,{mat:'metal',tint:chrome,solid:false});
        b.box(side*33.1,12,-1.3,1.8,2.1,84,{mat:'metal',tint:chrome,solid:false});
        b.box(side*31.9,33,-83,1.65,1.75,11,{mat:'paint',tint:'#e9872d',solid:false});
        for(const z of [-37,-10,29]) bar(b,[side*33.65,14,z],[side*31.5,37.5,z],.21,'dark','#585375',4);
        // Glazed quarter light and C pillar.
        prism(b,'paint',[[-53,38],[-36,55.8],[-32.5,55.8],[-44,38]],1.05,paint,{x:side*26.6});
      }
      b.box(0,60,-6,28,1.4,10,{mat:'dark',bevel:.6,solid:false});
      b.box(0,12.8,-96.3,64,1.1,1.4,{mat:'dark',solid:false});
      b.box(0,20,-91.7,61,14.5,1.9,{mat:'paint',tint:'#daa01d',bevel:.9,solid:false});
      b.box(0,31.7,-92.7,15,.9,.9,{mat:'metal',tint:chrome,solid:false});
      b.box(0,30.6,-92.6,3,2,.9,{mat:'gold',tint:'#f6e2a7',solid:false});
      b.cyl(-25,7,-91,1.55,1.55,12,{mat:'metal',pitch:Math.PI/2,seg:10,solid:false});
      // Chrome lip and rubber trim, with the window heater following the
      // same slope as the rear glass rather than floating above it.
      b.box(0, 34.7, -88, 61, 1.1, 2, { mat: 'metal', tint: chrome, bevel: .3, solid: false });
      b.box(0, 19.5, -92, 63, 1.4, 1, { mat: 'dark', solid: false });
      b.box(0, 24.5, -93.1, 19, 8.5, 1.5, { mat: 'metal', tint: chrome, bevel: .6, solid: false });
      for (let j = 1; j < 8; j++) {
        b.box(0, 37.5 + j * 19.5 / 8, -56.2 + j * 18 / 8, 55 - j, .16, .24,
          { mat: 'metal', tint: '#8a7878', solid: false });
      }
      for (const side of [-1, 1]) {
        b.box(side * 25, 23.4, -93, 13.6, 7.95, 1.3, { mat: 'metal', tint: chrome, bevel: .4, solid: false });
        b.box(side * 25, 24.5, -94.7, .68, 6, .45, { mat: 'dark', solid: false });
        b.box(side * 16.6, 24.7, -93.2, 3.3, 5.6, 1.3, { mat: 'paint', tint: '#fbe4c6', solid: false });
        bar(b, [side * 28.2, 37.6, -56.6], [side * 25, 57.3, -38.6], .62, 'metal', chrome);
        bar(b, [side * 27.4, 37.6, -56.6], [side * 27.4, 35.1, -87.5], .32, 'dark', '#161c33');
      }
    }
    b.box(0, 38, -28, 46, 13, 9, { mat: 'cloth', tint: '#5a2a26', bevel: 3, solid: false }); b.box(0, 38, 2, 46, 13, 8, { mat: 'cloth', tint: '#5a2a26', bevel: 3, solid: false }); ring(b, 18, 42, 5.4, 0.6, 'dark', '#ffffff', 13.5, 16);
  }), wheel = () => piece('sedan-wheel', (b) => { b.cyl(0, -9 / 2, 0, 12, 12, 9, { mat: 'dark', roll: -Math.PI / 2, seg: 22, solid: false }); for (const s of [-1, 1]) { b.cyl(s * 4.4, -0.7 / 2, 0, 7, 6.4, 0.7, { mat: 'metal', tint: chrome, roll: (-s * Math.PI) / 2, seg: 18, solid: false }); for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.2832; b.box(s * 5.1, Math.sin(a) * 4 - 0.8, Math.cos(a) * 4, 0.5, 1.6, 1.6, { mat: 'dark', bevel: 0, solid: false }); } } }), ws = [wheel(), wheel(), wheel(), wheel()], hubs = ws.map((w, i) => { const h = new THREE.Group(); h.position.set(i % 2 ? 29 : -29, 12, i < 2 ? 58 : -56); h.add(w); return h; }); tilt.add(body); g.add(tilt, ...hubs);
  // Body and wheels come from the shared piece cache. Lamps, taxi sign, checks and beam belong to this car.
  const owned = new Set<THREE.Material | THREE.BufferGeometry>();
  const part = (geometry: THREE.BufferGeometry, material: THREE.Material) => {
    owned.add(geometry);
    owned.add(material);
    return new THREE.Mesh(geometry, material);
  };
  const tail = new THREE.MeshStandardMaterial({ color: '#7a1712', emissive: '#ff2a18', emissiveIntensity: 0.5, roughness: 0.4 }); patch(tail, { key: 'tail' }); for (const s of [-1, 1]) { const m = part(new THREE.BoxGeometry(12, 6, 1.6), tail); m.position.set(s * 25, 27.5, cab ? -94 : -91.4); tilt.add(m); }
  let roof: THREE.MeshStandardMaterial | null = null; if (cab) { TAXI ??= canvas(256, 80, (c) => { c.fillStyle = '#fff2c4'; c.fillRect(0, 0, 256, 80); c.fillStyle = '#1d1a16'; c.font = '700 58px "Arial Narrow", Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('TAXI', 128, 43); }); CHECK ??= canvas(128, 16, (c) => { for (let i = 0; i < 16; i++) for (let j = 0; j < 2; j++) { c.fillStyle = (i + j) % 2 ? '#17150f' : '#f4d98a'; c.fillRect(i * 8, j * 8, 8, 8); } }); roof = patch(new THREE.MeshStandardMaterial({ map: TAXI, emissive: '#ffd98a', emissiveMap: TAXI, emissiveIntensity: 1.3 }), { key: 'taxi-roof' }); const r = part(new THREE.BoxGeometry(26, 8, 9), roof); r.position.set(0, 65, -6); tilt.add(r); const cm = patch(new THREE.MeshStandardMaterial({ map: CHECK, roughness: 0.6 }), { key: 'taxi-check' }); CHECK.repeat.set(2, 1); for (const s of [-1, 1]) { const q = part(new THREE.PlaneGeometry(120, 3.6), cm); q.rotation.y = (s * Math.PI) / 2; q.position.set(s * 33.2, 23.6, -4); tilt.add(q); } }
  // Pools of light on the road. Two soft cards cost far less than two spot lights.
  const beam = part(new THREE.PlaneGeometry(150, 260).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 u; void main(){ float d = 1. - u.y; float w = abs(u.x - .5) * 2.; float a = (1. - smoothstep(.1, 1., w / (.35 + d * .65))) * (1. - smoothstep(.25, 1., d)) * smoothstep(0., .12, d); gl_FragColor = vec4(vec3(1., .86, .6) * a * .42, 1.); }' })); beam.position.set(0, 1.2, 218); beam.renderOrder = 3; g.add(beam);
  let spill: THREE.ShaderMaterial | undefined;
  if (cab) {
    // The city is cold, but the yellow enamel still catches street light.
    body.traverse((mesh) => {
      if (!(mesh instanceof THREE.Mesh)) return;
      if(mesh.material.transparent || mesh.material.userData.surface === 'metal') {
        const glass=mesh.material.transparent;
        const trim=mesh.material.clone() as THREE.MeshStandardMaterial;
        trim.roughness=glass ? .16 : .28;
        trim.envMapIntensity=1.35;
        if(glass) trim.opacity=.64;
        mesh.material=patch(trim,{key:glass?'cab-window':'cab-trim',rim:.13,
          vpars:'varying vec3 vPanel;',vertex:'vPanel = position;',pars:'varying vec3 vPanel;',
          emissive:glass ? `
            float rim = smoothstep(18.,28.,abs(vPanel.x)+vn3(vPanel*.27)*3.);
            float streak = vn3(vec3(vPanel.x*.046,vPanel.y*.23,1.));
            float heater = smoothstep(.63,.85,streak)*.15;
            totalEmissiveRadiance += vec3(.13,.19,.31)*(.16+.58*rim+heater);
            totalEmissiveRadiance += vec3(.35,.28,.23)*pow(streak,4.)*.25;
          ` : `
            float line = smoothstep(15.,18.,vPanel.y)+.40*smoothstep(.80,.97,sin(vPanel.y*1.4));
            totalEmissiveRadiance += vec3(.12,.13,.17)*(.16+line*.45);
          `});
        owned.add(trim);
        return;
      }
      if (mesh.material.userData.surface !== 'paint') return;
      const enamel = mesh.material.clone() as THREE.MeshStandardMaterial;
      enamel.roughness = .31;
      enamel.emissive.set('#a3590b');
      enamel.emissiveIntensity = .49;
      mesh.material = patch(enamel, { key: 'cab-enamel', rim: .18,
        vpars:'varying vec3 vPanel;',vertex:'vPanel = position;',pars:'varying vec3 vPanel;',
        emissive:`
          float grit_ = vn3(vPanel*.76);
          float salt_ = 1.-smoothstep(12.,22.,vPanel.y+9.*(grit_-.5));
          float sweep_ = smoothstep(34.,40.,vPanel.y);
          diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.17,.11,.08)*(.65+grit_),salt_*.74);
          totalEmissiveRadiance *= (.9+.26*sweep_-.55*salt_);
          totalEmissiveRadiance += vec3(.065,.066,.10)*sweep_*(.5+.5*vn3(vWPos*.002));
        ` });
      owned.add(enamel);
    });
    PLATE ??= canvas(288, 108, (ctx) => {
      ctx.fillStyle = '#ffe4a6'; ctx.fillRect(0, 0, 288, 108);
      ctx.fillStyle = '#18233b'; ctx.textAlign = 'center';
      ctx.font = 'bold 21px sans-serif'; ctx.fillText('NEW YORK', 144, 25);
      ctx.font = 'bold 68px monospace'; ctx.fillText('4K-071', 144, 91);
    });
    const plate = part(new THREE.PlaneGeometry(16.8, 6.3), new THREE.MeshStandardMaterial({
      map: PLATE, emissiveMap: PLATE, emissive: '#fff6de', emissiveIntensity: .55,
    }));
    plate.rotation.y = Math.PI;
    plate.position.set(0, 24.5, -94.0);
    tilt.add(plate);
    // Both tail lights on one plane. Fade the halo with the viewing angle.
    spill = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { brake: { value: 0 } },
      vertexShader: `
        varying vec2 pos;
        varying float angle;
        void main() {
          pos = position.xy;
          vec4 p = modelViewMatrix * vec4(position, 1.);
          angle = max(0., dot(normalMatrix * normal, normalize(-p.xyz)));
          gl_Position = projectionMatrix * p;
        }`,
      fragmentShader: `
        varying vec2 pos;
        varying float angle;
        uniform float brake;
        void main() {
          vec2 d = vec2(abs(pos.x) - 25., pos.y) / vec2(18., 13.);
          float light = pow(max(0., 1. - length(d)), 2.);
          gl_FragColor = vec4(vec3(1., .08, .018) * light * angle * (.45 + brake), 1.);
        }`,
    });
    const halo = part(new THREE.PlaneGeometry(86, 26), spill);
    halo.position.set(0, 27.5, -95.3);
    halo.rotation.y = Math.PI;
    halo.renderOrder = 4;
    tilt.add(halo);
  }
  g.traverse((o) => {
    if (o instanceof THREE.Mesh && o !== beam && o.material !== spill) o.castShadow = true;
  });
  return {
    root: g,
    update(v) {
      const roll = v('roll'), brake = v('brake');
      for (const w of ws) w.rotation.x = roll;
      hubs[0].rotation.y = hubs[1].rotation.y = -v('steer');
      tilt.rotation.x = v('pitch');
      g.userData.brake = brake;
      tail.emissiveIntensity = .49 + brake * 2.4;
      if (spill) spill.uniforms.brake.value = brake;
      if (roof) roof.emissiveIntensity = .3 + v('roof') * 1.1;
    },
    dispose() { for (const resource of owned) resource.dispose(); owned.clear(); },
  };
}
/** Wood that has settled, flames that lean with the wind, and the light they throw. */
function bonfire(piece: Piece): Out {
  const g = new THREE.Group(), logs = piece('fire-logs', (b) => { for (let i = 0; i < 11; i++) { const a = (i / 11) * 6.2832 + (i % 3) * 0.2, r = 32 + (i % 4) * 5; bar(b, [Math.sin(a) * r, 2, Math.cos(a) * r], [Math.sin(a) * 4, 30 + (i % 3) * 9, Math.cos(a) * 4], 3.4 + (i % 2), 'timber', i % 3 ? '#4a3021' : '#2a1c16', 8); } b.lathe(0, -1, 0, [[44, 0], [38, 3], [20, 5]], { mat: 'ember', tint: '#a86a4a', seg: 20, solid: false }); for (let i = 0; i < 14; i++) { const a = (i / 14) * 6.2832; b.box(Math.sin(a) * 48, -2, Math.cos(a) * 48, 11, 8, 9, { mat: 'rock', tint: '#8a7a6c', yaw: a * 2, bevel: 2, solid: false }); } });
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { t: { value: 0 }, s: { value: 0 } }, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `varying vec2 u; uniform float t, s; float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);} float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main() {
  float y = u.y;
  // Each sheet breaks up at a different height. Wider, slower eddies
  // lift the base and the finer tongues peel off as they rise.
  float eddy = n(vec2(u.x * 3. + s, y * 3. - t * 1.8));
  float x = (u.x - .5) * 2. + (eddy - .5) * (.18 + y * .85) - .19 * y;
  vec2 p = vec2(5. * x + s, y * 3.8 - t * 3.);
  float heat = .58 * n(p) + .28 * n(p * 2.1 + eddy) + .14 * n(p * 4.5);
  float fuel = 1. - y - abs(x) * .87 + (heat - .54) * 1.1 + .16 * (eddy - .5);
  float f = smoothstep(.04, .28, fuel) * smoothstep(0., .17, y) *
    (1. - smoothstep(.80, 1., y)) * (1. - smoothstep(.76, 1., abs(2. * u.x - 1.)));
  vec3 c = mix(vec3(.98,.085,.008), vec3(1.,.52,.045), smoothstep(.16,.50,fuel));
  c = mix(c, vec3(1.,.91,.48), smoothstep(.48,.84,fuel));
  gl_FragColor = vec4(c * f * .81, 1.);
}` });
  const cards: THREE.Mesh[] = []; for (let i = 0; i < 5; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(76 - i * 6, 128 - i * 11).translate(0, 58 - i * 5, 0), mat.clone()); (m.material as THREE.ShaderMaterial).uniforms.s.value = i * 3.7; m.rotation.y = (i / 5) * Math.PI; m.renderOrder = 6; cards.push(m); g.add(m); } const l = new THREE.PointLight('#ff8f3c', 2600, 760, 1.25); l.position.y = 58; g.add(logs, l); let next = 0;
  mat.dispose();
  return {
    root: g,
    update(_v, time, dt, emit) {
      for (const c of cards) (c.material as THREE.ShaderMaterial).uniforms.t.value = time;
      l.intensity = 2600 * (1 + .16 * Math.sin(time * 9.1) + .1 * Math.sin(time * 23.7));
      next -= dt;
      if (next <= 0) {
        next = .09;
        emit('updraft', { x: g.position.x, y: g.position.y + 56, z: g.position.z });
      }
    },
    dispose() { for (const c of cards) { c.geometry.dispose(); (c.material as THREE.Material).dispose(); } },
  };
}
/** Water let into a furrow. It arrives, rather than appearing. */
function flow(tag: Record<string, string>): Out {
  const pts = tag.pts.split(';').map((q) => q.split(',').map(Number) as [number, number, number]), geo = streamGeometry(pts, Number(tag.half)), mat = streamMaterial({ shallow: '#927448', deep: '#59726a', sky:'#d1e0e0', half:Number(tag.half), fill: true }), m = new THREE.Mesh(geo, mat); m.renderOrder = 2; const g = new THREE.Group(); g.add(m); return { root: g, update(v) { mat.uniforms.uReach.value = .645+.355*v('fill'); }, dispose() { geo.dispose(); mat.dispose(); } };
}
function sparrow(piece: Piece): Out {
  const g = piece('sparrow', (b) => { b.lathe(0, 0, 0, [[0.4, 0], [2.4, 1.4], [2.7, 3.4], [1.8, 5.4], [0.5, 6.2]], { mat: 'cloth', tint: '#a8805a', seg: 10, solid: false }); b.lathe(0, 4.6, 1.1, [[0.5, 0], [1.6, 0.9], [1.5, 2.1], [0.3, 3]], { mat: 'cloth', tint: '#7a5238', seg: 10, solid: false }); b.box(0, 5.7, 3, 0.6, 0.6, 1.4, { mat: 'dark', bevel: 0.1, solid: false }); b.box(0, 2.2, -4, 1.6, 0.6, 5, { mat: 'cloth', tint: '#5f4330', bevel: 0.2, pitch: 0.3, solid: false }); for (const s of [-1, 1]) { b.box(s * 2.3, 2, -0.6, 0.7, 2.6, 4.6, { mat: 'cloth', tint: '#6d4a32', bevel: 0.3, solid: false }); b.cyl(s * 0.8, -1.4, 0.2, 0.15, 0.15, 1.8, { mat: 'dark', seg: 4, solid: false }); } }), id = Math.random() * 9; const w = new THREE.Group(); w.add(g); return { root: w, update(_v, t) { const k = Math.sin(t * 2.1 + id * 7), hop = Math.max(0, Math.sin(t * 5.3 + id * 3)) * (Math.sin(t * 0.7 + id) > 0.6 ? 1.6 : 0); g.position.y = hop; g.rotation.y = Math.round(k * 1.4) * 0.7; g.rotation.x = Math.sin(t * 3 + id) > 0.8 ? 0.5 : 0; } };
}
/** The motif: seven strokes of a nail, fresh brick showing through the dirt. */
function mark(tag: Record<string, string>): Out {
  const parts: [[number, number][], number][] = [
    [[[-7,.5],[-3,-2.6],[2,-2.2],[5,1],[5.4,3.6]],.37],
    [[[5.4,3.6],[4,5.6],[1.8,5],[.4,2.8],[-3,1.6],[-7,.5]],.34],
    [[[5.4,4.4],[7.2,3.9]],.3],[[[-2.6,1.2],[-.4,-.6],[2.2,.2]],.28],
    [[[-.6,-2.6],[-.9,-5]],.26],[[[1,-2.4],[.9,-4.8]],.26],
    [[[-7,.5],[-10,1.8]],.34],[[[3.5,3.85],[3.89,4.03]],.35],
  ];
  if(tag.lamp) parts.push([[[7.4,3.4],[7.6,.6]],.2],[[[6.2,.4],[7.6,-1.4],[9,.4],[6.2,.4]],.3],
    [[[7.6,1.2],[7.2,2.2],[7.7,3]],.2]);
  // A nail lifts a pale edge along one side and leaves a dark groove
  // behind it. Broad, flat chips die away at the ends of each stroke.
  const g=new THREE.Group(), P:number[]=[], C:number[]=[], I:number[]=[];
  const colour=['#532317','#712f22','#ffd3a0','#f8bc8e'].map(x=>new THREE.Color(x));
  for(const [k,[points,width]] of parts.entries()) {
    const curve=new THREE.CatmullRomCurve3(points.map(([x,y])=>new THREE.Vector3(x,y,0)));
    const n=Math.max(3,Math.ceil(curve.getLength()*1.6));
    for(let j=0;j<=n;j++) {
      const t=j/n,v=curve.getPoint(t),u=curve.getTangent(t);
      const w=width*(1+.13*Math.sin(k*47+j*17))*(.24+.76*Math.min(1,6*t,6-6*t));
      const offset=.18*w*Math.cos(j*18+k);
      const start=P.length/3;
      for(const [i,x] of [-1.37,-.56,-.27,.91].entries()) {
        const d=x*w+offset;
        P.push(v.x+u.y*d,v.y-u.x*d,.024+.009*k+(i===1?-.016:0));
        const c=colour[i]; C.push(c.r,c.g,c.b);
        if(i && j) {
          const a=start+i;
          I.push(a-5,a-4,a-1, a-4,a,a-1);
        }
      }
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(P,3));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(C,3));
  geo.setIndex(I); geo.computeVertexNormals();
  const mat=patch(new THREE.MeshStandardMaterial({vertexColors:true,roughness:1,
    emissive:tag.lit?'#ffb968':'#a65c36',emissiveIntensity:tag.lit?.5:.31}),
    {key:'mark',emissive:'totalEmissiveRadiance *= vColor.rgb;'});
  g.add(new THREE.Mesh(geo,mat)); g.scale.setScalar(1.25);
  return {root:g, update(_v,t) { if(tag.lit) mat.emissiveIntensity=.45+.2*Math.sin(t*1.7); },
    dispose() { geo.dispose(); mat.dispose(); }};
}

/** Hollow section through a turned object. Glass has no disk at the top
 * or bottom. The little wind-blown flame carries its own colour gradient. */
function turned(b:SceneBuilder,mat:Mat,rows:[number,number,string,number?][],n=16) {
  const p:ReturnType<typeof V>[]=[],nrm:ReturnType<typeof V>[]=[],cols:number[][]=[],tris:number[][]=[];
  for(const [j,[y,r,shade,off=0]] of rows.entries()) {
    const colour=new THREE.Color(shade).multiplyScalar(mat==='glow'?4.6:1).toArray();
    for(let i=0;i<n;i++) {
      const a=i*Math.PI*2/n,x=Math.cos(a),z=Math.sin(a),v=j*n+i,w=j*n+(i+1)%n;
      p.push(V(x*r+off,y,z*r)); nrm.push(V(x,0,z)); cols.push(colour);
      if(j) tris.push([v-n,v,w-n],[w-n,v,w]);
    }
  }
  b.poly(mat,p,tris,{nrm,cols,solid:false});
}
// One pressed-brass lamp. The portable version hangs from the centre of
// the bail, the other sits on its foot. The flame shows between the ribs.
function lantern(piece:Piece, carried:boolean) {
  const shell = piece('punched-lantern', b => {
    const brass = {mat:'brass' as const,tint:'#e5a453',seg:16,solid:false as const};
    const rim = {mat:'metal' as const,tint:'#674835',seg:16,solid:false as const};
    b.lathe(0,0,0,[[.1,0],[5.5,0],[5.8,.6],[5,1.2],[5.2,2.7],[4.2,3.6],[.4,3.8]],brass);
    b.cyl(0,1.2,0,5.22,5.22,.44,rim);
    b.cyl(0,3.48,0,2.45,1.72,.79,brass);
    b.cyl(0,4.18,0,1.02,.72,.7,rim);
    turned(b,'chimney',[[3.56,2.45,'#8d541e'],[4.96,3.59,'#f6c270'],
      [7.04,3.23,'#ffe6b0'],[10.04,2.57,'#ffda99'],[12,2.44,'#bd813c']]);
    // Rolled lips, punched vents, a thumbwheel for the wick.
    b.cyl(0,3.46,0,4.32,4.36,.26,rim);
    b.cyl(0,11.52,0,3.62,3.72,.31,brass);
    bar(b,[3.1,2,0],[5.98,2,0],.32,'metal','#ab6f38');
    bar(b,[5.66,2,0],[6.26,2,0],.87,'brass','#995026',12);
    for(let i=0;i<16;i++) {
      const a=i*Math.PI/8;
      b.box(2.83*Math.sin(a),14.19,2.83*Math.cos(a),.46,.87,.12,
        {mat:'metal',tint:'#2d1722',solid:false,yaw:a,bevel:0});
    }
    b.lathe(0,11.9,0,[[4.9,0],[4.9,.5],[2.9,2.1],[2.6,4.4],[.2,4.6]],brass);
    b.cyl(0,14.2,0,2.85,2.85,.8,rim);
    for(let i=0;i<6;i++) {
      const a = i*Math.PI/3+.16;
      bar(b,[4.85*Math.cos(a),3,4.85*Math.sin(a)],[4*Math.cos(a),12.5,4*Math.sin(a)],.31,'metal','#805837',6);
    }
    for(const s of [-1,1]) {
      bar(b,[0,12,4*s],[0,18,4.8*s],.34,'metal','#86634b');
      bar(b,[0,18,4.8*s],[0,21,2.25*s],.34,'metal','#86634b');
    }
    bar(b,[0,21,-2.25],[0,21,2.25],.46,'metal','#be905c');
  });
  const w = new THREE.Group();
  const flame=piece('wick-flame',b=>turned(b,'glow',[
    [0,.53,'#ba2611'],[.61,1.19,'#ffc72a'],[1.67,1.39,'#ffffd2'],
    [2.84,1.04,'#ffdc47',.13],[4.4,.46,'#ff7227',.29],[5.75,.02,'#bf3911',.13]],12));
  flame.position.y=4.7;
  shell.add(flame); w.userData.flame=flame;
  const scale = carried ? .69 : 1;
  shell.scale.setScalar(scale);
  if(carried) shell.position.y = -21*scale;
  if (carried) {
    const halo = new THREE.PointLight('#ffb052',142,123,1.48);
    halo.position.set(0,-9.64,0); w.add(halo);
  }
  w.add(shell);
  return w;
}
export function wick(root:THREE.Object3D,t:number,air=1) {
  const f=root.userData.flame as THREE.Object3D|undefined;
  if(!f) return;
  const flutter=air*(Math.sin(8*t)+.41*Math.sin(19.1*t)+.3*Math.cos(23*t));
  f.rotation.z=.15*flutter;
  f.scale.set(1-.061*flutter,1+.12*flutter,1-.069*flutter);
}
export const carriedLamp = (piece:Piece) => lantern(piece,true);
// Just one serving dish is in use at a time. Its contents change with
// the house. A raised pressed edge catches the light over the threshold.
export function treats(piece:Piece, kind:number) {
  return piece('lohri-'+kind,b=>{
    const gold={mat:'brass' as const,tint:'#c98c49',seg:24,solid:false};
    b.lathe(0,0,0,[[.05,0],[4.2,0],[5.9,.85],[6.2,.90],[6.26,1.21],
      [5.86,1.23],[5.53,1.05],[4.42,.40],[.05,.40]],gold);
    b.cyl(0,.38,0,4.9,5,.22,{...gold,tint:'#f0c092'});
    const paint={mat:'paint' as const,solid:false,bevel:0};
    if(kind===1 || kind===4) {
      // Blocks of gur and cut sheets of peanut brittle.
      const thin=kind===4;
      for(let i=0;i<12;i++){
        const h=thin?.50:1.18, row=i<8?0:1;
        const a=i*.785;
        const x=row?1.47*Math.cos(a*2):3.15*Math.cos(a);
        const z=row?1.47*Math.sin(a*2):3.15*Math.sin(a);
        const y=.55+row*h;
        b.box(x,y,z,thin?2.65:1.83,h,thin?2.23:1.7,
          {...paint,tint:i%2?'#e59948':'#bb682c',bevel:.11,yaw:-a+.28,pitch:.045*i});
        for(const t of [-1,1]) b.box(x+t*.46,y+h-.03,z-t*.26,.47,.14,.33,
          {...gold,tint:'#ffdda1',bevel:0,yaw:a});
      }
    } else {
      // Peanuts in their shells and pale discs of rewri.
      for(let i=0;i<34;i++) {
        const a=i*2.39996, r=4.15*Math.sqrt(i/34);
        const x=r*Math.cos(a),z=r*Math.sin(a),y=.55+.96*(1-r/4.15);
        if(kind===2) {
          for(const s of [-1,1]) b.lathe(x+s*.37*Math.sin(2*a),y,z+s*.37*Math.cos(2*a),
            [[.32,0],[.53,.42],[.36,.88],[.12,1]],{...paint,seg:6,tint:i%3?'#d98b48':'#e7af65'});
        } else {
          b.lathe(x,y,z,[[.42,0],[.86,.27],[.76,.55],[.13,.7]],
            {...gold,tint:i%5?'#ffe3a4':'#e4b56f',seg:7});
        }
      }
    }
  });
}

// Only on the winning branch. Each marigold is a lobed head with
// warmer centres. Build both loops in chest coordinates, as one draw.
export function marigolds(piece:Piece) {
  return piece('mala',b=>{
    for(const side of [-1,1]) for(let i=0;i<13;i++){
      const t=i/12;
      const x=side*(.54+3.64*Math.sin(1.72*t));
      const y=-5.9+14.84*t;
      const z=5.96+.47*Math.sin(t*4.3)-5.36*Math.pow(t,6);
      const head=i%5===2 ? '#bc4020' : i%6 ? '#f2941e':'#ffbb27';
      const light=i%5===2 ? '#e0571d':'#ffce38';
      for(let j=0;j<2;j++){
        const p=[V(x,y,z+1.07-j*2.07)];
        for(let k=0;k<12;k++) {
          const a=(k+i*.39)*Math.PI/6;
          const r=k%2 ? .84 : 1.26;
          p.push(V(x+r*Math.sin(a),y+r*Math.cos(a),z+(k%2?.32:0)));
        }
        const tris=[];
        for(let k=0;k<12;k++) tris.push(j?[0,1+k,1+(k+1)%12]:[0,1+(k+1)%12,1+k]);
        b.poly('cloth',p,tris,{solid:false,tint:j?head:light});
      }
      b.cyl(x,y-.77,z+.65,.52,.57,1.46,{seg:6,mat:'cloth',tint:head,solid:false});
    }
  });
}

/** The blue cloth ledger from the room in New York. A ticket still marks
 * one of the pages. Only the original book panel supplies the actual text. */
export function logbook(piece:Piece) {
  return piece('ledger-open',b=>{
    const ink='#5b6270', gilt='#daae5a', blue='#304465';
    for(const side of [-1,1]) {
      const leaf=(x:number,y:number,z:number,w:number,h:number,d:number,tint:string)=>{
        b.box(side*x,y+x*.133,z,w,h,d,{mat:'cloth',tint,roll:side*.132,bevel:0,solid:false});
      };
      leaf(3.1,0,0,6.29,.31,8.97,blue);
      leaf(3.07,.27,0,5.94,.42,8.55,'#e5cfa5');
      leaf(3.06,.71,0,5.91,.06,8.55,'#ffedca');
      leaf(3.08,.79,-2.79,5.31,.03,.08,'#a5694b');
      leaf(.91,.79,0,.04,.04,7.64,'#be635c');
      for(let j=0;j<9;j++) {
        const z=-2+j*.65;
        leaf(3.09,.79,z,5.23,.03,.041,'#889593');
        if(side<0 || j<2) {
          const w=1.35+(.5+.5*Math.sin(71*j))*1.08;
          leaf(4.13,.82,z-.15,w,.035,.125,ink);
          leaf(1.61,.82,z-.15,.72,.04,.085,ink);
        }
      }
      if(side<0) leaf(2.64,.25,4.55,2.1,.046,1.82,'#88bbd6');
    }
    b.cyl(.12,.23,-4.3,.28,.29,8.6,{mat:'cloth',tint:blue,pitch:Math.PI/2,seg:8,solid:false});
    for(const z of [-4.1,3.98]) b.box(0,.46,z,.64,.15,.22,{mat:'cloth',tint:gilt,solid:false,bevel:0});
  });
}

/** Thin blue paper, folded once. A line of tiny registration holes
 * separates the stub from the ruled section. No type at this scale. */
export function blueTicket(piece:Piece) {
  return piece('ticket-blue', b=>{
    const paper='#96ccea', ink='#284962', print='#567796';
    for (const side of [-1,1]) b.at(0,.41,0,Math.PI/2,()=>{
      const mark=(x:number,z:number,w:number,d:number,tint:string,y=.035,h=.036)=>{
        const bend=side*.16;
        b.box(x,y+Math.abs(x)*.16,z,w,h,d,{mat:'cloth',tint,roll:bend,bevel:0,solid:false});
      };
      mark(2.08*side,0,4.26,4.32,paper,-.05,.09);
      for(const z of [-1.76,1.74]) mark(side*2,z,3.81,.085,ink);
      mark(side*3.87,0,.084,3.48,ink);
      for(const z of [-.25,.69]) mark(side*1.53,z,2.85,.073,print);
      for(let j=0;j<9;j++) mark(3.12*side,-1.47+j*.37,.126,.16,ink);
      if(side===1) {
        for(let j=0;j<6;j++)mark(.4+.39*j,-.96,.19,.38,'#914238');
        mark(1.4,1.25,2,.1,print);
      } else {
        mark(-1.6,-1.13,2.3,.27,ink);
        mark(-1.6,-.7,1.41,.075,ink);
        for(let j=0;j<6;j++)mark(-.42-j*.46,1.25,.27,.35,ink);
      }
    });
  });
}

export function brassCap(piece:Piece) {
  return piece('brass-cap',b=>{
    const o={mat:'brass' as const,tint:'#f6c56a',seg:18,solid:false};
    b.lathe(0,0,0,[[.1,0],[2.55,0],[2.72,.55],[2.3,.85],[2.5,1.58],[1,2.26],[.1,2.3]],o);
    for(let j=0;j<9;j++){
      const a=j*2*Math.PI/9;
      b.box(Math.cos(a)*2.4,.84,Math.sin(a)*2.4,.32,.62,.31,
        {mat:'brass',tint:'#96502b',bevel:0,solid:false});
    }
  });
}
function lamp(piece:Piece):Out {
  const root = lantern(piece,false);
  const l = new THREE.PointLight('#ffac52',510,310,1.31);
  const cap=brassCap(piece);
  l.position.set(.75,8.6,.32); root.add(l,cap);
  let amount=0;
  return {root,update(v,t,dt) {
    amount=v('steady') ? Math.min(1,amount+dt/.9) : 0;
    const fit=amount*amount*(3-2*amount);
    cap.position.y=15.95+2.7*(1-fit);
    cap.rotation.y=fit*Math.PI*.91;
    const shake = .055-.047*fit;
    wick(root,t,1-.86*fit);
    l.intensity = 510 * (1+shake*(Math.sin(t*7)+.65*Math.sin(t*17)));
  }};
}

/** Everything the story puts in a scene that the first game had no need of. */
export function karwalView(m: string, tag: Record<string, string>, piece: Piece): Out | null {
  switch (m) {
    case 'bicycle': return bicycle(piece); case 'taxi': return sedan(piece, 'taxi', '#e8ac1e', true); case 'car': return sedan(piece, tag.tint, tag.tint, false); case 'bonfire': return bonfire(piece); case 'flow': return flow(tag); case 'sparrow': return sparrow(piece); case 'sparrow-mark': return mark(tag); case 'ledge-lamp': return lamp(piece);
    case 'ball': return { root: piece('cricket-ball', (b) => { b.lathe(0, -3, 0, [[0.4, 0], [2.4, 0.9], [3.1, 3], [2.4, 5.1], [0.4, 6]], { mat: 'paint', tint: '#a8322a', seg: 14, solid: false }); ring(b, 0, 0, 3.05, 0.24, 'cloth', '#f2e6cf', 0, 18); }), update() {} };
    case 'can': { const g = new THREE.Group(); g.add(karwalItem('can', piece)!); g.children[0].position.y = 13.43; return { root: g, update() {} }; } case 'stump': return { root: piece('stump', (b) => b.cyl(0, 0, 0, 1.1, 0.9, 26, { mat: 'timber', tint: '#d8b98a', seg: 8, solid: false })), update() {} };
  } return null;
}
/** What people carry. */
export function karwalItem(k: string, piece: Piece): THREE.Object3D | null {
  switch (k) {
    case 'bat': return piece('i-bat', (b) => { b.box(0, -30, 0, 4.4, 21, 1.7, { mat: 'planks', tint: '#dcbf8f', bevel: 0.5, uv: 30, solid: false }); b.cyl(0, -9, 0, 1, 0.9, 11, { mat: 'cloth', tint: '#8a3a2e', seg: 8, solid: false }); });
    case 'can': return piece('i-can',b=>{
      // The top of the bail is the child's grasp, also the suspension
      // point for the swing. Stop the hoop at two rivets under the lid.
      const tin={mat:'pewter' as const,tint:'#c8d1ca',seg:20,solid:false as const};
      b.lathe(0,-13.43,0,[[3.05,0],[3.59,.49],[3.65,6.3],[3.56,6.77],[2.48,7.78],[2.47,9.05]],tin);
      for(const y of [-12.96,-8.57,-7.55]) b.cyl(0,y,0,3.69,3.71,.29,{...tin,tint:'#93a09f'});
      b.lathe(0,-4.68,0,[[2.73,0],[2.71,.53],[1.26,.7],[1.06,1.05]],{...tin,tint:'#dee1d4'});
      ring(b,0,-3.18,3.18,.22,'pewter','#79837f',0,24);
      for(const s of [-1,1]) {
        b.box(0,-7.81,s*3.05,1.4,3.48,.53,{...tin,tint:'#8b9592',bevel:.21});
        b.cyl(0,-5.16,s*3.36,.47,.47,.76,{...tin,tint:'#b49a67',pitch:Math.PI/2});
      }
    });
    case 'bundle': return piece('i-bundle', (b) => { b.lathe(0, -12, 0, [[1, 0], [6, 1.6], [7.4, 5], [5, 8.4], [1.6, 10]], { mat: 'cloth', tint: '#f0e4c8', seg: 12, solid: false }); for (const s of [-1, 1]) b.box(s * 2.6, -3.4, 0, 5, 2.6, 1.8, { mat: 'cloth', tint: '#c8463a', bevel: 0.7, roll: s * 0.5, solid: false }); });
    case 'mugdar': return piece('i-mugdar', (b) => { b.lathe(0, -34, 0, [[2, 0], [5.6, 2.4], [6.6, 12], [4.4, 19], [1.5, 23], [1.4, 32], [2.1, 34]], { mat: 'timber', tint: '#a5723f', seg: 14, solid: false }); for (const y of [-26, -20]) b.cyl(0, y, 0, 6.8, 6.6, 1, { mat: 'metal', tint: '#6f6a5e', seg: 14, solid: false }); });
    case 'dhol': return piece('i-dhol', (b) => { b.lathe(-6, -14, 0, [[8.6, 0], [10.4, 7], [10.4, 13], [8.6, 20]], { mat: 'timber', tint: '#a4512f', seg: 18, solid: false }); for (const y of [-14.6, 5.4]) b.cyl(-6, y, 0, 8.9, 8.9, 1.2, { mat: 'cloth', tint: '#efe0c0', seg: 18, solid: false }); for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.2832; bar(b, [-6 + Math.sin(a) * 9, -14, Math.cos(a) * 9], [-6 + Math.sin(a + 0.34) * 9, 6, Math.cos(a + 0.34) * 9], 0.3, 'cloth', '#e8d9b0', 4); } });
    case 'bangles': return piece('i-bangles', (b) => { for (let i = 0; i < 5; i++) b.cyl(0, 4 + i * 0.9, -1, 2.5, 2.5, 0.6, { mat: 'glow', tint: '#4fae6a', seg: 14, open: true, solid: false }); });
  } return null;
}
