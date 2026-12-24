import { Actor, Cat, Offer, makeView } from '@engine/core/actor';
import { MOVE_SCALE, Vec3, angleDelta, bin, clamp, clamp01, clone, deg, dist, distXZ, easeAngle, easeTo, fromYaw, lerp, offsetYaw, stepAsym, stepTo, turnTo, v3, wrapAngle, yawTo } from '@engine/core/math';
import { Animator } from '@engine/animation/animator';
import { BLADE_DIR, GRIP, HUMAN, SHIELD_ARM_MASK } from '@engine/animation/library/humanoid';
import { HUMANOID } from '@engine/animation/skeleton';
import { Pose, blendPose, bonePoint, newPose } from '@engine/animation/pose';
import { sampleClip } from '@engine/animation/clip';
import { Btn } from '@engine/input/input';
import { Layer, SurfaceHit } from '@engine/physics/collision-world';
import { HitResult, Hurt, Push } from '@engine/physics/hit';
import type { CameraMode, CameraSubject } from '@engine/camera/camera';
import type { Play } from '../context';
import { MOVES, MoveId, StickDir, SwordMove, chooseMove } from '../combat/attacks';
import { LockOn } from './targeting';
import { P, UNITS_PER_METRE as U, hillPenalty, stickToSpeed } from './constants';

export type PlayerState =
  | 'idle' | 'move' | 'brake' | 'strafe' | 'guard' | 'roll' | 'bonk' | 'jump' | 'fall' | 'land' | 'hop' | 'flip' | 'leap' | 'attack' | 'charge' | 'recoil'
  | 'hurt' | 'blown' | 'down' | 'getup' | 'dead' | 'ledgehop' | 'hang' | 'climbup' | 'ladder' | 'swim' | 'talk' | 'act' | 'itemget' | 'scripted' | 'push' | 'throw';

interface Ledge { height: number; top: Vec3; yaw: number; point: Vec3 }
/** Decides what a button press means; the first entry that accepts wins, so order is priority. */
type Handler = (p: Play) => boolean;

export class Player extends Actor<Play> {
  readonly type = 'player';
  readonly cat = Cat.Player;
  state: PlayerState = 'idle';
  stateTicks = 0;
  private act: (p: Play) => void = () => {};

  // Stick, relative to the world
  stickYaw = 0; stickMag = 0; dir: StickDir = 'none';
  /** Requested speed / heading this tick, before inertia. */
  wantSpeed = 0; wantYaw = 0;

  floor: SurfaceHit | null = null; wall: SurfaceHit | null = null; wallTicks = 0;
  ledge: Ledge | null = null;
  fallFrom = 0; waterDepth = 0; indoor = false;
  lastSafe: Vec3; lastSafeYaw = 0;
  shove: Push | null = null; private carry: Vec3 = v3();

  lock = new LockOn();
  health = 16; maxHealth = 16;
  /** > 0: cannot be touched. */ safe = 0;
  armed = false; canFight = true; shieldUp = false;
  private hurtBox: Hurt | null = null; private shieldBox: Hurt | null = null;

  move: SwordMove | null = null; moveId: MoveId | null = null; chain = 0; swing = 0; private chainTimer = 0; private buffer = 0; private attackHeld = 0;
  private struck = false;
  bladeTip: Vec3 = v3(); bladeBase: Vec3 = v3(); private prevTip: Vec3 = v3(); private prevBase: Vec3 = v3();
  bladeLive = false;
  phase = 0; private gait: Pose = newPose(HUMANOID); private gaitB: Pose = newPose(HUMANOID);
  lean = { pitch: 0, roll: 0 }; prevLean = { pitch: 0, roll: 0 };
  offer_: Offer | null = null;
  private climbFrom = v3(); private climbTo = v3(); private ladderWall: SurfaceHit | null = null; private ladderIdle = 0;
  private idleTicks = 0; private thrown = false;
  onItemThrow: ((p: Play) => boolean) | null = null;
  readonly anim: Animator;

  constructor(pos: Vec3, yaw = 0) {
    super(pos, yaw);
    this.anim = new Animator(HUMANOID, HUMAN.idle);
    this.view = makeView('player', { animator: this.anim, ch: { armed: 0, guard: 0, trail: 0, flash: 0 } });
    this.lastSafe = clone(pos); this.lastSafeYaw = yaw; this.always = true;
    this.enter('idle', this.aIdle);
  }

  // ------------------------------------------------------------------ helpers
  private enter(s: PlayerState, fn: (p: Play) => void) { this.state = s; this.stateTicks = 0; this.act = fn; }
  private play(name: string, o: Parameters<Animator['play']>[1] = {}) { this.anim.play(HUMAN[name], o); }
  private step(p: Play, foot = 0) { if (this.floor) { p.sfx('step.' + this.floor.surf.mat, this.pos, clamp(this.speed / 8, 0.25, 0.9), foot ? 1.05 : 0.97); if (this.speed > 4.5 && this.grounded) p.fx('dust', this.pos, { scale: 0.5 }); } }
  get hostileLock() { return !!this.lock.target?.focus?.hostile; }
  get lockYaw(): number | null { return this.lock.target ? yawTo(this.pos, this.lock.target.pos) : null; }
  get zAiming() { return !!this.lock.target || this.lock.parallel; }
  get busy() { return !['idle', 'move', 'brake', 'strafe', 'guard'].includes(this.state); }
  get airborne() { return !this.grounded; }
  get speedCap() { return this.indoor ? P.runCapIndoor : P.runCap; }
  get debug() { return `${this.state} v=${this.speed.toFixed(1)} vy=${this.vy.toFixed(1)}`; }

  // ------------------------------------------------------------------ tick
  update(p: Play) {
    this.prevLean.pitch = this.lean.pitch; this.prevLean.roll = this.lean.roll;
    this.stateTicks++;
    if (this.safe > 0) this.safe--;
    if (this.chainTimer > 0 && --this.chainTimer === 0) { this.chain = 0; this.moveId = null; }
    this.readStick(p);
    this.updateLock(p);
    this.receiveHits(p);
    this.offer_ = this.collectOffer(p);
    if (p.input.pressed & Btn.Attack) this.buffer = 5; else if (this.buffer > 0) this.buffer--;
    this.attackHeld = p.input.held & Btn.Attack ? this.attackHeld + 1 : 0;
    this.act.call(this, p);
    this.integrate(p);
    this.animate(p);
    this.registerVolumes(p);
    const c = this.view!.ch;
    c.armed = this.armed ? 1 : 0; c.guard = this.shieldUp ? 1 : 0; c.trail = this.bladeLive ? 1 : 0;
    c.flash = this.safe > 0 && this.state !== 'roll' && this.state !== 'hop' && this.state !== 'flip' ? 1 : 0;
  }
  /** Dialogue and cutscenes: keep breathing, stop acting. */
  frozen(p: Play) {
    this.prevLean = { ...this.lean };
    this.speed = stepTo(this.speed, 0, 2);
    if (!['talk', 'itemget', 'scripted', 'act', 'hang', 'ladder', 'swim', 'dead'].includes(this.state)) this.idle();
    if (this.state !== 'hang' && this.state !== 'ladder' && this.state !== 'swim') this.integrate(p);
    this.bladeLive = false; this.view!.ch.trail = 0;
    this.animate(p);
  }

