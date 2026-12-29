import { Vec3, angleDelta, clamp, fromYaw, lerp, stepTo, turnTo, wrapAngle, yawTo } from '@engine/core/math';
import { HUMAN } from '@engine/animation/library/humanoid';
import { Btn, InputFrame } from '@engine/input/input';
import type { Folk } from './folk';
import type { Mode, Stage } from './stage';
import { Ball, Bicycle } from './things';

/** On the bicycle: the stick steers toward where you point, the button gets you off. */
export class Riding implements Mode {
  readonly canWhistle = true;
  constructor(readonly bike: Bicycle, readonly s: Stage) { bike.mount(s.p); }
  hint = '';
  update(i: InputFrame, s: Stage) {
    this.bike.wish = i; if (i.pressed & Btn.Attack && this.bike.ring <= 0) { this.bike.ring = 10; s.p.sfx('bell', this.bike.pos); } const a = this.offer?.() ?? null; this.hint = a ? a.label : this.bike.speed < 3 ? 'Get off' : '';
    if (i.pressed & Btn.Action) { if (a) a.run(); else if (this.bike.speed < 4) { s.mode = null; this.end(s); } }
  }
  /** A stop worth making takes the button first. */ offer: (() => { label: string; run: () => void } | null) | null = null;
  end(s: Stage) { if (this.bike.ridden) this.bike.leave(s.p); }
}

/** Press on the beat: the pump handle, the mugdar, kneading. */
export class Beats implements Mode {
  private u = 0; private n = 0; private cool = 0; private miss = 0;
  constructor(readonly label: string, readonly pa: string, readonly need: number, readonly clip: string, readonly sound: string, readonly done: () => void, readonly period = 30, readonly from = 0.62, readonly to = 0.9, readonly each?: (n: number) => void) {}
  update(i: InputFrame, s: Stage) {
    const p = s.p; if (this.u === 0 && this.n === 0) p.player.script(this.clip, p.player.yaw, 'scripted'); this.u = (this.u + 1 / this.period) % 1; if (this.cool > 0) this.cool--; p.player.anim.speed = 36 / this.period / 1.5;
    // A missed beat opens the window a little, so nobody is ever held here.
    const slack = Math.min(0.3, this.miss * 0.04), a = this.from - slack, b = Math.min(0.99, this.to + slack / 2);
    if (i.pressed & Btn.Action && this.cool <= 0) { this.cool = 6; if (this.u >= a && this.u <= b) { this.n++; p.sfx(this.sound, p.player.pos); this.each?.(this.n); } else { this.miss++; p.sfx('ui.move', undefined, 0.6, 0.6); } }
    p.panel = { kind: 'beat', label: this.label, pa: this.pa, mark: this.u, from: a, to: b, done: this.n, need: this.need }; if (this.n >= this.need) { s.mode = null; p.panel = null; p.player.release(); this.done(); }
  }
}

