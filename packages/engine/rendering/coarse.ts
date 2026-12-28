import * as THREE from 'three';

/** The coarser versions of a model, as ranges of one index list whose first range is the model itself. */
export interface Coarse { levels: { start: number; count: number }[]; index: THREE.BufferAttribute; stock: THREE.BufferAttribute }
interface Codec { ready: Promise<void>; decodeIndexBuffer(target: Uint8Array, count: number, size: number, source: Uint8Array): void }
const MARK = 0x52414f43; // "COAR"

/** Header: mark, vertices, indices in the model, how many versions; then indices and bytes for each; then the packed lists. */
export function packCoarse(kit: Pick<Coarse, 'levels' | 'index'>, vertices: number, encode: (list: Uint32Array) => Uint8Array): Uint8Array {
  const all = kit.index.array, base = kit.levels[0]!.count, rest = kit.levels.slice(1), lists = rest.map((l) => encode(Uint32Array.from(all.slice(l.start, l.start + l.count)))), head = 16 + rest.length * 8, out = new Uint8Array(head + lists.reduce((a, l) => a + l.length, 0)), v = new DataView(out.buffer);
  [MARK, vertices, base, rest.length].forEach((n, i) => v.setUint32(i * 4, n, true)); let at = head; rest.forEach((l, i) => { v.setUint32(16 + i * 8, l.count, true); v.setUint32(20 + i * 8, lists[i]!.length, true); out.set(lists[i]!, at); at += lists[i]!.length; }); return out;
}
/** Null if the file was made for some other version of the model: the coarse versions are then worked out on the spot instead. */
export function readCoarse(bytes: Uint8Array, stock: THREE.BufferAttribute, vertices: number, codec: Codec): Coarse | null {
  if (bytes.byteLength < 16) return null; const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), n = v.getUint32(12, true); if (v.getUint32(0, true) !== MARK || v.getUint32(4, true) !== vertices || v.getUint32(8, true) !== stock.count || n < 1 || n > 8) return null;
  const levels = [{ start: 0, count: stock.count }]; let total = stock.count, at = 16 + n * 8; for (let i = 0; i < n; i++) { const count = v.getUint32(16 + i * 8, true); levels.push({ start: total, count }); total += count; }
  const all = new (stock.array.constructor as new (n: number) => Uint32Array)(total); all.set(stock.array);
  for (let i = 0; i < n; i++) { const { start, count } = levels[i + 1]!, size = v.getUint32(20 + i * 8, true), list = new Uint32Array(count); codec.decodeIndexBuffer(new Uint8Array(list.buffer), count, 4, bytes.subarray(at, at + size)); all.set(list, start); at += size; }
  return { levels, index: new THREE.BufferAttribute(all, 1), stock };
}