  private readStick(p: Play) {
    const i = p.input;
    this.stickMag = i.mag;
    this.stickYaw = wrapAngle(p.camera.inputYaw + i.angle);
    this.dir = 'none';
    if (i.mag >= 30) {
      const q = Math.round(angleDelta(this.yaw, this.stickYaw) / (Math.PI / 2));
      this.dir = q === 0 ? 'fwd' : q === 1 ? 'left' : q === -1 ? 'right' : 'back';
    }
    const linear = this.zAiming || !this.grounded;
    let s = stickToSpeed(i.mag, linear);
    if (this.floor && this.grounded && s > 0) { const n = this.floor.normal; s -= hillPenalty(-(n.x * Math.sin(this.moveYaw) + n.z * Math.cos(this.moveYaw))); }
    this.wantSpeed = clamp(s, 0, this.speedCap);
    if (i.mag > 0) this.wantYaw = this.stickYaw;
  }
  private updateLock(p: Play) {
    const head = { x: this.pos.x, y: this.pos.y + 52, z: this.pos.z };
    const ev = this.lock.update(p.actors.all(), { from: this.pos, facing: this.yaw, visible: (q) => !p.col.ray(head, q, Layer.All, true) }, !!(p.input.pressed & Btn.Target), !!(p.input.held & Btn.Target));
    if (ev === 'on') { p.sfx(this.hostileLock ? 'lock.foe' : 'lock.friend'); if (this.hostileLock && this.canFight) this.armed = true; }
    if (ev === 'off') p.sfx('lock.off', undefined, 0.5);
    if (p.input.pressed & Btn.Target && !this.lock.target) p.camera.recentre(this.yaw);
    if (p.input.pressed & Btn.Recenter) { if (this.lock.target) { this.lock.release(); p.sfx('lock.off', undefined, 0.5); } p.camera.recentre(this.yaw); }
  }
  private collectOffer(p: Play): Offer | null {
    if (this.busy && this.state !== 'push') return null;
    let best: Offer | null = null;
    for (const a of p.actors.all()) if (a.offer && a.toPlayer < 200 && !a.dead) { const o = a.offer(p); if (o && (!best || o.priority > best.priority)) best = o; }
    return best;
  }
  /** Word shown beside the action button. */
  get prompt(): string {
    if (this.offer_) return this.offer_.label;
    switch (this.state) {
      case 'hang': return 'Drop'; case 'ladder': return 'Let go'; case 'idle': return this.hostileLock ? 'Leap' : this.armed ? 'Sheathe' : '';
      case 'move': case 'strafe': case 'guard': return this.zAiming && this.dir !== 'none' && this.dir !== 'fwd' ? (this.dir === 'back' ? 'Flip' : 'Hop') : this.hostileLock ? 'Leap' : this.ledge && this.ledge.height >= P.ledgeHop ? 'Climb' : 'Roll';
      case 'swim': return this.ledge ? 'Climb' : ''; default: return '';
    }
  }

  // ------------------------------------------------------------------ handlers
  private hOffer: Handler = (p) => { if (!(p.input.pressed & Btn.Action) || !this.offer_) return false; this.offer_.run(); return true; };
  private hLadder: Handler = (p) => {
    const w = this.wall;
    if (!w?.surf.climb || this.stickMag < 30 || Math.abs(angleDelta(Math.atan2(-w.normal.x, -w.normal.z), this.stickYaw)) > deg(50)) return false;
    this.startLadder(p, w); return true;
  };
  private hLedge: Handler = (p) => {
    const l = this.ledge;
    if (!l || this.stickMag < 30 || Math.abs(angleDelta(l.yaw, this.stickYaw)) > deg(45)) return false;
    const act = !!(p.input.pressed & Btn.Action);
    if (l.height < P.ledgeHop) { if (this.wallTicks < P.hopDelay && !act) return false; this.startLedgeHop(p, l); return true; }
    if (!act && this.wallTicks < P.climbDelay) return false;
    if (l.height < P.ledgeClimb) { this.startClimbUp(p, l, l.height < P.ledgeVault ? 'vault' : 'climbUp', false); return true; }
    // Too tall to mantle: spring for the edge.
    const top = l.height - P.hangArms;
    if (l.height > P.ledgeReach || !act) return false;
    this.play('jump', { morph: 3 }); this.grounded = false; this.speed = 1.2; this.moveYaw = this.yaw = l.yaw; this.vy = Math.sqrt(Math.max(8, 2 * Math.max(4, top + 8))); this.fallFrom = this.pos.y;
    this.enter('jump', this.aAir); p.sfx('voice.jump', this.pos); return true;
  };
  private hAttack: Handler = (p) => {
    if (!this.canFight || this.buffer === 0) return false;
    this.buffer = 0; this.armed = true;
    this.startMove(p, chooseMove(this.dir, this.zAiming, this.chain, this.moveId)); return true;
  };
  private hEvade: Handler = (p) => {
    if (!(p.input.pressed & Btn.Action)) return false;
    if (this.zAiming && this.dir !== 'none' && this.dir !== 'fwd') { this.startHop(p, this.dir); return true; }
    if (this.hostileLock && this.canFight) { this.startLeap(p, P.leapSpeed, P.leapVy); return true; }
    if (this.stickMag > 20 && (this.dir === 'fwd' || !this.zAiming) && this.speed > 1) { this.startRoll(p); return true; }
    if (this.armed && this.stickMag === 0 && !this.zAiming) { this.armed = false; p.sfx('sword.sheathe', this.pos); return true; }
    return false;
  };
  private hGuard: Handler = (p) => { if (!this.canFight || !(p.input.held & Btn.Guard)) return false; this.armed = true; if (this.state !== 'guard') { this.play('guard', { morph: 4 }); p.sfx('shield.up', this.pos, 0.5); this.enter('guard', this.aGuard); } return true; };
  private hItem: Handler = (p) => { if (!(p.input.pressed & Btn.Item) || !this.onItemThrow) return false; return this.onItemThrow(p); };
  private run(p: Play, list: Handler[]): boolean { for (const h of list) if (h(p)) return true; return false; }
  private get groundHandlers() { return [this.hOffer, this.hAttack, this.hLadder, this.hLedge, this.hEvade, this.hItem, this.hGuard]; }

