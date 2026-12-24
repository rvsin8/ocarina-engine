import { Cat } from '@engine/core/actor';
import { Animator } from '@engine/animation/animator';
import { HUMAN } from '@engine/animation/library/humanoid';
import { HUMANOID } from '@engine/animation/skeleton';
import { bonePoint } from '@engine/animation/pose';
import { MOVE_SCALE, Vec3, bin, clamp, deg, distXZ, stepTo } from '@engine/core/math';
import type { Hurt } from '@engine/physics/hit';
import type { Play } from '../context';
import { sweep, toWorld } from '../combat/blade';
import { Burr } from './burr';
import { Foe } from './foe';

const S = 2.9;
/** A ring that races along the floor: jump, roll through, or be somewhere else. */
interface Ring { at: Vec3; r: number; swing: number }
/**
 * Boss. Stone skin turns blades; only the caged ember in its chest can be hurt, and it opens on two tells:
 * after a slam its fists are stuck, and mid-roar the cage gapes long enough for a thrown disc.
 */
export class Warden extends Foe {
  readonly type = 'warden'; override readonly cat = Cat.Boss; hp = 14; readonly an = new Animator(HUMANOID, HUMAN.idle); private core: Hurt | null = null; private rings: Ring[] = []; private swing = 0; private last: string = ''; private struck = 0; private wasPhase2 = false; private hitThisStun = 0; readonly name = 'The Hollow Warden';
  constructor(pos: Vec3, yaw: number, private arena: { x: number; z: number; r: number }) {
    super(pos, yaw, 'warden', S); this.maxHp = 14; this.radius = 42; this.height = 190; this.mass = Infinity; this.leash = 9e9; this.drops = 'none'; this.view!.animator = this.an; this.always = true; Object.assign(this.view!.ch, { open: 0, wake: 0 }); this.set('asleep'); this.play('heavyStuck', { morph: 0 });
  }
  get phase2() { return this.hp <= 7; }
  get awake() { return this.state !== 'asleep' && !this.dead; }
  get ringsNow(): readonly Ring[] { return this.rings; }
  private play(c: string, o: Parameters<Animator['play']>[1] = {}) { this.an.play(HUMAN[c], o); }
  wake() { if (this.state === 'asleep') this.set('intro'); }
  private corePos(): Vec3 { return toWorld(bonePoint(HUMANOID, this.an.pose, HUMANOID.index.chest, { x: 0, y: 0.05, z: 0.14 }), this.pos, this.yaw, S); }

