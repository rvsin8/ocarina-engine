import * as T from 'three';
import { patch } from '@engine/rendering/look';
import { litterRelief } from './ground.js';
import { brickRelief } from './masonry.js';
import { rippleRelief } from './water.js';
import { RIDGE } from './light.js';
import { HUES, growPlant, growTree, leafAtlas, treeDepth, treeMaterial } from './trees.js';

// Which tree stands on which of the scene's existing trunks. Positions, scale and colliders are
// the game's own. Only the drawing changes, and the stock drawing is hidden, not removed.
const BOHR_SCALE = 2.5; // the hill tree is authored at the size it is planted
const hash = (x, z, n = 0) => { const v = Math.sin(x * 12.9898 + z * 78.233 + n * 37.719) * 43758.5453; return v - Math.floor(v); };
const VARIANTS = { tahli: 2, neem: 1, kikar: 1, kachnar: 1, safeda: 2, khajoor: 1, bohr: 1, plane: 2 };
const Q = new T.Quaternion(), E = new T.Euler(), P = new T.Vector3(), S = new T.Vector3();
const place = (x, y, z, yaw, s, sy, tilt = 0) => new T.Matrix4().compose(P.set(x, y, z), Q.setFromEuler(E.set(tilt, yaw, 0, 'YXZ')), S.set(s, sy, s));

function speciesFor(kind, i, canal) {
  if (i.species) return i.species; // the campaign names its trees
  const h = hash(i.x, i.z);
  if (kind === 'tree-oak') return i.s > 2 ? 'bohr' : canal && Math.abs(i.z - canal(i.x)) < 430 ? (h < .82 ? 'tahli' : 'kikar') : h < .50 ? 'tahli' : 'neem';
  if (kind === 'tree-birch') return h < .74 ? 'kikar' : 'tahli';
  if (kind === 'tree-blossom') return 'kachnar';
  return h < .86 ? 'safeda' : 'khajoor';
}

// ---------------------------------------------------------------- shared kit
/** Painted atlas, grown meshes and baked distance cards. Survives scene changes; the owner disposes it. */
/** Trees on the far slopes sit in the same haze as the slope, a shade deeper so the line still reads. */
function hazed(material) {
  const before = material.onBeforeCompile, key = material.customProgramCacheKey, uNight = material.userData.uNight = { value: 0 };
  material.onBeforeCompile = function (s, r) {
    before.call(this, s, r); s.uniforms.uNight = uNight; const end = s.fragmentShader.lastIndexOf('}');
    s.fragmentShader = s.fragmentShader.slice(0, end) + `{ vec3 far0, far1; float k0; { ${RIDGE(false)} far0 = mountain; k0 = atRidge; } { ${RIDGE(true)} far1 = mountain; } vec3 far_ = mix(far0, far1, uNight) * .90; gl_FragColor.rgb = mix(gl_FragColor.rgb, uHdr > .5 ? dIn(far_) : far_, .70 * k0); }` + s.fragmentShader.slice(end);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uNight;');
  };
  material.customProgramCacheKey = () => key.call(material) + ':hazed'; return material;
}
export function createKit(gl, quality = 'high', { hills = true } = {}) {
  const high = quality === 'high', atlas = leafAtlas(high ? 384 : 224), msaa = !!gl.getContextAttributes()?.antialias && high;
  const material = hills ? hazed(treeMaterial(atlas, { msaa })) : treeMaterial(atlas, { msaa }), low = treeMaterial(atlas, { msaa, clear: [30, 62] }), depth = treeDepth(atlas), meshes = new Map(), plants = new Map();
  const tree = (kind, variant, far) => {
    const id = `${kind}${variant}${far ? 'f' : 'n'}`;
    if (!meshes.has(id)) meshes.set(id, growTree(kind, variant + 1, far));
    return meshes.get(id);
  };
  const plant = kind => { if (!plants.has(kind)) plants.set(kind, growPlant(kind, !high && kind === 'shrub')); return plants.get(kind); };
  let cards = null, brick = null, ripple = null, litter = null;
  return {
    get brick() { return brick ??= brickRelief(high ? 512 : 256); },
    get litter() { return litter ??= litterRelief(high ? 512 : 256); },
    get ripple() { return ripple ??= rippleRelief(high ? 256 : 128); },
    quality, atlas, material, low, depth, tree, plant,
    get cards() { return cards ??= bakeCards(gl, atlas, tree, high ? 256 : 160, msaa, hills); },
    dispose() {
      for (const g of [...meshes.values(), ...plants.values()]) g.dispose();
      cards?.dispose(); brick?.dispose(); litter?.dispose(); ripple?.dispose(); atlas.dispose(); material.dispose(); low.dispose(); depth.dispose();
    }
  };
}