  // ------------------------------------------------------------------ ground states
  idle() { if (this.state === 'idle') return; this.play(this.armed && this.zAiming ? 'ready' : 'idle', { morph: 7 }); this.enter('idle', this.aIdle); this.idleTicks = 0; }
  private aIdle(p: Play) {
    this.speed = stepAsym(this.speed, 0, 0, P.brake);
    if (this.lock.target) this.yaw = turnTo(this.yaw, this.lockYaw!, P.faceStepLock);
    if (this.run(p, this.groundHandlers)) return;
    const clip = this.armed && this.zAiming ? 'ready' : 'idle';
    if (this.anim.clip !== HUMAN[clip] && (this.anim.loop || this.anim.finished)) this.play(clip, { morph: 8 });
    if (clip === 'idle' && ++this.idleTicks % 170 === 150) this.play(p.rng.chance(0.6) ? 'idleLook' : 'idleStretch', { morph: 8 });
    if (this.wantSpeed > 0) this.enter(this.zAiming ? 'strafe' : 'move', this.zAiming ? this.aStrafe : this.aMove);
  }
  private aMove(p: Play) {
    if (this.run(p, this.groundHandlers)) return;
    if (this.zAiming) { this.enter('strafe', this.aStrafe); return; }
    const off = angleDelta(this.moveYaw, this.wantYaw);
    if (this.wantSpeed > 0 && Math.abs(off) > P.reverseAngle && this.speed > 0) {
      // Reversal: plant, kill momentum, and only then face the new way.
      this.speed = stepTo(this.speed, 0, P.brake); if (this.speed > 0) { this.state = 'brake'; return; }
      this.moveYaw = this.wantYaw; this.state = 'move';
    }
    this.state = 'move';
    if (this.wantSpeed === 0) { this.speed = stepAsym(this.speed, 0, 0, P.ease); if (this.speed === 0) this.idle(); return; }
    this.speed = stepAsym(this.speed, this.wantSpeed, P.accel, P.ease);
    this.moveYaw = this.speed <= P.accel ? this.wantYaw : turnTo(this.moveYaw, this.wantYaw, P.turnStep);
    this.yaw = turnTo(this.yaw, this.moveYaw, P.faceStep * (this.speed <= P.accel ? 3 : 1.35));
    this.pushCheck(p);
  }
  /** Movement while facing is owned by a target (or a parallel lock). */
  private aStrafe(p: Play) {
    if (this.run(p, this.groundHandlers)) return;
    if (!this.zAiming) { this.enter('move', this.aMove); this.moveYaw = this.speed > 1 ? this.moveYaw : this.yaw; return; }
    if (this.lock.target) this.yaw = turnTo(this.yaw, this.lockYaw!, P.faceStepLock);
    if (this.wantSpeed === 0) { this.speed = stepAsym(this.speed, 0, 0, P.brake / 3); if (this.speed === 0) { this.play(this.armed ? 'ready' : 'idle', { morph: 6 }); this.enter('idle', this.aIdle); } return; }
    // How far off facing the request is: 0 = straight ahead, 1 = directly behind.
    const t = Math.abs(angleDelta(this.yaw, this.wantYaw)) / Math.PI;
    let s = this.wantSpeed;
    if (t > 0.75) s *= 0.72; else if (t > 0.2) s *= this.hostileLock ? 0.86 : 0.8;
    this.speed = stepAsym(this.speed, s, this.hostileLock ? P.accel : P.ease, P.ease);
    this.moveYaw = this.speed < 1 ? this.wantYaw : easeAngle(this.moveYaw, this.wantYaw, 0.45, bin(9000));
  }
  private aGuard(p: Play) {
    this.speed = stepTo(this.speed, 0, P.brake);
    if (this.lock.target) this.yaw = turnTo(this.yaw, this.lockYaw!, P.faceStepLock);
    this.shieldUp = this.stateTicks >= 2;
    if (this.stateTicks > 6 && this.anim.clip !== HUMAN.guard && this.anim.finished) this.play('guard', { morph: 4 });
    if (this.hOffer(p)) { this.shieldUp = false; return; }
    if (this.buffer > 0) { this.buffer = 0; this.shieldUp = false; this.startMove(p, { move: 'thrust', lunge: false }); return; }
    if (p.input.pressed & Btn.Action && (this.dir !== 'none')) { this.shieldUp = false; if (this.zAiming || this.dir !== 'fwd') { if (this.hEvade(p)) return; this.startHop(p, this.dir === 'fwd' ? 'back' : this.dir); return; } this.startRoll(p); return; }
    if (!(p.input.held & Btn.Guard)) { this.shieldUp = false; this.idle(); return; }
    // The stick aims the shield instead of moving.
    if (!this.lock.target && this.stickMag > 20) this.yaw = turnTo(this.yaw, this.stickYaw, bin(1100));
  }
  private pushCheck(p: Play) {
    const w = this.wall;
    if (w?.mover && this.wallTicks > 5 && this.stickMag > 40 && (w.mover as { onPush?: (yaw: number, p: Play) => boolean }).onPush) {
      const yaw = Math.round(Math.atan2(-w.normal.x, -w.normal.z) / (Math.PI / 2)) * (Math.PI / 2);
      if (Math.abs(angleDelta(yaw, this.stickYaw)) < deg(35)) { this.play('push', { morph: 5 }); this.yaw = this.moveYaw = yaw; this.enter('push', this.aPush); }
    }
  }
  private aPush(p: Play) {
    const w = this.wall, m = w?.mover as unknown as { onPush?: (yaw: number, p: Play) => boolean } | null;
    this.speed = 0;
    if (!m?.onPush || this.stickMag < 30 || Math.abs(angleDelta(this.yaw, this.stickYaw)) > deg(50)) { this.idle(); return; }
    this.speed = 1.2; this.anim.speed = m.onPush(this.yaw, p) ? 1 : 0.25;
  }

  // ------------------------------------------------------------------ evasions
  private startRoll(p: Play) {
    this.play('roll', { speed: P.rollFps, morph: 2 }); this.moveYaw = this.yaw = this.stickMag > 20 ? this.stickYaw : this.yaw; this.enter('roll', this.aRoll); p.sfx('voice.roll', this.pos, 0.7); p.sfx('roll', this.pos);
  }
  private aRoll(p: Play) {
    const f = this.anim.frame;
    if (this.anim.crossed(P.rollSafeFrame)) this.safe = Math.max(this.safe, P.rollSafeTicks);
    if (f >= P.rollSwordFrame && this.buffer > 0 && this.canFight) { this.hAttack(p); return; }
    if (f >= P.rollEndFrame) { this.enter(this.zAiming ? 'strafe' : 'move', this.zAiming ? this.aStrafe : this.aMove); this.anim.startMorph(5); return; }
    const want = Math.max(P.rollMin, this.wantSpeed * P.rollBoost);
    this.speed = stepAsym(this.speed, want, P.accel, P.ease);
    if (this.stickMag > 20) this.moveYaw = this.yaw = turnTo(this.yaw, this.stickYaw, bin(900));
    const w = this.wall;
    if (w && this.speed >= P.bonkSpeed && Math.abs(angleDelta(this.moveYaw, Math.atan2(-w.normal.x, -w.normal.z))) < P.reverseAngle / 3) {
      this.speed = -this.speed * 0.8; this.play('hurt', { morph: 2 }); this.enter('bonk', this.aBonk);
      p.events.push({ t: 'shake', power: 5, ticks: 8 }); p.sfx('bonk', this.pos); p.fx('impact', offsetYaw(this.pos, this.moveYaw, 18, 34));
      (w.mover as unknown as { onBonk?: (p: Play) => void } | null)?.onBonk?.(p);
    } else if (this.stateTicks % 3 === 0) p.fx('dust', this.pos, { scale: 0.7 });
  }
  private aBonk(_p: Play) { this.speed = stepTo(this.speed, 0, 1); if (this.anim.finished) this.idle(); }
  private startHop(p: Play, d: StickDir) {
    const back = d === 'back';
    this.play(back ? 'backflip' : d === 'left' ? 'hopL' : 'hopR', { morph: 2, speed: back ? 1.15 : 1 });
    this.moveYaw = wrapAngle(this.yaw + (back ? Math.PI : d === 'left' ? Math.PI / 2 : -Math.PI / 2));
    this.vy = back ? P.flipVy : P.hopVy; this.speed = back ? P.flipSpeed : P.hopSpeed; this.grounded = false; this.fallFrom = this.pos.y; this.shieldUp = false; this.ledge = null;
    this.safe = Math.max(this.safe, back ? 8 : 5);
    this.enter(back ? 'flip' : 'hop', this.aHop); p.sfx('voice.hop', this.pos, 0.7); p.sfx('whoosh', this.pos, 0.5, 0.8);
  }
  private aHop(p: Play) {
    if (this.lock.target) this.yaw = turnTo(this.yaw, this.lockYaw!, P.faceStepLock / 2);
    if (this.buffer > 0 && this.canFight && this.state === 'hop' && this.vy < 1) { this.buffer = 0; this.startLeap(p, P.airSlashSpeed, P.airSlashVy); return; }
    if (this.grounded) { this.speed *= 0.35; this.land(p, 'ready'); }
  }
  private startLeap(p: Play, speed: number, vy: number) {
    this.armed = true; this.play('jumpSlash', { morph: 3 }); this.moveYaw = this.yaw; this.speed = speed; this.vy = vy; this.grounded = false; this.fallFrom = this.pos.y; this.swing = p.hits.newSwing(); this.struck = false; this.ledge = null;
    this.enter('leap', this.aLeap); p.sfx('voice.heavy', this.pos); p.sfx('sword.heavy', this.pos, 0.8);
  }
  private aLeap(p: Play) {
    if (this.lock.target) this.yaw = turnTo(this.yaw, this.lockYaw!, P.faceStep / 3);
    if (!this.grounded) return;
    if (this.stateTicks < 2) return;
    if (this.anim.clip !== HUMAN.jumpSlashLand) { this.play('jumpSlashLand', { morph: 1 }); this.speed = 0; p.events.push({ t: 'shake', power: 2.5, ticks: 5 }); p.sfx('land', this.pos); p.fx('dust', offsetYaw(this.pos, this.yaw, 30)); }
    if (this.anim.frame > 15 && (this.wantSpeed > 0 || this.buffer > 0) || this.anim.finished) { this.move = null; this.idle(); }
  }

