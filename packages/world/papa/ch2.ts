import { distXZ } from '@engine/core/math';
import { Beats, Cricket, Keep, Riding } from '@gameplay/papa/modes';
import { Stage, chapter, facing, opt, say, tell } from '@gameplay/papa/stage';
import { Ball, Bicycle, Thing } from '@gameplay/papa/things';
import { HOME, Karwal, tree } from '../karwal/village';
import { M, SPARROW, along, lane } from '../karwal/geo';
import { CUT_BANK, DIG_PERIOD, IRRIGATION, earthwork } from './irrigation';
import { PUMP_ACTION, PUMP_PERIOD } from '../karwal/pump';
import { haystack } from '../karwal/props';
import { AKHARA, around, at, door, from, SCRATCH, scratched, village, yawTo, plan, type Plan } from './common';
import { train } from './ch4';
import { W } from './people';
import type { Rng } from '@engine/core/rng';

const court = at(...HOME.court), step = at(...HOME.step), FIELD = at(-214, -100), NAKKA = at(...IRRIGATION[3]);
const TAI: [number, number] = [-30, 4];
/** Things worth stopping for between Karwal and Talibpur. */
export const KEEPS = [
  { id: 's-tubewell', what: 'sound' as const, label: 'The tubewell, filling its tank', at: at(226, 142), source: 'gush', stop: at(219.5, 147.5) },
  { id: 's-chakki', what: 'sound' as const, label: 'The flour mill, tuk-tuk-tuk', at: at(402, 324), source: 'tuk', stop: at(405, 314) },
  { id: 'p-mustard', what: 'picture' as const, label: 'Mustard, as far as the haze lets you', at: at(453, 330), source: 'wind', stop: at(437, 341.5) },
  { id: 's-safeda', what: 'sound' as const, label: 'Wind in the eucalyptus', at: at(500, 380), source: 'wind', stop: at(494, 387) },
  { id: 'p-sparrows', what: 'picture' as const, label: 'Every sparrow in the district, on one well', at: at(560, 486), source: 'sparrow', stop: at(559, 477.5) },
];
export const SCHOOL2 = at(706, 640), TEACH = at(701, 627);
const done = (s: Stage) => ['lassi', 'pump', 'water'].filter((e) => s.papa.album.includes(e)).length;
const kept = (s: Stage) => KEEPS.filter((k) => s.papa.album.includes(k.id));
const enough = (s: Stage) => { const k = kept(s); return k.length >= 3 && k.some((q) => q.what === 'sound') && k.some((q) => q.what === 'picture'); };
const PITCH = at(-205, -32), BOWL = at(-187, -32), LOST = at(-107.1, -3);

