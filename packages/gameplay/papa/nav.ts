import type { Vec3 } from '@engine/core/math';

/** Walkability on a coarse grid, for villagers finding their way and for the bots that test the game. */
export class Nav {
  readonly w: number; readonly h: number; readonly blocked: Uint8Array;
  constructor(readonly x0: number, readonly z0: number, x1: number, z1: number, readonly cell = 24) { this.w = Math.ceil((x1 - x0) / cell); this.h = Math.ceil((z1 - z0) / cell); this.blocked = new Uint8Array(this.w * this.h); }
  private i(x: number, z: number) { const a = Math.floor((x - this.x0) / this.cell), b = Math.floor((z - this.z0) / this.cell); return a < 0 || b < 0 || a >= this.w || b >= this.h ? -1 : b * this.w + a; }
  free(x: number, z: number) { const i = this.i(x, z); return i >= 0 && !this.blocked[i]; }
  /** Block or open a turned rectangle, grown by `pad`. */
  rect(x: number, z: number, w: number, d: number, yaw = 0, pad = 15, on = true) {
    const c = Math.cos(yaw), s = Math.sin(yaw), W = w / 2 + pad, D = d / 2 + pad, R = Math.hypot(W, D);
    for (let zz = z - R; zz <= z + R; zz += this.cell) for (let xx = x - R; xx <= x + R; xx += this.cell) {
      const i = this.i(xx, zz); if (i < 0) continue; const cx = this.x0 + ((i % this.w) + 0.5) * this.cell - x, cz = this.z0 + (Math.floor(i / this.w) + 0.5) * this.cell - z;
      if (Math.abs(cx * c - cz * s) <= W && Math.abs(cx * s + cz * c) <= D) this.blocked[i] = on ? 1 : 0;
    }
  }
  line(p: { x: number; z: number }[], half: number, on: boolean) { for (let k = 0; k + 1 < p.length; k++) { const a = p[k], b = p[k + 1], L = Math.hypot(b.x - a.x, b.z - a.z); this.rect((a.x + b.x) / 2, (a.z + b.z) / 2, half * 2, L + half, Math.atan2(b.x - a.x, b.z - a.z), 0, on); } }
  near(x: number, z: number): number { let i = this.i(x, z); if (i >= 0 && !this.blocked[i]) return i; const a = Math.floor((x - this.x0) / this.cell), b = Math.floor((z - this.z0) / this.cell); for (let r = 1; r < 14; r++) { let best = -1, d = 1e9; for (let q = -r; q <= r; q++) for (const [u, v] of [[a + q, b - r], [a + q, b + r], [a - r, b + q], [a + r, b + q]]) if (u >= 0 && v >= 0 && u < this.w && v < this.h && !this.blocked[(i = v * this.w + u)]) { const k = Math.hypot(this.x0 + (u + 0.5) * this.cell - x, this.z0 + (v + 0.5) * this.cell - z); if (k < d) { d = k; best = i; } } if (best >= 0) return best; } return -1; }
  // Search memory, kept between calls: a village-wide path must fit inside one frame.
  private g: Float32Array | null = null; private from_!: Int32Array; private seen!: Uint32Array; private shut!: Uint32Array; private run = 0; private hk: number[] = []; private hv: number[] = [];
  /** A* over eight neighbours, then pulled straight. Empty when there is no way. */
  path(from: { x: number; z: number }, to: { x: number; z: number }, max = 400000): Vec3[] {
    const s = this.near(from.x, from.z), t = this.near(to.x, to.z); if (s < 0 || t < 0) return []; const W = this.w, H = this.h, tx = t % W, tz = (t / W) | 0, B = this.blocked;
    if (!this.g) { const n = W * H; this.g = new Float32Array(n); this.from_ = new Int32Array(n); this.seen = new Uint32Array(n); this.shut = new Uint32Array(n); } const g = this.g, came = this.from_, seen = this.seen, shut = this.shut, run = ++this.run, K = this.hk, V = this.hv; K.length = V.length = 0;
    const h = (n: number) => { const a = Math.abs((n % W) - tx), b = Math.abs(((n / W) | 0) - tz); return 1.0005 * (Math.max(a, b) + 0.414 * Math.min(a, b)); };
    const push = (k: number, v: number) => { let i = K.length; K.push(k); V.push(v); while (i > 0) { const p = (i - 1) >> 1; if (K[p] <= k) break; K[i] = K[p]; V[i] = V[p]; i = p; } K[i] = k; V[i] = v; };
    const pop = () => { const top = V[0], k = K.pop()!, v = V.pop()!, n = K.length; if (n) { let i = 0; for (;;) { let c = i * 2 + 1; if (c >= n) break; if (c + 1 < n && K[c + 1] < K[c]) c++; if (K[c] >= k) break; K[i] = K[c]; V[i] = V[c]; i = c; } K[i] = k; V[i] = v; } return top; };
    g[s] = 0; came[s] = -1; seen[s] = run; push(h(s), s); let left = max, found = false;
    while (K.length && left-- > 0) {
      const n = pop(); if (n === t) { found = true; break; } if (shut[n] === run) continue; shut[n] = run; const x = n % W, z = (n / W) | 0, c = g[n];
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dz) continue; const a = x + dx, b = z + dz; if (a < 0 || b < 0 || a >= W || b >= H) continue; const q = b * W + a; if (B[q] || shut[q] === run) continue; if (dx && dz && (B[z * W + a] || B[b * W + x])) continue; const k = c + (dx && dz ? 1.414 : 1); if (seen[q] !== run || k < g[q]) { seen[q] = run; g[q] = k; came[q] = n; push(k + h(q), q); } }
    }
    if (!found) return []; const cells: number[] = []; for (let n = t; n >= 0; n = came[n]) cells.push(n); cells.reverse();
    const p = cells.map((n) => ({ x: this.x0 + ((n % W) + 0.5) * this.cell, y: 0, z: this.z0 + (((n / W) | 0) + 0.5) * this.cell })), out: Vec3[] = []; let i = 0; while (i < p.length - 1) { let j = Math.min(p.length - 1, i + 60); while (j > i + 1 && !this.clear(p[i], p[j])) j--; out.push(p[j]); i = j; }
    // Standing too close to a wall: step off it first, or the straight line may run along the other side.
    if (!this.free(from.x, from.z)) out.unshift(p[0]); return out.length ? out : [p[p.length - 1]];
  }
  clear(a: { x: number; z: number }, b: { x: number; z: number }) { const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / (this.cell * 0.4)); for (let i = 0; i <= n; i++) if (!this.free(a.x + ((b.x - a.x) * i) / n, a.z + ((b.z - a.z) * i) / n)) return false; return true; }
}