  // ------------------------------------------------------------------ air
  private startFall(p: Play, jumped: boolean) {
    this.grounded = false; this.fallFrom = this.pos.y; this.shieldUp = false; this.ledge = null;
    if (jumped) { this.play('jump', { morph: 3 }); p.sfx('voice.jump', this.pos, 0.6); this.enter('jump', this.aAir); }
    else { this.play('fall', { morph: 6 }); this.enter('fall', this.aAir); }
  }
  private aAir(p: Play) {
    if (this.vy < 0 && this.fallFrom < this.pos.y) this.fallFrom = this.pos.y;
    if (this.state === 'jump' && this.anim.finished && this.vy < -2) { this.play('fall', { morph: 8 }); this.state = 'fall'; }
    const want = this.wantSpeed, off = Math.abs(angleDelta(this.moveYaw, this.wantYaw));
    if (want > 0 && off > P.reverseAngle) this.speed = stepTo(this.speed, 0, P.airReverse);
    else { this.speed = clamp(stepAsym(this.speed, want, P.airAccel, P.airDrag), -this.speedCap, Math.max(this.speedCap, this.speed)); if (want > 0) this.moveYaw = turnTo(this.moveYaw, this.wantYaw, P.airTurn); }
    if (this.buffer > 0 && this.canFight && this.stateTicks > 2) { this.buffer = 0; this.startLeap(p, Math.max(this.speed, P.airSlashSpeed), Math.max(this.vy, 1)); return; }
    if (this.vy < 4 && this.tryGrab(p)) return;
    if (this.grounded) this.land(p);
  }
  private land(p: Play, next?: string) {
    const fell = this.fallFrom - this.pos.y;
    p.sfx('land', this.pos, clamp(0.3 + fell / 300, 0.3, 1)); p.fx('dust', this.pos, { scale: clamp(0.6 + fell / 200, 0.6, 1.6) });
    if (fell >= P.hurtFall) {
      this.damage(p, fell >= P.crushFall ? 8 : 4, null, false); this.safe = 40; this.speed = 0; p.events.push({ t: 'shake', power: 7, ticks: 10 });
      if (this.health > 0) { this.play('landHard', { morph: 1 }); this.enter('land', this.aLand); } return;
    }
    if (fell > P.softFall && this.stickMag > 40 && this.dir === 'fwd' && this.speed > 2) { this.startRoll(p); return; }
    if (fell > 20 && this.speed < 3) { this.play(next === 'ready' ? 'land' : fell > 220 ? 'landHard' : 'land', { morph: 1 }); this.enter('land', this.aLand); return; }
    if (this.wantSpeed > 0) { this.enter(this.zAiming ? 'strafe' : 'move', this.zAiming ? this.aStrafe : this.aMove); this.anim.startMorph(5); } else { this.state = 'land'; this.idle(); }
  }
  private aLand(p: Play) { this.speed = stepTo(this.speed, 0, 2); const early = this.anim.clip === HUMAN.land && this.anim.frame > 3; if (early && (this.wantSpeed > 0 || this.buffer > 0)) { this.enter('idle', this.aIdle); this.aIdle(p); this.anim.startMorph(4); } else if (this.anim.finished) this.idle(); }

  // ------------------------------------------------------------------ ledges and ladders
  private startLedgeHop(p: Play, l: Ledge) { this.play('vault', { morph: 2, speed: 1.1 }); this.vy = l.height * 0.08 + 5.5; this.speed = 2.5; this.yaw = this.moveYaw = l.yaw; this.grounded = false; this.fallFrom = this.pos.y; this.enter('ledgehop', this.aLedgeHop); this.ledge = null; p.sfx('voice.hop', this.pos, 0.5); }
  private aLedgeHop(p: Play) { if (this.grounded && this.stateTicks > 2) this.land(p); else if (this.stateTicks > 40) this.startFall(p, false); }
  private startClimbUp(p: Play, l: Ledge, clip: 'vault' | 'climbUp', fromHang: boolean) {
    this.play(clip, { morph: fromHang ? 2 : 4 }); this.climbFrom = clone(this.pos); this.climbTo = clone(l.top); this.yaw = this.moveYaw = l.yaw; this.speed = 0; this.vy = 0; this.grounded = false; this.ledge = null;
    this.enter('climbup', this.aClimbUp); p.sfx('voice.climb', this.pos, 0.6);
  }
  private aClimbUp(_p: Play) {
    const t = clamp01(this.anim.frame / this.anim.end), up = clamp01(t / 0.62), fwd = clamp01((t - 0.42) / 0.58), e = (k: number) => k * k * (3 - 2 * k);
    this.pos.x = lerp(this.climbFrom.x, this.climbTo.x, e(fwd)); this.pos.z = lerp(this.climbFrom.z, this.climbTo.z, e(fwd)); this.pos.y = lerp(this.climbFrom.y, this.climbTo.y, e(up));
    if (this.anim.finished) { this.pos = clone(this.climbTo); this.grounded = true; this.idle(); }
  }
  private tryGrab(p: Play): boolean {
    const l = this.probeLedge(p, this.wall, true);
    if (!l || Math.abs(angleDelta(this.yaw, l.yaw)) > deg(60)) return false;
    const over = l.height - P.hangArms;
    if (over > 10 || over < -26) return false;
    const below = p.col.floor(this.pos.x, this.pos.y + 4, this.pos.z);
    if (below && this.pos.y - below.point.y + l.height < P.hangDrop + 6) return false;
    this.startHang(p, l); return true;
  }
  private startHang(p: Play, l: Ledge) {
    this.play('hang', { morph: 4 }); this.ledge = l; this.yaw = this.moveYaw = l.yaw; this.speed = 0; this.vy = 0; this.grounded = false; this.armed = false;
    this.pos = { x: l.point.x - Math.sin(l.yaw) * 11, y: l.top.y - P.hangArms, z: l.point.z - Math.cos(l.yaw) * 11 };
    this.enter('hang', this.aHang); p.sfx('grab', this.pos);
  }
  private aHang(p: Play) {
    const l = this.ledge!;
    if (p.input.pressed & Btn.Action || (this.stateTicks > 8 && this.stickMag > 40 && Math.abs(angleDelta(l.yaw, this.stickYaw)) > deg(120))) { this.fallFrom = this.pos.y; this.speed = 0; this.vy = -1; this.ledge = null; this.play('fall', { morph: 5 }); this.enter('fall', this.aDrop); return; }
    if (this.stateTicks > 5 && this.stickMag > 30 && Math.abs(angleDelta(l.yaw, this.stickYaw)) < deg(50)) this.startClimbUp(p, l, 'climbUp', true);
  }
  /** After letting go, do not re-grab the same edge. */
  private aDrop(p: Play) { this.speed = 0; if (this.grounded) this.land(p); else if (this.stateTicks > 8) this.act = this.aAir; }
  /** Is there a standable top just beyond this wall? */
  private probeLedge(p: Play, w: SurfaceHit | null, air = false): Ledge | null {
    if (!w || w.surf.noLedge || w.surf.climb || w.surf.invisible || (w.mover && !(w.mover as { ledge?: boolean }).ledge)) return null;
    const yaw = Math.atan2(-w.normal.x, -w.normal.z), at = { x: w.point.x + Math.sin(yaw) * 14, z: w.point.z + Math.cos(yaw) * 14 };
    const top = P.ledgeProbe + (air ? 0 : 45);
    if (p.col.ceiling(this.pos.x, this.pos.y + 30, this.pos.z, Math.min(top, 100) - 30)) return null;
    const f = p.col.floor(at.x, this.pos.y + top, at.z, top - 10);
    if (!f || f.normal.y < 0.7 || f.surf.hazard) return null;
    const h = f.point.y - this.pos.y;
    if (h < P.ledgeIgnore) return null;
    if (p.col.ceiling(at.x, f.point.y + 4, at.z, 50) || p.col.ray({ x: this.pos.x, y: f.point.y + 20, z: this.pos.z }, { x: at.x, y: f.point.y + 20, z: at.z }, Layer.Wall)) return null;
    return { height: h, top: f.point, yaw, point: w.point };
  }
  private startLadder(p: Play, w: SurfaceHit) {
    this.ladderWall = w; this.yaw = this.moveYaw = Math.atan2(-w.normal.x, -w.normal.z); this.speed = 0; this.vy = 0; this.grounded = false; this.armed = false; this.lock.release();
    this.play('ladder', { morph: 5 }); this.enter('ladder', this.aLadder); this.ladderIdle = 0; p.sfx('grab', this.pos, 0.6);
  }
  private aLadder(p: Play) {
    const w = this.ladderWall!, vines = w.surf.climb === 'vines';
    const y = p.input.y, x = vines ? p.input.x : 0, rate = clamp(Math.hypot(x, y) * 3, 0, 3);
    this.anim.speed = 0;
    const dy = y * rate, dx = -x * rate; // stick right moves toward the climber's right (−X local)
    const side = { x: Math.cos(this.yaw), z: -Math.sin(this.yaw) };
    const next = { x: this.pos.x + side.x * dx, y: this.pos.y + dy, z: this.pos.z + side.z * dx };
    const probe = (h: number) => p.col.ray({ x: next.x, y: next.y + h, z: next.z }, { x: next.x + Math.sin(this.yaw) * 40, y: next.y + h, z: next.z + Math.cos(this.yaw) * 40 }, Layer.Wall);
    if (p.input.pressed & Btn.Action) { this.vy = 0; this.fallFrom = this.pos.y; this.play('fall', { morph: 5 }); this.enter('fall', this.aDrop); return; }
    const chest = probe(44), feet = probe(8);
    if (dy > 0 && !chest?.surf.climb) {
      const at = offsetYaw(next, this.yaw, 34), f = p.col.floor(at.x, next.y + 80, at.z, 80);
      if (f) { this.startClimbUp(p, { height: f.point.y - this.pos.y, top: f.point, yaw: this.yaw, point: this.pos }, 'climbUp', true); return; }
      return;
    }
    const fl = p.col.floor(next.x, next.y + 20, next.z, 26);
    if (dy < 0 && fl && next.y <= fl.point.y + 1) { this.pos.y = fl.point.y; this.grounded = true; this.speed = 0; this.idle(); return; }
    const hit = chest ?? feet;
    if (!hit?.surf.climb) return;
    const back = 13;
    this.pos = { x: hit.point.x + hit.normal.x * back, y: next.y, z: hit.point.z + hit.normal.z * back };
    const before = this.phase; this.phase += (Math.abs(dy) + Math.abs(dx)) / (P.rung * 2.4) * (dy < 0 ? -1 : 1);
    if (Math.floor(before * 2) !== Math.floor(this.phase * 2)) p.sfx('step.' + (vines ? 'grass' : 'wood'), this.pos, 0.5);
    this.anim.frame = (((this.phase % 1) + 1) % 1) * HUMAN.ladder.len;
  }

