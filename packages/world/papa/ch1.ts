import { angleDelta, clamp, distXZ, yawTo } from '@engine/core/math';
import { Folk } from '@gameplay/papa/folk';
import { Stage, chapter, facing, opt, say, tell } from '@gameplay/papa/stage';
import { Thing } from '@gameplay/papa/things';
import { dhurries } from '../karwal/lane-details';
import { HOME, LEDGE, SCRATCHED_BRICK } from '../karwal/village';
import { M } from '../karwal/geo';
import { around, at, door, from, village, plan, type Plan } from './common';
import { W } from './people';

/** The Lohri fire is on open ground south of the south lane; the footprints show nothing standing there. */
export const FIRE = at(-36, -127);
const GATES: [number, number][] = [[24, -44], [-30, 4], [-18, 77], [62, 75]];
const TROOP = ['kid-red', 'kid-patka', 'kid-shawl'] as const;
const kids = (s: Stage) => TROOP.map((k) => s.folk[k]);
const homeGate = at(HOME.step[0] - 0.4, HOME.step[1]);
const ledge = LEDGE;
const troop = (s: Stage, q: { x: number; z: number }, yaw: number, pace = 3.1) => kids(s).forEach((k, i) => s.bring(k, { x: q.x + Math.cos(yaw) * (i - 1) * 26 - Math.sin(yaw) * 26, y: 0, z: q.z - Math.sin(yaw) * (i - 1) * 26 - Math.cos(yaw) * 26 }, yaw + Math.PI, 'clap', pace + i * 0.12));

const GIVE = [
  [say(W.tari, 'ਆਓ ਆਓ, ਲੋਹੜੀ ਵਾਲਿਓ! ਆਹ ਲਓ, ਗੁੜ ਤੇ ਤਿਲ।', 'Come, come, Lohri people! Here. Jaggery and sesame.', 'glad'), say(W.gagan, 'ਬਾਬਾ ਜੀ, ਝੋਲੀ ਚੌੜੀ ਕਰੋ!', 'Baba ji, hold the bag wider!', 'glad')],
  [say(W.banto, 'ਇਹ ਝੋਲੀ ਵਾਲਾ ਬਾਬਾ ਕੌਣ ਏ? ਮੂੰਹ ਤਾਂ ਵੇਖਿਆ ਵੇਖਿਆ ਲੱਗਦੈ।', 'And who is this baba with the bag? I have seen that face somewhere.', 'awe'), say(W.papa, 'ਕਿਸੇ ਵੇਲੇ ਇੱਥੇ ਈ ਰਹਿੰਦਾ ਸੀ, ਬੀਬੀ।', 'I used to live here, once.', 'shy'), say(W.banto, 'ਇੱਥੇ ਤਾਂ ਸਾਰੇ ਈ ਕਿਸੇ ਵੇਲੇ ਰਹਿੰਦੇ ਸੀ। ਲੈ, ਮੂੰਗਫਲੀ।', 'Everyone used to live here, once. Take some peanuts.', 'glad')],
  [say(W.gian, 'ਰਿਓੜੀਆਂ! ਤਾਜ਼ੀਆਂ, ਸਾਡੀ ਆਪਣੀ ਹੱਟੀ ਦੀਆਂ।', 'Rewri! Fresh, from my own shop.', 'glad'), say(W.mithi, 'ਪਿਛਲੇ ਸਾਲ ਵੀ ਤਾਜ਼ੀਆਂ ਈ ਕਿਹਾ ਸੀ।', 'You said fresh last year too.', 'stern')],
  [say(W.gyani, 'ਜਿਉਂਦੇ ਵਸਦੇ ਰਹੋ, ਪੁੱਤਰੋ। ਆਹ ਗੱਚਕ, ਤੇ ਬਾਬਾ ਜੀ ਲਈ ਵੀ ਇੱਕ।', 'Live long, children. Here is gachak, and a piece for Baba ji.', 'calm'), say(W.preet, 'ਬੱਸ! ਸਾਰੇ ਬੂਹੇ ਹੋ ਗਏ!', 'That is it! Every gate done!', 'glad')],
];
const HOSTS = [W.tari, W.banto, W.gian, W.gyani];

