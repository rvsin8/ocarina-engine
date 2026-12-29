import { ActorManager, Cat, Category } from '@engine/core/actor';
import { EventQueue } from '@engine/core/events';
import { FixedLoop } from '@engine/core/loop';
import { Vec3, clone } from '@engine/core/math';
import { Rng } from '@engine/core/rng';
import { CameraController } from '@engine/camera/camera';
import { Btn, InputFrame, neutralInput } from '@engine/input/input';
import { CollisionWorld } from '@engine/physics/collision-world';
import { HitSystem } from '@engine/physics/hit';
import type { SceneData } from '@world/scenes/builder';
import { loadCollision } from '@world/scenes/builder';
import type { Play } from './context';
import { Line, DialogueRunner } from './interactions/dialogue';
import { SaveData, SaveStore, newSave } from './inventory/save';
import { Player } from './player/player';
import { eatSnack, throwItem } from './interactions/items';

export type SceneBuild = (save: SaveData) => SceneData;
export type Phase = 'play' | 'fadeOut' | 'fadeIn' | 'dead' | 'won';
const FADE = 9;

/**
 * The simulation: owns every system and advances them in a fixed order. Contains no rendering, DOM or
 * timing code, so a test (or a server) can run a whole playthrough by calling `tick(input)`.
 */
export class Game implements Play {
  tick = 0; input: InputFrame = neutralInput(); col!: CollisionWorld; hits = new HitSystem(); events = new EventQueue(); rng = new Rng(1234);
  actors = new ActorManager<Play>(); player: Player; camera = new CameraController(); dialogue = new DialogueRunner(); temp = new Set<string>();
  sceneId = ''; scene!: SceneData; phase: Phase = 'play'; fade = 0; private fadeTicks = 0; private pending: { scene: string; spawn: string } | null = null;
  readonly loop: FixedLoop; private frameInput: () => InputFrame = neutralInput;
  /** Remaining frozen ticks after a heavy contact. */ private stop = 0;
  panel: import('./papa/panel').Panel | null = null; hint: string | null = null;
  paused = false; cutscene: { ticks: number; run: (g: Game, t: number) => boolean } | null = null;
  /** Bumped on every scene change so renderers know to rebuild. */ sceneVersion = 0;
  stats = { simMs: 0, simMax: 0 };

  constructor(readonly scenes: Record<string, SceneBuild>, public save: SaveData = newSave(), readonly store: SaveStore | null = null, readonly slot = 0) {
    this.player = new Player({ x: 0, y: 0, z: 0 });
    this.player.onItemThrow = throwItem;
    this.loop = new FixedLoop(() => this.step(this.frameInput()));
    this.load(save.scene, save.spawn);
  }

  // ---------------------------------------------------------------- scene flow
  private load(id: string, spawn: string) {
    const make = this.scenes[id]; if (!make) throw new Error(`unknown scene ${id}`);
    this.actors.clear(this); this.col?.dispose(); this.hits.clear(); this.temp.clear(); this.dialogue = new DialogueRunner(); this.cutscene = null; this.panel = null; this.hint = null;
    this.save.scene = id; this.save.spawn = spawn; this.sceneId = id;
    this.scene = make(this.save); this.col = new CollisionWorld(); loadCollision(this.scene, this.col); for (const q of this.scene.solids) { q.pos = []; q.idx = []; } // the physics world has its own copy now
    const s = this.scene.spawns[spawn] ?? Object.values(this.scene.spawns)[0];
    const f = this.col.floor(s.pos.x, s.pos.y + 40, s.pos.z);
    const at: Vec3 = { ...s.pos, y: f ? f.point.y : s.pos.y };
    this.player.indoor = this.scene.indoor; this.player.maxHealth = this.save.maxHealth; this.player.health = Math.max(4, Math.min(this.save.health, this.save.maxHealth));
    this.player.teleport(at, s.yaw); this.player.reset(); this.player.lastSafe = clone(at); this.player.lastSafeYaw = s.yaw;
    this.camera.roomScale = this.scene.indoor ? 0.92 : 1; this.camera.snapBehind(this.player.cameraSubject());
    this.actors.add(this.player);
    for (const make of this.scene.actors) { const a = make(this); for (const x of Array.isArray(a) ? a : [a]) this.actors.add(x); }
    this.sceneVersion++; this.events.push({ t: 'scene', id }); this.events.push({ t: 'music', id: this.scene.env.music });
  }
  goTo(scene: string, spawn = 'start') { if (this.pending || this.phase !== 'play') return; this.pending = { scene, spawn }; this.phase = 'fadeOut'; this.fadeTicks = 0; this.sfx('scene.leave'); }
  respawn() { this.save.health = this.save.maxHealth; this.pending = { scene: this.save.scene, spawn: this.save.spawn }; this.phase = 'fadeOut'; this.fadeTicks = FADE; }

