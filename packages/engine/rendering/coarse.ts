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
/** These files are optional. A stale or damaged copy must never prevent the original GLB from loading. */
export function readCoarse(bytes: Uint8Array, stock: THREE.BufferAttribute, vertices: number, codec: Codec): Coarse | null {
  if (bytes.byteLength < 16) return null;
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), n = v.getUint32(12, true);
  if (v.getUint32(0, true) !== MARK || v.getUint32(4, true) !== vertices || v.getUint32(8, true) !== stock.count || n < 1 || n > 8) return null;

  // Validate the directory against the loaded model before allocating or decoding anything.
  const head = 16 + n * 8;
  if (bytes.length < head) return null;
  const levels = [{ start: 0, count: stock.count }];
  let total = stock.count, end = head;
  for (let i = 0; i < n; i++) {
    const count = v.getUint32(16 + i * 8, true), size = v.getUint32(20 + i * 8, true);
    if (!count || count % 3 || count >= levels[i]!.count || !size || end + size > bytes.length) return null;
    levels.push({ start: total, count });
    total += count;
    end += size;
  }
  if (end !== bytes.length) return null;
  const all = new (stock.array.constructor as new (n: number) => Uint32Array)(total);
  all.set(stock.array);
  let at = head;
  for (let i = 0; i < n; i++) {
    const { start, count } = levels[i + 1]!, size = v.getUint32(20 + i * 8, true), list = new Uint32Array(count);
    try {
      codec.decodeIndexBuffer(new Uint8Array(list.buffer), count, 4, bytes.subarray(at, at + size));
    } catch {
      return null;
    }
    for (const index of list) if (index >= vertices) return null;
    all.set(list, start);
    at += size;
  }
  return { levels, index: new THREE.BufferAttribute(all, 1), stock };
}
