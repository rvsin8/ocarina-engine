import * as T from 'three';
import { fairWheel } from '@engine/rendering/mela';
import { WHEEL } from '@world/papa/fair';
import { createKit, groves } from './groves.js';
import { masonry } from './masonry.js';
import { winterAir } from './air.js';
import { soil } from './land.js';
import { footprint, groundKit, lived } from './ground.js';
import { BX, BZ, HALF } from '@world/papa/city';
import { cutaway, asphalt, blades, cropMap, fields, silt } from './fields.js';
import { detail } from './detail.js';
import { people } from './skin.js';
import { dressPapa } from './hero.js';
import { CLOTH, clothMaterial, dastarGeometry } from './dastar.js';

// The art layer for the campaign's own places. It re-shades what the scene already contains and dresses the
// people in it; it adds no colliders and changes nothing the simulation can see.

const ELDER = 'orange-turban-elder', LIDS = .1187; // height of the elder's eyes above his head joint: the size the cloth was measured on
const STANDS = new Set(['plaster', 'brick', 'brick-pale', 'planks', 'stone', 'paint']);
const blob = new T.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 u; void main(){ float d = length(u - .5); gl_FragColor = vec4(.05, .03, .06, .46 * (1. - smoothstep(.06, .5, d))); }' });

/** Mount after WorldRenderer.ready; detach before the scene or quality is replaced. */
export function mountKarwal(world, game, quality = 'high', shared = null, off = new Set()) { // `off` names layers to leave out, for measuring what each one costs
  const { scene } = world, data = game.scene, high = quality === 'high', night = data.env.sky === 'dusk', undo = [], frames = [], layers = [], kit = shared ?? createKit(world.gl, quality, { hills: false }), outdoors = !!data.terrain;
  const before = scene.onBeforeRender; scene.onBeforeRender = function (gl, s, camera, target) { before.call(this, gl, s, camera, target); for (const f of frames) f(camera); }; undo.push(() => { scene.onBeforeRender = before; });
  // Only Karwal itself has a survey to lay fields on; the fair and the city are invented ground.
  const crops = !off.has('crops') && /^k-(lohri|then|leave|return|last)/.test(game.sceneId) ? cropMap(/^k-(then|leave)/.test(game.sceneId) ? 'then' : 'now') : null; if (crops) undo.push(() => crops.t.dispose());
  const ground = off.has('ground') ? null : (kit.ground ??= groundKit(high)), feet = ground && outdoors ? footprint(data, STANDS, high ? 10 : 18) : null; if (feet) undo.push(() => feet.t.dispose());
  const seen = new Set(), walls = new Set(['plaster', 'brick', 'brick-pale', 'planks', 'timber', 'wood', 'paint']);
  scene.traverse(o => {
    const m = o.material;
    if (!m?.isMeshStandardMaterial || seen.has(m)) return;
    seen.add(m);
    const surface = m.userData.surface;
    if (o.geometry?.attributes.splat) {
      undo.push(soil(m, { field: false, brick: kit.brick, high, night, silt: true, lived: !!ground }));
      if (ground) undo.push(lived(m, ground, feet, { fair: game.sceneId.startsWith('k-mela') }));
      if (crops) undo.push(fields(m, crops));
    } else if (m.customProgramCacheKey().startsWith('look:grass')) {
      if (crops) undo.push(blades(m, crops));
    } else if (surface === 'dirt') {
      undo.push(game.sceneId === 'k-cab' ? asphalt(m, { bx: BX, bz: BZ, half: HALF }) : silt(m, !!ground && outdoors)); if (ground && outdoors) undo.push(lived(m, ground, feet, { terrain: false }));
    } else if (crops && !off.has('cut') && walls.has(surface)) {
      undo.push(cutaway(m));
    }
  });
  if (!off.has('masonry')) undo.push(masonry(world, { field: true, brick: kit.brick, night, bridge: () => false }));
  if (game.sceneId === 'k-mela' || game.sceneId === 'k-mela-eve') layers.push(fairWheel(scene, world.views, WHEEL, game.camera));
  if (!off.has('air')) layers.push(winterAir(scene, game, high));
  if (data.instances.size && !off.has('groves')) layers.push(groves(world, data, { kit, frames }));
  let sun = null; scene.traverse(o => { if (o.isDirectionalLight && o.castShadow) sun = o; }); if (sun) { const s = sun.shadow, texel = s.camera.right * 2 / s.mapSize.x, was = [s.normalBias, s.radius]; s.normalBias = Math.max(1.6, 1.9 * texel); s.radius = 1.5; undo.push(() => { [s.normalBias, s.radius] = was; }); }

  // People arrive, leave and change clothes as the story moves, so dressing is a standing job, not a single pass.
  const dressed = new Map(), wrap = dastarGeometry(high), cloth = new Map();
  const material = c => { let m = cloth.get(c); if (!m) { m = clothMaterial('turban', kit.ripple, { albedo: 'float cz = cr1.b * .45 + cr2.b * .55; diffuseColor.rgb *= (.86 + .20 * smoothstep(.25, .75, cz)) * (.95 + .10 * cr1.a);' }); m.color.set(c); cloth.set(c, m); } return m; };
  const isElder = root => { let yes = false; root.traverse(o => { if (o.name === 'Papa | dastar') yes = true; }); return yes; };
  const dress = () => {
    for (const [root, d] of dressed) if (root.parent !== world.views.group) { d.dispose(); dressed.delete(root); }
    for (const e of world.views.live.values()) {
      const root = e.v?.root, id = e.model.replace('cast/', ''); if (!root || dressed.has(root) || !e.model.startsWith('cast/')) continue; const head = root.getObjectByName('head'), lids = root.getObjectByName('lids'); if (!head || !lids) continue;
      if (id === ELDER) { dressed.set(root, isElder(root) ? { update() {}, dispose() {} } : dressPapa(root, { quality, crease: kit.ripple })); continue; }
      const c = off.has('dastar') ? null : CLOTH[id]; if (!c) { dressed.set(root, { update() {}, dispose() {} }); continue; }
      const m = new T.Mesh(wrap, material(c)), k = lids.position.y / LIDS; m.scale.setScalar(k * 1.012); m.castShadow = m.receiveShadow = true; m.name = 'Dastar'; head.add(m); dressed.set(root, { update() {}, dispose() { m.removeFromParent(); } });
    }
  };
  const flat = new T.PlaneGeometry(36, 30).rotateX(-Math.PI / 2), pads = new T.InstancedMesh(flat, blob, 48), M = new T.Matrix4(); pads.frustumCulled = false; pads.renderOrder = 1; scene.add(pads); undo.push(() => { pads.removeFromParent(); pads.dispose(); flat.dispose(); });
  // Share the contact-shadow batch with the soft wedges cast by the fire.
  // A shadow map for a point source would render the whole lane six times.
  const scale = new T.Vector3();
  frames.push(camera => {
    const cast = world.views.live;
    let n = 0, fire;
    if (game.sceneId === 'k-lohri') {
      for (const e of cast.values()) if (e.model === 'bonfire' && e.v?.root?.visible) { fire = e.v.root.position; break; }
    }
    for (const e of cast.values()) {
      const r = e.v?.root;
      if (!r?.visible || !e.model.startsWith('cast/') || n >= 48 || r.position.distanceTo(camera.position) > 1500) continue;
      const { x, y, z } = r.position;
      const dx = fire ? x - fire.x : 0, dz = fire ? z - fire.z : 0, d = Math.hypot(dx, dz);
      if (d > 35 && d < 255 && n < 47) {
        const reach = 42 * (1 - Math.max(0, d - 155) / 100);
        M.makeRotationY(Math.atan2(dx, dz)).scale(scale.set(.97, 1, reach / 8));
        M.setPosition(x + dx * reach / d, y + .51, z + dz * reach / d);
        pads.setMatrixAt(n++, M);
      }
      M.makeRotationY(r.rotation.y).setPosition(x, y + .6, z);
      pads.setMatrixAt(n++, M);
    }
    pads.count = n; pads.instanceMatrix.needsUpdate = true;
    dress();
  });
  const papas = o => { for (; o; o = o.parent) if (dressed.has(o)) return isElder(o); return false; };
  const lod = off.has('detail') ? { settle() {}, dispose() {} } : detail(world, { high, frames, sun, dress: m => m.material.isMeshStandardMaterial && !papas(m) ? people(m) : null }); dress();
  let on = true; return {
    settle: () => lod.settle(), update(t) { if (!on) return; for (const l of layers) l.update(t); for (const d of dressed.values()) d.update(t); },
    dispose() { if (!on) return; on = false; lod.dispose(); for (const d of dressed.values()) d.dispose(); dressed.clear(); for (const l of layers) l.dispose(); undo.reverse().forEach(f => f()); wrap.dispose(); for (const m of cloth.values()) m.dispose(); if (!shared) kit.dispose(); }
  };
}
