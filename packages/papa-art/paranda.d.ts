import type { Object3D } from 'three';

export function paranda(chest: Object3D, head: Object3D, high: boolean): {
  update(): void;
  dispose(): void;
};
