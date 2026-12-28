import type { BufferGeometry } from 'three';
export type TreeSpecies = 'tahli' | 'neem' | 'kikar' | 'safeda' | 'bohr' | 'kachnar' | 'khajoor' | 'plane';
export function growTree(kind: TreeSpecies, seed?: number, far?: boolean): BufferGeometry;