// At shoulder height, follow Papa's gaze from the setting sun to the lane.
// A returning save, an early skip or a step away hands the lens straight back.
function homecoming(s: Stage) {
  const { camera, panel, input } = s.p;
  if (s.t >= 84 || panel?.kind !== 'card' || input.mag > .1) {
    if (s.memo.arriving) camera.clearShot();
    s.memo.arriving = 0;
    return;
  }
  if (!s.memo.arriving) return;
  const u = camera.calm ? 0 : .5 - .5 * Math.cos(Math.PI * s.t / 84);
  const a = at(32.9 - 1.2 * u, -98.3 - 2.4 * u);
  const b = at(17 - 4 * u, -99.35 + 8.15 * u);
  camera.setShot({ ...a, y: 61 - 10 * u }, { ...b, y: 49 + 12 * u }, 44);
}

export const ch1 = chapter({
  ch: 1, pa: 'ਵਾਪਸੀ', title: 'The Return', when: 'Karwal. Lohri night, this winter.',
  beats: [
    {
      id: 'arrive', scene: 'k-lohri', goal: 'Walk up the lane toward the singing.', from: from(28, -97, [6, -80]), at: (s) => kids(s)[0].pos,
      on: (s) => { troop(s, at(4, -84), facing(at(4, -84), at(28, -97))); s.memo.arriving = 1; },
      tick: (s) => { if (s.t === 60) s.note('Fifty-one winters', 'The bus still stops at the same bend.'); homecoming(s); const k = kids(s)[0]; if (!s.memo.met && s.near(k.pos, 120)) { s.memo.met = 1; s.say([say(W.preet, 'ਸੁੰਦਰ ਮੁੰਦਰੀਏ… ਹੋ! ਬਾਬਾ ਜੀ, ਲੋਹੜੀ ਦਿਓ!', 'Sundar mundriye… ho! Baba ji, give us Lohri!', 'glad'), say(W.papa, 'ਮੇਰੇ ਕੋਲ ਤਾਂ ਜਹਾਜ਼ ਦੀਆਂ ਟਾਫੀਆਂ ਈ ਨੇ।', 'All I have are sweets from the aeroplane.', 'shy'), say(W.gagan, 'ਜਹਾਜ਼ ਦੀਆਂ! ਫੇਰ ਤੁਸੀਂ ਸਾਡੇ ਨਾਲ ਚੱਲੋ। ਝੋਲੀ ਤੁਸੀਂ ਫੜੋ।', 'From an aeroplane! Then you are with us. You carry the bag.', 'glad'), say(W.mithi, 'ਹਰ ਬੂਹੇ ਜਾਣਾ ਏ। ਹਰ ਇੱਕ।', 'We go to every gate. Every single one.', 'stern')], k, () => s.next()); } },
    },
    ...GATES.map((g, i) => ({
      id: 'gate' + (i + 1), scene: 'k-lohri', goal: i ? `Keep up with the children. ${i} of 4 gates.` : 'Follow the children to the first gate.', from: from(...(i ? GATES[i - 1] : [6, -80] as [number, number]), g), at: (s: Stage) => ({ x: s.memo.x ?? 0, z: s.memo.z ?? 0 }),
      on: (s: Stage) => { const d = GATE[i]; s.memo.x = d.at.x; s.memo.z = d.at.z; const y = d.yaw + Math.PI; const q = { x: d.at.x + Math.sin(d.yaw) * 44, z: d.at.z + Math.cos(d.yaw) * 44 }; if (s.cold) kids(s).forEach((k, j) => k.put({ x: s.p.player.pos.x + 30 + j * 16, y: 0, z: s.p.player.pos.z + 20 })); s.cold = false; troop(s, q, y, RUN); HOSTS.forEach((h, j) => s.folk[h.face].put(d.at, d.yaw).view!.hidden = j !== i); s.folk[HOSTS[i].face].put(d.at, d.yaw).act('wave'); },
      tick: (s: Stage) => {
        // Between the second and third gates they go quiet and hurry past one door.
        if (i === 2) { const m = s.folk['kid-shawl']; if (!s.memo.hush && distXZ(m.pos, homeGate) < 210) { s.memo.hush = 1; s.p.sfx('sparrow', homeGate, 0.7); s.note('The singing stops.', 'It starts again further on.'); } if (s.memo.hush && !s.memo.past && distXZ(m.pos, homeGate) > 240) s.memo.past = 1; }
        if (i === 2) {
          const v=s.p.player.view!.ch;
          const cue=s.memo.hush && !s.p.camera.lookingAround && !s.p.camera.calm;
          v.rememberX=LEDGE.x;
          v.rememberZ=LEDGE.z;
          v.remember=clamp((v.remember??0)+(cue ? .055 : -.17),0,1);
        }
        if (i === 2) kids(s).forEach((k,j) => {
          const ch = k.view!.ch, quiet = s.memo.hush && !s.memo.past;
          ch.hushYaw = clamp(angleDelta(k.yaw,yawTo(k.pos,homeGate)),-1.07,1.07);
          ch.hush = Math.max(0,Math.min(1,(ch.hush ?? 0) + (quiet ? .14-j*.018 : -.095)));
        });
        lead(s, s.memo as { x: number; z: number }); if (s.t % 46 === 20 && !(i === 2 && s.memo.hush && !s.memo.past)) s.p.sfx('kids', kids(s)[0].pos);
        if (!s.memo.done && s.near({ x: s.memo.x, z: s.memo.z }, 135) && kids(s).every((k) => distXZ(k.pos, { ...k.pos, x: s.memo.x, z: s.memo.z }) < 150)) { s.memo.done = 1; s.say(GIVE[i], s.folk[HOSTS[i].face], () => { s.add('sweets', 6 + i); s.p.sfx('coin'); s.next(); }); }
      },
    })),
    {
      id: 'skipped', scene: 'k-lohri', goal: 'They skipped a gate. Go back and find which one.', from: from(58, 74, [20, 76]), at: () => homeGate, quiet: (s) => s.t < 1500,
      on: (s) => {
        HOSTS.forEach((h) => (s.folk[h.face].view!.hidden = true)); if (s.cold) troop(s, at(54, 74), 1.4); s.folk['sis-elder'].put(at(HOME.court[0], HOME.court[1]), 1.57).view!.hidden = true;
        const wrong: [number, number, string, string][] = [[24, -44, 'ਅੰਦਰੋਂ ਟੀ ਵੀ ਤੇ ਹਾਸਾ।', 'A television, and somebody laughing at it. They have been here already.'], [-30, 4, 'ਬੂਹੇ ਤੇ ਮੂੰਗਫਲੀ ਦੇ ਛਿੱਲੜ।', 'Peanut shells on the step. They have been here already.'], [-18, 77, 'ਰਿਓੜੀਆਂ ਦੀ ਮਹਿਕ।', 'It smells of rewri. They have been here already.']];
        for (const [e, n, pa, en] of wrong) { const d = door(K!, e, n); s.spot(d.at, 'Listen', () => s.say([tell(pa, en)]), 64); }
        s.spot(homeGate, 'The dark gate', () => s.say([
          tell('ਇੱਥੇ ਕੋਈ ਰੌਸ਼ਨੀ ਨਹੀਂ। ਥੜ੍ਹੇ ਤੇ ਨਿੱਕੀ ਜਿਹੀ ਚਿੜੀ ਖੁਰਚੀ ਹੋਈ ਏ।', 'No light here. On the ledge, scratched into the brick, there is a small sparrow.', { insert: ledge }),
          say(W.papa, 'ਇਹ ਤਾਂ… ਸਾਡਾ ਬੂਹਾ ਏ।', 'This is… this is our gate.', 'awe', { insert: ledge }),
          { text: 'What do you do?', pa: 'ਕੀ ਕਰੋਗੇ?', choices: [
            opt('ਬੂਹਾ ਖੜਕਾਓ', 'Knock', () => s.choose('gate', 'knock'), [tell('ਠੱਕ। ਠੱਕ।', 'Two knocks. The old signal, before you can stop your hand.', { do: () => { s.p.sfx('canal.knock', homeGate); } })]),
            opt('ਥੜ੍ਹੇ ਤੇ ਮਿਠਾਈ ਰੱਖ ਦਿਓ', 'Leave the sweets on the ledge', () => s.choose('gate', 'sweets'), [tell('ਝੋਲੀ ਦੀ ਗੰਢ ਖੋਲ੍ਹ ਕੇ ਸਾਰੀ ਮਿਠਾਈ ਥੜ੍ਹੇ ਤੇ ਰੱਖ ਦਿੱਤੀ।', 'You untie the bag and set all of it on the ledge, in a row, the way you used to.', { do: () => s.set('sweets', 0) })]),
            opt('ਉਹਦਾ ਨਾਂ ਲੈ ਕੇ ਵਾਜ ਮਾਰੋ', 'Call her name', () => s.choose('gate', 'call'), [say(W.papa, 'ਦੀਪੋ?', 'Deepo?', 'shy')]),
          ] },
        ], undefined, () => s.next()), 70);
      },
      tick: (s) => { if (s.t === 20) s.say([say(W.gagan, 'ਚਲੋ ਧੂਣੀ ਤੇ! ਸਾਰੇ ਬੂਹੇ ਹੋ ਗਏ।', 'To the fire! We did all the gates.', 'glad'), say(W.papa, 'ਸਾਰੇ?', 'All of them?', 'calm'), say(W.preet, 'ਜਿੱਥੇ ਕੋਈ ਦਿੰਦਾ ਏ, ਉਹ ਸਾਰੇ।', 'All the ones where somebody gives.', 'shy'), say(W.mithi, 'ਇੱਕ ਰਹਿ ਗਿਆ। ਉੱਥੇ ਕਦੇ ਦੀਵਾ ਨਹੀਂ ਜਗਦਾ।', 'One is left. There is never a lamp on, there.', 'sad')], s.folk['kid-patka'], () => troopTo(s)); },
    },
    {
      id: 'nickname', scene: 'k-lohri', goal: 'Wait at the gate.', from: from(HOME.step[0] + 0.3, HOME.step[1], HOME.gate), at: () => homeGate,
      on: (s) => { s.memo.k = 0; const f = s.folk['sis-elder']; f.put(at(HOME.court[0], HOME.court[1]), 1.57); f.view!.hidden = true; if (s.cold) troopAt(s); },
      tick: (s) => { if (s.t === 24) s.p.sfx('step.stone', at(...HOME.gate), 1); if (s.t === 40) { s.p.sfx('step.stone', at(...HOME.gate), 1); s.p.player.yaw = facing(s.p.player.pos, at(...HOME.gate)); } if (s.t === 58) { const c = s.chose('gate'); s.say([
        tell('ਬੂਹੇ ਦੇ ਪਿੱਛੇ ਕੋਈ ਖਲੋਤਾ ਏ।', 'Someone is standing on the other side of the gate.'),
        { who: '', pa: c === 'sweets' ? 'ਮਿਠਾਈ ਏਸ ਤਰ੍ਹਾਂ ਕਤਾਰ ਚ ਸਿਰਫ਼ ਇੱਕੋ ਬੰਦਾ ਰੱਖਦਾ ਸੀ।' : c === 'call' ? 'ਏਸ ਨਾਂ ਨਾਲ ਹੁਣ ਮੈਨੂੰ ਕੋਈ ਨਹੀਂ ਬੁਲਾਉਂਦਾ।' : 'ਦੋ ਵਾਰੀ। ਦੋ ਵਾਰੀ ਸਿਰਫ਼ ਇੱਕੋ ਬੰਦਾ ਖੜਕਾਉਂਦਾ ਸੀ।', text: c === 'sweets' ? 'Only one person ever laid sweets out in a row like that.' : c === 'call' ? 'Nobody calls me by that name any more.' : 'Twice. Only one person ever knocked twice.', mood: 'awe' },
        say(W.papa, '…', '…', 'shy'), { who: '', pa: 'ਚਿੜਿਆ?', text: 'Chirrea? …Little sparrow?', mood: 'awe' },
        tell('ਇਕਵੰਜਾ ਸਾਲ ਹੋ ਗਏ, ਕਿਸੇ ਨੇ ਏਸ ਨਾਂ ਨਾਲ ਨਹੀਂ ਸੀ ਬੁਲਾਇਆ।', 'It has been fifty-one years since anyone used that name.'),
        { who: '', pa: 'ਅੱਜ ਨਹੀਂ। ਪਹਿਲਾਂ ਅੱਗ ਸੇਕ ਆ। ਕੁੰਡਾ ਨਹੀਂ ਲੱਗਾ, ਕਦੇ ਲੱਗਾ ਈ ਨਹੀਂ।', text: 'Not tonight. Go and warm yourself first. The gate is not locked. It never has been.', mood: 'sad' }], undefined, () => { s.mark('nickname'); s.next(); }); } },
    },
    {
      id: 'fire', scene: 'k-lohri', goal: (s) => (s.num('til') < 3 ? `Give sesame to the fire. ${s.num('til')} of 3.` : 'Sit with them at the fire.'), from: from(-26, -112, [-36, -127]), at: (s) => (s.num('til') < 3 ? { x: FIRE.x + 62, z: FIRE.z - 62 } : s.folk.aunty.pos),
      enter: (s) => s.set('til', 0),
      on: (s) => {
        const ring: [string, number, string][] = [['aunty', 0.3, 'sitWarm'], ['farmer', 1.2, 'warm'], ['shopkeeper', 2.2, 'warm'], ['granthi', 3.1, 'sitWarm'], ['kid-red', 3.9, 'clap'], ['kid-patka', 4.5, 'dance'], ['kid-shawl', 5.1, 'sitWarm']];
        for (const [id, a, clip] of ring) { const q = { x: FIRE.x + Math.sin(a) * 104, y: 0, z: FIRE.z + Math.cos(a) * 104 }; s.bring(s.folk[id], q, a + Math.PI, clip, 2.4); }
        s.folk['sis-elder'].view!.hidden = true;
        s.spot(FIRE, 'Give til', () => { s.p.player.gesture('toss'); s.add('til', 1); s.p.sfx('fire.pop', FIRE); s.p.fx('embers', { ...FIRE, y: 40 }, { scale: 1.6 }); if (s.num('til') === 3) s.p.saveQuiet?.(); }, 128, () => s.num('til') < 3);
        const banto = s.folk.aunty; banto.label = 'Sit'; banto.talk = () => (s.num('til') < 3 ? [say(W.banto, 'ਪਹਿਲਾਂ ਅੱਗ ਨੂੰ ਤਿਲ ਪਾ। ਈਸ਼ਰ ਆਏ, ਦਲਿੱਦਰ ਜਾਏ।', 'First give the fire its sesame. Let blessings come and laziness go.', 'glad')] : end(s));
        s.folk['kid-red'].label = 'A story?'; s.folk['kid-red'].talk = () => tale(s);
      },
      tick: (s) => { if (s.t % 90 === 10) s.p.sfx('dhol.roll', FIRE, 0.8); if (s.t % 30 === 12) s.p.fx('ember', { ...FIRE, y: 50 }); },
    },
  ],
});
/** Children run. They look back and dawdle for somebody who has dropped behind, and tear after anybody who gets to the gate before them. */
const RUN = 5.4;
export function lead(s: Stage, goal: { x: number; z: number }) {
  const me = s.p.player.pos, mine = distXZ(me, { ...me, ...goal }); for (const [i, k] of kids(s).entries()) { if (!k.busy) continue; const ahead = mine - distXZ(k.pos, { ...k.pos, ...goal }); k.pace = (ahead < -60 ? 7.4 : ahead > 420 ? 2.2 : ahead > 240 ? 3.8 : RUN) + i * 0.12; }
}
/** Plain data, not a function: a function here would keep the whole scene it was made in. */
let GATE: ReturnType<typeof door>[] = []; let K: Plan | null = null;
const troopAt = (s: Stage) => kids(s).forEach((k, i) => k.put(at(-46 + i * 1.2, 74), 2.6));
const troopTo = (s: Stage) => kids(s).forEach((k, i) => k.go({ ...FIRE, x: FIRE.x + 60 + i * 30, z: FIRE.z - 90 }, 3.4));

