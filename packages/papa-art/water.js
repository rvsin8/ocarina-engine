import * as T from 'three';
import { FOG_FLAT, GRADE } from '@engine/rendering/look';
import { glsl, reliefTexture, tileNoise } from './shade.js';
import { BRIDGE } from './layout.js';

/** Ripples: two octaves of wind chop stretched across the flow. rg normal, b height, a slow noise. */
export function rippleRelief(size = 256) {
  const a = tileNoise(8, 311), b = tileNoise(16, 97), c = tileNoise(32, 41), d = tileNoise(4, 7);
  return reliefTexture(size, (u, v) => {
    const x = u + .035 * (a(u * 8, v * 8) - .5), y = v + .05 * (a(u * 8 + 3, v * 8 + 5) - .5);
    const h = a(x * 8, y * 8) * .46 + b(x * 16, y * 16) * .34 + c(x * 32, y * 32) * .20; return [h, d(u * 4, v * 4) * .6 + a(u * 8, v * 8) * .4];
  }, size / 256 * 9, 4);
}

const VERT = `attribute float depth; varying float vDp; varying vec3 vWPos; uniform float uTime;
void main(){ vDp = depth; vec4 w = modelMatrix * vec4(position, 1.); w.y += sin(uTime * .9 + w.x * .012 + w.z * .009) * .8; vWPos = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;

const frag = (field, night, high) => `
varying float vDp; varying vec3 vWPos; uniform float uTime, sunP, fogNear, fogFar; uniform vec3 deep, shal, hor, sunC, fogColor, uFogSun, uSunDir; uniform sampler2D uRip; ${field ? 'uniform sampler2D uBrick;' : ''}
${GRADE}
vec3 dome(float y){ return ${night
  ? `mix(${glsl('#e58a63')}, ${glsl('#4a4a86')}, smoothstep(.0, .42, y)) * mix(1., .55, smoothstep(.3, .9, y))`
  : `mix(mix(${glsl('#f4dfb4')}, ${glsl('#8fc3d6')}, smoothstep(.02, .26, y)), ${glsl('#3f7fb8')}, smoothstep(.22, .85, y))`}; }
