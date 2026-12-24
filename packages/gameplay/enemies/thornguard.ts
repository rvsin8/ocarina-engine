import { Animator } from '@engine/animation/animator';
import { BLADE_DIR, GRIP, HUMAN, SHIELD_ARM_MASK } from '@engine/animation/library/humanoid';
import { HUMANOID } from '@engine/animation/skeleton';
import { MOVE_SCALE, Vec3, angleDelta, bin, clamp, deg, distXZ, offsetYaw, stepTo, wrapAngle, yawTo } from '@engine/core/math';
import type { Hurt } from '@engine/physics/hit';
import type { Play } from '../context';
import { sweep } from '../combat/blade';
import { Foe, attackToken } from './foe';

const SWING = { slashR: { live: [2, 7], end: 15 }, slashL: { live: [2, 7], end: 15 }, slashV: { live: [2, 7], end: 15 }, finishV: { live: [4, 10], end: 27 } } as const;
type Swing = keyof typeof SWING;
/**
 * Hollow swordfighter. It reads the player's stance: blocks swings it can see coming, circles outside sword
 * range, commits when it wins the attack token, and is open while recovering or after a perfect block.
 */
export class Thornguard extends Foe {
  readonly type = 'thornguard'; hp: number; readonly an = new Animator(HUMANOID, HUMAN.idle);
  private swing = 0; private cut: Swing = 'slashR'; private combo = 0; private side = 1; private wait = 0; private wp = 0; private shield: Hurt | null = null; private guard = 0; private gait = 0; private nerve = 0;
  constructor(pos: Vec3, yaw: number, readonly elite = false, private route: Vec3[] = []) {
    super(pos, yaw, elite ? 'thornguard-elite' : 'thornguard', elite ? 1.1 : 1.02); this.hp = this.maxHp = elite ? 9 : 5; this.height = 62; this.mass = 70;
    this.focus = { range: 'foe', hostile: true, height: 46 }; this.view!.animator = this.an; this.view!.tag = { handR: elite ? 'blade-elite' : 'blade-thorn', foreL: 'shield-thorn' }; this.view!.ch.trail = 0; this.set('patrol');
  }
  private play(c: string, o: Parameters<Animator['play']>[1] = {}) { this.an.play(HUMAN[c], o); }
  private walk(p: Play, clip: string, rate: number) { this.play(clip, { morph: 5 }); this.an.speed = clamp(Math.abs(this.speed) * rate, 0.4, 1.8); this.gait += Math.abs(this.speed); if (this.gait > 26) { this.gait = 0; p.sfx('foe.step', this.pos, 0.5); } }

  update(p: Play) {
    this.ticks++; this.react(p);
    switch (this.state) {
      case 'patrol': this.patrol(p); break; case 'detect': this.detect(p); break; case 'approach': this.approach(p); break; case 'hold': this.hold(p); break;
      case 'windup': this.windup(p); break; case 'attack': this.attack(p); break; case 'recover': this.recover(p); break; case 'block': this.block(p); break; case 'evade': this.evade(p); break;
      case 'react': this.speed = 0; if (this.an.finished || this.ticks > 11) this.set(this.hp <= 2 && this.nerve++ < 1 ? 'retreat' : 'hold'); break;
      case 'stunned': this.speed = 0; this.play('charge', { morph: 6 }); this.view!.ch.stun = 1; if (this.ticks > 60) { this.view!.ch.stun = 0; this.set('hold'); } break;
      case 'retreat': this.retreat(p); break; case 'defeated': this.fall(p); break;
    }
    if (this.dead) return;
    this.physics(p, this.state !== 'evade' || this.grounded); this.an.advance(); this.tickView();
    const up = this.state === 'block'; this.guard = stepTo(this.guard, up ? 1 : 0, 0.34); this.an.setLayer(up ? HUMAN.guard : null, SHIELD_ARM_MASK);
    if (this.state === 'defeated') { this.view!.ch.trail = 0; return; }
    this.volumes(p); this.shield = up && this.ticks > 1 ? p.hits.hurt({ owner: this, team: 'enemy', hard: true, part: 'shield', shape: { kind: 'sph', ...offsetYaw(this.pos, this.yaw, 15, 36), r: 24 } }) : null;
    const live = this.state === 'attack' && this.an.frame >= SWING[this.cut].live[0] && this.an.frame - MOVE_SCALE <= SWING[this.cut].live[1]; this.view!.ch.trail = live ? 1 : 0;
    if (live) { const L = 0.95; sweep(p, this, this.an, HUMANOID.index.handR, GRIP, { x: 0, y: GRIP.y + BLADE_DIR.y * L, z: GRIP.z + BLADE_DIR.z * L }, { team: 'enemy', damage: this.cut === 'finishV' ? 4 : this.elite ? 3 : 2, type: 'blade', swing: this.swing, scale: this.view!.scale }); }
    const see = this.state !== 'patrol'; this.look.yaw += ((see ? clamp(angleDelta(this.yaw, this.toYaw(p)), -0.9, 0.9) : 0) - this.look.yaw) * 0.3;
  }

