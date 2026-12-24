import { Btn, makeInput } from '@engine/input/input';
import { Actor, Cat } from '@engine/core/actor';
import { angleDelta, distXZ, yawTo } from '@engine/core/math';
import type { Game } from '@gameplay/game';
import type { Warden } from '@gameplay/enemies/warden';

/**
 * Plays the game through the same door a person does: a stick and eight buttons, one frame per tick. It may
 * look at the simulation to decide what to do, but it never writes to it, so if the bot can finish, so can you.
 */
export class Bot {
  log: string[] = []; deaths = 0;
  constructor(readonly g: Game) {}
  get p() { return this.g.player; }
  get where() { const q = this.p.pos; return `${this.g.sceneId} ${q.x.toFixed(0)},${q.y.toFixed(0)},${q.z.toFixed(0)} ${this.p.debug} hp=${this.p.health}/${this.p.maxHealth}`; }
  note(s: string) { this.log.push(`${(this.g.tick / 20).toFixed(0)}s ${s} [${this.where}]`); }
  fail(s: string): never { throw new Error(`${s} at ${this.where}\n${this.log.slice(-14).join('\n')}`); }
  step(x = 0, y = 0, held = 0, pressed = 0) { this.g.step(makeInput(x, y, held | pressed, pressed)); if (this.g.phase === 'dead') this.fail('died'); }
  wait(n: number) { for (let i = 0; i < n; i++) this.step(); }
  until(f: () => boolean, what: string, max = 200) { for (let i = 0; i < max; i++) { if (f()) return; this.step(); } this.fail(`never: ${what}`); }
  tap(b: number, x = 0, y = 0, held = 0) { this.step(x, y, held, b); }
  /** Wait out dialogue, cutscenes and fades, pressing the action button like anybody would. */
  settle(max = 900) { for (let i = 0; i < max; i++) { const g = this.g; if (!g.dialogue.open && !g.cutscene && g.phase === 'play' && this.p.state !== 'itemget' && this.p.state !== 'scripted') return; if (g.dialogue.open && i % 4 === 0) this.tap(Btn.Action); else this.step(); } this.fail('stuck in a scene'); }
  private stick(yaw: number, k = 1) { const a = angleDelta(this.g.camera.cur.yaw, yaw); return [-Math.sin(a) * k, Math.cos(a) * k] as const; }
  toward(x: number, z: number, k = 1, held = 0, pressed = 0) { const [sx, sy] = this.stick(yawTo(this.p.pos, { x, y: 0, z }), k); this.step(sx, sy, held, pressed); }
  /** Run to a point. Fights anything hostile on the way unless told to ignore it. */
  go(x: number, z: number, o: { tol?: number; max?: number; peace?: boolean; k?: number } = {}) {
    const tol = o.tol ?? 24, sc = this.g.sceneId; let best = Infinity, stale = 0, side = 1;
    for (let i = 0; i < (o.max ?? 1600); i++) {
      if (this.g.sceneId !== sc) return; if (this.g.cutscene || this.g.dialogue.open) { this.settle(); continue; }
      const d = distXZ(this.p.pos, { x, y: 0, z }); if (d < tol) return; if (d < best - 1) { best = d; stale = 0; } else stale++;
      if (!o.peace) { const f = this.threat(210); if (f) { this.fight(f); best = Infinity; stale = 0; continue; } }
      if (this.p.state === 'hang') { this.step(0, 1); continue; }
      if (stale > 30) { side = -side; const a = yawTo(this.p.pos, { x, y: 0, z }) + side * 1.35; for (let n = 0; n < 16; n++) { const [sx, sy] = this.stick(a); this.step(sx, sy); } stale = 0; best = Infinity; continue; }
      this.toward(x, z, o.k ?? 1);
    }
    this.fail(`could not reach ${x},${z}`);
  }
  path(pts: [number, number][], o: Parameters<Bot['go']>[2] = {}) { for (const [x, z] of pts) this.go(x, z, o); }
  foes(r: number) { return [...this.g.actors.in(Cat.Enemy), ...this.g.actors.in(Cat.Boss)].filter((a) => !a.dead && a.focus?.hostile && distXZ(a.pos, this.p.pos) < r && Math.abs(a.pos.y - this.p.pos.y) < 90).sort((a, b) => distXZ(a.pos, this.p.pos) - distXZ(b.pos, this.p.pos)); }
  threat(r: number) { return this.foes(r)[0] ?? null; }
  heal() { if (this.p.health <= this.p.maxHealth - 8 && this.g.save.snacks > 0) this.tap(Btn.Snack); }
  /** Lock on, shield up, close in, cut when there is an opening. */
  fight(f: Actor<any>, max = 1800) {
    const id = `${f.type}`; let cool = 0;
    for (let i = 0; i < max; i++) {
      if (f.dead || (f as { hp?: number }).hp! <= 0) { if (!this.threat(210)) this.unlock(); this.wait(2); return; }
      if (this.g.cutscene || this.g.dialogue.open) { this.settle(); continue; }
      this.heal(); const d = distXZ(f.pos, this.p.pos), st = (f as { state?: string }).state ?? '';
      if (d > 520) return; if (this.p.lock.target !== f) { if (Math.abs(angleDelta(this.p.yaw, yawTo(this.p.pos, f.pos))) > 0.7) this.toward(f.pos.x, f.pos.z, 0.5); else { this.tap(Btn.Target); this.step(); } if (this.p.lock.target !== f && d > 130) this.toward(f.pos.x, f.pos.z); if (cool++ < 40) continue; }
      const swinging = /windup|attack|lunge|charge|hop/.test(st), open = /recover|react|stunned|retreat|hold/.test(st);
      if (swinging && d < 120) { this.step(0, 0, Btn.Guard); continue; }
      if (d > 62) this.toward(f.pos.x, f.pos.z, 1, d < 150 && !open ? Btn.Guard : 0);
      else if (i % 5 === 0 || open) { this.toward(f.pos.x, f.pos.z, 0.6, 0, Btn.Attack); for (let n = 0; n < 5; n++) this.step(); } else this.step(0, 0, Btn.Guard);
    }
    this.fail(`could not beat ${id} hp=${(f as { hp?: number }).hp} ${(f as { state?: string }).state}`);
  }
  /** The Warden: bait a swing, jump the ring, strike the ember while its fists are stuck, disc it mid-roar. */
  duel(w: Warden) {
    for (let i = 0; i < 6000; i++) {
      if (w.dead || w.state === 'defeated') return; if (this.g.cutscene || this.g.dialogue.open) { this.settle(); continue; } this.heal(); const d = distXZ(w.pos, this.p.pos), add = this.foes(120).find((f) => f.type !== 'warden'); if (add) { this.fight(add, 300); continue; }
      if (this.p.lock.target !== w) { if (Math.abs(angleDelta(this.p.yaw, yawTo(this.p.pos, w.pos))) > 0.8) this.toward(w.pos.x, w.pos.z, 0.5); else { this.tap(Btn.Target); this.step(); } continue; }
      const c = w.view!.ch.open, ring = w.ringsNow.find((r) => { const q = distXZ(r.at, this.p.pos) - r.r; return q > 0 && q < 34; });
      if (ring && this.p.grounded) { this.step(1, 0); this.tap(Btn.Action, 1, 0); for (let n = 0; n < 6; n++) this.step(1, 0); continue; }
      if (w.state === 'stuck' || w.state === 'react') { if (d > 78) this.toward(w.pos.x, w.pos.z); else { this.toward(w.pos.x, w.pos.z, 0.3, 0, Btn.Attack); this.wait(4); } continue; }
      if (w.state === 'summon' && c > 0.55 && d < 330) { this.tap(Btn.Item); this.wait(3); continue; }
      if (w.state === 'attack') { if (w.ringsNow.length) this.step(); else this.step(0, d < 190 ? -1 : 0); continue; }
      if (d > 135) this.toward(w.pos.x, w.pos.z, 1); else this.step(0, d < 100 ? -1 : 0, Btn.Guard);
    }
    this.fail(`the Warden still stands, hp=${w.hp} ${w.state}`);
  }
  /** Throw the disc at whatever is locked, pressing again if the hand was busy. */
  throwDisc() { for (let i = 0; i < 20 && !this.g.temp.has('disc-out'); i++) { this.tap(Btn.Item); this.wait(5); } }
  unlock() { for (let i = 0; i < 20 && this.p.lock.target; i++) { this.tap(Btn.Recenter); this.step(); } if (this.p.lock.target) this.fail('lock would not let go'); }
  clear(r = 400) { for (let n = 0; n < 40; n++) { const f = this.threat(r); if (!f) return; if (distXZ(f.pos, this.p.pos) > 300) this.go(f.pos.x, f.pos.z, { tol: 220 }); else this.fight(f); } this.fail('the fighting never ends'); }
  find(type: string, near?: { x: number; z: number }) { const l = [...this.g.actors.all()].filter((a) => a.type === type && !a.dead); if (near) l.sort((a, b) => Math.hypot(a.pos.x - near.x, a.pos.z - near.z) - Math.hypot(b.pos.x - near.x, b.pos.z - near.z)); return l[0] ?? this.fail(`no ${type}`); }
  /** Turn on the spot-ish until looking at something. */
  face(a: Actor<any>) { for (let i = 0; i < 20 && Math.abs(angleDelta(this.p.yaw, yawTo(this.p.pos, a.pos))) > 0.25; i++) this.toward(a.pos.x, a.pos.z, 0.37); }
  /** Lock on to one particular thing, cycling past the others. */
  lock(a: Actor<any>) { for (let i = 0; i < 12 && this.p.lock.target !== a; i++) { this.face(a); this.tap(Btn.Target); this.step(); } if (this.p.lock.target !== a) this.fail(`cannot lock on to ${a.type}`); }
  /** Walk up to something, wait for the prompt to read `label`, press the action button. */
  use(a: Actor<any>, label: string, reach = 46) {
    for (let i = 0; i < 400; i++) { if (this.p.prompt === label) { this.tap(Btn.Action); this.step(); return; } if (this.p.armed && this.p.prompt === 'Sheathe') { this.tap(Btn.Action); this.wait(6); continue; } const d = distXZ(this.p.pos, a.pos); if (d > reach) this.toward(a.pos.x, a.pos.z); else { this.face(a); this.step(); } }
    this.fail(`no "${label}" prompt (got "${this.p.prompt}") for ${a.type}`);
  }
  /** Strike a crystal with the blade. */
  strike(a: Actor<any>, flag: string) { for (let i = 0; i < 40 && !this.g.flag(flag); i++) { const d = distXZ(this.p.pos, a.pos); if (d > 44) this.toward(a.pos.x, a.pos.z, 1); else { this.toward(a.pos.x, a.pos.z, 0.4, 0, Btn.Attack); this.wait(8); } if (d > 44) i -= 0.9; } if (!this.g.flag(flag)) this.fail(`crystal ${flag} would not wake`); }
}
