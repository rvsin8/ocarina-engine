import * as THREE from 'three';
import { SceneBuilder } from '@world/scenes/builder';
import type { Batch, Instance, Mat, SceneData, TerrainDef } from '@world/scenes/builder';
import type { Assets } from './assets';
import { FOLIAGE, FoliageKit } from './foliage';
import { FOG_FLAT, GRADE, look, patch } from './look';
import { streamGeometry, streamMaterial } from './stream';

interface MatDef { tex?: string; color?: string; metal?: number; rough?: number; glow?: string; glowK?: number; normal?: number; env?: number; opacity?: number; side?: THREE.Side; relief?: string; lit?: string }
const MATS: Record<Mat, MatDef> = {
  // Warm diffuse return under the last direct highlight. The scale of
  // the hammered metal in the village gates would swallow the fine ribs.
  siblings: { tex:'siblings', relief:'', lit:'siblings', glowK:.36, rough:.72 },
  chimney: { color:'#ffe6ac',rough:.15,metal:.19,env:1.4,opacity:.22 },
  // The campaign fades timber and paint when the camera enters a wall.
  // Hand tools and the body of the pump stay solid at the same distance.
  tool: { rough:.71 },
  pewter: { metal:.33, rough:.32, env:1.21 },
  brass: { metal:.37, rough:.34, env:1.16, glow:'#f6ab42', glowK:.22 },
  front: { tex: 'front', relief: '', lit: 'front-l', rough: 0.72, glowK: 1.15 }, brickpale: { tex: 'brick-pale', relief: 'brick-n' }, plaster: { tex: 'plaster' }, timber: { tex: 'timber' }, planks: { tex: 'planks' }, stone: { tex: 'stone', color: '#efe8dc' }, brick: { tex: 'brick' }, cobble: { tex: 'cobble', color: '#f3e9d8' }, roof: { tex: 'roof' }, thatch: { tex: 'thatch' }, metal: { tex: 'metal', metal: 0.8, rough: 0.55 }, gold: { tex: 'gold', metal: 0.9, rough: 0.6, env: 1.5 }, cloth: { tex: 'cloth', side: THREE.DoubleSide }, glass: { color: '#bcd6de', rough: 0.12, metal: 0.1, opacity: 0.34, env: 2 }, glow: { color: '#ffdf9e', glow: '#ffc46b', glowK: 1.5 }, paint: { tex: 'paint', rough: 0.6 }, crystal: { color: '#8fe4ff', glow: '#39b6ff', glowK: 0.8, rough: 0.15 }, moss: { tex: 'moss' }, dark: { color: '#0d0c0e', rough: 1, env: 0 }, leaf: { tex: 'moss' }, bark: { tex: 'bark' }, tile: { tex: 'tile', color: '#f6efe2' }, ember: { tex: 'ember', glow: '#ff8a2a', glowK: 2.2 }, photo: { tex: 'photo', rough: 0.4 }, rock: { tex: 'rock' }, dirt: { tex: 'dirt' },
};
/** One material per slot, shared by scenes and by puzzle pieces. */
export class MaterialLib {
  private m = new Map<string, THREE.MeshStandardMaterial>(); constructor(private a: Assets) {}
  get(k: Mat): THREE.MeshStandardMaterial {
    let m = this.m.get(k); if (m) return m; const d = MATS[k]; m = new THREE.MeshStandardMaterial({ color: d.color ?? '#ffffff', metalness: d.metal ?? 0, roughness: d.rough ?? 0.88, vertexColors: true, envMapIntensity: d.env ?? 0.8, side: d.side ?? THREE.FrontSide });
    m.userData.surface = d.tex ?? k;
    if (d.tex) {
      // The paint and cutaway passes must recognize this surface even before its WebP arrives.
      m.map = this.a.texture(d.tex); if (k !== 'photo' && d.relief !== '') m.normalMap = this.a.texture(d.relief ?? d.tex + '-n', { srgb: false }); } if (d.lit) { m.emissive = new THREE.Color('#ffffff'); m.emissiveMap = this.a.texture(d.lit); m.emissiveIntensity = d.glowK!; } if (d.glow) { m.emissive = new THREE.Color(d.glow); m.emissiveIntensity = d.glowK!; if (k === 'ember') m.emissiveMap = m.map; } if (d.opacity) { m.transparent = true; m.opacity = d.opacity; m.depthWrite = false; }
    if(k==='brass') {
      patch(m,{key:k,rim:.17,emissive:`
        vec3 Vbr=normalize(vViewPosition);
        vec3 reflected=reflect(-Vbr,normal);
        float equator=dot(reflected,mat3(viewMatrix)*vec3(0.,1.,0.));
        float horizon=1.-smoothstep(.04,.28,abs(equator-.13));
        float speck=vn3(vWPos*3.7);
        totalEmissiveRadiance=vColor.rgb*(totalEmissiveRadiance+vec3(.52,.32,.19)*
          (.24+.64*horizon+.16*smoothstep(.25,.79,equator)+.065*speck));
      `});
    } else if(k==='chimney') {
      patch(m,{key:k,rim:.08,emissive:`
        float lip=pow(1.-saturate(dot(normal,normalize(vViewPosition))),3.);
        totalEmissiveRadiance+=vColor.rgb*vec3(1.35,.64,.18)*(.37+1.8*lip);
        diffuseColor.a+=lip*.35;
      `});
    } else patch(m, { key: k === 'glow' ? k : 'std' + !!d.tex, rim: .05, emissive: k === 'glow' ? 'totalEmissiveRadiance *= vColor.rgb;' : k === 'ember' ? 'totalEmissiveRadiance *= vColor.rgb * (.75 + .45 * vn3(vec3(vWPos.xz * .06, vWPos.y * .05 - uTime * 1.6)));' : undefined }); this.m.set(k, m); return m;
  }
}
/** The builder's plain lists are packed once and handed back to the scene packed, so a scene is never held twice, and a change of quality reuses them. */
export function batchGeometry(b: Batch): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry(), pack = (k: 'pos' | 'nrm' | 'uv' | 'col', n: number) => { const a = (Array.isArray(b[k]) ? (b[k] = new Float32Array(b[k]) as never) : b[k]) as unknown as Float32Array; return new THREE.BufferAttribute(a, n); }; g.setAttribute('position', pack('pos', 3)); g.setAttribute('normal', pack('nrm', 3)); g.setAttribute('uv', pack('uv', 2)); g.setAttribute('color', pack('col', 3)); if (Array.isArray(b.idx)) b.idx = (b.pos.length / 3 > 65535 ? new Uint32Array(b.idx) : new Uint16Array(b.idx)) as never; g.setIndex(new THREE.BufferAttribute(b.idx as unknown as Uint16Array, 1)); g.computeBoundingSphere(); return g; }
export function batchMeshes(list: Batch[], lib: MaterialLib): THREE.Mesh[] { return list.map((b) => { const m = new THREE.Mesh(batchGeometry(b), lib.get(b.mat)); const lit = b.mat !== 'glow' && b.mat !== 'glass' && b.mat !== 'chimney' && b.mat !== 'ember'; m.castShadow = lit; m.receiveShadow = lit; if (b.mat === 'glass' || b.mat === 'chimney') m.renderOrder = 5; return m; }); }

