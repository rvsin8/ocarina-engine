import type { WorldRenderer } from '@engine/rendering/world-renderer';
import type { Game } from '@gameplay/game';
import type { PapaArt } from './art';
export function mountKarwal(world: WorldRenderer, game: Game, quality?: 'high' | 'low', shared?: unknown, off?: Set<string>): PapaArt;
