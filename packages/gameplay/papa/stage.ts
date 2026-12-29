import { Actor, Cat, Offer } from '@engine/core/actor';
import { Vec3, distXZ, yawTo } from '@engine/core/math';
import { Btn, InputFrame } from '@engine/input/input';
import type { Play } from '../context';
import type { Choice, Line, Mood } from '../interactions/dialogue';
import { told, toast } from '../quest';
import type { SaveData } from '../inventory/save';
import type { SceneBuilder } from '@world/scenes/builder';
import { Folk, MOODS } from './folk';
import type { Nav } from './nav';
import type { Panel } from './panel';
import { Papa, freshPapa } from './state';

/** One step of a chapter. It must be able to set its whole stage from the save alone. */
export interface Beat {
  id: string; scene: string; goal: string | ((s: Stage) => string);
  /** Where a loaded game starts: x, z, yaw. */ from: [number, number, number];
  /** Where the story is waiting. The sparrow flies there, and so do the test bots. */ at?: (s: Stage) => { x: number; z: number } | null;
  /** The sparrow keeps quiet when finding the place is the challenge. */ quiet?: boolean | ((s: Stage) => boolean);
  /** What the whistle does when there is no sparrow to answer it. */ call?: (s: Stage) => void;
  /** Once, the first time the beat is reached. */ enter?: (s: Stage) => void;
  /** Every time, cold or continuing. `s.cold` says which. */ on?: (s: Stage) => void;
  tick?: (s: Stage) => void; done?: (s: Stage) => boolean;
}
export interface Chapter { ch: number; pa: string; title: string; when: string; beats: Beat[] }
export const CHAPTERS: Chapter[] = [];
export const chapter = (c: Chapter) => { CHAPTERS[c.ch - 1] = c; return c; };
/** Something that takes the controls for a while: a bicycle, a bout, a cab. */
export interface Mode { update(i: InputFrame, s: Stage): void; end?(s: Stage): void; hint?: string; canWhistle?: boolean }

export const papaOf = (s: SaveData): Papa => (s.papa ??= freshPapa());
export const beatOf = (s: SaveData): Beat | null => { const q = s.papa; return q ? (CHAPTERS[q.ch - 1]?.beats[q.beat] ?? null) : null; };
/** Point a save at something that exists, whatever it says. Never touches a journey in the Cove. */
export function mend(s: SaveData, scenes: Record<string, unknown>) {
  if (!s.papa) { if (!Object.hasOwn(scenes, s.scene) || s.scene.startsWith('k-')) { s.scene = 'village'; s.spawn = 'start'; } return s; }
  const q = s.papa, away = !s.scene.startsWith('k-') && Object.hasOwn(scenes, s.scene);
  // Closing during a fade can leave the destination flag on the old scene.
  if (!away) delete q.back;
  if (q.ch > 8) { if (!away || !q.back) { s.scene = 'k-lohri'; s.spawn = 'after'; } return s; }
  const c = CHAPTERS[q.ch - 1]; if (!c) return s; if (q.beat >= c.beats.length) q.beat = c.beats.length - 1; const b = c.beats[q.beat]; if (away && (q.back || b.scene === s.scene || (b.scene.startsWith('gate-') && s.scene.startsWith('gate-')))) return s; s.scene = b.scene; s.spawn = b.id; return s;
}
const stages = new WeakMap<SaveData, Stage>();
/** What the crossing asks, in the story's own words. Played by itself, the old quest keeps its own line. */
const CROSSING: Record<string, string> = { 'gate-court': 'Show him how you ran through.', 'gate-light': 'Carry the lantern along the canal.', 'gate-wall': 'You are Deepo now, behind the wall. Hold each gate until he is through.', 'gate-home': 'The last gate. Then home, the two of you.' };
told.goal = (save) => {
  if (!save.papa) return null;
  if (!save.scene.startsWith('k-')) return save.papa.back ? null : CROSSING[save.scene] ?? null;
  if (save.papa.ch > 8) return 'Karwal is yours to walk. The tale of the Hollow is still told at the fire.';
  const beat = beatOf(save), stage = stages.get(save);
  if (!beat) return null;
  if (typeof beat.goal === 'string') return beat.goal;
  // A different journey or the outgoing scene may still be alive during a transition.
  return stage?.ready && stage.beat === beat && stage.scene === beat.scene ? beat.goal(stage) : null;
};