/** The old quest, whole, told at the fire. */
export const tale = (s: Stage) => [
  say(W.preet, 'ਬਾਬਾ ਜੀ, ਕੋਈ ਕਹਾਣੀ? ਡਰਾਉਣੀ ਵਾਲੀ?', 'Baba ji, a story? A scary one?', 'glad'),
  say(W.papa, 'ਇੱਕ ਹੈ ਤਾਂ ਸਹੀ। ਮੈਂ ਆਪਣੇ ਪੁੱਤ ਨੂੰ ਹਰ ਸਿਆਲ ਸੁਣਾਉਂਦਾ ਸੀ। ਇੱਕ ਲਾਲਟੈਣ, ਤੇ ਇੱਕ ਖੋਖਲਾ ਪਹਾੜ।', 'There is one. I told it to my son every winter. A lantern, and a mountain with nothing inside.', 'glad'),
  { text: 'Tell the tale of the Hollow? You can come back to the fire at any time from the pause menu.', pa: 'ਖੋਖਲੇ ਪਹਾੜ ਦੀ ਕਹਾਣੀ ਸੁਣਾਉਣੀ ਏ?', choices: [opt('ਸੁਣੋ ਫੇਰ', 'Tell it now', () => { s.mark('tale-begun'); s.papa.back = ['k-lohri', s.papa.ch > 8 ? 'after' : 'fire']; s.p.goTo('village', 'start'); }), opt('ਹਾਲੇ ਨਹੀਂ', 'Another night')] },
];
const end = (s: Stage) => [
  say(W.banto, 'ਬਹਿ ਜਾ, ਬਾਬਾ। ਤੂੰ ਉਸ ਬੂਹੇ ਤੇ ਖਲੋਤਾ ਸੀ। ਮੈਂ ਵੇਖਿਆ।', 'Sit, baba. You were standing at that gate. I saw.', 'calm'),
  say(W.banto, 'ਉਸ ਘਰ ਇੱਕ ਮੁੰਡਾ ਹੁੰਦਾ ਸੀ। ਹਰ ਕੰਧ ਤੇ ਚਿੜੀ ਖੁਰਚਦਾ ਫਿਰਦਾ। ਚਿੜਾ ਕਹਿੰਦੇ ਸੀ ਉਹਨੂੰ। ਬਾਹਰ ਗਿਆ, ਮੁੜਿਆ ਨਹੀਂ।', 'There was a boy in that house. He scratched a sparrow on every wall. Chirra, we called him. He went abroad. He never came back.', 'sad'),
  say(W.papa, 'ਮੁੜ ਆਇਆ ਏ, ਭਾਬੀ।', 'He has come back, Bhabi.', 'shy'),
  say(W.banto, 'ਹਾਏ ਮੈਂ ਮਰ ਜਾਂ। ਚਿੜਾ! …ਠਹਿਰ। ਇਹ ਤੇਰੀ ਅਮਾਨਤ, ਚਾਲੀ ਸਾਲ ਤੋਂ ਮੇਰੇ ਸੰਦੂਕ ਚ ਪਈ ਏ।', 'Oh, I could die. Chirra! …Wait. This is yours. It has been in my trunk for forty years.', 'awe'),
  tell('ਇੱਕ ਫੋਟੋ। ਇੱਕ ਮੁੰਡਾ, ਤੇ ਉਹਦੇ ਨਾਲੋਂ ਵੱਡਾ ਸਾਈਕਲ। ਅੱਗ ਦੇ ਚਾਨਣ ਚ ਪਹੀਆ ਘੁੰਮਦਾ ਜਾਪਦਾ ਏ।', 'A photograph. A boy, and a bicycle bigger than he is. In the firelight the wheel seems to turn.', { do: () => s.remember('photo-boy') }),
  { text: 'Hold it closer to the fire?', pa: 'ਅੱਗ ਦੇ ਹੋਰ ਨੇੜੇ ਕਰੋ?', choices: [opt('ਹਾਂ', 'Look into the photograph', () => s.next()), opt('ਹਾਲੇ ਨਹੀਂ', 'Stay by the fire a while')] },
];

