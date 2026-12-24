import { Vec3, bin, clamp, deg, stepTo } from '@engine/core/math';
import type { Play } from '../context';
import { Foe } from './foe';

/** Seed-beast: hops, squashes, bites. Weak alone, a nuisance in threes. */
export class Burr extends Foe {
  readonly type = 'burr'; hp = 2; private swing = 0; private bit = false; private next = 20;
  constructor(pos: Vec3, yaw = 0, small = false) { super(pos, yaw, 'burr', small ? 1 : 1.25); this.radius = 12; this.height = 26; this.mass = 25; this.sight = 260; this.leash = 420; this.focus = { range: 'foe', hostile: true, height: 22 }; Object.assign(this.view!.ch, { squash: 0, jaw: 0 }); this.set('patrol'); }
  update(p: Play) {
    this.ticks++; const c = this.view!.ch;
    if (this.state !== 'defeated') for (const r of this.contacts()) {
      if (r.attack.type === 'shot') { this.set('stunned'); this.speed = 0; p.player.onHit(p, r); c.stun = 1; continue; }
      if (this.hurtBy(p, r, 9)) { this.vy = 5; this.grounded = false; this.defeat(p); } else { this.vy = 4; this.grounded = false; p.sfx('foe.hurt', this.pos, 1, 1.4); this.set('react'); }
    }
    switch (this.state) {
      case 'patrol': this.speed = this.grounded ? 0 : this.speed; if (this.canSee(p)) { this.set('detect'); p.sfx('foe.alert', this.pos, 0.8, 1.5); p.fx('alert', { ...this.pos, y: this.pos.y + 44 }); } else if (this.grounded && --this.next < 0) { this.next = p.rng.int(30, 70); this.moveYaw = this.farFromHome() ? Math.atan2(this.home.x - this.pos.x, this.home.z - this.pos.z) : p.rng.range(-3, 3); this.yaw = this.moveYaw; this.hop(1.8, 4.5, p); } break;
      case 'detect': this.face(this.toYaw(p), bin(3000)); c.squash = 0.3; if (this.ticks > 10) this.set('approach'); break;
      case 'approach':
        if (p.player.state === 'dead' || this.farFromHome() || this.toPlayer > 420) { this.set('patrol'); break; }
        if (this.grounded) { this.speed = 0; this.face(this.toYaw(p), bin(2600)); this.moveYaw = this.yaw; if (this.toPlayer < 105 && this.facing(p, deg(25))) this.set('windup'); else if (this.ticks > 7) { this.hop(3.4, 6, p); this.ticks = 0; } } break;
      case 'windup': c.squash = clamp(this.ticks / 9, 0, 1) * 0.75; c.jaw = this.ticks / 12; this.speed = 0; this.face(this.toYaw(p), bin(1500)); if (this.ticks > 11) { this.swing = p.hits.newSwing(); this.bit = false; this.moveYaw = this.yaw; this.hop(6.2, 6.4, p); p.sfx('burr.bite', this.pos); this.set('attack'); } break;
      case 'attack': c.jaw = 1; if (this.grounded && this.ticks > 2) { this.speed = 0; this.set('recover'); } break;
      case 'recover': c.jaw = 0.15; c.squash = 0.35 * Math.sin(this.ticks); if (this.ticks > 20) this.set('approach'); break;
      case 'react': if (this.grounded && this.ticks > 4) this.set('approach'); break;
      case 'stunned': if (this.ticks > 60) { c.stun = 0; this.set('approach'); } break;
      case 'defeated': c.squash = 0.4; c.fade = clamp((this.ticks - 6) / 8, 0, 1); if (this.ticks > 14) { this.vanish(p); return; } break;
    }
    const air = !this.grounded; this.physics(p, this.state === 'patrol'); if (this.state !== 'windup' && this.state !== 'defeated') { c.squash = stepTo(c.squash, air ? -0.35 : 0, 0.2); if (air && this.grounded) c.squash = 0.6; } if (this.state !== 'attack' && this.state !== 'windup') c.jaw = stepTo(c.jaw, 0, 0.2);
    this.tickView(); if (this.state === 'defeated') return;
    this.volumes(p);
    if (this.state === 'attack' && !this.bit) { const a = p.hits.attack({ owner: this, team: 'enemy', damage: 2, type: 'body', swing: this.swing, from: this.pos, shape: { kind: 'sph', x: this.pos.x, y: this.pos.y + 14, z: this.pos.z, r: 14 } }); void a; }
  }
  private hop(v: number, vy: number, p: Play) { this.speed = v; this.vy = vy; this.grounded = false; p.sfx('burr.hop', this.pos, 0.6); }
}