function terrainMaterial(a: Assets) {
  const t = (n: string, s = true) => ({ value: a.texture(n, { srgb: s }) }), m = new THREE.MeshStandardMaterial({ roughness: 0.95, envMapIntensity: 0.5, normalMap: a.texture('grass-n', { srgb: false }) });
  return patch(m, { key: 'terrain', wrap: 0.25, rim: 0.03, extra: { tG: t('grass'), tD: t('dirt'), tR: t('rock'), tS: t('sand'), nD: t('dirt-n', false), nR: t('rock-n', false) }, vpars: 'attribute vec4 splat; varying vec4 vS; varying vec3 vN2;', vertex: 'vS = splat; vN2 = normal;',
    pars: 'varying vec4 vS; varying vec3 vN2; uniform sampler2D tG, tD, tR, tS, nD, nR; vec4 wS; vec2 tuv(){ return vWPos.xz / 150.; } vec3 two(sampler2D t, vec2 u, float k){ return mix(texture2D(t, u).rgb, texture2D(t, u * .23 + .37).rgb, k); }',
    albedo: `vec2 tu = tuv(); float br = vn3(vWPos * .035) * .6 + vn3(vWPos * .14) * .4; vec3 cg = two(tG, tu, .45), cd = two(tD, tu * 1.15, .3), cs = two(tS, tu, .3); vec3 aw = pow(abs(vN2), vec3(4.)); aw /= aw.x + aw.y + aw.z; vec3 cr = texture2D(tR, vWPos.zy / 260.).rgb * aw.x + texture2D(tR, vWPos.xz / 260.).rgb * aw.y + texture2D(tR, vWPos.xy / 260.).rgb * aw.z;
 wS.x = smoothstep(.30, .70, vS.x + (br - .5) * .55); wS.y = smoothstep(.30, .70, vS.y + (br - .5) * .5); wS.z = smoothstep(.25, .75, vS.z + (br - .5) * .4); cg *= mix(vec3(.80, .92, .70), vec3(1.18, 1.10, .82), smoothstep(.25, .75, vS.w)) * (.86 + .26 * vn3(vWPos * .008)); vec3 al = mix(cg, cd, wS.x); al = mix(al, cs, wS.z); al = mix(al, cr, wS.y); float wet = (1. - smoothstep(-26., 4., vWPos.y)) * wS.z; al *= 1. - .42 * wet; diffuseColor.rgb = al;`,
    normal: `vec2 nu = tuv(); vec3 nA = texture2D(normalMap, nu).xyz * 2. - 1.; vec3 nB = texture2D(nD, nu * 1.15).xyz * 2. - 1.; vec3 nC = texture2D(nR, vWPos.xz / 260.).xyz * 2. - 1.; vec2 nx = mix(mix(nA.xy * .6, nB.xy, wS.x), nC.xy, wS.y); vec3 wn = normalize(normalize(vN2) + vec3(nx.x, 0., -nx.y) * .55); normal = normalize((viewMatrix * vec4(wn, 0.)).xyz);` });
}
export function terrainMesh(t: TerrainDef, mat: THREE.Material): THREE.Group {
  const g = new THREE.Group(), T = 25; // tiles let the frustum discard what is behind the camera
  const at = (i: number, j: number) => t.h[Math.min(t.nz - 1, Math.max(0, j)) * t.nx + Math.min(t.nx - 1, Math.max(0, i))];
  for (let J = 0; J < t.nz - 1; J += T) for (let I = 0; I < t.nx - 1; I += T) {
    const w = Math.min(T, t.nx - 1 - I), h = Math.min(T, t.nz - 1 - J), p: number[] = [], n: number[] = [], u: number[] = [], s: number[] = [], ix: number[] = [];
    for (let j = 0; j <= h; j++) for (let i = 0; i <= w; i++) { const a = I + i, b = J + j, y = at(a, b); p.push(t.x0 + a * t.cell, y, t.z0 + b * t.cell); const gx = (at(a + 1, b) - at(a - 1, b)) / (2 * t.cell), gz = (at(a, b + 1) - at(a, b - 1)) / (2 * t.cell), l = 1 / Math.hypot(gx, gz, 1); n.push(-gx * l, l, -gz * l); u.push(p[p.length - 3] / 150, p[p.length - 1] / 150); const k = (b * t.nx + a) * 4; s.push(t.splat[k], t.splat[k + 1], t.splat[k + 2], t.splat[k + 3]); }
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const a = j * (w + 1) + i, c = a + w + 1; ix.push(a, c, a + 1, a + 1, c, c + 1); }
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); q.setAttribute('splat', new THREE.Float32BufferAttribute(s, 4)); q.setIndex(ix); q.computeBoundingSphere(); const m = new THREE.Mesh(q, mat); m.receiveShadow = true; m.castShadow = true; g.add(m);
  } return g;
}
/** Water sheet with depth-tinted shallows, foam at the shoreline and sky reflection by fresnel. */
export function waterMesh(s: SceneData, w: SceneData['water'][number], sky: { hor: string; deep: string; shallow: string }): THREE.Mesh {
  const sea = w.kind === 'sea', x0 = sea ? w.minX - 6000 : w.minX, x1 = sea ? w.maxX + 6000 : w.maxX, z0 = sea ? w.minZ - 6000 : w.minZ, z1 = w.maxZ, nx = 150, nz = 90, p: number[] = [], d: number[] = [], ix: number[] = []; const bias = (t: number) => (sea ? 1 - (1 - t) ** 3 : t);
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const c = i / nx - 0.5, x = sea ? (x0 + x1) / 2 + Math.sign(c) * (Math.abs(c * 2) ** 2.2) * (x1 - x0) / 2 : x0 + (i / nx) * (x1 - x0), z = z0 + bias(j / nz) * (z1 - z0); p.push(x, w.y, z); const t = s.terrain, inside = t && x > t.x0 && x < t.x0 + (t.nx - 1) * t.cell && z > t.z0 && z < t.z0 + (t.nz - 1) * t.cell; d.push(inside ? w.y - s.height(x, z) : 200); }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, c = a + nx + 1; ix.push(a, c, a + 1, a + 1, c, c + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('depth', new THREE.Float32BufferAttribute(d, 1)); g.setIndex(ix); g.computeBoundingSphere(); const C = (x: string) => ({ value: new THREE.Color(x) });
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: true, uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { hor: C(sky.hor), deep: C(sky.deep), shal: C(sky.shallow), sunC: C(s.env.sun.color), sunP: { value: s.env.sun.power } }]),
    vertexShader: 'attribute float depth; varying float vDp; varying vec3 vWPos; uniform float uTime; void main(){ vDp = depth; vec4 w = modelMatrix * vec4(position, 1.); w.y += sin(uTime * .9 + w.x * .012 + w.z * .009) * 1.2; vWPos = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `varying float vDp; varying vec3 vWPos; uniform float uTime, sunP, fogNear, fogFar; uniform vec3 hor, deep, shal, sunC, fogColor, uFogSun, uSunDir; ${GRADE}