  // -------------------------------------------------------------- states
  private patrol(p: Play) {
    if (this.canSee(p)) { this.set('detect'); this.speed = 0; this.play('ready', { morph: 4 }); p.sfx('foe.alert', this.pos); p.fx('alert', { ...this.pos, y: this.pos.y + 78 }); return; }
    if (this.wait > 0) { this.wait--; this.speed = stepTo(this.speed, 0, 0.5); this.play('idle', { morph: 8 }); if (this.wait === 24 && p.rng.chance(0.5)) this.play('idleLook'); return; }
    const goal = this.route.length ? this.route[this.wp % this.route.length] : this.home;
    if (distXZ(this.pos, goal) < 18) { this.wp++; this.wait = this.route.length ? 40 : 100; return; }
    this.face(yawTo(this.pos, goal), bin(700)); this.moveYaw = this.yaw; this.speed = stepTo(this.speed, 1.5, 0.3); this.walk(p, 'walk', 0.55);
  }
  private detect(p: Play) { this.face(this.toYaw(p), bin(2500)); if (this.ticks > 12) this.set('approach'); }
  private approach(p: Play) {
    if (this.lost(p)) return;
    this.face(this.toYaw(p), bin(1800)); this.moveYaw = this.yaw; this.speed = stepTo(this.speed, this.elite ? 5 : 4.2, 0.6); this.walk(p, 'run', 0.24);
    if (this.toPlayer < 105) this.set('hold');
  }
  /** Circle just outside sword range, shield ready, waiting for a turn. */
  private hold(p: Play) {
    if (this.lost(p)) return;
    if (this.ticks === 1) { this.side = p.rng.chance(0.5) ? 1 : -1; this.wait = p.rng.int(this.elite ? 8 : 14, this.elite ? 26 : 44); }
    const to = this.toYaw(p); this.face(to, bin(2200));
    if (this.toPlayer > 170) { this.set('approach'); return; }
    if (this.threatened(p)) { this.set(p.rng.chance(this.elite ? 0.35 : 0.2) ? 'evade' : 'block'); return; }
    const near = 78; this.moveYaw = wrapAngle(to + this.side * (this.toPlayer < near ? deg(135) : this.toPlayer > 115 ? deg(40) : deg(90))); this.speed = stepTo(this.speed, 1.9, 0.4); this.walk(p, this.toPlayer < near ? 'sneakBack' : this.side > 0 ? 'strafeL' : 'strafeR', 0.5);
    if (this.ticks > this.wait && this.facing(p, deg(30))) { if (attackToken.take(p, this, 60)) this.set('windup'); else this.wait += 10; }
  }
  private windup(p: Play) {
    this.face(this.toYaw(p), bin(2400)); this.moveYaw = this.yaw; if (this.ticks === 1) { this.combo = 0; p.sfx('foe.wind', this.pos); }
    this.speed = stepTo(this.speed, 5.2, 0.9); this.walk(p, 'run', 0.24); this.view!.ch.glow = 1 + this.ticks * 0.3;
    if (this.toPlayer < 58) this.strike(p, p.rng.chance(0.3) ? 'finishV' : 'slashR'); else if (this.ticks > 28) { attackToken.free(this); this.set('hold'); }
  }
  private strike(p: Play, c: Swing) { this.cut = c; this.swing = p.hits.newSwing(); this.play(c, { morph: 3, restart: true, speed: c === 'finishV' ? 0.78 : 0.72 }); this.speed = 3.5; this.moveYaw = this.yaw; p.sfx(c === 'finishV' ? 'sword.heavy' : 'sword.swing', this.pos, 0.8, 0.85); this.set('attack'); }
  private attack(p: Play) {
    this.speed = stepTo(this.speed, 0, 0.7); const s = SWING[this.cut]; if (this.an.frame < s.live[0]) this.face(this.toYaw(p), bin(900));
    if (this.an.frame >= s.end - 6 && this.combo < (this.elite ? 2 : 1) && this.cut !== 'finishV' && this.toPlayer < 72 && p.rng.chance(0.7)) { this.combo++; this.strike(p, this.cut === 'slashR' ? 'slashL' : this.elite ? 'finishV' : 'slashV'); return; }
    if (this.an.finished || this.an.frame >= s.end) { this.set('recover'); this.play('ready', { morph: 9 }); }
  }
  /** The opening: no block, no evade. */
  private recover(p: Play) { this.speed = 0; this.view!.ch.glow = 0.4; if (this.ticks > (this.cut === 'finishV' ? 24 : 15)) { this.view!.ch.glow = 1; attackToken.free(this); this.set('hold'); } void p; }
  private block(p: Play) { this.face(this.toYaw(p), bin(2600)); this.speed = stepTo(this.speed, 0, 1); this.play('guard', { morph: 3 }); if (this.ticks > 12 && !this.threatened(p)) this.set('hold'); if (this.ticks > 46) this.set('windup'); }
  private evade(p: Play) {
    if (this.ticks === 1) { this.moveYaw = wrapAngle(this.toYaw(p) + Math.PI); this.speed = 6; this.vy = 5; this.grounded = false; this.play('backflip', { morph: 2 }); p.sfx('whoosh', this.pos); }
    if (this.ticks > 3 && this.grounded) { this.speed = 0; this.set('hold'); this.wait = 6; }
  }
  private retreat(p: Play) { const away = wrapAngle(this.toYaw(p) + Math.PI); this.face(this.toYaw(p), bin(2000)); this.moveYaw = away; this.speed = stepTo(this.speed, 3, 0.5); this.walk(p, 'sneakBack', 0.45); if (this.ticks > 40 || this.toPlayer > 190) this.set('hold'); }
  private fall(p: Play) { this.speed = 0; this.view!.ch.fade = clamp((this.ticks - 34) / 14, 0, 1); if (this.ticks > 48) this.vanish(p); }