// Each species photographed from two sides with the game's renderer, so a distant tree has
// exactly the outline of the near one for two triangles.
function bakeCards(gl, atlas, tree, cell, msaa, hills = true) {
  const list = Object.keys(VARIANTS).flatMap(kind => [0, 1].map(side => ({ kind, side, variant: side % VARIANTS[kind] })));
  const cols = 4, rows = Math.ceil(list.length / cols);
  const target = new T.WebGLRenderTarget(cols * cell, rows * cell * 1.5, { generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, depthBuffer: true, colorSpace: T.NoColorSpace });
  const material = new T.MeshBasicMaterial({ map: atlas, vertexColors: true, alphaTest: .42, side: T.DoubleSide, toneMapped: false, fog: false });
  // Eight bits are kind to dark greens only in gamma space.
  material.onBeforeCompile = shader => { shader.fragmentShader = shader.fragmentShader.replace('#include <colorspace_fragment>', 'gl_FragColor.rgb = sqrt(max(gl_FragColor.rgb, 0.));'); };
  const scene = new T.Scene(), camera = new T.OrthographicCamera(-1, 1, 1, -1, 1, 4000), mesh = new T.Mesh(undefined, material); mesh.frustumCulled = false; scene.add(mesh);
  const keep = { target: gl.getRenderTarget(), auto: gl.autoClear, color: gl.getClearColor(new T.Color()), alpha: gl.getClearAlpha(), shadows: gl.shadowMap.enabled };
  const frames = {};
  gl.autoClear = false; gl.shadowMap.enabled = false; gl.setClearColor(0x6f8038, 0); gl.setRenderTarget(target); gl.clear();
  list.forEach(({ kind, side, variant }, n) => {
    const g = tree(kind, variant, false), b = g.boundingBox, half = Math.max(-b.min.x, b.max.x, -b.min.z, b.max.z) * 1.02, lo = -8, hi = b.max.y * 1.02;
    const x = n % cols, y = Math.floor(n / cols);
    mesh.geometry = g; mesh.rotation.y = side * Math.PI / 2;
    Object.assign(camera, { left: -half, right: half, top: hi, bottom: lo }); camera.position.set(0, 0, 2000); camera.updateProjectionMatrix();
    target.viewport.set(x * cell, y * cell * 1.5, cell, cell * 1.5); target.scissor.copy(target.viewport); target.scissorTest = true;
    gl.setRenderTarget(target); gl.render(scene, camera);
    (frames[kind] ??= []).push({ rect: new T.Vector4(x / cols, y / rows, 1 / cols, 1 / rows), half, lo, hi });
  });
  target.scissorTest = false; target.viewport.set(0, 0, target.width, target.height);
  gl.setRenderTarget(keep.target); gl.autoClear = keep.auto; gl.setClearColor(keep.color, keep.alpha); gl.shadowMap.enabled = keep.shadows; material.dispose();

  const card = new T.PlaneGeometry(1, 1).translate(0, .5, 0), look = patch(new T.MeshLambertMaterial({ map: target.texture, alphaTest: .36, alphaToCoverage: msaa }), {
    key: 'karwal-card', rim: 0, vpars: 'attribute vec4 rect; attribute vec4 span; varying float vHigh;',
    // Turn about the trunk only, so a card never tips over on a hillside.
    vertex: `vec3 root = instanceMatrix[3].xyz; vec2 toEye = normalize(cameraPosition.xz - root.xz + .001);
      vec3 across = vec3(toEye.y, 0., -toEye.x); float su = uv.x - .5;
      transformed = across * su * span.x * 2. + vec3(0., mix(span.y, span.z, uv.y), 0.);`,
    pars: 'varying float vHigh;',
    albedo: '#include <map_fragment>\n vec2 tx = vMapUv * vec2(textureSize(map, 0)); diffuseColor.a *= 1. + .42 * max(0., .5 * log2(max(dot(dFdx(tx), dFdx(tx)), dot(dFdy(tx), dFdy(tx))))); diffuseColor.rgb = diffuseColor.rgb / max(sampledDiffuseColor.rgb, vec3(.001)) * sampledDiffuseColor.rgb * sampledDiffuseColor.rgb;'
  });
  const before = look.onBeforeCompile, key = look.customProgramCacheKey;
  look.onBeforeCompile = function (shader, renderer) {
    before.call(this, shader, renderer);
    shader.vertexShader = shader.vertexShader
      .replace('#include <uv_vertex>', 'vMapUv = rect.xy + vec2(span.w > 0. ? uv.x : 1. - uv.x, uv.y) * rect.zw; vHigh = uv.y;')
      // Instance matrices carry translation only here, so this normal is already in world space.
      .replace('#include <beginnormal_vertex>', 'vec2 eyeDir = normalize(cameraPosition.xz - instanceMatrix[3].xz + .001); vec3 objectNormal = normalize(vec3(eyeDir.y, 0., -eyeDir.x) * (uv.x - .5) * 1.7 + vec3(eyeDir.x, 0., eyeDir.y) * .62 + vec3(0., (uv.y - .35) * 1.1, 0.));');
    const hard = 'float dotNL = saturate( dot( geometryNormal, directLight.direction ) );', chunk = T.ShaderChunk.lights_lambert_pars_fragment;
    if (chunk.includes(hard)) shader.fragmentShader = shader.fragmentShader.replace('#include <lights_lambert_pars_fragment>', chunk.replace(hard, 'float dotNL = smoothstep(-.42, .98, dot(geometryNormal, directLight.direction));'));
  };
  look.customProgramCacheKey = () => key.call(look) + ':karwal-card';
  if (msaa) Object.assign(look, { blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.ZeroFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor });
  return { material: hills ? hazed(look) : look, geometry: card, frames, dispose() { target.dispose(); look.dispose(); card.dispose(); } };
}

