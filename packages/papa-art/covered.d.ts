export function covered(ix: ArrayLike<number>, xyz: ArrayLike<number>): Generator<undefined, Uint8Array, void>;
export function uncovered(ix: ArrayLike<number>, xyz: ArrayLike<number>): Generator<undefined, { share: number; at(i: number): boolean }, void>;