float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);} float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);} float f3(vec2 p){return n(p)*.55+n(p*2.1+3.)*.3+n(p*4.3+9.)*.15;}
void main(){ if (vDp < -7.) discard; vec2 q = vWPos.xz * .018; float t = uTime * .35; vec2 e = vec2(.09, 0.); float a = f3(q + vec2(t, t * .6)) + f3(q * 1.7 - vec2(t * .7, t)); float b = f3(q + e.xy + vec2(t, t * .6)) + f3((q + e.xy) * 1.7 - vec2(t * .7, t)); float c = f3(q + e.yx + vec2(t, t * .6)) + f3((q + e.yx) * 1.7 - vec2(t * .7, t)); vec3 V = cameraPosition - vWPos; float D = length(V); V /= D; float cal = 1. / (1. + D * .0011); vec3 N = normalize(vec3((a - b) * 1.5 * cal, 1., (a - c) * 1.5 * cal));
 float fr = .03 + .97 * pow(1. - max(dot(N, V), 0.), 5.); float dp = smoothstep(0., 95., vDp + (a - 1.) * 14.); vec3 col = mix(shal, deep, dp); col += shal * .35 * smoothstep(1.15, 1.5, a) * (1. - dp * .7); vec3 R = reflect(-V, N); vec3 sky = mix(hor, deep * 1.4 + hor * .35, smoothstep(.0, .6, R.y)); col = mix(col, sky, fr * .9); vec3 H = normalize(V + uSunDir); col += sunC * sunP * (pow(max(dot(N, H), 0.), 340.) * 2.4 + pow(max(dot(N, H), 0.), 60.) * .10);
 float ed = vDp + sin(uTime * .8 + vWPos.x * .02) * 2.5 + (a - 1.) * 16.; float fo = (1. - smoothstep(2., 11., ed)) * smoothstep(.75, 1.15, f3(vWPos.xz * .09 + t) + .45) + (1. - smoothstep(0., 3., abs(ed - 18.))) * .28; col = mix(col, vec3(.96, .98, 1.) * (.45 + sunP * .16), clamp(fo, 0., 1.) * .85); float al = mix(.62, .96, dp) * smoothstep(-7., 3., vDp + 2.); gl_FragColor = vec4(col, clamp(al + fo * .4 + fr * .3, 0., 1.)); ${FOG_FLAT} if (uHdr > .5) gl_FragColor.rgb = dIn(gl_FragColor.rgb); }` });
  Object.assign(m.uniforms, look); const q = new THREE.Mesh(g, m); q.renderOrder = 2; q.frustumCulled = false; return q;
}
/** Layered ridges that sit beyond the walls of the map. */
export function farMountains(s: SceneData): THREE.Mesh {
  const p: number[] = [], c: number[] = [], ix: number[] = [], N = 220, col = [new THREE.Color('#6f8296'), new THREE.Color('#56704f')], noise = (x: number) => { let t = 0, a = 1; for (let i = 0; i < 6; i++) { t += a * Math.abs(Math.sin(x * 2 ** i * 1.0 + i * 1.9 + Math.sin(x * 3.1 + i))); a *= 0.52; } return t; }; const sea = s.water.some((w) => w.kind === 'sea');
  [{ r: 9000, h: 1250, k: 0 }, { r: 6600, h: 700, k: 1 }].forEach((L, li) => { const b = p.length / 3; for (let i = 0; i <= N; i++) { const a = (i / N) * 6.2832, x = Math.sin(a), z = Math.cos(a), open = sea ? Math.min(1, Math.max(0.03, (z + 0.42) * 1.6)) : 1, h = L.h * (0.35 + 0.62 * noise(a * 3 + li * 7)) * open; for (const [t, dr] of [[-0.3, 0], [0.45, 200], [1, 500]] as const) { p.push(x * (L.r + dr * 1.5), h * t - 60, z * (L.r + dr * 1.5)); const q = col[L.k].clone().lerp(new THREE.Color('#dfe6ec'), li === 0 ? Math.max(0, t - 0.55) * Math.min(1, h / 1500) * 1.6 : 0); c.push(q.r, q.g, q.b); } } for (let i = 0; i < N; i++) for (let j = 0; j < 2; j++) { const a = b + i * 3 + j; ix.push(a, a + 1, a + 3, a + 3, a + 1, a + 4); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix); g.computeVertexNormals(); const m = new THREE.Mesh(g, patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide, envMapIntensity: 0.4 }), { key: 'far', rim: 0 })); m.frustumCulled = false; m.renderOrder = -50; return m;
}
const FLOWERS = ['#fff4e2', '#ffd45e', '#ff9db4', '#b9a5ff', '#ff8f5e', '#a7d8ff'].map((c) => new THREE.Color(c));
/** Static world for one scene. */
export class WorldMesh {
  readonly group = new THREE.Group(); private own: THREE.BufferGeometry[] = []; private mats: THREE.Material[] = []; private disposed = false; readonly ready: Promise<void>; triangles = 0;
  private neighbourhoods: {mesh:THREE.Mesh; bounds:THREE.Box3; radius:number}[] = [];
  private photo = false;
  private campaign = false;
  constructor(s: SceneData, a: Assets, lib: MaterialLib, kit: FoliageKit, q: { far: number; trees: number }) {
    this.campaign = s.id.startsWith('k-');
    for (const m of batchMeshes(s.batches, lib)) {
      this.group.add(m);
      this.own.push(m.geometry);
      // A city block can have twenty materials, even when it is miles out
      // of view. Keep its skyline through the haze and drop distant trim.
      if (this.campaign && !s.indoor) {
        m.geometry.computeBoundingBox();
        const bounds=m.geometry.boundingBox!;
        const detail=bounds.max.y<225 && s.id==='k-cab';
        const radius=detail ? 3250 : Math.max(3050,s.env.fog.far*1.19);
        this.neighbourhoods.push({mesh:m,bounds,radius});
      }
    } if (s.terrain) { const mt = terrainMaterial(a), g = terrainMesh(s.terrain, mt); this.mats.push(mt); this.group.add(g); g.children.forEach((c) => this.own.push((c as THREE.Mesh).geometry)); }
    const dusk = s.env.sky === 'dusk', gold = s.env.sky === 'gold'; for (const w of s.water) { const m = waterMesh(s, w, dusk ? { hor: '#c98a8f', deep: '#1c2a58', shallow: '#4a6a94' } : gold ? { hor: '#dfe3d2', deep: '#1f5f77', shallow: '#5fae9f' } : { hor: '#cfe6ef', deep: '#1c6a94', shallow: '#59c3bd' }); this.group.add(m); this.own.push(m.geometry); this.mats.push(m.material as THREE.Material); } for (const w of s.streams ?? []) { const g = streamGeometry(w.pts, w.half), k = streamMaterial({ ...(dusk ? { shallow: '#5d5a76', deep: '#2b2f4e', sky: '#8f8bb4' } : gold ? { shallow: '#9a8c68', deep: '#5d6650', sky: '#efe3c6' } : { shallow: '#8f9478', deep: '#4f6a62', sky: '#dfe8e4' }), speed: w.speed ?? 30, half: w.half }), m = new THREE.Mesh(g, k); m.renderOrder = 2; this.group.add(m); this.own.push(g); this.mats.push(k); } if (s.far?.kind === 'mountains') { const m = farMountains(s); this.group.add(m); this.own.push(m.geometry); this.mats.push(m.material as THREE.Material); }
    const jobs: Promise<unknown>[] = []; for (const [id, list] of s.instances) { if (FOLIAGE.has(id)) for (const part of kit.get(id)) this.spread(part.g, part.m, list, { shadow: part.shadow, depth: part.depth, tint: part.tint, flower: id === 'flower', far: id.startsWith('tree') ? q.trees : q.far }); else jobs.push(a.model('prop/' + id).then((m) => { if (this.disposed) return; m.scene.updateMatrixWorld(true); m.scene.traverse((o) => { const x = o as THREE.Mesh; if (!x.isMesh) return; const mat = patch((x.material as THREE.MeshStandardMaterial).clone(), { key: 'prop' }); if (id === 'lantern') { mat.emissive = new THREE.Color('#ffb861'); mat.emissiveMap = mat.map; mat.emissiveIntensity = 1.4; } this.mats.push(mat); this.spread(x.geometry, mat, list, { shadow: true, base: x.matrixWorld, unit: 36, far: 1e9 }); }); })); }
    for (const [key, { make, list, far, shadow, near }] of s.repeats ?? []) { const b = new SceneBuilder(1); make(b); for (const p of batchMeshes(b.build('repeat', '', null as never, false).batches, lib)) { this.own.push(p.geometry); if (near) this.scatter(p.geometry, p.material as THREE.Material, list, far, shadow, key); else this.spread(p.geometry, p.material as THREE.Material, list, { shadow, far, cell: 2600 }); } }
    this.ready = Promise.all(jobs).then(() => {});
  }
  private cull: { m: THREE.InstancedMesh; far: number }[] = [];
  /** Instances grouped by map cell, so culling works per neighbourhood. */
  private spread(g: THREE.BufferGeometry, m: THREE.Material, list: Instance[], o: { shadow: boolean; depth?: THREE.Material; tint?: [THREE.Color, THREE.Color]; flower?: boolean; base?: THREE.Matrix4; unit?: number; far: number; cell?: number }) {
    const cells = new Map<string, Instance[]>(), C = o.cell ?? 1000; for (const i of list) { const k = `${Math.floor(i.x / C)},${Math.floor(i.z / C)}`; let l = cells.get(k); if (!l) cells.set(k, (l = [])); l.push(i); } const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), c = new THREE.Color(), u = o.unit ?? 1;
    for (const l of cells.values()) { const x = new THREE.InstancedMesh(g, m, l.length); l.forEach((i, k) => { M.compose(P.set(i.x, i.y, i.z), Q.setFromEuler(E.set(i.tilt ?? 0, i.yaw, 0, 'YXZ')), S.set(i.s * u, (i.sy ?? i.s) * u, i.s * u)); if (o.base) M.multiply(o.base); x.setMatrixAt(k, M); if (o.flower) x.setColorAt(k, FLOWERS[Math.floor((i.tint ?? 0) * 11) % 6]); else if (o.tint) x.setColorAt(k, c.copy(o.tint[0]).lerp(o.tint[1], i.tint ?? 0.5)); }); x.castShadow = o.shadow; x.receiveShadow = true; if (o.depth) x.customDepthMaterial = o.depth; x.computeBoundingSphere(); this.group.add(x); if (o.far < 1e8) this.cull.push({ m: x, far: o.far }); }
  }
  private loose: { m: THREE.InstancedMesh; at: THREE.Matrix4[]; far: number; key:string; radius:number }[] = []; private stood = new THREE.Vector3(1e9, 0, 0);
  /** One draw for each kind however widely its copies lie, holding only those near enough to matter. */
  private scatter(g: THREE.BufferGeometry, m: THREE.Material, list: Instance[], far: number, shadow: boolean, key:string) {
    const x = new THREE.InstancedMesh(g, m, list.length), Y = new THREE.Vector3(0, 1, 0), at = list.map((i) => new THREE.Matrix4().compose(new THREE.Vector3(i.x, i.y, i.z), new THREE.Quaternion().setFromAxisAngle(Y, i.yaw), new THREE.Vector3(i.s, i.s, i.s))); at.forEach((q, k) => x.setMatrixAt(k, q)); x.castShadow = shadow; x.receiveShadow = true; x.frustumCulled = false; this.group.add(x); g.computeBoundingSphere(); this.loose.push({ m: x, at, far, key, radius:g.boundingSphere!.radius+g.boundingSphere!.center.length() });
  }
  private forward = new THREE.Vector3();
  private ball = new THREE.Sphere();
  update(eye: THREE.Vector3, frustum?:THREE.Frustum, facing?:THREE.Vector3, photo=false) {
    for(const {mesh,bounds,radius} of this.neighbourhoods) {
      mesh.visible=bounds.distanceToPoint(eye)<radius && (!frustum || bounds.distanceToPoint(eye)<1150 || frustum.intersectsBox(bounds));
    }
    const moved=eye.distanceToSquared(this.stood)>3600;
    const turned=this.campaign && facing && this.forward.dot(facing)<.996;
    if (this.loose.length && (moved || turned || photo!==this.photo)) {
      this.photo=photo;
      this.stood.copy(eye);
      if(facing)this.forward.copy(facing);
      for(const {m,at,far,key,radius} of this.loose) {
        let n=0;
        for(const q of at) {
          const e=q.elements,dx=e[12]!-eye.x,dz=e[14]!-eye.z,d=dx*dx+dz*dz;
          if(d>=far*far) continue;
          // An ox at the photograph's edge can conceal the entire roof.
          // Only mask the foreground animal while the print is held up.
          if(photo && key.startsWith('buffalo') && d < 250*250) continue;
          if(this.campaign && frustum && (!m.castShadow || d>1100*1100)) {
            this.ball.center.setFromMatrixPosition(q);
            this.ball.radius=radius*q.getMaxScaleOnAxis()+90+Math.sqrt(d)*.13;
            if(!frustum.intersectsSphere(this.ball))continue;
          }
          m.setMatrixAt(n++,q);
        }
        m.count=n;m.visible=n>0;m.instanceMatrix.needsUpdate=true;
      }
    }
    for (const { m, far } of this.cull) { const s = m.boundingSphere!; m.visible = s.center.distanceTo(eye) - s.radius < far; } }
  dispose() { this.disposed = true; for (const g of this.own) g.dispose(); for (const m of this.mats) m.dispose(); this.group.traverse((o) => { if ((o as THREE.InstancedMesh).isInstancedMesh) (o as THREE.InstancedMesh).dispose(); }); }
}
