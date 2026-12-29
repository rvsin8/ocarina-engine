import * as THREE from 'three';

/**
 * The shared "look": one set of uniforms and one shader patch applied to every lit material, so terrain, people
 * and props all sit in the same light and the same air. Soft light terminator, sky rim, sun-tinted height fog,
 * hit flash and dissolve.
 */
export interface LookUniforms { uTime: { value: number }; uFogSun: { value: THREE.Color }; uSunDir: { value: THREE.Vector3 }; uRim: { value: THREE.Color }; uWind: { value: number }; uFocus: { value: THREE.Vector3 }; uHdr: { value: number }; uExposure: { value: number }; /** Soft camera-side light on actors only, so nobody is lost in a dark room. */ uFill: { value: THREE.Color } }
export const look: LookUniforms = { uTime: { value: 0 }, uFogSun: { value: new THREE.Color('#ffe3b0') }, uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uRim: { value: new THREE.Color('#9fc4ff') }, uWind: { value: 1 }, uFocus: { value: new THREE.Vector3() }, uFill: { value: new THREE.Color(0, 0, 0) }, uHdr: { value: 0 }, uExposure: { value: 1 } };
const SOFT = 'float dotNL = saturate( dot( geometryNormal, directLight.direction ) );';
const LEAF_WIND = 'float wk = uv.y * .5 + .5; vec3 wq = wP.xyz * .011; wP.xyz += uWind * wk * vec3(sin(uTime * 1.3 + wq.x * 2. + wq.z) * 2.2 + sin(uTime * 3.7 + dot(wq, vec3(9.))) * .9, sin(uTime * 2.9 + dot(wq, vec3(11., 7., 5.))) * .8, cos(uTime * 1.1 + wq.z * 2.) * 1.8);';
const WORLD_POSITION = `vec4 wP = vec4(transformed, 1.);
#ifdef USE_INSTANCING
wP = instanceMatrix * wP;
#endif
wP = modelMatrix * wP;`;
let warned = false;
export interface PatchOpt { rim?: number; wrap?: number; wind?: 'leaf' | 'grass' | 'none'; fx?: boolean; treeLine?: boolean; key?: string; pars?: string; vpars?: string; vertex?: string; albedo?: string; normal?: string; extra?: Record<string, THREE.IUniform>; emissive?: string }
export interface FxUniforms { uFlash: { value: number }; uFade: { value: number }; uFlashColor: { value: THREE.Color } }

export function patch<T extends THREE.MeshStandardMaterial>(m: T, o: PatchOpt = {}): T & { userData: { fx: FxUniforms } } {
  const fx: FxUniforms = { uFlash: { value: 0 }, uFade: { value: 0 }, uFlashColor: { value: new THREE.Color('#fff3da') } }; m.userData.fx = fx; const wrap = o.wrap ?? 0.18, rim = o.rim ?? 0.12;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, look, fx, o.extra ?? {});
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vWPos; uniform float uTime; uniform float uWind;\n${o.vpars ?? ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${o.vertex ?? ''}`)
      .replace('#include <project_vertex>', `${WORLD_POSITION}\n${o.wind === 'leaf' ? LEAF_WIND : ''}\nvWPos = wP.xyz; vec4 mvPosition = viewMatrix * wP; gl_Position = projectionMatrix * mvPosition;`);
    let f = s.fragmentShader;
    const ramp = THREE.ShaderChunk.lights_physical_pars_fragment; if (!(ramp.includes(SOFT) && ramp.includes('reflectedLight.directSpecular += irradiance * specularBRDF')) && !warned) { warned = true; console.warn('look: lighting chunk changed, soft terminator disabled'); }
    f = f.replace('#include <lights_physical_pars_fragment>', ramp.replace(SOFT, `float dotNLraw = dot( geometryNormal, directLight.direction ); float dotNL = saturate( ( dotNLraw + ${wrap.toFixed(3)} ) / ${(1 + wrap).toFixed(3)} ); dotNL = mix( dotNL, dotNL * dotNL * ( 3. - 2. * dotNL ), .35 );`).replace('reflectedLight.directSpecular += irradiance * specularBRDF', 'reflectedLight.directSpecular += saturate( dotNLraw ) * directLight.color * specularBRDF'));
    f = f.replace('#include <common>', `#include <common>\nvarying vec3 vWPos; uniform float uTime; uniform vec3 uFogSun; uniform vec3 uSunDir; uniform vec3 uRim; uniform float uFlash; uniform float uFade; uniform vec3 uFlashColor; uniform vec3 uFill;\n${GRADE}\nfloat h13(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}\nfloat vn3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h13(i),h13(i+vec3(1,0,0)),f.x),mix(h13(i+vec3(0,1,0)),h13(i+vec3(1,1,0)),f.x),f.y),mix(mix(h13(i+vec3(0,0,1)),h13(i+vec3(1,0,1)),f.x),mix(h13(i+vec3(0,1,1)),h13(i+vec3(1,1,1)),f.x),f.y),f.z);}\n${o.pars ?? ''}`);
    if (o.fx) f = f.replace('#include <map_fragment>', '#include <map_fragment>\nfloat fadeEdge = 0.; if (uFade > 0.) { float dn = vn3(vWPos * .22); if (dn < uFade * 1.05) discard; fadeEdge = (1. - smoothstep(uFade * 1.05, uFade * 1.05 + .10, dn)); }');
    if (o.albedo) f = f.replace('#include <map_fragment>', o.albedo); if (o.normal) f = f.replace('#include <normal_fragment_maps>', o.normal);
    if (o.emissive) f = f.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${o.emissive}`);
    f = f.replace('#include <opaque_fragment>', `float rimK = pow(1. - saturate(dot(normal, normalize(vViewPosition))), 3.2) * saturate(normal.y * .5 + .65); outgoingLight += uRim * rimK * ${rim.toFixed(3)};\n${o.fx ? 'outgoingLight += diffuseColor.rgb * uFill * (.35 + .65 * saturate(dot(normal, normalize(vViewPosition)))); outgoingLight = mix(outgoingLight, uFlashColor * 1.7, uFlash * .72); outgoingLight += vec3(1., .5, .12) * fadeEdge * 3.;' : ''}\n#include <opaque_fragment>`);
    f = f.replace('#include <fog_fragment>', o.treeLine ? TREE_FOG : FOG_LIT); s.fragmentShader = f;
  };
  m.customProgramCacheKey = () => `look:${o.key ?? ''}:${wrap}:${rim}:${o.wind ?? ''}:${!!o.fx}:${(o.vertex ?? '').length}:${(o.albedo ?? '').length}${o.treeLine ? ':trees' : ''}`;
  return m as T & { userData: { fx: FxUniforms } };
}
/**
 * The high presets render linear HDR and tone-map in post; low tone-maps in the material. Air is authored in display
 * space, so in HDR it is blended there and mapped back. Both paths then show the same sky and the same haze.
 */
