import { Actor, Cat, makeView } from '@engine/core/actor';
import type { Play } from '@gameplay/context';
import type { SceneBuilder } from '../builder';
import { at } from './common';
import { gateZ, reaches } from './banks';

// Unlit glass floats are optional. Catch them with the beam on either bank.
// The same light travels down the water again on the other side of the wall.
class Float extends Actor<Play> {
  readonly cat = Cat.Prop;
  readonly type = 'glass-float';
  view = makeView('crystal', { ch: { on: 0 } });
  update() {}
}

export function floats(b: SceneBuilder) {
  const patterns = [
    [-1, 1],
    [1, -1, 1],
    [-1, -1, 1],
    [1, 1, -1],
    [-1, 1, -1, 1],
    [1, -1],
  ];
  const groups = reaches.map((_, i) =>
    patterns[i].map((side, j) => {
      const z = gateZ(i) + 1100 - (720 * j) / (patterns[i].length - 1);
      const lamp = new Float(at(side * 158, z, -20));
      b.cyl(side * 158, -32, z, 20, 24, 12, { mat: 'timber', solid: false });
      b.actor(() => lamp);
      return lamp;
    }),
  );
  return (p: Play, i: number, z: number, aim: number, wall: boolean) => {
    const group = groups[i];
    for (const lamp of group) {
      if (lamp.view.ch.on) continue;
      const d = lamp.pos.z - z;
      if (Math.abs(d) < 240 && p.tick % 32 === 0) p.fx('ripple', at(lamp.pos.x, lamp.pos.z, -24));
      if (Math.abs(d + 65) > 88 || Math.sign(lamp.pos.x) !== aim) continue;
      lamp.view.ch.on = 1;
      p.fx('sparkle', lamp.focusPoint);
      p.fx('ripple', at(lamp.pos.x, lamp.pos.z, -24), { scale: 2 });
      p.sfx('crystal', lamp.pos, 0.52, 0.8);
      if (!wall && group.every((a) => a.view.ch.on)) {
        for (const a of group) p.fx('ring', a.focusPoint);
        p.sfx('canal.cheer', undefined, 0.45);
      }
    }
  };
}
