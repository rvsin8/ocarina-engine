import * as T from 'three';
import type { SceneBuilder } from '@world/scenes/builder';
import { look, patch } from './look';

/** Chrome around the glass, a handle, a plate and the split lenses of the
 * car we spend the night following. These join the existing material batches. */
export function taxiTrim(b: SceneBuilder) {
  const chrome = { mat: 'metal', tint: '#e8d9ba', bevel: .25, solid: false } as const;
  const rubber = { mat: 'dark', bevel: .15, solid: false } as const;
  for (const side of [-1, 1]) {
    b.box(side * 24.5, 23, -90.8, 14.6, 9, 2, chrome);
    b.box(side * 25.6, 24, -92.5, .7, 7, .9, rubber);
    b.box(side * 24.5, 27, -92.5, 13, .5, .9, rubber);
    b.box(side * 21, 11, -96.3, 2.8, 10, 3.2, rubber);
    b.box(side * 30.3, 35.3, -65, .9, .65, 43, chrome);
    b.box(side * 12, 40, -30, 10, 8, 6, { ...rubber, bevel: 2.6 });
  }
  b.box(0, 14, -96.5, 66, 2.2, 1.5, rubber);
  b.box(0, 34.2, -88, 60, 1, 1.6, chrome);
  b.box(0, 37.5, -56, 58, 1.25, 1.6, chrome);
  b.box(0, 56, -39, 51, 1.2, 1, chrome);
  b.box(0, 25, -92.1, 34, .68, 1.2, chrome);
  b.box(0, 28, -92, 8.3, 1.7, 2, chrome);
  b.box(0, 18.3, -92, 15, 7.6, 1.2, rubber);
  b.box(0, 60, -6, 28, 1.3, 11, rubber);
}

/** Two long bars of sky between the buildings, with sodium lights below: what enamel and glass show at night. */
export const shine = (glass: boolean) => `
        vec3 r = inverseTransformDirection(reflect(-normalize(vViewPosition), normal), viewMatrix);
        vec2 street = vWPos.xz * .003 + r.xz * 1.4;
        float shine = smoothstep(.82, 1., sin(1.8 * street.x) * cos(2.8 * street.y));
        float skyBar = smoothstep(.28, .84, r.y) * (.59 + .41 * cos(street.x * 4.3));
        vec3 reflection = vec3(1., .51, .16) * shine * .42 + vec3(.15,.24,.53) * skyBar;
        totalEmissiveRadiance += ${glass ? 'reflection * .28 + vec3(.007,.019,.042)' :
          'vColor.rgb * (.16 + .14 * skyBar + .45 * shine) + reflection * .11'};
      `;
/** The same shine on a sculpted part, which has painted textures of its own to keep. */
export function polish(m: T.Material, glass: boolean) {
  const before = m.onBeforeCompile, key = m.customProgramCacheKey;
  m.onBeforeCompile = function (s, r) { before.call(this, s, r); s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n{${shine(glass).replaceAll('vColor.rgb', 'diffuseColor.rgb')}}`); };
  m.customProgramCacheKey = () => key.call(m) + (glass ? ':shine-glass' : ':shine');
}
/** Street light passing over enamel and glass. Keep colour in shadow on the
 * low tier, where there isn't a reflection probe. Use the hero cab only. */
export function taxiFinish(body: T.Group, owned: Set<T.Material | T.BufferGeometry>) {
  for (const child of body.children) {
    if (!(child instanceof T.Mesh)) continue;
    const glass = child.material.transparent;
    if (!glass && child.material.userData.surface !== 'paint') continue;
    const finish = patch(new T.MeshStandardMaterial({
      vertexColors: true, metalness: glass ? .18 : .16, roughness: glass ? .18 : .32,
      transparent: glass, opacity: glass ? .73 : 1, depthWrite: !glass, envMapIntensity: glass ? .88 : .47,
    }), {
      key: glass ? 'river-glass' : 'cab-enamel',
      emissive: shine(glass),
    });
    child.material = finish;
    owned.add(finish);
  }
}

/** Light from the two lenses, plus its broken trail on the asphalt. Both
 * lenses, the reflection and the soft shadow share one draw call. Alpha
 * only darkens the road beneath the car. The light adds to what is there. */
export function tailLights(apart = 25, back = -94.2) {
  const geo = new T.BufferGeometry();
  const pos: number[] = [], local: number[] = [], indices: number[] = [];
  for (const side of [-1, 1]) for (const road of [0, 1]) {
    const i = pos.length / 3;
    for (const y of [-1, 1]) for (const x of [-1, 1]) {
      pos.push(apart * side + x * (road ? 32 : 22), road ? 1.4 : 27.5 + y * 17, road ? -125 + y * 41 : back);
      local.push(x, y, road);
    }
    indices.push(i, i + 1, i + 2, i + 2, i + 1, i + 3);
  }
  const start = pos.length / 3;
  for (const z of [-1, 1]) for (const x of [-1, 1]) {
    pos.push(x * 57, .93, z * 121);
    local.push(x, z, 2);
  }
  indices.push(start, start + 1, start + 2, start + 2, start + 1, start + 3);
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute('local', new T.Float32BufferAttribute(local, 3));
  geo.setIndex(indices);
  const mat = new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.DoubleSide, forceSinglePass: true,
    blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor,
    uniforms: { brake: { value: 0 }, hdr: look.uHdr },
    vertexShader: `
      attribute vec3 local;
      varying vec3 uvw;
      varying vec2 roadCoord;
      void main() {
        uvw = local;
        roadCoord = (modelMatrix * vec4(position, 1.)).xz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      uniform float brake, hdr;
      varying vec3 uvw;
      varying vec2 roadCoord;
      void main() {
        vec2 p = uvw.xy;
        if (uvw.z > 1.5) {
          float d = max(abs(p.x)*.87, abs(p.y)*.78) + dot(p,p)*.11;
          gl_FragColor = vec4(0.,0.,0.,.81 * (1. - smoothstep(.46, .94, d)));
          return;
        }
        float d2 = dot(p,p);
        float a = .27 * exp(-4. * d2) + .63 * exp(-dot(p*p, vec2(13.,76.)));
        if (uvw.z > .5) {
          float ripple = .76 + .24 * sin(dot(roadCoord, vec2(.17, .74)) + sin(roadCoord.x));
          a = ripple * (.34 * exp(-6. * d2) + .22 * exp(-41.*p.x*p.x - 2.7*p.y*p.y));
        }
        a *= (1. - smoothstep(.68, 1., d2)) * (.76 + .97 * brake);
        gl_FragColor = vec4(mix(vec3(1.,.19,.042),vec3(.77,.063,.022),hdr) * a, 0.);
      }`,
  });
  const light = new T.Mesh(geo, mat);
  light.name = 'New York | tail light spill';
  light.renderOrder = 3;
  return light;
}
