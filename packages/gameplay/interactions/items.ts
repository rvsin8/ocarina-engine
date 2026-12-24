import { Actor, Cat, makeView } from '@engine/core/actor';
import { Vec3, angleDelta, clone, dist, yawTo } from '@engine/core/math';
import { Layer } from '@engine/physics/collision-world';
import type { Attack } from '@engine/physics/hit';
import type { Play } from '../context';

/** Throwing disc: flies out, strikes switches and stuns light foes, then homes back to the hand. */
export class Disc extends Actor<Play> {
  readonly type = 'disc'; readonly cat = Cat.Projectile; private t = 0; private back = false; private atk: Attack | null = null; private swing: number;
  constructor(p: Play, pos: Vec3, yaw: number, private pitch: number, private target: Actor<Play> | null) { super(pos, yaw); this.always = true; this.swing = p.hits.newSwing(); this.view = makeView('disc', { ch: { spin: 0 } }); p.temp.add('disc-out'); }
  update(p: Play) {
    this.t++; this.view!.ch.spin += 1.4;
    if (this.atk?.connected.length) { if (!this.back) p.sfx('disc.hit', this.pos); this.back = true; }
    const v = 11;
    if (!this.back) {
      if (this.target && !this.target.dead) { const f = this.target.focusPoint; this.yaw += angleDelta(this.yaw, yawTo(this.pos, f)) * 0.5; this.pitch = Math.atan2(f.y - this.pos.y, Math.max(1, Math.hypot(f.x - this.pos.x, f.z - this.pos.z))); }
      const c = Math.cos(this.pitch), n = { x: this.pos.x + Math.sin(this.yaw) * v * c * 1.5, y: this.pos.y + Math.sin(this.pitch) * v * 1.5, z: this.pos.z + Math.cos(this.yaw) * v * c * 1.5 };
      const h = p.col.ray(this.pos, n, Layer.All);
      if (h) { this.back = true; p.sfx('disc.clink', this.pos); p.fx('clash', h.point, { scale: 0.6 }); } else this.pos = n;
      if (this.t > 22) this.back = true;
    } else {
      const to = { x: p.player.pos.x, y: p.player.pos.y + 38, z: p.player.pos.z }, d = dist(this.pos, to), s = Math.min(d, v * 1.7);
      if (d < 22) { this.dead = true; p.sfx('disc.catch', this.pos, 0.6); return; }
      this.pos = { x: this.pos.x + ((to.x - this.pos.x) / d) * s, y: this.pos.y + ((to.y - this.pos.y) / d) * s, z: this.pos.z + ((to.z - this.pos.z) / d) * s };
    }
    if (this.t % 4 === 0) p.sfx('disc.fly', this.pos, 0.35);
    this.atk = this.back ? null : p.hits.attack({ owner: this, team: 'player', damage: 1, type: 'shot', swing: this.swing, from: clone(this.pos), shape: { kind: 'sph', ...this.pos, r: 9 } });
  }
  dispose(p: Play) { p.temp.delete('disc-out'); }
}

export function throwItem(p: Play): boolean {
  const d = p.save, pl = p.player;
  if (d.equipped === 'disc') {
    if (p.temp.has('disc-out')) return false;
    pl.gesture('slashL', { frame: 3, run: () => { const h = { x: pl.pos.x, y: pl.pos.y + 42, z: pl.pos.z }; p.actors.add(new Disc(p, h, pl.yaw, pl.lock.target ? 0 : -p.camera.cur.pitch + 0.2, pl.lock.target)); p.sfx('disc.throw', pl.pos); } });
    return true;
  }
  return false;
}
export function eatSnack(p: Play): boolean { if (p.save.snacks < 1 || p.player.health >= p.player.maxHealth) return false; p.save.snacks--; p.player.heal(8); p.sfx('heal'); p.fx('heal', { ...p.player.pos, y: p.player.pos.y + 30 }); return true; }
