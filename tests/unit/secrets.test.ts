import { beforeAll, describe, expect, it } from 'vitest';
import { Game } from '@gameplay/game';
import { newSave, SaveData } from '@gameplay/inventory/save';
import { quest } from '@gameplay/quest';
import { SCENES } from '@world/scenes';
import { Btn } from '@engine/input/input';
import { Bot } from '../support/bot';
import { init, place } from './harness';
beforeAll(init);
const at = (scene: string, spawn: string, x: number, y: number, z: number, yaw = 0, save: Partial<SaveData> = {}) => { const g = new Game(SCENES, { ...newSave(), scene, spawn, ...save }), b = new Bot(g); b.wait(4); place(g, { x, y, z }, yaw); b.wait(6); b.settle(); return { g, b }; };

describe('every optional reward can really be collected', () => {
  it('cove: pier chest', () => { const { g, b } = at('village', 'start', 0, 2, -480); b.path([[0, -780], [-60, -960]]); b.go(-110, b.find('chest', { x: -110, z: -1000 }).pos.z + 34, { tol: 8 }); b.use(b.find('chest', { x: -110, z: -1000 }), 'Open'); b.settle(); expect(g.save.coins).toBeGreaterThanOrEqual(20); });
  it('cove: stepping blocks by the yard', () => { const { g, b } = at('village', 'start', -800, 74, 440); const c = b.find('chest', { x: -1080, z: 440 }); for (const x of [-900, -990, -1060]) b.go(x, 440, { tol: 16 }); b.use(c, 'Open'); b.settle(); expect(g.flag('chest:steps')).toBe(true); });
  it('cove: grove ledge up the vines', () => { const { g, b } = at('village', 'start', 1120, 200, 480); b.go(1120, 545, { tol: 6, max: 120 }); for (let i = 0; i < 260 && b.p.pos.z < 590; i++) b.step(...up(g)); b.go(1180, 640, { tol: 20 }); b.use(b.find('chest', { x: 1210, z: 656 }), 'Open'); b.settle(); expect(g.save.heartBits).toBe(1); });
  it('cove: training yard', () => {
    const { g, b } = at('village', 'start', -960, 74, 130, Math.PI); const d = b.find('dummy', { x: -960, z: 90 }); const lock = () => { for (let i = 0; i < 10 && b.p.lock.target?.type !== 'dummy'; i++) { b.tap(Btn.Target); b.step(); } };
    b.go(-960, 134, { tol: 10 }); for (let i = 0; i < 3; i++) { b.toward(d.pos.x, d.pos.z, 0.5, 0, Btn.Attack); b.wait(4); } b.wait(30); // three-cut finisher
    lock(); expect(b.p.lock.target?.type).toBe('dummy'); for (let i = 0; i < 6; i++) b.step(0, -1); b.wait(10); for (let i = 0; i < 4; i++) { b.step(0, 1); b.tap(Btn.Action, 0, 1); b.wait(30); if (quest.has(g.save, 'drilled')) break; } // jump slash
    b.go(d.pos.x, d.pos.z + 40, { tol: 8 }); b.toward(d.pos.x, d.pos.z, 0.3, 0, Btn.Attack); for (let i = 0; i < 50; i++) b.step(0, 0, Btn.Attack); b.wait(30); expect(quest.has(g.save, 'drilled')).toBe(true);
    b.unlock(); b.go(-870, 190); b.use(b.find('npc', { x: -820, z: 190 }), 'Talk'); b.settle(); expect(g.save.heartBits).toBe(1);
  });
  it('cove: snacks can be bought and eaten', () => { const { g, b } = at('village', 'start', 170, 4, 370, Math.PI, { coins: 12 }); b.use(b.find('npc', { x: 160, z: 318 }), 'Talk'); b.settle(); expect(g.save.snacks).toBeGreaterThan(newSave().snacks); g.player.health = 4; b.wait(2); b.tap(Btn.Snack); b.step(); expect(g.player.health).toBe(12); });
  it('cove: the longhouse opens and lets you out again', () => { const { g, b } = at('village', 'start', -300, 2, 160); const d = b.find('door', { x: -400, z: 200 }); b.use(d, 'Enter', 60); b.until(() => g.sceneId === 'longhouse' && g.phase === 'play', 'longhouse'); b.go(g.player.pos.x, g.player.pos.z + 220, { tol: 4, max: 200 }); b.until(() => g.sceneId === 'village' && g.phase === 'play', 'village'); });
  it('downs: tower top up the vines', () => { const { g, b } = at('field', 'south', -1570, 80, 760, Math.PI / 2); for (let i = 0; i < 400 && b.p.pos.x < -1470; i++) b.toward(-1350, 760); b.go(-1350, 760, { tol: 30 }); b.use(b.find('chest', { x: -1320, z: 780 }), 'Open'); b.settle(); expect(g.save.heartBits).toBe(1); });
  it('downs: ambush chest appears once both guards fall', () => { const { g, b } = at('field', 'south', 330, 200, 700); b.clear(700); b.until(() => g.flag('ambush'), 'cleared'); b.wait(20); b.go(490, 730); b.use(b.find('chest', { x: 520, z: 760 }), 'Open'); b.settle(); expect(g.flag('chest:ambush')).toBe(true); });
  it('downs: island chest', () => { const { g, b } = at('field', 'south', 1340, 40, -400); b.clear(260); b.use(b.find('chest', { x: 1350, z: -354 }), 'Open'); b.settle(); expect(g.save.coins).toBeGreaterThanOrEqual(20); });
  it('hollow: the disc opens the alcove', () => { const { g, b } = at('hollow', 'entry', 60, 2, -120, -1.5, { items: ['disc'], equipped: 'disc' }); b.clear(400); b.go(-20, -160, { tol: 12 }); const c = b.find('crystal', { x: -218, z: -150 }); b.lock(c); b.throwDisc(); b.until(() => g.flag('secret'), 'crystal'); b.settle(); b.wait(30); b.unlock(); b.path([[200, 0], [300, 0]], { tol: 16 }); b.use(b.find('chest', { x: 344, z: 0 }), 'Open'); b.settle(); expect(g.save.heartBits).toBe(1); });
});
/** Keep pushing into the vines whatever the camera is doing. */
function up(g: Game): [number, number] { const a = 0 - g.camera.cur.yaw; return [-Math.sin(a), Math.cos(a)]; }