const gates = (p: Plan) => GATES.map(([e, n]) => door(p, e, n));
export const lohri = village('k-lohri', 'Karwal', 'now', 'lohri', () => ({ model: 'orange-turban-elder', pace: 56 }), (k) => { K = plan(k); around(k, FIRE, 46); dhurries(k.b, FIRE); k.b.light(FIRE.x, 70, FIRE.z, '#ff9a48', 2.4, 760, 0.22); }, (s, { k, person }) => {
  const doors = (GATE = gates(plan(k))); s.prop('fire', new Thing('bonfire', FIRE));
  TROOP.forEach((id, i) => person([W.preet, W.gagan, W.mithi][i], at(4 + i, -84)).solid = false); HOSTS.forEach((h, i) => person(h, doors[i].at, doors[i].yaw)); person(W.deepo, at(...HOME.court), 1.57).view!.hidden = true;
  s.prop('mark', new Thing('sparrow-mark', SCRATCHED_BRICK, Math.PI / 2, {scale:.715}));
  if (s.papa.ch > 8) after(s, person as never);
}, ['papa-boy']);
/** Once the story is over the village is simply somewhere to be. */
function after(s: Stage, person: (w: { name: string; face: string }, pos: ReturnType<typeof at>, yaw?: number) => Folk) {
  const ring: [string, number, string][] = [['aunty', 0.3, 'sitWarm'], ['farmer', 1.2, 'warm'], ['shopkeeper', 2.2, 'warm'], ['granthi', 3.1, 'sitWarm'], ['kid-red', 3.9, 'clap'], ['kid-patka', 4.5, 'dance'], ['sis-elder', 5.3, 'sitWarm']];
  for (const [id, a, clip] of ring) { const f = s.folk[id]; f.put({ x: FIRE.x + Math.sin(a) * 104, y: 0, z: FIRE.z + Math.cos(a) * 104 }, a + Math.PI).act(clip); f.face = a + Math.PI; f.view!.hidden = false; } s.folk['kid-shawl'].put(at(-24, -118), 0);
  s.folk['kid-red'].label = 'A story?'; s.folk['kid-red'].talk = () => tale(s); s.folk['sis-elder'].talk = () => [say(W.deepo, 'ਬਹਿ ਜਾ, ਚਿੜਿਆ। ਅੱਗ ਅਜੇ ਬਹੁਤ ਏ।', 'Sit down, Chirrea. There is plenty of fire left.', 'glad')]; s.folk.aunty.talk = () => [say(W.banto, 'ਅਗਲੀ ਲੋਹੜੀ ਵੀ ਏਥੇ ਈ, ਸੁਣ ਲੈ।', 'Next Lohri too, right here, do you hear me?', 'glad')];
  const son = person(W.son, { x: FIRE.x + Math.sin(5.9) * 104, y: 0, z: FIRE.z + Math.cos(5.9) * 104 }, 5.9 + Math.PI); son.act('warm'); son.face = 5.9 + Math.PI; son.talk = () => [say(W.son, 'ਪਾਪਾ, ਇੱਕ ਵਾਰੀ ਫੇਰ ਸ਼ੁਰੂ ਤੋਂ ਸੁਣਾਓ।', 'Papa. Tell it to me again from the beginning.', 'glad')];
}
void M;
