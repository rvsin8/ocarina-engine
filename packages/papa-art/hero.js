import * as THREE from 'three';

// Attachments for the orange-turban-elder sculpt only. Measurements are in metres
// relative to its bind-pose joints, before the game's 36 units/metre scale.
const { PI, sin, cos, sqrt } = Math;
const TAU = PI * 2;
const clamp = x => Math.min(1, Math.max(0, x));

// Batch differently shaped ribbons into one indexed mesh per material.
function cloth() {
  const vertices = [], colours = [], uvs = [], indices = [];
  function patch(cols, rows, sample, loop = false) {
    const start = vertices.length / 3, stride = cols + (loop ? 0 : 1);
    for (let row = 0; row <= rows; row++) {
      for (let col = 0; col < stride; col++) {
        const u = col / cols, v = row / rows;
        const [x, y, z, colour, light = 1] = sample(u, v);
        vertices.push(x, y, z);
        colours.push(colour.r * light, colour.g * light, colour.b * light);
        uvs.push(u, v);
        if (row && col < cols) {
          const i = start + (row - 1) * stride + col;
          const j = start + (row - 1) * stride + (col + 1) % stride;
          indices.push(i, j, i + stride, j, j + stride, i + stride);
        }
      }
    }
  }
  function finish(name, options) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    g.setIndex(indices);
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({
      roughness: .91, vertexColors: true, side: THREE.DoubleSide, ...options
    }));
    m.name = name;
    m.castShadow = m.receiveShadow = true;
    return m;
  }
  return { patch, finish };
}

// Unbroken spiralling pleats over a slightly offset crown. Deep rolled seams
// alternate with wide soft faces. The lowermost edge tucks inside the sculpt.
function dastar(detail) {
  const web = cloth();
  const amber = new THREE.Color(0xdb631e), sun = new THREE.Color(0xffaa4e);
  const steps = detail ? 8 : 5;
  const fold = [0, .045, .125, .24, .37, .56, .75, .95];
  const belly = [0, .08, .61, .91, 1, .84, .56, .19];
  const bands = 7;
  web.patch(detail ? 64 : 40, bands * steps, (u, v) => {
    const n = Math.round(v * bands * steps);
    const i = Math.floor(n / steps);
    const j = Math.round((n % steps) * 7 / (steps - 1));
    const t = (i + fold[j]) / bands;
    const a = u * TAU;
    const foldLine = Math.sqrt(.009 + sin(a + .10) ** 2);
    const lower = .129 + .052 * cos(a) - .018 * foldLine - .01 * sin(a);
    const edge = Math.asin((lower - .206) / .144);
    const arc = edge + (PI / 2 - edge) * t
      + sin(t * PI) * (.30 * sin(a + 1.1 * t) - .22 * (foldLine - .53) + .018 * sin(5 * a + t));
    const relief = belly[j] * (.004 + .002 * sin(2 * a + i * .7)) + sin(7 * a - 6 * t) * .0014;
    const r = 1 - .27 * clamp(1 - 35 * t);
    const x = (.134 + relief) * r * cos(arc) * sin(a) - .019 * t ** 4;
    const z = (.152 + relief) * r * cos(arc) * cos(a) - .015 - .015 * t ** 3;
    const y = .206 + (.144 + relief) * sin(arc);
    const tint = amber.clone().lerp(sun, .14 + .58 * t + .13 * sin(2.2 * i));
    return [x, y, z, tint, .76 + .23 * belly[j] + .035 * sin(3 * a + i)];
  }, true);
  return web.finish('Saffron pleats');
}