  // ------------------------------------------------------------------ water
  private startSwim(p: Play) {
    p.sfx('splash', this.pos, clamp(Math.abs(this.vy) / 8, 0.3, 1)); p.fx('splash', { ...this.pos, y: this.pos.y + this.waterDepth });
    this.play('tread', { morph: 8 }); this.enter('swim', this.aSwim); this.armed = false; this.shieldUp = false; this.speed = Math.min(this.speed, 3); this.grounded = false;
  }
  private aSwim(p: Play) {
    const surf = this.pos.y + this.waterDepth;
    const goal = surf - P.floatDepth + Math.sin(this.stateTicks * 0.12) * 1.2;
    this.vy = 0; this.pos.y = easeTo(this.pos.y, goal, 0.18, 4);
    const want = this.wantSpeed * P.swimCap;
    if (want > 0) {
      this.play('swim', { morph: 10, speed: 0.9 });
      const f = this.anim.frame, thrust = f > 8 && f < 18;
      this.speed = thrust ? stepTo(this.speed, want, 0.9) : Math.max(want * 0.45, this.speed - (this.speed * 0.02 + 0.05) * 2);
      this.yaw = turnTo(this.yaw, this.wantYaw, P.swimTurn); this.moveYaw = this.yaw;
      if (this.anim.crossed(9)) { p.sfx('swim', this.pos, 0.6); p.fx('ripple', { ...this.pos, y: surf }); }
    } else { this.play('tread', { morph: 10 }); this.speed = Math.max(0, this.speed - this.speed * 0.06 - 0.05); if (this.stateTicks % 24 === 0) p.fx('ripple', { ...this.pos, y: surf }); }
    const l = this.probeLedge(p, this.wall, true);
    this.ledge = l && l.height < 96 ? l : null;
    if (this.ledge && this.stickMag > 30 && Math.abs(angleDelta(this.ledge.yaw, this.stickYaw)) < deg(50) && this.wallTicks > 3) { this.startClimbUp(p, this.ledge, 'climbUp', true); return; }
    if (this.waterDepth < P.floatDepth - 6 && this.floor && this.pos.y - this.floor.point.y < 6) { this.grounded = true; this.speed = Math.min(this.speed, 3); this.idle(); }
  }

  // ------------------------------------------------------------------ sword
  private startMove(p: Play, c: { move: MoveId; lunge: boolean }) {
    const m: SwordMove = MOVES[c.move];
    this.move = m; this.moveId = c.move; this.chain++; this.chainTimer = 0; this.swing = p.hits.newSwing(); this.struck = false; this.shieldUp = false;
    if (this.lock.target) this.yaw = this.lockYaw!; else if (this.stickMag > 30 && c.move !== 'spin') this.yaw = this.stickYaw;
    this.moveYaw = this.yaw;
    if (c.lunge && m.lunge !== undefined || c.lunge) {
      const gap = this.lock.target ? distXZ(this.pos, this.lock.target.pos) - 34 : 60;
      this.speed = clamp(gap / 5, 0, P.lungeSpeed * (m.lunge ?? 0.6));
    }
    this.play(m.clip, { morph: this.chain > 1 ? 2 : 1.5 }); this.enter('attack', this.aAttack);
    const heavy = m.type === 'finisher' || m.type === 'spin';
    p.sfx(heavy ? 'sword.heavy' : 'sword.swing', this.pos, 0.9, 0.94 + p.rng.next() * 0.12); if (heavy || p.rng.chance(0.55)) p.sfx(heavy ? 'voice.heavy' : 'voice.attack', this.pos, 0.8);
  }
  private aAttack(p: Play) {
    const m = this.move!, f = this.anim.frame;
    this.speed = stepTo(this.speed, 0, P.attackDrag * (m.lunge ? 0.6 : 1));
    if (this.lock.target && f < m.active[0] + 1.5) { this.yaw = turnTo(this.yaw, this.lockYaw!, P.faceStepLock); this.moveYaw = this.yaw; }
    if (f >= m.chainAt && this.buffer > 0 && this.chain < 3) { this.buffer = 0; this.startMove(p, chooseMove(this.dir, this.zAiming, this.chain, this.moveId)); return; }
    if (f >= m.chainAt && this.attackHeld > 9 && this.moveId !== 'spin') { this.play('charge', { morph: 5 }); this.enter('charge', this.aCharge); return; }
    if (f >= m.chainAt && p.input.pressed & Btn.Action && this.dir !== 'none') { this.finishMove(); this.hEvade(p); return; }
    if (f >= m.chainAt && p.input.held & Btn.Guard) { this.finishMove(); this.hGuard(p); return; }
    if (f >= m.end) this.finishMove();
  }
  private finishMove() { this.move = null; this.bladeLive = false; this.chainTimer = 7; if (this.chain >= 3) { this.chain = 0; this.moveId = null; } this.state = 'attack'; this.play(this.zAiming ? 'ready' : 'idle', { morph: 7 }); this.enter('idle', this.aIdle); this.idleTicks = 0; }
  private aCharge(p: Play) {
    this.speed = stepAsym(this.speed, this.wantSpeed * 0.25, 0.4, 0.8); if (this.wantSpeed > 0) this.moveYaw = this.wantYaw;
    if (this.lock.target) this.yaw = turnTo(this.yaw, this.lockYaw!, P.faceStepLock);
    this.view!.ch.charge = clamp01(this.stateTicks / 14);
    if (this.stateTicks === 14) p.sfx('charge.ready', this.pos);
    if (this.attackHeld) return;
    const full = this.stateTicks >= 14; this.view!.ch.charge = 0; this.chain = 0;
    if (full) { this.startMove(p, { move: 'spin', lunge: false }); this.chain = 3; p.fx('spin', this.pos); } else this.startMove(p, { move: 'slashL', lunge: false });
  }
  /** Weapon bounced off something solid. */
  recoil(p: Play, power: number) { this.speed = -power; this.moveYaw = this.yaw; this.move = null; this.bladeLive = false; this.chain = 0; this.play('recoil', { morph: 1 }); this.enter('recoil', this.aRecoil); p.sfx('clang', this.pos); }
  private aRecoil(_p: Play) { this.speed = stepTo(this.speed, 0, 3.5); if (this.anim.frame > 9 && this.wantSpeed > 0 || this.anim.finished) this.idle(); }

