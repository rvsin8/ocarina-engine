import { Vec3, angleDelta, clamp, clamp01, clone, copy, deg, dist, easeTo, lerp, lerp3, lerpAngle, stepTo, v3, wrapAngle, yawTo } from '../core/math';
import { CollisionWorld, Layer } from '../physics/collision-world';

/**
 * Third-person camera, simulated at logic rate as (focus, yaw, pitch, distance) and interpolated for display.
 *
 * Ideas taken from the reference design: the eye is *dragged* by the focus point for distance, but keeps
 * its heading; automatic yaw correction fades out when the player runs at the lens;
 * every mode is just a row of parameters; lock-on swings off-axis so both fighters stay readable.
 */
export type CameraMode = 'normal' | 'parallel' | 'friend' | 'battle' | 'talk' | 'air' | 'climb' | 'swim' | 'fixed';

interface ModeParams { focus: number; min: number; max: number; pitch: number; yawRate: number; fov: number; focusLerp: number; focusLerpY: number }
const M: Record<CameraMode, ModeParams> = {
  normal: { focus: 50, min: 165, max: 235, pitch: deg(11), yawRate: 20.4, fov: 58, focusLerp: 0.6, focusLerpY: 0.32 },
  parallel: { focus: 50, min: 185, max: 215, pitch: deg(10), yawRate: 3, fov: 50, focusLerp: 0.5, focusLerpY: 0.32 },
  friend: { focus: 50, min: 125, max: 160, pitch: deg(9), yawRate: 5, fov: 48, focusLerp: 0.5, focusLerpY: 0.32 },
  battle: { focus: 48, min: 165, max: 185, pitch: deg(11), yawRate: 5, fov: 54, focusLerp: 0.7, focusLerpY: 0.3 },
  talk: { focus: 54, min: 95, max: 190, pitch: deg(4), yawRate: 5, fov: 42, focusLerp: 0.35, focusLerpY: 0.35 },
  air: { focus: 46, min: 165, max: 245, pitch: deg(12), yawRate: 20, fov: 60, focusLerp: 0.5, focusLerpY: 0.2 },
  climb: { focus: 46, min: 170, max: 210, pitch: deg(12), yawRate: 8, fov: 58, focusLerp: 0.5, focusLerpY: 0.35 },
  swim: { focus: 52, min: 170, max: 230, pitch: deg(18), yawRate: 14, fov: 58, focusLerp: 0.5, focusLerpY: 0.3 },
  fixed: { focus: 0, min: 1, max: 1e5, pitch: 0, yawRate: 1, fov: 50, focusLerp: 1, focusLerpY: 1 },
};

export interface CameraSubject {
  pos: Vec3; yaw: number; /** 0..1 of top speed */ speedRatio: number; grounded: boolean; height: number;
  floorNormal: Vec3; mode: CameraMode; /** Focus point of the lock-on / conversation partner. */ target: Vec3 | null;
  /** Extra tension while attacking or badly hurt. */ tension: number;
}
export interface CameraView { eye: Vec3; at: Vec3; fov: number; roll: number; yaw: number; pitch: number; dist: number }
interface State { at: Vec3; yaw: number; pitch: number; dist: number; fov: number; roll: number }

export const FOLLOW_KEYS = 0.6;

/** Response curve: gentle near zero, saturating at 1 once |v| exceeds `edge`. */
export function softResponse(edge: number, v: number): number {
  const a = Math.abs(v);
  if (a >= edge) return 1;
  const k = edge * 0.6;
  return a < k ? (0.6 * a * a) / (k * k) : 1 - (0.4 * (edge - a) ** 2) / (0.4 * edge) ** 2;
}

export class CameraController {
  cur: State = { at: v3(), yaw: 0, pitch: deg(10), dist: 210, fov: 58, roll: 0 };
  prev: State = { ...this.cur, at: v3() };
  mode: CameraMode = 'normal';
  /** Distance the collision test currently allows. */
  private clear = 210;
  private side = 1; private modeTicks = 0; private freeTicks = 0; private lookX = 0; private lookY = 0;
  private wantDist = 210; private userZoom = 1;
  /** For anyone who is unwell with it: no shake, and the horizon stays level. */ calm = false;
  private shakePow = 0; private shakeLeft = 0; private shakeLen = 1;
  /** Scenes scale distances down for interiors. */
  roomScale = 1;
  /** 0 = never auto-follow, 1 = follow while moving, 2 = also recentre when idle. */
  assist = 1; private idle = 0;
  /**
   * Share of the reference's automatic turn. 1 suits a thumbstick, which players ease off. A key is always full tilt, so keyboards turn
   * more gently: see FOLLOW_KEYS.
   */
  follow = 1;
  private shot: { eye: Vec3; at: Vec3; fov: number; ease: number } | null = null;
  /** True for one tick after a discontinuous move; the renderer must not interpolate across it. */
  cut = true;

