/**
 * Plays the whole campaign without a screen and writes down what the hands did on every tick. The same list, fed to a browser, gives the
 * same game: tools/papa/film.mjs uses it for footage and to check that a run ends in the same place in both.
 *   npx tsx tools/papa/record.ts <out.json> [style 0|1|2]
 */
import { writeFileSync } from 'node:fs';
import { CollisionWorld } from '@engine/physics/collision-world'; import type { InputFrame } from '@engine/input/input'; import { FOLLOW_KEYS } from '@engine/camera/camera'; import { PapaBot } from '../../tests/support/papa-bot'; import { crossCanal } from '../../tests/support/canal-run';
await CollisionWorld.init(); const style = Number(process.argv[3] ?? 0), b = new PapaBot(undefined, (l) => Math.min(l.length - 1, style)), g = b.g, tape: number[][] = [], marks: [number, string, string][] = []; let last = '';
const step = g.step.bind(g); g.step = (i: InputFrame) => { g.camera.follow = FOLLOW_KEYS; const w = `${b.where}|${g.sceneId}`; if (w !== last) { last = w; marks.push([tape.length, b.where, g.sceneId]); } tape.push([i.x, i.y, i.mag, i.angle, i.held, i.pressed, i.released, i.lookX, i.lookY].map((v) => Math.round(v * 1e5) / 1e5)); const q = tape[tape.length - 1]; step({ x: q[0], y: q[1], mag: q[2], angle: q[3], held: q[4], pressed: q[5], released: q[6], lookX: q[7], lookY: q[8] }); };
const over = () => g.save.papa!.ch > 8; const t0 = Date.now(); while (!over() && tape.length < 60000) { if (g.sceneId.startsWith('gate-') && g.phase === 'play') crossCanal(g); else b.step(); } for (let i = 0; i < 900; i++) { const o = g.dialogue.open || g.panel; g.step({ x: 0, y: 0, mag: 0, angle: 0, held: 0, pressed: o && i % 40 === 0 ? 1 : 0, released: 0, lookX: 0, lookY: 0 } as InputFrame); }
const p = g.player.pos, end = { ch: g.save.papa!.ch, scene: g.sceneId, bits: [...g.save.papa!.bits].sort().join(','), x: +p.x.toFixed(3), z: +p.z.toFixed(3) }; writeFileSync(process.argv[2], JSON.stringify({ style, ticks: tape.length, marks, end, tape })); console.log(tape.length, 'ticks', (tape.length / 1200).toFixed(1), 'min', Date.now() - t0, 'ms', JSON.stringify(end)); console.log(marks.map((m) => m.join(' ')).join('\n'));
