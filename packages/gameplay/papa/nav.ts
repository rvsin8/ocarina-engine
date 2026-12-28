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
  /** A* over eight neighbours, then pulled straight. Empty when there is no way. */
  path(from: { x: number; z: number }, to: { x: number; z: number }, max = 260000): Vec3[] {
    const s = this.near(from.x, from.z), g = this.near(to.x, to.z); if (s < 0 || g < 0) return []; const W = this.w, gx = g % W, gz = (g / W) | 0, cost = new Map<number, number>([[s, 0]]), came = new Map<number, number>(), done = new Set<number>();
    const heap: [number, number][] = [], push = (f: number, n: number) => { let i = heap.length; heap.push([f, n]); while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
    const pop = () => { const top = heap[0], last = heap.pop()!; if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = i * 2 + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top[1]; };
    const h = (n: number) => { const a = Math.abs((n % W) - gx), b = Math.abs(((n / W) | 0) - gz); return Math.max(a, b) + 0.414 * Math.min(a, b); }; push(h(s), s);
    while (heap.length && done.size < max) {
      const n = pop(); if (n === g) break; if (done.has(n)) continue; done.add(n); const x = n % W, z = (n / W) | 0, c = cost.get(n)!;
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dz) continue; const a = x + dx, b = z + dz; if (a < 0 || b < 0 || a >= W || b >= this.h) continue; const q = b * W + a; if (this.blocked[q] || done.has(q)) continue; if (dx && dz && (this.blocked[z * W + a] || this.blocked[b * W + x])) continue; const k = c + (dx && dz ? 1.414 : 1); if (k < (cost.get(q) ?? 1e9)) { cost.set(q, k); came.set(q, n); push(k + h(q), q); } }
    }
    if (s !== g && !came.has(g)) return []; const cells: number[] = [g]; while (cells[cells.length - 1] !== s) cells.push(came.get(cells[cells.length - 1])!); cells.reverse();
    const p = cells.map((n) => ({ x: this.x0 + ((n % W) + 0.5) * this.cell, y: 0, z: this.z0 + (((n / W) | 0) + 0.5) * this.cell })), out: Vec3[] = []; let i = 0; while (i < p.length - 1) { let j = Math.min(p.length - 1, i + 60); while (j > i + 1 && !this.clear(p[i], p[j])) j--; out.push(p[j]); i = j; }
    // Standing too close to a wall: step off it first, or the straight line may run along the other side.
    if (!this.free(from.x, from.z)) out.unshift(p[0]); return out.length ? out : [p[p.length - 1]];
  }
  clear(a: { x: number; z: number }, b: { x: number; z: number }) { const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / (this.cell * 0.4)); for (let i = 0; i <= n; i++) if (!this.free(a.x + ((b.x - a.x) * i) / n, a.z + ((b.z - a.z) * i) / n)) return false; return true; }
}