  /** Heading that stick-up maps to. */
  /** Presentation cues yield while the player is steering the camera. */
  get lookingAround() { return this.freeTicks>0; }
  get inputYaw() { return this.cur.yaw; }

  snapBehind(s: CameraSubject) {
    this.cur = { at: { x: s.pos.x, y: s.pos.y + M.normal.focus, z: s.pos.z }, yaw: s.yaw, pitch: M.normal.pitch, dist: 205 * this.roomScale, fov: M.normal.fov, roll: 0 };
    this.wantDist = this.clear = this.cur.dist; this.prev = { ...this.cur, at: clone(this.cur.at) }; this.cut = true; this.freeTicks = 0; this.shot = null;
  }
  recentre(yaw: number) { this.recentreTo = yaw; this.freeTicks = 0; }
  private recentreTo: number | null = null;

  /** Authored shot. `ease` 1 = hard cut, smaller = glide. */
  setShot(eye: Vec3, at: Vec3, fov = 45, ease = 1) { if (!this.shot && ease >= 1) this.cut = true; this.shot = { eye: clone(eye), at: clone(at), fov, ease }; }
  clearShot() { this.shot = null; }
  get inShot() { return !!this.shot; }
  shake(power: number, ticks: number) { if (power >= this.shakePow * (this.shakeLeft / this.shakeLen)) { this.shakePow = power; this.shakeLeft = this.shakeLen = ticks; } }

