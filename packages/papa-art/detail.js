import * as T from 'three';
import { MeshoptSimplifier as Simplifier } from 'three/examples/jsm/libs/meshopt_simplifier.module.js';

// People and props at the detail they can be seen at. Coarser versions are extra index ranges over
// the same vertices, so skinning, materials and textures are shared and nothing pops in tone.
// Nobody outside the view is drawn, and nobody outside the sun's box is drawn into its shadow.
const RATIOS = [.5, .25, .12, .055], built = new WeakMap(), P = new T.Vector3();

function simplify(g) {
  const src = g.index.array, n = src.length, p = g.attributes.position, xyz = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { xyz[i * 3] = p.getX(i); xyz[i * 3 + 1] = p.getY(i); xyz[i * 3 + 2] = p.getZ(i); }
  const parts = [src], levels = [{ start: 0, count: n }]; let start = n;
  for (const r of RATIOS) {
    const [ix] = Simplifier.simplify(src, xyz, 3, Math.max(60, Math.floor(n * r / 3)) * 3, r > .2 ? .03 : .08, r > .2 ? [] : ['Prune']);
    if (!ix.length || ix.length > levels[levels.length - 1].count * .85) continue;
    parts.push(ix); levels.push({ start, count: ix.length }); start += ix.length;
  }
  if (levels.length < 2) return null;
  const all = new src.constructor(start); let at = 0; for (const q of parts) { all.set(q, at); at += q.length; }
  return { levels, index: new T.BufferAttribute(all, 1), stock: g.index };
}