/** Gully cricket. Twelve to win, and the last ball always goes over the houses. */
export class Cricket implements Mode {
  runs = 0; balls = 0; private t = -40; private call = 'Watch it off the pitch'; private hit = false; private T = 30; swing = 0; private wait = 0; private last = 0;
  constructor(readonly s: Stage, readonly crease: Vec3, readonly bowlAt: Vec3, readonly bowler: Folk, readonly ball: Ball, readonly need: number, readonly over: Vec3, readonly done: () => void) { const p = s.p; p.player.pos = { ...crease }; p.player.script('batReady', yawTo(crease, bowlAt), 'scripted'); p.player.view!.tag = { handR: 'bat' }; }
  update(i: InputFrame, s: Stage) {
    const p = s.p, me = p.player; this.t++; this.swing = Math.max(0, this.swing - 1); const back = fromYaw(yawTo(this.bowlAt, this.crease), 210), side = fromYaw(yawTo(this.bowlAt, this.crease) + Math.PI / 2, 46);
    if (!this.ball.free) p.camera.setShot({ x: this.crease.x + back.x * 0.72 + side.x, y: this.crease.y + 104, z: this.crease.z + back.z * 0.72 + side.z }, { x: this.bowlAt.x, y: this.crease.y + 34, z: this.bowlAt.z }, 46, this.t < -38 ? 1 : 0.12);
    if (this.t === -22) this.bowler.act('bowl', 3); if (this.t === 0) { this.ball.view!.hidden = false; this.ball.free = false; this.hit = false; this.balls++; this.T = Math.max(20, 32 - this.runs * 0.7 - (this.balls > 9 ? 0 : 0)); p.sfx('whoosh', this.bowlAt, 0.6); }
    const u = this.t / this.T; if (this.t >= 0 && !this.hit && u <= 1.25) { const f = u < 0.62 ? lerp(66, 4, (u / 0.62) ** 1.6) : lerp(4, 26, (u - 0.62) / 0.5); this.ball.pos = { x: lerp(this.bowlAt.x, this.crease.x, u), y: this.crease.y + f, z: lerp(this.bowlAt.z, this.crease.z, u) }; if (Math.abs(u - 0.62) < 0.5 / this.T) p.sfx('ball', this.ball.pos, 0.5); }
    if (i.pressed & Btn.Action && this.swing <= 0 && this.t > -20) { this.swing = 16; me.script('batSwing', yawTo(this.crease, this.bowlAt), 'scripted'); me.anim.speed = 1.25; if (this.t >= 0 && !this.hit) { const e = Math.abs((u - 0.93) * this.T), kind = this.balls > 16 ? Math.min(e, 3) : e; if (kind <= 5.2) this.strike(s, kind); else { this.call = u < 0.93 ? 'Too early' : 'Too late'; p.sfx('whoosh', this.crease); } } }
    if (this.swing === 1) me.script('batReady', yawTo(this.crease, this.bowlAt), 'scripted');
    if (this.t > this.T * 1.3 && !this.ball.free && this.wait <= 0) { if (!this.hit) { this.ball.view!.hidden = true; if (this.swing === 0) this.call = this.balls % 3 === 0 ? 'Left alone. Wise, or asleep?' : 'Through to the wall'; } this.t = -34; this.bowler.act('idle', 10); }
    if (this.wait > 0 && --this.wait === 0 && this.runs >= this.need) { s.mode = null; p.panel = null; p.camera.clearShot(); me.view!.tag = {}; me.release(); this.done(); return; }
    p.panel = { kind: 'cricket', runs: this.runs, need: this.need, balls: this.balls, swing: this.t < 0 ? 0 : clamp(u, 0, 1), call: this.call }; void this.last;
  }
  private strike(s: Stage, e: number) {
    const p = s.p; let r = e <= 1.6 ? 6 : e <= 3.2 ? 4 : e <= 4.3 ? 2 : 1; this.hit = true; const win = this.runs + r >= this.need; if (win) r = 6; this.runs += r; this.call = win ? 'Over the houses!' : ['', 'Quick single', 'Two', '', 'Four, into the mustard', '', 'Six!'][r]; p.sfx('bat', this.crease); if (r >= 4) p.sfx('canal.cheer', undefined, 0.5);
    const to = win ? this.over : (() => { const a = yawTo(this.crease, this.bowlAt) + p.rng.range(-0.9, 0.9), v = fromYaw(a, 160 * r); return { x: this.crease.x + v.x, y: 0, z: this.crease.z + v.z }; })(), T = win ? 44 : r >= 4 ? 34 : 20; this.ball.strike({ x: (to.x - this.ball.pos.x) / T, y: (1.05 * T) / 2 + (to.y - this.ball.pos.y) / T, z: (to.z - this.ball.pos.z) / T }); this.wait = T + (win ? 26 : 12);
    p.camera.setShot({ x: this.crease.x + (this.crease.x - to.x) * 0.06, y: this.crease.y + 120, z: this.crease.z + (this.crease.z - to.z) * 0.06 + 60 }, { x: lerp(this.crease.x, to.x, 0.6), y: win ? 170 : 60, z: lerp(this.crease.z, to.z, 0.6) }, 52, 0.09); this.last = r;
  }
}

