import { Actor, Cat, Offer, makeView } from '@engine/core/actor';
import { Animator } from '@engine/animation/animator';
import { HUMAN } from '@engine/animation/library/humanoid';
import { HUMANOID } from '@engine/animation/skeleton';
import { MOVE_SCALE, Vec3, angleDelta, bin, clamp, clone, deg, distXZ, easeTo, fromYaw, stepTo, turnTo, yawTo } from '@engine/core/math';
import type { Push } from '@engine/physics/hit';
import type { Play } from '../context';
import type { Line, Mood } from '../interactions/dialogue';
import type { Nav } from './nav';

export const MOODS: Mood[] = ['calm', 'glad', 'sad', 'stern', 'shy', 'tired', 'awe'];
/** Someone who lives here: walks the lanes by themselves, stops to talk, shows what they feel. */
export class Folk extends Actor<Play> {
  readonly type = 'folk'; readonly cat = Cat.Npc; readonly an: Animator; clip = 'idle'; private way: Vec3[] = []; private box: Push | null = null; private then: (() => void) | null = null; pace = 2; private stuck = 0;
  /** What pressing the button does. */ talk: ((p: Play) => Line[]) | null = null; label = 'Talk'; reach = 66; mood: Mood = 'calm'; solid = true; watch = true; /** Keep the present expression between conversations. */ kept = false; face: number | null = null; private speaking = false; private goal: Vec3 | null = null; done: ((p: Play) => void) | null = null; /** Every time a conversation with them ends. */ after: ((p: Play) => void) | null = null;
  constructor(readonly who: string, readonly name: string, pos: Vec3, yaw = 0, private nav: Nav | null = null, scale = 1) {
    super(pos, yaw); this.an = new Animator(HUMANOID, HUMAN.idle); this.an.frame = Math.abs(pos.x * 7 + pos.z * 3) % HUMAN.idle.len; this.focus = { range: 'talk', hostile: false, height: 50 * scale }; this.view = makeView('cast/' + who, { animator: this.an, scale, ch: { talk: 0, mood: 0 } }); this.always = true;
  }
  act(clip: string, morph = 8) { this.clip = clip; if (!this.way.length) this.an.play(HUMAN[clip], { morph }); return this; }
  hold(item: string) { this.view!.tag = { ...this.view!.tag, handR: item }; return this; }
  put(pos: Vec3, yaw = this.yaw) { this.teleport(pos, yaw); this.way = []; this.goal = null; this.then = null; this.speed = 0; return this; }
  get busy() { return this.way.length > 0; }
  /** Walk there by the lanes. */
  go(to: Vec3, pace = 2, then?: () => void) { this.goal = clone(to); this.pace = pace; this.then = then ?? null; this.way = this.nav?.path(this.pos, to) ?? [clone(to)]; if (!this.way.length) this.way = [clone(to)]; this.way[this.way.length - 1] = clone(to); this.stuck = 0; return this; }
  halt() { this.way = []; this.goal = null; this.then = null; }
  update(p: Play) {
    const open = p.dialogue.open && p.dialogue.speaker === this; if (this.speaking && !open) { this.speaking = false; if (!this.kept) this.mood = 'calm'; const d = this.done; this.done = null; d?.(p); this.after?.(p); }
    const line = p.dialogue.line, me = !!line && (line.who === this.name || (open && !line.who)); if (me && line.mood) this.mood = line.mood; else if (open && line?.mood === 'sad') this.mood = 'sad'; if (!line && !this.kept) this.mood = 'calm'; const to = yawTo(this.pos, p.player.pos), near = this.toPlayer < 200 && this.watch;
    let ly = 0, lp = 0; if (near || open) { const d = angleDelta(this.yaw, to); if (Math.abs(d) < deg(110)) { ly = clamp(d, -1.05, 1.05); lp = clamp(Math.atan2(this.pos.y + 52 * (this.view!.scale ?? 1) - p.player.pos.y - 52, 60) * 0.7, -0.45, 0.45); } } this.look.yaw = easeTo(this.look.yaw, ly, 0.2, 0.15); this.look.pitch = easeTo(this.look.pitch, lp, 0.2, 0.1);
    if (this.box) { this.pos.x += this.box.shove.x; this.pos.z += this.box.shove.z; }
    if (this.way.length && !open && !p.dialogue.open) this.step(p); else { this.speed = stepTo(this.speed, 0, 0.5); if (!this.way.length || open) this.an.play(HUMAN[this.clip], { morph: 8 }); this.an.speed = 1; const want = open && !/^(sit|lie|pinned|cycle)/.test(this.clip) ? to : this.face; if (want !== null) this.yaw = turnTo(this.yaw, want, bin(900)); }
    const f = p.col.floor(this.pos.x, this.pos.y + 34, this.pos.z); if (f && Math.abs(f.point.y - this.pos.y) < 60) this.pos.y = f.point.y;
    const c = this.view!.ch; c.talk = me && !p.dialogue.complete ? 1 : 0; c.mood = MOODS.indexOf(this.mood); this.an.advance(); this.box = this.solid && !this.view!.hidden ? p.hits.push({ owner: this, x: this.pos.x, y: this.pos.y, z: this.pos.z, r: 12, h: 58, mass: this.way.length ? 40 : Infinity }) : null;
  }
  frozen() { this.an.advance(); }
  private step(p: Play) {
    const g = this.way[0], d = distXZ(this.pos, g); if (d < (this.way.length > 1 ? 16 : 5)) { this.way.shift(); if (!this.way.length) { this.goal = null; const t = this.then; this.then = null; t?.(); } return; }
    this.yaw = turnTo(this.yaw, yawTo(this.pos, g), bin(2200)); const turn = Math.abs(angleDelta(this.yaw, yawTo(this.pos, g))); this.speed = stepTo(this.speed, turn > 1.2 ? 0.4 : Math.min(this.pace, 0.5 + d / 6), 0.35); const v = fromYaw(this.yaw, this.speed * MOVE_SCALE), x = this.pos.x, z = this.pos.z; this.pos.x += v.x; this.pos.z += v.z;
    // Someone in the way for too long: step round by asking for a new path.
    if (Math.hypot(this.pos.x - this.prevPos.x, this.pos.z - this.prevPos.z) < 0.4 && ++this.stuck > 40 && this.goal) { this.stuck = 0; this.way = this.nav?.path(this.pos, this.goal) ?? this.way; this.way.push(clone(this.goal)); } void x; void z; void p;
    this.an.play(this.speed > 3.6 ? HUMAN.run : HUMAN.walk, { morph: 6 }); this.an.speed = this.speed > 3.6 ? this.speed * 0.19 : Math.max(0.5, this.speed * 0.56);
  }
  offer(p: Play): Offer | null {
    if (!this.talk || p.dialogue.open || this.view!.hidden) return null; const d = distXZ(this.pos, p.player.pos); if (d > this.reach || Math.abs(p.player.pos.y - this.pos.y) > 55 || (d > 26 && Math.abs(angleDelta(p.player.yaw, yawTo(p.player.pos, this.pos))) > deg(80))) return null;
    return { label: this.label, priority: 5 - d / 100, run: () => { this.say(p, this.talk!(p)); } };
  }
  say(p: Play, lines: Line[], done?: (p: Play) => void) { this.speaking = true; if (done) this.done = done; if (!/^(sit|lie|pinned|stir|warm|cycle)/.test(this.clip) && !this.way.length) this.an.play(HUMAN.talk, { morph: 8 }); p.player.script(p.player.view!.model === 'player' ? 'idle' : 'idle', yawTo(p.player.pos, this.pos), 'talk'); p.dialogue.start(lines.map((l) => ({ who: this.name, face: this.who, ...l })), this, () => p.player.release()); }
}
