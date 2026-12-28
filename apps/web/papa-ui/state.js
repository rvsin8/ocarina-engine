import { objective } from '@gameplay/quest';
import { hostTalk, CAST } from '@world/npcs/cast';

// Take values, never references to mutable inventory or store objects.
export function readState(game, slots = [], sampleDialogue = false) {
  const {save, player, dialogue} = game;
  const line = sampleDialogue ? hostTalk(game)[0] : dialogue.line;
  return {
    scene:game.scene.name, objective:objective(save),
    health:player.health / 4, maxHealth:player.maxHealth / 4,
    coins:save.coins, snacks:save.snacks, keys:save.keys.hollow ?? 0,
    equipped:save.equipped, items:[...save.items],
    action:dialogue.open || game.cutscene ? '' : player.prompt,
    speaker:line?.who ?? (sampleDialogue ? CAST['peach-turban'].name : dialogue.speaker?.name),
    liveDialogue:dialogue.open, dialogue:line?.text, choices:dialogue.complete ? line?.choices?.map(c=>c.label) : [],
    hero:globalThis.papaAsset?.('portraits/'+save.hero+'.webp') ?? '/portraits/'+save.hero+'.webp',
    position:{x:player.pos.x,z:player.pos.z}, slots,
    gamepad:!!navigator.getGamepads?.().some(Boolean)
  };
}