  // ---------------------------------------------------------------- persistence
  flag(n: string) { return this.temp.has(n) || (this.save.flags[this.sceneId]?.includes(n) ?? false); }
  setFlag(n: string, on = true) { const l = (this.save.flags[this.sceneId] ??= []); const i = l.indexOf(n); if (on && i < 0) l.push(n); if (!on && i >= 0) l.splice(i, 1); }
  /** Record progress now; position is stored as the last scene entrance, as in the reference. */
  saveQuiet() { this.save.health = this.player.health; return this.store?.write(this.slot, this.save) ?? false; }
  saveGame(): boolean { this.save.health = this.player.health; const ok = this.store?.write(this.slot, this.save) ?? false; if (ok) this.events.push({ t: 'saved' }); return ok; }

  // ---------------------------------------------------------------- output
  music(id: string) { this.events.push({ t: 'music', id }); }
  sfx(id: string, pos?: Vec3, gain?: number, pitch?: number) { this.events.push({ t: 'sfx', id, pos: pos && clone(pos), gain, pitch }); }
  fx(id: string, pos: Vec3, o: { yaw?: number; scale?: number; color?: string } = {}) { this.events.push({ t: 'fx', id, pos: clone(pos), ...o }); }
  say(lines: Line[], done: (() => void) | null = null) { this.dialogue.start(lines, null, done); }

  // ---------------------------------------------------------------- time
  /** Advance by real time; returns the interpolation fraction for rendering. */
  frame(dt: number, input: () => InputFrame): number {
    if (this.paused) { this.loop.reset(); return 1; }
    this.frameInput = input; const t0 = performance.now(), n0 = this.loop.ticks, a = this.loop.advance(dt), n = this.loop.ticks - n0;
    if (n) { const ms = (performance.now() - t0) / n; this.stats.simMs += (ms - this.stats.simMs) * 0.05; this.stats.simMax = Math.max(this.stats.simMax * 0.995, ms); }
    return a;
  }
  /** One 1/20 s step. Order matters: contacts → freezes → actors → camera. */
  step(input: InputFrame) {
    this.input = input; this.tick++; this.save.ticks++;
    if (this.stop > 0) { this.stop--; this.hold(); return; }
    if (this.phase === 'fadeOut') { this.fade = Math.min(1, ++this.fadeTicks / FADE); this.hold(); if (this.fade >= 1 && this.pending) { const n = this.pending; this.pending = null; this.save.health = this.player.health > 0 ? this.player.health : this.save.maxHealth; this.load(n.scene, n.spawn); this.phase = 'fadeIn'; this.fadeTicks = FADE; if (this.sceneId !== 'lab') this.saveGame(); } return; }
    if (this.phase === 'fadeIn') { this.fade = --this.fadeTicks / FADE; if (this.fadeTicks <= 0) { this.fade = 0; this.phase = 'play'; } }

    this.hits.solve();
    const talking = this.dialogue.open, frozen: Category[] = talking || this.cutscene || this.player.state === 'itemget' ? [Cat.Player, Cat.Enemy, Cat.Boss, Cat.Projectile, Cat.Mover] : [];
    this.actors.frozen = new Set(frozen);
    const pending = this.hits; const old = { a: pending.attacks, h: pending.hurts, p: pending.pushes }; pending.clear(); void old;
    if (talking) { this.dialogue.tick(input, (id) => this.sfx(id)); }
    if (input.pressed & Btn.Snack && !talking && !this.cutscene && this.player.state !== 'dead') eatSnack(this);
    this.actors.update(this, this.player.pos);
    if (this.cutscene && !this.cutscene.run(this, this.cutscene.ticks++)) { this.cutscene = null; this.camera.clearShot(); this.camera.cut = false; }
    this.scene.onTick?.(this);
    for (const e of this.events.fresh()) if (e.t === 'hitstop') this.stop = Math.max(this.stop, e.ticks); else if (e.t === 'shake') this.camera.shake(e.power, e.ticks);
    this.camera.tick(this.subject(), this.col, input.lookX, input.lookY);
    if (this.player.state === 'dead' && this.phase === 'play' && this.player.stateTicks > 45) this.phase = 'dead';
  }
  /** Keep previous = current so interpolation shows a still frame. */
  private hold() { for (const a of this.actors.all()) { a.beginTick(); a.view?.animator?.prevPose.set(a.view.animator.pose); } this.player.prevLean = { ...this.player.lean }; this.camera.tick(this.subject(), this.col, this.input.lookX, this.input.lookY); }
  private subject() {
    const s = this.player.cameraSubject(), w = this.dialogue.speaker;
    if (w) { s.mode = 'talk'; s.target = { x: w.pos.x, y: w.pos.y + 54 * (w.view?.scale ?? 1), z: w.pos.z }; }
    return s;
  }
  /** Skip dialogue and cutscenes (tests). */
  static readonly Btn = Btn;
}
