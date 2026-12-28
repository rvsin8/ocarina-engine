import type { BufferAttribute, BufferGeometry, Mesh } from 'three';
export interface Kit { levels: { start: number; count: number }[]; index: BufferAttribute; stock: BufferAttribute }
export const reducer: { supported: boolean; ready: Promise<void> };
export function simplify(g: BufferGeometry): Kit | null;
export function detail(world: any, options: any): { hero: unknown; settle(): Promise<void>; dispose(): void };
export function coarsens(mesh: Mesh): boolean;
