import * as T from 'three';
import { MeshoptSimplifier as Simplifier } from 'three/examples/jsm/libs/meshopt_simplifier.module.js';
import { uncovered } from './covered.js';

// People and props at the detail they can be seen at. Coarser versions are extra index ranges over
// the same vertices, so skinning, materials and textures are shared and nothing pops in tone.
// Nobody outside the view is drawn, and nobody outside the sun's box is drawn into its shadow.
const RATIOS = [.5, .25, .12, .055], built = new WeakMap(), P = new T.Vector3();

/** Coarser index ranges for a shape. Texture position and surface direction count as much as outline, and seams between
 *  texture pieces may close up: without that a small figure sheds whole panels of clothing and you see through to its far side. */
function* reduce(g) {
  const src = g.index.array, n = src.length, p = g.attributes.position, { uv, normal, color } = g.attributes, xyz = new Float32Array(p.count * 3), W = [], read = [];
  for (let i = 0; i < p.count; i++) { xyz[i * 3] = p.getX(i); xyz[i * 3 + 1] = p.getY(i); xyz[i * 3 + 2] = p.getZ(i); }
  const add = (a, size, w) => { for (let c = 0; c < size; c++) { W.push(w); read.push(i => a.getComponent(i, c)); } };
  if (uv) { let lo = 1e9, hi = -1e9; for (let i = 0; i < uv.count; i++) { const u = uv.getX(i), v = uv.getY(i); lo = Math.min(lo, u, v); hi = Math.max(hi, u, v); } add(uv, 2, 4 / Math.max(1e-6, hi - lo)); }
  if (normal) add(normal, 3, .05); if (color) add(color, 3, .2);
  const w = W.length, more = new Float32Array(p.count * w); for (let i = 0; i < p.count; i++) for (let c = 0; c < w; c++) more[i * w + c] = read[c](i);
  // Reduce first, then leave out what clothing covers. Cutting the hidden skin away beforehand leaves ragged edges, and the
  // reducer spends itself on those: hair and collars fall apart.
  yield; const open = g.attributes.skinIndex ? yield* uncovered(src, xyz) : null, room = open ? 1 / (1 - open.share) : 1;
  const strip = ix => { const keep = []; for (let t = 0; t < ix.length; t += 3) if (open.at(ix[t]) || open.at(ix[t + 1]) || open.at(ix[t + 2])) keep.push(ix[t], ix[t + 1], ix[t + 2]); return new src.constructor(keep); };
  // At conversational distance, keep all the expressive strips and the
  // supporting cheek surface. A generic reduction can put the cheek in
  // front of the eyes. Measure this in the model's own bind coordinates,
  // which differ between a packed GLB and an unpacked sculpt.
  const ink=g.attributes.uv1;
  let face=null, body=src;
  const strips=[];
  if (ink && g.attributes.skinIndex) {
    let back=Infinity, bottom=Infinity, top=-Infinity;
    for (let i=0;i<p.count;i++) if(ink.getY(i)>.01) {
      back=Math.min(back,p.getZ(i));
      bottom=Math.min(bottom,p.getY(i));
      top=Math.max(top,p.getY(i));
    }
    if(top>bottom) {
      const pad=(top-bottom)*.29;
      face=new Uint8Array(p.count);
      for (let i=0;i<p.count;i++) {
        const cheek=Math.round(ink.getX(i)*16)===1 && p.getZ(i)>back-pad
          && p.getY(i)>bottom-pad && p.getY(i)<top+pad;
        if (cheek) face[i]=1;
      }
      // Coincident points on the closed ends of eye strips have different
      // UVs. A position lock alone can still weld those points. Retain the
      // strips as authored and reduce the rest into the remaining budget.
      const rest=[];
      for(let i=0;i<n;i+=3) {
        const target=ink.getY(src[i])>.01 ? strips : rest;
        target.push(src[i],src[i+1],src[i+2]);
      }
      body=new src.constructor(rest);
    }
  }
  const parts = [src], levels = [{ start: 0, count: n }]; let start = n;
  for (const r of RATIOS) {
    yield;
    const far=open && r<.2, portrait=r===.5 && face;
    const goal=Math.floor(n*r*(far ? room : 1)/3)*3-(portrait ? strips.length : 0);
    let [ix]=Simplifier.simplifyWithAttributes(portrait ? body : src,xyz,3,more,w,W,
      portrait ? face : null,Math.max(180,goal),.1,['Permissive']);
    if (portrait) {
      const joined=new src.constructor(ix.length+strips.length);
      joined.set(ix);
      joined.set(strips,ix.length);
      ix=joined;
    }
    if(far) ix=strip(ix);
    if (!ix.length || ix.length > levels[levels.length - 1].count * .85) continue;
    parts.push(ix); levels.push({ start, count: ix.length }); start += ix.length;
  }
  if (levels.length < 2) return null;
  const all = new src.constructor(start); let at = 0; for (const q of parts) { all.set(q, at); at += q.length; }
  return { levels, index: new T.BufferAttribute(all, 1), stock: g.index };
}