export function detail(world, { high, frames, sun, dress = null }) {
  const bodies = new Map(), props = [], queue = [], waiting = new Set(), inUse = new Map(), hooked = [];
  const NONE = { start: 0, count: -1 }, pick = (l, want) => { let i = l.length - 1; while (i > 0 && l[i].count < want * 3) i--; return l[i]; };

  // Geometry is shared by everyone with the same model, so its range is set just before each draw.
  function hook(mesh, entry) {
    const g = mesh.geometry, set = r => { g.drawRange.start = r.start; g.drawRange.count = r.count; }, reset = () => { g.drawRange.start = 0; g.drawRange.count = Infinity; };
    const own = ['onBeforeRender', 'onAfterRender', 'onBeforeShadow', 'onAfterShadow'].map(k => [k, Object.hasOwn(mesh, k) ? mesh[k] : null]), was = Object.fromEntries(own);
    const range = shadow => { const kit = inUse.get(g), whole = kit ? kit.levels[0] : { start: 0, count: Infinity }, want = shadow ? entry.cast : entry.seen; if (want < 0) return NONE; return kit ? pick(kit.levels, want * entry.share(g)) : whole; };
    mesh.onBeforeRender = function (...a) { was.onBeforeRender?.apply(this, a); set(range(false)); };
    mesh.onAfterRender = function (...a) { reset(); was.onAfterRender?.apply(this, a); };
    mesh.onBeforeShadow = function (...a) { was.onBeforeShadow?.apply(this, a); set(range(true)); };
    mesh.onAfterShadow = function (...a) { reset(); was.onAfterShadow?.apply(this, a); };
    hooked.push(() => { reset(); for (const [k, f] of own) if (f) mesh[k] = f; else delete mesh[k]; });
    if (g.index && g.index.count > 1500 && !g.groups.length && !inUse.has(g) && !waiting.has(g)) { waiting.add(g); queue.push(g); }
  }
  function process(g) {
    waiting.delete(g); let kit = built.get(g); if (kit === undefined) { kit = simplify(g); built.set(g, kit); } if (!kit || inUse.has(g)) return;
    // Releasing the GPU copy first keeps the old index from being stranded.
    g.dispose(); g.setIndex(kit.index); inUse.set(g, kit);
  }
  const shareOf = meshes => { let sum = 0; const n = new Map(); for (const m of meshes) { const c = built.get(m.geometry)?.levels[0].count ?? m.geometry.index?.count ?? 0; n.set(m.geometry, c); sum += c; } return g => (n.get(g) ?? 0) / Math.max(1, sum); };
  function scan() {
    for (const root of bodies.keys()) if (root.parent !== world.views.group) bodies.delete(root);
    for (const root of world.views.group.children) {
      if (bodies.has(root)) continue; const meshes = []; root.traverse(o => { if (o.isMesh && !o.isInstancedMesh && o.geometry.index) meshes.push(o); });
      if (!meshes.some(m => m.isSkinnedMesh)) continue;
      const entry = { root, seen: 1e9, cast: 1e9, share: shareOf(meshes) }; bodies.set(root, entry); for (const m of meshes) { hook(m, entry); if (dress && m.isSkinnedMesh) { const off = dress(m); if (off) hooked.push(off); } }
    }
  }
  world.world.group.traverse(o => {
    if (!o.isInstancedMesh || !o.layers.mask || !String(o.material.customProgramCacheKey?.()).startsWith('look:prop')) return;
    const s = o.geometry.boundingSphere ?? (o.geometry.computeBoundingSphere(), o.geometry.boundingSphere), at = [], M = new T.Matrix4();
    for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, M); at.push([s.center.clone().applyMatrix4(M), s.radius * M.getMaxScaleOnAxis()]); }
    const entry = { at, seen: 1e9, cast: 1e9, share: () => 1 }; props.push(entry); hook(o, entry);
  });

  const pm = new T.Matrix4(), frustum = new T.Frustum(), ball = new T.Sphere(), size = new T.Vector2(), ray = new T.Vector3(), side = new T.Vector3(), up = new T.Vector3(); let tick = 0, count = -1;
  const PER_PIXEL = high ? .085 : .042;
  frames.push(camera => {
    if (world.views.group.children.length !== count || tick++ % 20 === 0) { count = world.views.group.children.length; scan(); }
    if (queue.length && ready) process(queue.shift());
    pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); frustum.setFromProjectionMatrix(pm); world.gl.getDrawingBufferSize(size);
    const k = size.y / (2 * Math.tan(camera.fov * Math.PI / 360)), box = sun?.shadow.camera; if (box) { ray.copy(sun.position).sub(sun.target.position).normalize(); side.crossVectors(T.Object3D.DEFAULT_UP, ray).normalize(); up.crossVectors(ray, side); }
    const texel = box ? sun.shadow.mapSize.y / (box.top - box.bottom) : 0, shaded = (c, r) => { if (!box) return true; P.copy(c).sub(sun.target.position); return Math.abs(P.dot(side)) < box.right + r && Math.abs(P.dot(up)) < box.top + r; };
    for (const b of bodies.values()) {
      const s = b.root.scale.y || 1; ball.center.copy(b.root.position); ball.center.y += 34 * s; ball.radius = 78 * s;
      const px = 68 * s * k / Math.max(20, ball.center.distanceTo(camera.position)), seen = frustum.intersectsSphere(ball), q = 68 * s * texel;
      b.seen = !seen ? -1 : b.hero ? (high ? 1e9 : 9000) : Math.max(520, px * px * PER_PIXEL); b.cast = shaded(ball.center, 80) ? Math.max(500, q * q * .11) : -1;
    }
    for (const p of props) {
      let best = 0, any = false; for (const [c, r] of p.at) { const px = 2 * r * k / Math.max(r, c.distanceTo(camera.position)); if (px > best) best = px; any ||= shaded(c, r); }
      p.seen = Math.max(180, best * best * PER_PIXEL * .6); p.cast = any ? Math.max(180, p.at.reduce((m, [, r]) => Math.max(m, r), 0) ** 2 * 4 * texel * texel * .10) : -1;
    }
  });
  let ready = false; const loaded = Simplifier.supported ? Simplifier.ready.then(() => { ready = true; }) : Promise.resolve();
  return {
    set hero(root) { scan(); const e = bodies.get(root); if (e) e.hero = true; },
    /** Finish every pending mesh now. For stills; in play they are spread one to a frame. */
    async settle() { await loaded; if (!ready) return; scan(); while (queue.length) process(queue.shift()); },
    dispose() { hooked.reverse().forEach(f => f()); for (const [g, kit] of inUse) { g.dispose(); g.setIndex(kit.stock); g.setDrawRange(0, Infinity); } inUse.clear(); bodies.clear(); queue.length = 0; }
  };
}