  update(p: Play) {
    this.ticks++; this.contact(p); const c = this.view!.ch, fast = this.phase2 ? 1.25 : 1;
    switch (this.state) {
      case 'asleep': this.an.speed = 0; break;
      case 'intro': c.wake = clamp(this.ticks / 40, 0, 1); if (this.ticks === 14) { this.play('heavyRoar', { morph: 12 }); p.sfx('boss.roar', this.pos); p.events.push({ t: 'shake', power: 7, ticks: 30 }); } if (this.ticks > 58) { this.focus = { range: 'boss', hostile: true, height: 118 }; this.set('approach'); } break;
      case 'approach': {
        this.face(this.toYaw(p), bin(620 * fast)); this.moveYaw = this.yaw; this.speed = stepTo(this.speed, 2.4 * fast, 0.2); this.play('heavyWalk', { morph: 8 }); this.an.speed = 0.62 * fast; if (this.an.crossed(4) || this.an.crossed(22)) { p.sfx('boss.step', this.pos); p.events.push({ t: 'shake', power: 2.5, ticks: 5 }); }
        if (this.ticks < 16 || !this.facing(p, deg(28))) break;
        const d = this.toPlayer; if (this.last !== 'summon' && this.phase2 && this.ticks > 30 && p.rng.chance(0.05) && this.minions(p) < 2) { this.begin('summon'); break; }
        if (d < 150) this.begin(p.rng.chance(this.last === 'slam' ? 0.3 : 0.65) ? 'slam' : 'sweep'); else if (this.ticks > 80 || (d < 230 && p.rng.chance(0.04))) this.begin(p.rng.chance(0.55) ? 'slam' : 'summon'); break;
      }
      case 'attack': this.speed = stepTo(this.speed, 0, 0.3); this.last === 'slam' ? this.slam(p) : this.sweeping(p); break;
      case 'stuck': { c.open = stepTo(c.open, 1, 0.25); this.speed = 0; if (this.ticks > (this.struck ? 70 : this.phase2 ? 42 : 56)) { this.struck = 0; this.play('ready', { morph: 12 }); this.set('recover'); } break; }
      case 'summon': { // roar: cage opens, burrs drop in
        this.speed = 0; if (this.ticks < 20) this.face(this.toYaw(p), bin(600)); c.open = this.ticks > 14 && this.ticks < 46 ? stepTo(c.open, 1, 0.34) : stepTo(c.open, 0, 0.2);
        if (this.ticks === 22) { p.sfx('boss.roar', this.pos); p.events.push({ t: 'shake', power: 6, ticks: 24 }); if (this.phase2 && this.minions(p) < 2) for (let i = 0; i < 2; i++) { const a = p.rng.range(0, 6.28), at = { x: this.arena.x + Math.sin(a) * this.arena.r * 0.6, y: this.pos.y + 260, z: this.arena.z + Math.cos(a) * this.arena.r * 0.6 }; const b = new Burr(at, a, true); b.grounded = false; b.drops = 'heart'; p.actors.add(b); } }
        if (this.an.finished || this.ticks > 60) this.set('recover'); break;
      }
      case 'recover': c.open = stepTo(c.open, 0, 0.2); this.play('heavyWalk', { morph: 10 }); this.an.speed = 0; this.hitThisStun = 0; if (this.ticks > 12) this.set('approach'); break;
      case 'react': c.open = 1; if (this.ticks > 12) { this.set('stuck'); this.ticks = Math.min(40, 10 + this.hitThisStun * 7); this.play('heavyStuck', { morph: 6 }); } break;
      case 'defeated': c.open = 1; c.wake = 1; this.speed = 0; if (this.ticks % 7 === 0 && this.ticks < 70) { const q = this.corePos(); p.fx('impact', { x: q.x + p.rng.range(-40, 40), y: q.y + p.rng.range(-50, 40), z: q.z + p.rng.range(-40, 40) }, { scale: 1.6 }); p.sfx('boss.crack', this.pos); p.events.push({ t: 'shake', power: 5, ticks: 6 }); } c.fade = clamp((this.ticks - 60) / 24, 0, 1); if (this.ticks > 90) { this.vanish(p); return; } break;
    }
    this.physics(p, false); this.contain(); this.an.advance(); this.tickView(); this.ringStep(p); if (this.state === 'defeated') return;
    this.volumes(p, { hard: true }); const q = this.corePos(); this.core = c.open > 0.6 ? p.hits.hurt({ owner: this, team: 'enemy', part: 'core', shape: { kind: 'sph', ...q, r: 26 } }) : null;
    if (this.phase2 && !this.wasPhase2) { this.wasPhase2 = true; c.rage = 1; p.sfx('boss.roar', this.pos, 1, 0.8); }
  }
  private begin(a: 'slam' | 'sweep' | 'summon') { this.last = a; this.set(a === 'summon' ? 'summon' : 'attack'); this.play(a === 'slam' ? 'heavySlam' : a === 'sweep' ? 'heavySweep' : 'heavyRoar', { morph: 6, speed: (a === 'slam' ? 0.62 : 0.6) * (this.phase2 ? 1.2 : 1) }); }
  private slam(p: Play) {
    const f = this.an.frame; if (f < 20) this.face(this.toYaw(p), bin(700)); if (this.an.crossed(14)) p.sfx('boss.wind', this.pos);
    if (f > 23 && f < 31) { if (!this.swing) this.swing = p.hits.newSwing(); for (const h of ['handL', 'handR'] as const) { const q = toWorld(bonePoint(HUMANOID, this.an.pose, HUMANOID.index[h], { x: 0, y: -0.1, z: 0 }), this.pos, this.yaw, S); p.hits.attack({ owner: this, team: 'enemy', damage: 6, type: 'slam', swing: this.swing, from: this.pos, shape: { kind: 'sph', ...q, r: 26 } }); } }
    if (this.an.crossed(29)) { const q = toWorld({ x: 0, y: 0, z: 0.72 }, this.pos, this.yaw, S); this.rings.push({ at: q, r: 20, swing: p.hits.newSwing() }); p.sfx('boss.slam', q); p.fx('ring', q, { scale: 1 }); p.events.push({ t: 'shake', power: 11, ticks: 16 }); }
    if (f >= 34) { this.swing = 0; this.set('stuck'); this.play('heavyStuck', { morph: 5 }); this.an.speed = 0.6; }
  }
  private sweeping(p: Play) {
    const f = this.an.frame; if (f < 20) this.face(this.toYaw(p), bin(800)); if (this.an.crossed(12)) p.sfx('boss.wind', this.pos, 1, 1.2);
    if (f > 23 && f < 34) { if (!this.swing) { this.swing = p.hits.newSwing(); p.sfx('sword.heavy', this.pos, 1, 0.6); } sweep(p, this, this.an, HUMANOID.index.foreR, { x: 0, y: -0.05, z: 0 }, { x: 0, y: -0.42, z: 0.04 }, { team: 'enemy', damage: 4, type: 'slam', swing: this.swing, r: 15, scale: S }); }
    if (this.an.finished) { this.swing = 0; this.set('recover'); }
  }
  private ringStep(p: Play) {
    for (const g of this.rings) { const inner = g.r; g.r += 8.5 * MOVE_SCALE; const d = distXZ(g.at, p.player.pos); if (d < g.r && d > inner - 8 && p.player.grounded) p.hits.attack({ owner: this, team: 'enemy', damage: 3, type: 'hazard', swing: g.swing, from: g.at, shape: { kind: 'cyl', x: p.player.pos.x, y: g.at.y - 4, z: p.player.pos.z, r: 3, h: 16 } }); }
    this.rings = this.rings.filter((g) => g.r < 330);
  }
  private minions(p: Play) { return p.actors.in(Cat.Enemy).filter((a) => !a.dead).length; }
  private contain() { const d = distXZ(this.pos, this.arena as unknown as Vec3), m = this.arena.r - 60; if (d > m) { this.pos.x = this.arena.x + ((this.pos.x - this.arena.x) / d) * m; this.pos.z = this.arena.z + ((this.pos.z - this.arena.z) / d) * m; } }
  private contact(p: Play) {
    if (this.state === 'defeated' || this.state === 'asleep' || this.state === 'intro') return;
    const open = new Map((this.core?.taken ?? []).map((r) => [r.attack.swing, r])); const done = new Set<number>();
    const hit = (r: NonNullable<ReturnType<typeof open.get>>) => {
      done.add(r.attack.swing);
      if (r.attack.type === 'shot') { p.player.onHit(p, r); p.sfx('boss.crack', this.pos); this.flash = 5; this.struck = 1; this.play('heavyStuck', { morph: 6 }); this.set('stuck'); return; }
      if (this.hitThisStun >= 6) return; this.hitThisStun += r.attack.damage;
      if (this.hurtBy(p, r, 0)) { this.play('heavyStuck', { morph: 4 }); this.an.speed = 0.3; this.defeat(p); p.events.push({ t: 'music', id: null }); p.sfx('boss.roar', this.pos, 1, 0.7); return; }
      p.sfx('boss.hurt', this.pos); this.play('hurt', { morph: 2, restart: true, speed: 0.6 }); this.set('react');
    };
    for (const r of this.contacts()) { const c = open.get(r.attack.swing); if (c) { hit(c); if ((this.state as string) === 'defeated') return; } else p.player.onHit(p, { ...r, hard: r.attack.type !== 'shot' }); }
    for (const [s, r] of open) if (!done.has(s) && !this.coreSeen.includes(s)) { this.coreSeen.push(s); hit(r); if ((this.state as string) === 'defeated') return; }
    for (const s of done) if (!this.coreSeen.includes(s)) this.coreSeen.push(s); if (this.coreSeen.length > 16) this.coreSeen.splice(0, 8);
  }
  private coreSeen: number[] = [];
}
