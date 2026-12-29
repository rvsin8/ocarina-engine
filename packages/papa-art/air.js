import * as T from 'three';
import { waterfront } from './river.js';

// Small lights scatter in cold air. A single depth-tested draw for windows,
// strings of bulbs or street lights. The halo dies away with the light in fog.
function halation(data, high) {
  const geo = new T.InstancedBufferGeometry();
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  geo.setAttribute('position', new T.Float32BufferAttribute([-.5,-.5,0, .5,-.5,0, .5,.5,0, -.5,.5,0], 3));
  const sites = [], tint = [];
  for (const h of data.halos) {
    const c = new T.Color(h.tint).convertLinearToSRGB();
    sites.push(h.x, h.y, h.z, h.size);
    tint.push(c.r, c.g, c.b, h.strength);
  }
  geo.instanceCount = data.halos.length;
  geo.setAttribute('site', new T.InstancedBufferAttribute(new Float32Array(sites), 4));
  geo.setAttribute('lightInk', new T.InstancedBufferAttribute(new Float32Array(tint), 4));
  const mat = new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    uniforms: { far: { value: data.env.fog.far }, hdr: { value: high ? 1 : 0 } },
    vertexShader: `
      attribute vec4 site, lightInk;
      uniform float far;
      varying vec2 p;
      varying vec4 ink;
      void main() {
        vec4 at = viewMatrix * vec4(site.xyz, 1.);
        float dist = length(at.xyz);
        float limit = min(.74 * far, 2120.);
        float show = smoothstep(.24, .95, dist/site.w) * (1. - smoothstep(.1, 1., dist / limit));
        // Fade tiny bulbs before a row of them coalesces into one white dot.
        show *= mix(1. - smoothstep(8., 32., dist / site.w), 1., smoothstep(50., 110., site.w));
        p = position.xy * 2.;
        ink = vec4(lightInk.rgb, lightInk.a * show);
        at.xy += position.xy * site.w;
        at.z += 2.;
        gl_Position = projectionMatrix * at;
      }`,
    fragmentShader: `
      uniform float hdr;
      varying vec4 ink;
      varying vec2 p;
      void main() {
        float d = dot(p,p);
        float a = (.49 * exp(-d*5.) + .51 * exp(-d*49.)) * (1. - smoothstep(.61,1.,d));
        gl_FragColor = vec4(mix(ink.rgb, ink.rgb * ink.rgb * .67, hdr), ink.a * a);
      }`,
  });
  const m = new T.Mesh(geo, mat);
  m.name = 'Karwal | window light';
  m.renderOrder = 4;
  m.frustumCulled = false;
  return m;
}

// A flock folds its wings on the recovery stroke and glides between bursts.
// Birds fly in world space over the point of arrival, independent of the lens.
function flight(origin, dusk, high) {
  const points = [], phases = [], seed = [];
  function face(...vs) {
    for (const v of vs) { points.push(v[0], v[1], v[2]); phases.push(v[3] ?? 0); }
  }
  face([0,1,6],[-1.6,0,-3],[1.6,0,-3], [0,0,1],[-2.8,0,-6],[2.8,0,-6]);
  for (const side of [-1,1]) {
    const a = [0,0,3], b = [side * 5,1,3,.53], c = [side * 5,1,-1.3,.53], d = [0,0,-2];
    face(a,b,c, a,c,d, b,[side*11,0,-3,1],c);
  }
  for (let i = 0; i < 14; i++) seed.push(i * 2.37, Math.sin(i * 18.1) * .085 + (i - 6) * .027, (i*17 % 7) * 47);
  const geo = new T.InstancedBufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(points, 3));
  geo.setAttribute('wing', new T.Float32BufferAttribute(phases, 1));
  geo.setAttribute('bird', new T.InstancedBufferAttribute(new Float32Array(seed), 3));
  geo.instanceCount = seed.length / 3;
  const mat = new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: { clock: { value: 0 }, skyInk: { value: new T.Color(dusk ? '#372940' : '#57483c').convertLinearToSRGB().multiplyScalar(high ? .19 : 1) } },
    vertexShader: `
      uniform float clock;
      attribute float wing;
      attribute vec3 bird;
      void main() {
        float a = -1.96 + bird.y + .12 * clock;
        vec3 radial = vec3(sin(a), 0., cos(a));
        vec3 tangent = vec3(cos(a), 0., -sin(a));
        vec3 at = radial * (1060. + bird.z);
        at.y = 294. + 34. * sin(bird.x + clock * .76) + bird.z * .13;
        float burst = smoothstep(-.4,.2,sin(clock * 2.1 + bird.x));
        float flap = sin(clock * 22. + bird.x) * burst;
        vec3 p = position;
        p.y += (flap * 7. - 2. * wing) * wing;
        p.x *= 1. - abs(flap) * wing * .31;
        vec3 v = at + p.x * radial + p.z * tangent + vec3(0., p.y, 0.);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(v,1.);
      }`,
    fragmentShader: 'uniform vec3 skyInk; void main() { gl_FragColor = vec4(skyInk, 1.); }',
  });
  const m = new T.Mesh(geo, mat);
  m.name = 'Karwal | homeward flock';
  m.position.copy(origin);
  geo.boundingSphere = new T.Sphere(new T.Vector3(0, 300, 0), 1450);
  return m;
}

