import { Spade } from './digging';
import { Pump } from './pumping';
import { Supper } from './supper';
import { Telephone } from './telephone';
import { canalBeam } from './canal-beam';
import { blueTicket, brassCap, carriedLamp, karwalItem, karwalView, logbook, marigolds, treats, wick } from './karwal-views';
import * as THREE from 'three';
import type { Actor } from '@engine/core/actor';
import { lerp, lerpAngle } from '@engine/core/math';
import { BLADE_DIR, GRIP } from '@engine/animation/library/humanoid';
import { SceneBuilder } from '@world/scenes/builder';
import { cup } from '@world/scenes/kit';
import type { Assets } from './assets';
import { costume, hosts, type Part } from './conversation';
import { Expression } from './face';
import { FoliageKit } from './foliage';
import type { Particles } from './fx';
import { Trail } from './fx';
import { FxUniforms, patch } from './look';
import { Cot, Footfalls, clinch, helpBittu, hangLamp, offer, onBicycle, readBook, showCap, type Wrestler } from './contact';
import { coverlet } from './verandah';
import { Performance } from './performance';
import { Rig } from './rig';
import { MaterialLib, batchMeshes } from './world-mesh';

const U = 36, qz = new THREE.Quaternion(), va = new THREE.Vector3(), vb = new THREE.Vector3();
type AnyActor = Actor<never> & { lean?: { pitch: number; roll: number }; prevLean?: { pitch: number; roll: number } };
export interface ViewCtx { paving?: (x:number,z:number)=>number; yard?:boolean; pumpMark?:number; digMark?:number; mala?:boolean; pain?:number; cook?: {fill:number;pot:string[]}; cabin?: boolean; bout?: {player:number; foe:number; fair:boolean}; room?: boolean; lohri?: boolean; tick?: number; parts?: Map<number,Part>; campaign?: boolean; alpha: number; dt: number; time: number; hero: string; particles: Particles; eye: THREE.Vector3; frustum: THREE.Frustum }
interface Visual { root: THREE.Object3D; aimFrom?(flame?:THREE.Object3D):void; update(a: AnyActor, c: ViewCtx): void; dispose?(): void }

/** Turns actor view descriptions into meshes. Knows nothing about rules; reads only pose, channels and tags. */
export class ActorViews {
  /** The campaign's brick and earth road surfaces sit just above the nav floor. */
  lift?: (p: import('@engine/core/math').Vec3) => number;
  readonly group = new THREE.Group(); private live = new Map<number, { v: Visual | null; seen: number; model: string }>(); private stamp = 0; private geo = new Map<string, THREE.Mesh[]>();
  constructor(private a: Assets, private lib: MaterialLib, private kit: FoliageKit, private overlay: THREE.Group) {}
  /** Compose a small prop with the scene builder; geometry is cached by key. */
  piece(key: string, make: (b: SceneBuilder) => void): THREE.Group { let l = this.geo.get(key); if (!l) { const b = new SceneBuilder(4); make(b); l = batchMeshes(b.build('p', '', null as never, false).batches, this.lib); this.geo.set(key, l); } const g = new THREE.Group(); for (const m of l) g.add(m.clone()); return g; }
  pump?:Pump;
  sync(actors: Iterable<AnyActor>, c: ViewCtx) {
    if(c.yard && !this.pump) {
      this.pump=new Pump(this);
      this.group.add(this.pump.group);
    }
    if(this.pump) {
      this.pump.group.visible=!!c.yard && this.pump.group.position.distanceToSquared(c.eye)<1900*1900;
      this.pump.rest();
    }
    let hero:Wrestler|undefined, rival:Wrestler|undefined;
    let supporting=false;
    let beam:Visual|undefined, flame:THREE.Object3D|undefined;
    this.stamp++; for (const a of actors) { if (!a.view) continue; let e = this.live.get(a.id); if (e && this.reset.has(a.view.model)) { this.reset.delete(a.view.model); if (e.v) { this.group.remove(e.v.root); e.v.dispose?.(); } e = undefined; } if (e && e.model !== a.view.model) { if (e.v) { this.group.remove(e.v.root); e.v.dispose?.(); } e = undefined; } if (!e) { const v = this.make(a, c); this.live.set(a.id, (e = { v, seen: 0, model: a.view.model })); if (v) this.group.add(v.root); } e.seen = this.stamp; const v = e.v; if (!v) continue; v.root.position.set(lerp(a.prevPos.x, a.pos.x, c.alpha), lerp(a.prevPos.y, a.pos.y, c.alpha), lerp(a.prevPos.z, a.pos.z, c.alpha)); v.root.rotation.y = lerpAngle(a.prevYaw, a.yaw, c.alpha); v.root.visible = !a.view.hidden;
      // A cut may bring a distant listener onto the same cot. Cull and
      // light the new seat just as we would any other visible actor.
      const seat=c.parts?.get(a.id)?.seat;
      if(seat) v.root.position.copy(seat.point);
      else if ((this.lift || c.paving) && (a.view.model.startsWith('cast/') || a.view.model==='bicycle') && v.root.position.distanceToSquared(c.eye)<2000*2000)
        v.root.position.y += this.lift?.(v.root.position) ?? c.paving!(v.root.position.x,v.root.position.z);
      v.update(a,c);
      if (v.aimFrom) beam=v;
      if (c.campaign && v.root.visible && a.view.tag?.handR==='gateLamp' && v instanceof Body) flame=v.flame;
      if (c.cabin && a.type==='taxi') v.root.visible=false;
      const bout=c.bout, an=a.view.animator;
      const walking=c.campaign && !bout && an?.clip.name==='support' &&
        (a.view.model==='cast/papa-young' || a.view.model==='cast/pehlwan');
      if((walking || bout && (a.id===bout.player || a.id===bout.foe)) &&
          an && v instanceof Body && v.joints && v.root.visible) {
        supporting=!!walking;
        const actor={root:v.root, rig:v.joints, clip:an.clip.name, frame:an.frame,
          lean:this.value(a,'lean',c.alpha), side:this.value(a,'side',c.alpha)};
        if(walking ? a.view.model==='cast/papa-young' : a.id===bout!.player) hero=actor;
        else rival=actor;
      }
    }
    // The carrier can be either the player or the child on the walkway.
    // Both their hand and the beam must be current before we line them up.
    beam?.aimFrom?.(flame);
    // Solve both halves of the grip after the two bodies have been posed.
    if(hero && rival) {
      if(supporting) helpBittu(hero,rival,(c.tick??0)+c.alpha,c.pain??0);
      else clinch(hero,rival,(c.tick??0)+c.alpha,!!c.bout?.fair);
    }
    for (const [id, e] of this.live) if (e.seen !== this.stamp) { if (e.v) { this.group.remove(e.v.root); e.v.dispose?.(); } this.live.delete(id); }
  }
  /** Swap who the player looks like; the next frame rebuilds that one view. */
  private reset = new Set<string>();
  clear() { this.pump?.group.removeFromParent(); this.pump=undefined; for (const e of this.live.values()) if (e.v) { this.group.remove(e.v.root); e.v.dispose?.(); } this.live.clear(); }
  /** Models a scene's actors will need, so loading can finish behind the curtain. */
  preload(actors: Iterable<AnyActor>, hero: string, more: string[] = [], campaign = false): Promise<unknown> { const ids = new Set<string>(['cast/' + hero, 'prop/sword', 'prop/shield', 'prop/disc', ...more]); for (const a of actors) { const m = a.view?.model; if (!m) continue; if (m.startsWith('cast/') || m.startsWith('creature/')) ids.add(m); else if (['thornguard', 'thornguard-elite', 'warden', 'burr'].includes(m)) { ids.add('creature/' + m); ids.add('creature/burr'); for (const t of Object.values(a.view!.tag ?? {})) if (t.includes('-')) ids.add('prop/' + t); } else if (m === 'pot' || m === 'dummy') ids.add('prop/' + m); } return Promise.all([...new Set([...ids].map(i => costume(i, campaign)))].map(i => this.a.model(i))); }
  private value(a: AnyActor, k: string, t: number) { const v = a.view!; return lerp(v.prevCh[k] ?? v.ch[k] ?? 0, v.ch[k] ?? 0, t); }
  private prop(id: string, scale = U): THREE.Group { const g = new THREE.Group(); void this.a.model('prop/' + id).then((m) => { const i = this.a.instance(m, 0.1); i.root.scale.multiplyScalar(scale); g.add(i.root); }).catch((e: unknown) => console.warn('Could not draw prop', e)); return g; }

