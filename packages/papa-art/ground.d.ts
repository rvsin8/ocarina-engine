import type { DataTexture, Vector4 } from 'three';
export function footprint(data: { batches: readonly { mat: string; pos: ArrayLike<number>; idx: ArrayLike<number> }[]; height: (x: number, z: number) => number }, kinds: Set<string>, finest?: number): { t: DataTexture; w: number; h: number; cell: number; at: Vector4 } | null;
export function litterRelief(size?: number): DataTexture;
