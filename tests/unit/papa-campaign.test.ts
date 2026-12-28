import { beforeAll, describe, expect, it } from 'vitest';
import { CollisionWorld } from '@engine/physics/collision-world';
import { newCampaign } from '@gameplay/inventory/save';
import { PapaBot } from '../support/papa-bot';
beforeAll(async () => { await CollisionWorld.init(); });
describe('The Last Light of Karwal', () => {
  it('Chapter 2 runs from the photograph to the canal', () => { const s = newCampaign(); s.papa!.ch = 2; const b = new PapaBot(s); const ok = b.until((g) => g.save.papa!.ch > 2, 30000); console.log(b.log.join(' ')); expect(ok, b.report).toBe(true); }, 200000);
  it('Chapter 1 can be played to the photograph', () => { const b = new PapaBot(); const ok = b.until((g) => g.save.papa!.ch > 1, 14000); expect(ok, b.report).toBe(true); console.log(b.log.join(' ')); expect(b.g.save.papa!.bits).toContain('nickname'); }, 120000);
});