export type Tell = 'push' | 'pull' | 'left' | 'right';
/** The answer to each hold: give way to the driver, drive at the hauler, step across the turner. */
export const ANSWER: Record<Tell, [number, number]> = { push: [0, -1], pull: [0, 1], left: [1, 0], right: [-1, 0] };
/** Kushti. He shows you his weight, you answer it in time. */
export class Bout implements Mode {
  grip = 0; private phase: 'circle' | 'tell' | 'show' = 'circle'; private t = 0; private len = 26; tell: Tell | null = null; private call = 'Circle. Watch his feet.'; private turn = 0; ring = 1; rounds = 0; private at: Vec3;
  constructor(readonly s: Stage, readonly foe: Folk, centre: Vec3, readonly o: { them: string; round: string; wind: number; gain?: number; loss?: number; need?: number; order?: Tell[]; done: (won: boolean) => void }) { this.at = { ...centre }; s.p.player.script('kushti', 0, 'scripted'); foe.halt(); foe.solid = false; foe.act('kushti', 4); }
  update(i: InputFrame, s: Stage) {
    const p = s.p, me = p.player; this.t++; const close = this.phase === 'circle' ? 34 : 20; this.turn += this.phase === 'circle' ? 0.022 : 0.004; const a = fromYaw(this.turn, close), k = this.grip * 10;
    me.pos.x = lerp(me.pos.x, this.at.x + a.x, 0.25); me.pos.z = lerp(me.pos.z, this.at.z + a.z, 0.25); this.foe.pos.x = lerp(this.foe.pos.x, this.at.x - a.x - (a.x / close) * k, 0.25); this.foe.pos.z = lerp(this.foe.pos.z, this.at.z - a.z - (a.z / close) * k, 0.25); me.yaw = me.moveYaw = yawTo(me.pos, this.foe.pos); this.foe.yaw = yawTo(this.foe.pos, me.pos); this.foe.face = this.foe.yaw;
    const c = fromYaw(this.turn + 1.15, 205); p.camera.setShot({ x: this.at.x + c.x, y: this.at.y + 92, z: this.at.z + c.z }, { x: this.at.x, y: this.at.y + 30, z: this.at.z }, 46, 0.14);
    if (this.phase === 'circle' && this.t > this.len) { const order = this.o.order; this.tell = order ? order[this.rounds % order.length] : (['push', 'pull', 'left', 'right'] as Tell[])[p.rng.int(0, 3)]; this.phase = 'tell'; this.t = 0; this.ring = 1; this.foe.act('clinch', 5); me.script('clinch', me.yaw, 'scripted'); p.sfx('voice.climb', this.foe.pos, 0.7, 0.8); this.call = ''; }
    else if (this.phase === 'tell') {
      this.ring = clamp(1 - this.t / this.o.wind, 0, 1); const d = this.tell!, lean = this.t / this.o.wind, f = fromYaw(this.foe.yaw, 1); void f; this.foe.view!.ch.lean = d === 'push' ? lean : d === 'pull' ? -lean : 0; this.foe.view!.ch.side = d === 'left' ? lean : d === 'right' ? -lean : 0;
      if (i.pressed & Btn.Action || this.t > this.o.wind + 6) { const w = ANSWER[d], ok = !!(i.pressed & Btn.Action) && i.x * w[0] + i.y * w[1] > 0.45, late = this.ring <= 0.42, sweet = this.ring <= 0.2; this.rounds++; this.phase = 'show'; this.t = 0; if (ok && late) { this.grip += (this.o.gain ?? 0.34) * (sweet ? 1.35 : 1); this.call = sweet ? 'Shabash!' : 'Good hold'; me.script('throwOver', me.yaw, 'scripted'); p.sfx('hit', me.pos, 0.7, 0.7); p.sfx('dhol.hit', undefined, 0.8); p.fx('dust', this.at); } else { this.grip -= this.o.loss ?? 0.26; this.call = !(i.pressed & Btn.Action) ? 'He waited for nothing' : ok ? 'Too soon' : 'Wrong foot'; this.foe.act('throwOver', 3); p.sfx('voice.hurt', me.pos, 0.6); p.camera.shake(2, 6); p.fx('dust', this.at); } this.grip = clamp(this.grip, -1, 1); this.foe.view!.ch.lean = this.foe.view!.ch.side = 0; this.tell = null; }
    } else if (this.phase === 'show' && this.t > 20) { if (Math.abs(this.grip) >= (this.o.need ?? 1) - 0.001) { this.finish(s); return; } this.phase = 'circle'; this.t = 0; this.len = p.rng.int(16, 32); this.foe.act('kushti', 8); me.script('kushti', me.yaw, 'scripted'); }
    p.panel = { kind: 'bout', foe: this.foe.id, grip: this.grip / (this.o.need ?? 1), ring: this.phase === 'tell' ? this.ring : 1, tell: this.tell, wind: this.o.wind, them: this.o.them, round: this.o.round, call: this.call };
  }
  private finish(s: Stage) { const won = this.grip > 0, p = s.p; s.mode = null; p.panel = null; p.camera.clearShot(); this.foe.solid = true; this.foe.act(won ? 'pinned' : 'cheer', 6); p.player.release(); this.o.done(won); }
  end(s: Stage) { this.foe.solid = true; s.p.camera.clearShot(); }
}

