import type { Camera, PointLight } from 'three';
export function lantern(world: { lights?: { lights: PointLight[] } }, frames: ((camera?: Camera) => void)[], strength: number): () => void;
