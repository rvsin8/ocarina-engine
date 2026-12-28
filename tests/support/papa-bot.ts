import { angleDelta, wrapAngle, yawTo } from '@engine/core/math';
import { Btn, InputFrame, makeInput, neutralInput } from '@engine/input/input';
import { Game } from '@gameplay/game';
import { ANSWER, Cricket } from '@gameplay/papa/modes';
import { CHAPTERS, Stage, beatOf, mend } from '@gameplay/papa/stage';
import { newCampaign, type SaveData } from '@gameplay/inventory/save';
import { SCENES } from '@world/scenes';
import { crossCanal } from './canal-run';

export type Pick = (labels: string[], text: string, g: Game) => number;
/** Plays the campaign with a stick and buttons only, never by calling into the story. */
export class PapaBot {
  /** Asked the same thing twice, it tries the next answer. */ private asked: { line: unknown; n: Map<string, number>; off: number } = { line: null, n: new Map(), off: 0 };
  readonly g: Game; ticks = 0; log: string[] = []; private route: { x: number; z: number }[] = []; private to = { x: 1e9, z: 1e9 }; private idle = 0; private lastBeat = ''; private tapT = 0; private back = 0; private seen = { x: 0, z: 0 };
  /** `live` hands it a game already running in a page, with that page's own copy of the story. */
  constructor(save: SaveData = newCampaign(), readonly pick: Pick = () => 0, store: ConstructorParameters<typeof Game>[2] = null, private live?: { game: Game; CHAPTERS: typeof CHAPTERS; beatOf: typeof beatOf }) { this.g = live?.game ?? new Game(SCENES, mend(save, SCENES), store); }
  private beatNow() { return (this.live?.beatOf ?? beatOf)(this.g.save); }
  get stage(): Stage | null { return this.g.actors.find((a) => a.type === 'stage') as Stage | null; }
  get where() { const q = this.g.save.papa!; return `${q.ch}.${(this.live?.CHAPTERS ?? CHAPTERS)[q.ch - 1]?.beats[q.beat]?.id ?? 'end'}`; }
  steer(x: number, z: number, mag = 1, held = 0, pressed = 0): InputFrame { const a = wrapAngle(yawTo(this.g.player.pos, { x, y: 0, z }) - this.g.camera.inputYaw); return makeInput(-Math.sin(a) * mag, Math.cos(a) * mag, held, pressed); }
  tap(b: number = Btn.Action) { return makeInput(0, 0, 0, this.ticks % 3 === 0 ? b : 0); }
  step() { this.g.step(this.think()); this.ticks++; if (this.where !== this.lastBeat) { this.lastBeat = this.where; this.log.push(`${this.where}@${this.ticks}`); this.route = []; this.to = { x: 1e9, z: 1e9 }; this.idle = 0; } }
  think(): InputFrame {
    const g = this.g, d = g.dialogue, s = this.stage; if (g.phase !== 'play') return neutralInput();
    if (d.open) { const l = d.line!; if (!d.complete || !l.choices) return this.tap(); if (this.asked.line !== l) { this.asked.line = l; const n = this.asked.n.get(l.text) ?? 0; this.asked.n.set(l.text, n + 1); this.asked.off = n; } let want = (this.pick(l.choices.map((c) => c.label), l.text, g) + this.asked.off) % l.choices.length; while (l.choices[want]?.shut) want = (want + 1) % l.choices.length; if (d.choice !== want) return this.ticks % 2 ? makeInput(0, -1) : neutralInput(); return this.tap(); }
    if (!s?.ready) return neutralInput(); if (s.mode) return this.play(s); const b = this.beatNow(), q = b?.at?.(s) ?? null;
    if (s.action && this.wants(s.action.label)) return this.tap(); const o = g.player.offer_; if (o && q && (!s.nav || Math.hypot(q.x - g.player.pos.x, q.z - g.player.pos.z) < 130) && (o.label !== 'Talk' || Object.values(s.folk).some((k) => Math.hypot(k.pos.x - q.x, k.pos.z - q.z) < 76)) && this.wants(o.label)) return this.tap();
    if (!q) return neutralInput(); return this.walk(q);
  }
  /** Labels the bot should leave alone. */ skip: RegExp = /story|Listen/; private wants(l: string) { return !this.skip.test(l); }
  walk(q: { x: number; z: number }, near = 30, held = 0): InputFrame {
    const p = this.g.player.pos, nav = this.stage?.nav; if (Math.hypot(q.x - this.to.x, q.z - this.to.z) > 50 || this.idle > 60) { this.to = { ...q }; this.route = nav?.path(p, q) ?? [{ ...q }]; this.route.push({ ...q }); this.idle = 0; }
    while (this.route.length > 1) { const d = Math.hypot(this.route[0].x - p.x, this.route[0].z - p.z); if (d < 9 || (d < 40 && (!nav || nav.clear(p, this.route[1])))) this.route.shift(); else break; } const w = this.route[0]; if (!w || Math.hypot(q.x - p.x, q.z - p.z) < near) return this.steer(q.x, q.z, 0.2, held); if (Math.hypot(p.x - this.seen.x, p.z - this.seen.z) < 0.8) this.idle++; else this.idle = Math.max(0, this.idle - 1); this.seen = { x: p.x, z: p.z }; if (this.idle > 40 && this.back <= 0) this.back = 14; if (this.back > 0) { this.back--; return this.steer(p.x * 2 - w.x + (this.back % 2 ? 60 : -60), p.z * 2 - w.z, 1, held); } return this.steer(w.x, w.z, 1, held);
  }
  /** Whatever has hold of the controls. */
  private play(s: Stage): InputFrame {
    const p = this.g.panel, m = s.mode as unknown as Record<string, any>; // eslint-disable-line -- told apart by what they hold, because a built page has no class names
    if ('bike' in m) { const b = this.beatNow(), q = b?.at?.(s); if (m.offer?.()) return this.tap(); if (!q) return this.tap(); const f = this.walk(q, 24); return f; }
    if ('pain' in m) { if (m.pain > 0.85) return neutralInput(); const w = this.walk(m.to, 20); return makeInput(w.x * 0.62, w.y * 0.62); }
    if ('fares' in m) return this.drive(m, s);
    if (m.drive) return m.drive(this, s);
    switch (p?.kind) {
      case 'beat': return makeInput(0, 0, 0, p.mark >= p.from && p.mark <= p.to ? Btn.Action : 0);
      case 'cricket': { const c = m as unknown as Cricket, u = (c as unknown as { t: number; T: number }).t / (c as unknown as { T: number }).T; return makeInput(0, 0, 0, u > 0.88 && c.swing <= 0 ? Btn.Action : 0); }
      case 'bout': return p.tell && p.ring < 0.36 ? makeInput(...ANSWER[p.tell], 0, Btn.Action) : neutralInput();
      case 'keep': return neutralInput();
      case 'cook': { if (p.phase === 'stir') { const a = this.ticks * 0.7; return makeInput(Math.sin(a), Math.cos(a), 0, this.ticks % 4 === 0 ? Btn.Action : 0); } const step = m.steps[p.step], want = p.shelf.findIndex((o: { id: string }) => step.need.includes(o.id)); return p.pick === want ? this.tap() : this.ticks % 2 ? makeInput(1, 0) : neutralInput(); }
      case 'roof': { if (!p.near) { const q = m.spot, a = angleDelta(m.yaw, yawTo(this.g.player.pos, q)); return makeInput(Math.abs(a) > 0.08 ? -Math.sign(a) * Math.min(1, Math.abs(a) * 4) : 0, Math.abs(a) < 0.3 ? 1 : 0); } return makeInput(Math.abs(p.turn) > 0.03 ? Math.sign(p.turn) * Math.min(1, Math.abs(p.turn) * 6 + 0.21) : 0, 0); }
      case 'book': case 'end': return this.tap();
    } return this.tap();
  }
  /** Drives the grid: along the streets, corner to corner. */
  private drive(m: Record<string, any>, s: Stage): InputFrame { // eslint-disable-line
    const c = m.cab, f = m.fares[m.i], to = m.riding ? f.to : f.from, p = c.pos, far = Math.hypot(to.x - p.x, to.z - p.z); if (Math.hypot(to.x - this.to.x, to.z - this.to.z) > 5 || this.idle > 90) { this.to = { ...to }; this.route = s.nav?.path(p, to) ?? []; this.route.push({ ...to }); if (this.idle > 90) this.back = 26; this.idle = 0; }
    if (this.back > 0) { this.back--; return makeInput(this.back % 20 > 10 ? 0.6 : -0.3, -1); } while (this.route.length > 1 && Math.hypot(this.route[0].x - p.x, this.route[0].z - p.z) < 150) this.route.shift(); const w = this.route[0], a = angleDelta(c.yaw, yawTo(p, { x: w.x, y: 0, z: w.z })); if (Math.hypot(p.x - this.seen.x, p.z - this.seen.z) < 0.7 && far > 200) this.idle++; else this.idle = Math.max(0, this.idle - 1); this.seen = { x: p.x, z: p.z };
    if (far < 200) return makeInput(0, c.speed > 1.5 ? -0.6 : 0); const want = Math.abs(a) > 0.7 ? 4 : far < 420 ? 6 : 13; return makeInput(Math.max(-1, Math.min(1, -a * 2.6)), c.speed < want ? 1 : c.speed > want + 2 ? -0.5 : 0);
  }
  /** Run until a condition or a limit; says where it stopped when it fails. */
  until(f: (g: Game) => boolean, limit: number) { for (let i = 0; i < limit; i++) { if (f(this.g)) return true; if (this.g.sceneId.startsWith('gate-') && this.g.phase === 'play') crossCanal(this.g); else this.step(); } return f(this.g); }
  get report() { const p = this.g.player.pos, q = this.stage?.ready ? this.beatNow()?.at?.(this.stage) : null; return `${this.where} at ${(p.x / 36).toFixed(1)},${(-p.z / 36).toFixed(1)} → ${q ? `${(q.x / 36).toFixed(1)},${(-q.z / 36).toFixed(1)}` : 'nowhere'} scene ${this.g.sceneId} state ${this.g.player.state} dialogue ${this.g.dialogue.line?.text ?? '-'} panel ${this.g.panel?.kind ?? '-'} log ${this.log.slice(-5).join(' ')}`; }
}
void angleDelta;