function beard(detail) {
  const web = cloth();
  const pewter = new THREE.Color(0x9c9893), pearl = new THREE.Color(0xeee9df);
  const count = detail ? 82 : 38;
  for (let i = 0; i < count; i++) {
    const f = (i + .5) * 2 / count - 1;
    const shade = .51 + .21 * sin(1.91 * i) + .18 * cos(5.03 * i);
    const c = pewter.clone().lerp(pearl, shade);
    const start = .023 + .018 * f ** 2 + .005 * cos(i * .87);
    const length = .104 - .035 * f ** 2 + .009 * sin(i * 2.54) + .005 * sin(i * .4);
    web.patch(2, detail ? 8 : 5, (u, t) => {
      const edge = 2 * u - 1;
      const width = .162 / count * (1 - t ** 3);
      const flow = .0026 * sin(10 * t + 9 * f) + .002 * sin(14 * t + .67 * i) + .004 * sin(7 * f) * t;
      const x = .089 * f * (1 - .64 * t ** 1.25) + flow + edge * width;
      const y = start - t * length;
      const z = .146 - .031 * t - .025 * t ** 2 + .0025 * sin(t * PI)
        - (.042 * f ** 2 + .023 * f ** 4) * (1 - t) ** 2 + .018 * f ** 2 * t ** 2
        + .003 * sin(3.9 * i) - .0008 * edge ** 2;
      return [x, y, z, c, .79 + .19 * t + .045 * cos(7 * t + i)];
    });
  }
  const mesh = web.finish('Silver wisps');
  mesh.castShadow = false;
  return mesh;
}

// Thin irides on the actual eyeball surface. Keep the existing lids in front
// so Rig.apply can blink normally, without sampling or changing its pose.
function eyes() {
  const web = cloth(), pupil = new THREE.Color(0x130f13), brown = new THREE.Color(0x91592a);
  const glint = new THREE.Color(0xfff6da);
  for (const side of [-1, 1]) {
    web.patch(24, 9, (u, t) => {
      const a = u * TAU, x = .0082 * t * cos(a), y = .0082 * t * sin(a);
      const ring = t > .44 && t < .96 ? .57 - .3 * sin(a) + .1 * sin(8 * a) : 0;
      const c = pupil.clone().lerp(brown, ring);
      const light = Math.hypot(x - .0031, y - .0023);
      return [side * .0399 + x, .11849 + y, .09314 + sqrt(.0201 ** 2 - x * x - y * y),
        c.lerp(glint, clamp((.0021 - light) * 880))];
    }, true);
  }
  const mesh = web.finish('Catchlights', { roughness: .25 });
  mesh.castShadow = false;
  return mesh;
}

// Woven indigo drape with a repeating thread-count diamond and small cross stitches.
// The hem and border use the same motif at different scales.
function weave() {
  const size = 128, rows = size * 4, data = new Uint8Array(size * rows * 4);
  for (let y = 0; y < rows; y++) for (let x = 0; x < size; x++) {
    const dx = Math.min(x, size - x - 1), dy = Math.min(y, rows - y - 1);
    const border = Math.min(dx, dy * .72);
    const d = Math.abs((x % 32) - 16) + Math.abs((y % 32) - 16);
    const gold = [241, 177, 73], rust = [174, 56, 24], teal = [28, 82, 85];
    let colour = teal;
    if (border < 3 || (border > 13 && border < 16)) colour = gold;
    else if (border < 13) colour = d < 4 || d > 26 || Math.abs(d - 16) < 2 ? gold : rust;
    else if (dy < 38) colour = Math.abs(d - 15) < 3 ? gold : rust;
    else if (d < 3 || Math.abs(d - 12) < 1) colour = [62, 112, 103];
    const shade = .95 + .04 * sin(x * 2.7) + .05 * cos(y * 3.1);
    const offset = (y * size + x) * 4;
    for (let k = 0; k < 3; k++) data[offset + k] = colour[k] * shade;
    data[offset + 3] = 255;
  }
  const map = new THREE.DataTexture(data, size, rows);
  map.colorSpace = THREE.SRGBColorSpace;
  map.generateMipmaps = true;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.magFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  return map;
}