  // ------------------------------------------------------------------ damage
  private receiveHits(p: Play) {
    const blocked = new Set<number>();
    const front = (from: Vec3) => Math.abs(angleDelta(this.yaw, yawTo(this.pos, from))) < P.shieldArc;
    for (const r of this.shieldBox?.taken ?? []) if (front(r.attack.from) && r.attack.type !== 'slam' && r.attack.type !== 'hazard') {
      if (!blocked.has(r.attack.swing)) { this.speed = -Math.min(18, 8 + r.attack.damage * 2) * 0.6; this.moveYaw = this.yaw; if (this.state === 'guard') this.play('shieldHit', { morph: 1 }); p.sfx('shield.block', this.pos); p.fx('clash', r.point); p.events.push({ t: 'hitstop', ticks: 1 }); this.safe = Math.max(this.safe, 6); }
      blocked.add(r.attack.swing); r.hurt.hard = true;
    }
    if (this.safe > 0 || this.state === 'dead') return;
    let worst: HitResult | null = null;
    for (const r of this.hurtBox?.taken ?? []) if (!blocked.has(r.attack.swing) && (!worst || r.attack.damage > worst.attack.damage)) worst = r;
    if (worst) this.damage(p, worst.attack.damage, worst.attack.from, worst.attack.type === 'slam' || worst.attack.damage >= 6);
  }
  /** Amounts are quarter hearts. */
  damage(p: Play, amount: number, from: Vec3 | null, heavy: boolean) {
    if (this.state === 'dead') return;
    this.health = Math.max(0, this.health - amount); this.safe = P.hurtSafe; this.shieldUp = false; this.move = null; this.bladeLive = false; this.chain = 0;
    p.sfx(this.health ? 'voice.hurt' : 'voice.die', this.pos); p.sfx('hit.flesh', this.pos); p.events.push({ t: 'hitstop', ticks: heavy ? 3 : 2 }, ); p.events.push({ t: 'shake', power: heavy ? 8 : 4, ticks: heavy ? 10 : 6 });
    if (from) p.fx('hurt', { x: this.pos.x, y: this.pos.y + 38, z: this.pos.z });
    const swimming = this.state === 'swim';
    if (this.health === 0) { this.play('die', { morph: 3 }); this.speed = 0; this.vy = 0; this.lock.release(); this.enter('dead', this.aDead); return; }
    if (!from) return;
    const yaw = yawTo(from, this.pos); this.moveYaw = yaw;
    if (swimming) { this.speed = 4; return; }
    if (this.state === 'hang' || this.state === 'ladder') { this.vy = 0; this.speed = 2; this.fallFrom = this.pos.y; this.play('fall', { morph: 3 }); this.enter('fall', this.aDrop); return; }
    if (heavy || !this.grounded) { this.yaw = wrapAngle(yaw + Math.PI); this.speed = heavy ? 6 : 3; this.vy = heavy ? 6 : 4; this.grounded = false; this.fallFrom = this.pos.y; this.play('blown', { morph: 1 }); this.enter('blown', this.aBlown); return; }
    // Light hits do not break a full sprint unless locked on.
    if (this.state === 'move' && this.speed > 4 && !this.zAiming && amount <= 2) return;
    this.speed = amount >= 4 ? 12 : 7; this.play('hurt', { morph: 1 }); this.enter('hurt', this.aHurt);
  }
  private aHurt(_p: Play) { this.speed = stepTo(this.speed, 0, 2); if (this.anim.finished || (this.anim.frame > 9 && this.wantSpeed > 0)) this.idle(); }
  private aBlown(p: Play) { if (this.grounded && this.stateTicks > 2) { this.speed = stepTo(this.speed, 0, 1); if (this.anim.finished && this.speed === 0) this.enter('down', this.aDown); if (this.anim.crossed(12)) { p.sfx('land', this.pos); p.fx('dust', this.pos, { scale: 1.4 }); } } }
  private aDown(_p: Play) { this.safe = Math.max(this.safe, 10); if (this.stateTicks > 5) { this.play('getUp', { morph: 1 }); this.enter('getup', this.aGetUp); } }
  private aGetUp(_p: Play) { this.safe = Math.max(this.safe, 8); if (this.anim.finished) this.idle(); }
  private aDead(_p: Play) { this.speed = stepTo(this.speed, 0, 1); }
  heal(n: number) { this.health = Math.min(this.maxHealth, this.health + n); }
  revive(p: Vec3, yaw: number) { this.teleport(p, yaw); this.health = this.maxHealth; this.reset(); }
  /** Return to a clean standing state (scene entry, respawn). */
  reset() { this.speed = this.vy = 0; this.grounded = true; this.safe = 0; this.lock.release(); this.move = null; this.ledge = null; this.chain = 0; this.buffer = 0; this.shieldUp = false; this.carry = v3(); this.wall = null; this.hurtBox = this.shieldBox = null; this.state = 'land'; this.idle(); this.prevTip = clone(this.pos); this.fallFrom = this.pos.y; }

  // ------------------------------------------------------------------ scripted
  script(clip: string, yaw = this.yaw, state: PlayerState = 'scripted') { this.play(clip, { morph: 5 }); this.speed = 0; this.shieldUp = false; this.yaw = this.moveYaw = yaw; if (state !== 'throw') this.armed = false; this.enter(state, () => {}); }
  /** One-shot gesture; control returns when the clip ends. */
  gesture(clip: string, at?: { frame: number; run: (p: Play) => void }) {
    this.play(clip, { morph: 3, restart: true }); this.speed = 0; this.thrown = false; this.enter('act', (p) => { if (at && !this.thrown && this.anim.frame >= at.frame) { this.thrown = true; at.run(p); } if (this.anim.finished) this.idle(); });
  }
  release() { this.state = 'land'; this.idle(); }

