import { Actor, Cat, Category, makeView } from '@engine/core/actor';
import { MOVE_SCALE, Vec3, angleDelta, clone, deg, distXZ, fromYaw, stepTo, turnTo, yawTo } from '@engine/core/math';
import type { HitResult, Hurt, Push } from '@engine/physics/hit';
import type { Play } from '../context';
import { Pickup } from '../interactions/pickups';

export type FoeState = 'patrol' | 'detect' | 'approach' | 'hold' | 'windup' | 'attack' | 'recover' | 'block' | 'evade' | 'react' | 'stunned' | 'retreat' | 'defeated' | 'asleep' | 'intro' | 'stuck' | 'summon';
/** Only one foe commits to an attack at a time; the rest hold their distance. */
const token = { owner: null as object | null, until: 0 };
export const attackToken = {
  take(p: Play, who: object, ticks: number) { if (token.owner && token.owner !== who && p.tick < token.until && token.until - p.tick < 200) return false; token.owner = who; token.until = p.tick + ticks; return true; },
  free(who: object) { if (token.owner === who) token.owner = null; },
  reset() { token.owner = null; token.until = 0; },
};

/** Shared body for everything that fights: explicit states, ground motion, contact intake, defeat. */
export abstract class Foe extends Actor<Play> {
  readonly cat: Category = Cat.Enemy;
  abstract hp: number; maxHp = 1; radius = 14; height = 60; mass = 60; gravity = -1.2;
  state: FoeState = 'patrol'; ticks = 0; protected body: Hurt | null = null; protected shoveBox: Push | null = null;
  /** State changes, newest last — the debug overlay and the tests read this. */ trail: FoeState[] = [];
  protected knock = { yaw: 0, speed: 0 }; private seen: number[] = []; protected flash = 0;
  /** Leash around the spawn point. */ leash = 520; sight = 330; onDefeat: ((p: Play) => void) | null = null; drops: 'random' | 'heart' | 'none' = 'random';
  constructor(pos: Vec3, yaw: number, model: string, scale = 1) { super(pos, yaw); this.view = makeView(model, { scale, ch: { flash: 0, fade: 0, glow: 1 } }); }
  protected set(s: FoeState) { this.state = s; this.ticks = 0; this.trail.push(s); if (this.trail.length > 24) this.trail.shift(); }
  get debug() { return `${this.state} ${this.ticks} hp${this.hp}`; }
  protected toYaw(p: Play) { return yawTo(this.pos, p.player.pos); }
  protected facing(p: Play, arc: number) { return Math.abs(angleDelta(this.yaw, this.toYaw(p))) < arc; }
  protected canSee(p: Play, range = this.sight, arc = deg(75)) {
    if (this.toPlayer > range || p.player.state === 'dead' || Math.abs(p.player.pos.y - this.pos.y) > 90) return false;
    if (this.toPlayer > 90 && !this.facing(p, arc)) return false;
    return !p.col.ray({ ...this.pos, y: this.pos.y + this.height * 0.8 }, { ...p.player.pos, y: p.player.pos.y + 45 }, undefined, true);
  }
  protected farFromHome() { return distXZ(this.pos, this.home) > this.leash; }

  /** Walk, fall, slide along walls, refuse to step off ledges. */
  protected physics(p: Play, ledgeSafe = true) {
    const v = fromYaw(this.moveYaw, this.speed * MOVE_SCALE), k = fromYaw(this.knock.yaw, this.knock.speed * MOVE_SCALE); this.knock.speed = stepTo(this.knock.speed, 0, 1);
    const s = this.shoveBox?.shove ?? { x: 0, z: 0 }, from = clone(this.pos);
    const q = { x: this.pos.x + v.x + k.x + s.x, y: this.pos.y, z: this.pos.z + v.z + k.z + s.z };
    if (this.grounded && ledgeSafe) { const f = p.col.floor(q.x, q.y + 30, q.z); if (!f || f.point.y < q.y - 45 || f.surf.hazard) { q.x = from.x; q.z = from.z; this.speed = 0; this.knock.speed = 0; } }
    this.vy = Math.max(-20, this.vy + this.gravity); q.y += this.vy * MOVE_SCALE;
    p.col.pushOut(q, this.height * 0.5, this.radius, 18); this.pos = q;
    const f = p.col.floor(q.x, Math.max(q.y, from.y) + 24, q.z);
    if (f && q.y <= f.point.y + (this.grounded && this.vy <= 0 ? 12 : 0)) { if (!this.grounded && this.vy < -4) { p.sfx('land', this.pos, 0.5); p.fx('dust', this.pos, { scale: 0.8 }); } this.pos.y = f.point.y; this.vy = 0; this.grounded = true; if (f.surf.hazard === 'void') { this.dead = true; this.onDefeat?.(p); } } else this.grounded = false;
    if (this.pos.y < this.home.y - 700) { this.dead = true; this.onDefeat?.(p); }
  }
  /** Hit volumes for this tick. */
  protected volumes(p: Play, o: { hard?: boolean; touch?: number; solid?: boolean } = {}) {
    this.body = p.hits.hurt({ owner: this, team: 'enemy', hard: o.hard, shape: { kind: 'cyl', x: this.pos.x, y: this.pos.y, z: this.pos.z, r: this.radius + 3, h: this.height } });
    this.shoveBox = o.solid === false ? null : p.hits.push({ owner: this, x: this.pos.x, y: this.pos.y, z: this.pos.z, r: this.radius, h: this.height, mass: this.mass });
    if (o.touch) p.hits.attack({ owner: this, team: 'enemy', damage: o.touch, type: 'body', swing: p.hits.newSwing(), from: this.pos, shape: { kind: 'cyl', x: this.pos.x, y: this.pos.y, z: this.pos.z, r: this.radius, h: this.height * 0.8 } });
  }
  /** One result per swing, hardest contact first. */
  protected contacts(): HitResult[] {
    const out: HitResult[] = [];
    for (const r of this.body?.taken ?? []) { if (this.seen.includes(r.attack.swing)) continue; this.seen.push(r.attack.swing); if (this.seen.length > 8) this.seen.shift(); out.push(r); }
    return out;
  }
  protected hurtBy(p: Play, r: HitResult, push = 7) {
    this.hp -= r.attack.damage; this.flash = 5; this.knock = { yaw: yawTo(r.attack.from, this.pos), speed: push * (r.attack.damage > 1 ? 1.4 : 1) };
    p.player.onHit(p, r, this.hp <= 0); return this.hp <= 0;
  }
  protected tickView() { const c = this.view!.ch; c.flash = this.flash > 0 ? this.flash / 5 : 0; if (this.flash > 0) this.flash--; }
  protected defeat(p: Play) { this.focus = null; attackToken.free(this); this.set('defeated'); this.body = null; this.shoveBox = null; p.sfx('foe.die', this.pos); }
  protected vanish(p: Play) {
    this.dead = true; p.fx('poof', { ...this.pos, y: this.pos.y + this.height * 0.3 }, { scale: this.height / 50 }); p.sfx('poof', this.pos);
    if (this.drops !== 'none') { const low = p.player.health <= p.player.maxHealth * 0.5, r = p.rng.next(); const kind = this.drops === 'heart' || (low && r < 0.6) ? 'heart' : r < 0.75 ? 'coin' : r < 0.9 ? 'heart' : 'snack'; p.actors.add(new Pickup(clone(this.pos), kind, { pop: true })); }
    this.onDefeat?.(p);
  }
  protected face(yaw: number, step: number) { this.yaw = turnTo(this.yaw, yaw, step); }
  dispose() { attackToken.free(this); }
}
