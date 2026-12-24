import { Actor, Cat, Offer, makeView } from '@engine/core/actor';
import { Vec3, angleDelta, clamp, clone, deg, distXZ, fromYaw, stepTo, yawTo } from '@engine/core/math';
import type { Mover, Surface } from '@engine/physics/collision-world';
import type { Hurt } from '@engine/physics/hit';
import { boxMesh } from '@world/scenes/builder';
import type { Play } from '../context';
import type { Game } from '../game';
import { Inventory, ItemId } from '../inventory/save';
import { Pickup, PickupKind } from '../interactions/pickups';

/**
 * Puzzle vocabulary. Nothing here refers to anything else directly: devices raise named flags and
 * doors, chests and platforms watch for them, so rooms are wired up entirely in scene data.
 */
export type Cond = string | string[] | ((p: Play) => boolean) | undefined;
export const met = (p: Play, c: Cond): boolean => (c === undefined ? true : typeof c === 'function' ? c(p) : Array.isArray(c) ? c.every((f) => p.flag(f)) : p.flag(c));
export const raise = (p: Play, f: string, temp = false) => { if (temp) p.temp.add(f); else p.setFlag(f); };
/** Glance at what just changed, then hand control back. */
export function glance(p: Play, at: Vec3, from: Vec3, act?: () => void, ticks = 46) {
  const g = p as Game; if (g.cutscene || g.dialogue.open) { act?.(); return; }
  g.cutscene = { ticks: 0, run: (_g, t) => { if (t === 0) p.camera.setShot(from, at, 48); if (t === 12) act?.(); return t < ticks; } };
}
const inFront = (p: Play, pos: Vec3, reach: number, arc = 60) => distXZ(p.player.pos, pos) < reach && Math.abs(p.player.pos.y - pos.y) < 40 && Math.abs(angleDelta(p.player.yaw, yawTo(p.player.pos, pos))) < deg(arc);