  private make(a: AnyActor, c: ViewCtx): Visual | null {
    const m = a.view!.model, tag = a.view!.tag ?? {}, V = (k: string, x: ViewCtx) => this.value(a, k, x.alpha);
    if (m === 'player') return new Body(this, this.a, 'cast/' + c.hero, true, this.overlay); if (m.startsWith('cast/')) return new Body(this, this.a, costume(m, c.campaign), false, this.overlay); if (m.startsWith('creature/')) return new Body(this, this.a, m, false, this.overlay, 'quadruped');
    if (m === 'thornguard' || m === 'thornguard-elite' || m === 'warden') return new Body(this, this.a, 'creature/' + m, false, this.overlay); if (m === 'burr') return this.burr();
    switch (m) {
      case 'canal-beam': return canalBeam((k, t) => this.value(a, k, t),c.campaign);
      case 'floor-switch': { const g = this.piece('fs-base', (b) => { b.cyl(0, 0, 0, 27, 25, 2.4, { mat: 'tile', seg: 28 }); b.cyl(0, 2.3, 0, 23, 23, 0.4, { mat: 'dark', seg: 28 }); }), top = this.piece('fs-top' + tag.hold, (b) => { b.cyl(0, 0, 0, 20, 18.5, 6, { mat: tag.hold ? 'metal' : 'gold', seg: 26 }); b.cyl(0, 5.9, 0, 9, 8, 1, { mat: 'crystal', tint: tag.hold ? '#ffb56b' : '#ffffff', seg: 16 }); }); g.add(top); return { root: g, update: (_a, x) => { top.position.y = 2 - V('down', x) * 5.2; } }; }
      case 'crystal': { const g = this.piece('cr-base', (b) => { b.lathe(0, 0, 0, [[12, 0], [12, 4], [6, 8], [5, 13], [9, 16]], { mat: 'gold', seg: 12 }); }), geo = new THREE.OctahedronGeometry(10, 0); geo.scale(1, 1.75, 1); const mat = patch(new THREE.MeshStandardMaterial({ color: '#8fd8ff', emissive: '#2f8fff', emissiveIntensity: 0.5, roughness: 0.12, metalness: 0.1, flatShading: true, envMapIntensity: 2 }), { rim: 0.8, key: 'crystal' }), k = new THREE.Mesh(geo, mat); k.castShadow = true; g.add(k); const cold = new THREE.Color('#2f8fff'), hot = new THREE.Color('#ffa62e'), base0 = new THREE.Color('#8fd8ff'), base1 = new THREE.Color('#ffe3a0'); return { root: g, update: (_a, x) => { const on = V('on', x); k.position.y = 35 + Math.sin(x.time * 1.8) * 1.6; k.rotation.y = x.time * (0.6 + on * 1.8); mat.emissive.lerpColors(cold, hot, on); mat.color.lerpColors(base0, base1, on); mat.emissiveIntensity = 0.5 + on * 1.6 + Math.sin(x.time * 3) * 0.12; if (on > 0.5 && Math.random() < x.dt * 5) x.particles.emit('ember', { x: g.position.x, y: g.position.y + 40, z: g.position.z }); }, dispose: () => { geo.dispose(); mat.dispose(); } }; }
      case 'door': return this.door(tag.kind, +tag.w, +tag.h, V);
      case 'chest': { const big = !!tag.big, s = a.view!.scale ?? 1, g = new THREE.Group(), body = this.piece('ch-body' + big, (b) => { b.box(0, 0, 0, 40, 17, 28, { mat: 'planks', uv: 44, tint: big ? '#c98a5a' : undefined }); for (const x of [-17, 0, 17]) b.box(x, -0.5, 0, 4.4, 18, 29.4, { mat: big ? 'gold' : 'metal' }); b.box(0, 14.4, 0, 41.4, 3.4, 29.6, { mat: big ? 'gold' : 'metal' }); b.box(0, 15, 0, 35, 2.4, 23, { mat: 'dark', bevel: 0 }); }), lid = this.piece('ch-lid' + big, (b) => { for (let i = 0; i < 6; i++) { const t = ((i + 0.5) / 6) * Math.PI, r = 12.4; b.box(0, Math.sin(t) * r * 0.78 - 2.2, 14 - Math.cos(t) * 14, 40, 3.4, 9, { mat: 'planks', pitch: t - Math.PI / 2, uv: 44, tint: big ? '#c98a5a' : undefined, solid: false }); for (const x of [-17, 0, 17]) b.box(x, Math.sin(t) * r * 0.78 - 2.4, 14 - Math.cos(t) * 14, 4.4, 4.6, 9.4, { mat: big ? 'gold' : 'metal', pitch: t - Math.PI / 2, solid: false }); } b.box(0, -3, 28.6, 8, 8, 2.6, { mat: 'gold', solid: false }); }); const piv = new THREE.Group(); lid.position.z = 0; piv.position.set(0, 18, -14); piv.add(lid); g.add(body, piv); const glow = new THREE.PointLight('#ffd48a', 0, 160, 1.5); glow.position.y = 26; g.add(glow); return { root: g, update: (_a, x) => { const o = V('open', x), r = V('rise', x); piv.rotation.x = -o * 1.9; g.scale.setScalar(s * Math.max(0.001, r)); g.visible = r > 0.01; const t = o > 0 && o < 1 ? Math.sin(o * Math.PI) : 0; glow.intensity = t * 900; glow.visible = t > 0; } }; }
      case 'push-block': { const z = +tag.size; return { root: this.piece('pb' + z, (b) => { b.box(0, 0, 0, z, z, z, { mat: 'tile', bevel: 3, tint: '#e6d3b3' }); for (let i = 0; i < 4; i++) b.at(0, 0, 0, (i * Math.PI) / 2, () => { b.box(0, z * 0.2, z / 2 - 0.6, z * 0.62, z * 0.6, 2.2, { mat: 'stone', bevel: 1, solid: false }); b.cyl(0, z * 0.5, z / 2 + 0.2, 8, 8, 2, { mat: 'gold', pitch: Math.PI / 2, seg: 16, solid: false }); }); }), update: () => {} }; }
      case 'platform': { const [w, h, d] = tag.size.split(',').map(Number); return { root: this.piece('pl' + tag.size, (b) => { b.box(0, -h, 0, w, h, d, { mat: 'tile', bevel: 2.5, ao: 0 }); b.box(0, -h - 9, 0, w * 0.72, 10, d * 0.72, { mat: 'stone', bevel: 3 }); for (const s of [-1, 1]) b.box((s * (w - 9)) / 2, -1.4, 0, 5, 2.2, d - 8, { mat: 'gold', solid: false, bevel: 0.6 }); }), update: () => {} }; }
      case 'spikes': { const w = +tag.w, d = +tag.d, g = this.piece(`sp-b${w},${d}`, (b) => { b.box(0, -3, 0, w, 3.6, d, { mat: 'metal', tint: '#8a8078', bevel: 0.6 }); }), up = this.piece(`sp-s${w},${d}`, (b) => { for (let i = 0; i < w / 18; i++) for (let j = 0; j < d / 18; j++) b.cyl(-w / 2 + 9 + i * 18, 0, -d / 2 + 9 + j * 18, 4, 0.4, 26, { mat: 'metal', seg: 7 }); }); g.add(up); return { root: g, update: (_a, x) => { up.position.y = -27 + V('up', x) * 27; } }; }
      case 'pot': { const g = this.prop('pot', U * 1.9); return { root: g, update: () => {} }; }
      case 'dummy': { const g = new THREE.Group(), tilt = this.prop('dummy'); tilt.rotation.y = Math.PI; g.add(tilt); return { root: g, update: (q, x) => { const w = V('wob', x), d = (q.view!.ch.dir ?? 0) - g.rotation.y, k = w * Math.cos(x.time * 26) * 0.28; tilt.rotation.set(Math.cos(d) * k, Math.PI, -Math.sin(d) * k, 'YXZ'); this.flash(tilt, V('flash', x), 0); } }; }
      case 'crate': return { root: this.piece('crate', (b) => { b.box(0, 0, 0, 34, 34, 34, { mat: 'planks', uv: 44 }); for (const i of [-1, 1]) for (const j of [-1, 1]) { b.box(i * 15.6, 0, j * 15.6, 5, 35, 5, { mat: 'timber', tint: '#e2c39c' }); b.box(0, i > 0 ? 30.6 : -0.4, j * 15.8, 34, 4.6, 5, { mat: 'timber', tint: '#e2c39c' }); b.box(j * 15.8, i > 0 ? 30.6 : -0.4, 0, 5, 4.6, 34, { mat: 'timber', tint: '#e2c39c' }); } }), update: () => {} };
      case 'bush': { const g = new THREE.Group(); for (const p of this.kit.get('bush')) { const q = new THREE.Mesh(p.g, p.m); q.castShadow = true; g.add(q); } return { root: g, update: () => {} }; }
      case 'sign': return { root: this.piece('sign', (b) => { for (const s of [-1, 1]) b.box(s * 13, -4, 0, 4, 46, 4, { mat: 'timber', tint: '#e2c39c' }); for (const y of [20, 30]) b.box(0, y, 1.5, 42, 9.2, 3.6, { mat: 'planks', uv: 60 }); b.box(0, 40, 0.4, 48, 3.4, 9, { mat: 'timber', pitch: 0.15 }); for (const [y, w] of [[33.4, 24], [27.4, 18], [23.4, 26]]) b.box(0, y, 3.5, w, 1.3, 0.7, { mat: 'dark', bevel: 0 }); }), update: () => {} };
      case 'disc': { const g = new THREE.Group(), i = this.prop('disc'); i.rotation.x = 0.16; g.add(i); const tr = new Trail('#ffb36b'); this.overlay.add(tr.mesh); return { root: g, update: (_a, x) => { i.rotation.y = V('spin', x) * 3; tr.push(true, va.copy(g.position), vb.copy(g.position).add(vb.set(0, 0, 0)).setY(g.position.y + 3), x.dt); }, dispose: () => { this.overlay.remove(tr.mesh); tr.dispose(); } }; }
      case 'pickup': { const g = new THREE.Group(), i = this.item(tag.kind); g.add(i); return { root: g, update: (q, x) => { const t = V('t', x); i.position.y = 12 + (q.grounded ? Math.sin(x.time * 2.6 + q.id) * 2 : 0); i.rotation.y = x.time * 2.4 + q.id; g.visible = !q.view!.ch.fade; i.scale.setScalar(Math.min(1, t / 6 || 1)); } }; }
      case 'ember': { const g = new THREE.Group(), i = this.item('ember'), l = new THREE.PointLight('#ffb35a', 0, 700, 1.3); g.add(i, l); return { root: g, update: (_a, x) => { const k = V('grow', x); i.position.y = 34 + Math.sin(x.time * 1.6) * 4; l.position.y = 40; i.scale.setScalar(k * 1.5); l.intensity = k * 1700; if (Math.random() < x.dt * 26) x.particles.emit('ember', { x: g.position.x, y: g.position.y + 30, z: g.position.z }); } }; }
      default: { const o = karwalView(m, tag, (k, f) => this.piece(k, f)); if (!o) return null; const emit = (id: string, p: { x: number; y: number; z: number }, q?: { scale?: number; color?: string }) => c.particles.emit(id, p, q ?? {}); if (a.view!.scale) o.root.scale.multiplyScalar(a.view!.scale); return { root: o.root, update: (q, x) => o.update((k) => this.value(q, k, x.alpha), x.time, x.dt, emit), dispose: () => o.dispose?.() }; }
    }
  }
  flash(root: THREE.Object3D, f: number, fade: number) { root.traverse((o) => { const x = ((o as THREE.Mesh).material as THREE.Material | undefined)?.userData.fx as FxUniforms | undefined; if (x) { x.uFlash.value = f; x.uFade.value = fade; } }); }
  /** Small things: pickups, prizes held overhead, cups in hands. */
  item(k: string): THREE.Object3D {
    if (k === 'gateLamp') return this.piece(k, b => { b.cyl(0,-8,0,6,6,13,{mat:'glow',tint:'#ffba41',seg:8}); for (const y of [-10,5]) b.cyl(0,y,0,7,6,2,{mat:'gold',seg:8}); });
    if (k === 'key' || k === 'bosskey') { const g = this.prop(k, U * 1.35); return g; } if (k === 'disc') { const g = this.prop('disc', U * 0.9), o = new THREE.Group(); g.rotation.x = 1.2; o.add(g); return o; }
    if (k.startsWith('coin')) return this.piece('i-' + k, (b) => { const t = { coin: undefined, coin5: '#7fd0ff', coin20: '#ff8a7a' }[k]; b.cyl(0, -7.5, -1.2, 7.5, 7.5, 2.4, { mat: 'gold', seg: 22, pitch: Math.PI / 2, tint: t, yaw: 0 }); b.cyl(0, -5, -1.7, 5, 5, 3.4, { mat: 'gold', seg: 6, pitch: Math.PI / 2, tint: t ?? '#fff0c0' }); });
    if (k === 'snack') return this.piece('i-snack', (b) => { b.lathe(0, -7, 0, [[4.4, 0], [6.4, 7.5]], { mat: 'paint', tint: '#e4572e', seg: 12 }); b.lathe(0, 0.5, 0, [[7.4, 0], [7.6, 3], [5, 7], [1.6, 11]], { mat: 'paint', tint: '#fff0dc', seg: 14 }); b.lathe(0, 10, 0, [[1, 0], [2.3, 2], [0.6, 4.4]], { mat: 'paint', tint: '#d6303f', seg: 10 }); });
    if (k === 'redcup') return this.piece('i-redcup', (b) => cup(b, 0, 0, -3)); if (k === 'flute') return this.piece('i-flute', (b) => { b.lathe(0, -5, 0, [[2, 0], [0.4, 0.6], [0.4, 5], [1.3, 7], [1.5, 12.5]], { mat: 'glass', seg: 10 }); b.lathe(0, 2.2, 0, [[1.1, 0], [1.3, 3.6]], { mat: 'glow', seg: 10 }); });
    if (k === 'heart' || k === 'heartbit') { const s = new THREE.Shape(); s.moveTo(0, -8); s.bezierCurveTo(-13, 1, -8, 10, 0, 4.4); s.bezierCurveTo(8, 10, 13, 1, 0, -8); const geo = new THREE.ExtrudeGeometry(s, { depth: 3, bevelSize: 1.4, bevelThickness: 1.6, bevelSegments: 4, curveSegments: 14 }); geo.translate(0, 0, -1.5); const m = new THREE.Mesh(geo, patch(new THREE.MeshStandardMaterial({ color: '#ff3d57', emissive: '#ff2442', emissiveIntensity: 0.35, roughness: 0.2, envMapIntensity: 1.6 }), { rim: 0.7, key: 'heart' })); m.castShadow = true; const g = new THREE.Group(); g.add(m); if (k === 'heartbit') { m.scale.setScalar(1.25); const f = this.piece('i-bitring', (b) => { for (let i = 0; i < 20; i++) { const a = (i / 20) * 6.2832; b.box(Math.cos(a) * 15, Math.sin(a) * 15 - 1, 0, 5, 2, 2.6, { mat: 'gold', roll: a + Math.PI / 2, bevel: 0.5 }); } }); g.add(f); } return g; }
    const own = karwalItem(k, (q, f) => this.piece(q, f)); if (own) return own; if (k === 'ember') { const g = this.piece('i-ember', (b) => b.lathe(0, -10, 0, [[1, 0], [7, 4], [10, 10], [8, 15], [3, 22], [0.3, 30]], { mat: 'ember', seg: 14 })); return g; } return new THREE.Group();
  }
  private door(kind: string, w: number, h: number, V: (k: string, x: ViewCtx) => number): Visual {
    const g = new THREE.Group(), leaf = this.piece(`door-${kind}-${w}-${h}`, (b) => {
      if (kind === 'wood') { b.box(0, 0, 0, w, h, 7, { mat: 'planks', tint: '#c98a5a', uv: 60 }); for (const y of [16, h - 24]) b.box(0, y, 0, w - 4, 7, 9.4, { mat: 'metal' }); b.cyl(w * 0.34, h * 0.42, 5, 5, 5, 2, { mat: 'gold', seg: 14, pitch: Math.PI / 2 }); }
      else if (kind === 'bars' || kind === 'gate') { const n = Math.round(w / 15), m = kind === 'gate' ? 'timber' : 'metal'; for (let i = 0; i < n; i++) { const x = -w / 2 + (i + 0.5) * (w / n); if (kind === 'gate') b.box(x, 6, 0, 8, h - 6, 8, { mat: 'timber', tint: '#e2c39c' }); else b.cyl(x, 7, 0, 3.2, 3.2, h - 7, { mat: 'metal', seg: 8 }); b.cyl(x, 0, 0, 0.6, 3.6, 8, { mat: 'metal', seg: 8 }); } for (let y = 26; y < h; y += 34) b.box(0, y, 0, w, 7, kind === 'gate' ? 11 : 7, { mat: m, tint: kind === 'gate' ? '#c9a67c' : undefined }); }
      else { const boss = kind === 'boss'; b.box(0, 0, 0, w, h, 12, { mat: kind === 'locked' ? 'planks' : 'tile', tint: kind === 'locked' ? '#b9805a' : '#d9c6a8', uv: 90, bevel: 2 }); for (const s of [-1, 1]) for (const y of [10, h - 18]) b.box(0, y, s * 5.5, w - 8, 8, 4, { mat: boss ? 'gold' : 'metal' }); if (kind !== 'locked') for (const s of [-1, 1]) { const cy = h * 0.52; b.cyl(0, cy - 2, s * 6, 24, 24, 4, { mat: 'gold', seg: 28, pitch: Math.PI / 2 }); b.cyl(0, cy - 2.4, s * 6.4, 15, 15, 4.8, { mat: boss ? 'ember' : 'crystal', tint: boss ? undefined : '#ffc36b', seg: 24, pitch: Math.PI / 2 }); for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.2832; b.box(Math.cos(a) * 32, cy + Math.sin(a) * 32 - 1.5, s * 6, 11, 3.4, 3, { mat: 'gold', roll: a, bevel: 0.6 }); } } }
    }), lock = kind === 'locked' || kind === 'boss' ? this.piece('lock-' + kind + w, (b) => { for (const s of [-1, 1]) { for (const r of [-1, 1]) b.box(0, h * 0.5, s * 9, w * 0.98, 4, 3, { mat: 'metal', roll: r * 0.55 }); b.box(0, h * 0.5 - 12, s * 11, 22, 24, 6, { mat: 'gold', bevel: 2 }); b.box(0, h * 0.5 - 4, s * 14.2, 4, 9, 1.6, { mat: 'dark' }); } }) : null; g.add(leaf); if (lock) g.add(lock); const piv = new THREE.Group();
    if (kind === 'wood') { g.remove(leaf); leaf.position.x = w / 2; piv.position.x = -w / 2; piv.add(leaf); g.add(piv); }
    return { root: g, update: (_a, x) => { const o = V('open', x), e = o * o * (3 - 2 * o); if (kind === 'wood') piv.rotation.y = -e * 1.7; else leaf.position.y = e * (h - 4); if (lock) lock.visible = !V('unlocked', x); leaf.visible = kind === 'wood' || e < 0.985 || kind === 'gate'; } };
  }
  private burr(): Visual {
    const g = new THREE.Group(); let b: Record<string, THREE.Object3D> = {}, root: THREE.Object3D | null = null, sc = 1; const y0: Record<string, THREE.Vector3> = {}; void this.a.model('creature/burr').then((m) => { const i = this.a.instance(m, 0.35); glowPatch(i.mats, m.extras.glow as string); root = i.root; g.add(root); root.traverse((o) => { if ((o as THREE.Bone).isBone) { b[o.name] = o; y0[o.name] = o.position.clone(); } if ((o as THREE.Mesh).isMesh) o.frustumCulled = false; }); }).catch((e: unknown) => console.warn('Could not draw creature', e));
    return { root: g, update: (a, x) => { if (!root) return; const v = (k: string) => this.value(a, k, x.alpha); sc = a.view!.scale ?? 1; root.scale.setScalar(U * sc); const s = v('squash'); b.body?.scale.set(1 + s * 0.35, 1 - s * 0.45, 1 + s * 0.35); if (b.jaw) b.jaw.rotation.x = v('jaw') * 0.75; for (const [n, k] of [['footL', 1], ['footR', -1]] as const) if (b[n]) b[n].rotation.x = Math.max(0, -s) * 1.6 + Math.sin(x.time * 9) * 0.1 * k; g.rotation.z = v('stun') ? Math.sin(x.time * 14) * 0.16 : 0; this.flash(root, v('flash'), v('fade')); }, dispose: () => { b = {}; } };
  }
  valueOf_(a: AnyActor, k: string, t: number) { return this.value(a, k, t); }
}
/** Painted eyes, embers and cracks light themselves wherever the texture matches the glow colour. */
export function glowPatch(mats: THREE.MeshStandardMaterial[], hex?: string) { if (!hex) return; const uG = { value: 1 }; for (const m of mats) { patch(m, { fx: true, rim: 0.3, wrap: 0.3, key: 'glowing', extra: { uGlowC: { value: new THREE.Color(hex) }, uGlowK: uG }, pars: 'uniform vec3 uGlowC; uniform float uGlowK;', emissive: 'float gk = (1. - smoothstep(.10, .42, distance(diffuseColor.rgb, uGlowC))); totalEmissiveRadiance += diffuseColor.rgb * gk * uGlowK * 2.6;' }); m.userData.glow = uG; } }

