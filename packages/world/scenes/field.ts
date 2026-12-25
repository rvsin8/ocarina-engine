import type { Play } from '@gameplay/context';
import type { SaveData } from '@gameplay/inventory/save';
import { quest } from '@gameplay/quest';
import { Npc, NpcOpt } from '@gameplay/npcs/npc';
import { Burr } from '@gameplay/enemies/burr';
import { Thornguard } from '@gameplay/enemies/thornguard';
import { Pickup, PickupKind } from '@gameplay/interactions/pickups';
import { Breakable, Chest, CrystalSwitch, Door, RoomClear, Sign, Zone, glance } from '@gameplay/puzzles/devices';
import { CAST, talk } from '../npcs/cast';
import { Env, SceneBuilder, SceneData } from './builder';
import { bench, brazier, column, cup, curvePath, exitPad, fbm2, garland, mix, railing, rock, scatter, smooth, table, toPath, tree, wall } from './kit';
import { corgis } from './village';
import { MUSTARD_PLOTS, mustardRows } from './karwal';

export const GOLD: Env = { sky: 'gold', sun: { az: 1.05, el: 0.52, color: '#ffd9a0', power: 3.5 }, ambient: { sky: '#a9c4ea', ground: '#927f4e', power: 1 }, fog: { color: '#c9d3cf', sun: '#ffd798', near: 1000, far: 7600 }, exposure: 1, music: 'field', ambience: 'wind', wind: 1.4 };
const ROAD = curvePath([[0, -2150], [40, -1750], [190, -1250], [40, -760], [-60, -420], [-160, 60], [60, 560], [420, 1000], [610, 1480], [600, 2020]]);
const riverZ = (x: number) => -500 + 130 * Math.sin(x / 520 + 0.4), WATER = -30;
const OAK: [number, number] = [-1050, -1050], LAKE: [number, number] = [1400, -420], TOWER: [number, number] = [-1350, 760], CAMP: [number, number] = [640, -1420], GATE: [number, number] = [600, 2060];

