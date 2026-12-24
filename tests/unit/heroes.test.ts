import { beforeAll, expect, it } from 'vitest';
import { Game } from '@gameplay/game';
import { newSave } from '@gameplay/inventory/save';
import { quest } from '@gameplay/quest';
import { SCENES } from '@world/scenes';
import { HEROES } from '@world/npcs/cast';
import { Cat } from '@engine/core/actor';
import { Npc } from '@gameplay/npcs/npc';
import { Bot } from '../support/bot';
import { init, makeInput } from './harness';
beforeAll(init);

// Whoever you play as is taken out of the village, so somebody else has to do their job.
it('whoever you pick, the host, the snack seller and the trainer are at their posts, and nobody is in two places', () => {
  for (const hero of HEROES) {
    const g = new Game(SCENES, { ...newSave(), hero }); for (let i = 0; i < 3; i++) g.step(makeInput(0, 0)); const npcs = g.actors.in(Cat.Npc).filter((a): a is Npc => a instanceof Npc), who = npcs.map((n) => n.who);
    for (const [post, x, z] of [['host', 20, -136], ['snacks', 160, 318], ['trainer', -820, 190]] as const) expect(npcs.some((n) => n.o.talk && Math.hypot(n.pos.x - x, n.pos.z - z) < 5), `${post} for ${hero}`).toBe(true);
    expect(who, hero).not.toContain(hero); expect(new Set(who).size, hero).toBe(who.length);
  }
});
it.each(['peach-turban', 'white-shirt-host', 'party-hat', 'navy-tee-cap'])('%s can start the quest and leave by the north gate', (hero) => {
  const g = new Game(SCENES, { ...newSave(), hero }), b = new Bot(g); b.wait(20); b.settle(); b.go(60, -210); b.use(b.find('npc', { x: 20, z: -136 }), 'Talk'); b.settle(); expect(quest.has(g.save, 'started')).toBe(true);
  b.path([[240, -60], [230, 160], [60, 480], [40, 900], [0, 1300]]); b.go(0, 1520, { tol: 5 }); b.until(() => g.sceneId === 'field' && g.phase === 'play', 'field');
});
