import { costume } from '@engine/rendering/conversation';
import { tide } from './river.js';
import { canalFlags, planking, riverLight } from './crossing.js';
import { mist } from './mist.js';
import { hearths } from './hearths.js';
import * as T from 'three';
import { spectators } from './spectators.js';
import { harvest } from './harvest.js';
import { lane, WAYS } from '@world/karwal/geo';
import { flurries } from './snow.js';
import { horizon, sparrows } from './horizon.js';
import { fairWheel } from '@engine/rendering/mela';
import { WHEEL } from '@world/papa/fair';
import { createKit, groves } from './groves.js';
import { masonry } from './masonry.js';
import { winterAir } from './air.js';
import { soil } from './land.js';
import { lived } from './ground.js';
import { BX, BZ, HALF } from '@world/papa/city';
import { cutaway, asphalt, blades, cropMap, fields, silt } from './fields.js';
import { detail } from './detail.js';
import { people } from './skin.js';
import { paranda } from './paranda.js';
import { dressPapa } from './hero.js';
import { CLOTH, dastarGeometry, colouredWrap } from './dastar.js';

// The art layer for the campaign's own places. It re-shades what the scene already contains and dresses the
// people in it; it adds no colliders and changes nothing the simulation can see.

const ELDER = 'orange-turban-elder', LIDS = .1187; // height of the elder's eyes above his head joint: the size the cloth was measured on
const blob = new T.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 u; void main(){ float d = length(u - .5); gl_FragColor = vec4(.05, .03, .06, .46 * (1. - smoothstep(.06, .5, d))); }' });

