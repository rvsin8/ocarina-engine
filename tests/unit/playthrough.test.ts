import { beforeAll, expect, it } from 'vitest';
import { Game } from '@gameplay/game';
import { newSave } from '@gameplay/inventory/save';
import { quest } from '@gameplay/quest';
import { SCENES } from '@world/scenes';
import { Btn } from '@engine/input/input';
import type { Warden } from '@gameplay/enemies/warden';
import { writeFileSync } from 'node:fs';
import { Bot } from '../support/bot';
import { init } from './harness';
beforeAll(init);

it('the whole quest can be finished with a stick and buttons', () => {
  const g = new Game(SCENES, newSave()), b = new Bot(g); b.wait(20); b.settle();
  // Cove: hear the host out, leave by the north gate.
  b.go(60, -210); b.use(b.find('npc', { x: 20, z: -136 }), 'Talk'); b.settle(); expect(quest.has(g.save, 'started')).toBe(true); b.note('host');
  b.path([[240, -60], [230, 160], [60, 480], [40, 900], [0, 1300]]); b.go(0, 1520, { tol: 5 }); b.until(() => g.sceneId === 'field' && g.phase === 'play', 'field'); b.note('field');
  // Oak hill crystal.
  b.path([[60, -1700], [190, -1250], [40, -900], [-500, -1100], [-820, -1050]]); b.clear(420); b.strike(b.find('crystal', { x: -980, z: -1090 }), 'sunA'); b.settle(); b.note('sunA');
  // Lake island by the stepping stones.
  b.path([[-500, -1100], [40, -900], [40, -720], [420, -760], [700, -640]]); for (const [x, z] of [[760, -590], [820, -540], [880, -500], [945, -520], [1005, -470], [1070, -490], [1130, -440], [1192, -452], [1290, -430]]) b.go(x, z, { tol: 14, peace: true });
  b.clear(260); b.strike(b.find('crystal', { x: 1400, z: -420 }), 'sunB'); b.settle(); b.note('sunB'); expect(g.flag('sunA') && g.flag('sunB')).toBe(true);
  // Back over the stones, across the bridge, up the road to the ruin.
  for (const [x, z] of [[1290, -430], [1192, -452], [1130, -440], [1070, -490], [1005, -470], [945, -520], [880, -500], [820, -540], [760, -590], [660, -680]]) b.go(x, z, { tol: 14, peace: true });
  b.path([[400, -740], [60, -720], [-58, -640], [-62, -464], [-70, -270], [-160, 60], [60, 560], [420, 1000], [600, 1480], [600, 1900]]); b.clear(400); b.go(600, 2010); b.go(600, 2190, { tol: 5 }); b.until(() => g.sceneId === 'hollow' && g.phase === 'play', 'hollow'); b.note('hollow');
  // Entry plate, hub, then west: lean the block onto its plate.
  b.clear(300); b.go(120, 40); b.wait(4); b.settle(); b.path([[0, 160], [0, 320], [0, 520], [-200, 640], [-250, 720], [-400, 720], [-490, 740], [-500, 800], [-560, 800]], { tol: 14 });
  for (let i = 0; i < 400 && !g.flag('w-plate'); i++) { if (g.cutscene) b.settle(); else b.toward(-560, 400); } b.settle(); b.note('block'); expect(g.flag('w-plate')).toBe(true);
  b.path([[-620, 760], [-700, 720], [-800, 720]], { tol: 16 }); b.clear(400); b.until(() => g.flag('w-clear'), 'west cleared'); b.go(-900, 720); b.wait(20); b.use(b.find('chest', { x: -950, z: 720 }), 'Open'); b.settle(); expect(g.save.keys.hollow).toBe(1); b.note('key');
  // East: the elite guard and the disc.
  b.path([[-700, 720], [-630, 770], [-480, 740], [-400, 720], [-150, 720], [0, 600], [180, 720], [250, 720]], { tol: 18 }); b.use(b.find('door', { x: 300, z: 720 }), 'Unlock'); b.wait(14); b.path([[400, 720], [560, 720]]); b.clear(500); b.until(() => g.flag('x-clear'), 'east cleared'); b.wait(20);
  b.go(760, 610); b.use(b.find('chest', { x: 760, z: 560 }), 'Open'); b.settle(); expect(g.save.items).toContain('disc'); expect(g.save.equipped).toBe('disc'); b.note('disc');
  // Chasm: ride, time the spikes, throw the disc at the crystal across the gap.
  b.path([[760, 860], [760, 980], [760, 1080], [760, 1125]], { tol: 14 }); b.settle(); const lift = b.find('platform', { x: 760, z: 1200 }); b.until(() => Math.abs(lift.pos.z - 1198) < 3, 'lift near', 600); b.go(760, 1198, { tol: 12, k: 0.8 }); b.until(() => Math.abs(lift.pos.z - 1392) < 4, 'lift far', 600); b.go(760, 1462, { tol: 14 });
  const sp = b.find('spikes', { x: 760, z: 1520 }); b.until(() => sp.view!.ch.up > 0.5, 'spikes up'); b.until(() => sp.view!.ch.up < 0.05, 'spikes down'); b.go(780, 1570, { tol: 10 }); b.note('spikes');
  const eye = b.find('crystal', { x: 982, z: 1725 }); b.lock(eye); b.throwDisc(); b.until(() => g.flag('bridge'), 'bridge crystal'); b.settle(); b.wait(50); b.unlock();
  b.path([[760, 1590], [760, 1720], [760, 1870]], { tol: 14 }); b.clear(300); b.go(760, 1905); b.use(b.find('chest', { x: 760, z: 1950 }), 'Open'); b.settle(); expect(g.save.bossKey.hollow).toBe(true); b.note('sun key');
  // Back to the hub and through the sun door.
  b.path([[760, 1870], [760, 1720], [760, 1575]], { tol: 14 }); b.until(() => sp.view!.ch.up > 0.5, 'spikes up'); b.until(() => sp.view!.ch.up < 0.05, 'spikes down'); b.go(760, 1462, { tol: 12 }); b.until(() => Math.abs(lift.pos.z - 1392) < 3, 'lift far', 600); b.go(760, 1392, { tol: 12, k: 0.8 }); b.until(() => Math.abs(lift.pos.z - 1198) < 4, 'lift near', 600);
  b.path([[760, 1110], [760, 900], [760, 760], [520, 720], [400, 720], [200, 760], [0, 880], [0, 960]], { tol: 18 }); b.use(b.find('door', { x: 0, z: 1020 }), 'Unlock'); b.wait(16); b.note('sun door'); b.path([[0, 1120], [0, 1260], [0, 1330]]); b.settle(); b.note('warden wakes');
  const w = b.find('warden') as unknown as Warden; b.duel(w); b.wait(100); b.settle(); b.note('warden down'); expect(g.flag('warden')).toBe(true);
  const e = b.find('ember'); b.go(e.pos.x, e.pos.z, { tol: 30 }); for (let i = 0; i < 400 && g.sceneId !== 'village'; i++) { if (b.p.prompt && b.p.prompt !== 'Sheathe') b.tap(Btn.Action); else if (g.dialogue.open) b.settle(); else b.step(); }
  b.until(() => g.sceneId === 'village' && g.phase === 'play', 'festival'); expect(g.save.won).toBe(true); b.note('festival');
  if (process.env.BOT_LOG) writeFileSync(process.env.BOT_LOG, b.log.join('\n'));
}, 60000);
