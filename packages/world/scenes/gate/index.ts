import { distXZ } from '@engine/core/math';
import { Sign } from '@gameplay/puzzles/devices';
import type { Play } from '@gameplay/context';
import { quest } from '@gameplay/quest';
import { at } from './common';
import { court } from './court';
import { canal } from './canal';

export class Portrait extends Sign {
  constructor() {
    super(at(0, -170), 0, [], 'Remember', null, 54);
  }
  offer(p: Play) {
    if (distXZ(p.player.pos, this.pos) > 30 && !super.offer(p)) return null;
    return {
      label: quest.has(p.save, 'who-held-the-gate') ? 'Remember again' : 'Remember',
      priority: 7,
      run: () => p.goTo('gate-court'),
    };
  }
}

export const gateScenes = {
  'gate-court': () => court(false),
  'gate-light': () => canal(false),
  'gate-wall': () => canal(true),
  'gate-home': () => court(true),
};