void main(){
  if (vDp < -7.) discard;
  vec3 V = cameraPosition - vWPos; float D = length(V); V /= D; float t = uTime;
  ${field ? `// Work in the canal's own frame, so ripples follow every bend.
  float ph = vWPos.x / 520. + .4; vec2 along = normalize(vec2(1., .25 * cos(ph))), across = vec2(-along.y, along.x); float off = (vWPos.z + 500. - 130. * sin(ph)) * along.x;
  vec2 q = vec2(vWPos.x * 1.03, off);` : 'vec2 along = vec2(1., 0.), across = vec2(0., 1.); vec2 q = vWPos.xz;'}
  vec4 a = texture2D(uRip, q * vec2(.0034, .0062) - vec2(t * .016, 0.)), b = texture2D(uRip, q * vec2(.0091, .0148) + vec2(-t * .034, t * .004));
  vec2 g = (a.rg * 2. - 1.) * .62 + (b.rg * 2. - 1.) * .52;
  ${high ? 'vec4 c = texture2D(uRip, q * vec2(.031, .046) + vec2(-t * .07, -t * .02)); g += (c.rg * 2. - 1.) * .30 * (1. - smoothstep(120., 900., D));' : 'vec4 c = b;'}
  float calm = .30 / (1. + D * .00105); vec2 w = (along * g.x + across * g.y) * calm; vec3 N = normalize(vec3(w.x, 1., w.y));
  float still = smoothstep(.34, .66, a.a); N = normalize(mix(N, vec3(0., 1., 0.), .35 * still));
  float dp = smoothstep(4., 82., vDp + (a.b - .5) * 18.);
  vec3 col = mix(shal, deep, dp) * 1.18; col = mix(${glsl(night ? '#6a5a68' : '#a89a6a')}, col, smoothstep(-2., 30., vDp + (b.b - .5) * 10.));
  vec3 R = reflect(-V, N); R.y = abs(R.y) + .004; vec3 sky = dome(R.y);
  ${field ? `
  // What a ray leaving the surface would meet: the bank, the trees along it, or open sky.
  float c0 = dot(R.xz, across), sideTo = c0 < 0. ? -1. : 1., reach = (sideTo * 160. - off) / (abs(c0) < .015 ? sideTo * .015 : c0), up = R.y * reach, at = vWPos.x + R.x * reach;
  vec4 row = texture2D(uRip, vec2(at * .00105 + sideTo * .23, .31)); float soft = 5. + reach * .035;
  float tree = smoothstep(.40, .56, row.a), top = 150. + 150. * row.b, under_ = 62. + 60. * row.g;
  sky = mix(sky, ${glsl('#3d5530')} * (.55 + .5 * row.r), tree * smoothstep(under_ - soft, under_ + soft, up) * (1. - smoothstep(top - soft * 2., top + soft * 2., up)) * .88);
  sky = mix(sky, mix(${glsl('#5a4028')}, ${glsl('#93704a')}, row.r), (1. - smoothstep(30. - soft, 42. + soft, up)) * .92);
  vec2 rel = vWPos.xz - vec2(${BRIDGE.x.toFixed(1)}, ${BRIDGE.z.toFixed(3)}); vec2 axL = vec2(${Math.sin(BRIDGE.yaw).toFixed(5)}, ${Math.cos(BRIDGE.yaw).toFixed(5)}), axW = vec2(axL.y, -axL.x); float bl = dot(rel, axL), bw = dot(rel, axW);
  float dw = dot(R.xz, axW), tb = (sign(bw) * 68. - bw) / (abs(dw) < .01 ? .01 : dw);
  if (tb > 0. && tb < 1400.) { float l = bl + dot(R.xz, axL) * tb, hb = R.y * tb, y0 = 24. + 44. * sin(3.14159 * clamp(l / 330. + .5, 0., 1.)), x = abs(l) < 62. ? abs(l) / 49. : abs(abs(l) - 111.5) / 36.5, arch = abs(l) < 62. ? 42. : 24.; arch = x < 1. ? arch * sqrt(1. - x * x) : 0.;
    float s2 = 1.5 + tb * .02, mask = step(abs(l), 168.) * (1. - smoothstep(y0 + 28. - s2, y0 + 28. + s2, hb)) * smoothstep(arch - s2, arch + s2, hb + .5); sky = mix(sky, ${glsl('#8d5a41')} * (.62 + .5 * row.r), mask * .92); }
  float shade = (1. - smoothstep(60., 84., abs(bw))) * step(abs(bl), 168.); col *= 1. - .55 * shade; sky *= 1. - .45 * shade;` : 'float shade = 0.;'}
  float fr = .05 + .95 * pow(1. - max(dot(N, V), 0.), 4.2); col = mix(col, sky, clamp(fr * 1.05, 0., .94));
  // Sun on water: a scatter of short warm dashes, never a sheet of white.
  vec3 Ng = normalize(vec3(w.x * 2.1, 1., w.y * 2.1)); float s = max(dot(reflect(-V, Ng), uSunDir), 0.);
  float dash = pow(s, 190.) * smoothstep(.50, .72, c.b * .55 + b.b * .45) * (1. - shade); col += sunC * min(dash * ${night ? '.55' : '.95'}, .62); col += ${night ? glsl('#ff9a5a') : glsl('#ffd79a')} * pow(s, 14.) * .10 * (1. - shade);
  float ed = vDp + sin(t * .7 + vWPos.x * .021) * 1.4 + (a.b - .5) * 12., lap = (1. - smoothstep(1.4, 4.2, abs(ed - 3.4))) * smoothstep(.44, .60, b.b);
  col = mix(col, ${glsl(night ? '#b79a9e' : '#f0e7cc')}, lap * .55);
  float al = mix(.50, .97, dp) * smoothstep(-6., 5., vDp + 1.); gl_FragColor = vec4(col, clamp(al + lap * .35 + fr * .3, 0., 1.));
  ${FOG_FLAT} if (uHdr > .5) gl_FragColor.rgb = dIn(gl_FragColor.rgb);
}`;

/** Keep only wet cells, and join four, sixteen or sixty-four of them where the water is deep. */
function wetIndex(depth, nx, nz) {
  const out = [], W = nx + 1, done = new Uint8Array(nx * nz), at = (i, j) => depth[j * W + i];
  for (const n of [8, 4, 2]) for (let j = 0; j + n <= nz; j += n) for (let i = 0; i + n <= nx; i += n) {
    let ok = true; for (let b = 0; b <= n && ok; b++) for (let a = 0; a <= n; a++) if (at(i + a, j + b) < 96 || (a < n && b < n && done[(j + b) * nx + i + a])) { ok = false; break; }
    if (!ok) continue; for (let b = 0; b < n; b++) done.fill(1, (j + b) * nx + i, (j + b) * nx + i + n);
    const p = j * W + i, q = p + n * W; out.push(p, q, p + n, p + n, q, q + n);
  }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) if (!done[j * nx + i]) { const p = j * W + i, q = p + W; if (Math.max(depth[p], depth[p + 1], depth[q], depth[q + 1]) > -8) out.push(p, q, p + 1, p + 1, q, q + 1); }
  return out;
}

/** Swap the shading and index of each stock water sheet. The sheet, its level and its physics stay. */
export function water(world, { field, night, high, ripple, brick }) {
  const undo = [];
  world.world.group.traverse(o => {
    const u = o.material?.uniforms; if (!u?.deep || !u?.shal || !o.geometry.attributes.depth) return;
    const old = { material: o.material, geometry: o.geometry }, d = old.geometry.attributes.depth, p = old.geometry.attributes.position;
    const material = new T.ShaderMaterial({ transparent: true, depthWrite: false, fog: true, vertexShader: VERT, fragmentShader: frag(field, night, high), uniforms: { ...u, uRip: { value: ripple }, uBrick: { value: brick } } });
    // Own copies of the attributes: disposing them must not pull buffers from under the stock mesh.
    const geometry = new T.BufferGeometry(); geometry.setAttribute('position', new T.BufferAttribute(p.array, 3)); geometry.setAttribute('depth', new T.BufferAttribute(d.array, 1));
    geometry.setIndex(p.count === 151 * 91 ? wetIndex(d.array, 150, 90) : Array.from(old.geometry.index.array)); geometry.boundingSphere = old.geometry.boundingSphere;
    o.material = material; o.geometry = geometry; undo.push(() => { Object.assign(o, old); material.dispose(); geometry.dispose(); });
  });
  return () => undo.reverse().forEach(f => f());
}
