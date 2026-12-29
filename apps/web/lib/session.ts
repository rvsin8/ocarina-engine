import { FOLLOW_KEYS } from '@engine/camera/camera';
import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import type { Actor } from '@engine/core/actor';
import { Cat } from '@engine/core/actor';
import { AudioEngine } from '@engine/audio/audio';
import { DeviceInput } from '@engine/input/devices';
import { Btn, InputLatch, makeInput, neutralInput } from '@engine/input/input';
import { Assets } from '@engine/rendering/assets';
import { Coverage, type Sitter, type Take } from '@engine/rendering/coverage';
import { AutoQuality, QUALITY, QualityId } from '@engine/rendering/quality';
import { WorldRenderer } from '@engine/rendering/world-renderer';
import { Game } from '@gameplay/game';
import { Inventory, MemoryStore, SaveData, SaveStore, newCampaign, newSave } from '@gameplay/inventory/save';
import { CHAPTERS, beatOf, mend, type Stage } from '@gameplay/papa/stage';
import { Riding } from '@gameplay/papa/modes';
import { Teacher } from './teach';
import { eatSnack } from '@gameplay/interactions/items';
import { objective } from '@gameplay/quest';
import { SCENES } from '@world/scenes';
import { AKHARA } from '@world/papa/common';
import { photo } from './memories';
import { Hud, Settings, loadSettings, saveSettings, useUI } from './store';

export const SLOTS = 3;
const ui = () => useUI.getState();
function storage(): SaveStore {
  // A full store can still hold readable journeys. Never hide them behind an empty fallback.
  try { localStorage.getItem('ocarina-engine/save/recent'); return new SaveStore(localStorage); }
  catch { return new SaveStore(new MemoryStore(), true); }
}

/** Joins simulation, renderer, sound and devices. React shows the menus; this class runs the game. */
const QUIET: never[] = []; const OFF = (q: URLSearchParams) => new Set((q.get('off') ?? '').split(',').filter(Boolean));
export class Session {
  game!: Game; world: WorldRenderer | null = null; readonly audio = new AudioEngine(); readonly latch = new InputLatch(); /** Thumbs. Kept apart from keys and pads so neither can cancel the other. */ readonly touch = new InputLatch(); private photo: string | null = null; input: DeviceInput | null = null; readonly store = storage(); assets!: Assets;
  /** Per-frame DOM work (reticle, labels) that would be wasteful as React state. */ readonly hooks = new Set<(s: Session) => void>(); curtain: HTMLElement | null = null;
  /** Free camera for screenshots and debugging. */ shot: WorldRenderer['view'] = null;
  fps = 60; frameMs = 16; worst = 16; private autoQuality = new AutoQuality(); private alpha = 1; private toastId = 0; private veil = 1; private canvas: HTMLCanvasElement | null = null; private wasLocked = false; private off: (() => void)[] = []; private hudKey = ''; private sceneSeen = ''; private frames = 0;
  /** For review tools: the running story, so a script can read where it is without a second copy of the game. */ readonly story = { CHAPTERS, beatOf };
  readonly query = new URLSearchParams(typeof location === 'undefined' ? '' : location.search || location.hash.slice(1));

  static async create(): Promise<Session> { await RAPIER.init(); return new Session(); }
  private constructor() {
    this.store.onProblem = (problem) => {
      if (ui().screen === 'play') this.toast(problem === 'backup' ? this.saveLabel : 'Could not save',
        problem === 'backup' ? 'Check free space for the backup.' : this.saveError);
    };
    const s = loadSettings(); ui().set({ settings: s }); this.audio.vol.music = s.music; this.audio.vol.sfx = s.sfx; this.demo(); }

