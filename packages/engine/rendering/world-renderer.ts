import { PUMP_ACTION, PUMP_PERIOD } from '@world/karwal/pump';
import { CUT_BANK, DIG_PERIOD } from '@world/papa/irrigation';
import { Cabin } from './cabin';
import { crossing, inAlbum } from './crossing';
import * as THREE from 'three';
import type { Game } from '@gameplay/game';
import type { Stage } from '@gameplay/papa/stage';
import type { GameEvent } from '@engine/core/events';
import type { Vec3 } from '@engine/core/math';
import { LaneCamera } from './lane-camera';
import { Conversation, enterPit, passingDoor } from './conversation';
import { Assets } from './assets';
import { Atmosphere, LightPool } from './environment';
import { FoliageKit } from './foliage';
import { Particles } from './fx';
import { Grass } from './grass';
import { look } from './look';
import { Post } from './post';
import type { Quality } from './quality';
import { ActorViews } from './views';
import { MaterialLib, WorldMesh } from './world-mesh';
import { SceneWarmup } from './warmup';

/** Presentation root. Reads the simulation, never writes to it. */
export class WorldRenderer {
  readonly direction: Conversation;
  private lane = new LaneCamera();
  private cabin?: Cabin;
  readonly views: ActorViews; readonly particles = new Particles(); private lib: MaterialLib; private kit: FoliageKit; private world: WorldMesh | null = null; private air: Atmosphere | null = null; private grass: Grass | null = null; private lights: LightPool | null = null; private post: Post | null = null; private overlay = new THREE.Group(); private version = -1; private actorsRoot = new THREE.Group(); private size = new THREE.Vector2();
  /** False while a scene's models are still arriving; the app keeps the curtain down. */ warmup = new SceneWarmup(); get ready() { return this.warmup.phase === 'ready'; } private time = 0; private focus = new THREE.Vector3(); private fwd = new THREE.Vector3(); private frustum = new THREE.Frustum(); private pm = new THREE.Matrix4(); private emberT = 0; private moteT = 0; info = { calls: 0, triangles: 0 }; private shown: Game | null = null; private menu = false;
  // The campaign populates the stage on its first simulation tick. Give it
  // that tick behind the curtain, before starting the three warm-up frames.
  private openingStage: Stage | null = null;
  get canStep() { return this.ready || (!!this.openingStage && this.warmup.phase === 'frames'); }
  /** Optional camera that replaces the simulated one (menus). */ view: ((time: number) => { eye: Vec3; at: Vec3; fov: number; roll: number }) | null = null;
  constructor(readonly gl: THREE.WebGLRenderer, readonly scene: THREE.Scene, readonly camera: THREE.PerspectiveCamera, readonly assets: Assets, public quality: Quality) {
    this.direction = new Conversation(assets);
    this.lib = new MaterialLib(assets); this.kit = new FoliageKit(assets); this.views = new ActorViews(assets, this.lib, this.kit, this.overlay); scene.add(this.views.group, this.overlay, this.particles.mesh, this.actorsRoot); gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFShadowMap; gl.info.autoReset = false; camera.near = 6; camera.far = 24000;
  }
  setQuality(q: Quality, g: Game) { this.quality = q; this.build(g, this.menu); }
  /** Called before a scene's meshes are replaced, so anything mounted on them can let go. */ onBuild: (() => void) | null = null;
  private build(g: Game, menu: boolean) {
    this.direction.clear(); this.lane.reset(); this.onBuild?.();
    this.cabin?.dispose();
    this.cabin = !menu && inAlbum(g) && g.sceneId==='k-cab'
      ? new Cabin(this.scene, this.assets, this.views) : undefined;
    const s = menu ? g.scene : crossing(g), q = this.quality, started = performance.now(); this.warmup.cancel(); this.moteT = 0; this.views.clear(); if (this.world) { this.scene.remove(this.world.group); this.world.dispose(); } if (this.grass) { this.scene.remove(this.grass.group); this.grass.dispose(); this.grass = null; } if (this.lights) this.scene.remove(this.lights.group); this.air?.dispose(this.scene); this.post?.dispose(); this.post = null;
    this.air = new Atmosphere(s.env, this.gl, { size: q.shadow, radius: q.shadowRadius }, q.post); this.air.attach(this.scene); this.world = new WorldMesh(s, this.assets, this.lib, this.kit, { far: q.plantFar, trees: q.treeFar }); this.scene.add(this.world.group); if (s.grass && q.grassFar > 0) { this.grass = new Grass(s, q.grassStep, q.grassFar); this.scene.add(this.grass.group); }
    const day = s.env.sky === 'day' || s.env.sky === 'gold'; this.lights = new LightPool(s.lights, day ? 2 : q.lights, day ? 0.5 : 1); this.scene.add(this.lights.group); this.gl.toneMappingExposure = look.uExposure.value = s.env.exposure; look.uHdr.value = q.post ? 1 : 0; this.gl.toneMapping = q.post ? THREE.NoToneMapping : THREE.ACESFilmicToneMapping; if (q.post) this.post = new Post(this.gl, this.scene, this.camera, q, s.indoor); this.shown = g; this.version = g.sceneVersion; this.menu = menu;
    // The title is a view, not a playable scene. Draw its static world first;
    // the same actors arrive after the first frames. Real gameplay must still
    // wait for every required model, so no invisible NPCs/colliders are accepted.
    const stage = menu ? null : g.actors.find(a => a.type === 'stage') as Stage | null;
    this.openingStage = stage && !stage.ready ? stage : null;
    const required = [this.world.ready] as Promise<unknown>[];
    if (!menu) required.push(this.views.preload(g.actors.all() as never, g.save.hero, s.preload ?? [], inAlbum(g)));
    this.warmup.begin(required, started);
  }
  handle(events: GameEvent[]) { for (const e of events) if (e.t === 'fx') this.particles.emit(e.id, e.pos, e); }
  /** Draw one frame at interpolation `alpha`. */
  render(g: Game, alpha: number, dt: number, pending: { x: number; y: number }, menu = false) {
    if (this.shown !== g || this.version !== g.sceneVersion || this.menu !== menu) this.build(g, menu);
    const phase = this.warmup.poll();
    if (phase === 'assets' || phase === 'failed') return;
    if (this.openingStage) {
      if (!this.openingStage.ready) return;
      this.openingStage = null;
      this.warmup.begin([this.views.preload(g.actors.all() as never, g.save.hero, g.scene.preload ?? [], inAlbum(g))]);
      return;
    }
    this.time += dt; look.uTime.value = this.time;
    const campaign = !menu && !this.view && inAlbum(g);
    const cam = this.camera;
    const cab = this.cabin?.frame(g,cam.aspect,alpha,dt,campaign);
    const inside = this.cabin?.group.visible;
    const directed = cab ?? (campaign ? this.direction.frame(g,cam.aspect,alpha,this.views.lift) : null);
    const base = directed ?? this.view?.(this.time) ?? g.camera.view(alpha, pending as never, this.time);
    const bout=campaign && g.panel?.kind==='bout'
      ? {player:g.player.id, foe:g.panel.foe, fair:g.sceneId.startsWith('k-mela')} : undefined;
    const following = campaign && !directed && !bout && 'dist' in base;
    if (!following) this.lane.reset();
    const c = !campaign || directed ? base : bout?.fair
      ? enterPit(base,cam.aspect) : passingDoor(g,following ? this.lane.frame(g,base,cam.aspect,dt) : base,alpha,cam.aspect);
    cam.position.set(c.eye.x, c.eye.y, c.eye.z); cam.up.set(Math.sin(c.roll), Math.cos(c.roll), 0); cam.lookAt(c.at.x, c.at.y, c.at.z); const fov = c.fov * (!directed && cam.aspect < 1 ? 1.35 : 1); if (Math.abs(cam.fov - fov) > 0.01) { cam.fov = fov; } cam.updateProjectionMatrix(); cam.updateMatrixWorld(); this.frustum.setFromProjectionMatrix(this.pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    const p = g.player; this.focus.set(p.prevPos.x + (p.pos.x - p.prevPos.x) * alpha, p.prevPos.y + (p.pos.y - p.prevPos.y) * alpha, p.prevPos.z + (p.pos.z - p.prevPos.z) * alpha); this.fwd.set(c.at.x - c.eye.x, 0, c.at.z - c.eye.z).normalize(); const away = !directed && (g.camera.inShot || !!this.view), near = away ? this.fwd.clone().multiplyScalar(260).add(cam.position) : this.focus; look.uFocus.value.copy(this.focus);
    if (campaign && (g.sceneId==='k-leave' || g.sceneId==='k-leave-eve')) {
      const start=g.sceneId==='k-leave'?7:18;
      this.air!.setWinterSun(Math.max(start,g.save.papa?.n.clock??start));
    }
    this.air!.follow(away ? near.setY(this.focus.y) : this.focus, this.fwd); this.lights!.update(near, dt, this.time); this.world!.update(cam.position,this.frustum,this.fwd,campaign && g.panel?.kind==='roof'); const left = this.grass?.update(near, this.focus, this.ready ? 1 : 12) ?? 0;
    if (inside) this.cabin!.illuminate(this.lights!.lights);
    // Delay cast requests only in menus, until the first static frames have
    // actually been submitted. In play, the existing mandatory gate above
    // remains unchanged and sync starts as soon as its models are ready.
    if (!menu || this.ready) this.views.sync(g.actors.all() as never, { campaign, paving:g.scene.paving, cabin: !!inside, bout,
      yard:campaign && g.sceneId==='k-then',
      pumpMark:campaign && g.sceneId==='k-then' && g.panel?.kind==='beat' && g.panel.label===PUMP_ACTION
        ? g.panel.mark+(alpha-1)/PUMP_PERIOD : undefined,
      digMark:campaign && g.sceneId==='k-then' && g.panel?.kind==='beat' && g.panel.label===CUT_BANK
        ? g.panel.mark+(alpha-1)/DIG_PERIOD : undefined,
      mala:campaign && g.sceneId==='k-mela-eve' && g.save.papa?.bits.includes('mela:won'),
      pain:g.panel?.kind==='carry' ? g.panel.pain : undefined, lohri: campaign && g.sceneId==='k-lohri', room: g.sceneId==='k-room' && campaign, cook: g.panel?.kind==='cook' ? g.panel : undefined, parts: campaign ? this.direction.parts : undefined, tick: g.tick, alpha, dt, time: this.time, hero: g.save.hero, particles: this.particles, eye: cam.position, frustum: this.frustum }); this.emberT += dt; if (this.emberT > 0.12) { this.emberT = 0; for (const l of g.scene.lights) if (l.flicker && l.flicker > 0.15 && Math.hypot(l.x - cam.position.x, l.z - cam.position.z) < 900 && Math.random() < 0.5) this.particles.emit('ember', { x: l.x, y: l.y - 8, z: l.z }, { color: l.color }); }
    if (this.ready && !away && !g.scene.indoor && g.scene.grass && (this.moteT += dt) >= 0.5) {
      this.moteT %= 0.5;
      const x = this.focus.x + (Math.random() - 0.5) * 360, z = this.focus.z + (Math.random() - 0.5) * 360;
      this.particles.emit('mote', { x, y: g.scene.height(x, z) + 25 + Math.random() * 85, z }, g.scene.env.sky === 'dusk' ? { color: '#ffc574' } : {});
    }
    this.particles.update(dt);
    const tone = this.post ? THREE.NoToneMapping : THREE.ACESFilmicToneMapping; if (this.gl.toneMapping !== tone) this.gl.toneMapping = tone; this.gl.info.reset(); if (this.post) this.post.render(dt); else this.gl.render(this.scene, cam); this.info.calls = this.gl.info.render.calls; this.info.triangles = this.gl.info.render.triangles; this.warmup.drawn(left);
  }
  resize(w: number, h: number) { this.gl.getDrawingBufferSize(this.size); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); this.post?.setSize(w, h); }
  /** Screen position (0–1) of a world point, or null when behind the camera. */
  project(p: Vec3): { x: number; y: number; d: number } | null { const v = P.set(p.x, p.y, p.z).project(this.camera); if (v.z > 1) return null; return { x: v.x * 0.5 + 0.5, y: 0.5 - v.y * 0.5, d: this.camera.position.distanceTo(P.set(p.x, p.y, p.z)) }; }
  dispose() {
    this.warmup.cancel(); this.openingStage = null;
    this.direction.clear(); this.lane.reset(); this.onBuild?.(); // Take off the painted layer while its meshes and their handlers are still available.
    this.onBuild = null;
    this.cabin?.dispose(); this.cabin = undefined;
    this.views.clear();
    this.world?.dispose();
    this.grass?.dispose();
    this.air?.dispose(this.scene);
    this.post?.dispose();
    this.particles.mesh.geometry.dispose();
    (this.particles.mesh.material as THREE.Material).dispose();
    for (const root of [this.views.group, this.overlay, this.particles.mesh, this.actorsRoot, this.world?.group, this.grass?.group, this.lights?.group]) root?.removeFromParent();
  }
}
const P = new THREE.Vector3();