export const ch2 = chapter({
  ch: 2, pa: 'ਪਾਪਾ ਬਣਨ ਤੋਂ ਪਹਿਲਾਂ', title: 'Before He Was Papa', when: 'Inside a photograph. Karwal, about fifty-eight years ago.',
  beats: [
    {
      id: 'errands', scene: 'k-then', from: from(HOME.court[0], HOME.court[1], HOME.chulha), goal: (s) => {
        if (s.has('lassi-carry')) return 'Take the lassi to Bhabi. Walk slowly.';
        if (s.has('roti-carry')) return 'Bring the roti to Bapu in the field.';
        if (s.has('nakka')) return 'Open the water channel beside Bapu’s field.';
        const count = done(s);
        if (!count) return 'Bebe has three errands before school. Any order.';
        if (count === 3) return 'All three errands done.';
        return (s.papa.album.includes('pump') ? 'Ask Bebe what to carry.' : 'Fill the pot at the pump.') + ' ' + count + ' of 3 done.';
      },
      at: (s) => {
        if (s.has('lassi-carry')) return door(K!, ...TAI).at;
        if (s.has('roti-carry')) return FIELD;
        if (s.has('nakka')) return NAKKA;
        if (!s.papa.album.includes('pump')) return { x: s.memo.px, z: s.memo.pz };
        return s.folk.bebe.pos;
      },
      enter: (s) => {
        const { x, z } = s.p.player.pos;
        s.frameDialogue({ x: x + 49, y: 55, z: z + 133 }, { x: x - 81, y: 23, z: z - 88 }, 51, [
          say(W.bebe, 'ਉੱਠ ਪਿਆ, ਚਿੜਿਆ? ਸੂਰਜ ਤੇਰੇ ਨਾਲੋਂ ਪਹਿਲਾਂ ਉੱਠ ਕੇ ਖੇਤ ਵੀ ਵਾਹ ਆਇਆ।', 'Up at last, Chirrea? The sun rose before you and has already ploughed a field.', 'glad'),
          say(W.boy, 'ਬੇਬੇ, ਸਕੂਲ!', 'Bebe, school!', 'shy'),
          say(W.bebe, 'ਪਹਿਲਾਂ ਤਿੰਨ ਕੰਮ। ਨਲਕਾ ਗੇੜ, ਭਾਬੀ ਨੂੰ ਲੱਸੀ ਦੇ ਆ, ਤੇ ਬਾਪੂ ਨੂੰ ਰੋਟੀ। ਫੇਰ ਸਾਈਕਲ ਤੇਰਾ।', 'Three errands first. Pump the water, take lassi to Bhabi, and roti to your Bapu in the field. Then the bicycle is yours.', 'calm')
        ]);
        s.unmark('lassi-carry'); s.unmark('roti-carry');
      },
      on: (s) => {
        const b = s.folk.bebe, p = s.folk.bapu, tai = s.folk.aunty, T = door(K!, ...TAI); b.act('stir'); b.face = facing(b.pos, at(...HOME.chulha)); s.memo.px = PUMP.x - 26; s.memo.pz = PUMP.z - 22; tai.put(T.at, T.yaw).act('armsCrossed'); p.act('idle'); s.props.flow.view!.ch.fill = s.papa.album.includes('water') ? 1 : 0.12; s.props.can.view!.hidden = s.has('lassi-carry') || s.papa.album.includes('lassi');
        // 1. The pump.
        s.spot({ x: s.memo.px, z: s.memo.pz }, 'Pump', () => { s.p.player.yaw = yawTo(s.p.player.pos, PUMP); s.mode = new Beats(PUMP_ACTION, 'ਨਲਕਾ ਗੇੜ', 7, 'pump', 'pump', () => { s.remember('pump'); s.p.saveQuiet?.(); }, PUMP_PERIOD, 0.55, 0.88, () => s.p.fx('ripple', { ...PUMP, y: 6 })); }, 58, () => !s.papa.album.includes('pump') && !carry(s));
        // 2 and 3 start with Bebe.
        b.talk = () => { if (carry(s) || s.has('nakka')) return [say(W.bebe, 'ਹਾਲੇ ਇੱਥੇ ਈ ਏਂ? ਉੱਡ ਜਾ!', 'Still here? Fly!', 'stern')]; const left = [!s.papa.album.includes('lassi') && opt('ਭਾਬੀ ਦੀ ਲੱਸੀ', 'The lassi for Bhabi', () => { s.mark('lassi-carry'); s.memo.full = 100; s.props.can.view!.hidden = true; s.p.player.view!.tag = { handR: 'can' }; s.note('Do not run with it.', 'Lassi remembers.'); }), !s.papa.album.includes('water') && opt('ਬਾਪੂ ਦੀ ਰੋਟੀ', 'Roti for Bapu ji', () => { s.mark('roti-carry'); s.p.player.view!.tag = { handR: 'bundle' }; })].filter(Boolean) as ReturnType<typeof opt>[]; return left.length ? [{ who: 'Bebe', face: 'bebe', pa: 'ਕਿਹੜਾ ਕੰਮ?', text: 'Which one now?', mood: 'glad' as const, choices: left }] : [say(W.bebe, 'ਹੁਣ ਨਲਕਾ ਰਹਿ ਗਿਆ। ਮੱਟ ਖਾਲੀ ਪਿਆ ਏ।', 'Only the pump now. The big pot is empty.', 'calm')]; };
        if (s.has('lassi-carry')) { s.memo.full = 100; s.p.player.view!.tag = { handR: 'can' }; } if (s.has('roti-carry')) s.p.player.view!.tag = { handR: 'bundle' };
        tai.talk = () => { if (!s.has('lassi-carry')) return [say(W.banto, 'ਆ ਗਿਆ ਪਿੰਡ ਦਾ ਚਿੜਾ! ਮੇਰੀ ਕੰਧ ਤੋਂ ਦੂਰ ਰਹੀਂ।', 'Here comes the sparrow of the village! You keep away from my wall.', 'stern')]; const f = s.memo.full; return [say(W.banto, f > 80 ? 'ਵਾਹ! ਭਰੀ ਭਰਾਈ। ਅੱਜ ਤੁਰ ਕੇ ਆਇਆਂ?' : f > 40 ? 'ਅੱਧੀ ਗਲੀ ਨੇ ਪੀ ਲਈ?' : 'ਇਹ ਲੱਸੀ ਏ ਕਿ ਲੱਸੀ ਦੀ ਖ਼ਬਰ?', f > 80 ? 'Well! Full to the brim. Did you actually walk today?' : f > 40 ? 'Did the lane drink the other half?' : 'Is this lassi, or only news of lassi?', 'glad'), say(W.banto, 'ਆਹ ਛਾਨਣੀ ਆਪਣੀ ਬੇਬੇ ਨੂੰ ਦੇ ਦੇਈਂ। ਪਿਛਲੀ ਵਿਸਾਖੀ ਦੀ ਮੰਗ ਕੇ ਲਿਆਂਦੀ ਸੀ।', 'And give your Bebe back this sieve. I borrowed it last Vaisakhi.', 'shy', { do: () => { s.unmark('lassi-carry'); s.p.player.view!.tag = {}; } })]; };
        p.talk = () => (s.has('roti-carry') ? [say(W.bapu, 'ਰੱਖ ਦੇ ਵੱਟ ਤੇ। ਕਹੀ ਫੜ। ਅੱਜ ਪਾਣੀ ਦੀ ਵਾਰੀ ਸਾਡੀ ਏ।', 'Set it on the bank. Now take the spade. The water is ours today.', 'calm'), say(W.boy, 'ਮੈਂ ਖੋਲ੍ਹਾਂ?', 'I can open it?', 'awe', { do: () => { s.unmark('roti-carry'); s.p.player.view!.tag = {}; s.mark('nakka'); } })] : s.papa.album.includes('water') ? [say(W.bapu, 'ਪਾਣੀ ਨੂੰ ਰਾਹ ਵਿਖਾ, ਧੱਕਾ ਨਾ ਦੇ। ਬੰਦਿਆਂ ਨਾਲ ਵੀ ਇਹੀ।', 'Show water the way, never push it. The same goes for people.', 'calm')] : [say(W.bapu, 'ਰੋਟੀ ਕਿੱਥੇ ਏ, ਪੁੱਤ?', 'Where is the roti, son?', 'calm')]);
        if (s.has('nakka') && (carry(s) || s.papa.album.includes('water'))) s.unmark('nakka');
        s.spot(NAKKA, 'Open the channel', () => { s.p.player.yaw = yawTo(s.p.player.pos, FIELD); s.mode = new Beats(CUT_BANK, 'ਨੱਕਾ ਖੋਲ੍ਹ', 5, 'pump', 'dig', () => { s.unmark('nakka'); s.memo.flow = 1; s.p.sfx('gush', NAKKA); s.remember('water'); s.p.saveQuiet?.(); }, DIG_PERIOD, 0.55, 0.88, () => s.p.fx('dust', NAKKA)); }, 66, () => s.has('nakka') && !carry(s));
      },
      tick: (s) => {
        const b = s.p.player; if (s.has('lassi-carry')) { if (b.speed > 4.6) s.memo.full = Math.max(8, s.memo.full - 0.8); if (b.speed > 4.6 && s.t % 14 === 0) s.p.fx('drip', { ...b.pos, y: b.pos.y + 20 }); } else if (s.memo.full && !s.papa.album.includes('lassi') && !s.p.dialogue.open) { s.set('lassi', s.memo.full); s.remember('lassi'); s.p.saveQuiet?.(); }
        if (s.memo.flow) { const c = s.props.flow.view!.ch; c.fill = Math.min(1, c.fill + 0.012); if (s.t % 60 === 0) s.p.sfx('gush', NAKKA, 0.5); }
      },
      done: (s) => done(s) === 3 && !s.has('nakka') && !carry(s) && s.p.panel?.kind !== 'memory',
    },
    {
      // On a checkpoint load, look back towards the kitchen from the lane.
      // The returning camera then clears the gatepost and shows both wheels.
      id: 'ride', scene: 'k-then', from: from(HOME.step[0] + 0.6, HOME.step[1] + 1, HOME.chulha), goal: (s) => {
        if (!s.mode) return 'Take the bicycle.';
        const found = kept(s);
        if (enough(s)) return 'Ride on to the school in Talibpur.';
        if (found.length >= 2 && found.every((k) => k.what === 'sound')) return 'Take a picture on the way to school.';
        if (found.length >= 2 && found.every((k) => k.what === 'picture')) return 'Keep a sound on the way to school.';
        return 'Keep three things on the way to school, including a sound and a picture. ' + found.length + ' of 3.';
      },
      at: (s) => {
        if (!s.mode) return s.props.bike.pos;
        if (enough(s)) return TEACH;
        const found = kept(s);
        const stops = KEEPS.filter((k) => !found.includes(k) && (found.length < 2 || !found.every((q) => q.what === k.what)));
        return (stops.find((k) => k.stop.x > s.p.player.pos.x - 400) ?? stops[0])?.stop ?? TEACH;
      },
      enter: (s) => {
        // Bebe is at the gate even if the last errand ended out in the fields.
        // Keep the bicycle in the same frame, then return to the player's heading.
        const { x, z } = at(...HOME.gate);
        s.frameDialogue({ x: x + 195, y: 54, z: z + 92 }, { x: x + 24, y: 20, z: z - 16 }, 49, [
          say(W.bebe, 'ਆਹ ਲੈ। ਚਾਚਾ ਫ਼ੌਜ ਤੋਂ ਛੁੱਟੀ ਆਇਆ ਤੇ ਆਪਣੀ ਟੇਪ ਤੇ ਕੈਮਰਾ ਛੱਡ ਗਿਆ। ਚਾਰ ਵਜੇ ਤੱਕ ਤੇਰੇ।', 'Here. Your uncle is home from the army and left his tape machine and his camera. They are yours until four o’clock.', 'glad'),
          say(W.boy, 'ਸੱਚੀਂ?', 'Truly?', 'awe'),
          say(W.bebe, 'ਰਾਹ ਚ ਜੋ ਚੰਗਾ ਲੱਗੇ, ਸਾਂਭ ਲਈਂ। ਸ਼ਾਮ ਨੂੰ ਮੈਨੂੰ ਵੀ ਵਿਖਾਈਂ। ਮੈਂ ਤਲੀਬਪੁਰ ਤੋਂ ਅੱਗੇ ਕਦੇ ਗਈ ਨਹੀਂ।', 'Whatever you like on the road, keep it. Show me tonight. I have never been further than Talibpur.', 'shy')
        ]);
      },
      on: (s) => {
        const bike = s.props.bike as Bicycle, far = [...s.papa.album].reverse().map((id) => KEEPS.find((k) => k.id === id)).find(Boolean)?.stop; bike.pos = far ? { ...far } : at(HOME.step[0] + 1.2, HOME.step[1] + 2.4); bike.yaw = bike.prevYaw = far ? yawTo(far, TEACH) : 0; if (far && s.cold) s.p.player.teleport({ ...far, x: far.x + 30 }, bike.yaw);
        s.folk.bebe.put(at(...HOME.gate), 1.57).act('wave'); s.folk.bebe.talk = null; s.folk.masterji.put(TEACH, -2.2).act('armsCrossed');
        s.actions.push(() => (!s.mode && distXZ(bike.pos, s.p.player.pos) < 66 ? { label: 'Ride', priority: 7, run: () => ride(s) } : null)); for (const k of KEEPS) if (!s.papa.album.includes(k.id)) s.spot(k.stop, k.what === 'sound' ? 'Keep this sound' : 'Take a picture', () => keep(s, k), 84, () => !s.mode && !s.papa.album.includes(k.id));
      },
      tick: (s) => { for (const k of KEEPS) if (s.t % 40 === 3 && k.what === 'sound' && s.near(k.at, 900)) s.p.sfx(k.source, k.at, 0.8); if (s.t % 110 === 50) s.p.sfx('sparrow', { ...s.p.player.pos, x: s.p.player.pos.x + 200 }, 0.4); if (!s.memo.end && enough(s) && s.near(TEACH, 200)) { s.memo.end = 1; if (s.mode) { s.mode.end?.(s); s.mode = null; } const all = kept(s); s.say([say(W.master, 'ਸਾਢੇ ਅੱਠ ਵਜੇ ਘੰਟੀ ਵੱਜੀ ਸੀ। ਹੁਣ ਕੀ ਵਜਾਉਣਾ ਏ?', 'The bell rang at half past eight. What are you here to ring now?', 'stern'), { who: 'Chirra', face: 'papa-boy', mood: 'shy' as const, pa: 'ਮਾਸਟਰ ਜੀ, ਮੈਂ ਰਾਹ ਚ…', text: 'Masterji, on the road I…', choices: all.slice(0, 4).map((k) => opt('ਇਹ ਸੁਣੋ / ਵੇਖੋ', (k.what === 'sound' ? 'Play him: ' : 'Show him: ') + k.label, () => { s.choose('showed', k.id); s.p.sfx(k.source, s.p.player.pos, 1.2); }, [say(W.master, '…ਮੇਰੇ ਪਿੰਡ ਵੀ ਇਹੀ ਆਵਾਜ਼ ਹੁੰਦੀ ਸੀ। ਵੰਡ ਤੋਂ ਪਹਿਲਾਂ।', '…My village had this, too. Before the partition.', 'sad'), say(W.master, 'ਬਹਿ ਜਾ। ਅੱਜ ਦਾ ਸਬਕ ਤੂੰ ਪੜ੍ਹਾਏਂਗਾ। ਬਾਕੀ ਵੀ ਸੁਣਾ।', 'Sit. Today you will give the lesson. Play us the rest.', 'glad')])) }], s.folk.masterji, () => { s.remember('masterji'); s.mark('taught'); s.memo.out = 1; }); } },
      done: (s) => !!s.memo.out && s.p.panel?.kind !== 'memory',
    },
    {
      id: 'cricket', scene: 'k-then-eve', from: from(-207, -26, [-187, -32]), goal: 'Score twelve before the light goes.', at: (s) => s.folk.pehlwan.pos,
      on: (s) => {
        const f = s.folk; f.pehlwan.put(BOWL, yawTo(BOWL, PITCH)).act('handsPockets'); f['kid-patka'].put(at(-178, -22), 2.4).act('clap'); f['kid-red'].put(at(-180, -45), -1).act('clap'); f['kid-shawl'].put(at(-212, -26), 1).act('sitGround');
        f.pehlwan.label = 'Bat'; f.pehlwan.talk = () => [say(W.bittu, 'ਬਾਰਾਂ ਚਾਹੀਦੇ, ਚਿੜਿਆ। ਤੇ ਜਿਹੜਾ ਗੇਂਦ ਗੁਆਵੇ, ਉਹੀ ਲੱਭੇ।', 'Twelve to win, Chirrea. And whoever loses the ball finds the ball.', 'glad'), say(W.boy, 'ਪਾ ਤਾਂ ਸਹੀ।', 'Just bowl.', 'glad')]; f.pehlwan.after = () => { f.pehlwan.after = null; f.pehlwan.talk = null; s.mode = new Cricket(s, PITCH, BOWL, f.pehlwan, s.props.ball as Ball, 12, { ...LOST, y: 4 }, () => { s.remember('six'); s.next(); }); };
      },
    },
    {
      id: 'ball', scene: 'k-then-eve', from: from(-150, -40, [-137, -45]), goal: (s) => s.memo.got ? 'Follow the light between the two walls.' : 'The ball went in among the houses. Find it.', at: (s) => (s.memo.got ? at(...SPARROW[5]) : LOST), quiet: (s) => !s.memo.got && s.t < 700,
      on: (s) => {
        const b = s.props.ball as Ball; b.view!.hidden = false; b.free = false; b.pos = { ...LOST, y: 4 }; b.prevPos = { ...b.pos }; s.folk.pehlwan.put(at(-146, -40), 1.5).act('armsCrossed'); s.folk.pehlwan.talk = () => [say(W.bittu, 'ਪੱਛਮੀ ਗਲੀ ਤੋਂ ਅੰਦਰ, ਕਿਤੇ ਘਰਾਂ ਦੇ ਵਿਚਾਲੇ। ਰਾਹ ਤਾਂ ਹੈ ਈ ਨਹੀਂ ਉੱਥੇ।', 'In from the west lane, somewhere between the houses. But there is no way through in there.', 'calm')];
        s.spot(LOST, 'Pick it up', () => { s.memo.got = 1; b.view!.hidden = true; s.p.sfx('coin'); s.say([say(W.boy, 'ਲੱਭ ਗਈ! …ਠਹਿਰ। ਗਲੀ ਅੱਗੇ ਵੀ ਜਾਂਦੀ ਏ।', 'Got it! …Wait. It keeps going.', 'awe'), tell('ਦੋ ਕੰਧਾਂ ਦੇ ਵਿਚਾਲੇ, ਮੋਢੇ ਜਿੰਨਾ ਰਾਹ। ਅੱਗੋਂ ਚਾਨਣ ਆਉਂਦਾ ਏ।', 'Between two walls, a way as wide as your shoulders. There is light at the far end.')]); }, 60, () => !s.memo.got);
      },
      tick: (s) => { if (s.memo.got && !s.memo.end && s.near(at(...SPARROW[5]), 70)) { s.memo.end = 1; s.say([
        say(W.boy, 'ਇਹ ਤਾਂ ਵੱਡੀ ਗਲੀ ਏ! ਪੂਰੇ ਪਿੰਡ ਦਾ ਗੇੜਾ ਬਚ ਗਿਆ।', 'This is the big lane! That saves going round the whole village.', 'awe'),
        { text: 'You have a nail in your pocket. You always have a nail. Where does the sparrow go?', pa: 'ਜੇਬ ਚ ਕਿੱਲ ਏ। ਚਿੜੀ ਕਿੱਥੇ ਖੁਰਚਣੀ ਏ?', choices: [opt('ਨੀਵੀਂ, ਜਿੱਥੇ ਦੀਪੋ ਵੀ ਵੇਖ ਲਵੇ', 'Low, where Deepo can find it', () => s.choose('mark', 'low')), opt('ਉੱਚੀ, ਜਿੱਥੇ ਸਿਰਫ਼ ਮੈਂ', 'High up, where only you will look', () => s.choose('mark', 'high'))] },
      ], undefined, () => { s.p.sfx('scratch', s.p.player.pos); s.say([say(W.bittu, 'ਓਏ! ਗੇਂਦ!', 'Oi! The ball!', 'stern'), { text: 'It is Bittu’s ball. It is also the best six anyone has ever hit.', pa: 'ਗੇਂਦ ਬਿੱਟੂ ਦੀ ਏ। ਪਰ ਛੱਕਾ ਤੇਰਾ।', choices: [opt('ਗੇਂਦ ਮੋੜ ਦਿਓ', 'Throw it back', () => s.choose('ball', 'back')), opt('ਜੇਬ ਚ ਪਾ ਲਓ', 'Keep it', () => s.choose('ball', 'kept'))] }], undefined, () => { s.remember('sparrow'); s.memo.out = 1; }); }); } },
      done: (s) => !!s.memo.out && s.p.panel?.kind !== 'memory',
    },
    {
      id: 'lantern', scene: 'k-then-eve', from: from(-104, 28, [-70, 18]), goal: 'Deepo is waiting at the gate.', at: (s) => s.folk['sis-girl'].pos,
      on: (s) => { const d = s.folk['sis-girl']; d.view!.hidden = false; d.put(step, 1.57).act('handsPockets').hold('gateLamp'); d.talk = () => [
        say(W.girl, 'ਕਿੱਥੇ ਸੀ? ਬੇਬੇ ਨੇ ਤਿੰਨ ਵਾਰੀ ਵਾਜ ਮਾਰੀ।', 'Where were you? Bebe has called three times.', 'stern'), say(W.boy, s.chose('mark') === 'low' ? 'ਇੱਕ ਰਾਹ ਲੱਭਿਆ। ਤੈਨੂੰ ਵੀ ਵਿਖਾਵਾਂਗਾ। ਚਿੜੀ ਵੇਖੀਂ।' : 'ਕਿਤੇ ਨਹੀਂ।', s.chose('mark') === 'low' ? 'I found a way through. I will show you too. Look for the sparrow.' : 'Nowhere.', s.chose('mark') === 'low' ? 'glad' : 'shy'),
        say(W.girl, s.chose('mark') === 'low' ? 'ਝੂਠਾ। …ਸੱਚੀਂ?' : 'ਤੇਰੇ ਗੋਡੇ ਤੇ ਅੱਧੇ ਪਿੰਡ ਦੀ ਮਿੱਟੀ ਏ, ਤੇ ਕਿਤੇ ਨਹੀਂ?', s.chose('mark') === 'low' ? 'Liar. …Really?' : 'Half the village is on your knees, and you were nowhere?', 'glad'),
        say(W.girl, 'ਅੱਜ ਰਾਤ ਨਹਿਰ ਤੇ ਦੀਵੇ ਨੇ। ਪਾਰ ਜਾਣ ਲਈ ਕਿਸੇ ਨੂੰ ਬੂਹਾ ਫੜਨਾ ਪੈਂਦਾ ਏ।', 'There are lamps on the canal tonight. For one to cross, somebody has to hold the gate.', 'calm'), say(W.boy, 'ਮੈਂ ਜਾਵਾਂਗਾ। ਲਾਲਟੈਣ ਮੈਂ ਫੜਾਂਗਾ।', 'I will go. I will carry the lantern.', 'glad'), say(W.girl, 'ਤੇ ਬੂਹਾ?', 'And the gate?', 'shy')]; d.after = () => s.next(); },
    },
  ],
});
const carry = (s: Stage) => s.has('lassi-carry') || s.has('roti-carry');
const ride = (s: Stage) => { const m = new Riding(s.props.bike as Bicycle, s); m.offer = () => { const k = KEEPS.find((q) => !s.papa.album.includes(q.id) && s.near(q.stop, 190)); return k ? { label: k.what === 'sound' ? 'Keep this sound' : 'Take a picture', run: () => { m.end(s); keep(s, k, true); } } : null; }; s.mode = m; };
const keep = (s: Stage, k: (typeof KEEPS)[number], back = false) => { s.mode = new Keep(k.what, k.label, k.at, k.id, () => { s.remember(k.id); s.note(k.what === 'sound' ? 'Kept a sound' : 'Kept a picture', k.label); s.p.saveQuiet?.(); if (back) ride(s); }, k.source); };
let K: Plan | null = null; let PUMP = at(HOME.e + 4.9, HOME.n - HOME.half.n + 2.0);