  // ------------------------------------------------------------------ physics
  private integrate(p: Play) {
    if (this.state === 'climbup' || this.state === 'hang' || this.state === 'ladder') { this.carry = v3(); this.floor = null; return; }
    const col = p.col, before = clone(this.pos), swim = this.state === 'swim';
    if (!this.grounded && !swim) { this.vy = Math.max(P.terminal, this.vy + (this.hostileLock ? P.gravityLocked : P.gravity)); }
    if (this.shove) { this.carry.x += this.shove.shove.x; this.carry.z += this.shove.shove.z; }
    // Ride whatever we stand on.
    const m = this.grounded ? this.floor?.mover : null;
    if (m) { const dy = angleDelta(m.prevYaw, m.yaw), rx = this.pos.x - m.prevPos.x, rz = this.pos.z - m.prevPos.z, c = Math.cos(dy), s = Math.sin(dy); this.pos.x = m.pos.x + rx * c + rz * s; this.pos.z = m.pos.z - rx * s + rz * c; this.pos.y += m.pos.y - m.prevPos.y; this.yaw = wrapAngle(this.yaw + dy); }
    this.pos.x += Math.sin(this.moveYaw) * this.speed * MOVE_SCALE + this.carry.x; this.pos.z += Math.cos(this.moveYaw) * this.speed * MOVE_SCALE + this.carry.z;
    if (!this.grounded && !swim) this.pos.y += this.vy * MOVE_SCALE;
    this.carry = v3();
    // Swept wall guard: a fast step may not cross a wall between samples.
    for (const h of [P.wallHeight, 48]) {
      const a = { x: before.x, y: Math.max(before.y, this.pos.y) + h, z: before.z }, b = { x: this.pos.x, y: a.y, z: this.pos.z };
      const hit = distXZ(a, b) > 0.5 ? col.ray(a, b, Layer.Wall) : null;
      if (hit) { this.pos.x = hit.point.x + hit.normal.x * 2; this.pos.z = hit.point.z + hit.normal.z * 2; }
    }
    const w1 = this.pushWalls(p, P.wallHeight), w2 = this.pushWalls(p, 48);
    const w = w1 ?? w2;
    this.wallTicks = w && this.stickMag > 20 && Math.abs(angleDelta(Math.atan2(-w.normal.x, -w.normal.z), this.stickYaw)) < deg(60) ? this.wallTicks + 1 : 0;
    this.wall = w;

    if (this.vy > 0 && !this.grounded) { const c = col.ceiling(this.pos.x, before.y + 20, this.pos.z, P.ceiling - 20 + this.vy * MOVE_SCALE); if (c) { this.pos.y = Math.min(this.pos.y, c.point.y - P.ceiling); this.vy = Math.min(this.vy, 0); } }

    const top = Math.max(before.y, this.pos.y) + (this.grounded ? 30 : 8);
    let f = col.floor(this.pos.x, top, this.pos.z);
    if (this.grounded && !swim && this.speed > 0.5 && (!f || this.pos.y - f.point.y > P.snapDown)) { // Hairline seams (a lift docking, two slabs meeting) are walked over, not fallen into.
      const a = col.floor(this.pos.x + Math.sin(this.moveYaw) * P.seam, top, this.pos.z + Math.cos(this.moveYaw) * P.seam); if (a && !a.steep && Math.abs(this.pos.y - a.point.y) < 6) f = { ...a, point: { ...a.point, x: this.pos.x, z: this.pos.z } };
    }
    this.floor = f;
    const water = col.waterAt(this.pos.x, this.pos.z, this.pos.y);
    this.waterDepth = water ? water.y - this.pos.y : 0;
    if (!f) { // Outside the world: refuse the step rather than fall forever.
      this.pos = before; this.speed = 0; if (this.pos.y < -3000) this.voidOut(p); return;
    }
    if (swim) { if (this.pos.y < f.point.y) this.pos.y = f.point.y; return; }
    const drop = this.pos.y - f.point.y;
    if (this.grounded) {
      if (drop <= P.snapDown) { this.pos.y = f.point.y; this.vy = 0; }
      else this.leaveGround(p, before, drop);
    } else if (this.vy <= 0 && drop <= 0) { this.pos.y = f.point.y; this.grounded = true; this.vy = 0; }
    else if (drop < 0) this.pos.y = f.point.y;
    if (this.grounded && f.steep) { const n = f.normal, h = Math.hypot(n.x, n.z) || 1, v = 5 + 6 * h; this.carry.x += (n.x / h) * v; this.carry.z += (n.z / h) * v; this.speed = Math.min(this.speed, 2); }
    if (this.grounded) {
      this.floor = f;
      if (f.surf.hazard) { if (f.surf.hazard === 'void') { this.voidOut(p); return; } if (this.safe === 0) this.damage(p, 2, offsetYaw(this.pos, this.moveYaw, 10), false); }
      else if (!this.busy && f.normal.y > 0.8 && !f.mover && p.tick % 10 === 0 && this.waterDepth < 10) { this.lastSafe = clone(this.pos); this.lastSafeYaw = this.yaw; }
      if (f.surf.exit && !this.busy) p.goTo(...(f.surf.exit.split(':') as [string, string?]));
      this.ledge = !this.busy ? this.probeLedge(p, this.wall) : null;
    }
    if (this.waterDepth > P.floatDepth && this.state !== 'dead' && this.state !== 'blown') this.startSwim(p);
    else if (this.waterDepth > 4 && this.grounded && this.speed > 1 && p.tick % 5 === 0) p.fx('ripple', { ...this.pos, y: this.pos.y + this.waterDepth });
  }
  private pushWalls(p: Play, h: number) { return p.col.pushOut(this.pos, h, this.state === 'swim' ? 14 : P.wallRadius, P.stepUp - (this.grounded ? 0 : 8)); }
  /** Stepped past an edge: hop off with momentum, hang from it, or simply fall. */
  private leaveGround(p: Play, before: Vec3, drop: number) {
    if (this.state === 'attack' || this.state === 'recoil' || this.state === 'guard' || this.state === 'charge') { this.pos.x = before.x; this.pos.z = before.z; this.pos.y = before.y; this.speed = 0; return; }
    const forward = Math.abs(angleDelta(this.moveYaw, this.yaw)) < bin(0x2000);
    if (drop > P.jumpMinDrop && forward && this.speed > P.jumpMinSpeed && (this.state === 'move' || this.state === 'strafe' || this.state === 'roll')) {
      this.vy = this.speed > P.jumpFullSpeed ? P.jumpVy : P.jumpVyBase + P.jumpVyPerSpeed * this.speed;
      this.startFall(p, true); this.pos.y = before.y; return;
    }
    if (drop > P.hangDrop && this.speed <= P.jumpMinSpeed && this.speed > 0 && (this.state === 'move' || this.state === 'idle')) {
      // Crept over the lip: turn round and catch it.
      const back = wrapAngle(this.moveYaw + Math.PI), from = { x: this.pos.x + Math.sin(this.moveYaw) * 6, y: before.y - 8, z: this.pos.z + Math.cos(this.moveYaw) * 6 };
      const w = p.col.ray(from, offsetYaw(from, back, 40), Layer.Wall);
      if (w && !w.surf.noLedge && !w.surf.invisible) { const yaw = Math.atan2(-w.normal.x, -w.normal.z); this.startHang(p, { height: P.hangArms, top: { x: w.point.x + Math.sin(yaw) * 14, y: before.y, z: w.point.z + Math.cos(yaw) * 14 }, yaw, point: w.point }); return; }
    }
    this.vy = 0; if (['hurt', 'blown', 'bonk', 'dead', 'land'].includes(this.state)) { this.grounded = false; if (this.state !== 'dead') { this.startFall(p, false); } } else this.startFall(p, false);
  }
  private voidOut(p: Play) { p.sfx('voidout'); this.damage(p, 2, null, false); if (this.health > 0) { this.teleport(this.lastSafe, this.lastSafeYaw); this.reset(); this.safe = 30; p.camera.snapBehind(this.cameraSubject()); p.fx('poof', this.pos); } }