/** Mount after WorldRenderer.ready; detach before the scene or quality is replaced. */
export function mountKarwal(world, game, quality = 'high', shared = null, off = new Set()) { // `off` names layers to leave out, for measuring what each one costs
  const { scene } = world, data = game.scene, high = quality === 'high', night = data.env.sky === 'dusk', undo = [], frames = [], layers = [], kit = shared ?? createKit(world.gl, quality, { hills: false }), outdoors = !!data.terrain;
  const before = scene.onBeforeRender; scene.onBeforeRender = function (gl, s, camera, target) { before.call(this, gl, s, camera, target); for (const f of frames) f(camera); }; undo.push(() => { scene.onBeforeRender = before; });
  // Only Karwal itself has a survey to lay fields on; the fair and the city are invented ground.
  const crops = !off.has('crops') && /^k-(lohri|then|leave|return|last)/.test(game.sceneId) ? cropMap(/^k-(then|leave)/.test(game.sceneId) ? 'then' : 'now',data) : null; if (crops) undo.push(crops.dispose);
  if (crops) {
    const now = !/^k-(then|leave)/.test(game.sceneId);
    // The survey is shared by feet, the axle and the camera. Match the
    // cross sections in village.ways without changing the movement floor.
    world.views.lift = p => {
      const q=lane(p.x/36,-p.z/36,['tertiary','lane','galli','path']);
      if(q.d>.26) return 0;
      const w=WAYS[q.name], inRoad=Math.max(0,Math.min(1,-q.d*2/w.w));
      const fade=1-Math.max(0,q.d/.26);
      if(w.kind==='path') return 1.2*fade;
      if(w.kind==='tertiary') return (now ? 2.4+2*inRoad : 1.6)*fade;
      if(q.name==='canal-lane' || q.name==='canal-road') return 1.6*fade;
      return ((now?1.8:1.6)+(now?2.4:1.4)*inRoad)*fade;
    };
    undo.push(()=>{ world.views.lift=undefined; });
    if(data.grass && !off.has('harvest')) layers.push(harvest(scene,game,high,crops.shade));
  }
  if (outdoors && crops && !off.has('horizon')) undo.push(horizon(scene, data.env));
  if (crops && /^(k-lohri|k-then-eve|k-leave-eve|k-leave-dawn)$/.test(game.sceneId) && !off.has('hearths'))
    layers.push(hearths(scene,game,kit.ripple,high));
  if (outdoors && data.env.sunset && off.has('air') && !off.has('sparrows')) layers.push(sparrows(scene, () => game.camera.calm));
  if (game.sceneId === 'k-cab' && !off.has('river')) layers.push(tide(world, game, frames));
  if (game.sceneId === 'k-cab' && off.has('air') && !off.has('snow')) layers.push(flurries(scene, high, () => game.camera.calm));
  const cab = {value: new T.Vector4(0,0,0,0)}, brake = {value: 0};
  if ((game.sceneId==='k-last' || game.sceneId==='k-leave-dawn') && !off.has('mist')) layers.push(mist(scene,game,high));
  const canal = /^gate-(light|wall)$/.test(game.sceneId);
  const mela = game.sceneId.startsWith('k-mela');
  const gathering=mela && !off.has('gathering') ? spectators(world,game,frames) : null;
  if(gathering) layers.push(gathering);
  const seen = new Set(), walls = new Set(['plaster', 'brick', 'brick-pale', 'planks', 'timber', 'wood', 'paint']);
  scene.traverse(o => {
    const m = o.material;
    if (canal && m?.isShaderMaterial && o.geometry?.attributes.depth && m.uniforms.hor) undo.push(riverLight(m));
    if (!m?.isMeshStandardMaterial || seen.has(m)) return;
    seen.add(m);
    const surface = m.userData.surface;
    if(game.sceneId.startsWith('gate-') && ['cloth','dark','glow'].includes(surface)) undo.push(canalFlags(m,canal));
    if(canal && surface==='planks') undo.push(planking(m));
    if (o.geometry?.attributes.splat) {
      undo.push(soil(m, { field: false, brick: kit.brick, high, night, silt: true, lived: !off.has('ground') }));
      if (!off.has('ground')) undo.push(lived(m, kit.litter));
      if(gathering) undo.push(gathering.shade(m));
      if (crops) undo.push(fields(m,crops,game.sceneId==='k-last',()=>game.camera.calm,frames));
    } else if (m.customProgramCacheKey().startsWith('look:grass')) {
      if (crops) undo.push(blades(m, crops));
    } else if (surface === 'dirt') {
      undo.push(game.sceneId === 'k-cab' ? asphalt(m, { bx: BX, bz: BZ, half: HALF, cab, brake }) : silt(m, mela ? '#bb8c57' : undefined,mela));
      if (game.sceneId !== 'k-cab' && outdoors && !off.has('ground')) undo.push(lived(m, kit.litter, false));
      if(gathering) undo.push(gathering.shade(m));
    } else if (crops && !off.has('cut') && walls.has(surface)) {
      undo.push(cutaway(m));
    }
  });
  if (!off.has('masonry')) undo.push(masonry(world, { field: true, campaign: true, brick: kit.brick, night, bridge: () => false }));
  if (game.sceneId === 'k-mela' || game.sceneId === 'k-mela-eve') layers.push(fairWheel(scene, world.views, WHEEL, game.camera));
  if (!off.has('air')) layers.push(winterAir(scene, game, high, game.sceneId==='k-cab'));
  if (data.instances.size && !off.has('groves')) layers.push(groves(world, data, { kit, frames }));
  let sun = null; scene.traverse(o => { if (o.isDirectionalLight && o.castShadow) sun = o; }); if (sun) { const s = sun.shadow, texel = s.camera.right * 2 / s.mapSize.x, was = [s.normalBias, s.radius]; s.normalBias = Math.max(1.6, 1.9 * texel); s.radius = 1.5; undo.push(() => { [s.normalBias, s.radius] = was; }); }

  // People arrive, leave and change clothes as the story moves, so dressing is a standing job, not a single pass.
  const dressed = new Map(), wrap = dastarGeometry(high), cloth = new Map();
  const material = c => { if (!cloth.has(c)) cloth.set(c, colouredWrap(kit.ripple, c)); return cloth.get(c); };
  const isElder = root => { let yes = false; root.traverse(o => { if (o.name === 'Papa | dastar') yes = true; }); return yes; };
  const attach = (root,id) => {
    if (!root || dressed.has(root)) return;
    const head = root.getObjectByName('head'), lids = root.getObjectByName('lids');
    if (!head || !lids) return;
    if (id === ELDER) {
      dressed.set(root, isElder(root) ? { update() {}, dispose() {} } : dressPapa(root, { quality, campaign:true, crease: kit.ripple }));
      return;
    }
    if (id === 'sis-girl' && head.parent?.parent?.name === 'chest') {
      dressed.set(root, paranda(head.parent.parent,head,high));
      return;
    }
    const c = off.has('dastar') ? null : CLOTH[id];
    if (!c) { dressed.set(root, { update() {}, dispose() {} }); return; }
    const m = new T.Mesh(wrap, material(c)), k = lids.position.y / LIDS;
    m.scale.setScalar(k * 1.012); m.castShadow = m.receiveShadow = true;
    m.name = 'Dastar'; head.add(m);
    dressed.set(root, { update() {}, dispose() { m.removeFromParent(); } });
  };
  const dress = () => {
    for (const [root, d] of dressed) if (root.parent !== world.views.group && root.parent !== world.cabin?.group) {
      d.dispose(); dressed.delete(root);
    }
    for (const e of world.views.live.values()) if (e.model.startsWith('cast/')) attach(e.v?.root,costume(e.model,true).slice(5));
    for (const seat of world.cabin?.seats.values() ?? []) attach(seat.root,seat.id);
  };
  const flat = new T.PlaneGeometry(1,1).rotateX(-Math.PI/2);
  const pads = new T.InstancedMesh(flat,blob,144);
  const M=new T.Matrix4(), S=new T.Vector3(), foot=new T.Vector3();
  pads.frustumCulled=false; pads.renderOrder=1; scene.add(pads);
  undo.push(()=>{ pads.removeFromParent();pads.dispose();flat.dispose(); });
  frames.push(camera=>{
    let n=0,fire;
    if(game.sceneId==='k-lohri') for(const e of world.views.live.values())
      if(e.model==='bonfire' && e.v?.root.visible) { fire=e.v.root.position; break; }
    const shadow=(x,y,z,yaw,w,d)=>{
      if(n>=pads.instanceMatrix.count) return;
      M.makeRotationY(yaw).scale(S.set(w,1,d)).setPosition(x,y+.37,z);
      pads.setMatrixAt(n++,M);
    };
    for(const e of world.views.live.values()) {
      const r=e.v?.root;
      if(!r?.visible || r.position.distanceToSquared(camera.position)>1450*1450) continue;
      const {x,y,z}=r.position,a=r.rotation.y, cs=Math.cos(a), sn=Math.sin(a);
      if(e.model.startsWith('cast/')) {
        const rig=e.v.rig;
        if(fire) {
          const dx=x-fire.x,dz=z-fire.z,dist=Math.hypot(dx,dz);
          if(dist>35 && dist<255) {
            const reach=42*(1-Math.max(0,dist-155)/100);
            shadow(x+dx*reach/dist,y+.14,z+dz*reach/dist,Math.atan2(dx,dz),35,3.75*reach);
          }
        }
        shadow(x,y,z,a,35,28);
        if(rig && r.position.distanceToSquared(camera.position)<580*580)
          for(const side of ['L','R']){
            const bone=rig.bone('foot'+side);
            if(!bone) continue;
            bone.getWorldPosition(foot);
            if(foot.y-y<6.1) shadow(foot.x+sn*1.9,y+.07,foot.z+cs*1.9,a,9.6,15.5);
          }
      } else if(e.model==='bicycle') {
        shadow(x,y,z,a,24,62);
        for(const w of [-20,18.4]) shadow(x+sn*w,y+.04,z+cs*w,a,6,18);
      } else if(e.model==='taxi' || e.model==='car'){
        if(e.model==='taxi') {
          cab.value.set(x,z,sn,cs);
          brake.value=r.userData.brake ?? 0;
        }
        shadow(x,y+.52,z,a,98,219);
        for(const w of [-56,58]) for(const t of [-29,29]) shadow(x+sn*w+cs*t,y+.63,z+cs*w-sn*t,a,21,31);
      }
    }
    pads.count=n; pads.instanceMatrix.needsUpdate=true; dress();
  });
  const papas = o => { for (; o; o = o.parent) if (dressed.has(o)) return isElder(o); return false; };
  const lod = off.has('detail') ? { settle() {}, dispose() {} } : detail(world, { high, frames, sun, campaign:true, dress: m => m.material.isMeshStandardMaterial && !m.material.userData.family && !papas(m) ? people(m,true) : null }); dress();
  let on = true; return {
    async settle() {
      await lod.settle();
      if(on) for(const l of layers) l.settle?.();
    },
    update(t) { if (!on) return; for (const l of layers) l.update(t); for (const d of dressed.values()) d.update(t); },
    dispose() { if (!on) return; on = false; lod.dispose(); for (const d of dressed.values()) d.dispose(); dressed.clear(); for (const l of layers) l.dispose(); undo.reverse().forEach(f => f()); wrap.dispose(); for (const m of cloth.values()) m.dispose(); if (!shared) kit.dispose(); }
  };
}