/** Set dressing that only the seventies have: the mill, the old well, the school at Talibpur (a stand-in, see the geodata notes). */
function dress(k: Karwal) {
  if(k.hour==='morning') earthwork(k.b);
  K = plan(k); const { b } = k, r = b.rng as Rng; const T = KEEPS[0].at, C = KEEPS[1].at, w = KEEPS[4].at;
  b.box(T.x + 40, T.y - 8, T.z, 110, 92, 96, { mat: 'brick', tint: '#d9b79e', bevel: 0, uv: 60 }); b.box(T.x + 40, T.y + 84, T.z, 122, 7, 108, { mat: 'plaster', tint: '#c7ab80', solid: false }); b.box(T.x - 48, T.y - 8, T.z, 66, 34, 80, { mat: 'plaster', tint: '#b8ab92', bevel: 1 }); b.box(T.x - 48, T.y + 24, T.z, 54, 3, 68, { mat: 'glass', bevel: 0, solid: false }); b.cyl(T.x - 22, T.y + 44 - 40 / 2, T.z, 6, 6, 40, { mat: 'metal', roll: Math.PI / 2, tint: '#6b5a48', seg: 10, solid: false }); k.nav.rect(T.x, T.z, 190, 100, 0, 12);
  b.box(C.x, C.y - 8, C.z, 210, 118, 150, { mat: 'brick', tint: '#e0bfa6', bevel: 0, uv: 60 }); b.box(C.x, C.y + 110, C.z, 226, 8, 166, { mat: 'thatch', tint: '#b99a66', solid: false }); b.cyl(C.x + 70, C.y + 112, C.z, 5, 5, 60, { mat: 'metal', tint: '#4a4038', seg: 8, solid: false }); b.box(C.x + 10, C.y, C.z + 77, 60, 84, 5, { mat: 'dark', bevel: 0, solid: false }); k.nav.rect(C.x, C.z, 210, 150, 0, 14);
  b.lathe(w.x, w.y - 6, w.z, [[46, 0], [46, 26], [42, 32], [30, 32]], { mat: 'brick', tint: '#d2ab92', seg: 20, uv: 40 }); for (const s of [-1, 1]) b.cyl(w.x + s * 40, w.y + 20, w.z, 4, 3.4, 78, { mat: 'timber', seg: 8, solid: false }); b.cyl(w.x, w.y + 96 - 92 / 2, w.z, 3.4, 3.4, 92, { mat: 'timber', roll: Math.PI / 2, seg: 8, solid: false }); k.nav.rect(w.x, w.z, 90, 90, 0, 12);
  const S = SCHOOL2; b.at(S.x, S.y, S.z, 0.15, () => { b.box(0, -10, 0, 620, 122, 200, { mat: 'brick', tint: '#dcb79e', bevel: 0, uv: 62 }); b.box(0, 112, 0, 650, 8, 240, { mat: 'plaster', tint: '#cfc2a4', solid: false }); for (let i = -4; i <= 4; i++) { b.cyl(i * 72, 0, 118, 5, 5, 112, { mat: 'plaster', tint: '#f1e7cd', seg: 8, solid: false }); if (i % 2 === 0) b.box(i * 72 + 30, 0, 101, 40, 80, 5, { mat: 'planks', tint: '#7c5a3a', solid: false, bevel: 0 }); } b.box(-40, 74, 122, 3, 22, 3, { mat: 'metal', solid: false }); b.lathe(-40, 60, 122, [[9, 0], [7, 8], [3, 14]], { mat: 'gold', seg: 12, solid: false }); }); k.nav.rect(S.x, S.z, 620, 220, 0.15, 14); tree(k, 'bohr', 690, 622, 1.5);
  { const a = AKHARA; b.lathe(a.x, a.y - 3, a.z, [[166, 0], [162, 12], [146, 14], [134, 5]], { mat: 'dirt', tint: '#a9774b', seg: 36, solid: { noLedge: true } }); b.cyl(a.x, a.y + 0.6, a.z, 138, 138, 2, { mat: 'dirt', tint: '#c98f5c', seg: 36, solid: false }); for (let i = 0; i < 3; i++) b.lathe(a.x + 150 + i * 17, a.y, a.z - 96, [[3, 0], [9, 5], [11, 22], [6, 32], [2.4, 37], [2.4, 50], [3.4, 53]], { mat: 'timber', tint: '#a5723f', seg: 12, solid: false }); }
  PUMP = at(HOME.e + 4.9, HOME.n - HOME.half.n + 2.0); const h = at(-222, -112); haystack(b, h.x, h.y, h.z, r); k.nav.rect(h.x, h.z, 90, 90, 0, 10); void around; void lane; void M; void court;
}
// Use the bed's subdivisions so the dry bends stay below the current
// as it reaches the far end of the field.
function flow() {
  const points=along(IRRIGATION,5).map(([e,n])=>at(e,n)), start=points[0];
  const pts=points.map(q=>[q.x-start.x,q.y-start.y,q.z-start.z].map(v=>v.toFixed(2)).join(',')).join(';');
  return new Thing('flow',{...start,y:start.y+4.16},0,{ch:{fill:.12},tag:{pts,half:'15'}});
}
export const morning = village('k-then', 'Karwal, as he remembers it', 'then', 'morning', (q) => ({ model: (q.papa?.ch ?? 2) > 2 ? 'papa-young' : 'papa-boy', pace: 60 }), dress, (s, set) => {
  const { person } = set; if (s.papa.ch === 4) return train(s, set);
  person(W.bebe, at(HOME.chulha[0] - 0.9, HOME.chulha[1] - 0.9), 0.8); person(W.bapu, FIELD, 1.2); person(W.banto, at(...TAI)); person(W.master, TEACH, -2.2); s.prop('flow', flow()); s.prop('bike', new Bicycle(at(HOME.step[0] + 1.2, HOME.step[1] + 2.4), 0)); s.prop('can', new Thing('can', at(HOME.chulha[0] - 1.6, HOME.chulha[1] - 1.4)));
  for (let i = 0; i < 7; i++) s.prop('bird' + i, new Thing('sparrow', { ...KEEPS[4].at, x: KEEPS[4].at.x - 34 + i * 11, y: KEEPS[4].at.y + 101 }, i * 1.3));
});
export const evening = village('k-then-eve', 'Karwal, as he remembers it', 'then', 'evening', () => ({ model: 'papa-boy', pace: 60 }), (k) => { K = plan(k); }, (s, { k, person }) => {
  person(W.bittu, BOWL, 0, { scale: 0.74 }); person(W.gagan, at(-178, -22)); person(W.preet, at(-180, -45)); person(W.mithi, at(-212, -26)); person(W.girl, step, 1.57).view!.hidden = true; if (s.papa.ch === 3) person(W.bebe, step, 1.57); s.prop('ball', new Ball(PITCH));
  for (let i = -1; i <= 1; i++) { const q = at(-206.4, -32 + i * 0.12); s.prop('stump' + i, new Thing('stump', q)); } for (const [id, e, n] of [['mark', -105.7, 24.4], ['mark2', ...SCRATCH]] as const) s.prop(id, scratched(k.plots, e, n, s.chose('mark') === 'high' ? 62 : 44)).view!.hidden = !s.chose('mark');
});
