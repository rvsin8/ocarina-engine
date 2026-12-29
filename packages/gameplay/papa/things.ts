import { Actor, Cat, Category, makeView } from '@engine/core/actor';
import { Vec3, angleDelta, clamp, clone, distXZ, fromYaw, lerp, stepTo, turnTo, wrapAngle } from '@engine/core/math';
import type { InputFrame } from '@engine/input/input';
import type { Play } from '../context';

/** Anything that only needs to be seen, moved and maybe switched. */
export class Thing extends Actor<Play> {
  readonly type = 'thing'; readonly cat: Category = Cat.Prop; tick: ((p: Play, a: Thing) => void) | null = null;
  constructor(model: string, pos: Vec3, yaw = 0, o: { scale?: number; ch?: Record<string, number>; tag?: Record<string, string>; tick?: (p: Play, a: Thing) => void } = {}) { super(pos, yaw); this.always = true; this.view = makeView(model, { scale: o.scale, ch: { ...o.ch }, tag: o.tag }); this.tick = o.tick ?? null; }
  update(p: Play) { this.tick?.(p, this); }
  show(on: boolean) { this.view!.hidden = !on; return this; }
}

/** Bapu's roadster. A boy rides it the only way he can, one leg through the frame. */
export class Bicycle extends Actor<Play> {
  readonly type = 'bicycle'; readonly cat = Cat.Npc; ridden = false; wish: InputFrame | null = null; ground = 0; ring = 0; top = 12.4;
  constructor(pos: Vec3, yaw: number) { super(pos, yaw); this.always = true; this.view = makeView('bicycle', { ch: { roll: 0, lean: 0, steer: 0, stand: 1 } }); }
  mount(p: Play) { this.ridden = true; this.view!.ch.stand = 0; this.speed = 0; p.player.script('cycle', this.yaw, 'scripted'); p.player.pos = clone(this.pos); }
  leave(p: Play) { this.ridden = false; this.view!.ch.stand = 1; this.speed = 0; p.player.release(); const o = fromYaw(this.yaw + Math.PI / 2, 24); p.player.pos.x += o.x; p.player.pos.z += o.z; p.col.pushOut(p.player.pos, 20, 12, 20); }
  update(p: Play) {
    const c = this.view!.ch; if (!this.ridden) { c.lean = stepTo(c.lean, 0.12, 0.02); return; } const i = this.wish, talk = p.dialogue.open; let want = 0, turn = 0;
    if (i && !talk && i.mag > 6) { const to = wrapAngle(p.camera.inputYaw + i.angle), d = angleDelta(this.yaw, to), back = Math.abs(d) > 2.3; if (!back) { const r = lerp(0.115, 0.05, clamp(this.speed / this.top, 0, 1)); turn = clamp(d, -r, r); this.yaw = wrapAngle(this.yaw + turn); want = (i.mag / 60) * this.top * (Math.abs(d) > 0.9 ? 0.55 : 1); } else if (this.speed < 1) this.yaw = turnTo(this.yaw, to, 0.12); }
    this.speed = stepTo(this.speed, want, want > this.speed ? 0.34 : want === 0 ? 0.3 : 0.55); const v = fromYaw(this.yaw, this.speed), q = { x: this.pos.x + v.x, y: this.pos.y, z: this.pos.z + v.z }, hit = p.col.pushOut(q, 22, 15, 20); if (hit) this.speed = Math.min(this.speed, 5);
    const f = p.col.floor(q.x, q.y + 44, q.z); if (f && Math.abs(f.point.y - q.y) < 40) q.y = f.point.y; else if (!f) { q.x = this.pos.x; q.z = this.pos.z; this.speed = 0; } this.pos = q; c.roll += this.speed / 12.6; c.steer = lerp(c.steer, turn * 3.4, 0.3); c.lean = lerp(c.lean, -turn * this.speed * 0.32, 0.2);
    const rider = p.player.view!.ch;
    rider.pedal = c.roll; rider.fork = c.steer; rider.tilt = c.lean;
    const pl = p.player; pl.pos = clone(q); pl.yaw = this.yaw; pl.moveYaw = this.yaw; pl.speed = Math.min(6, this.speed * 0.5); pl.lean = { pitch: 0, roll: c.lean }; pl.anim.speed = Math.max(0.05, this.speed * 0.11); if (this.speed > 1 && p.tick % Math.max(4, Math.round(16 - this.speed)) === 0) p.sfx('wheel', q, 0.5, 0.8 + this.speed * 0.03); if (this.ring > 0) this.ring--;
  }
}

