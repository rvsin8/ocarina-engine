import type { Game } from '@gameplay/game';
import type { Stage } from '@gameplay/papa/stage';
/**
 * Bots steer by map, so they never notice that a player could not see. This watches the picture for them: while the player has control,
 * the view has to be on them, above the ground, and not behind something solid for long.
 */
export class Eye {
  worst = { away: 0, hidden: 0, under: 0 }; where = { away: '', hidden: '', under: '' }; ticks = 0; hiddenTicks = 0; private run = { away: 0, hidden: 0, under: 0 };
  constructor(private g: Game) {}
  look() {
    const g = this.g, s = g.actors.find((a) => a.type === 'stage') as Stage | null; if (g.phase !== 'play' || g.dialogue.open || g.panel || s?.mode || g.player.state === 'scripted' || !g.sceneId.startsWith('k-')) { this.run = { away: 0, hidden: 0, under: 0 }; return; }
    this.ticks++; const v = g.camera.view(1), p = g.player.pos, head = { x: p.x, y: p.y + 40, z: p.z }, hit = g.col.ray(v.eye, head, undefined, true);
    this.note('away', Math.hypot(v.at.x - p.x, v.at.z - p.z) > 420); this.note('under', v.eye.y < g.scene.height(v.eye.x, v.eye.z) - 4); const hid = !!hit && hit.dist < Math.hypot(v.eye.x - head.x, v.eye.y - head.y, v.eye.z - head.z) - 24; this.hiddenTicks += +hid; this.note('hidden', hid);
  }
  private note(k: 'away' | 'hidden' | 'under', on: boolean) { if (!on) { this.run[k] = 0; return; } if (++this.run[k] > this.worst[k]) { this.worst[k] = this.run[k]; const p = this.g.player.pos, q = this.g.save.papa!; this.where[k] = `${this.g.sceneId} ${q.ch}.${q.beat} at ${(p.x / 36).toFixed(0)},${(-p.z / 36).toFixed(0)}`; } }
}