  tick(s: CameraSubject, world: CollisionWorld | null, lookX = 0, lookY = 0) {
    copyState(this.prev, this.cur); this.cut = false;
    this.lookX = this.lookY = 0;
    if (this.shakeLeft > 0) this.shakeLeft--;
    if (this.shot) { this.tickShot(this.shot); return; }
    if (s.mode !== this.mode) { this.mode = s.mode; this.modeTicks = 0; } else this.modeTicks++;
    const p = M[this.mode], c = this.cur;
    const locked = s.target && (this.mode === 'battle' || this.mode === 'friend' || this.mode === 'talk');
    const eyeOld = eyeOf(c, this.wantDist);

    // --- focus point
    const want = { x: s.pos.x, y: s.pos.y + p.focus * (s.height / 62), z: s.pos.z };
    if (locked) {
      const d = dist(s.pos, s.target!);
      const k = this.mode === 'talk' ? 0.5 : this.mode === 'battle' ? clamp(0.42 - d / 2600, 0.2, 0.42) : 0.3;
      want.x = lerp(want.x, s.target!.x, k); want.z = lerp(want.z, s.target!.z, k);
      want.y = lerp(want.y, s.target!.y, k * (this.mode === 'talk' ? 0.6 : 0.7));
    } else if (s.grounded && s.speedRatio > 0.1) {
      // Lead the focus up or down hills so slopes read before they are climbed.
      const slope = -(s.floorNormal.x * Math.sin(c.yaw) + s.floorNormal.z * Math.cos(c.yaw)) / Math.max(0.4, s.floorNormal.y);
      want.y += clamp(slope, -0.7, 0.7) * 26 * s.speedRatio;
    }
    const warm = clamp01((this.modeTicks + 2) / 8);
    const fl = lerp(0.18, p.focusLerp, warm);
    c.at.x = easeTo(c.at.x, want.x, fl, 60); c.at.z = easeTo(c.at.z, want.z, fl, 60);
    c.at.y = easeTo(c.at.y, want.y, s.grounded ? p.focusLerpY : p.focusLerpY * 0.8, 40);

    // --- distance: the old eye is dragged along, then eased back into the allowed band
    const drag = { x: c.at.x - eyeOld.x, z: c.at.z - eyeOld.z };
    const planar = Math.hypot(drag.x, drag.z) / Math.max(0.3, Math.cos(c.pitch));
    let lo = p.min * this.roomScale * this.userZoom, hi = p.max * this.roomScale * this.userZoom;
    if (locked) { const sep = dist(s.pos, s.target!); const extra = this.mode === 'talk' ? sep * 0.35 : Math.max(0, sep - 90) * 0.36; lo += extra; hi += extra; if (this.mode === 'battle') { lo = Math.min(lo, 330); hi = Math.min(hi, 350); } }
    const clamped = clamp(planar, lo, hi);
    this.wantDist = planar + (clamped - planar) * 0.25;

    // --- yaw
    const free = lookX !== 0 || lookY !== 0;
    if (free) { this.freeTicks = 30; this.recentreTo = null; } else if (this.freeTicks > 0) this.freeTicks--;
    if (locked && this.mode !== 'talk') {
      // Off-axis framing: keep a shoulder angle that opens up as the fighters close in.
      const line = yawTo(s.pos, s.target!), d = dist(s.pos, s.target!);
      const off = angleDelta(line, c.yaw);
      if (Math.abs(off) > deg(5) && Math.abs(off) < deg(170)) this.side = Math.sign(off);
      const [a, b] = this.mode === 'battle' ? [deg(12), lerp(deg(42), deg(16), clamp01((d - 60) / 260))] : [deg(16), deg(34)];
      const goal = line + this.side * clamp(Math.abs(off), a, b);
      c.yaw = wrapAngle(c.yaw + easeTo(0, angleDelta(c.yaw, goal), lerp(0.12, 0.3, warm), deg(16)));
    } else if (this.mode === 'talk' && s.target) {
      const line = yawTo(s.pos, s.target); const off = angleDelta(line, c.yaw); if (this.modeTicks === 0) this.side = off >= 0 ? 1 : -1;
      c.yaw = wrapAngle(c.yaw + easeTo(0, angleDelta(c.yaw, line + this.side * deg(52)), 0.16, deg(9)));
    } else if (this.recentreTo !== null) {
      const d = angleDelta(c.yaw, this.recentreTo); c.yaw = wrapAngle(c.yaw + easeTo(0, d, 0.4, deg(30)));
      if (Math.abs(d) < deg(1)) this.recentreTo = null;
    } else if (this.mode === 'parallel' && this.freeTicks === 0) {
      c.yaw = wrapAngle(c.yaw + easeTo(0, angleDelta(c.yaw, s.yaw), 0.3, deg(20)));
    } else if (this.freeTicks === 0) {
      if (this.assist > 0) {
        const d = angleDelta(c.yaw, s.yaw), facing = 1 - Math.abs(d) / Math.PI; // 0 = running at the lens
        const keen = Math.max(0, 2 * softResponse(0.35, facing) - 1); // no turn at all within about 34° of the lens
        c.yaw = wrapAngle(c.yaw + (d * keen * softResponse(0.5, s.speedRatio) * this.follow) / p.yawRate);
      }
      this.idle = s.speedRatio < 0.02 ? this.idle + 1 : 0;
      if (this.assist > 1 && this.idle > 20) c.yaw = wrapAngle(c.yaw + easeTo(0, angleDelta(c.yaw, s.yaw), 0.08, deg(4)));
    }
    c.yaw = wrapAngle(c.yaw + lookX);

    // --- pitch
    let goalPitch = p.pitch;
    if (locked) { const d = Math.max(60, dist(s.pos, s.target!)); goalPitch += clamp((s.pos.y - s.target!.y + 30) / d, -0.35, 0.3) * 0.5; }
    if (locked || this.freeTicks === 0) {
      const rate = locked ? 0.2 : s.speedRatio > 0.1 && this.assist > 0 ? 1 / 16 : this.recentreTo !== null ? 0.3 : 0;
      c.pitch += (goalPitch - c.pitch) * rate;
    }
    c.pitch = clamp(c.pitch + lookY, deg(-28), deg(68));
    this.lookX = lookX; this.lookY = lookY;

    // --- lens
    c.fov += (p.fov * (1 - 0.1 * s.tension) - c.fov) * 0.22;
    c.roll = stepTo(c.roll, this.mode === 'battle' ? this.side * deg(1.2) * s.tension : 0, deg(0.3));

    // --- obstacles: pull in at once, ease back out
    let room = this.wantDist;
    if (world) {
      const eye = eyeOf(c, this.wantDist), dir = { x: (eye.x - c.at.x) / this.wantDist, y: (eye.y - c.at.y) / this.wantDist, z: (eye.z - c.at.z) / this.wantDist };
      const rx = Math.cos(c.yaw) * 9, rz = -Math.sin(c.yaw) * 9;
      for (const [ox, oy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const from = { x: c.at.x + rx * ox * 0.5, y: c.at.y + oy * 4, z: c.at.z + rz * ox * 0.5 };
        const to = { x: eye.x + dir.x * 8 + rx * ox, y: eye.y + dir.y * 8 + oy * 7, z: eye.z + dir.z * 8 + rz * ox };
        const h = world.ray(from, to, Layer.All, true);
        if (h) room = Math.min(room, Math.max(26, h.dist - 9));
      }
    }
    this.clear = room < this.clear ? room : Math.min(room, this.clear + Math.max(5, (room - this.clear) * 0.16));
    c.dist = this.clear;
  }

  private tickShot(s: NonNullable<CameraController['shot']>) {
    const c = this.cur, d = Math.max(1, dist(s.eye, s.at));
    const yaw = yawTo(s.eye, s.at), pitch = Math.asin(clamp((s.eye.y - s.at.y) / d, -1, 1)), e = s.ease;
    c.at = lerp3(c.at, s.at, e); c.yaw = wrapAngle(lerpAngle(c.yaw, yaw, e)); c.pitch = lerp(c.pitch, pitch, e); c.dist = lerp(c.dist, d, e); c.fov = lerp(c.fov, s.fov, e); c.roll = 0;
    this.wantDist = this.clear = c.dist; this.freeTicks = 0;
    if (e >= 1) { if (dist(eyeOf(c, c.dist), eyeOf(this.prev, this.prev.dist)) > 60) { copyState(this.prev, c); this.cut = true; } }
  }

  /** Display state. Free-look is applied without waiting for the next tick, so the mouse stays 1:1 at any frame rate. */
  view(alpha: number, pending = { x: 0, y: 0 }, time = 0): CameraView {
    const a = this.prev, b = this.cur, r = 1 - alpha;
    const free = !this.shot;
    const s: State = {
      at: lerp3(a.at, b.at, alpha), yaw: lerpAngle(a.yaw, b.yaw, alpha) + (free ? this.lookX * r + pending.x : 0),
      pitch: clamp(lerp(a.pitch, b.pitch, alpha) + (free ? this.lookY * r + pending.y : 0), deg(-28), deg(68)),
      dist: lerp(a.dist, b.dist, alpha), fov: lerp(a.fov, b.fov, alpha), roll: lerp(a.roll, b.roll, alpha),
    };
    const eye = eyeOf(s, s.dist);
    if (this.shakeLeft > 0 && !this.calm) {
      const k = this.shakePow * (this.shakeLeft / this.shakeLen);
      const ox = Math.sin(time * 61) * k, oy = Math.sin(time * 83 + 1) * k;
      eye.x += Math.cos(s.yaw) * ox; eye.z -= Math.sin(s.yaw) * ox; eye.y += oy; s.at.y += oy * 0.6;
    }
    return { eye, at: s.at, fov: s.fov, roll: this.calm ? 0 : s.roll, yaw: s.yaw, pitch: s.pitch, dist: s.dist };
  }
}
function copyState(d: State, s: State) { copy(d.at, s.at); d.yaw = s.yaw; d.pitch = s.pitch; d.dist = s.dist; d.fov = s.fov; d.roll = s.roll; }
/** `yaw` is the look heading, positive pitch looks down. */
export function eyeOf(s: { at: Vec3; yaw: number; pitch: number }, d: number): Vec3 {
  const h = Math.cos(s.pitch) * d;
  return { x: s.at.x - Math.sin(s.yaw) * h, y: s.at.y + Math.sin(s.pitch) * d, z: s.at.z - Math.cos(s.yaw) * h };
}
/** Is a world point inside the view cone? (tests + target visibility) */
export function project(v: CameraView, p: Vec3, aspect = 16 / 9): { x: number; y: number; z: number } {
  const f = { x: v.at.x - v.eye.x, y: v.at.y - v.eye.y, z: v.at.z - v.eye.z }, l = Math.hypot(f.x, f.y, f.z) || 1;
  f.x /= l; f.y /= l; f.z /= l;
  const rl = Math.hypot(f.x, f.z) || 1, r = { x: -f.z / rl, y: 0, z: f.x / rl };
  const u = { x: r.y * f.z - r.z * f.y, y: r.z * f.x - r.x * f.z, z: r.x * f.y - r.y * f.x };
  const q = { x: p.x - v.eye.x, y: p.y - v.eye.y, z: p.z - v.eye.z };
  const z = q.x * f.x + q.y * f.y + q.z * f.z, t = Math.tan((v.fov * Math.PI) / 360) * Math.max(1e-3, z);
  return { x: (q.x * r.x + q.y * r.y + q.z * r.z) / (t * aspect), y: (q.x * u.x + q.y * u.y + q.z * u.z) / t, z };
}
