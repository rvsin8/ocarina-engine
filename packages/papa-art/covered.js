// What clothing hides. Every body here is one skin with a whole second surface inside it: legs under trousers, a chest under a
// shirt. Close up the cloth is fine enough to keep them in. Ten steps off, drawn with a few hundred triangles, a bent knee
// pushes straight through it. So the coarse versions leave out what cannot be seen.
//
// A triangle is covered if a ray along its normal, and four more leaning out from it, all meet the inside of another surface
// within reach. Meeting the outside of one is only an arm beside a chest or one leg beside the other, and doesn't count.
const REACH = .08, CELL = .0175, LEAN = [[0, 0], [.9, 0], [-.9, 0], [0, .9], [0, -.9]];

/** One flag per triangle. Yields as it goes, so the work can be spread between frames. `ix` indexes `xyz`; reach is a share of the figure's height. */
export function* covered(ix, xyz) {
  const n = ix.length / 3, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < xyz.length; i++) { const d = i % 3, v = xyz[i]; if (v < lo[d]) lo[d] = v; if (v > hi[d]) hi[d] = v; }
  const tall = Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) || 1, reach = REACH * tall, C = CELL * tall, dim = lo.map((l, d) => Math.floor((hi[d] - l) / C) + 1), cell = (d, v) => Math.min(dim[d] - 1, Math.max(0, Math.floor((v - lo[d]) / C)));
  const head = new Int32Array(dim[0] * dim[1] * dim[2]).fill(-1), next = [], item = [];
  for (let t = 0; t < n; t++) {
    const a = ix[t * 3] * 3, b = ix[t * 3 + 1] * 3, c = ix[t * 3 + 2] * 3, r = []; for (let d = 0; d < 3; d++) r.push(cell(d, Math.min(xyz[a + d], xyz[b + d], xyz[c + d])), cell(d, Math.max(xyz[a + d], xyz[b + d], xyz[c + d])));
    for (let x = r[0]; x <= r[1]; x++) for (let y = r[2]; y <= r[3]; y++) for (let z = r[4]; z <= r[5]; z++) { const k = (x * dim[1] + y) * dim[2] + z; next.push(head[k]); item.push(t); head[k] = next.length - 1; }
    if (t % 1500 === 1499) yield;
  }
  const inside = (ox, oy, oz, dx, dy, dz, self) => {
    let best = reach, back = false, last = -1;
    for (let s = 0; s <= best + C; s += C / 2) {
      const px = ox + dx * s, py = oy + dy * s, pz = oz + dz * s; if (px < lo[0] || py < lo[1] || pz < lo[2] || px > hi[0] || py > hi[1] || pz > hi[2]) break;
      const k = (cell(0, px) * dim[1] + cell(1, py)) * dim[2] + cell(2, pz); if (k === last) continue; last = k;
      for (let e = head[k]; e >= 0; e = next[e]) {
        const t = item[e]; if (t === self) continue; const a = ix[t * 3] * 3, b = ix[t * 3 + 1] * 3, c = ix[t * 3 + 2] * 3, ax = xyz[a], ay = xyz[a + 1], az = xyz[a + 2], ux = xyz[b] - ax, uy = xyz[b + 1] - ay, uz = xyz[b + 2] - az, vx = xyz[c] - ax, vy = xyz[c + 1] - ay, vz = xyz[c + 2] - az;
        const qx = dy * vz - dz * vy, qy = dz * vx - dx * vz, qz = dx * vy - dy * vx, det = ux * qx + uy * qy + uz * qz; if (Math.abs(det) < 1e-14) continue;
        const wx = ox - ax, wy = oy - ay, wz = oz - az, u = (wx * qx + wy * qy + wz * qz) / det; if (u < 0 || u > 1) continue;
        const rx = wy * uz - wz * uy, ry = wz * ux - wx * uz, rz = wx * uy - wy * ux, v = (dx * rx + dy * ry + dz * rz) / det; if (v < 0 || u + v > 1) continue;
        const h = (vx * rx + vy * ry + vz * rz) / det; if (h > tall * 5e-5 && h < best) { best = h; back = det < 0; }
      }
    }
    return back;
  };
  const hid = new Uint8Array(n);
  for (let t = 0; t < n; t++) {
    if (t % 250 === 249) yield;
    const a = ix[t * 3] * 3, b = ix[t * 3 + 1] * 3, c = ix[t * 3 + 2] * 3, ux = xyz[b] - xyz[a], uy = xyz[b + 1] - xyz[a + 1], uz = xyz[b + 2] - xyz[a + 2], vx = xyz[c] - xyz[a], vy = xyz[c + 1] - xyz[a + 1], vz = xyz[c + 2] - xyz[a + 2]; let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz), m = Math.hypot(ux, uy, uz); if (!l || !m) { hid[t] = 1; continue; } nx /= l; ny /= l; nz /= l;
    const ox = (xyz[a] + xyz[b] + xyz[c]) / 3, oy = (xyz[a + 1] + xyz[b + 1] + xyz[c + 1]) / 3, oz = (xyz[a + 2] + xyz[b + 2] + xyz[c + 2]) / 3, sx = ux / m, sy = uy / m, sz = uz / m, tx = ny * sz - nz * sy, ty = nz * sx - nx * sz, tz = nx * sy - ny * sx;
    hid[t] = LEAN.every(([g, h]) => { const dx = nx + sx * g + tx * h, dy = ny + sy * g + ty * h, dz = nz + sz * g + tz * h, L = Math.hypot(dx, dy, dz); return inside(ox, oy, oz, dx / L, dy / L, dz / L, t); }) ? 1 : 0;
  }
  return hid;
}

/** Which vertices any uncovered triangle touches, counting vertices at the same spot as one, and the share of triangles covered. */
export function* uncovered(ix, xyz) {
  const hid = yield* covered(ix, xyz), n = xyz.length / 3, spot = new Map(), id = new Int32Array(n); let lo = 1e9, hi = -1e9, sum = 0; for (const v of xyz) { if (v < lo) lo = v; if (v > hi) hi = v; }
  const k = 131071 / (hi - lo || 1); for (let i = 0; i < n; i++) { const key = (Math.round((xyz[i * 3] - lo) * k) * 131072 + Math.round((xyz[i * 3 + 1] - lo) * k)) * 131072 + Math.round((xyz[i * 3 + 2] - lo) * k); let v = spot.get(key); if (v === undefined) spot.set(key, v = spot.size); id[i] = v; }
  const open = new Uint8Array(spot.size); for (let t = 0; t < hid.length; t++) { if (hid[t]) sum++; else open[id[ix[t * 3]]] = open[id[ix[t * 3 + 1]]] = open[id[ix[t * 3 + 2]]] = 1; }
  return { share: sum / hid.length, at: i => open[id[i]] === 1 };
}