export function buildField(save: SaveData): SceneData {
  const b = new SceneBuilder(23);
  const height = (x: number, z: number) => {
    let h = 130 * (fbm2(x / 900 + 7, z / 900 + 2, 4) - 0.42) * smooth(80, 420, toPath(x, z, ROAD)) + 14 * (fbm2(x / 170, z / 170, 2) - 0.5); h = Math.max(h, -8);
    const hill = (c: [number, number], r: number, H: number, top: number) => { const d = Math.hypot(x - c[0], z - c[1]); h = mix(h, H, smooth(r, top, d)); }; hill(OAK, 620, 205, 190); hill(TOWER, 520, 64, 330); hill(CAMP, 420, 6, 240); hill(GATE, 520, 40, 300);
    const rv = Math.abs(z - riverZ(x)), bank = smooth(190, 74, rv); h = mix(h, -104, bank); const l = Math.hypot((x - LAKE[0]) / 1.15, z - LAKE[1]); h = mix(h, -128, smooth(590, 420, l + 40 * (fbm2(x / 180, z / 180, 2) - 0.5))); h = mix(h, 16, smooth(210, 128, Math.hypot(x - LAKE[0], z - LAKE[1])));
    const e = Math.max(smooth(2140, 2500, Math.abs(x) + 60 * Math.sin(z / 210)), smooth(-2060, -2330, z + 30 * Math.sin(x / 110)) * smooth(60, 170, Math.abs(x)), smooth(2060, 2230, z + 30 * Math.sin(x / 130)) * smooth(110, 190, Math.abs(x - GATE[0]))); return h + e * (520 + 330 * fbm2(x / 330, z / 330));
  };
  const roadAt = (x: number, z: number) => Math.min(toPath(x, z, ROAD), toPath(x, z, [[190, -1250], [420, -1400], [560, -1420]]) + 16, toPath(x, z, [[40, -900], [-500, -1100], [-720, -1000]]) + 22, toPath(x, z, [[-60, 360], [-700, 520], [-1080, 700]]) + 22, toPath(x, z, [[0, -650], [420, -760], [760, -660]]) + 26);
  b.ground(-2640, -2480, 2640, 2480, 40, height, (x, z, y, ny) => { const n = fbm2(x / 70, z / 70, 3) - 0.5; return [smooth(66, 30, roadAt(x, z) + n * 44), smooth(0.84, 0.64, ny + n * 0.14), smooth(8, -24, y + n * 26) * (Math.abs(z - riverZ(x)) < 260 || Math.hypot(x - LAKE[0], z - LAKE[1]) < 760 ? 1 : 0), fbm2(x / 420, z / 420)]; }, (_x, _z, s) => (s[2] > 0.5 ? 'sand' : s[1] > 0.6 ? 'stone' : s[0] > 0.5 ? 'dirt' : 'grass'));
  const H = b.heightAt; b.water.push({ minX: -2640, maxX: 2640, minZ: -1120, maxZ: 260, y: WATER, bottom: -150, kind: 'lake' }); for (const s of [-1, 1]) b.fence(s * 2360, -2400, s * 2360, 2400, -300, 1400); b.fence(-2400, -2330, 2400, -2330, -300, 1400); b.fence(-2400, 2230, GATE[0] - 90, 2230, -300, 1400); b.fence(GATE[0] + 90, 2230, 2400, 2230, -300, 1400);

  // --- south gate back to the cove
  const s0 = H(0, -2150); for (const s of [-1, 1]) { b.box(s * 98, s0 - 30, -2190, 78, 240, 78, { mat: 'stone', bevel: 4 }); b.box(s * 98, s0 + 210, -2190, 92, 16, 92, { mat: 'tile', bevel: 4 }); wall(b, s * 130, -2195, s * 420, -2260, s0 - 40, 200, { thick: 40 }); brazier(b, s * 96, s0 - 2, -2110, '#ff9a45', 0.8); } b.box(0, s0 + 128, -2190, 130, 42, 54, { mat: 'stone', bevel: 3 }); exitPad(b, 0, -2230, 150, 60, 'village:north', s0); b.spawn('south', 0, s0, -2060, 0);
  b.actor(() => new Sign({ x: 92, y: H(92, -1960), z: -1960 }, Math.PI - 0.3, ['AMBER DOWNS. Oak hill to the west, lake to the east, old ruin due north.', 'Somebody has scratched underneath: THE CAMP HAS SNACKS.'], 'Read'));

  // --- bridge over the river
  const bx = -62, bz = riverZ(bx); b.at(bx, 0, bz, -0.25, () => { const n = 9, L = 330, Y = (t: number) => -6 + 44 * Math.sin(Math.PI * t); for (let i = 0; i < n; i++) { const t0 = i / n, t1 = (i + 1) / n, y0 = Y(t0), y1 = Y(t1), z = (t0 + t1 - 1) * L / 2; b.box(0, (y0 + y1) / 2 - 18, z, 128, 18, L / n + 5, { mat: 'cobble', pitch: -Math.atan2(y1 - y0, L / n), bevel: 1, ao: 0, solid: { noLedge: true } }); for (const s of [-1, 1]) b.box(s * 60, (y0 + y1) / 2 - 2, z, 14, 30, L / n + 4, { mat: 'stone', pitch: -Math.atan2(y1 - y0, L / n), bevel: 2 }); } for (const z of [-62, 62]) b.box(0, -140, z, 112, 150, 26, { mat: 'stone', solid: {} }); for (const s of [-1, 1]) for (const z of [-L / 2, L / 2]) { b.box(s * 62, -30, z, 24, 72, 24, { mat: 'stone', bevel: 3 }); b.put('lantern', s * 62, 42, z, 0, 1.1); } });

  // --- oak hill: ring of stones, crystal A
  const [ox, oz] = OAK, oy = H(ox, oz); tree(b, 'oak', ox - 70, oz + 40, 2.5, 0.8); for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.2832 + 0.3; if (i === 2) continue; rock(b, 'b', ox + Math.cos(a) * 185, oz + Math.sin(a) * 185, i % 3 ? 2 : 2.6, a); }
  const shrine = (x: number, z: number, y: number, flag: string) => { b.cyl(x, y - 14, z, 58, 54, 18, { mat: 'tile', seg: 24, solid: { noLedge: true } }); b.cyl(x, y + 3, z, 26, 22, 14, { mat: 'stone', seg: 16, solid: { noLedge: true } }); b.actor(() => new CrystalSwitch({ x, y: y + 17, z }, flag, { onHit: (p) => { const n = Number(p.flag('sunA')) + Number(p.flag('sunB')); p.events.push({ t: 'toast', text: n === 2 ? 'Both crystals are awake' : 'A sun crystal wakes', sub: n === 2 ? 'The stone door has opened' : 'One more to go', icon: 'sun' }); p.saveQuiet?.(); glance(p, { x: GATE[0], y: gy + 90, z: GATE[1] + 60 }, { x: GATE[0] - 140, y: gy + 170, z: GATE[1] - 460 }, () => p.sfx('secret'), 64); } })); };
  const gy = H(GATE[0], GATE[1]); shrine(ox + 70, oz - 40, oy, 'sunA'); b.actor(() => new Thornguard({ x: ox + 70, y: oy, z: oz + 90 }, 0.8, false, [{ x: ox + 130, y: oy, z: oz + 60 }, { x: ox + 20, y: oy, z: oz - 130 }]));

  // --- lake island: crystal B, stepping rocks, dock
  const [lx, lz] = LAKE, ly = H(lx, lz); shrine(lx, lz, ly, 'sunB'); tree(b, 'blossom', lx + 70, lz + 50, 1.1); rock(b, 'c', lx - 90, lz - 40, 1.7); b.actor(() => new Chest({ x: lx - 50, y: ly, z: lz + 66 }, -2.4, { pick: 'coin20' }, { id: 'island' })); b.actor(() => new Burr({ x: lx + 40, y: ly, z: lz - 70 }, 0)); [[820, -540], [880, -500], [945, -520], [1005, -470], [1070, -490], [1130, -440], [1192, -452]].forEach(([x, z], i) => { b.cyl(x, -150, z, 34, 27 - (i % 2) * 3, 142 + (i % 3) * 5, { mat: 'rock', seg: 11, uv: 90, solid: {} }); }); b.box(760, -20, -590, 150, 10, 74, { mat: 'planks', yaw: -0.5, ao: 0 }); for (const [x, z] of [[705, -590], [815, -640], [720, -545], [828, -588]]) b.cyl(x, -110, z, 6, 6, 116, { mat: 'timber', seg: 8 });

  // --- ruined tower with vines up the back and a chest on top
  const [tx, tz] = TOWER, ty = H(tx, tz); const T = 150; b.cyl(tx, ty - 60, tz, T, T - 14, 60 + 236, { mat: 'stone', seg: 28, solid: {} }); b.cyl(tx, ty + 232, tz, T + 6, T + 6, 14, { mat: 'tile', seg: 28 }); for (let i = 0; i < 9; i++) { const a = (i / 12) * 6.2832 + 2.0; if (Math.abs(a - Math.PI) < 0.6) continue; b.box(tx + Math.cos(a) * (T - 6), ty + 244, tz + Math.sin(a) * (T - 6), 34, 26 + (i * 37) % 60, 30, { mat: 'stone', yaw: -a, bevel: 3 }); } b.ladder(tx - T - 4, ty - 4, tz, 252, -Math.PI / 2, 'vines', 58); b.actor(() => new Chest({ x: tx + 30, y: ty + 246, z: tz + 20 }, Math.PI * 0.8, { pick: 'heartbit' }, { id: 'tower', big: false }));
  for (const [x, z, h, br] of [[200, -160, 150, 0], [250, 20, 74, 1], [190, 190, 128, 1], [60, 260, 160, 0], [-120, 270, 58, 1]] as const) column(b, tx + x, H(tx + x, tz + z), tz + z, h, 20, !!br); b.cyl(tx + 330, H(tx + 330, tz + 100) + 14, tz + 100, 18, 16, 150, { mat: 'stone', seg: 14, roll: Math.PI / 2, yaw: 0.5 }); const tw = [{ x: tx + 260, y: ty, z: tz - 60 }, { x: tx + 120, y: ty, z: tz + 230 }]; b.actor(() => [new Thornguard(tw[0], 1.4, false, tw), new Burr({ x: tx + 60, y: ty, z: tz + 320 }, 2)]);

  // --- north ruin: facade cut into the cliff
  const [gx, gz] = GATE; b.at(gx, gy, gz, 0, () => { b.box(0, -40, 192, 520, 420, 120, { mat: 'rock', bevel: 20, uv: 160 }); b.box(0, 134, 124, 150, 150, 40, { mat: 'stone', bevel: 0 }); for (const s of [-1, 1]) b.box(s * 118, -20, 124, 96, 300, 40, { mat: 'stone', bevel: 0 }); for (const s of [-1, 1]) { b.box(s * 118, -20, 78, 96, 300, 60, { mat: 'stone', bevel: 5 }); b.box(s * 210, -20, 100, 110, 220, 60, { mat: 'stone', bevel: 5 }); column(b, s * 92, 0, 16, 214, 21); brazier(b, s * 168, 0, -40, '#ffb14a', 1.6); } b.box(0, 134, 78, 150, 146, 60, { mat: 'stone', bevel: 4 }); b.box(0, 208, 20, 250, 30, 66, { mat: 'tile', bevel: 5 }); b.gable(0, 238, 20, 250, 80, 40, 10, { mat: 'tile', solid: false }); b.stairs(0, -2, -20, 220, 0.5, 20, 3, {}); b.cyl(0, 178, 46, 44, 44, 9, { mat: 'gold', seg: 24, pitch: Math.PI / 2, solid: false }); b.box(0, -6, 60, 160, 7, 130, { mat: 'tile', solid: { noLedge: true } }); b.box(0, 0, 122, 104, 134, 4, { mat: 'dark', solid: false }); });
  b.actor(() => new Door({ x: gx, y: gy + 1, z: gz + 60 }, 0, 'stone', { id: 'hollow', when: ['sunA', 'sunB'], w: 104, h: 134 })); exitPad(b, gx, gz + 98, 104, 40, 'hollow:entry', gy); b.spawn('hollow', gx, gy + 2, gz - 70, Math.PI); b.actor(() => new Sign({ x: gx + 118, y: gy, z: gz - 30 }, Math.PI, ['Carved over the door: TWO SUNS WATCH THIS ROAD. WAKE THEM BOTH AND BE LET IN.', 'One sits under the great oak. One sits where the water is all around it.'], 'Read'));
  b.actor(() => new Thornguard({ x: gx - 40, y: gy, z: gz - 330 }, Math.PI, true, [{ x: gx - 170, y: gy, z: gz - 330 }, { x: gx + 170, y: gy, z: gz - 330 }])); for (const [x, z, h, br] of [[-260, -240, 150, 0], [260, -240, 84, 1], [-300, -480, 66, 1], [300, -470, 150, 0]] as const) column(b, gx + x, H(gx + x, gz + z), gz + z, h, 20, !!br);

  // --- meadow fights
  const pack = (x: number, z: number, n: number, small = false) => b.actor(() => Array.from({ length: n }, (_, i) => { const a = (i / n) * 6.2832 + x; const px = x + Math.cos(a) * 80, pz = z + Math.sin(a) * 80; return new Burr({ x: px, y: H(px, pz), z: pz }, a, small && i > 0); })); pack(-120, 200, 3); pack(980, 800, 3, true); pack(-620, 1500, 3); pack(-1000, -240, 2); pack(1300, 1500, 2); pack(-420, -1650, 2, true);
  const foes = [{ x: 260, y: H(260, 820), z: 820 }, { x: 420, y: H(420, 860), z: 860 }]; b.actor(() => new RoomClear({ x: 300, y: 0, z: 840 }, 'ambush', () => foes.map((f, i) => new Thornguard(f, 3 + i, false, [f]))));  b.actor(() => new Chest({ x: 520, y: H(520, 760), z: 760 }, -2.2, { pick: 'snack' }, { id: 'ambush', when: 'ambush' }));

  // --- student camp
  const [cx, cz] = CAMP, cy = H(cx, cz); b.at(cx, cy, cz, 0, () => {
    for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.2832; b.put('rock-c', Math.cos(a) * 30, -2, Math.sin(a) * 30, a, 0.55); } b.lathe(0, 0, 0, [[18, 0], [14, 9], [7, 26], [1, 44]], { mat: 'ember', seg: 9, solid: false }); for (let i = 0; i < 4; i++) b.cyl(0, 3, 0, 4, 4, 48, { mat: 'bark', seg: 8, pitch: 1.35, yaw: i * 0.8, solid: false }); b.light(0, 50, 0, '#ff9a45', 2, 420, 0.25);
    const tent = (x: number, z: number, yaw: number, col: string) => b.at(x, 0, z, yaw, () => { const w = 74, d = 78, h = 92; for (const s of [-1, 1]) b.poly('cloth', [{ x: s * w, y: 0, z: -d }, { x: s * w, y: 0, z: d }, { x: 0, y: h, z: d }, { x: 0, y: h, z: -d }], s > 0 ? [[0, 2, 1], [0, 3, 2]] : [[0, 1, 2], [0, 2, 3]], { tint: col, solid: { noLedge: true } }); b.poly('cloth', [{ x: -w, y: 0, z: -d }, { x: w, y: 0, z: -d }, { x: 0, y: h, z: -d }], [[0, 2, 1], [0, 1, 2]], { tint: col }); b.box(0, h - 3, 0, 4, 5, d * 2 + 16, { mat: 'timber', solid: false }); for (const s of [-1, 1]) b.tri('cloth', { x: s * w, y: 0, z: d }, { x: s * 22, y: 0, z: d + 4 }, { x: 0, y: h, z: d }, { tint: '#f3ead6', solid: false }); }); tent(-210, 90, 1.95, '#c9683e'); tent(-120, 230, 2.6, '#3f7f8c'); tent(120, 240, -2.7, '#d8a23c');
    table(b, 170, -30, 1.3, 130, 52, null, 0, () => { for (let i = 0; i < 5; i++) b.box(-50 + i * 24, 0, (i % 2) * 14 - 7, 15, 2.4, 11, { mat: 'paint', tint: ['#e4572e', '#2a9d8f', '#f2c14e', '#24407e', '#8d5a97'][i], yaw: i, solid: false, bevel: 0.4 }); cup(b, 54, 8, 0, '#2a9d8f'); cup(b, -58, -9, 0, '#f2c14e'); b.box(20, 0, 14, 22, 5, 15, { mat: 'planks', solid: false }); }); for (const s of [-1, 1]) b.at(170, 0, -30, 1.3, () => bench(b, 0, s * 50, s > 0 ? Math.PI : 0, 0, 120)); garland(b, [-200, 110, 120], [170, 120, -140], 'bulbs', 34); for (const [x, z, h] of [[-200, 120, 114], [170, -140, 124]]) b.cyl(x, -6, z, 3.4, 2.6, h, { mat: 'timber', seg: 8 });
  });
  const put = (id: string, x: number, z: number, yaw: number, o: NpcOpt = {}) => { if (!save.won) b.actor(() => new Npc(id, { x: cx + x, y: H(cx + x, cz + z), z: cz + z }, yaw, { name: CAST[id].name, talk: talk(id), ...o })); };
  put('red-cap', 78, 26, -1.9, { clip: 'eat' }); put('striped-sweater', -74, 40, 2.1, { clip: 'talk' }); put('camo-sweater', -20, 84, 2.9, { clip: 'eat' }); put('navy-hoodie-cap', -96, -52, 0.9, { clip: 'armsCrossed' }); put('black-hoodie-glasses', 226, 6, -1.9, { clip: 'armsCrossed' }); put('blue-cardigan', 108, -92, 0.7, { clip: 'idleLook' }); put('red-hoodie', 40, -84, -0.5, { clip: 'dance' });

  // --- trees, rocks, flowers
  const spots: [number, number, number][] = [[ox, oz, 330], [tx, tz, 420], [cx, cz, 360], [gx, gz - 100, 460], [lx, lz, 640], [300, 840, 200], [980, 800, 160], [0, -2150, 220]], free = (x: number, z: number, pad = 0) => roadAt(x, z) > 80 + pad && H(x, z) > WATER + 26 && spots.every(([a, c, r]) => Math.hypot(x - a, z - c) > r + pad);
  const clump = (x: number, z: number) => fbm2(x / 380 + 11, z / 380, 2); scatter(b, 110, [-2250, -2100, 2250, 2100], (x, z) => free(x, z) && clump(x, z) > 0.56, (x, z, i) => tree(b, i % 6 === 0 ? 'birch' : 'oak', x, z, b.rng.range(0.85, 1.4)), 120); scatter(b, 26, [-2100, -2000, 2100, 2000], (x, z) => free(x, z, 40), (x, z) => tree(b, b.rng.chance(0.4) ? 'blossom' : 'birch', x, z, b.rng.range(0.8, 1.2)), 300); scatter(b, 130, [-2560, -2440, 2560, 2440], (x, z) => H(x, z) > 190 && Math.hypot(x - ox, z - oz) > 640, (x, z) => tree(b, 'pine', x, z, b.rng.range(1, 1.9)), 100);
  scatter(b, 150, [-2200, -2100, 2200, 2100], (x, z) => free(x, z, -20) && clump(x, z) > 0.46, (x, z) => b.place('bush', x, H(x, z) - 4, z, b.rng.range(0, 6), b.rng.range(0.7, 1.5), { tint: b.rng.next() }), 60); scatter(b, 48, [-2200, -2100, 2200, 2100], (x, z) => free(x, z), (x, z, i) => rock(b, (['a', 'c', 'b'] as const)[i % 3], x, z, b.rng.range(0.8, 2.4)), 200); scatter(b, 900, [-2100, -2100, 2100, 2050], (x, z) => H(x, z) > WATER + 26 && roadAt(x, z) > 50 && fbm2(x / 210 + 4, z / 210, 2) > 0.57, (x, z) => b.place('flower', x, H(x, z) - 1, z, b.rng.range(0, 6), b.rng.range(0.6, 1.1), { tint: fbm2(x / 330 + 40, z / 330) }));
  scatter(b, 330, [-2300, -1050, 2300, 200], (x, z) => { const y = H(x, z); return y > WATER - 16 && y < WATER + 14 && roadAt(x, z) > 100; }, (x, z) => b.place('reed', x, H(x, z) - 2, z, b.rng.range(0, 6), b.rng.range(0.8, 1.3), { tint: b.rng.next() })); scatter(b, 160, [-2100, -2000, 2100, 2000], (x, z) => free(x, z) && clump(x, z) > 0.55, (x, z) => b.place('fern', x, H(x, z) - 1, z, b.rng.range(0, 6), b.rng.range(0.8, 1.3), { tint: b.rng.next() }));
  railing(b, [[-560, -1190], [-380, -1150]]);
  const coin: [number, number, PickupKind][] = [[-62, -500, 'coin'], [-54, -470, 'coin'], [-70, -530, 'coin'], [882, -500, 'coin'], [1005, -470, 'coin'], [1130, -440, 'coin5'], [-1240, 560, 'coin'], [560, 1300, 'coin'], [590, 1360, 'coin'], [600, 1420, 'coin'], [-1800, 1700, 'coin20'], [1900, 1100, 'coin5'], [-1900, -1500, 'coin5']]; b.actor((p: Play) => coin.map(([x, z, k], i) => { const f = p.col.floor(x, 400, z); return new Pickup({ x, y: (f?.point.y ?? H(x, z)) + 3, z }, k, { flag: 'f' + i }); }));
  for (const [x, z] of [[220, -160], [240, -128], [60, 300], [90, 312], [-90, 330]]) b.actor(() => new Breakable({ x: tx + x, y: H(tx + x, tz + z), z: tz + z }, 'pot')); for (const [x, z] of [[-230, -90], [-250, -60], [210, -100]]) b.actor(() => new Breakable({ x: gx + x, y: H(gx + x, gz + z), z: gz + z }, 'pot'));
  b.grass = { density: 1.1, bounds: [-2400, -2200, 2400, 2150], mask: (x, z) => { const y = H(x, z); return y < WATER + 14 || Math.hypot(x - tx, z - tz) < T + 6 || Math.hypot(x - cx, z - cz) < 70 ? 0 : smooth(34, 84, roadAt(x, z)) * (0.5 + 0.8 * smooth(0.35, 0.65, fbm2(x / 190, z / 190))); }, tint: ['#7c9a35', '#d3cf68'] };

  // Cultivated yellow rows flank the southern approach, rather than scattering
  // flowers through the road, camp, rocks, or the river. No collision is added.
  const cropClear = (x: number, z: number) => free(x, z, 16) &&
    [...b.instances].every(([kind, instances]) => {
      if (!kind.startsWith('tree-') && !kind.startsWith('rock-') && kind !== 'bush') return true;
      const radius = kind.startsWith('tree-') ? 44 : kind.startsWith('rock-') ? 28 : 27;
      return instances.every((it) => Math.hypot(x - it.x, z - it.z) > radius * it.s);
    });
  mustardRows(b, cropClear);
  // The collision triangles were already classified by ground(). Paint only the
  // separate renderer splat array here: broad earthen field shapes, soft edges.
  const terrain = b.terrain;
  if (terrain) for (let j = 0; j < terrain.nz; j++) for (let i = 0; i < terrain.nx; i++) {
    const x = terrain.x0 + i * terrain.cell, z = terrain.z0 + j * terrain.cell;
    for (const p of MUSTARD_PLOTS) {
      const edge = Math.min(x - p.minX, p.maxX - x, z - p.minZ, p.maxZ - z);
      if (edge <= 0 || !free(x, z, 16)) continue;
      const k = (j * terrain.nx + i) * 4;
      terrain.splat[k] = Math.max(terrain.splat[k], .83 * smooth(0, 26, edge));
    }
  }
  const grassMask = b.grass.mask;
  b.grass.mask = (x, z) => MUSTARD_PLOTS.some((p) => x >= p.minX && x <= p.maxX && z >= p.minZ && z <= p.maxZ) && free(x, z, 16) ? grassMask(x, z) * .14 : grassMask(x, z);
  b.actor((p) => { quest.set(p.save, 'field'); return corgis(p, () => [{ pos: { x: tx - T - 20, y: ty, z: tz }, done: p.flag('chest:tower') }, { pos: { x: lx, y: ly, z: lz }, done: p.flag('sunB') }, { pos: { x: ox + 70, y: oy, z: oz - 40 }, done: p.flag('sunA') }]); });
  b.actor(() => new Zone({ x: 0, y: s0, z: -2000 }, 200, (p) => glance(p, { x: gx, y: gy + 140, z: gz }, { x: -160, y: s0 + 330, z: -2250 }, undefined, 70), { flag: 'vista', h: 300 }));
  return b.build('field', 'Amber Downs', GOLD, false, { far: { kind: 'mountains' } });
}
