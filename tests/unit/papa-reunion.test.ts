import { beforeAll, describe, expect, it } from 'vitest';
import { distXZ } from '@engine/core/math';
import { neutralInput } from '@engine/input/input';
import { CollisionWorld } from '@engine/physics/collision-world';
import { newCampaign } from '@gameplay/inventory/save';
import { CHAPTERS } from '@gameplay/papa/stage';
import { PapaBot } from '../support/papa-bot';

beforeAll(async () => { await CollisionWorld.init(); });

function reachDoorstep() {
  const save = newCampaign();
  save.papa!.ch = 8;
  save.papa!.beat = CHAPTERS[7].beats.findIndex((beat) => beat.id === 'home');
  const bot = new PapaBot(save);
  expect(bot.until((g) => g.phase === 'play' && !!bot.stage?.ready, 60)).toBe(true);
  const stage = bot.stage!;
  expect(stage.beat?.id).toBe('home');
  const target = stage.beat!.at!(stage)!;
  bot.g.player.teleport({ ...target, y: bot.g.scene.height(target.x, target.z) }, 0);
  return { game: bot.g, papa: stage.folk['orange-turban-elder'] };
}

describe('Chapter 8 reunion', () => {
  it('starts the reunion after a bounded wait when Papa is still far behind', () => {
    const { game, papa } = reachDoorstep();
    for (let i = 0; i < 61; i++) game.step(neutralInput());
    expect(game.dialogue.open).toBe(false);
    expect(distXZ(papa.pos, game.player.pos)).toBeGreaterThan(150);
    game.step(neutralInput());
    expect(game.dialogue.line?.text).toBe('There you are. Both of you.');
  });

  it('starts at once when Papa is already beside the player', () => {
    const { game, papa } = reachDoorstep();
    papa.put({ ...game.player.pos, x: game.player.pos.x + 44 });
    game.step(neutralInput());
    expect(game.dialogue.line?.text).toBe('There you are. Both of you.');
  });
});