export interface Look { model: string; pace?: number; hold?: string }
export class Stage extends Actor<Play> {
  readonly type = 'stage'; readonly cat = Cat.Switch; always = true; folk: Record<string, Folk> = {}; mode: Mode | null = null; action: Offer | null = null; t = 0; cold = true; pace = 60; allow = 0; private idx = -1; private flash: { p: Panel & { left: number } } | null = null; props: Record<string, Actor<Play>> = {}; private lead = 0; private route: Vec3[] = []; actions: (() => Offer | null)[] = []; finished = false; memo: Record<string, number> = {}; /** Anything larger a beat keeps while it lasts. */ memo2: unknown = null;
  constructor(readonly p: Play, readonly nav: Nav | null, readonly scene: string, look: Look, readonly extra?: (s: Stage) => void) { super({ x: 0, y: 0, z: 0 }); stages.set(p.save, this); this.dress(look); }
  // ------------------------------------------------------------- the save
  get papa() { return papaOf(this.p.save); }
  has(b: string) { return this.papa.bits.includes(b); }
  mark(b: string) { if (!this.has(b)) this.papa.bits.push(b); }
  unmark(b: string) { const i = this.papa.bits.indexOf(b); if (i >= 0) this.papa.bits.splice(i, 1); }
  /** One of several outcomes, written as key:value. */ choose(key: string, value: string) { this.papa.bits = this.papa.bits.filter((b) => !b.startsWith(key + ':')); this.papa.bits.push(`${key}:${value}`); }
  chose(key: string) { return this.papa.bits.find((b) => b.startsWith(key + ':'))?.slice(key.length + 1) ?? ''; }
  num(k: string) { return this.papa.n[k] ?? 0; }
  add(k: string, v: number) { this.papa.n[k] = this.num(k) + v; return this.papa.n[k]; }
  set(k: string, v: number) { this.papa.n[k] = v; }
  /** True once the scene has been dressed. */ get ready() { return this.idx >= 0 || this.idx === -3; }
  get chapter(): Chapter | null { return CHAPTERS[this.papa.ch - 1] ?? null; }
  get beat(): Beat | null { return this.chapter?.beats[this.idx] ?? null; }
  // ------------------------------------------------------------- the stage
  dress(l: Look) { const v = this.p.player.view!; v.model = 'cast/' + l.model; v.tag = l.hold ? { handR: l.hold } : {}; this.pace = l.pace ?? 60; this.p.player.focus = null; }
  cast(b: Folk, key = b.who) { this.folk[key] = b; this.p.actors.add(b); return b; }
  prop<T extends Actor<Play>>(k: string, a: T): T { this.props[k] = a; this.p.actors.add(a); return a; }
  /** Continue on foot, or be there already when the game was loaded here. */
  bring(f: Folk, to: Vec3, yaw: number | null = null, clip = 'idle', pace = 2) { f.face = yaw; f.view!.hidden = false; f.clip = clip; if (this.cold) f.put(to, yaw ?? f.yaw).act(clip); else if (distXZ(f.pos, to) > 6) f.go(to, pace); else f.act(clip); return f; }
  /** A composed conversation can begin under a chapter card. Restore the
   * heading the player had before the cut when the last line closes. */
  frameDialogue(eye: Vec3, aim: Vec3, fov: number, lines: Line[]) {
    const camera = this.p.camera, yaw = camera.inputYaw;
    camera.setShot(eye, aim, fov);
    this.say(lines, undefined, () => camera.snapBehind({ ...this.p.player.cameraSubject(), yaw }));
  }
  say(lines: Line[], who?: Folk, then?: () => void) { if (this.flash?.p.kind === 'card') { this.held = () => this.say(lines, who, then); return; } if (who) who.say(this.p, lines, then); else { this.p.player.script('idle', this.p.player.yaw, 'talk'); this.p.dialogue.start(lines, null, () => { this.p.player.release(); then?.(); }); } }
  /** Words wait until the chapter's title has gone. */ private held: (() => void) | null = null;
  note(text: string, sub?: string) { toast(this.p, text, sub, 'sparrow'); }
  near(q: { x: number; z: number }, r = 60) { return distXZ(this.p.player.pos, q as Vec3) < r; }
  /** A painted page of the album. */
  remember(id: string) { if (!this.papa.album.includes(id)) this.papa.album.push(id); this.show({ kind: 'memory', id, left: 110 }); this.p.sfx('page'); }
  show(q: Panel & { left: number }) { this.flash = { p: q }; this.p.panel = q; }
  /** Offer something at a spot. */
  spot(q: { x: number; z: number }, label: string, run: () => void, r = 62, when?: () => boolean) { this.actions.push(() => (this.p.dialogue.open || (when && !when()) || !this.near(q, r) ? null : { label, priority: 6 - distXZ(this.p.player.pos, q as Vec3) / 100, run })); }
  next() { this.finished = true; }
  // ------------------------------------------------------------- time
  private begin(cold: boolean) {
    const b = this.beat; this.lead = 0; this.route = []; this.t = 0; this.cold = cold; this.finished = false; this.actions = []; for (const f of Object.values(this.folk)) f.after = null; this.mode?.end?.(this); this.mode = null; this.p.camera.clearShot(); /* whatever the last beat was looking at, the view comes back to whoever you are now */ this.memo = {}; this.memo2 = null; if (!b) return; if (!this.flash) this.p.panel = null; const key = `in:${this.papa.ch}.${b.id}`, first = !this.has(key); this.mark(key); if (first) b.enter?.(this); b.on?.(this); this.p.save.spawn = b.id; if (!cold) this.p.saveQuiet?.();
  }
  private advance() {
    const q = this.papa, c = this.chapter!; q.beat = this.idx + 1; let fresh = false; if (q.beat >= c.beats.length) { q.bits = q.bits.filter((b) => !b.startsWith('in:')); q.ch++; q.beat = 0; fresh = true; }
    if (q.ch > 8 || !CHAPTERS[q.ch - 1]) { this.p.saveQuiet?.(); this.p.goTo('k-lohri', 'after'); this.idx = -2; return; } const b = CHAPTERS[q.ch - 1].beats[q.beat]; if (b.scene !== this.scene || fresh) { this.p.saveQuiet?.(); this.p.goTo(b.scene, b.id); this.idx = -2; return; } this.idx = q.beat; this.begin(false);
  }
  update(p: Play) {
    this.pos = { ...p.player.pos }; { const l = p.dialogue.line, v = p.player.view!, me = !!l?.face && v.model === 'cast/' + l.face; v.ch.talk = me && !p.dialogue.complete ? 1 : 0; v.ch.mood = me && l?.mood ? Math.max(0, MOODS.indexOf(l.mood)) : 0; }
    if (this.idx === -1) { this.extra?.(this); this.idx = this.papa.ch > 8 ? -3 : this.papa.beat; if (this.beat && this.beat.scene === this.scene) { if (this.idx === 0 && !this.has(`in:${this.papa.ch}.${this.beat.id}`)) this.show({ kind: 'card', ch: this.papa.ch, left: 96 }); this.begin(true); } else if (this.idx >= 0) { const b = this.beat; if (b) p.goTo(b.scene, b.id); this.idx = -2; } }
    if (this.flash) { if (--this.flash.p.left <= 0 || (this.flash.p.kind === 'card' && this.flash.p.left < 80 && p.input.pressed & Btn.Action)) { if (p.panel === this.flash.p) p.panel = null; this.flash = null; const h = this.held; this.held = null; h?.(); } else if (!p.panel) p.panel = this.flash.p; }
    if (this.held) { p.input = { ...p.input, x: 0, y: 0, mag: 0, pressed: 0, held: 0 }; this.action = null; return; }
    const raw = p.input; if (p.dialogue.open) { this.action = null; return; }
    this.t++;
    const b = this.beat; if (b && !this.finished) b.tick?.(this); if (b && !p.dialogue.open && (this.finished || b.done?.(this))) { this.advance(); return; }
    this.action = null; if (!p.dialogue.open && !this.mode) for (const f of this.actions) { const o = f(); if (o && (!this.action || o.priority > this.action.priority)) this.action = o; }
    if (!p.dialogue.open && (!this.mode || this.mode.canWhistle)) {
      if (raw.pressed & Btn.Recenter && (b?.at || b?.call)) this.call();
      this.flight();
    } else this.lead = 0;
    if (this.mode) { const m = this.mode; p.input = { ...raw, x: 0, y: 0, mag: 0, held: 0, pressed: 0, released: 0 }; m.update(raw, this); p.hint = this.mode?.hint ?? ''; return; } p.hint = null;
    let any = !!this.action; if (!any && raw.pressed & Btn.Action) for (const a of p.actors.all()) if (a !== this && a.offer && !a.dead && a.offer(p)) { any = true; break; }
    const ok = Btn.Recenter | this.allow | (any ? Btn.Action : 0); p.input = { ...raw, mag: Math.min(this.pace, raw.mag), pressed: raw.pressed & ok, held: raw.held & ok };
  }
  offer() { return this.action; }
  dispose(p: Play) { this.mode?.end?.(this); p.player.view!.model = 'player'; p.player.view!.tag = {}; p.player.view!.hidden = false; if (stages.get(p.save) === this) stages.delete(p.save); }
  // ------------------------------------------------------------- the sparrow
  private call() { const b = this.beat; if (b?.call) { b.call(this); return; } const q = b?.at?.(this), hush = typeof b?.quiet === 'function' ? b.quiet(this) : b?.quiet; this.p.sfx('sparrow', this.p.player.pos); if (!q || hush) { this.note(hush ? 'The sparrow tilts its head. This one is yours to find.' : 'The sparrow has nowhere it needs you to be.'); return; } this.route = this.nav?.path(this.p.player.pos, q) ?? []; this.route.push({ ...q, y: 0 }); this.lead = 90; }
  private flight() { if (this.lead <= 0) return; this.lead--; let d = (90 - this.lead) * 13 + 40, a: { x: number; z: number } = this.p.player.pos; for (const q of this.route) { const L = Math.hypot(q.x - a.x, q.z - a.z); if (d < L) { this.p.fx('sparkle', { x: a.x + ((q.x - a.x) * d) / L, y: this.p.player.pos.y + 34 + Math.sin(this.lead * 0.4) * 5, z: a.z + ((q.z - a.z) * d) / L }, { scale: 0.7, color: '#ffe0a0' }); return; } d -= L; a = q; } }
}
/** Give every beat of every chapter in this scene its own way in. */
export function entrances(b: SceneBuilder, scene: string, y: (x: number, z: number) => number = b.heightAt) { for (const c of CHAPTERS) for (const q of c?.beats ?? []) if (q.scene === scene) b.spawn(q.id, q.from[0], y(q.from[0], q.from[1]), q.from[1], q.from[2]); }

// ---------------------------------------------------------------- speech
export interface Who { name: string; face: string }
export const say = (w: Who, pa: string, text: string, mood?: Mood, more: Partial<Line> = {}): Line => ({ who: w.name, face: w.face, pa, text, mood, ...more });
export const tell = (pa: string, text: string, more: Partial<Line> = {}): Line => ({ pa, text, ...more });
export const opt = (pa: string, label: string, run?: () => void, to?: Line[], shut?: string): Choice => ({ pa, label, do: run, to, shut });
export const facing = (a: { x: number; z: number }, b: { x: number; z: number }) => yawTo(a as Vec3, b as Vec3);