// ---------------------------------------------------------------- one instanced draw
/** A buffer refilled with whatever is in view. Shadow-only entries sit after the visible ones. */
class Herd {
  constructor(geometry, material, capacity, { depth, receive = true, extra = [] } = {}) {
    if (extra.length) { const g = geometry.clone(); this.own = g; geometry = g; }
    const m = this.mesh = new T.InstancedMesh(geometry, material, capacity);
    m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.instanceColor = new T.InstancedBufferAttribute(new Float32Array(capacity * 3), 3).setUsage(T.DynamicDrawUsage);
    this.extra = extra.map(([name, size]) => { const a = new T.InstancedBufferAttribute(new Float32Array(capacity * size), size).setUsage(T.DynamicDrawUsage); geometry.setAttribute(name, a); return a; });
    m.frustumCulled = false; m.receiveShadow = receive; m.count = 0; this.seen = 0; this.total = 0;
    if (depth) { m.castShadow = true; m.customDepthMaterial = depth; m.onBeforeShadow = () => { m.count = this.total; }; m.onAfterShadow = () => { m.count = this.seen; }; }
  }
  begin() { this.total = this.seen = 0; }
  add(matrix, color) { const n = this.total++; matrix.toArray(this.mesh.instanceMatrix.array, n * 16); color.toArray(this.mesh.instanceColor.array, n * 3); return n; }
  /** Everything added so far is on screen; later additions only cast shadows. */
  split() { this.seen = this.total; }
  end() {
    const m = this.mesh; m.count = this.seen; m.visible = this.total > 0; if (!this.total) return;
    for (const a of [m.instanceMatrix, m.instanceColor, ...this.extra]) { a.clearUpdateRanges(); a.addUpdateRange(0, this.total * a.itemSize); a.needsUpdate = true; }
  }
  dispose() { this.mesh.removeFromParent(); this.mesh.dispose(); this.own?.dispose(); }
}

