import type { BufferGeometry, Mesh, Texture } from 'three';
export function dastarGeometry(high: boolean): BufferGeometry;
export const CLOTH: Record<string, string>;
export function clothMaterial(key: string, crease: Texture, o: Record<string, unknown>): Mesh['material'] & { color: { set(c: string): void } };