export const GRADE = `uniform float uHdr, uExposure;
vec3 dOut(vec3 c){ c = mat3(0.597190, 0.076000, 0.028400, 0.354580, 0.908340, 0.133830, 0.048230, 0.015660, 0.837770) * (c * uExposure / .6); c = mat3(1.604750, -0.102080, -0.003270, -0.531080, 1.108130, -0.072760, -0.073670, -0.006050, 1.076020) * ((c * (c + .0245786) - .000090537) / (c * (.983729 * c + .4329510) + .238081)); c = clamp(c, 0., 1.); return mix(c * 12.92, 1.055 * pow(max(c, vec3(.0001)), vec3(1. / 2.4)) - .055, step(.0031308, c)); }
vec3 dIn(vec3 s){ s = clamp(s, 0., .97); vec3 y = mix(s / 12.92, pow((s + .055) / 1.055, vec3(2.4)), step(.04045, s)); y = clamp(mat3(0.643038, 0.059269, 0.005962, 0.311187, 0.931436, 0.063929, 0.045775, 0.009295, 0.930118) * y, 0., .97); vec3 A = 1. - .983729 * y, B = .0245786 - .432951 * y, C = .000090537 + .238081 * y; return max(mat3(1.764741, -0.147028, -0.036337, -0.675778, 1.160252, -0.162436, -0.088963, -0.013224, 1.198773) * ((-B + sqrt(B * B + 4. * A * C)) / (2. * A)), 0.) * .6 / uExposure; }
`;
const FOG = `#ifdef USE_FOG
 vec3 fRay = vWPos - cameraPosition; float fD = length(fRay); fRay /= max(fD, 1.); float fA = 1. - exp(-pow(max(fD - fogNear * .35, 0.) / (fogFar - fogNear) * 1.7, 1.35));
 fA = clamp(fA + .10 * exp(-max(vWPos.y + 20., 0.) * .012) * smoothstep(fogNear * .3, fogNear * 1.6, fD), 0., .985); vec3 fC = mix(fogColor, uFogSun, pow(max(dot(fRay, uSunDir), 0.), 5.) * .8); FOG_BLEND
#endif`;
/** Lit surfaces: blend in display space even when the target is HDR. */
const BLEND = 'if (uHdr > .5) { if (fA > .002) gl_FragColor.rgb = mix(gl_FragColor.rgb, dIn(mix(dOut(gl_FragColor.rgb), fC, fA)), smoothstep(0., .06, fA)); } else gl_FragColor.rgb = mix(gl_FragColor.rgb, fC, fA);';
const FOG_LIT = FOG.replace('FOG_BLEND', BLEND);
// Karwal's shelter belts meet a sky already softened by the horizon
// painting. Keep a little of the foliage colour at full mist, using the
// same curve for a close mesh and its distant silhouette. The direct
// path needs less contrast than the HDR grade, especially at night.
const TREE_FOG = FOG.replace('FOG_BLEND',
  'fA *= 1. - mix(.11, .32, uHdr) * smoothstep(.38, .92, fA); ' + BLEND);
/** Unlit shaders write display colours directly. */
export const FOG_FLAT = FOG.replace('#ifdef USE_FOG', '').replace('#endif', '').replace('FOG_BLEND', 'gl_FragColor.rgb = mix(gl_FragColor.rgb, fC, fA);');
/** Depth pass that sways with the same wind, so leaf shadows move too. */
export function leafDepth(map: THREE.Texture, wind = true) {
  const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest: 0.45, side: THREE.DoubleSide });
  if (wind) d.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uTime: look.uTime, uWind: look.uWind });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime; uniform float uWind;')
      .replace('#include <project_vertex>', `${WORLD_POSITION}\n${LEAF_WIND}\nvec4 mvPosition = viewMatrix * wP; gl_Position = projectionMatrix * mvPosition;`);
  };
  d.customProgramCacheKey = () => `leaf-depth:${wind}`;
  return d;
}