  /** Drop the previous physics world and any deferred notes with its journey. */
  private clearGame() {
    this.game?.col.dispose();
    this.photo = null;
    this.whistled = false;
    this.input?.release();
    for (const id of this.pending) window.clearTimeout(id);
    this.pending.clear();
  }
  private demo() { this.clearGame(); const s = newCampaign(); s.papa!.ch = 9; s.spawn = 'after'; this.game = new Game(SCENES, mend(s, SCENES)); }
  attach(gl: THREE.WebGLRenderer, scene: THREE.Scene, cam: THREE.PerspectiveCamera) {
    const q = this.pickQuality(); this.assets = new Assets(process.env.NEXT_PUBLIC_BASE ?? '.', gl.capabilities.getMaxAnisotropy()); this.world = new WorldRenderer(gl, scene, cam, this.assets, QUALITY[q]); this.world.onBuild = () => { this.art?.dispose(); this.art = null; this.artFor = ''; }; ui().set({ quality: q }); this.canvas = gl.domElement;
    this.input = new DeviceInput(this.latch, gl.domElement, { mouseSensitivity: 1, invertY: false, padLook: 1.4 }, () => ui().screen === 'play'); this.applySettings();
    const on = (t: EventTarget, k: string, f: (e: Event) => void) => { t.addEventListener(k, f); this.off.push(() => t.removeEventListener(k, f)); };
    on(document, 'pointerlockchange', () => { const l = document.pointerLockElement === this.canvas; if (this.wasLocked && !l && ui().screen === 'play') this.pause(); this.wasLocked = l; });
    on(window, 'keydown', (e) => { const k = (e as KeyboardEvent).code; if (e.defaultPrevented || document.querySelector('dialog[open]')) return;
      if (k === 'F3' || k === 'Backquote') { e.preventDefault(); ui().set({ debug: !ui().debug }); } if (k === 'Tab' && ui().screen === 'pause') return; /* in the menu, Tab is for moving between its lines */ if ((k === 'Escape' || k === 'KeyP' || k === 'Tab') && ['play', 'pause'].includes(ui().screen)) { e.preventDefault(); if (ui().screen === 'play') this.pause(); else if (!(e as KeyboardEvent).repeat) this.resume(); } });
    for (const k of ['pointerdown', 'keydown']) on(window, k, () => this.audio.unlock()); on(document, 'visibilitychange', () => { this.audio.suspend(document.hidden); if (document.hidden && ui().screen === 'play') { this.game.saveQuiet(); this.pause(); } }); on(window, 'pagehide', () => { if (['play', 'pause'].includes(ui().screen)) this.game.saveQuiet(); });
    const at = this.query.get('papa'); /* ?papa=chapter.beat&bits=a,b opens the story at a beat, for review and tests */ if (at) { const [ch, beat] = at.split('.').map(Number), s = newCampaign(); s.papa!.ch = ch || 1; s.papa!.beat = beat || 0; s.papa!.bits.push(...(this.query.get('bits') ?? '').split(',').filter(Boolean)); s.papa!.album.push(...(this.query.get('album') ?? '').split(',').filter(Boolean)); this.start(mend(s, SCENES), 0, false); if (this.query.has('debug')) (window as unknown as { game: Session }).game = this; return; }
    const sc = this.query.get('scene'); if (sc && SCENES[sc]) { const s = newSave(); s.scene = sc; s.spawn = this.query.get('spawn') ?? 'start'; if (this.query.has('won')) s.won = true; this.start(s, 0, false); } else ui().set({ screen: 'title' }); if (this.query.has('debug')) (window as unknown as { game: Session }).game = this;
  }
  private pickQuality(): QualityId { const f = this.query.get('q') as QualityId | null; if (f && Object.hasOwn(QUALITY, f)) return f; const s = ui().settings.quality; if (s !== 'auto' && Object.hasOwn(QUALITY, s)) return s; return 'low'; /* Auto earns richer graphics through measured gameplay. */ }

