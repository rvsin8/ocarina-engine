import { CollisionWorld } from '@engine/physics/collision-world';
import { Btn, makeInput } from '@engine/input/input';
import { Game, SceneBuild } from '@gameplay/game';
import { newSave, SaveStore, SaveData } from '@gameplay/inventory/save';
import { buildLab } from '@world/scenes/lab';
import type { Vec3 } from '@engine/core/math';

let ready: Promise<void> | null = null;
export const init = () => (ready ??= CollisionWorld.init());
export function lab(at?: Partial<Vec3>, yaw = 0, extra: Record<string, SceneBuild> = {}, save: Partial<SaveData> = {}, store: SaveStore | null = null) {
  const g = new Game({ lab: buildLab, ...extra }, { ...newSave(), scene: 'lab', spawn: 'start', ...save }, store);
  if (at) place(g, at, yaw);
  g.step(makeInput(0, 0));
  return g;
}
export function place(g: Game, at: Partial<Vec3>, yaw = 0) { g.player.teleport({ x: 0, y: 0, z: 0, ...at }, yaw); g.player.reset(); g.camera.snapBehind(g.player.cameraSubject()); }
/** Stick is camera-relative; pin the camera so `up` keeps meaning `yaw`. */
export function hold(g: Game, x: number, y: number, ticks: number, held = 0, each?: (i: number) => void, camYaw = 0) {
  for (let i = 0; i < ticks; i++) { g.camera.cur.yaw = camYaw; g.step(makeInput(x, y, held)); each?.(i); }
}
export function tap(g: Game, btn: number, x = 0, y = 0, held = 0, camYaw = 0) { g.camera.cur.yaw = camYaw; g.step(makeInput(x, y, btn | held, btn)); }
export { Btn, makeInput };