function shawl(detail) {
  const web = cloth(), white = new THREE.Color(0xffffff);
  // Cross-sections in chest space go from the front hem, up over the
  // shoulder, then down to the longer loose end on Papa's back.
  const path = new THREE.CatmullRomCurve3([
    [.128, -.30, .172], [.116, -.10, .178], [.127, .067, .174],
    [.145, .195, .136], [.148, .264, .047], [.151, .27, -.032],
    [.142, .202, -.136], [.123, .086, -.166], [.102, -.072, -.164],
    [.115, -.228, -.17], [.13, -.407, -.182]
  ].map(p => new THREE.Vector3(...p)));
  web.patch(detail ? 22 : 14, detail ? 42 : 26, (u, t) => {
    const p = path.getPointAt(t), tangent = path.getTangentAt(t);
    const w = 2 * u - 1, arc = 1 - Math.exp(-((t - .45) ** 2) / .019);
    const ripple = .008 * sin(19 * u + t * 7) + .003 * cos(38 * u - t * 2);
    const offset = ripple - .049 * w * arc - .017 * w ** 2 * arc;
    return [p.x + w * (.057 + .033 * arc), p.y - tangent.z * offset - .007 * w,
      p.z + tangent.y * offset, white, .88 + 10 * ripple];
  });
  return web.finish('Woven shoulder drape', { map: weave() });
}

// The elder uses one packed material atlas. Limit the response to warm
// pixels weighted to his head joint so his shield, eyes and outfit keep
// their authored response. Preserve the rig's damage and fade uniforms.
function complexion(root, head) {
  const undo = [];
  root.traverse(mesh => {
    if (!mesh.isSkinnedMesh) return;
    const index = mesh.skeleton.bones.indexOf(head);
    if (index < 0) return;
    const source = mesh.material, skin = source.clone();
    skin.onBeforeCompile = (shader, gl) => {
      source.onBeforeCompile(shader, gl);
      shader.vertexShader = 'varying float cheekWeight;\n' + shader.vertexShader.replace(
        '#include <begin_vertex>', `#include <begin_vertex>
        cheekWeight = dot(vec4(1.) - step(vec4(.5), abs(skinIndex - vec4(${index}.))), skinWeight);`);
      shader.fragmentShader = 'varying float cheekWeight;\n' + shader.fragmentShader.replace(
        '#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        float warmth = smoothstep(.025,.11,diffuseColor.r-diffuseColor.g);
        float skinMask = cheekWeight * warmth;
        roughnessFactor = mix(roughnessFactor,max(.84,roughnessFactor),skinMask);
        diffuseColor.rgb *= mix(vec3(1.),vec3(1.0,.972,.95),skinMask);`);
    };
    skin.customProgramCacheKey = () => source.customProgramCacheKey() + ':elder-cheeks:' + index;
    mesh.material = skin;
    undo.push(() => { mesh.material = source; skin.dispose(); });
  });
  return () => undo.forEach(restore => restore());
}

/** The attachment owns all generated meshes and restores the rig material on detach. */
export function dressPapa(root, quality = 'high') {
  const head = root.getObjectByName('head'), chest = root.getObjectByName('chest');
  if (!head || !chest) throw new Error('Expected the Papa humanoid rig');
  const detail = quality === 'high', wrap = dastar(detail), silver = beard(detail);
  const drape = shawl(detail), iris = eyes();
  const restoreSkin = complexion(root, head);
  head.add(wrap, silver, iris);
  chest.add(drape);
  return {
    update(seconds) {
      const breeze = sin(seconds * 1.73) * .018 + sin(seconds * 2.92) * .009;
      silver.rotation.x = .38 * breeze;
      drape.rotation.x = breeze;
    },
    dispose() {
      restoreSkin();
      for (const piece of [wrap, silver, iris, drape]) {
        piece.removeFromParent();
        piece.geometry.dispose();
        piece.material.map?.dispose();
        piece.material.dispose();
      }
    }
  };
}