  // ------------------------------------------------------------------ presentation-facing state
  private animate(p: Play) {
    const gaitState = this.state === 'move' || this.state === 'brake' || this.state === 'strafe';
    if (gaitState) {
      const before = this.phase, s = Math.abs(this.speed);
      this.phase += (s * MOVE_SCALE) / lerp(44, 96, clamp01((s - 1) / 5));
      this.anim.advanceWith(this.gaitPose(s));
      for (const [k, f] of [[0.03, 0], [0.53, 1]]) if (Math.floor(before - k) !== Math.floor(this.phase - k)) this.step(p, f);
      this.anim.clip = HUMAN.run; this.anim.loop = true; this.anim.finished = false;
    } else this.anim.advance();
    this.anim.setLayer(this.state === 'strafe' && p.input.held & Btn.Guard ? HUMAN.guard : null, SHIELD_ARM_MASK);
    // Lean into speed and turns.
    const run = this.state === 'move' && this.speed > 3;
    const turn = run ? angleDelta(this.yaw, this.moveYaw) + clamp(angleDelta(this.moveYaw, this.wantYaw), -0.6, 0.6) * 0.5 : 0;
    this.lean.pitch = stepTo(this.lean.pitch, run ? deg(this.speed * 0.9) : 0, bin(500)); this.lean.roll = stepTo(this.lean.roll, clamp(-turn * this.speed * 0.09, -bin(3200), bin(3200)), bin(450));
    // Eyes on the target, or on whatever is being offered.
    const t = this.lock.target; let ly = 0, lp = 0;
    if (t) { const f = t.focusPoint; ly = clamp(angleDelta(this.yaw, yawTo(this.pos, f)), -1.1, 1.1); lp = clamp(Math.atan2(this.pos.y + 55 - f.y, Math.max(20, distXZ(this.pos, f))), -0.5, 0.5); }
    this.look.yaw = easeTo(this.look.yaw, ly, 0.35, 0.3); this.look.pitch = easeTo(this.look.pitch, lp, 0.35, 0.3);
  }
  private gaitPose(s: number): Pose {
    const ph = ((this.phase % 1) + 1) % 1, g = this.gait, h = this.gaitB;
    if (this.state === 'strafe') {
      const rel = angleDelta(this.yaw, this.moveYaw), a = Math.abs(rel);
      if (a > deg(125)) sampleClip(HUMAN.sneakBack, (1 - ph) * HUMAN.sneakBack.len, g);
      else if (a > deg(35)) sampleClip(rel > 0 ? HUMAN.strafeL : HUMAN.strafeR, ph * 20, g);
      else { sampleClip(HUMAN.walk, ph * 30, g); sampleClip(HUMAN.run, ph * 20, h); blendPose(g, h, clamp01((s - 2.4) / 2.2), g); }
      return g;
    }
    sampleClip(HUMAN.walk, ph * 30, g);
    if (s < 1.6) { sampleClip(HUMAN.idle, 0, h); blendPose(h, g, clamp01(s / 1.6), g); }
    if (s > 2.2) { sampleClip(HUMAN.run, ph * 20, h); blendPose(g, h, clamp01((s - 2.2) / 2.6), g); }
    return g;
  }
  /** Model-space point (metres) → world. */
  toWorld(v: Vec3, yaw = this.yaw, pos = this.pos): Vec3 { const c = Math.cos(yaw), s = Math.sin(yaw); return { x: pos.x + (v.x * c + v.z * s) * U, y: pos.y + v.y * U, z: pos.z + (-v.x * s + v.z * c) * U }; }
  private registerVolumes(p: Play) {
    const hand = HUMANOID.index.handR, L = 1.0, reach = (this.move?.reach ?? 0) + 6;
    const f = this.anim.frame, m = this.move;
    const leapLive = this.state === 'leap' && (!this.grounded ? this.stateTicks > 1 : this.anim.clip === HUMAN.jumpSlashLand && this.anim.frame < 3);
    this.bladeLive = (this.state === 'attack' && !!m && f >= m.active[0] && f - this.anim.speed * MOVE_SCALE <= m.active[1]) || leapLive;
    const at = (pose: Pose, k: number) => { const mid = { x: lerp(this.prevPos.x, this.pos.x, k), y: lerp(this.prevPos.y, this.pos.y, k), z: lerp(this.prevPos.z, this.pos.z, k) }, yaw = this.prevYaw + angleDelta(this.prevYaw, this.yaw) * k; return [this.toWorld(bonePoint(HUMANOID, pose, hand, GRIP), yaw, mid), this.toWorld(bonePoint(HUMANOID, pose, hand, { x: GRIP.x + BLADE_DIR.x * L, y: GRIP.y + BLADE_DIR.y * (L + reach / U), z: GRIP.z + BLADE_DIR.z * (L + reach / U) }), yaw, mid)] as const; };
    this.prevBase = this.bladeBase; this.prevTip = this.bladeTip;
    if (this.bladeLive) {
      // Three sub-steps per tick keep the swept surface close to the true arc.
      const type = this.state === 'leap' ? 'jump' : m!.type, damage = this.state === 'leap' ? 2 : m!.damage;
      let [b0, t0] = at(this.anim.prevPose, 0); const tmp = this.gaitB;
      for (let i = 1; i <= 3; i++) {
        const [b1, t1] = at(blendPose(this.anim.prevPose, this.anim.pose, i / 3, tmp), i / 3);
        p.hits.attack({ owner: this, team: 'player', damage, type, swing: this.swing, from: this.pos, shape: { kind: 'quad', a: b0, b: t0, c: t1, d: b1, r: 3 } });
        b0 = b1; t0 = t1;
      }
      this.bladeBase = b0; this.bladeTip = t0;
    } else [this.bladeBase, this.bladeTip] = at(this.anim.pose, 1);

    this.hurtBox = this.state === 'dead' ? null : p.hits.hurt({ owner: this, team: 'player', shape: { kind: 'cyl', x: this.pos.x, y: this.pos.y, z: this.pos.z, r: P.radius, h: this.state === 'roll' ? 34 : P.height } });
    this.shieldBox = this.shieldUp ? p.hits.hurt({ owner: this, team: 'player', hard: true, part: 'shield', shape: { kind: 'sph', ...offsetYaw(this.pos, this.yaw, 13, 34), r: 22 } }) : null;
    this.shove = this.state === 'dead' || this.state === 'climbup' ? null : p.hits.push({ owner: this, x: this.pos.x, y: this.pos.y, z: this.pos.z, r: P.radius, h: P.height, mass: 50 });
  }
  /** Targets call this when our blade connected, so feedback is identical for everything in the world. */
  onHit(p: Play, r: HitResult, killed = false) {
    if (r.hard) { if (!this.struck && this.grounded && this.state === 'attack') this.recoil(p, 12); this.struck = true; p.fx('clash', r.point); return; }
    p.fx('slash', r.point, { yaw: this.yaw, scale: r.attack.type === 'finisher' || r.attack.type === 'jump' ? 1.5 : 1 }); p.sfx('hit.foe', r.point);
    if (!this.struck) { p.events.push({ t: 'hitstop', ticks: killed ? 3 : r.attack.damage > 1 ? 2 : 1 }); if (r.attack.damage > 1 || killed) p.events.push({ t: 'shake', power: 3, ticks: 5 }); }
    this.struck = true;
  }
  cameraMode(): CameraMode {
    const t = this.lock.target;
    if (this.state === 'ladder' || this.state === 'hang' || this.state === 'climbup') return 'climb';
    if (this.state === 'swim') return 'swim';
    if (t) return t.focus?.hostile ? 'battle' : 'friend';
    if (this.lock.parallel) return 'parallel';
    return this.grounded ? 'normal' : 'air';
  }
  cameraSubject(): CameraSubject {
    return { pos: this.pos, yaw: this.state === 'move' ? this.moveYaw : this.yaw, speedRatio: clamp01(Math.abs(this.speed) / P.runCap), grounded: this.grounded || this.state === 'swim', height: P.height, floorNormal: this.floor?.normal ?? { x: 0, y: 1, z: 0 }, mode: this.cameraMode(), target: this.lock.target?.focusPoint ?? null, tension: this.state === 'attack' || this.state === 'leap' ? 1 : this.health <= 4 && this.hostileLock ? 0.6 : 0 };
  }
  distanceTo(a: Actor<Play>) { return dist(this.pos, a.pos); }
  static forward(yaw: number) { return fromYaw(yaw, 1); }
}