/** Pressure plate: stays down once pressed, or only while something is on it. */
export class FloorSwitch extends Actor<Play> {
  readonly type = 'floor-switch'; readonly cat = Cat.Switch; private down = false; private block: Mover | null = null;
  constructor(pos: Vec3, readonly flag: string, readonly o: { hold?: boolean; onPress?: (p: Play) => void } = {}) { super(pos); this.view = makeView('floor-switch', { ch: { down: 0 }, tag: { hold: o.hold ? '1' : '' } }); }
  update(p: Play) {
    if (!this.o.hold && p.flag(this.flag)) { this.down = true; this.view!.ch.down = stepTo(this.view!.ch.down, 1, 0.25); return; }
    const pl = p.player, on = (pl.grounded && distXZ(pl.pos, this.pos) < 26 && Math.abs(pl.pos.y - this.pos.y) < 14) || p.actors.in(Cat.Prop).some((a) => a.type === 'push-block' && distXZ(a.pos, this.pos) < 26);
    if (on && !this.down) { this.down = true; raise(p, this.flag, this.o.hold); p.sfx('switch.down', this.pos); this.o.onPress?.(p); } else if (!on && this.down && this.o.hold) { this.down = false; p.temp.delete(this.flag); p.sfx('switch.up', this.pos); }
    this.view!.ch.down = stepTo(this.view!.ch.down, this.down ? 1 : 0, 0.25); void this.block;
  }
}
/** Crystal: struck by blade or disc. Optionally falls dark again after `timer` ticks. */
export class CrystalSwitch extends Actor<Play> {
  readonly type = 'crystal'; readonly cat = Cat.Switch; private body: Hurt | null = null; private left = 0; private last = 0;
  constructor(pos: Vec3, readonly flag: string, readonly o: { timer?: number; onHit?: (p: Play) => void } = {}) { super(pos); this.focus = { range: 'foe', hostile: false, height: 30 }; this.view = makeView('crystal', { ch: { on: 0, t: 0 } }); }
  update(p: Play) {
    const on = p.flag(this.flag); this.view!.ch.on = stepTo(this.view!.ch.on, on ? 1 : 0, 0.2); this.view!.ch.t++;
    if (this.left > 0) { if (this.left % 20 === 0) p.sfx('tick', undefined, 0.6, this.left < 80 ? 1.3 : 1); if (--this.left === 0) { p.temp.delete(this.flag); p.sfx('switch.up', this.pos); } }
    const r = this.body?.taken.find((x) => x.attack.swing !== this.last); if (r) { this.last = r.attack.swing; p.fx('clash', r.point); if (!on || this.o.timer) { if (this.o.timer) { this.left = this.o.timer; p.temp.add(this.flag); } else p.setFlag(this.flag); p.sfx('crystal', this.pos); if (!on) this.o.onHit?.(p); } }
    this.body = p.hits.hurt({ owner: this, team: 'neutral', shape: { kind: 'cyl', x: this.pos.x, y: this.pos.y, z: this.pos.z, r: 13, h: 48 } }); p.hits.push({ owner: this, x: this.pos.x, y: this.pos.y, z: this.pos.z, r: 13, h: 50, mass: Infinity });
  }
}
export type DoorKind = 'wood' | 'bars' | 'locked' | 'boss' | 'stone' | 'gate';
/** Sliding or lifting barrier. Opens on a condition, a key, or by hand. */
export class Door extends Actor<Play> {
  readonly type = 'door'; readonly cat = Cat.Door; private mover: Mover | null = null; private open = 0; private want = false; readonly key: string; private forced = false;
  constructor(pos: Vec3, yaw: number, readonly kind: DoorKind, readonly o: { id: string; when?: Cond; w?: number; h?: number; dungeon?: string; to?: [string, string]; shutWhile?: (p: Play) => boolean }) { super(pos, yaw); this.key = 'door:' + o.id; this.always = true; this.view = makeView('door', { ch: { open: 0, unlocked: 0 }, tag: { kind, w: String(o.w ?? 84), h: String(o.h ?? 104) } }); }
  update(p: Play) {
    if (!this.mover) { const m = boxMesh(this.o.w ?? 84, this.o.h ?? 104, 12); this.mover = p.col.addMover(this.key, m.pos, m.idx, { mat: this.kind === 'bars' ? 'metal' : 'wood', noLedge: true } as Surface, this.pos, this.yaw); if (this.wants(p)) this.open = 1; }
    const w = this.wants(p) || this.forced; if (w !== this.want) { this.want = w; if (this.open !== (w ? 1 : 0)) p.sfx(w ? 'door.open' : 'door.shut', this.pos); }
    this.open = stepTo(this.open, w ? 1 : 0, w ? 0.09 : 0.2); this.view!.ch.open = this.open; this.view!.ch.unlocked = p.flag(this.key) ? 1 : 0; this.mover.setEnabled(this.open < 0.55);
    if (this.forced && distXZ(this.pos, p.player.pos) > 130) this.forced = false;
  }
  private wants(p: Play) { if (this.o.shutWhile?.(p)) return false; if (this.kind === 'locked' || this.kind === 'boss') return p.flag(this.key); if (this.kind === 'wood') return false; return met(p, this.o.when); }
  offer(p: Play): Offer | null {
    if (this.want || this.open > 0.1 || !inFront(p, this.pos, 58) || this.o.shutWhile?.(p)) return null; const d = this.o.dungeon ?? 'hollow';
    if (this.kind === 'wood') return { label: this.o.to ? 'Enter' : 'Open', priority: 5, run: () => { p.player.gesture('doorOpen'); if (this.o.to) { p.sfx('door.open', this.pos); p.goTo(...this.o.to); } else this.forced = true; } };
    if (this.kind === 'locked') return { label: 'Unlock', priority: 5, run: () => { p.player.gesture('doorOpen'); if (Inventory.useKey(p.save, d)) { p.setFlag(this.key); p.sfx('unlock', this.pos); } else { p.sfx('locked', this.pos); p.events.push({ t: 'toast', text: 'Locked', sub: 'A small key would fit', icon: 'key' }); } } };
    if (this.kind === 'boss') return { label: 'Unlock', priority: 5, run: () => { p.player.gesture('doorOpen'); if (p.save.bossKey[d]) { p.setFlag(this.key); p.sfx('unlock', this.pos, 1, 0.7); } else { p.sfx('locked', this.pos, 1, 0.8); p.events.push({ t: 'toast', text: 'Sealed', sub: 'This lock is shaped like a sun', icon: 'bosskey' }); } } };
    return null;
  }
}
export type Loot = { item: ItemId } | { pick: PickupKind } | { key: string } | { bossKey: string };
const LOOT_TEXT: Record<string, [string, string, string]> = {
  disc: ['The Homing Disc', 'It flies out, strikes, and comes back. Press F to throw it; lock on first to steer it.', 'disc'], key: ['A small key', 'It opens one locked door in here.', 'key'], bossKey: ['The Sun Key', 'Heavy, warm, and shaped for one particular door.', 'bosskey'],
  heartbit: ['A heart fragment', 'Four of them make a whole new heart.', 'heartbit'], coin20: ['Twenty coins', 'Somebody will be pleased to swap them for something.', 'coin'], coin5: ['Five coins', 'Better than none.', 'coin'], snack: ['A snack', 'Restores two hearts. Press H, or eat it from the pause menu.', 'snack'], heart: ['A heart', '', 'heart'], coin: ['A coin', '', 'coin'],
};
/** Chest: kick it open, hold up the prize. */
export class Chest extends Actor<Play> {
  readonly type = 'chest'; readonly cat = Cat.Chest; private mover: Mover | null = null; private rise = 0; private t = -1; readonly flagName: string;
  constructor(pos: Vec3, yaw: number, readonly loot: Loot, readonly o: { id: string; when?: Cond; big?: boolean }) { super(pos, yaw); this.flagName = 'chest:' + o.id; this.view = makeView('chest', { ch: { open: 0, rise: 0 }, tag: { big: o.big ? '1' : '' }, scale: o.big ? 1.35 : 1 }); this.always = true; }
  update(p: Play) {
    const shown = met(p, this.o.when) || p.flag(this.flagName), c = this.view!.ch, s = this.view!.scale!;
    if (!this.mover) { const m = boxMesh(40 * s, 28 * s, 28 * s); this.mover = p.col.addMover(this.flagName, m.pos, m.idx, { mat: 'wood' }, this.pos, this.yaw); if (shown) this.rise = 1; if (p.flag(this.flagName)) c.open = 1; }
    if (shown && this.rise === 0) { p.sfx('chest.appear', this.pos); p.fx('sparkle', { ...this.pos, y: this.pos.y + 20 }); }
    this.rise = stepTo(this.rise, shown ? 1 : 0, 0.05); c.rise = this.rise; this.mover.setEnabled(this.rise > 0.5); if (this.t < 0) return;
    this.t++; c.open = stepTo(c.open, 1, 0.07);
    if (this.t === 14) p.sfx('chest.open', this.pos); if (this.t === 26) this.give(p);
    if (this.t >= 26 && p.player.state === 'itemget' && !p.dialogue.open) { p.player.release(); p.player.view!.tag = { ...p.player.view!.tag, hold: '' }; p.camera.clearShot(); this.t = -1; }
  }
  offer(p: Play): Offer | null { if (this.rise < 1 || p.flag(this.flagName) || !inFront(p, this.pos, 50)) return null; return { label: 'Open', priority: 6, run: () => { p.setFlag(this.flagName); this.t = 0; p.player.script('open', yawTo(p.player.pos, this.pos), 'itemget'); } }; }
  private give(p: Play) {
    const l = this.loot, k = 'item' in l ? l.item : 'pick' in l ? l.pick : 'key' in l ? 'key' : 'bossKey', [name, text, icon] = LOOT_TEXT[k] ?? [k, '', 'coin'];
    if ('item' in l) Inventory.give(p.save, l.item); else if ('key' in l) Inventory.addKey(p.save, l.key); else if ('bossKey' in l) p.save.bossKey[l.bossKey] = true;
    else if (l.pick === 'heartbit') { p.save.health = p.player.health; if (Inventory.addHeartBit(p.save)) p.player.health = p.save.maxHealth; p.player.maxHealth = p.save.maxHealth; } else if (l.pick === 'snack') p.save.snacks = Math.min(9, p.save.snacks + 1); else p.save.coins += l.pick === 'coin20' ? 20 : l.pick === 'coin5' ? 5 : 1;
    p.player.script('itemGet', p.camera.cur.yaw + Math.PI, 'itemget'); p.player.view!.tag = { ...p.player.view!.tag, hold: icon }; p.sfx(this.o.big || 'item' in l ? 'fanfare' : 'fanfare.small'); p.dialogue.start([{ text: `${name}! ${text}`.trim() }], null);
  }
}
/** Crate on a grid: lean on it and it grinds one step at a time. */
export class PushBlock extends Actor<Play> {
  readonly type = 'push-block'; readonly cat = Cat.Prop; private mover: Mover | null = null; private dir = 0; private left = 0; private delay = 0; private step = 0;
  constructor(pos: Vec3, readonly size = 56, readonly unit = 28) { super(pos); this.always = true; this.view = makeView('push-block', { tag: { size: String(size) } }); }
  update(p: Play) {
    if (!this.mover) { const m = boxMesh(this.size, this.size, this.size); this.mover = p.col.addMover('block' + this.id, m.pos, m.idx, { mat: 'stone' }, this.pos); (this.mover as Mover & { onPush?: unknown }).onPush = (yaw: number, q: Play) => this.shove(yaw, q); }
    if (this.left > 0) { const d = Math.min(this.left, 1.9); this.left -= d; const v = fromYaw(this.dir, d); this.pos.x += v.x; this.pos.z += v.z; this.mover.moveTo(this.pos); if (++this.step % 6 === 0) p.sfx('block.grind', this.pos, 0.7); if (this.left <= 0) this.delay = 4; }
    else if (this.delay > 0) this.delay--; const f = p.col.floor(this.pos.x, this.pos.y + 4, this.pos.z); void f;
  }
  private shove(yaw: number, p: Play) {
    if (this.left > 0) return true; if (this.delay > 0) return false; const q = Math.round(yaw / (Math.PI / 2)) * (Math.PI / 2), c = { ...this.pos, y: this.pos.y + 20 }, r = this.size / 2;
    for (const s of [-r * 0.8, 0, r * 0.8]) { const o = fromYaw(q + Math.PI / 2, s), a = fromYaw(q, r + 1), b = fromYaw(q, r + this.unit + 1); if (p.col.ray({ x: c.x + o.x + a.x, y: c.y, z: c.z + o.z + a.z }, { x: c.x + o.x + b.x, y: c.y, z: c.z + o.z + b.z })) return false; }
    const n = fromYaw(q, this.unit), f = p.col.floor(this.pos.x + n.x, this.pos.y + 8, this.pos.z + n.z); if (!f || Math.abs(f.point.y - this.pos.y) > 6) return false; this.dir = q; this.left = this.unit; return true;
  }
}
/** Rides a path; the player is carried by the floor query. */
export class Platform extends Actor<Play> {
  readonly type = 'platform'; readonly cat = Cat.Mover; mover: Mover | null = null; private t: number;
  constructor(readonly a: Vec3, readonly b: Vec3, readonly size: [number, number, number], readonly period = 200, phase = 0, readonly when?: Cond) { super(a); this.t = phase; this.always = true; this.view = makeView('platform', { tag: { size: size.join(',') } }); }
  update(p: Play) {
    if (!this.mover) { const m = boxMesh(this.size[0], this.size[1], this.size[2], -this.size[1]); this.mover = p.col.addMover('plat' + this.id, m.pos, m.idx, { mat: 'stone', noLedge: false }, this.pos); }
    if (met(p, this.when)) this.t++; const u = (this.t % this.period) / this.period, k = u < 0.5 ? u * 2 : 2 - u * 2, e = clamp((k - 0.12) / 0.76, 0, 1), s = e * e * (3 - 2 * e); this.pos = { x: this.a.x + (this.b.x - this.a.x) * s, y: this.a.y + (this.b.y - this.a.y) * s, z: this.a.z + (this.b.z - this.a.z) * s }; this.mover.moveTo(this.pos);
  }
}
/** Spikes that breathe in and out of the floor. */
export class SpikeTrap extends Actor<Play> {
  readonly type = 'spikes'; readonly cat = Cat.Prop; private t: number; private swing = 0;
  constructor(pos: Vec3, readonly w: number, readonly d: number, phase = 0, readonly period = 76, readonly off?: Cond) { super(pos); this.t = phase; this.view = makeView('spikes', { ch: { up: 0 }, tag: { w: String(w), d: String(d) } }); }
  update(p: Play) {
    const c = this.view!.ch; if (this.off && met(p, this.off)) { c.up = stepTo(c.up, 0, 0.2); return; } this.t++; const u = this.t % this.period, up = u > this.period * 0.55; if (u === Math.ceil(this.period * 0.55)) { this.swing = p.hits.newSwing(); if (this.toPlayer < 300) p.sfx('spikes', this.pos, 0.7); } c.up = stepTo(c.up, up ? 1 : u > this.period * 0.42 ? 0.18 : 0, up ? 0.5 : 0.25);
    const pl = p.player.pos; if (c.up > 0.6 && Math.abs(pl.x - this.pos.x) < this.w / 2 + 6 && Math.abs(pl.z - this.pos.z) < this.d / 2 + 6) p.hits.attack({ owner: this, team: 'hazard', damage: 2, type: 'hazard', swing: this.swing, from: this.pos, shape: { kind: 'cyl', x: pl.x, y: this.pos.y, z: pl.z, r: 4, h: 26 } });
  }
}
/** Pot, crate or bush: smashes when struck or rolled through, may hide something. */
export class Breakable extends Actor<Play> {
  readonly type = 'breakable'; readonly cat = Cat.Prop; private body: Hurt | null = null;
  constructor(pos: Vec3, readonly kind: 'pot' | 'crate' | 'bush' = 'pot', readonly loot?: PickupKind, readonly flagName?: string) { super(pos); this.view = makeView(kind); }
  update(p: Play) {
    if (this.flagName && p.flag(this.flagName)) { this.dead = true; return; } const pl = p.player, h = this.kind === 'crate' ? 36 : 30, r = this.kind === 'crate' ? 17 : 12;
    if (this.body?.taken.length || (pl.state === 'roll' && distXZ(pl.pos, this.pos) < r + 20 && Math.abs(pl.pos.y - this.pos.y) < 30)) {
      this.dead = true; if (this.flagName) p.setFlag(this.flagName); p.fx(this.kind === 'pot' ? 'shards' : this.kind === 'crate' ? 'splinters' : 'leaves', { ...this.pos, y: this.pos.y + 14 }); p.sfx(this.kind === 'bush' ? 'leaves' : this.kind === 'crate' ? 'crate' : 'pot', this.pos); const roll = p.rng.next(), k: PickupKind | null = this.loot ?? (roll < 0.35 ? 'coin' : roll < 0.52 ? 'heart' : null); if (k) p.actors.add(new Pickup(clone(this.pos), k, { pop: k !== 'heartbit' && k !== 'key', flag: k === 'heartbit' ? 'got:' + this.flagName : undefined })); return;
    }
    this.body = p.hits.hurt({ owner: this, team: 'neutral', shape: { kind: 'cyl', x: this.pos.x, y: this.pos.y, z: this.pos.z, r: r + 2, h } }); p.hits.push({ owner: this, x: this.pos.x, y: this.pos.y, z: this.pos.z, r, h, mass: Infinity });
  }
}
/** Clears a flag-gated room: raises `flag` when every listed foe is gone. */
export class RoomClear extends Actor<Play> {
  readonly type = 'room'; readonly cat = Cat.Trigger; private n = -1;
  constructor(pos: Vec3, readonly flag: string, private foes: () => Actor<Play>[], private onClear?: (p: Play) => void) { super(pos); this.always = true; }
  update(p: Play) { if (p.flag(this.flag)) { this.dead = true; return; } if (this.n < 0) { const f = this.foes(); this.n = f.length; for (const a of f) p.actors.add(a); (this as { list?: Actor<Play>[] }).list = f; return; } if ((this as { list?: Actor<Play>[] }).list!.every((a) => a.dead)) { p.setFlag(this.flag); p.sfx('secret'); this.onClear?.(p); this.dead = true; } }
}
/** Volume that fires once (or every time the player steps in). */
export class Zone extends Actor<Play> {
  readonly type = 'zone'; readonly cat = Cat.Trigger; private was = false;
  constructor(pos: Vec3, readonly r: number, private fn: (p: Play) => void, readonly o: { flag?: string; repeat?: boolean; h?: number } = {}) { super(pos); this.always = true; }
  update(p: Play) { if (this.o.flag && p.flag(this.o.flag)) { this.dead = true; return; } const on = distXZ(p.player.pos, this.pos) < this.r && Math.abs(p.player.pos.y - this.pos.y) < (this.o.h ?? 80) && p.player.state !== 'dead'; if (on && !this.was) { if (this.o.flag) p.setFlag(this.o.flag); this.fn(p); if (!this.o.repeat) this.dead = true; } this.was = on; }
}
/** Readable board or object. */
export class Sign extends Actor<Play> {
  readonly type = 'sign'; readonly cat = Cat.Prop;
  constructor(pos: Vec3, yaw: number, readonly text: string[], readonly label = 'Read', model: string | null = 'sign', readonly reach = 48) { super(pos, yaw); if (model) this.view = makeView(model); }
  update(p: Play) { if (this.view) p.hits.push({ owner: this, x: this.pos.x, y: this.pos.y, z: this.pos.z, r: 7, h: 40, mass: Infinity }); }
  offer(p: Play): Offer | null { return inFront(p, this.pos, this.reach, 70) ? { label: this.label, priority: 3, run: () => p.dialogue.start(this.text.map((t) => ({ text: t })), null) } : null; }
}
/** Straw figure for practice; counts hits. */
export class Dummy extends Actor<Play> {
  readonly type = 'dummy'; readonly cat = Cat.Prop; private body: Hurt | null = null; hits = 0; private last = 0; onHit: ((p: Play, n: number, kind: string) => void) | null = null;
  constructor(pos: Vec3, yaw = 0) { super(pos, yaw); this.focus = { range: 'mid', hostile: true, height: 40 }; this.view = makeView('dummy', { ch: { wob: 0, dir: 0, flash: 0 } }); }
  update(p: Play) {
    const c = this.view!.ch; c.wob *= 0.86; c.flash = stepTo(c.flash, 0, 0.25); const r = this.body?.taken.find((x) => x.attack.swing !== this.last);
    if (r) { this.last = r.attack.swing; this.hits++; c.wob = r.attack.damage > 1 ? 1.5 : 1; c.dir = yawTo(r.attack.from, this.pos); c.flash = 0.6; p.player.onHit(p, r); p.sfx('dummy', this.pos); p.fx('leaves', { ...r.point }, { scale: 0.5, color: '#e6c878' }); this.onHit?.(p, this.hits, r.attack.type); }
    this.body = p.hits.hurt({ owner: this, team: 'neutral', shape: { kind: 'cyl', x: this.pos.x, y: this.pos.y, z: this.pos.z, r: 13, h: 60 } }); p.hits.push({ owner: this, x: this.pos.x, y: this.pos.y, z: this.pos.z, r: 11, h: 60, mass: Infinity });
  }
}