/** People, knights, dogs: one GLB, one rig, gear on sockets. */
class Body implements Visual {
  readonly root = new THREE.Group(); private rig: Rig | null = null; private body: THREE.Object3D | null = null; private mats: THREE.MeshStandardMaterial[] = []; private gear: { armed: THREE.Object3D[]; stowed: THREE.Object3D[] } = { armed: [], stowed: [] }; private blade: THREE.Object3D | null = null; private tip = 0.98; private trail: Trail | null = null; private blink = Math.random() * 4; private hold = ''; private held: THREE.Object3D | null = null; private hand: THREE.Object3D | null = null; private handK = ''; private tagK = ''; private look = new Expression();
  private acting?: Performance;
  private steps?: Footfalls;
  private telephone?: Telephone;
  private supper?: Supper;
  private spade?: Spade;
  private cap?: THREE.Object3D;
  private ticket?: THREE.Object3D;
  private ledger?: THREE.Object3D;
  private khes?: THREE.Object3D;
  private flowers?: THREE.Object3D;
  private tray?: THREE.Object3D;
  private cot?: Cot;
  private gaze = new THREE.Vector3();
  constructor(private v: ActorViews, private a: Assets, id: string, private hero: boolean, private overlay: THREE.Group, private kind: 'humanoid' | 'quadruped' = 'humanoid') {
    if (id.startsWith('cast/')) { this.acting = new Performance(id); this.steps = new Footfalls(id); }
    void a.model(id).then((m) => { this.root.userData.modelHeight=m.height;
      this.root.userData.family=!!m.extras.family;
      const i = a.instance(m, id.startsWith('cast/') ? 0.22 : 0.3, id.startsWith('cast/') ? this.look.now : undefined, this.gaze); this.mats = i.mats; if (m.extras.glow) glowPatch(this.mats, m.extras.glow as string); this.body = i.root; i.root.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.frustumCulled = false; }); this.rig = new Rig(i.root, kind, (m.extras.armBind as number) ?? 42); if (id === 'cast/coral-gown') this.rig.stride = 0.42; this.root.add(i.root); if (hero) this.equip(); }).catch((e: unknown) => console.warn('Could not draw actor', e));
  }
  get joints() { return this.rig; }
  get flame():THREE.Object3D|undefined { return this.hand?.userData.flame; }
  private equip() {
    const r = this.rig!, add = (sock: string, model: string, pos: [number, number, number], rot: THREE.Quaternion, list: THREE.Object3D[]) => { const g = new THREE.Group(); g.position.set(...pos); g.quaternion.copy(rot); r.socket(sock).add(g); list.push(g); void this.a.model('prop/' + model).then((m) => g.add(this.a.instance(m, 0.15).root)).catch((e: unknown) => console.warn('Could not draw equipment', e)); return g; }, E = (x: number, y: number, z: number) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, 'YXZ'));
    const along = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(BLADE_DIR.x, BLADE_DIR.y, BLADE_DIR.z).normalize()); this.blade = add('handR', 'sword', [GRIP.x, GRIP.y, GRIP.z], along, this.gear.armed); add('foreL', 'shield', [0.062, -0.17, 0.01], E(0, Math.PI / 2, 0), this.gear.armed);
    add('chest', 'sword', [-0.17, 0.26, -0.175], E(1.35, 0.42, 0), this.gear.stowed); add('chest', 'shield', [0.0, 0.07, -0.205], E(0.06, Math.PI, 0.12), this.gear.stowed); this.trail = new Trail('#cfeeff'); this.overlay.add(this.trail.mesh);
  }
  private tags(tag: Record<string, string>, campaign=false) { const k = JSON.stringify(tag); if (k === this.tagK) return; this.tagK = k; const r = this.rig!;
    if (!this.hero && tag.handR?.startsWith('blade')) { if (!this.blade) { const g = new THREE.Group(); g.position.set(GRIP.x, GRIP.y, GRIP.z); g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(BLADE_DIR.x, BLADE_DIR.y, BLADE_DIR.z).normalize()); r.socket('handR').add(g); void this.a.model('prop/' + tag.handR).then((m) => { const i = this.a.instance(m, 0.2); this.mats.push(...i.mats); g.add(i.root); }).catch((e: unknown) => console.warn('Could not draw equipment', e)); this.blade = g; const s = new THREE.Group(); s.position.set(0.062, -0.17, 0.01); s.rotation.y = Math.PI / 2; r.socket('foreL').add(s); void this.a.model('prop/' + tag.foreL).then((m) => { const i = this.a.instance(m, 0.2); this.mats.push(...i.mats); s.add(i.root); }).catch((e: unknown) => console.warn('Could not draw equipment', e)); this.trail = new Trail('#ffb27a'); this.overlay.add(this.trail.mesh); } }
    else if (!this.hero && this.hand && !tag.handR) { this.hand.removeFromParent(); this.hand = null; this.handK = ''; }
    else if (!this.hero && tag.handR && tag.handR !== this.handK) { this.handK = tag.handR; if (this.hand) this.hand.removeFromParent(); this.hand = tag.handR === 'gateLamp' && campaign ? carriedLamp(this.v.piece.bind(this.v)) : this.v.item(tag.handR); this.hand.scale.setScalar(1 / U); this.hand.position.set(0, -0.09, 0.05); this.hand.rotation.x = 1.2; r.socket('handR').add(this.hand); }
    if ((tag.hold ?? '') !== this.hold) { this.hold = tag.hold ?? ''; this.held?.removeFromParent(); this.held = this.hold ? this.v.item(this.hold) : null; if (this.held) this.root.add(this.held); } }
  update(a: AnyActor, c: ViewCtx) {
    const r = this.rig, b = this.body, v = a.view!, an = v.animator; if (!r || !b || !an) return; const s = v.scale ?? 1, d = this.root.position.distanceTo(c.eye), t = c.alpha; b.scale.setScalar(U * s); this.tags(v.tag ?? {},c.campaign);
    const sph = SPH; sph.center.copy(this.root.position); sph.center.y += 34 * s; sph.radius = 110 * s; const seen = this.hero || c.frustum.intersectsSphere(sph); this.root.visible = !v.hidden && d < 2500 && (seen || d < 500); if (!this.root.visible) { this.trail?.push(false, va, vb, c.dt); return; } const sh = d < 900; if (sh !== this.sh) { this.sh = sh; b.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = sh; }); }
    const L = (k: string) => this.v.valueOf_(a,k,t), talk = L('talk'), part = c.parts?.get(a.id);
    let bl: number;
    if (c.campaign && this.acting) bl = this.acting.blink((c.tick??0)+t,part);
    else {
      this.blink -= c.dt;
      if (this.blink < -.14) this.blink = 2 + Math.random()*3.6;
      bl = this.blink < 0 ? Math.sin(-this.blink/.14*Math.PI) : 0;
    }
    if (!c.campaign) this.look.update(v.ch.mood ?? 0, v.ch.talk ?? 0, c.time, c.dt);
    const seat=part?.seat, clip=seat ? 'sitCot' : an.clip.name;
    const cot=c.campaign && clip==='sitCot' ? (this.cot??=new Cot()) : null;
    const motion = c.campaign && d<520 && !part && this.steps
      ? this.steps.sample(r,this.root,an,(c.tick??0)+t,t,c.dt,Math.hypot(a.pos.x-a.prevPos.x,a.pos.z-a.prevPos.z))
      : null;
    const boy=v.model==='cast/papa-boy';
    const pump=boy && c.pumpMark!==undefined ? this.v.pump : null;
    const digging=boy && c.digMark!==undefined;
    if(digging) this.spade??=new Spade(this.v,this.root);
    if(this.spade) this.spade.shaft.visible=digging;
    const pose=pump ? pump.poseBoy(this.root,c.pumpMark!)
      : digging ? this.spade!.swing(this.root,c.digMark!)
      : seat && cot ? cot.seated(this.root,seat.point,seat.yaw,(c.tick??0)+t+seat.point.x%73+73)
      : cot?.sample(this.root,v.ch,a.pos,a.yaw,(c.tick??0)+t-1) ?? motion;
    r.apply(pose ?? an.prevPose, pose ?? an.pose, t, { lookYaw: part ? 0 : lerp(a.prevLook.yaw, a.look.yaw, t), lookPitch: part ? 0 : lerp(a.prevLook.pitch, a.look.pitch, t) + (talk ? Math.sin(c.time * 7) * 0.05 + Math.sin(c.time * 3.1) * 0.04 : 0), leanPitch: a.lean ? lerp(a.prevLean!.pitch, a.lean.pitch, t) : 0, leanRoll: a.lean ? lerp(a.prevLean!.roll, a.lean.roll, t) : 0, blink: Math.max(bl, this.look.lids), sway: Math.min(1, a.speed / 6) * (0.8 + 0.2 * Math.sin(c.time * 9)) });
    this.gaze.set(0, 0, Math.max(bl, this.look.lids));
    if (c.campaign) this.acting?.play(r,this.root,part,this.look,this.gaze,(c.tick??0)+t,c.dt,clip,bl,v.ch.mood??0,L('hush'),L('hushYaw'));
    if (motion) this.steps?.plant(r,this.root);
    if (c.campaign && an.clip.name === 'cycle') onBicycle(r,this.root,L('pedal'),L('fork'),L('tilt'));
    cot?.plant(r,this.root);
    pump?.grip(r,this.root);
    if(digging) this.spade!.grip(r,this.root);
    const winner=c.mala && v.model==='cast/papa-young';
    if(this.flowers) this.flowers.visible=!!winner;
    if(winner && !this.flowers) {
      this.flowers=marigolds(this.v.piece.bind(this.v));
      this.flowers.scale.setScalar(1/U);
      r.bone('chest')!.add(this.flowers);
    }
    if(this.khes) this.khes.visible=!!seat?.cloth;
    if(seat?.cloth) {
      if(!this.khes) {
        this.khes=this.v.piece(seat.book?'folded-khes':'family-khes',b=>coverlet(b,seat.book));
        this.root.add(this.khes);
      }
      this.root.worldToLocal(this.khes.position.copy(seat.cloth.origin));
      this.khes.rotation.y=seat.cloth.yaw-this.root.rotation.y;
    }
    if(this.ledger) this.ledger.visible=!!seat?.book;
    if(seat?.book) {
      if(!this.ledger) {
        this.ledger=logbook(this.v.piece.bind(this.v));
        this.root.add(this.ledger);
      }
      readBook(r,this.root,this.ledger);
    }
    if(c.room && v.model==='cast/papa-cab') {
      this.telephone ??= new Telephone(this.v);
      this.telephone.update(r,!!part?.phone);
      const stove=clip==='stir' || !!c.cook;
      if(this.supper) this.supper.group.visible=stove;
      if(stove) {
        this.supper ??= new Supper(this.v,this.root);
        this.supper.update(r,this.root,(c.tick??0)+t,c.cook?.fill??0,c.cook?.pot.length??7,c.particles);
      }
    }
    const kind=c.lohri && an.clip.name==='wave' ? hosts.indexOf(v.model)+1 : 0;
    if(kind) {
      if(!this.tray) {
        this.tray=treats(this.v.piece.bind(this.v),kind);
        this.tray.scale.setScalar(1/(U*s));
        r.socket('handR').add(this.tray);
      }
      offer(r,this.root,this.tray,kind,part?.speaking ? part.age : undefined);
    }
    if(this.tray) this.tray.visible=!!kind;
    const carrying=!!part?.cap || !!v.ch.cap, paper=!!part?.ticket || !!v.ch.ticket;
    if(this.cap) this.cap.visible=carrying;
    if(this.ticket) this.ticket.visible=paper;
    if(carrying || paper) {
      const prop=paper ? this.ticket ??= blueTicket(this.v.piece.bind(this.v))
        : this.cap ??= brassCap(this.v.piece.bind(this.v));
      if(!prop.parent) {
        prop.scale.setScalar(1/(U*s));
        r.socket('handR').add(prop);
      }
      const presenting=part?.cap || part?.ticket;
      if(!presenting) r.arm('R',1,-19,-76,16,-27,-46);
      showCap(r,this.root,prop,presenting ? part.age/.79 : 1);
    }
    if ((this.handK==='gateLamp'||this.handK==='can') && this.hand && c.campaign) {
      const tin=this.handK==='can';
      if(tin) r.arm('R',1,-6,-24,17,0,-74);
      else r.arm('R',1,-9,-52,21,0,-78);
      hangLamp(r,this.root,this.hand);
      if(!tin) wick(this.hand,c.time,.7);
      // The load hangs from the top of the bail as the arm swings.
      this.hand.parent!.getWorldQuaternion(qz).invert();
      this.hand.quaternion.copy(qz).multiply(this.root.quaternion);
      this.hand.rotateX((tin?.093:.048)*Math.sin(c.time*3.6)*Math.min(1,a.speed/3));
      this.hand.scale.setScalar(1/(U*s));
    }
    const armed = !!v.ch.armed; for (const g of this.gear.armed) g.visible = armed; for (const g of this.gear.stowed) g.visible = !armed;
    const flash = L('flash'), fade = L('fade'), stun = L('stun'); for (const m of this.mats) { const f = m.userData.fx as FxUniforms | undefined; if (f) { f.uFlash.value = Math.max(flash, stun ? 0.25 + 0.2 * Math.sin(c.time * 18) : 0); f.uFade.value = fade; } if (m.userData.glow) m.userData.glow.value = v.ch.wake !== undefined ? 0.15 + L('wake') * 0.8 + L('open') * 2.2 : (v.ch.glow ?? 1); }
    if (this.held) { this.held.position.set(0, 80 + Math.sin(c.time * 2) * 1.5, 6); this.held.rotation.y = c.time * 1.6; } if (this.hero && v.ch.charge > 0.2 && Math.random() < c.dt * 30 * v.ch.charge && this.blade) { this.blade.localToWorld(va.set(0, 0, 0.3 + Math.random() * 0.6)); c.particles.emit('ember', va, { color: '#8fe0ff' }); }
    if (this.trail) { if (this.blade && v.ch.trail) { this.root.updateWorldMatrix(true, true); this.blade.localToWorld(va.set(0, 0, 0.12)); this.blade.localToWorld(vb.set(0, 0, this.tip)); this.trail.push(true, va, vb, c.dt); } else this.trail.push(false, va, vb, c.dt); } void qz;
  }
  private sh = true;
  dispose() { this.telephone?.dispose(); if (this.trail) { this.overlay.remove(this.trail.mesh); this.trail.dispose(); } for (const m of this.mats) m.dispose(); /* each clone holds its own bone texture */ this.root.traverse((o) => { const k = (o as THREE.SkinnedMesh).skeleton; if (k) k.dispose(); }); }
}
const SPH = new THREE.Sphere();
