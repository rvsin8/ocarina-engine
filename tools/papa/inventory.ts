/** Everything playable in Ember of Lantern Cove and Who Held the Gate?, reduced to comparable facts.
 *  `npx tsx tools/papa/inventory.ts > tests/fixtures/baseline-manifest.json` was run once, at main ac503cc. */
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { Game } from '@gameplay/game';
import { SaveStore, MemoryStore, newSave, type SaveData } from '@gameplay/inventory/save';
import { CollisionWorld } from '@engine/physics/collision-world';
import { HUMAN } from '@engine/animation/library/humanoid';
import { DOG } from '@engine/animation/library/quadruped';
import { SCORES } from '@engine/audio/scores';
import { Btn } from '@engine/input/input';
import { SCENES } from '@world/scenes';
import { CAST, talk } from '@world/npcs/cast';

export const OLD_SCENES = ['village', 'longhouse', 'field', 'hollow', 'lab', 'gate-court', 'gate-light', 'gate-wall', 'gate-home'];
const hash = (v: unknown) => createHash('sha256').update(typeof v === 'string' ? v : JSON.stringify(v)).digest('hex').slice(0, 16);
const num = (v: unknown) => (typeof v === 'number' ? Math.round(v * 100) / 100 : v);
const VARIANTS: Record<string, (s: SaveData) => void> = {
  fresh: () => {}, started: (s) => { s.flags.quest = ['started', 'field', 'hollow']; }, won: (s) => { s.won = true; s.flags.quest = ['started', 'field', 'hollow', 'who-held-the-gate']; },
};
export async function inventory() {
  await CollisionWorld.init(); const scenes: Record<string, unknown> = {};
  for (const id of OLD_SCENES) for (const [v, set] of Object.entries(VARIANTS)) {
    const s = newSave(); s.scene = id; set(s); let walls: { surf: unknown; pos: number[]; idx: number[] }[] = []; /* the lists exactly as physics receives them; the game drops its own copy afterwards */ const g = new Game({ ...SCENES, [id]: (q) => { const made = SCENES[id](q); walls = made.solids.map((k) => ({ ...k })); return made; } }, s), d = g.scene;
    const actors = [...g.actors.all()].map((a) => { const x = a as unknown as Record<string, unknown>, o = (x.o ?? {}) as Record<string, unknown>;
      return [a.type, a.view?.model ?? '', num(a.pos.x), num(a.pos.y), num(a.pos.z), num(a.yaw), x.flag ?? x.flagName ?? x.key ?? '', x.kind ?? '', x.who ?? '', JSON.stringify(x.loot ?? ''), JSON.stringify(x.text ?? ''), num(x.hp) ?? '', o.name ?? ''].join('|'); }).sort();
    scenes[`${id}/${v}`] = {
      name: d.name, indoor: d.indoor, music: d.env.music, spawns: Object.fromEntries(Object.entries(d.spawns).map(([k, p]) => [k, [num(p.pos.x), num(p.pos.y), num(p.pos.z), num(p.yaw)]])),
      collision: hash(walls.map((q) => [q.surf, q.pos.map(num), q.idx])), geometry: hash(d.batches.map((b) => [b.mat, b.pos.length, b.idx.length])), props: Object.fromEntries([...d.instances].map(([k, l]) => [k, l.length])),
      terrain: d.terrain ? hash([...d.terrain.h].map(num)) : null, water: d.water.length, lights: d.lights.length, exits: d.solids.map((q) => q.surf.exit).filter(Boolean).sort(), actors,
    };
    g.col.dispose();
  }
  const lines: Record<string, unknown> = {}; { const s = newSave(), g = new Game(SCENES, s); for (const id of Object.keys(CAST).sort()) { s.won = false; const a = talk(id)(g).map((l) => l.text); s.won = true; lines[id] = [CAST[id].name, a, talk(id)(g).map((l) => l.text)]; } }
  const store = new SaveStore(new MemoryStore()), probe = newSave(); store.write(0, probe); const audio = readFileSync('packages/engine/audio/audio.ts', 'utf8');
  return {
    scenes, lines, clips: Object.keys(HUMAN).sort(), dog: Object.keys(DOG).sort(), scores: Object.fromEntries(Object.entries(SCORES).map(([k, v]) => [k, hash(v)])), buttons: { ...Btn }, sounds: [...audio.matchAll(/case '([a-z]+)':/g)].map((m) => m[1]).sort(),
    saveKeys: Object.keys(probe).sort(), saveVersion: probe.v, models: readdirSync('apps/web/public/models', { recursive: true }).map(String).filter((f) => f.endsWith('.glb')).sort(), textures: readdirSync('apps/web/public/tex').sort(), routes: ['/', '/papa-preview'],
  };
}
if (process.argv[1]?.endsWith('inventory.ts')) inventory().then((r) => console.log(JSON.stringify(r, null, 1)));
