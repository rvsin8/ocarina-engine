import * as T from 'three';

// A continuous wash beyond the last surveyed field. Two values of opacity
// separate the distant shelter belts from individual eucalyptus crowns.
function shelterBelts() {
  const canvas = document.createElement('canvas');
  canvas.width = 4096;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  let state = 7353;
  const random = () => ((state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296);
  const crown = (x, y, w, h) => {
    ctx.beginPath();
    ctx.ellipse(x, y, w, h, 0, 0, Math.PI * 2);
    ctx.fill();
  };
  // Draw through the seam at north.
  for (const far of [true, false]) {
    ctx.fillStyle = far ? '#777' : '#fff';
    for (let i = 0; i < (far ? 118 : 47); i++) {
      const start = random() * canvas.width, count = 2 + Math.floor(random() * 7);
      for (let j = 0; j < count; j++) {
        const x = start + j * 13 + 6 * random(), slim = random() < .57;
        const h = (slim ? 36 : 18) * (.55 + random()) * (far ? .48 : 1);
        const w = h * (slim ? .105 : .48);
        for (const offset of x > canvas.width - 25 ? [0, -canvas.width] : x < 25 ? [0, canvas.width] : [0]) {
          const u = x + offset;
          ctx.fillRect(u - .7, 73 - h * .7, 1.4, h);
          crown(u, 73 - h * .67, w, h * .31);
          for (let k = 0; k < 30; k++) {
            const a = k * 2.4, r = .68 + .42 * random();
            crown(u + Math.sin(a) * w * r, 73 - h * (.67 + Math.cos(a) * .3 * r), 1 + random(), 1 + random() * 2);
          }
        }
      }
    }
  }
  // Low brush merges the roots into the haze, including at the cylinder seam.
  ctx.fillStyle = '#838383';
  for (let i = 0; i < canvas.width; i += 4) {
    const y = 72 + 3 * Math.sin(i * Math.PI / 128) + 4 * random();
    for (const x of [i, i - canvas.width, i + canvas.width]) crown(x, y, 9, 7 + random() * 4);
  }
  const texture = new T.CanvasTexture(canvas);
  texture.wrapS = T.RepeatWrapping;
  return texture;
}

export function horizon(scene, env) {
  const ink = env.sunset ? '#492843' : env.sky === 'dusk' ? '#111535' : '#415666';
  const belt = shelterBelts();
  const material = new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.BackSide, forceSinglePass: true,
    uniforms: {
      belt: { value: belt }, ink: { value: new T.Color(ink) },
      visibility: { value: .37 * Math.min(1, env.fog.far / 5200) },
    },
    vertexShader: `
      varying vec2 st;
      void main() {
        st = uv;
        vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.);
        gl_Position = p.xyww;
      }`,
    fragmentShader: `
      varying vec2 st;
      uniform sampler2D belt;
      uniform vec3 ink;
      uniform float visibility;
      void main() {
        vec4 t = texture2D(belt, st);
        float opacity = t.a * t.r * smoothstep(.06, .53, st.y);
        gl_FragColor = vec4(ink, opacity * visibility);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const trees = new T.Mesh(new T.CylinderGeometry(1, 1, .15, 96, 1, true).translate(0, .018, 0), material);
  trees.name = 'Karwal | distant shelter belts';
  trees.frustumCulled = false;
  trees.renderOrder = -10;
  scene.add(trees);
  return () => { trees.removeFromParent(); trees.geometry.dispose(); material.dispose(); belt.dispose(); };
}

// A small flock flies beyond the fields. Angular coordinates keep its
// apparent speed independent of walking speed and camera translation.
export function sparrows(scene, calm) {
  const vertices = [], offsets = [];
  const flock = [[0, 0], [.033, .02], [.076, .009], [.107, .032], [.151, .021],
    [.05, -.025], [.096, -.015], [.126, -.037], [.189, -.01], [.234, .01]];
  flock.forEach(([az, el], i) => {
    for (const side of [-1, 1]) {
      for (const [x, y] of [[0, 0], [.34, .35], [.44, .1], [.34, .35], [1, .2], [.44, .1]]) {
        vertices.push(side * x, y, 0);
        offsets.push(az, el, i);
      }
    }
  });
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
  geo.setAttribute('bird', new T.Float32BufferAttribute(offsets, 3));
  const mat = new T.ShaderMaterial({
    side: T.DoubleSide, depthWrite: false, transparent: true, forceSinglePass: true,
    uniforms: { time: { value: 0 } },
    vertexShader: `
      attribute vec3 bird;
      uniform float time;
      void main() {
        float seed = bird.z * 3.7;
        float angle = -1.10 + bird.x - time * .046 + .008 * sin(seed + time);
        float altitude = .181 + bird.y + .008 * sin(seed + time * 1.7);
        float size = .013 + .003 * cos(seed);
        float flap = sin(time * (13. + sin(seed)) + seed);
        float wing = position.y + pow(abs(position.x), 1.7) * flap * .56;
        vec3 dir = vec3(sin(angle), altitude, cos(angle));
        dir += size * vec3(position.x * cos(angle), wing, -position.x * sin(angle));
        vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(dir, 1.);
        gl_Position = p.xyww;
      }`,
    fragmentShader: `
      void main() {
        gl_FragColor = vec4(.036, .022, .048, .84);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new T.Mesh(geo, mat);
  mesh.name = 'Karwal | evening sparrows';
  mesh.frustumCulled = false;
  mesh.renderOrder = -9;
  scene.add(mesh);
  let first;
  return {
    update(t) { first ??= t; if (!calm()) mat.uniforms.time.value = t - first; },
    dispose() { mesh.removeFromParent(); geo.dispose(); mat.dispose(); },
  };
}
