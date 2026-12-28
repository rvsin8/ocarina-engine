import type { WorldRenderer } from '@engine/rendering/world-renderer';
import type { Game } from '@gameplay/game';

export interface PapaArt {
  readonly heroAttached?: boolean;
  settle?(): Promise<void>;
  update(seconds: number): void;
  dispose(): void;
}

export function mountArt(world: WorldRenderer, game: Game, quality?: 'high' | 'low'): PapaArt;
