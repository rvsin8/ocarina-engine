import { winter } from './winter';
import * as THREE from 'three';
import type { Env } from '@world/scenes/builder';
import { GRADE, look } from './look';
import { WINTER_SKY } from './winter-sky';

const PAL = { day: ['#2f78c9', '#8fc4e8', '#d9e9ec', '#fff6e0', '#e9f1f6', '#a9bfd4', 0], gold: ['#3f7fc0', '#a8cbdc', '#f6dfae', '#fff0c8', '#fff3dc', '#c9b6a4', 0], dusk: ['#1d2352', '#6a5a9e', '#ff9d6b', '#ffd08a', '#e79a8f', '#5a4a86', 1], cave: ['#0b0e18', '#0f1420', '#141a28', '#000000', '#000000', '#000000', 0] } as const;
/** Sky dome, sun, ambient light, fog and the reflection probe for one scene. */
export class Atmosphere {
  readonly group = new THREE.Group(); readonly sun: THREE.DirectionalLight; readonly hemi: THREE.HemisphereLight; readonly fog: THREE.Fog; readonly dome: THREE.Mesh; private probe: THREE.WebGLRenderTarget | null = null; private dir = new THREE.Vector3();
  constructor(readonly def: Env, gl: THREE.WebGLRenderer, shadow: { size: number; radius: number }, reflections = true) {
    const s = def.sun, d = this.dir.set(Math.sin(s.az) * Math.cos(s.el), Math.sin(s.el), Math.cos(s.az) * Math.cos(s.el)).normalize(); look.uSunDir.value.copy(d); look.uFogSun.value.set(def.fog.sun); look.uRim.value.set(def.ambient.sky); look.uWind.value = def.wind ?? 0; look.uFill.value.set(def.sky === 'cave' ? '#a9b4d6' : def.sky === 'dusk' ? '#6a5f86' : '#fff0d6').multiplyScalar(def.sky === 'cave' ? 0.62 : def.sky === 'dusk' ? 0.4 : 0.16);
    this.sun = new THREE.DirectionalLight(s.color, s.power); this.sun.castShadow = shadow.size > 0; this.radius = def.sky === 'cave' ? 460 : shadow.radius; const c = this.sun.shadow; c.mapSize.set(shadow.size || 1, shadow.size || 1); Object.assign(c.camera, { left: -this.radius, right: this.radius, top: this.radius, bottom: -this.radius, near: 10, far: 4200 }); c.bias = -0.0004; c.normalBias = 1.1; c.radius = 2.2; c.intensity = def.sky === 'cave' ? 0.75 : 1; this.group.add(this.sun, this.sun.target);
    this.hemi = new THREE.HemisphereLight(def.ambient.sky, def.ambient.ground, def.ambient.power * 1.15); this.group.add(this.hemi); this.fog = new THREE.Fog(def.fog.color, def.fog.near, def.fog.far); if (def.pal) { /* drawing straight to the screen, three.js makes this conversion itself */ if (reflections) this.fog.color.convertLinearToSRGB(); look.uFogSun.value.convertLinearToSRGB(); }
    const p = def.pal ?? PAL[def.sky], C = (x: string) => { const c = new THREE.Color(x); return { value: def.pal && x.startsWith('#') ? c.convertLinearToSRGB() : c }; }; const mat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false, uniforms: { uTime: look.uTime, uSun: { value: d.clone() }, zen: C(p[0]), mid: C(p[1]), hor: C(p[2]), glow: C(p[3]), cl: C(p[4]), cs: C(p[5]), stars: { value: p[6] }, cave: { value: def.sky === 'cave' ? 1 : 0 }, sunset: { value: def.sunset ? 1 : 0 }, uCloud: { value: def.clouds ?? 1 }, uDisc: { value: def.pal ? 0.99982 : 0.9994 }, uPal: { value: def.pal ? 1 : 0 }, uNight: { value: this.sun.color.b > this.sun.color.r ? 1 : 0 }, uFogSun: look.uFogSun, fogc: C(def.fog.color), uLow: { value: 0 }, uHdr: look.uHdr, uExposure: look.uExposure },
      vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.); gl_Position = p.xyww; }',
      fragmentShader: def.pal ? WINTER_SKY : `varying vec3 vD; uniform float uTime, stars, cave, uLow, uCloud, uDisc, uPal, sunset; uniform vec3 uFogSun; uniform vec3 uSun, zen, mid, hor, glow, cl, cs, fogc; ${GRADE}
float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);} float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float t=0.,a=.5;for(int i=0;i<6;i++){t+=a*n(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.1;a*=.5;}return t;}
void main(){ vec3 d = normalize(vD); if (cave > .5) { gl_FragColor = vec4(mix(fogc, zen, max(d.y, 0.)), 1.); if (uHdr > .5) gl_FragColor.rgb = dIn(gl_FragColor.rgb); return; }
 float y = max(d.y, 0.);
 float s = clamp(dot(d, uSun), 0., 1.);
 vec3 c = mix(hor, mid, smoothstep(0., mix(.22, .34, sunset), y));
 c = mix(c, zen, smoothstep(.12, .85, y));
 c += glow * (pow(s, 7.) * .20 + pow(s, 48.) * .35) * (1. - .62 * uPal);
 // The last sunlight catches the undersides of the cloud banks. Keep the
 // opposite side of the sky cool, and leave the mist and night palettes alone.
 float afterglow = sunset * pow(s, 4.) * (1. - smoothstep(.08, .42, y));
 c = mix(c, vec3(1., .53, .28), afterglow * .64);
 c += vec3(.16, .18, .06) * sunset * pow(s, 60.);
 if (d.y > .015) {
   vec2 q = d.xz / (d.y + .16) * 1.15 + uTime * .004;
   // Reuse the warped coordinate for the second sample toward the light.
   vec2 warped = q * 1.1 + fb(q * .6) * .8;
   float w = fb(warped);
   float lit = fb(warped + uSun.xz * .16);
   float k = smoothstep(.50 - .075 * sunset, .74, w) * smoothstep(.015, .16, y) * uCloud;
   float rim = clamp((w - lit) * 3.4 + .62, 0., 1.);
   vec3 cc = mix(cs, cl, rim) + glow * pow(s, 5.) * .30;
   cc = mix(cc, mix(vec3(.47,.24,.38), vec3(1.,.75,.42), rim), afterglow);
   c = mix(c, cc, k * .88);
   if (stars > .5) {
     vec2 g = d.xz / (d.y + .35) * 90.;
     float r = h(floor(g));
     c += vec3(.9, .95, 1.) * smoothstep(.988, 1., r) *
       (1. - smoothstep(.0, .45, length(fract(g) - .5))) *
       (.5 + .5 * sin(uTime * 2. + r * 400.)) * smoothstep(.12, .5, y) * (1. - k);
   }
 }
 c += glow * sunset * (.22 * pow(s, 230.) + .32 * pow(s, 1300.));
 c += glow * smoothstep(uDisc, uDisc + .5 * (1. - uDisc), s) * 5. * (1. - uLow); c = mix(c, mix(fogc, uFogSun, uPal * .8 * pow(s, 5.)), mix((1. - smoothstep(-.06, .03, d.y)), (1. - smoothstep(-.004, .10, d.y)), uPal)); gl_FragColor = vec4(uHdr > .5 ? dIn(c) + max(c - 1., 0.) * 2. : c, 1.); }` });
    // The dome is at depth 1. Draw through gaps in the opaque geometry, before glass and particles.
    if (def.pal) mat.depthTest = true;
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), mat); this.dome.frustumCulled = false; this.dome.renderOrder = def.pal ? 100 : -100; this.group.add(this.dome);
    // Low/probe startup must not synchronously compile a six-face reflection probe.
    if (!reflections) return;
    const pm = new THREE.PMREMGenerator(gl), sc = new THREE.Scene(), m2 = mat.clone(); m2.depthTest = false; (m2.uniforms.uLow as THREE.IUniform).value = 1; m2.uniforms.uHdr = { value: 0 }; m2.vertexShader = 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * viewMatrix * vec4(position * 10., 1.); }'; sc.add(new THREE.Mesh(this.dome.geometry, m2)); if (def.sky === 'cave') { for (const [x, y, z, c2, k] of [[4, 2, 3, '#ffb36b', 3], [-4, 1, -2, '#7fb4ff', 2]] as const) { const q = new THREE.Mesh(new THREE.SphereGeometry(1.2), new THREE.MeshBasicMaterial({ color: new THREE.Color(c2).multiplyScalar(k) })); q.position.set(x, y, z); sc.add(q); } }
    // The framebuffer and depth buffer belong to the target. Keeping just its texture leaks a target on every scene change.
    try {
      this.probe = pm.fromScene(sc, 0, 0.1, 50);
    } finally {
      pm.dispose();
      for (const child of sc.children) {
        const mesh = child as THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
        if (mesh.geometry !== this.dome.geometry) mesh.geometry.dispose();
        mesh.material.dispose();
      }
    }
  }
  private hour=-1;
  setWinterSun(h:number) {
    if (this.hour===h) return;
    this.hour=h;
    winter(h,this.dir,this.sun,this.hemi,this.fog,this.dome.material as THREE.ShaderMaterial);
  }
  private radius: number;
  attach(scene: THREE.Scene) { scene.fog = this.fog; scene.background = null; scene.environment = this.probe?.texture ?? null; scene.environmentIntensity = this.def.sky === 'cave' ? 0.35 : 0.42; scene.add(this.group); }
  /** Keep the shadow frustum on the action, snapped to texels so edges never crawl. */
  follow(focus: THREE.Vector3, fwd: THREE.Vector3) {
    const t = (this.radius * 2) / this.sun.shadow.mapSize.x, at = this.sun.target.position.copy(focus).addScaledVector(fwd, this.radius * 0.45), up = new THREE.Vector3(0, 1, 0), r = new THREE.Vector3().crossVectors(up, this.dir).normalize(), u = new THREE.Vector3().crossVectors(this.dir, r); const a = Math.round(at.dot(r) / t) * t, b = Math.round(at.dot(u) / t) * t, c = at.dot(this.dir); at.set(0, 0, 0).addScaledVector(r, a).addScaledVector(u, b).addScaledVector(this.dir, c); this.sun.position.copy(at).addScaledVector(this.dir, 2100); this.sun.target.updateMatrixWorld();
  }
  dispose(scene: THREE.Scene) {
    scene.remove(this.group);
    if (scene.environment === this.probe?.texture) scene.environment = null;
    if (scene.fog === this.fog) scene.fog = null;
    this.probe?.dispose();
    this.probe = null;
    this.dome.geometry.dispose();
    (this.dome.material as THREE.Material).dispose();
    this.sun.dispose();
  }
}
/** Small fixed pool of point lights handed to whichever authored lights are closest, faded so swaps never pop. */
export class LightPool {
  readonly lights: THREE.PointLight[]; private slots: { i: number; k: number }[]; readonly group = new THREE.Group();
  constructor(private defs: { x: number; y: number; z: number; color: string; power: number; radius: number; flicker?: number }[], n: number, private boost = 1) { this.lights = Array.from({ length: Math.min(n, defs.length) }, () => { const l = new THREE.PointLight('#fff', 0, 100, 1.35); this.group.add(l); return l; }); this.slots = this.lights.map(() => ({ i: -1, k: 0 })); }
  update(p: THREE.Vector3, dt: number, time: number) {
    if (!this.lights.length) return; const order = this.defs.map((d, i) => ({ i, s: Math.hypot(d.x - p.x, d.y - p.y, d.z - p.z) - d.radius * 0.5 - (this.slots.some((q) => q.i === i) ? 60 : 0) })).sort((a, b) => a.s - b.s).slice(0, this.lights.length).map((x) => x.i);
    this.slots.forEach((s, j) => { const keep = order.includes(s.i); s.k = Math.max(0, Math.min(1, s.k + (keep ? dt * 3 : -dt * 5))); if (!keep && s.k <= 0) { const n = order.find((i) => !this.slots.some((q) => q.i === i)); s.i = n ?? -1; } const l = this.lights[j], d = this.defs[s.i]; if (!d) { l.intensity = 0; return; } l.position.set(d.x, d.y, d.z); l.color.set(d.color); l.distance = d.radius; const f = d.flicker ? 1 + d.flicker * (Math.sin(time * 9 + s.i * 3) * 0.4 + Math.sin(time * 23 + s.i) * 0.25) : 1; l.intensity = d.power * 420 * s.k * f * this.boost; });
  }
}