export const reducer = Simplifier;
/** All of it at once. In play it is done in slices. */
export function simplify(g) { const work = reduce(g); for (;;) { const r = work.next(); if (r.done) return r.value; } }

/** What is worth reducing. A dastar, a beard and a shawl are small shapes that say who someone is, and a body's share of the
 *  budget would leave a dastar 85 triangles. They stay whole. */
export const coarsens = mesh => { const g = mesh.geometry; return !!g.index && !g.groups.length && g.index.count > (mesh.isSkinnedMesh || mesh.isInstancedMesh ? 1500 : 9000); };

export function detail(world, { high, frames, sun, dress = null, campaign = false }) {
  const bodies = new Map(), props = [], queue = [], waiting = new Set(), inUse = new Map(), hooked = [];
  const NONE = { start: 0, count: -1 }, pick = (l, want) => { let i = l.length - 1; while (i > 0 && l[i].count < want * 3) i--; return l[i]; };

  // Geometry is shared by everyone with the same model, so its range is set just before each draw.
  function hook(mesh, entry) {
    const g = mesh.geometry, set = r => { g.drawRange.start = r.start; g.drawRange.count = r.count; }, reset = () => { g.drawRange.start = 0; g.drawRange.count = Infinity; };
    const own = ['onBeforeRender', 'onAfterRender', 'onBeforeShadow', 'onAfterShadow'].map(k => [k, Object.hasOwn(mesh, k) ? mesh[k] : null]), was = Object.fromEntries(own);
    const range = shadow => { const kit = inUse.get(g), whole = kit ? kit.levels[0] : { start: 0, count: Infinity }, want = shadow ? entry.cast : entry.seen; if (want < 0) return NONE;
      if (!shadow && entry.half && kit && g.attributes.uv1) return kit.levels[1] ?? whole;
      return kit ? pick(kit.levels, want * entry.share(g)) : whole; };
    mesh.onBeforeRender = function (...a) { was.onBeforeRender?.apply(this, a); set(range(false)); };
    mesh.onAfterRender = function (...a) { reset(); was.onAfterRender?.apply(this, a); };
    mesh.onBeforeShadow = function (...a) { was.onBeforeShadow?.apply(this, a); set(range(true)); };
    mesh.onAfterShadow = function (...a) { reset(); was.onAfterShadow?.apply(this, a); };
    (entry.undo ?? hooked).push(() => { reset(); for (const [k, f] of own) if (f) mesh[k] = f; else delete mesh[k]; });
    if (coarsens(mesh) && !inUse.has(g) && !waiting.has(g)) { if (known(g)) take(g); else { waiting.add(g); queue.push(g); } }
  }
  let work = null;
  /** Work through the queue for about this many milliseconds: a new face costs a little of many frames, not all of one. */
  function toil(ms) {
    const end = performance.now() + ms;
    while (queue.length) { const g = queue[0]; if (!known(g)) { work ??= reduce(g); let r; do r = work.next(); while (!r.done && performance.now() < end); if (!r.done) return; built.set(g, r.value); work = null; } queue.shift(); take(g); if (performance.now() >= end) return; }
  }
  const known = g => { if (!built.has(g) && g.userData.coarse) built.set(g, g.userData.coarse); return built.has(g); };
  function take(g) {
    waiting.delete(g); const kit = built.get(g); if (!kit || inUse.has(g)) return;
    // Releasing the GPU copy first keeps the old index from being stranded.
    g.dispose(); g.setIndex(kit.index); inUse.set(g, kit);
  }
  const shareOf = meshes => { let sum = 0; const n = new Map(); for (const m of meshes) { const c = built.get(m.geometry)?.levels[0].count ?? m.geometry.index?.count ?? 0; n.set(m.geometry, c); sum += c; } return g => (n.get(g) ?? 0) / Math.max(1, sum); };
  // Models sometimes arrive after their empty roots. Check those roots on the next frame,
  // even when one character has replaced another and the total count has not changed.
  const pending = new Map();
  function scan() {
    const group = world.views.group;
    for (const [root, entry] of bodies) if (root.parent !== group) {
      entry.undo.reverse().forEach(f => f());
      bodies.delete(root);
    }
    for (const root of pending.keys()) if (root.parent !== group) pending.delete(root);
    for (const root of group.children) {
      if (bodies.has(root) || pending.get(root) === root.children.length) continue;
      const meshes = [];
      root.traverse(o => { if (o.isMesh && !o.isInstancedMesh && o.geometry.index) meshes.push(o); });
      if (!meshes.some(m => m.isSkinnedMesh)) {
        pending.set(root, root.children.length);
        continue;
      }
      pending.delete(root);
      const entry = { root, seen: 1e9, cast: 1e9, share: shareOf(meshes), undo: [] };
      bodies.set(root, entry);
      for (const m of meshes) {
        hook(m, entry);
        if (dress && m.isSkinnedMesh) {
          const off = dress(m);
          if (off) entry.undo.push(off);
        }
      }
    }
  }
  world.world.group.traverse(o => {
    if (!o.isInstancedMesh || !o.layers.mask || !String(o.material.customProgramCacheKey?.()).startsWith('look:prop')) return;
    const s = o.geometry.boundingSphere ?? (o.geometry.computeBoundingSphere(), o.geometry.boundingSphere), at = [], M = new T.Matrix4();
    for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, M); at.push([s.center.clone().applyMatrix4(M), s.radius * M.getMaxScaleOnAxis()]); }
    const entry = { at, seen: 1e9, cast: 1e9, share: () => 1 }; props.push(entry); hook(o, entry);
  });

  const pm = new T.Matrix4(), frustum = new T.Frustum(), ball = new T.Sphere(), size = new T.Vector2(), ray = new T.Vector3(), side = new T.Vector3(), up = new T.Vector3();
  const PER_PIXEL = high ? .085 : .042;
  frames.push(camera => {
    scan();
    if (queue.length && ready) toil(3);
    pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); frustum.setFromProjectionMatrix(pm); world.gl.getDrawingBufferSize(size);
    const k = size.y / (2 * Math.tan(camera.fov * Math.PI / 360)), box = sun?.shadow.camera; if (box) { ray.copy(sun.position).sub(sun.target.position).normalize(); side.crossVectors(T.Object3D.DEFAULT_UP, ray).normalize(); up.crossVectors(ray, side); }
    const texel = box ? sun.shadow.mapSize.y / (box.top - box.bottom) : 0, shaded = (c, r) => { if (!box) return true; P.copy(c).sub(sun.target.position); return Math.abs(P.dot(side)) < box.right + r && Math.abs(P.dot(up)) < box.top + r; };
    for (const b of bodies.values()) {
      const s=b.root.scale.y||1;
      // A child of 1.02 m and an adult at the same mark project to
      // different heights. Keep the detail of the nearest face, but
      // reduce the cost of people waiting outside a conversation.
      const metres=b.root.userData?.modelHeight;
      const h=campaign && metres ? 36*metres*s : 68*s;
      ball.center.copy(b.root.position);
      ball.center.y+=h*.5;
      ball.radius=campaign && metres ? h*.73+6 : 78*s;
      const px=h*k/Math.max(20,ball.center.distanceTo(camera.position));
      const seen=frustum.intersectsSphere(ball),q=h*texel;
      // The fine layer between a moving eyelid and cheek must survive
      // a close shot, including on a short screen with the low DPR.
      const family=campaign && b.root.userData?.family;
      const close=family && (px>212 || px>size.y*.49);
      // The half mesh now retains every eyelid vertex. Reserve the full
      // sculpt on low for actual close-ups and hand inserts.
      b.half=close && !high && px<Math.max(442,size.y*1.03);
      const floor=family && px>108 ? 3950 : 520;
      b.seen=!seen?-1:close?1e9:b.hero?(high?1e9:9000):Math.max(floor,px*px*PER_PIXEL);
      b.cast=shaded(ball.center,80)?Math.max(500,q*q*.11):-1;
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
    async settle() { await loaded; if (!ready) return; scan(); toil(Infinity); },
    dispose() {
      for (const e of bodies.values()) e.undo.reverse().forEach(f => f());
      hooked.reverse().forEach(f => f());
      for (const [g, kit] of inUse) { g.dispose(); g.setIndex(kit.stock); g.setDrawRange(0, Infinity); }
      inUse.clear(); bodies.clear(); pending.clear(); queue.length = 0; work = null;
    }
  };
}