  private lost(p: Play) { if (p.player.state === 'dead' || this.farFromHome() || this.toPlayer > 520) { this.set('patrol'); this.wait = 30; return true; } return false; }
  private threatened(p: Play) { const pl = p.player; return this.toPlayer < 92 && (pl.bladeLive || pl.state === 'attack' || pl.state === 'leap') && this.facing(p, deg(70)) && this.grounded; }

  // -------------------------------------------------------------- contacts
  private react(p: Play) {
    if (this.state === 'defeated') return;
    const front = (from: Vec3) => Math.abs(angleDelta(this.yaw, yawTo(this.pos, from))) < deg(75);
    const stopped = new Set((this.shield?.taken ?? []).filter((r) => front(r.attack.from)).map((r) => r.attack.swing));
    for (const r of this.contacts()) {
      const heavy = r.attack.type === 'finisher' || r.attack.type === 'jump' || r.attack.type === 'spin';
      if (r.attack.type === 'shot') { p.player.onHit(p, r); this.view!.ch.stun = 1; this.set('stunned'); attackToken.free(this); return; }
      if (stopped.has(r.attack.swing) && !heavy) { p.player.onHit(p, { ...r, hard: true }); this.play('shieldHit', { morph: 1 }); this.knock = { yaw: yawTo(r.attack.from, this.pos), speed: 4 }; this.ticks = 4; continue; }
      if (stopped.has(r.attack.swing)) { p.player.onHit(p, r); p.sfx('clang', this.pos); this.knock = { yaw: yawTo(r.attack.from, this.pos), speed: 9 }; this.play('hurt', { morph: 1, restart: true }); this.set('react'); continue; } // guard break
      this.view!.ch.stun = 0; if (this.hurtBy(p, r)) { this.play('die', { morph: 3 }); this.defeat(p); return; }
      p.sfx('foe.hurt', this.pos); if (!this.elite || r.attack.damage > 1 || this.state === 'recover' || this.state === 'stunned') { attackToken.free(this); this.play('hurt', { morph: 1, restart: true }); this.set('react'); }
    }
  }
}
