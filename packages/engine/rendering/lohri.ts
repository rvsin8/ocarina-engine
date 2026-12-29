import * as T from 'three';
import { look } from './look';

/** The bonfire is seen from every side. Each plume is a stack of rings,
 * narrower and more susceptible to the crosswind as the hot gases rise.
 * One indexed draw for all of them, one for the haze, one for the updraft. */
function plumes() {
  const points: number[] = [], local: number[] = [], index: number[] = [];
  const sides = 9, levels = 13;
  for (let i = 0; i < 16; i++) {
    const seed = i * 2.4, x = Math.sin(seed), z = Math.cos(seed);
    const radius = i < 4 ? 5 : i < 9 ? 14 : 22;
    const height = 92 - i * 3.6 + Math.sin(i * 3.7) * 12;
    const width = i < 4 ? 12 : i < 9 ? 9.5 : 7;
    for (let j = 0; j <= levels; j++) {
      const y = j / levels, r = width * Math.pow(1 - y, .71) * (1 + .26 * Math.sin(y * 5));
      for (let k = 0; k < sides; k++) {
        const a = k * 2 * Math.PI / sides, b = points.length / 3, next = b + (k + 1) % sides - k;
        points.push(x * radius * (1 - y * .48) + Math.sin(a) * r, 5 + y * height, z * radius * (1 - y * .48) + Math.cos(a) * r);
        local.push(y, seed, a);
        if (j < levels) index.push(b, next, b + sides, next, next + sides, b + sides);
      }
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(points, 3));
  geometry.setAttribute('plume', new T.Float32BufferAttribute(local, 3));
  geometry.setIndex(index);
  const material = new T.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { t: look.uTime, hdr: look.uHdr },
    vertexShader: `
      attribute vec3 plume;
      uniform float t;
      varying vec2 v;
      void main() {
        vec3 p = position;
        float h = plume.x, seed = plume.y, phase = seed + h * 9. - t * 5.5;
        float curl = sin(phase) + .48 * sin(2.1 * phase + seed);
        p.x += h * (11. * h + 8. * sin(7. * h - t * 3.3) + 5. * curl);
        p.z += h * (5. * cos(phase * .72) + 3. * sin(phase * 1.6));
        p.y *= 1. + h * (.13 * sin(t * 5.2 + seed) + .08 * sin(phase * .63));
        v = vec2(h, .5 * sin(plume.z * 2. + phase) + .36 * curl);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
      }`,
    fragmentShader: `
      varying vec2 v;
      uniform float hdr;
      void main() {
        float cool = clamp(v.x + v.y * .14, 0., 1.);
        vec3 heat = mix(vec3(1.,.95,.68), vec3(1.,.59,.095), smoothstep(.02,.58,cool));
        heat = mix(heat, vec3(1.,.145,.018), smoothstep(.39,.91,cool));
        float a = (.72 - .28 * v.x) * (1. - smoothstep(.68,1.,v.x));
        if (hdr > .5) heat = heat * heat * vec3(3.8,1.85,1.15);
        gl_FragColor = vec4(heat, a);
      }`,
  });
  return new T.Mesh(geometry, material);
}

function updraft() {
  const seed = [];
  for (let n = 0; n < 88; n++) seed.push((n * .618) % 1, n * 4.91, (n * .359) % 1);
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(seed, 3));
  const material = new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { t: look.uTime },
    vertexShader: `
      uniform float t;
      varying float fade;
      void main() {
        float s = position.y, h = fract(position.x + t * (.21 + position.z * .28));
        float radius = 10. + position.z * 16. + h * 15.;
        vec3 p = vec3(radius * sin(s) + h * h * 48. + 7. * sin(14. * h + s),
                      12. + h * (91. + 76. * position.z), radius * cos(s) + 4. * cos(t * 2. + s));
        vec4 mv = modelViewMatrix * vec4(p,1.);
        fade = (1. - smoothstep(.37, .98, h)) * (.7 + .3 * sin(s + t * 16.)) * (1. - smoothstep(680., 1350., -mv.z));
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp((600. + 390. * position.z) / max(1., -mv.z), 1., 5.);
      }`,
    fragmentShader: `
      varying float fade;
      void main() {
        vec2 uv = (gl_PointCoord - .5) * vec2(1.6, .94);
        gl_FragColor = vec4(1., .52, .12, (1. - smoothstep(.08, .5, length(uv))) * fade);
      }`,
  });
  return new T.Points(geometry, material);
}

function glow() {
  const material = new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { t: look.uTime },
    vertexShader: `
      varying vec2 q;
      void main() {
        q = uv * 2. - 1.;
        vec4 c = modelViewMatrix * vec4(2., 48., 0., 1.);
        c.xy += position.xy;
        gl_Position = projectionMatrix * c;
      }`,
    fragmentShader: `
      varying vec2 q;
      uniform float t;
      void main() {
        float d = dot(q,q);
        gl_FragColor = vec4(1.,.34,.046, (.28 + .026 * sin(t * 8.)) * exp(-d * 4.) * (1. - smoothstep(.55,1.,d)));
      }`,
  });
  return new T.Mesh(new T.PlaneGeometry(178, 206), material);
}

export function lightBonfire(logs: T.Group) {
  const root = new T.Group(), fire = plumes(), sparks = updraft(), haze = glow();
  sparks.geometry.boundingSphere = new T.Sphere(new T.Vector3(22, 88, 0), 137);
  fire.renderOrder = 5; haze.renderOrder = 6; sparks.renderOrder = 7;
  const flame = new T.PointLight('#ff8836', 1480, 590, 1.25);
  flame.position.y = 43;
  root.add(logs, fire, haze, sparks, flame);
  return {
    root,
    update(_v: unknown, time: number) {
      flame.position.x = 4 * Math.sin(time * 3.8);
      flame.position.z = 3 * Math.cos(time * 2.3);
      flame.intensity = 1480 * (1 + .13 * Math.sin(time * 9.1) + .08 * Math.sin(time * 19.7));
    },
    dispose() {
      for (const m of [fire, haze, sparks]) { m.geometry.dispose(); m.material.dispose(); }
      flame.dispose();
    },
  };
}