  // ------------------------------------------------------------ flow
  slots(): (SaveData | null)[] { return Array.from({ length: SLOTS }, (_, i) => this.store.read(i)); }
  /** Stand the hero in the square, where the journeys menu looks. */
  pose() { if (this.game.sceneId !== 'village') return; const p = this.game.player, at = { x: 150, y: 0, z: -330 }; if (Math.hypot(p.pos.x - at.x, p.pos.z - at.z) > 5) p.teleport({ ...at, y: this.game.scene.height(at.x, at.z) + 2 }, Math.PI * 0.94); }
  start(save: SaveData, slot: number, persist = true) { this.clearGame(); this.teacher = new Teacher(); this.game = new Game(SCENES, mend(save, SCENES), persist ? this.store : null, slot); const empty = this.store.state(slot) === 'empty', written = persist && this.game.saveQuiet(); this.veil = 1; this.applySettings(); this.latch.clear(); this.touch.clear(); this.hudKey = ''; this.pushHud(); ui().set({ screen: 'play', slot, toasts: [], talk: null, banner: null }); this.sceneSeen = '';
    if (this.curtain) { this.curtain.style.opacity = '1'; this.curtain.dataset.wait = 'true'; }
    if (empty && written && !this.store.sessionOnly) photo.clear(slot);
    photo.open(slot, persist && !this.store.sessionOnly ? save.papa?.album ?? [] : []);
    if (persist && !written) this.toast('Could not save', this.saveError);
    if (written && this.store.problem === 'backup') this.toast(this.saveLabel, 'Check free space for the backup.');
  }
  pause() { if (this.game.phase !== 'play' || ui().screen !== 'play') return; this.game.paused = true; this.input?.release(); if (document.pointerLockElement) document.exitPointerLock(); this.wasLocked = false; ui().set({ screen: 'pause' }); this.audio.play('ui.ok'); }
  resume() { this.game.paused = false; this.latch.clear(); ui().set({ screen: 'play' }); this.audio.play('ui.move'); this.capture(); }
  /** One press of the main button, from a tap on what is being said. */ press() { this.touch.setButton(Btn.Action, true); this.touch.setButton(Btn.Action, false); }
  choose(i: number) { const d = this.game.dialogue; if (!d.complete || !d.line?.choices) { this.press(); return; } d.pick(i); this.press(); }
  private hands() { const a = this.latch.consume(), b = this.touch.consume(); if (!b.mag && !b.held && !b.pressed && !b.released && !b.lookX && !b.lookY) return a; const f = makeInput(b.mag ? b.x : a.x, b.mag ? b.y : a.y); return { ...f, held: a.held | b.held, pressed: a.pressed | b.pressed, released: a.released | b.released, lookX: a.lookX + b.lookX, lookY: a.lookY + b.lookY }; }
  private wantsTouch() { const t = ui().settings.touch; return t === 'on' || (t === 'auto' && typeof matchMedia !== 'undefined' && matchMedia('(any-pointer: coarse)').matches && !matchMedia('(pointer: fine)').matches); }
  capture() { if (ui().touch) return; try { void Promise.resolve(this.canvas?.requestPointerLock()).catch(() => {}); } catch { /* embedded page */ } }
  save() { return this.game.saveGame(); }
  get saveError() {
    return this.store.problem === 'changed' ? 'This journey changed in another tab.' : 'Check browser storage and free space.';
  }
  /** Preserve this playthrough without replacing the other tab's progress. */
  saveCopy(): string | null {
    const g = this.game;
    for (let i = 0; i < SLOTS; i++) {
      if (i === g.slot || this.store.read(i) || this.store.state(i) !== 'empty') continue;
      g.save.health = g.player.health;
      if (!this.store.write(i, g.save)) return this.saveError;
      if (!this.store.sessionOnly) photo.copy(g.slot, i);
      g.slot = i;
      ui().set({ slot: i });
      return null;
    }
    return 'No empty journey is available.';
  }
  retry() { this.game.respawn(); ui().set({ screen: 'play' }); this.capture(); }
  get saveLabel() { return this.store.sessionOnly ? 'Kept in this tab only' : this.store.problem === 'backup' ? 'Saved without a backup' : 'Saved'; }
  quit(discard = false): boolean {
    if (!discard && this.game.store && !this.game.saveQuiet()) return false;
    this.audio.place(QUIET); this.demo(); this.veil = 1; this.audio.music(null);
    ui().set({ screen: 'title', talk: null, toasts: [], banner: null });
    return true;
  }
  useSnack() { this.game.paused = false; const ok = eatSnack(this.game); this.game.paused = true; for (const e of this.game.events.drain()) if (e.t === 'sfx') this.audio.play(e.id); this.pushHud(); return ok; }
  equip() { Inventory.cycle(this.game.save); this.pushHud(); }
  setSettings(p: Partial<Settings>) { const s = { ...ui().settings, ...p }; ui().set({ settings: s }); saveSettings(s); this.applySettings(); if (p.quality) { this.autoQuality.reset(); this.setQuality(p.quality === 'auto' ? 'low' : p.quality); } }
  private setQuality(q: QualityId) { if (ui().quality === q) return; ui().set({ quality: q }); try { this.world?.setQuality(QUALITY[q], this.game); } catch (e) { ui().set({ screen: 'error', error: e instanceof Error ? e.message : String(e) }); } }
  private applySettings() { const s = ui().settings; if (this.query.get('q') === 'probe') this.game.loop.maxCatchUp = 2; /* scripted hands cannot steer four ticks per frame */ if (this.input) Object.assign(this.input.settings, { mouseSensitivity: s.sensitivity, invertY: s.invertY }); this.game.player.lock.mode = s.lockMode; this.game.camera.assist = s.assist; Object.assign(this.audio.vol, { music: s.music, sfx: s.sfx }); this.audio.apply(); ui().set({ touch: this.wantsTouch() }); if (typeof document !== 'undefined') document.documentElement.dataset.calm = String(s.calm); }
  /** Keep what the lens was pointed at. Read straight after drawing, while the frame is still there. */
  private develop() { const id = this.photo!, c = this.canvas; this.photo = null; if (!c || !this.game.store) return; try { const o = document.createElement('canvas'), x = o.getContext('2d')!; o.width = 600; o.height = 400; const s = Math.max(600 / c.width, 400 / c.height), w = c.width * s, h = c.height * s; x.drawImage(c, (600 - w) / 2, (400 - h) / 2, w, h); photo.put(ui().slot, id, o.toDataURL('image/webp', 0.82), !this.store.sessionOnly && this.store.state(this.game.slot) === 'ready' && this.store.unchanged(this.game.slot)); } catch { /* the staged print is used instead */ } }
  private pending = new Set<number>();
  private later(task: () => void, delay: number) {
    const id = window.setTimeout(() => { this.pending.delete(id); task(); }, delay);
    this.pending.add(id);
  }
  toast(text: string, sub?: string, icon?: string) { if (['memory', 'card', 'end'].includes(this.game.panel?.kind ?? '')) { this.later(() => this.toast(text, sub, icon), 400); return; } /* a note waits its turn behind a picture */ if (ui().toasts.some((t) => t.text === text && t.sub === sub)) return; const id = ++this.toastId; ui().set({ toasts: [...ui().toasts.slice(-2), { id, text, sub, icon }] }); this.later(() => ui().set({ toasts: ui().toasts.filter((t) => t.id !== id) }), 4200); }

