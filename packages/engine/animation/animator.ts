import { MOVE_SCALE } from '../core/math';
import { Clip, sampleClip } from './clip';
import { Pose, blendPose, newPose } from './pose';
import type { SkeletonDef } from './skeleton';

/**
 * Frame-counted clip player living in the simulation. Changing clip freezes the current pose and
 * morphs out of it at a constant rate; there is no graph of transitions to maintain.
 */
export class Animator {
  clip: Clip; frame = 0; speed = 1; end: number; loop: boolean; finished = false;
  pose: Pose; prevPose: Pose;
  private from: Pose; private tmp: Pose; private morph = 0; private morphRate = 1;
  /** Optional masked second layer (guarding, holding a lantern) blended after the base clip. */
  layer: { clip: Clip; frame: number; weight: number; target: number; mask: Float32Array } | null = null;

  constructor(readonly skel: SkeletonDef, first: Clip) {
    this.clip = first; this.end = first.len; this.loop = first.loop;
    this.pose = newPose(skel); this.prevPose = newPose(skel); this.from = newPose(skel); this.tmp = newPose(skel);
    sampleClip(first, 0, this.pose); this.prevPose.set(this.pose);
  }
  play(c: Clip, o: { speed?: number; from?: number; to?: number; morph?: number; loop?: boolean; restart?: boolean } = {}) {
    if (this.clip === c && !o.restart && this.loop && c.loop) { this.speed = o.speed ?? 1; return; }
    this.from.set(this.pose);
    this.clip = c; this.speed = o.speed ?? 1; this.loop = o.loop ?? c.loop;
    this.frame = o.from ?? (this.speed < 0 ? c.len : 0); this.end = o.to ?? (this.speed < 0 ? 0 : c.len);
    this.finished = false;
    const m = o.morph ?? 6;
    this.morph = m > 0 ? 1 : 0; this.morphRate = m > 0 ? 1 / m : 1;
  }
  /** Did playback cross `f` during the last advance? */
  crossed(f: number): boolean {
    const a = this.frame - this.speed * MOVE_SCALE, b = this.frame;
    if (this.loop && this.clip.len > 0) { const L = this.clip.len; for (const g of [f - L, f, f + L]) if (g > Math.min(a, b) && g <= Math.max(a, b)) return true; return false; }
    return f > Math.min(a, b) && f <= Math.max(a, b);
  }
  advance() {
    this.prevPose.set(this.pose);
    if (!this.finished) {
      this.frame += this.speed * MOVE_SCALE;
      if (this.loop) { const L = this.clip.len; if (this.frame >= L) this.frame -= L; else if (this.frame < 0) this.frame += L; }
      else if (this.speed >= 0 ? this.frame >= this.end : this.frame <= this.end) { this.frame = this.end; this.finished = true; }
    }
    this.evaluate();
  }
  /** Drive the pose from an externally computed one (procedural gait) while keeping morphs and layers. */
  advanceWith(p: Pose) { this.prevPose.set(this.pose); this.evaluate(p); }
  private evaluate(ext?: Pose) {
    if (ext) this.tmp.set(ext); else sampleClip(this.clip, this.frame, this.tmp);
    if (this.morph > 0) {
      this.morph = Math.max(0, this.morph - this.morphRate * MOVE_SCALE);
      const w = this.morph * this.morph * (3 - 2 * this.morph);
      blendPose(this.tmp, this.from, w, this.pose);
    } else this.pose.set(this.tmp);
    const l = this.layer;
    if (l) {
      l.weight += Math.sign(l.target - l.weight) * Math.min(Math.abs(l.target - l.weight), 0.34);
      l.frame += MOVE_SCALE;
      if (l.weight > 0) { sampleClip(l.clip, l.clip.loop ? l.frame : Math.min(l.frame, l.clip.len), this.tmp); blendPose(this.pose, this.tmp, l.weight, this.pose, l.mask); }
      else if (l.target === 0) this.layer = null;
    }
  }
  startMorph(ticks: number) { this.from.set(this.pose); this.morph = 1; this.morphRate = 1 / ticks; }
  setLayer(clip: Clip | null, mask?: Float32Array) {
    if (!clip) { if (this.layer) this.layer.target = 0; return; }
    if (this.layer?.clip === clip) { this.layer.target = 1; return; }
    this.layer = { clip, frame: 0, weight: this.layer?.weight ?? 0, target: 1, mask: mask ?? new Float32Array(this.skel.names.length).fill(1) };
  }
}
