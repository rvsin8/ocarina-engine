import type { SceneData } from '@world/scenes/builder';

/** Write contact values to the second channel of an interleaved RG mask. */
export function contactShade(data: Pick<SceneData, 'groundEdges'>, pixels: Uint8Array, n: number): void;
