import { readFileSync } from 'node:fs'; import * as T from 'three'; import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

const KIND = { 5120: [Int8Array, 127], 5121: [Uint8Array, 255], 5122: [Int16Array, 32767], 5123: [Uint16Array, 65535], 5125: [Uint32Array, 1], 5126: [Float32Array, 1] } as const, SIZE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 } as const;
/** The first shape in one of our packed models: outline, texture position, surface direction. No pictures. */
export async function shapeOf(file: string) {
  await MeshoptDecoder.ready; const b = readFileSync(file), n = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + n).toString()), bin = new Uint8Array(b.subarray(28 + n));
  const read = (i: number) => {
    const a = j.accessors[i], v = j.bufferViews[a.bufferView], x = v.extensions?.EXT_meshopt_compression, [Kind, most] = KIND[a.componentType as keyof typeof KIND], size = SIZE[a.type as keyof typeof SIZE]; let data: Uint8Array, stride: number;
    if (x) { data = new Uint8Array(x.count * x.byteStride); MeshoptDecoder.decodeGltfBuffer(data, x.count, x.byteStride, bin.subarray(x.byteOffset ?? 0, (x.byteOffset ?? 0) + x.byteLength), x.mode, x.filter); stride = x.byteStride; }
    else { data = bin.slice(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength); stride = v.byteStride ?? size * Kind.BYTES_PER_ELEMENT; }
    const all = new Kind(data.buffer as ArrayBuffer), step = stride / Kind.BYTES_PER_ELEMENT, at = (a.byteOffset ?? 0) / Kind.BYTES_PER_ELEMENT, out = new Float32Array(a.count * size), by = a.normalized ? most : 1;
    for (let k = 0; k < a.count; k++) for (let q = 0; q < size; q++) out[k * size + q] = all[at + k * step + q]! / by; return { out, size };
  };
  const p = j.meshes[0].primitives[0], g = new T.BufferGeometry(); for (const [name, key] of [['position', 'POSITION'], ['uv', 'TEXCOORD_0'], ['normal', 'NORMAL'], ['skinIndex', 'JOINTS_0']] as const) { const { out, size } = read(p.attributes[key]); g.setAttribute(name, new T.BufferAttribute(out, size)); }
  if (p.attributes.TEXCOORD_1 != null) {
    const { out, size } = read(p.attributes.TEXCOORD_1);
    g.setAttribute('uv1', new T.BufferAttribute(out, size));
  }
  g.setIndex(new T.BufferAttribute(Uint32Array.from(read(p.indices).out), 1)); return g;
}
