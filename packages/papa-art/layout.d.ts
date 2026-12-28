export const WATER: number;
export const canalZ: (x: number) => number;
export const BRIDGE: { x: number; z: number; yaw: number; length: number; deck(t: number): number };
export function canalAgrees(data: { height(x: number, z: number): number }): boolean;
export function bridgeLocal(x: number, z: number): [number, number];
export function onBridge(x: number, y: number, z: number): boolean;
