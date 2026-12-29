import type { Material } from 'three';
export const glsl: (hex: string) => string;
// The edit receives three.js's shader object: uniforms and the two sources.
export function extend(material: Material, key: string, edit: (shader: any) => void): () => void;
export const after: (source: string, chunk: string, code: string) => string;
