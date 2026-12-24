import { Actor, Cat, makeView } from '@engine/core/actor';
import { MOVE_SCALE, Vec3, distXZ } from '@engine/core/math';
import type { Play } from '../context';
import { Inventory } from '../inventory/save';

export type PickupKind = 'coin' | 'coin5' | 'coin20' | 'heart' | 'snack' | 'heartbit' | 'key';
/** Floats, spins, and is collected on touch. Persistent ones record a scene flag. */
export class Pickup extends Actor<Play> {
  readonly type = 'pickup'; readonly cat = Cat.Pickup; private t = 0;
  constructor(pos: Vec3, readonly kind: PickupKind, readonly o: { pop?: boolean; flag?: string; dungeon?: string } = {}) { super(pos); this.view = makeView('pickup', { tag: { kind }, ch: { t: 0, fade: 0 } }); if (o.pop) { this.vy = 7; this.grounded = false; } else this.always = false; }
  update(p: Play) {
    if (this.o.flag && p.flag(this.o.flag)) { this.dead = true; return; }
    this.t++; this.view!.ch.t = this.t;
    if (!this.grounded) { this.vy -= 0.9; this.pos.y += this.vy * MOVE_SCALE; const f = p.col.floor(this.pos.x, this.pos.y + 30, this.pos.z); if (f && this.pos.y <= f.point.y && this.vy < 0) { this.pos.y = f.point.y; if (this.vy < -3) this.vy *= -0.35; else { this.vy = 0; this.grounded = true; } } }
    if (this.o.pop) { this.view!.ch.fade = this.t > 220 ? (this.t % 4 < 2 ? 1 : 0) : 0; if (this.t > 280) { this.dead = true; return; } }
    const pl = p.player; if (this.t < 8 && this.o.pop) return;
    if (distXZ(this.pos, pl.pos) < 24 && Math.abs(pl.pos.y + 25 - (this.pos.y + 14)) < 48 && pl.state !== 'dead') this.collect(p);
  }
  private collect(p: Play) {
    this.dead = true; if (this.o.flag) p.setFlag(this.o.flag); const at = { ...this.pos, y: this.pos.y + 16 }, d = p.save;
    switch (this.kind) {
      case 'coin': d.coins += 1; p.sfx('coin', at); break; case 'coin5': d.coins += 5; p.sfx('coin', at, 1, 1.12); break; case 'coin20': d.coins += 20; p.sfx('coin', at, 1, 1.25); break;
      case 'heart': p.player.heal(4); p.sfx('heart', at); break;
      case 'snack': d.snacks = Math.min(9, d.snacks + 1); p.sfx('coin', at, 1, 0.8); p.events.push({ t: 'toast', text: 'Snack', sub: 'Eat one from the pause menu, or press H', icon: 'snack' }); break;
      case 'key': Inventory.addKey(d, this.o.dungeon ?? 'hollow'); p.sfx('key', at); p.events.push({ t: 'toast', text: 'Small key', icon: 'key' }); break;
      case 'heartbit': { d.health = p.player.health; const full = Inventory.addHeartBit(d); p.player.maxHealth = d.maxHealth; if (full) p.player.health = d.maxHealth; p.sfx('fanfare.small', at); p.events.push({ t: 'toast', text: full ? 'A whole new heart!' : 'Heart fragment', sub: full ? 'Your health went up' : `${d.heartBits} of 4`, icon: 'heartbit' }); }
    }
    p.fx('sparkle', at, { color: this.kind === 'heart' || this.kind === 'heartbit' ? '#ff6d7d' : '#ffe08a' });
  }
}