/** Your friend's arm over your shoulder. The knee tells you how fast is too fast; it never sends you back. */
export class Carry implements Mode {
  readonly canWhistle = true;
  pain = 0; private v = 0; private wait = 0; private n = 0; stops = 0;
  constructor(readonly s: Stage, readonly mate: Folk, readonly to: Vec3, readonly barks: (() => void)[], readonly done: (stops: number) => void) { mate.halt(); mate.solid = false; mate.act('support', 4); s.p.player.script('support', s.p.player.yaw, 'scripted'); this.far0 = Math.hypot(to.x - s.p.player.pos.x, to.z - s.p.player.pos.z); }
  private far0: number;
  update(i: InputFrame, s: Stage) {
    const p = s.p, me = p.player; if (this.wait > 0) { this.wait--; this.pain = Math.max(0, this.pain - 0.016); } const go = this.wait > 0 || i.mag < 8 ? 0 : (i.mag / 60) * 3.6; this.v = stepTo(this.v, go, 0.25);
    if (go > 0) me.yaw = me.moveYaw = turnTo(me.yaw, wrapAngle(p.camera.inputYaw + i.angle), 0.13); const f = fromYaw(me.yaw, this.v * 1.5), q = { x: me.pos.x + f.x, y: me.pos.y, z: me.pos.z + f.z }, hit = p.col.pushOut(q, 20, 20, 24); const g = p.col.floor(q.x, q.y + 34, q.z); if (g && Math.abs(g.point.y - q.y) < 30) q.y = g.point.y; me.pos = q; me.speed = this.v;
    this.pain = clamp(this.pain + (this.v > 1.7 ? (this.v - 1.7) * 0.0075 : -0.007) + (hit && this.v > 2 ? 0.03 : 0), 0, 1); if (this.pain >= 1 && this.wait <= 0) { this.wait = 34; this.stops++; this.v = 0; p.sfx('voice.hurt', this.mate.pos, 0.8, 0.85); p.camera.shake(2, 6); }
    const side = fromYaw(me.yaw + Math.PI / 2, 21); this.mate.pos = { x: q.x + side.x, y: q.y, z: q.z + side.z }; this.mate.yaw = me.yaw; this.mate.face = me.yaw; this.mate.kept = true; this.mate.mood = this.pain > 0.6 ? 'sad' : 'tired'; me.anim.speed = Math.max(0.12, this.v * 0.42); this.mate.an.speed = me.anim.speed;
    const far = Math.hypot(this.to.x - q.x, this.to.z - q.z), k = this.barks.length, at = Math.floor((1 - far / this.far0) * (k + 1)); if (this.n < k && at > this.n) { this.barks[this.n++](); } p.panel = { kind: 'carry', pain: this.pain, far: far / 36 }; if (far < 74) { s.mode = null; p.panel = null; me.release(); this.mate.solid = true; this.mate.act('sitCot', 8); this.done(this.stops); }
  }
}

/** Hold still while the reel turns, or line the lens up and press. */
export class Keep implements Mode {
  private fill = 0;
  constructor(readonly what: 'sound' | 'picture', readonly label: string, readonly at: Vec3, readonly id: string, readonly done: () => void, readonly source: string) {}
  update(i: InputFrame, s: Stage) {
    const p = s.p, me = p.player, steady = i.mag < 10; if (this.fill === 0) { me.script(this.what === 'sound' ? 'handsPockets' : 'toast', yawTo(me.pos, this.at), 'scripted'); p.sfx('tape', me.pos); } this.fill = steady ? Math.min(1, this.fill + 1 / (this.what === 'sound' ? 56 : 24)) : Math.max(0.01, this.fill - 0.05); if (this.what === 'sound' && Math.round(this.fill * 56) % 14 === 4) p.sfx(this.source, this.at, 1.2);
    const b = fromYaw(yawTo(me.pos, this.at), 1); if (this.what === 'picture') p.camera.setShot({ x: me.pos.x + b.x * 14, y: me.pos.y + 46, z: me.pos.z + b.z * 14 }, this.at, 42, 0.25);
    p.panel = { kind: 'keep', what: this.what, fill: this.fill, steady, label: this.label }; if (this.fill >= 1) { if (this.what === 'picture') { p.sfx('shutter'); p.events.push({ t: 'photo', id: this.id }); } s.mode = null; p.panel = null; me.release(); if (this.what === 'picture') p.camera.clearShot(); this.done(); }
  }
}

