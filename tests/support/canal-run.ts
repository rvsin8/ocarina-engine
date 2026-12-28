import type { Game } from '@gameplay/game';
import { Btn } from '@engine/input/input';
import { bank, gapZ, gateZ, plateAt, rail, reaches } from '@world/scenes/gate/banks';
import { Bot } from './bot';

/** Plays *Who Held the Gate?* from whichever of its scenes the game is in, with sticks and buttons. */
export function crossCanal(g: Game) {
  const b = new Bot(g), go = (x: number, z: number) => { b.go(x, z, { tol: 8 }); b.wait(5); };
  b.wait(24);
  if (g.sceneId === 'gate-court') {
    if (g.dialogue.open) b.wait(124); go(0, 0); b.wait(25); go(0, -85); b.wait(156); go(125, -68); b.tap(Btn.Action); b.settle();
  }
  if (g.sceneId === 'gate-light') {
    for (let i = Number(g.save.spawn) || 0; i < reaches.length; i++) {
      reaches[i].gaps.forEach((side, j) => { const z = gapZ(i, j); go(side * 76, z + 60); go(side * 76, z - 65); });
      go(77, rail(i).z); b.tap(Btn.Action); b.wait(10); b.tap(Btn.Action); b.wait(9); b.tap(Btn.Action); b.wait(30); b.go(0, gateZ(i) - 143, { tol: 6 }); b.settle();
    }
  }
  if (g.sceneId === 'gate-wall') {
    const ghost = b.find('npc', { x: 0, z: 0 });
    for (let i = Number(g.save.spawn) || 0; i < reaches.length; i++) {
      reaches[i].winches.forEach((_, j) => { const { x, z } = bank(i, j); go(x, z + 58); for (let k = 0; k < 2; k++) { b.tap(Btn.Action); b.wait(28); } go(x, z - 155); });
      const { x, z } = plateAt(i); go(x, z); void ghost; b.until(() => g.save.spawn === String(i + 1) || g.sceneId === 'gate-home', 'crossing', 2400);
    }
    b.settle();
  }
  if (g.sceneId === 'gate-home') { if (g.save.spawn !== 'together') { b.wait(60); go(0, 0); b.until(() => g.save.spawn === 'together', 'wedge', 900); } b.go(0, -1760, { tol: 5 }); b.settle(); }
}