  // ------------------------------------------------------------ art
  private art: { update(t: number): void; dispose(): void } | null = null; private artFor = ''; private artBusy = false; private artTime = 0;
  /** The painterly layer goes on once a scene is really drawn, and comes off before the next one is built. */
  private paint(dt: number) {
    const w = this.world!, g = this.game, q = ui().quality, menu = ui().screen === 'title' || ui().screen === 'slots', key = `${g.sceneId}:${g.sceneVersion}:${q}:${menu}`; this.artTime += dt; if (this.artFor === key || !w.ready || this.artBusy) { this.art?.update(this.artTime); return; }
    if (q === 'probe' || this.query.has('plain') || !(g.sceneId.startsWith('k-') || ['village', 'field'].includes(g.sceneId))) { this.artFor = key; return; } this.artBusy = true; const level = q === 'low' ? 'low' : 'high';
    void (g.sceneId.startsWith('k-') ? import('../../../packages/papa-art/karwal.js').then((m) => m.mountKarwal) : import('../../../packages/papa-art/art.js').then((m) => m.mountArt)).then((mount) => { this.artBusy = false; if (this.world !== w || this.game !== g || !w.ready || key !== `${g.sceneId}:${g.sceneVersion}:${ui().quality}:${menu}`) return; this.art?.dispose(); this.art = null; this.artFor = key; this.art = mount(w, g, level, null, OFF(this.query)); }).catch((e: unknown) => { this.artBusy = false; this.artFor = key; console.warn('The scene keeps its plain finish', e); });
  }
  // ------------------------------------------------------------ conversations
  private readonly coverage = new Coverage();
  /** The picture while two people talk in Karwal. Null leaves the player's own camera in place: nobody to look at, or no clear view of them. */
  private film(dt: number): Take | null {
    const g = this.game, w = this.world!, l = g.dialogue.line, stage = g.sceneId.startsWith('k-') ? (g.actors.find((a) => a.type === 'stage') as Stage | null) : null;
    if (!l || !stage || !w.ready || stage.mode || this.query.has('nofilm')) { this.coverage.reset(); return null; }
    const me = g.player as unknown as Actor, cast = [me, ...Object.values(stage.folk)] as Actor[], sit = (a: Actor | null | undefined): Sitter | null => { const eyes = a && !a.view?.hidden ? w.views.eyes(a.id) : null; return eyes ? { id: a!.id, eyes, yaw: g.dialogue.speaker && (a === me || a === g.dialogue.speaker) ? Math.atan2((a === me ? g.dialogue.speaker : me).pos.x - a!.pos.x, (a === me ? g.dialogue.speaker : me).pos.z - a!.pos.z) : a!.yaw } : null; };
    const said = cast.filter((a) => a.view?.model === 'cast/' + l.face && !a.view.hidden).sort((a, b) => Math.hypot(a.pos.x - me.pos.x, a.pos.z - me.pos.z) - Math.hypot(b.pos.x - me.pos.x, b.pos.z - me.pos.z)), speaker = sit(said.includes(me) ? me : said[0]) ?? /* a voice on the telephone: stay on the one who hears it */ (l.face && g.scene.indoor ? sit(me) : null); if (!speaker || !l.face) return null;
    const near = cast.filter((a) => a.id !== speaker.id && Math.hypot(a.pos.x - me.pos.x, a.pos.z - me.pos.z) < 420).map(sit).filter((q): q is Sitter => !!q), to = speaker.id === me.id ? g.dialogue.speaker?.id : me.id; const d = (q: Sitter) => Math.hypot(q.eyes.x - speaker.eyes.x, q.eyes.z - speaker.eyes.z);
    const other = g.dialogue.faces.filter((f) => f !== l.face).flatMap((f) => cast.filter((a) => a.view?.model === 'cast/' + f).map((a) => a.id)); const listener = near.find((q) => q.id === to) ?? near.find((q) => other.includes(q.id)) ?? near.filter((q) => d(q) < 260).sort((a, b) => d(a) - d(b))[0] ?? null; if (listener && d(listener) > 420) return null;
    const bulk = [...g.actors.all()].filter((a) => !!a.view?.model.startsWith('creature/') && !a.view.hidden).map((a) => ({ x: a.pos.x, y: a.pos.y + 62, z: a.pos.z, r: 46 })); for (const [k, q] of g.scene.repeats ?? []) if (/motorcycle|tractor|buffalo|^cot|toka/.test(k)) for (const i of q.list) if (Math.hypot(i.x - speaker.eyes.x, i.z - speaker.eyes.z) < 260) bulk.push({ x: i.x, y: i.y + (/tractor|buffalo$/.test(k) ? 62 : 38), z: i.z, r: /tractor|buffalo/.test(k) ? 58 : 38 });
    return this.coverage.frame({ speaker, listener, bulk, others: near.filter((q) => q !== listener), from: g.camera.view(this.alpha).eye, line: l, mood: l.mood, aspect: w.camera.aspect, calm: ui().settings.calm, ground: (x, z) => g.scene.height(x, z), blocked: (a, b) => g.col.ray(a, b, undefined, 'film')?.dist ?? Infinity }, dt);
  }
  // ------------------------------------------------------------ frame
  frame(dt: number) {
    const w = this.world, g = this.game; if (!w) return;
    const screen = ui().screen, live = screen === 'play', menu = screen === 'title' || screen === 'slots';
    // The painted cover is opaque. Finish scene warmup and the first fade, then let the GPU rest.
    // Menu input has its own listeners. Starting a journey resets the veil before the cover lifts.
    if (menu && w.ready && this.veil === 0 && this.artFor && !this.shot && !ui().debug) return;
    const real = dt; dt = Math.min(dt, 0.25); this.frames++; this.frameMs += (real * 1000 - this.frameMs) * 0.08; this.worst = Math.max(this.worst * 0.985, real * 1000); this.fps = 1000 / this.frameMs;
    this.input?.poll(dt); g.camera.calm = ui().settings.calm; g.camera.follow = this.input?.lastDevice === 'pad' ? 1 : FOLLOW_KEYS; if (w.canStep || !live) this.alpha = g.frame(dt, live ? () => { const i = this.hands(); if (i.pressed & Btn.Recenter) this.whistled = true; return i; } : neutralInput); const talk = live && !menu ? this.film(dt) : null; w.view = this.shot ?? (menu ? this.menuShot : talk ? () => talk : null); w.near = talk ? 1 : 0; for (const e of g.events.drain()) this.event(e as never, menu, w);
    this.paint(dt); w.render(g, this.alpha, dt, live && w.ready ? { x: this.latch.pendingLook.x + this.touch.pendingLook.x, y: this.latch.pendingLook.y + this.touch.pendingLook.y } : { x: 0, y: 0 }, menu); if (this.photo) this.develop();
    if (w.warmup.phase === 'failed') { ui().set({ screen: 'error', error: w.warmup.error }); return; }
    const told = !!this.game.save.papa && !menu, status = told && w.warmup.phase === 'assets' ? `On the way. ${this.assets.loaded} of ${this.assets.pending}` : told && w.warmup.phase === 'frames' ? 'Nearly there.' : w.warmup.phase === 'assets' ? `Loading scene assets (${this.assets.loaded}/${this.assets.pending} requests settled)` : w.warmup.phase === 'frames' ? 'Preparing the first frames…' : menu && this.assets.loaded < this.assets.pending ? 'The village is gathering…' : '';
    if (ui().loadStatus !== status) ui().set({ loadStatus: status });
    const c = w.camera; if (live) { c.getWorldDirection(D); this.audio.place(this.game.scene.beds ?? QUIET); this.audio.listener(c.position, Math.atan2(D.x, D.z)); }
    const want = Math.max(g.fade, w.ready ? 0 : 1); this.veil = want >= 1 ? 1 : want > this.veil ? want : Math.max(want, this.veil - dt * 2.4); if (this.curtain) { this.curtain.style.opacity = this.veil.toFixed(3); this.curtain.dataset.wait = String(!w.ready); }
    if (live) { this.pushHud(); if (g.phase === 'dead') { this.latch.clear(); if (document.pointerLockElement) document.exitPointerLock(); this.wasLocked = false; ui().set({ screen: 'dead' }); } if (w.ready) this.adapt(real); if (this.sceneSeen !== g.sceneId && w.ready && g.phase !== 'fadeOut') { this.sceneSeen = g.sceneId; if (g.sceneId === 'gate-court' && g.save.papa?.ch === 3 && !g.save.papa.back) ui().set({ banner: { id: ++this.toastId, text: 'chapter:3' } }); else if (!g.sceneId.startsWith('k-')) ui().set({ banner: { id: ++this.toastId, text: g.scene.name } }); } }
    for (const h of this.hooks) h(this);
  }
  private event(e: { t: string; id: string; pos?: never; gain?: number; pitch?: number; text: string; sub?: string; icon?: string }, menu: boolean, w: WorldRenderer) {
    switch (e.t) {
      case 'fx': w.handle([e as never]); break; case 'sfx': if (!menu) this.audio.play(e.id, e.pos, e.gain, e.pitch); break;
      case 'music': this.audio.music(menu ? 'title' : e.id); this.audio.wet = this.game.scene.env.ambience === 'cave' ? 0.42 : 0.16; this.audio.apply(); this.audio.ambience(this.game.scene.env.ambience); break;
      case 'photo': this.photo = e.id; break;
      case 'toast': if (!menu) this.toast(e.text, e.sub, e.icon); break; case 'saved': if (this.frames > 60 && !menu && !this.game.sceneId.startsWith('k-')) this.toast(this.saveLabel, undefined, 'sun'); break; case 'victory': if (!menu) { if (document.pointerLockElement) { this.wasLocked = false; document.exitPointerLock(); } this.input?.release(); ui().set({ screen: 'victory' }); } break;
    }
  }
  private menuShot = (t: number) => {
    if (this.game.sceneId === 'k-lohri') { const q = AKHARA, a = 0.62 + Math.sin(t * 0.05) * (ui().settings.calm ? 0 : 0.10), port = (this.world?.camera.aspect ?? 1.7) < 1; return { eye: { x: q.x + Math.sin(a) * (port ? 420 : 300), y: q.y + (port ? 92 : 62), z: q.z + Math.cos(a) * (port ? 420 : 300) }, at: { x: q.x - Math.cos(a) * (port ? 0 : 88), y: q.y + (port ? 20 : 66), z: q.z + Math.sin(a) * (port ? 0 : 88) }, fov: port ? 44 : 40, roll: 0 }; }
    const p = this.game.player.pos; if (ui().screen === 'slots') { const y = this.game.player.yaw, wide = (this.world?.camera.aspect ?? 1.7) > 1.1, s = wide ? -36 : 0; const f = { x: Math.sin(y), z: Math.cos(y) }, r = { x: Math.cos(y), z: -Math.sin(y) }; return { eye: { x: p.x + f.x * 150 + r.x * (s - 14), y: p.y + (wide ? 52 : 66), z: p.z + f.z * 150 + r.z * (s - 14) }, at: { x: p.x + r.x * s, y: p.y + (wide ? 33 : 12), z: p.z + r.z * s }, fov: 34, roll: 0 }; }
    const a = -0.55 + Math.sin(t * 0.045) * 0.55, d = 760; return { eye: { x: Math.sin(a) * -d, y: 210 + Math.sin(t * 0.06) * 24, z: -Math.cos(a) * d * 1.05 }, at: { x: 0, y: 165, z: 120 }, fov: 46, roll: 0 };
  };
  /** Earn richer graphics only during responsive gameplay, and fall back if needed. */
  private adapt(dt: number) { if (ui().settings.quality !== 'auto' || this.query.has('q')) return; const next = this.autoQuality.sample(ui().quality, dt); if (next) this.setQuality(next); }
  private teacher = new Teacher(); private whistled = false;
  private lesson() {
    const g = this.game, q = g.save.papa!, st = g.actors.find((a) => a.type === 'stage') as Stage | null, b = beatOf(g.save), free = g.phase === 'play' && !g.dialogue.open && !g.panel && !!st?.ready && !st.mode && g.player.state !== 'scripted' && !g.camera.inShot, w = this.whistled; this.whistled = false;
    return this.teacher.see({ tick: g.tick, first: q.ch === 1 && q.beat <= 1, free, pos: g.player.pos, yaw: g.camera.cur.yaw, goal: st?.ready && !b?.quiet ? (b?.at?.(st) ?? null) : null, key: `${q.ch}.${q.beat}`, whistled: w });
  }
  private pushHud() {
    const g = this.game, story = !!g.save.papa && !g.save.papa.back && (g.sceneId.startsWith('k-') || g.sceneId.startsWith('gate-')), s = g.save, p = g.player, boss = g.actors.in(Cat.Boss)[0] as (Actor<never> & { hp?: number; maxHp?: number; awake?: boolean }) | undefined;
    const hud: Hud = { health: p.health, maxHealth: p.maxHealth, coins: s.coins, snacks: s.snacks, heartBits: s.heartBits, keys: s.keys.hollow ?? 0, bossKey: !!s.bossKey.hollow, item: s.equipped, items: s.items.join(), prompt: g.dialogue.open || g.cutscene ? '' : g.hint ?? p.prompt, story, panel: g.panel ? { ...g.panel } : null, riding: story && (g.actors.find((a) => a.type === 'stage') as Stage | null)?.mode instanceof Riding, armed: p.armed, objective: objective(s), scene: g.scene.name, teach: story ? this.lesson() : '', device: this.input?.lastDevice ?? 'kbm', boss: boss && boss.awake ? Math.max(0, (boss.hp ?? 0) / (boss.maxHp ?? 1)) : -1, cinematic: !!g.cutscene || g.camera.inShot };
    const k = JSON.stringify(hud); if (k !== this.hudKey) { this.hudKey = k; ui().set({ hud }); }
    const d = g.dialogue, l = d.line, t = ui().talk; if (!l) { if (t) ui().set({ talk: null }); } else { const shown = Math.floor(d.shown); if (!t || t.text !== l.text || t.shown !== shown || t.choice !== d.choice || t.done !== d.complete) ui().set({ talk: { who: l.who ?? '', text: l.text, shown, done: d.complete, pa: l.pa ?? '', face: l.face ?? '', choices: l.choices?.map((c) => ({ label: c.label, pa: c.pa ?? '', shut: c.shut ?? '' })) ?? [], choice: d.choice } }); }
  }
  dispose() { this.clearGame(); this.off.forEach((f) => f()); this.input?.dispose(); this.audio.dispose(); this.world?.dispose(); this.world = null; }
}
const D = new THREE.Vector3();
