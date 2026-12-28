import type { Mesh, Scene, Texture } from 'three';
export function bridge(scene: Scene, options: { brick: Texture }): { mesh: Mesh; dispose(): void };
