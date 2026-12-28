/**
 * Where does the game make a player stand about? Plays the campaign and, beat by beat, counts seconds spent walking, talking, in a
 * task, and standing still while nobody speaks and no task or picture is open.
 *   npx tsx tools/papa/pacing.ts [style 0|1|2] [seconds]     lists the longest single waits over that many seconds (default 5)
 */
import { CollisionWorld } from '@engine/physics/collision-world'; import type { InputFrame } from '@engine/input/input'; import { PapaBot } from '../../tests/support/papa-bot'; import { crossCanal } from '../../tests/support/canal-run';
export interface Row { beat: string; seconds: number; idle: number; talk: number; longest: number }
export async function pacing(style = 0): Promise<{ rows: Row[]; waits: { beat: string; at: number; seconds: number }[] }> {
  await CollisionWorld.init(); const b = new PapaBot(undefined, (l) => Math.min(l.length - 1, style)), g = b.g, rows = new Map<string, Row>(), waits: { beat: string; at: number; seconds: number }[] = []; let n = 0, still = 0, was = '', px = 0, pz = 0;
  const step = g.step.bind(g); g.step = (i: InputFrame) => {
    const k = b.where; if (!rows.has(k)) rows.set(k, { beat: k, seconds: 0, idle: 0, talk: 0, longest: 0 }); const r = rows.get(k)!, talk = g.dialogue.open || ['memory', 'card', 'end'].includes(g.panel?.kind ?? ''), at = (b.stage?.mode as { pos?: { x: number; z: number } } | null)?.pos ?? g.player.pos, moved = Math.hypot(at.x - px, at.z - pz), busy = talk || g.phase !== 'play' || moved > 0.4 || (!!b.stage?.mode && g.sceneId !== 'k-cab') || g.sceneId.startsWith('gate-'); px = at.x; pz = at.z;
    r.seconds += 0.05; if (talk) r.talk += 0.05; if (!busy && k === was) { r.idle += 0.05; still += 0.05; r.longest = Math.max(r.longest, still); } else { if (still > 0.5) waits.push({ beat: was, at: n / 20 - still, seconds: still }); still = 0; } was = k; n++; step(i);
  };
  while (g.save.papa!.ch <= 8 && n < 90000) { if (g.sceneId.startsWith('gate-') && g.phase === 'play') crossCanal(g); else b.step(); } return { rows: [...rows.values()], waits };
}
if (process.argv[1]?.endsWith('pacing.ts')) {
  const { rows, waits } = await pacing(Number(process.argv[2] ?? 0)), over = Number(process.argv[3] ?? 5), f = (v: number) => v.toFixed(0).padStart(6);
  console.log('beat'.padEnd(14), ' total   idle   talk longest'); for (const r of rows) console.log(r.beat.padEnd(14), f(r.seconds), f(r.idle), f(r.talk), f(r.longest)); const sum = (k: 'seconds' | 'idle' | 'talk') => rows.reduce((a, r) => a + r[k], 0); console.log('all'.padEnd(14), f(sum('seconds')), f(sum('idle')), f(sum('talk')));
  console.log(`\nwaits over ${over} s:`); for (const w of waits.filter((x) => x.seconds > over).sort((p, q) => q.seconds - p.seconds)) console.log(' ', w.beat.padEnd(14), w.seconds.toFixed(0).padStart(4), 's at', (w.at / 60).toFixed(1), 'min');
}
