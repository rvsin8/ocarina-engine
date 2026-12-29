import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { Coverage, type Room, type Sitter } from '../../packages/engine/rendering/coverage';
import { extend } from '../../packages/papa-art/shade.js';

const at = (id: number, x: number, z: number, yaw: number, y = 55): Sitter => ({ id, eyes: { x, y, z }, yaw }), A = at(1, 0, 0, Math.PI / 2), B = at(2, 70, 0, -Math.PI / 2);
const room = (o: Partial<Room> = {}): Room => ({ speaker: A, listener: B, others: [], bulk: [], from: { x: 30, y: 80, z: 220 }, line: 1, blocked: () => Infinity, ground: () => 0, aspect: 16 / 9, calm: false, ...o });
/** Where a point lands in the picture: -1 to 1 each way, y up. */
const seen = (t: NonNullable<ReturnType<Coverage['frame']>>, p: { x: number; y: number; z: number }, aspect = 16 / 9) => { const c = new THREE.PerspectiveCamera(t.fov, aspect, 1, 5000); c.position.set(t.eye.x, t.eye.y, t.eye.z); c.lookAt(t.at.x, t.at.y, t.at.z); c.updateMatrixWorld(); return new THREE.Vector3(p.x, p.y, p.z).project(c); };

describe('how a conversation is filmed', () => {
  it('puts the speaker’s eyes in the upper part of the picture, clear of the words, on a wide screen and a phone held upright', () => {
    for (const aspect of [16 / 9, 9 / 19.5]) { const t = new Coverage().frame(room({ aspect }), 0.05)!, q = seen(t, A.eyes, aspect); expect(q.y).toBeGreaterThan(0.2); expect(q.y).toBeLessThan(0.75); expect(Math.abs(q.x)).toBeLessThan(0.6); }
  });
  it('shows the face, not the back of the head', () => {
    const t = new Coverage().frame(room(), 0.05)!; expect((t.eye.x - A.eyes.x) * Math.sin(A.yaw) + (t.eye.z - A.eyes.z) * Math.cos(A.yaw)).toBeGreaterThan(0);
    const alone = new Coverage().frame(room({ listener: null, speaker: at(1, 0, 0, 0) }), 0.05)!; expect(alone.eye.z).toBeGreaterThan(20);
    const turned = new Coverage().frame(room({ speaker: at(1, 0, 0, -Math.PI / 2) }), 0.05)!; expect(turned.eye.x).toBeLessThan(0);
  });
  it('stays on the same side of the two of them when the other one answers', () => {
    const c = new Coverage(), one = c.frame(room(), 0.05)!, two = c.frame(room({ speaker: B, listener: A, line: 2 }), 0.05)!; expect(Math.sign(one.eye.z)).toBe(1); expect(Math.sign(two.eye.z)).toBe(1); expect(two.eye.x).toBeLessThan(B.eyes.x);
  });
  it('goes round a wall, a buffalo and a third person, and gives the picture back when there is no clear view', () => {
    const open = new Coverage().frame(room(), 0.05)!, wall = (a: { x: number; z: number }, b: { x: number; z: number }) => (Math.min(a.z, b.z) < 12 && Math.max(a.z, b.z) > 12 ? 10 : Infinity), t = new Coverage().frame(room({ blocked: wall }), 0.05)!; expect(open.eye.z).toBeGreaterThan(12); expect(t.eye.z).toBeLessThan(12);
    const mid = { x: open.eye.x * 0.6, z: open.eye.z * 0.6 }; for (const o of [{ bulk: [{ ...mid, y: 62, r: 30 }] }, { others: [at(3, mid.x, mid.z, 0)] }]) { const v = new Coverage().frame(room(o), 0.05); expect(v && Math.hypot(v.eye.x - open.eye.x, v.eye.z - open.eye.z)).toBeGreaterThan(8); }
    expect(new Coverage().frame(room({ blocked: () => 4 }), 0.05)).toBeNull();
  });
  it('does not cut the head off somebody standing over a seated speaker', () => {
    let cut = 0, shots = 0; for (const gap of [40, 55, 70, 90]) for (const tall of [58, 63, 68]) for (const turn of [-0.5, 0, 0.5]) for (const z of [220, -220]) for (const aspect of [16 / 9, 9 / 19.5]) {
      const sat = at(1, 0, 0, Math.PI / 2 + turn, 36), up = at(2, gap, 0, -Math.PI / 2, tall), t = new Coverage().frame(room({ speaker: sat, listener: up, from: { x: 30, y: 80, z }, aspect }), 0.05); if (!t) continue; shots++;
      const head = seen(t, { ...up.eyes, y: tall + 3 }, aspect), chest = seen(t, { ...up.eyes, y: tall - 24 }, aspect); if (chest.z < 1 && Math.abs(chest.x) < 1 && Math.abs(chest.y) < 1 && head.y > 1) cut++;
    }
    expect(shots).toBeGreaterThan(130); expect(cut).toBe(0);
  });
  it('holds still for anyone who asked for a calmer camera', () => {
    const c = new Coverage(), a = c.frame(room({ calm: true }), 0.05)!, b = c.frame(room({ calm: true }), 4)!; expect(b.eye).toEqual(a.eye); const d = new Coverage(), e = d.frame(room(), 0.05)!, f = d.frame(room(), 4)!; expect(Math.hypot(f.eye.x - e.eye.x, f.eye.z - e.eye.z)).toBeGreaterThan(1);
  });
  it('never drops through the ground', () => { expect(new Coverage().frame(room({ ground: () => 60 }), 0.05)!.eye.y).toBeGreaterThan(74); });
});

describe('a material that comes back in a later chapter', () => {
  it('reads the new place’s texture, though the renderer kept the old program and last built the plain one', () => {
    const m = new THREE.MeshStandardMaterial(), shader = () => ({ uniforms: {} as Record<string, unknown>, vertexShader: '', fragmentShader: '' }), build = () => { const s = shader(); m.onBeforeCompile(s as never, null as never); return s; };
    const undo = extend(m, 'brick', (s) => { s.uniforms.uBrick = 'chapter 2'; }), village = build(); expect(village.uniforms.uBrick).toBe('chapter 2'); undo();
    const canal = build(); expect(canal.uniforms.uBrick).toBeUndefined();
    // Same program as Chapter 2, so three.js never asks again. It goes on reading from the table it built at the canal.
    extend(m, 'brick', (s) => { s.uniforms.uBrick = 'chapter 5'; }); expect(canal.uniforms.uBrick).toBe('chapter 5'); expect(village.uniforms.uBrick).toBe('chapter 5');
  });
});
