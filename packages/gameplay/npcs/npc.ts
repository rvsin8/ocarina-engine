import { Actor, Cat, Offer, makeView } from '@engine/core/actor';
import { Animator } from '@engine/animation/animator';
import { HUMAN } from '@engine/animation/library/humanoid';
import { DOG } from '@engine/animation/library/quadruped';
import { HUMANOID, QUADRUPED } from '@engine/animation/skeleton';
import { MOVE_SCALE, Vec3, angleDelta, bin, clamp, deg, distXZ, easeTo, fromYaw, stepTo, turnTo, yawTo } from '@engine/core/math';
import type { Push } from '@engine/physics/hit';
import type { Play } from '../context';
import type { Line } from '../interactions/dialogue';

export interface NpcOpt { clip?: string; talk?: (p: Play) => Line[]; path?: Vec3[]; pace?: number; name?: string; hold?: string; face?: boolean; scale?: number; solid?: boolean; done?: (p: Play) => void; seat?: number; talkClip?: string }
/** Someone to meet. Watches you approach, turns to talk, goes back to what they were doing. */
export class Npc extends Actor<Play> {
  readonly type = 'npc'; readonly cat = Cat.Npc; readonly an: Animator; private wp = 0; private wait = 0; private box: Push | null = null; private homeYaw: number; private talking = false; private next = 0;
  constructor(readonly who: string, pos: Vec3, yaw: number, readonly o: NpcOpt = {}) {
    super(pos, yaw); this.homeYaw = yaw; const c = HUMAN[o.clip ?? 'idle']; this.an = new Animator(HUMANOID, c); this.an.frame = (pos.x * 7 + pos.z * 3) % (c.len || 1); if (this.an.frame < 0) this.an.frame += c.len;
    this.focus = { range: 'talk', hostile: false, height: 52 * (o.scale ?? 1) }; this.view = makeView('cast/' + who, { animator: this.an, ch: { talk: 0 }, tag: o.hold ? { handR: o.hold } : {} });
  }
  private get clip() { return this.o.clip ?? 'idle'; }
  update(p: Play) {
    const open = p.dialogue.open && p.dialogue.speaker === this; if (this.talking && !open) { this.talking = false; this.o.done?.(p); this.an.play(HUMAN[this.clip], { morph: 10 }); }
    const to = yawTo(this.pos, p.player.pos), near = this.toPlayer < 190; let ly = 0, lp = 0;
    if (near || open) { const d = angleDelta(this.yaw, to); if (Math.abs(d) < deg(105)) { ly = clamp(d, -1.1, 1.1); lp = clamp(Math.atan2(this.pos.y - p.player.pos.y, 60) * 0.6, -0.4, 0.4); } }
    this.look.yaw = easeTo(this.look.yaw, ly, 0.2, 0.16); this.look.pitch = easeTo(this.look.pitch, lp, 0.2, 0.1);
    if (this.o.path && !open) this.stroll(p); else if (this.o.face !== false && !this.o.seat) this.yaw = turnTo(this.yaw, open ? to : this.homeYaw, bin(open ? 1500 : 500));
    this.view!.ch.talk = open && !p.dialogue.complete ? 1 : 0; this.an.advance();
    if (this.o.solid !== false) this.box = p.hits.push({ owner: this, x: this.pos.x, y: this.pos.y, z: this.pos.z, r: 13, h: 60, mass: this.o.path ? 60 : Infinity });
  }
  private stroll(p: Play) {
    const w = this.o.path!, g = w[this.wp % w.length]; if (this.box) { this.pos.x += this.box.shove.x; this.pos.z += this.box.shove.z; }
    if (this.toPlayer < 40) { this.speed = stepTo(this.speed, 0, 0.4); this.an.play(HUMAN.idle, { morph: 8 }); return; }
    if (this.wait > 0) { this.wait--; this.speed = 0; this.an.play(HUMAN[this.clip], { morph: 8 }); return; }
    if (distXZ(this.pos, g) < 14) { this.wp++; this.wait = p.rng.int(40, 120); return; }
    this.yaw = turnTo(this.yaw, yawTo(this.pos, g), bin(900)); this.speed = stepTo(this.speed, this.o.pace ?? 1.35, 0.2); const v = fromYaw(this.yaw, this.speed * MOVE_SCALE); this.pos.x += v.x; this.pos.z += v.z; const f = p.col.floor(this.pos.x, this.pos.y + 30, this.pos.z); if (f) this.pos.y = f.point.y; this.an.play(HUMAN.walk, { morph: 6 }); this.an.speed = this.speed * 0.6; void this.next;
  }
  offer(p: Play): Offer | null {
    if (!this.o.talk || p.dialogue.open) return null; const d = distXZ(this.pos, p.player.pos); if (d > 62 || Math.abs(p.player.pos.y - this.pos.y) > 50 || Math.abs(angleDelta(p.player.yaw, yawTo(p.player.pos, this.pos))) > deg(65)) return null;
    return { label: 'Talk', priority: 4 - d / 100, run: () => { this.talking = true; if (!this.o.seat) this.an.play(HUMAN[this.o.talkClip ?? 'talk'], { morph: 8 }); if (!p.save.met.includes(this.who)) p.save.met.push(this.who); p.player.script('idle', yawTo(p.player.pos, this.pos), 'talk'); const l = this.o.talk!(p).map((x) => ({ who: this.o.name, ...x })); p.dialogue.start(l, this, () => p.player.release()); } };
  }
}