// A moving window on a stationary volume of snow. Wrap in world space so
// the cab drives through the flakes, and bank them in and out at the edges.
function snow(high) {
  const points = [];
  let seed = 7327;
  const next = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < (high ? 4608 : 3072); i++) points.push(next(), next(), next());
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(points, 3));
  const mat = new T.ShaderMaterial({
    uniforms: { clock: { value: 0 }, hdr: { value: high ? 1 : 0 } },
    transparent: true, depthWrite: false,
    vertexShader: `
      uniform float clock;
      varying float light;
      void main() {
        vec3 extent = vec3(1440., 656., 1440.);
        float phase = position.x * 71. + position.y * 39.;
        float size = fract(phase * 17.17);
        vec3 fall = vec3(14. + 6. * size, -24. - size * 23., -6.) * clock;
        fall.xz += vec2(sin(phase + clock * 1.3), cos(phase + clock * .9)) * (6. + size * 7.);
        vec3 d = (fract(position + (fall - cameraPosition) / extent + .5) - .5) * extent;
        vec3 edge = smoothstep(vec3(.34), vec3(.5), abs(d) / extent);
        float dist = length(d);
        light = (1. - max(max(edge.x, edge.y), edge.z)) * smoothstep(32., 110., dist)
              * (1. - smoothstep(270., 810., dist)) * smoothstep(0., 20., cameraPosition.y + d.y);
        light *= (.5 + .35 * size) * (.82 + .18 * cos(phase + clock * 2.));
        vec4 at = viewMatrix * vec4(cameraPosition + d, 1.);
        gl_PointSize = clamp((.78 + size) * 435. / max(42., -at.z), 1.38, 6.5);
        gl_Position = projectionMatrix * at;
      }`,
    fragmentShader: `
      uniform float hdr;
      varying float light;
      void main() {
        vec2 p = (gl_PointCoord - .5) * 2.;
        p.x = (p.x - .27 * p.y) * 1.27;
        float a = (1. - smoothstep(.02, .98, dot(p,p))) * light;
        gl_FragColor = vec4(mix(vec3(.88,.92,1.), vec3(.45,.52,.76), hdr), a);
      }`,
  });
  const m = new T.Points(geo, mat);
  m.name = 'New York | river snow';
  m.renderOrder = 5;
  m.frustumCulled = false;
  return m;
}

export function winterAir(scene, game, high, hasWater=false) {
  const objects = [], { env, halos } = game.scene;
  if (halos?.length) objects.push(halation(game.scene, high));
  const river = game.sceneId === 'k-cab' && !hasWater ? waterfront() : null;
  if (river) objects.push(river);
  const drifting = game.sceneId === 'k-cab' ? snow(high) : game.scene.terrain && env.music !== 'last' && env.music !== 'city' && env.music !== 'memory'
    ? flight(game.player.pos, env.sky === 'dusk', high) : null;
  if (drifting) objects.push(drifting);
  for (const m of objects) scene.add(m);
  let start;
  return {
    update(t) {
      start ??= t;
      if (river) river.material.uniforms.clock.value = game.camera.calm ? 0 : t - start;
      if (drifting) {
        drifting.visible = !game.camera.calm;
        drifting.material.uniforms.clock.value = t - start;
      }
    },
    dispose() {
      for (const m of objects) { m.removeFromParent(); m.geometry.dispose(); m.material.dispose(); }
      objects.length = 0;
    },
  };
}