// ---------------------------------------------------------------- planting
const PLANT = { bush: 'shrub', reed: 'kanh', fern: 'doob', flower: 'genda' };

export function groves(world, data, { kit, canal = null, frames }) {
  const root = new T.Group(), undo = [], high = kit.quality === 'high'; root.name = 'Karwal | groves';
  const REACH = high ? { near: 560, far: 1350, plant: 1050, small: 720 } : { near: 300, far: 780, plant: 640, small: 430 };

  // Hide the stock foliage in both passes. WorldMesh rewrites .visible every frame, layers it leaves alone.
  const known = new Set(), swapped = kind => kind.startsWith('tree-') || kind in PLANT;
  for (const kind of data.instances.keys()) if (swapped(kind)) for (const part of world.kit.get(kind)) known.add(part.g);
  world.world.group.traverse(o => { if (o.isInstancedMesh && known.has(o.geometry)) { const mask = o.layers.mask; o.layers.mask = 0; undo.push(() => { o.layers.mask = mask; }); } });

  for (const m of [kit.material, kit.cards.material]) if (m.userData.uNight) m.userData.uNight.value = data.env.sky === 'dusk' ? 1 : 0;
  const trees = [], plants = new Map(), color = new T.Color();
  for (const [kind, list] of data.instances) {
    if (kind.startsWith('tree-')) for (const i of list) {
      const species = speciesFor(kind, i, canal), h = hash(i.x, i.z, 1), variant = Math.floor(h * VARIANTS[species]), hue = HUES[species], authored = species === 'bohr' ? BOHR_SCALE : 1;
      // Pines carried much larger scales; the safeda is already tall.
      const s = (kind === 'tree-pine' ? .62 + .34 * i.s : i.s) / authored, stretch = species === 'bohr' ? 1 : .92 + .20 * hash(i.x, i.z, 2), sy = (i.sy ?? i.s) / i.s * s * stretch;
      const g = kit.tree(species, variant, false), size = g.boundingSphere;
      trees.push({
        x: i.x, y: i.y, z: i.z, species, variant, side: variant, cx: i.x, cy: i.y + size.center.y * sy, cz: i.z, r: (size.radius + 14) * Math.max(s, sy), s, sy, d: 0,
        matrix: place(i.x, i.y, i.z, species === 'bohr' ? 0 : i.yaw + h * 6.28, s, sy), flat: new T.Matrix4().makeTranslation(i.x, i.y, i.z), flip: hash(i.x, i.z, 3) < .5 ? 1 : -1, photo: hash(i.x, i.z, 4) < .5 ? 0 : 1,
        color: hue[0].clone().lerp(hue[1], hash(i.x, i.z, 5)).multiplyScalar(.90 + .18 * hash(i.x, i.z, 6))
      });
    } else if (kind in PLANT) {
      const id = PLANT[kind], out = plants.get(id) ?? plants.set(id, []).get(id);
      for (const i of list) {
        // The canal grass stands back from anywhere a camera would have to look through it.
        const s = i.s * (id === 'kanh' ? .92 : id === 'genda' ? 1.05 : 1), tint = i.tint ?? .5;
        color.set('#ffffff'); if (id !== 'genda') color.copy(HUES.neem[0]).lerp(HUES.tahli[1], tint).lerp(new T.Color('#fff6da'), id === 'kanh' ? .8 : .1);
        out.push({ x: i.x, y: i.y, z: i.z, r: 50 * s, matrix: place(i.x, i.y, i.z, i.yaw, s, i.sy ?? s), color: color.clone(), d: 0 });
      }
    }
  }

  const herds = new Map(), herd = (id, make) => { let h = herds.get(id); if (!h) { herds.set(id, (h = make())); root.add(h.mesh); } return h; };
  const groups = new Map(); for (const t of trees) { const k = t.species + t.variant; (groups.get(k) ?? groups.set(k, []).get(k)).push(t); }
  for (const [k, list] of groups) {
    const { species, variant } = list[0];
    herd(k + 'n', () => new Herd(kit.tree(species, variant, false), kit.material, list.length));
    herd(k + 'f', () => new Herd(kit.tree(species, variant, true), kit.material, list.length, { depth: kit.depth }));
  }
  const cards = trees.length ? herd('cards', () => new Herd(kit.cards.geometry, kit.cards.material, trees.length, { receive: false, extra: [['rect', 4], ['span', 4]] })) : null;
  for (const [id, list] of plants) herd(id, () => new Herd(kit.plant(id), kit.low, list.length));

  const frustum = new T.Frustum(), pm = new T.Matrix4(), ball = new T.Sphere(), last = new T.Matrix4().makeScale(0, 0, 0), side = new T.Vector3(), up = new T.Vector3(), at = new T.Vector3();
  let sun = null; world.scene.traverse(o => { if (o.isDirectionalLight && o.castShadow) sun = o; });
  function cull(camera) {
    pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); if (pm.equals(last)) return; last.copy(pm); frustum.setFromProjectionMatrix(pm);
    const e = camera.position, zoom = Math.tan(camera.fov * Math.PI / 360) / .51; // a longer lens needs detail further out
    for (const h of herds.values()) h.begin();
    // Which off-screen trees can still throw a shadow into the light's box.
    const box = sun?.shadow.camera, R = box ? box.right : 0;
    if (box) { at.copy(sun.position).sub(sun.target.position).normalize(); side.crossVectors(T.Object3D.DEFAULT_UP, at).normalize(); up.crossVectors(at, side); }
    const shades = t => { if (!R) return false; P.set(t.cx - sun.target.position.x, t.cy - sun.target.position.y, t.cz - sun.target.position.z); return Math.abs(P.dot(side)) < R + t.r && Math.abs(P.dot(up)) < R + t.r; };
    for (const list of groups.values()) {
      for (const t of list) t.d = Math.hypot(t.cx - e.x, t.cz - e.z) * zoom - (t.species === 'bohr' ? 260 : 0);
      list.sort((a, b) => a.d - b.d); // front to back, so crowns behind crowns are rejected early
      const k = list[0].species + list[0].variant, near = herds.get(k + 'n'), far = herds.get(k + 'f'), late = [];
      for (const t of list) {
        const seen = frustum.intersectsSphere(ball.set(P.set(t.cx, t.cy, t.cz), t.r)), cast = shades(t);
        if (seen && t.d < REACH.near) near.add(t.matrix, t.color);
        else if (seen && t.d < REACH.far) { far.add(t.matrix, t.color); continue; }
        else if (seen) { const f = kit.cards.frames[t.species][t.photo], n = cards.add(t.flat, t.color); f.rect.toArray(cards.extra[0].array, n * 4); cards.extra[1].array.set([f.half * t.s, f.lo * t.sy, f.hi * t.sy, t.flip], n * 4); }
        if (cast) late.push(t);
      }
      near.split(); far.split(); for (const t of late) far.add(t.matrix, t.color);
    }
    cards?.split();
    for (const [id, list] of plants) {
      const h = herds.get(id), reach = (id === 'kanh' || id === 'shrub' ? REACH.plant : REACH.small) / zoom;
      for (const p of list) { const d = Math.hypot(p.x - e.x, p.z - e.z); if (d < reach && frustum.intersectsSphere(ball.set(P.set(p.x, p.y + 24, p.z), p.r))) h.add(p.matrix, p.color); }
      h.split();
    }
    for (const h of herds.values()) h.end();
  }
  frames.push(cull); world.scene.add(root);
  return {
    count: trees.length, trees,
    update() {},
    dispose() { root.removeFromParent(); for (const h of herds.values()) h.dispose(); undo.forEach(f => f()); }
  };
}