/** Bebe's saag, from a letter that got wet. */
export interface Step { need: string[]; pa: string; en: string; after: { pa: string; en: string }; wrong: Record<string, [string, string]>; stir?: boolean }
export class Cook implements Mode {
  private step = 0; private pick = 0; private held = false; private pot: string[] = []; private phase: 'pick' | 'stir' | 'done' = 'pick'; private fill = 0; private note: [string, string]; private heat = 0; mistakes = 0; private last = 0; private got: string[] = [];
  constructor(readonly s: Stage, readonly shelf: { id: string; en: string; pa: string }[], readonly steps: Step[], readonly done: (mistakes: number) => void) { this.note = [steps[0].pa, steps[0].en]; s.p.player.script('stir', s.p.player.yaw, 'scripted'); }
  update(i: InputFrame, s: Stage) {
    const p = s.p, q = this.steps[this.step]; this.heat += 0.05; const x = Math.abs(i.x) > 0.5 ? Math.sign(i.x) : 0, open = this.shelf.filter((o) => !this.pot.includes(o.id)); if (p.tick % 18 === 0 && this.pot.length) p.sfx('simmer', p.player.pos, 0.5);
    if (this.phase === 'pick') {
      if (x && !this.held) { this.pick = (this.pick + x + open.length) % open.length; p.sfx('ui.move'); } this.held = !!x; this.pick = Math.min(this.pick, open.length - 1);
      if (i.pressed & Btn.Action) { const o = open[this.pick]; if (q.need.includes(o.id)) { this.pot.push(o.id); this.got.push(o.id); p.sfx('chop', p.player.pos); if (q.need.every((n) => this.got.includes(n))) { this.got = []; this.note = [q.after.pa, q.after.en]; this.phase = q.stir === false ? 'pick' : 'stir'; this.fill = 0; if (q.stir === false) this.go(); } } else { this.mistakes++; const w = q.wrong[o.id] ?? q.wrong['*']; this.note = [w[1], w[0]]; p.sfx('ui.move', undefined, 1, 0.5); } }
    } else if (this.phase === 'stir') { const turn = i.mag > 20 ? Math.abs(angleDelta(this.last, i.angle)) : 0; this.last = i.angle; this.fill = Math.min(1, this.fill + turn * 0.02 + (i.pressed & Btn.Action ? 0.1 : 0) + (i.mag > 20 ? 0.004 : 0)); if (this.fill >= 1) this.go(); }
    p.panel = { kind: 'cook', step: this.step, steps: this.steps.length, shelf: open, pick: this.pick, pot: [...this.pot], note: this.note[1], notePa: this.note[0], heat: this.heat, phase: this.phase, fill: this.fill }; if (this.phase === 'done') { s.mode = null; p.panel = null; p.player.release(); this.done(this.mistakes); }
  }
  private go() { this.step++; if (this.step >= this.steps.length) { this.phase = 'done'; return; } this.phase = 'pick'; const n = this.steps[this.step]; this.note = [n.pa, n.en]; this.pick = 0; }
}

