import * as T from 'three';

// Wrap a fixed volume around the camera in world space. A passing flake
// stays put when the cab turns. No per-frame buffer uploads.
export function flurries(scene, high, calm) {
  const geometry = new T.BufferGeometry();
  const seeds = new Float32Array((high ? 4800 : 2200) * 3);
  let seed = 385;
  for (let i = 0; i < seeds.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    seeds[i] = seed / 4294967296;
  }
  geometry.setAttribute('position', new T.BufferAttribute(seeds, 3));
  const material = new T.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { time: { value: 0 } },
    vertexShader: `
      uniform float time;
      varying float alpha;
      void main() {
        vec3 box = vec3(1200., 480., 1200.);
        vec3 drift = vec3(11., -24. - position.x * 23., 6.) * time;
        drift.x += sin(time * 1.7 + position.z * 91.) * 6.;
        vec3 p = mod(position * box + drift - cameraPosition + box * .5, box) - box * .5;
        vec4 mv = viewMatrix * vec4(cameraPosition + p, 1.);
        float d = length(p);
        alpha = smoothstep(32., 115., d) * (1. - smoothstep(280., 598., d))
          * (1. - smoothstep(185., 240., abs(p.y))) * (.22 + .52 * position.y);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp((580. + 390. * position.y) / max(1., -mv.z), 1., 6.);
      }`,
    fragmentShader: `
      varying float alpha;
      void main() {
        float r = length(gl_PointCoord - .5);
        gl_FragColor = vec4(.78, .84, 1., alpha * (1. - smoothstep(.04, .50, r)));
      }`,
  });
  const points = new T.Points(geometry, material);
  points.name = 'New York | flurries';
  points.frustumCulled = false;
  points.renderOrder = 18;
  scene.add(points);
  return {
    update(t) { points.visible = !calm(); material.uniforms.time.value = t; },
    dispose() { points.removeFromParent(); geometry.dispose(); material.dispose(); },
  };
}