/** A tired yellow sedan with a roof light. Drives like a boat. */
export class Taxi extends Actor<Play> {
  readonly type = 'taxi'; readonly cat = Cat.Npc; wish: InputFrame | null = null; held = false; bumps = 0; private ache = 0; slip = 0; top = 15; grip = 1;
  constructor(pos: Vec3, yaw: number) { super(pos, yaw); this.always = true; this.view = makeView('taxi', { ch: { roll: 0, steer: 0, brake: 0, roof: 1, pitch: 0 } }); }
  update(p: Play) {
    const c = this.view!.ch, i = this.held || p.dialogue.open ? null : this.wish, gas = i ? clamp(i.y, -1, 1) : 0, st = i ? clamp(i.x, -1, 1) : 0, was = this.speed;
    if (gas > 0.08) this.speed = stepTo(this.speed, this.top * gas, this.speed < 0 ? 0.8 : 0.24); else if (gas < -0.08) this.speed = stepTo(this.speed, -4.5, this.speed > 0 ? 0.72 : 0.16); else this.speed = stepTo(this.speed, 0, i ? 0.13 : 0.6);
    const k = clamp(Math.abs(this.speed) / 4, 0, 1) * lerp(1, 0.52, clamp(Math.abs(this.speed) / this.top, 0, 1)); this.yaw = wrapAngle(this.yaw - st * 0.082 * k * Math.sign(this.speed || 1)); this.slip = lerp(this.slip, this.yaw, 0.34 * this.grip + 0.1); const v = fromYaw(this.yaw, this.speed), q = { x: this.pos.x + v.x, y: this.pos.y, z: this.pos.z + v.z };
    let bump = false; const x0 = q.x, z0 = q.z; for (const s of [38, -34]) { const o = fromYaw(this.yaw, s), h = { x: q.x + o.x, y: q.y, z: q.z + o.z }, x = h.x, z = h.z; if (p.col.pushOut(h, 18, 27, 4)) bump = true; q.x += h.x - x; q.z += h.z - z; }
    /* how squarely it was hit: 0 is a graze along the side, 1 is head on */ const px = q.x - x0, pz = q.z - z0, face = bump ? clamp(-(px * v.x + pz * v.z) / (Math.hypot(px, pz) * Math.hypot(v.x, v.z) || 1), 0, 1) : 0;
    if (bump) { if (Math.abs(this.speed) > 5 && this.ache <= 0 && face > 0.25) { this.bumps++; this.ache = 30; p.sfx('bonk', q, 1, 0.6); p.camera.shake(3, 8); } this.speed *= lerp(0.985, 0.78, face); } if (this.ache > 0) this.ache--; const f = p.col.floor(q.x, q.y + 30, q.z); if (f && Math.abs(f.point.y - q.y) < 24) q.y = f.point.y; this.pos = q;
    c.roll += this.speed / 11; c.steer = lerp(c.steer, st * 0.5, 0.3); c.brake = this.speed < was - 0.2 ? 1 : 0; c.pitch = lerp(c.pitch, clamp((was - this.speed) * 0.05, -0.05, 0.06), 0.25); const pl = p.player; pl.pos = clone(q); pl.yaw = pl.moveYaw = this.yaw; pl.speed = clamp(this.speed * 0.4, 0, 6); if (Math.abs(this.speed) > 0.6 && p.tick % 5 === 0) p.sfx('engine', undefined, 0.35 + Math.abs(this.speed) * 0.02, 0.7 + Math.abs(this.speed) * 0.045);
  }
}

/** A thrown or struck ball on a simple arc. */
export class Ball extends Actor<Play> {
  readonly type = 'ball'; readonly cat = Cat.Prop; vel: Vec3 = { x: 0, y: 0, z: 0 }; free = false; land: ((p: Play) => void) | null = null;
  constructor(pos: Vec3) { super(pos); this.always = true; this.view = makeView('ball', { hidden: true }); }
  strike(v: Vec3) { this.vel = clone(v); this.free = true; }
  update(p: Play) { if (!this.free) return; this.vel.y -= 1.05; this.pos.x += this.vel.x; this.pos.y += this.vel.y; this.pos.z += this.vel.z; const f = p.col.floor(this.pos.x, this.pos.y + 40, this.pos.z), g = (f?.point.y ?? 0) + 4; if (this.pos.y < g && this.vel.y < 0) { this.pos.y = g; if (Math.abs(this.vel.y) > 4) { p.sfx('ball', this.pos, 0.6); this.vel.y *= -0.45; this.vel.x *= 0.7; this.vel.z *= 0.7; } else { this.free = false; const l = this.land; this.land = null; l?.(p); } } }
}
export const within = (a: Actor<Play>, b: { x: number; z: number }, r: number) => distXZ(a.pos, b as Vec3) < r;
