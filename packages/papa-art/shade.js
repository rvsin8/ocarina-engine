import * as T from 'three';

/** Colour as a GLSL literal in the renderer's linear working space. */
export const glsl = hex => { const c = new T.Color(hex); return `vec3(${[c.r, c.g, c.b].map(v => v.toFixed(4)).join(', ')})`; };

/**
 * Add to a material without replacing what the engine already injected. `edit(shader)` runs after the
 * stock patch; the returned function puts the material back exactly as it was.
 */
export function extend(material, key, edit) {
  const before = material.onBeforeCompile, stock = material.customProgramCacheKey;
  // Materials outlive the places they are used in. When one comes back with an edit it has had before, the renderer takes the
  // program it already built and does not ask again, so what the program reads (a brick relief, a crop map) would still be the
  // last place's, which has been thrown away. Hand the new ones over here: walls lost their brick after a few chapters without this.
  const made = built.get(material) ?? built.set(material, new Map()).get(material);
  for (const uniforms of made.get(key) ?? []) edit({ uniforms, vertexShader: '', fragmentShader: '' });
  material.onBeforeCompile = function (shader, renderer) {
    before.call(this, shader, renderer); edit(shader);
    const list = made.get(key) ?? []; if (!list.includes(shader.uniforms)) list.push(shader.uniforms); made.set(key, list.slice(-4));
  };
  material.customProgramCacheKey = () => stock.call(material) + ':' + key;
  material.needsUpdate = true;
  return () => { material.onBeforeCompile = before; material.customProgramCacheKey = stock; material.needsUpdate = true; };
}
/** What each material's edited programs read, by edit. */
const built = new WeakMap();

/** Insert after a shader chunk, or say nothing and leave the stock look if the chunk is gone. */
export const after = (source, chunk, code) => source.replace(`#include <${chunk}>`, `#include <${chunk}>\n${code}`);

/** Tileable value noise, used only while painting textures. */
export function tileNoise(period, seed) {
  const g = new Float32Array(period * period);
  let s = seed >>> 0;
  for (let i = 0; i < g.length; i++) { s = Math.imul(s ^ (s >>> 15), 2246822519) + 3266489917 >>> 0; g[i] = ((s ^ (s >>> 13)) >>> 0) / 4294967296; }
  return (x, y) => {
    const X = Math.floor(x), Y = Math.floor(y), u = x - X, v = y - Y, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v), at = (i, j) => g[((j % period + period) % period) * period + (i % period + period) % period];
    return (at(X, Y) * (1 - a) + at(X + 1, Y) * a) * (1 - b) + (at(X, Y + 1) * (1 - a) + at(X + 1, Y + 1) * a) * b;
  };
}

/** Pack a height field and an extra channel as normal.xy, height, extra. Tiles in both directions. */
export function reliefTexture(size, sample, strength, anisotropy = 4) {
  const h = new Float32Array(size * size), extra = new Float32Array(size * size), d = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const [a, b] = sample((x + .5) / size, (y + .5) / size); h[y * size + x] = a; extra[y * size + x] = b; }
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = y * size + x, L = h[y * size + (x + size - 1) % size], R = h[y * size + (x + 1) % size], D = h[((y + size - 1) % size) * size + x], U = h[((y + 1) % size) * size + x];
    const nx = (L - R) * strength, ny = (D - U) * strength, l = 1 / Math.hypot(nx, ny, 1);
    d[i * 4] = 127.5 + 127.5 * nx * l; d[i * 4 + 1] = 127.5 + 127.5 * ny * l; d[i * 4 + 2] = 255 * Math.min(1, Math.max(0, h[i])); d[i * 4 + 3] = 255 * Math.min(1, Math.max(0, extra[i]));
  }
  const t = new T.DataTexture(d, size, size); t.wrapS = t.wrapT = T.RepeatWrapping; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.anisotropy = anisotropy; t.needsUpdate = true;
  return t;
}
