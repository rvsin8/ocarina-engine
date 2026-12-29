import * as THREE from 'three';
import { FOG_FLAT, GRADE, look } from './look';

/** A strip of water that follows a line; u runs with the current in metres, v across. */
export function streamGeometry(pts: [number, number, number][], half: number): THREE.BufferGeometry {
  const p: number[] = [], u: number[] = [], ix: number[] = []; let run = 0; const L = pts.slice(1).reduce((s, q, i) => s + Math.hypot(q[0] - pts[i][0], q[2] - pts[i][2]), 0);
  pts.forEach((q, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1, nx = (b[2] - a[2]) / l, nz = -(b[0] - a[0]) / l; if (i) run += Math.hypot(q[0] - a[0], q[2] - a[2]) * (i === pts.length - 1 && a === b ? 0 : 1); if (i) run = pts.slice(1, i + 1).reduce((s, w, k) => s + Math.hypot(w[0] - pts[k][0], w[2] - pts[k][2]), 0); for (const s of [-1, 1]) { p.push(q[0] + nx * half * s, q[1], q[2] + nz * half * s); u.push(run, s * half, run / L); } if (i) { const k = i * 2; ix.push(k - 2, k, k - 1, k - 1, k, k + 1); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('flowing', new THREE.Float32BufferAttribute(u, 3)); g.setIndex(ix); g.computeBoundingSphere(); return g;
}
/**
 * Moving water for the canal and the furrows. Two noise fields slide with the current at different speeds; their
 * difference bends the reflected sky and carries a little silt. Slower at the banks, as real water is.
 */
export function streamMaterial(o: { shallow: string; deep: string; sky?: string; speed?: number; half?: number; fill?: boolean }) {
  const C = (x: string) => ({ value: new THREE.Color(x) }), m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: true, polygonOffset: true, polygonOffsetFactor: -1, uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { shal: C(o.shallow), deep: C(o.deep), sky: C(o.sky ?? '#e6dcc2'), uSpeed: { value: o.speed ?? 26 }, uHalf: { value: o.half ?? 15 }, uReach: { value: 1 } }]),
    vertexShader: 'attribute vec3 flowing; varying vec3 vF; varying vec3 vWPos; void main(){ vF = flowing; vec4 w = modelMatrix * vec4(position, 1.); vWPos = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `varying vec3 vF; varying vec3 vWPos; uniform float uTime, uSpeed, uHalf, uReach, fogNear, fogFar; uniform vec3 shal, deep, sky, fogColor, uFogSun, uSunDir; ${GRADE}
float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);} float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float field(vec2 q, float t){ return n(q * vec2(.030, .085) - vec2(t * .030, 0.)) * .62 + n(q * vec2(.075, .19) - vec2(t * .094, 1.7)) * .38; }
void main(){ if (vF.z > uReach + ${o.fill ? '.00039 * sin(vF.y*.34+uTime*.87) - .0018 * pow(abs(vF.y)/uHalf,2.)' : '.006 * sin(vF.y * .5)'}) discard; float across = clamp(abs(vF.y) / uHalf, 0., 1.), t = uTime * uSpeed * (1. - .45 * across * across); vec2 q = vF.xy; float a = field(q, t), b = field(q + vec2(2.4, 0.), t), c = field(q + vec2(0., 2.4), t);
 vec3 V = cameraPosition - vWPos; float D = length(V); V /= D; float cal = 1. / (1. + D * .0016); vec3 N = normalize(vec3((a - b) * 2.2 * cal, 1., (a - c) * 2.2 * cal)); float fr = .04 + .96 * pow(1. - max(dot(N, V), 0.), 5.);
 vec3 col = mix(deep, shal, smoothstep(.45, 1., across) * .8 + (a - .5) * .5); col = mix(col, sky, clamp(fr * .92, 0., .92)); vec3 H = normalize(V + uSunDir); col += uFogSun * (pow(max(dot(N, H), 0.), 220.) * 1.5 + pow(max(dot(N, H), 0.), 40.) * .12);
 float lip = smoothstep(.93, 1., across + (a - .5) * .12), head = (1. - smoothstep(0., ${o.fill ? '.0028' : '.03'}, uReach - vF.z)) * step(uReach, .985); col = mix(col, vec3(.93, .90, .80), clamp(lip * .28 + head * .55, 0., .7)); gl_FragColor = vec4(col, .90 - .25 * lip); ${FOG_FLAT} if (uHdr > .5) gl_FragColor.rgb = dIn(gl_FragColor.rgb); }` });
  Object.assign(m.uniforms, look); return m;
}
