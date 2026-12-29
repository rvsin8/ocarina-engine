import type { Scene } from 'three';
import type { Vec3 } from '@engine/core/math';
import type { SceneData } from '@world/scenes/builder';

interface AtmosphereSource {
  scene: Pick<SceneData, 'env' | 'halos' | 'terrain'>;
  sceneId: string;
  player: { pos: Vec3 };
  camera: { calm: boolean };
}

export function winterAir(scene: Scene, game: AtmosphereSource, high: boolean, hasWater?: boolean): {
  update(seconds: number): void;
  dispose(): void;
};