/** Hold an old photograph against the roofs until the line of one is the line of the other. */
export class Roof implements Mode {
  yaw: number; private pitch = 0.06; private held = 0;
  constructor(readonly s: Stage, readonly id: string, readonly spot: Vec3, readonly aim: number, readonly line: [number, number][], readonly done: () => void) { this.yaw = s.p.camera.cur.yaw; s.p.player.script('idle', this.yaw, 'scripted'); }
  update(i: InputFrame, s: Stage) {
    const p = s.p, me = p.player; this.yaw = wrapAngle(this.yaw + i.lookX - i.x * 0.034); this.pitch = clamp(this.pitch - i.lookY * 0.6, -0.1, 0.35); const f = fromYaw(this.yaw, i.y * 2.6), q = { x: me.pos.x + f.x, y: me.pos.y, z: me.pos.z + f.z }; p.col.pushOut(q, 20, 12, 10); const g = p.col.floor(q.x, q.y + 30, q.z); if (g && Math.abs(g.point.y - q.y) < 24) { q.y = g.point.y; me.pos = q; } me.yaw = me.moveYaw = this.yaw; me.view!.hidden = true;
    const off = Math.hypot(me.pos.x - this.spot.x, me.pos.z - this.spot.z), turn = angleDelta(this.aim, this.yaw); // near enough, the hand steadies itself
    if (off < 80 && Math.abs(i.y) < 0.2) { me.pos.x = lerp(me.pos.x, this.spot.x, 0.05); me.pos.z = lerp(me.pos.z, this.spot.z, 0.05); } if (off < 60 && Math.abs(turn) < 0.16 && Math.abs(i.x) < 0.2 && Math.abs(i.lookX) < 0.01) this.yaw = wrapAngle(this.yaw - turn * 0.12);
    const e = { x: me.pos.x, y: me.pos.y + 58, z: me.pos.z }, a = fromYaw(this.yaw, 200); p.camera.setShot(e, { x: e.x + a.x, y: e.y + Math.tan(this.pitch) * 200, z: e.z + a.z }, 52, 1); const fit = off < 44 && Math.abs(turn) < 0.055; this.held = fit ? this.held + 1 : 0; if (fit && this.held % 8 === 1) p.sfx('tick', undefined, 0.5, 1 + this.held * 0.02);
    p.panel = { kind: 'roof', id: this.id, pitch: this.pitch, line: this.line, off: off / 36, turn, near: off < 44, held: this.held / 26 }; if (this.held > 26) { this.end(s); s.mode = null; p.sfx('secret'); this.done(); } else if (i.pressed & Btn.Action) { this.end(s); s.mode = null; }
  }
  end(s: Stage) { s.p.player.view!.hidden = false; s.p.panel = null; s.p.camera.clearShot(); s.p.player.release(); }
}

/** Turn the pages; the button closes the book. */
export class Book implements Mode {
  private page = 0; private held = true;
  constructor(readonly pages: { title: string; lines: string[] }[], readonly done: () => void) {}
  update(i: InputFrame, s: Stage) { const x = Math.abs(i.x) > 0.5 ? Math.sign(i.x) : 0; if (x && !this.held) { const n = clamp(this.page + x, 0, this.pages.length - 1); if (n !== this.page) s.p.sfx('page'); this.page = n; } this.held = !!x; s.p.panel = { kind: 'book', pages: this.pages, page: this.page }; if (i.pressed & Btn.Action) { if (this.page < this.pages.length - 1) { this.page++; s.p.sfx('page'); } else { s.mode = null; s.p.panel = null; this.done(); } } }
}
/** The last pages, turned one at a time. */
export class Close implements Mode {
  private i = 0; private left = 210; private cool = 24;
  constructor(readonly lines: { pa: string; en: string; art: string }[], readonly done: () => void) {}
  update(i: InputFrame, s: Stage) { if (this.cool > 0) this.cool--; this.left--; if (this.left <= 0 || (this.cool <= 0 && i.pressed & Btn.Action)) { this.i++; this.left = 210; this.cool = 24; s.p.sfx('page'); if (this.i >= this.lines.length) { s.mode = null; s.p.panel = null; this.done(); return; } } s.p.panel = { kind: 'end', lines: this.lines, i: this.i, left: this.left }; }
}
/** Which roofs stand against the sky from a spot, as a line across a 52 degree picture. */
export function skyline(tops: { x: number; z: number; w: number; d: number; yaw: number; h: number }[], at: Vec3, yaw: number, aspect = 1.5, eye = 58): [number, number][] {
  const half = Math.tan((26 * Math.PI) / 180), out: [number, number][] = []; for (let k = 0; k <= 96; k++) { const sx = (k / 48 - 1) * half * aspect, a = yaw - Math.atan(sx), dx = Math.sin(a), dz = Math.cos(a); let best = -0.02; for (const t of tops) { const rx = at.x - t.x, rz = at.z - t.z; if (Math.hypot(rx, rz) > 5200) continue; const c = Math.cos(t.yaw), s = Math.sin(t.yaw), ox = rx * c - rz * s, oz = rx * s + rz * c, ux = dx * c - dz * s, uz = dx * s + dz * c; let lo = 0, hi = 5200; for (const [o, u, h] of [[ox, ux, t.w / 2], [oz, uz, t.d / 2]]) { if (Math.abs(u) < 1e-6) { if (Math.abs(o) > h) lo = 1e9; continue; } const p = (-h - o) / u, q = (h - o) / u; lo = Math.max(lo, Math.min(p, q)); hi = Math.min(hi, Math.max(p, q)); } if (lo < hi && lo > 12) best = Math.max(best, (t.h - eye) / (lo * Math.cos(Math.atan(sx)))); } out.push([k / 48 - 1, best / half]); } return out;
}
void stepTo; void HUMAN;