/** Corgi companion: heels, sits when bored, runs to things worth noticing, accepts petting. */
export class Corgi extends Actor<Play> {
  readonly type = 'corgi'; readonly cat = Cat.Npc; readonly an = new Animator(QUADRUPED, DOG.dogIdle); private bored = 0; private barks = 0; state: 'heel' | 'sit' | 'seek' | 'pet' = 'heel'; private box: Push | null = null;
  constructor(readonly who: 'corgi-red' | 'corgi-tri', pos: Vec3, private side: number, private finds: () => { pos: Vec3; done: boolean }[] = () => []) { super(pos); this.always = true; this.view = makeView('creature/' + who, { animator: this.an, scale: 0.95 }); }
  update(p: Play) {
    const pl = p.player; let goal: Vec3 | null = null; const f = this.finds().find((x) => !x.done && distXZ(x.pos, pl.pos) < 300 && Math.abs(x.pos.y - pl.pos.y) < 90);
    if (f && this.who === 'corgi-red') { goal = { ...f.pos }; const a = yawTo(f.pos, pl.pos); goal.x += Math.sin(a) * 34; goal.z += Math.cos(a) * 34; this.state = 'seek'; } else { if (this.state === 'seek') this.state = 'heel'; const o = fromYaw(pl.yaw + Math.PI + this.side * 0.9, 58); goal = { x: pl.pos.x + o.x, y: pl.pos.y, z: pl.pos.z + o.z }; }
    if (this.toPlayer > 760 || Math.abs(this.pos.y - pl.pos.y) > 170 && pl.grounded) { const o = fromYaw(p.camera.cur.yaw + Math.PI + this.side * 0.3, 190), q = { x: pl.pos.x + o.x, y: pl.pos.y, z: pl.pos.z + o.z }, g = p.col.floor(q.x, q.y + 60, q.z); if (g && Math.abs(g.point.y - pl.pos.y) < 90) this.teleport({ ...q, y: g.point.y }); }
    const d = distXZ(this.pos, goal); let want = 0; if (this.state === 'pet') { if (this.bored++ > 40) this.state = 'heel'; } else if (d > (this.speed > 0.5 ? 16 : 54)) { want = clamp(d / 18, 1.4, d > 150 ? 8 : 6.2); this.bored = 0; this.yaw = turnTo(this.yaw, yawTo(this.pos, goal), bin(2600)); } else { this.bored++; const look = this.state === 'seek' ? yawTo(this.pos, f!.pos) : yawTo(this.pos, pl.pos); if (Math.abs(angleDelta(this.yaw, look)) > 0.4) this.yaw = turnTo(this.yaw, look, bin(900)); if (this.state === 'seek' && this.bored % 50 === 20 && this.barks++ < 40) p.sfx('bark', this.pos, 1, 1.15); }
    this.speed = stepTo(this.speed, want, want > this.speed ? 0.9 : 1.4); const v = fromYaw(this.yaw, this.speed * MOVE_SCALE), s = this.box?.shove ?? { x: 0, z: 0 }, q = { x: this.pos.x + v.x + s.x, y: this.pos.y, z: this.pos.z + v.z + s.z }; p.col.pushOut(q, 14, 9, 20);
    this.vy = Math.max(-16, this.vy - 1.2); q.y += this.vy * MOVE_SCALE; const g = p.col.floor(q.x, Math.max(q.y, this.pos.y) + 34, q.z); const w = p.col.waterAt(q.x, q.z, q.y); if (w && g && w.y - g.point.y > 16) { q.y = w.y - 10; this.vy = 0; } else if (g && q.y <= g.point.y + (this.vy <= 0 && this.vy > -4 ? 16 : 0)) { q.y = g.point.y; this.vy = 0; } this.pos = q;
    this.an.play(this.speed > 4.2 ? DOG.dogRun : this.speed > 0.4 ? DOG.dogTrot : this.bored > 70 || this.state === 'pet' ? DOG.dogSit : DOG.dogIdle, { morph: 5 }); this.an.speed = this.speed > 4.2 ? this.speed * 0.13 : this.speed > 0.4 ? 0.4 + this.speed * 0.2 : 1; this.an.advance();
    this.look.yaw = easeTo(this.look.yaw, this.speed < 0.4 ? clamp(angleDelta(this.yaw, yawTo(this.pos, pl.pos)), -0.8, 0.8) : 0, 0.2, 0.2);
    this.box = p.hits.push({ owner: this, x: this.pos.x, y: this.pos.y, z: this.pos.z, r: 8, h: 20, mass: 4 });
  }
  offer(p: Play): Offer | null { const pl = p.player; if (this.speed > 0.5 || distXZ(this.pos, pl.pos) > 40 || Math.abs(this.pos.y - pl.pos.y) > 24 || Math.abs(angleDelta(pl.yaw, yawTo(pl.pos, this.pos))) > deg(50)) return null; return { label: 'Pet', priority: 1, run: () => { this.state = 'pet'; this.bored = 0; pl.yaw = yawTo(pl.pos, this.pos); pl.gesture('open'); p.sfx('bark', this.pos, 0.7, 1.3); p.fx('hearts', { ...this.pos, y: this.pos.y + 24 }); } }; }
}
