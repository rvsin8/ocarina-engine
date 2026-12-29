import { distXZ, type Vec3 } from '@engine/core/math';
import type { Play } from '@gameplay/context';
import type { SceneBuild } from '@gameplay/game';
import { Folk } from '@gameplay/papa/folk';
import { Beats, Bout, Carry, Keep } from '@gameplay/papa/modes';
import { Stage, chapter, entrances, facing, opt, say, tell, type Who } from '@gameplay/papa/stage';
import { HOME } from '../karwal/village';
import { M } from '../karwal/geo';
import { AKHARA, at, from, type Set } from './common';
import { F, GATE, PIT, STALLS, VAID, WHEEL, fair, fairEnv } from './fair';
import { W } from './people';

const beside = at(-31.6, -121.6), ff = (e: number, n: number, face: [number, number]): [number, number, number] => { const a = F(e, n), b = F(...face); return [a.x, a.z, Math.atan2(b.x - a.x, b.z - a.z)]; };
const money = (s: Stage) => s.num('rupee');
const front = (q: Vec3, side: number) => ({ ...q, x: q.x + side });
const buy = (s: Stage, id: string, price: number, pa: string, en: string) => opt(pa, `${en} (${price} rupees)`, () => { s.add('rupee', -price); s.mark('mela:' + id); s.p.sfx('coin'); s.p.saveQuiet?.(); }, undefined, money(s) < price ? `You have ${money(s)}` : undefined);
const bought = (s: Stage, id: string) => s.has('mela:' + id);

export const ch4 = chapter({
  ch: 4, pa: 'ਮੇਲਾ', title: 'The Mela', when: 'He is eighteen. The mustard is in flower.',
  beats: [
    {
      id: 'train', scene: 'k-then', from: from(24, -95, [-36, -127]), goal: (s) => (s.has('mugdar') ? 'Learn the three answers.' : 'Bittu is at the akhara, south of the lane.'), at: (s) => s.folk.pehlwan.pos,
      on: (s) => {
        const b = s.folk.pehlwan; b.put(beside, facing(beside, at(HOME.e, HOME.n))).act('armsCrossed'); b.label = 'Train';
        const hold = (won: boolean) => { if (!won) { s.say([say(W.bittu, 'ਮਿੱਟੀ ਕਿਹੋ ਜਿਹੀ ਲੱਗੀ? ਉੱਠ, ਫੇਰ।', 'How does the earth taste? Up. Again.', 'glad')], b, spar); return; } s.remember('akhara'); s.say([
          say(W.bittu, 'ਬੱਸ, ਬੱਸ! ਮੰਨ ਗਏ। …ਐਤਵਾਰ ਮੇਲਾ ਏ, ਚਿੜਿਆ। ਅਸੀਂ ਦੋਵੇਂ ਨਾਂ ਲਿਖਾਵਾਂਗੇ।', 'Enough, enough! I yield. …Sunday is the mela, Chirrea. We put both our names down.', 'glad'), say(W.young, 'ਕਾਲਾ ਵੀ ਆਵੇਗਾ।', 'Kala will be there too.', 'calm'), say(W.bittu, 'ਆਵੇ। ਜੇ ਇੱਕ ਡਿੱਗਿਆ, ਦੂਜਾ ਚੁੱਕੂ। ਪੱਕਾ?', 'Let him come. If one of us goes down, the other picks him up. Promise?', 'calm'), say(W.young, 'ਪੱਕਾ।', 'Promise.', 'glad')], b, () => s.next()); };
        const spar = () => { s.mode = new Bout(s, b, AKHARA, { them: 'Bittu', round: 'Practice. He will show you each hold.', wind: 42, gain: 0.34, loss: 0.08, order: ['push', 'pull', 'left', 'right'], done: hold }); };
        b.talk = () => (s.has('mugdar') ? [say(W.bittu, 'ਧੱਕੇ ਤਾਂ ਪਿੱਛੇ ਹੋ, ਖਿੱਚੇ ਤਾਂ ਅੱਗੇ ਪੈ, ਘੁਮਾਵੇ ਤਾਂ ਉਲਟਾ ਪੈਰ ਧਰ।', 'He pushes, you give. He pulls, you drive in. He turns you, step across him. Wait for it, then move.', 'calm')] : [
          say(W.bittu, 'ਸੂਰਜ ਚੜ੍ਹੇ ਨੂੰ ਘੰਟਾ ਹੋ ਗਿਆ। ਤੇਰੇ ਮੁਗਦਰ ਰੋਂਦੇ ਪਏ ਨੇ।', 'The sun has been up an hour. Your clubs are lying there weeping.', 'stern'), say(W.young, 'ਬੇਬੇ ਨੇ ਮੱਝ ਚੋਣ ਲਾ ਦਿੱਤਾ ਸੀ।', 'Bebe had me milking the buffalo.', 'shy'), say(W.bittu, 'ਮੱਝ ਕੋਲੋਂ ਹਾਰ ਕੇ ਆਇਆਂ? ਚੱਲ, ਅੱਠ ਗੇੜੇ।', 'And who won? Come on. Eight swings.', 'glad')]);
        b.after = () => { if (s.mode) return; if (s.has('mugdar')) { b.after = null; spar(); } else { const p = s.p.player; p.pos = { x: AKHARA.x - 40, y: AKHARA.y + 2, z: AKHARA.z - 20 }; p.view!.tag = { handR: 'mugdar' }; s.mode = new Beats('Swing with your breath', 'ਮੁਗਦਰ', 8, 'mugdar', 'whoosh', () => { p.view!.tag = {}; s.mark('mugdar'); s.p.saveQuiet?.(); s.say(b.talk!(s.p), b); }, 34, 0.55, 0.86); } };
      },
      done: () => false,
    },
    {
      id: 'fair', scene: 'k-mela', from: ff(-6, -43, [-3, -20]), at: (s) => (!bought(s, 'dhol') ? front(STALLS.dhol, -60) : !bought(s, 'bangles') && money(s) >= 3 ? front(STALLS.churi, 74) : !bought(s, 'photo') && money(s) >= 3 ? front(STALLS.photo, -76) : !bought(s, 'jalebi') && money(s) >= 2 ? front(STALLS.jalebi, 74) : s.folk.pehlwan.pos),
      goal: (s) => `Walk the fair. ${money(s)} rupee${money(s) === 1 ? '' : 's'} in your pocket. Find Bittu by the pit when you are ready.`,
      enter: (s) => {
        s.set('rupee', 5);
        s.frameDialogue(F(-9, -47.5, 81), F(-2.7, -30, 45), 50, [
          say(W.bittu, 'ਆਹ ਲੈ, ਮੇਰੇ ਤੋਂ ਪਹਿਲਾਂ ਖਰਚ ਨਾ ਦੇਈਂ। ਢੋਲ ਵੱਜੇ ਤਾਂ ਪਿੜ ਤੇ ਆ ਜਾਈਂ।', 'Do not spend it all before I do. When the dhol starts, come to the pit.', 'glad'),
          say(W.young, 'ਪੰਜ ਰੁਪਏ। ਪੂਰਾ ਮੇਲਾ।', 'Five rupees. A whole fair.', 'glad', {
            do: () => s.p.camera.setShot(F(-35.7, -24.1, 95), F(-26, -15.1, 96), 49),
          }),
        ]);
      },
      on: (s) => {
        const f = s.folk; f.pehlwan.put(F(-2.6, -9), Math.PI).act('handsPockets'); f.pehlwan.label = 'Ready';
        f.pehlwan.talk = () => [{ who: 'Bittu', face: 'pehlwan', mood: 'glad' as const, pa: 'ਤਿਆਰ ਏਂ? ਪਹਿਲਾ ਜੋੜ ਤੇਰਾ, ਜੀਤੇ ਨਾਲ।', text: 'Ready? You have the first pairing, against Jeeta.', choices: [opt('ਤਿਆਰ', 'Go to the pit', () => s.next()), opt('ਹਾਲੇ ਨਹੀਂ', 'Look around a little more')] }];
        f.churi.talk = () => (bought(s, 'bangles') ? [say(W.churi, 'ਹਰੀਆਂ ਈ ਲੈ ਗਿਆ। ਭੈਣ ਲਈ, ਨਾ?', 'You took the green. For a sister, am I right?', 'glad')] : [{ who: 'Bangle seller', face: 'aunty', mood: 'glad' as const, pa: 'ਚੂੜੀਆਂ! ਕੱਚ ਦੀਆਂ, ਹਰ ਰੰਗ। ਕਿਹਦੇ ਲਈ?', text: 'Bangles! Glass, every colour. Who are they for?', choices: [buy(s, 'bangles', 3, 'ਹਰੀਆਂ, ਦੀਪੋ ਲਈ', 'Green ones, for Deepo'), opt('ਸਿਰਫ਼ ਵੇਖ ਰਿਹਾਂ', 'Only looking')] }]);
        f.jalebi.talk = () => (bought(s, 'jalebi') ? [say(W.lala, 'ਤੱਤੀਆਂ ਖਾਈਂ, ਠੰਢੀਆਂ ਦਾ ਕੀ ਫ਼ਾਇਦਾ।', 'Eat them hot. There is no use in a cold jalebi.', 'glad')] : [{ who: 'Lala ji', face: 'shopkeeper', mood: 'glad' as const, pa: 'ਜਲੇਬੀ! ਕੜਾਹੀ ਚੋਂ ਸਿੱਧੀ।', text: 'Jalebi! Straight out of the pan.', choices: [buy(s, 'jalebi', 2, 'ਬਿੱਟੂ ਨਾਲ ਵੰਡ ਕੇ ਖਾਵਾਂਗਾ', 'Enough to share with Bittu'), opt('ਬਾਅਦ ਚ', 'Later')] }]);
        f.photo.talk = () => (bought(s, 'photo') ? [say(W.photo, 'ਫੋਟੋ ਅਗਲੇ ਹਫ਼ਤੇ ਮਿਲੂ। ਮੁਸਕਰਾਏ ਕਿਉਂ ਨਹੀਂ?', 'The print will be ready next week. Why did neither of you smile?', 'calm')] : [{ who: 'The photographer', face: 'masterji', mood: 'calm' as const, pa: 'ਇੱਕ ਫੋਟੋ, ਪਰਦੇ ਅੱਗੇ। ਪਿੱਛੇ ਤਾਜ ਮਹਿਲ ਹੋਵੇ ਭਾਵੇਂ ਪਹਾੜ।', text: 'One photograph, in front of the curtain. You may have mountains behind you, or a peacock.', choices: [buy(s, 'photo', 3, 'ਮੇਰੀ ਤੇ ਬਿੱਟੂ ਦੀ', 'Bittu and me, together'), opt('ਰਹਿਣ ਦਿਓ', 'Not today')] }]); f.photo.after = () => { if (bought(s, 'photo') && !s.papa.album.includes('friends')) { s.p.sfx('shutter'); s.remember('friends'); } };
        f.dholi.talk = () => (bought(s, 'dhol') ? [say(W.dholi, 'ਹੱਥ ਚੰਗਾ ਏ ਤੇਰਾ। ਖੇਤੀ ਛੱਡ, ਢੋਲ ਫੜ।', 'You have good hands. Forget farming. Take up the dhol.', 'glad')] : [{ who: 'Dholi', face: 'farmer', mood: 'glad' as const, pa: 'ਅੱਠ ਮਾਤਰੇ ਮੇਰੇ ਨਾਲ ਪੂਰੇ ਕਰ, ਦੋ ਰੁਪਏ ਤੇਰੇ।', text: 'Keep eight beats with me and I will give you two rupees out of my own hat.', choices: [opt('ਲਓ ਫੇਰ', 'Take the sticks', () => { s.memo.drum = 1; }), opt('ਸੁਣਦਾ ਹਾਂ ਬੱਸ', 'I would rather listen')] }]);
        f.dholi.after = () => { if (!s.memo.drum) return; s.memo.drum = 0; s.mode = new Beats('Keep the beat', 'ਢੋਲ', 8, 'pump', 'dhol.hit', () => { s.mark('mela:dhol'); s.add('rupee', 2); s.p.sfx('coin'); s.note('Two rupees', 'And a sore wrist.'); s.p.saveQuiet?.(); }, 20, 0.5, 0.92, () => s.p.fx('dust', s.p.player.pos)); };
      },
      tick: (s) => ambience(s), done: () => false,
    },
    {
      id: 'round', scene: 'k-mela', from: ff(-2, -8, [0, 0]), goal: (s) => (s.has('beat-jeeta') ? 'Watch Bittu’s bout.' : 'First pairing. Jeeta of Talibpur.'), at: (s) => (s.has('beat-jeeta') ? s.folk.challenger.pos : { x: PIT.x - 20, z: PIT.z + 200 }),
      enter: (s) => s.unmark('beat-jeeta'),
      on: (s) => {
        const f = s.folk, b = f.pehlwan, k = f.rival, j = f.challenger;
        // The fair's invitation must not advance the bracket a second time.
        b.talk = null; crowd(s); b.put(F(-7.4, -2.4), 1.2).act('clap'); k.put(F(7.4, 1.6), -1.5).act('armsCrossed'); j.put(F(1.4, 0.4), -1.5).act('kushti');
        const fight = () => { s.p.sfx('dhol.roll'); s.mode = new Bout(s, j, PIT, { them: 'Jeeta', round: 'First pairing', wind: 30 + s.num('falls') * 5, gain: 0.36, loss: 0.24, done: (won) => { if (!won) { s.add('falls', 1); s.say([say(W.jeeta, 'ਇੱਕ ਮੇਰੀ। ਦੂਜੀ ਫੇਰ ਲੜਦੇ ਆਂ, ਤੇਰਾ ਯਾਰ ਘੂਰਦਾ ਪਿਆ ਏ।', 'That fall is mine. We go again, your friend is glaring at me.', 'glad')], j, fight); return; } s.mark('beat-jeeta'); s.p.saveQuiet?.(); s.say([say(W.jeeta, 'ਵਾਹ ਭਰਾ। ਹੱਥ ਮਿਲਾ।', 'Well done, brother. Give me your hand.', 'glad')], j, watch); } }); };
        const watch = () => { j.go(F(-1, -7.6), 2.4); s.p.player.pos = { ...F(-6.1, -4.4) }; s.p.player.script('idle', facing(F(-6.1, -4.4), PIT), 'scripted'); s.memo.w = 1; b.solid = k.solid = false; b.go(F(-0.55, 0), 2.6); k.go(F(0.55, 0), 2.6); };
        s.memo.start = 0; if (s.has('beat-jeeta')) watch(); else s.spot({ x: PIT.x - 20, z: PIT.z + 210 }, 'Step into the pit', () => { if (!s.memo.start) { s.memo.start = 1; fight(); } }, 96, () => !s.memo.start && !s.memo.w);
      },
      tick: (s) => {
        ambience(s); if (!s.memo.w) return; const b = s.folk.pehlwan, k = s.folk.rival, p = s.p, t = ++s.memo.w; p.player.script('idle', facing(p.player.pos, PIT), 'scripted'); p.camera.setShot({ x: PIT.x - 190, y: 96, z: PIT.z + 190 }, { x: PIT.x, y: 34, z: PIT.z }, 44, 0.08);
        if (t === 70) { b.act('kushti'); k.act('kushti'); b.face = Math.PI / 2; k.face = -Math.PI / 2; } if (t === 110) { b.act('clinch'); k.act('clinch'); p.sfx('voice.climb', b.pos, 0.7, 0.8); } if (t === 150) { k.act('throwOver', 3); b.act('pinned', 5); p.sfx('hit', b.pos, 1, 0.5); p.fx('dust', b.pos); p.camera.shake(4, 10); } if (t === 158) p.sfx('voice.hurt', b.pos, 1, 0.8);
        if (t === 200) { k.act('cheer'); p.camera.clearShot(); p.player.release(); s.say([
          tell('ਢੋਲ ਰੁਕ ਗਿਆ। ਬਿੱਟੂ ਗੋਡਾ ਫੜੀ ਮਿੱਟੀ ਤੇ ਪਿਆ ਏ। ਕਾਲੇ ਨੇ ਛੱਡਣ ਤੋਂ ਬਾਅਦ ਮਰੋੜਿਆ ਸੀ।', 'The dhol stops. Bittu is on the ground, holding his knee. Kala twisted it after the hold was over.'),
          say(W.kala, 'ਅਗਲਾ ਕੌਣ? ਤੂੰ?', 'Who is next? You?', 'stern'), say(W.bittu, 'ਜਾ… ਲੜ ਉਹਦੇ ਨਾਲ। ਮੈਂ… ਠੀਕ ਆਂ।', 'Go… fight him. I am… fine.', 'sad'),
          say(W.jeeta, 'ਠੀਕ ਨਹੀਂ ਇਹ। ਵੈਦ ਦਾ ਤੰਬੂ ਮੇਲੇ ਦੇ ਦੂਜੇ ਸਿਰੇ ਏ, ਤੇ ਉਹ ਸੂਰਜ ਡੁੱਬਣ ਤੇ ਤੁਰ ਜਾਂਦਾ ਏ।', 'He is not fine. The vaid’s tent is at the far end of the fair, and he leaves at sundown.', 'sad'),
          { text: 'The drum is calling your name. The whole of Karwal is watching.', pa: 'ਢੋਲ ਤੇਰਾ ਨਾਂ ਲੈ ਰਿਹਾ ਏ।', choices: [opt('ਪਿੜ ਚ ਜਾਓ', 'Step in and fight Kala', () => s.choose('final', 'fight')), opt('ਬਿੱਟੂ ਨੂੰ ਚੁੱਕੋ', 'Pick Bittu up', () => s.choose('final', 'help'))] }], undefined, () => s.next()); }
      },
      done: () => false,
    },
    {
      id: 'last', scene: 'k-mela-eve', from: ff(-3, -8, [0, 0]), goal: (s) => (s.chose('final') === 'help' ? 'Get Bittu to the vaid. Gently.' : 'The final. Kala.'), at: (s) => (s.chose('final') === 'help' ? (s.mode ? VAID : s.folk.pehlwan.pos) : { x: PIT.x - 20, z: PIT.z + 200 }),
      on: (s) => {
        const f = s.folk, b = f.pehlwan, k = f.rival; crowd(s); const help = s.chose('final') === 'help'; k.put(F(1.4, 0.4), -1.5).act('armsCrossed');
        if (help) {
          b.put(F(-7.4, -4), 2).act('sitGround'); b.label = 'Lift him'; b.talk = () => [say(W.bittu, 'ਪਾਗਲ ਏਂ? ਸਾਰਾ ਪਿੰਡ ਵੇਖਦਾ ਪਿਆ ਏ।', 'Are you mad? The whole village is looking.', 'sad'), say(W.young, 'ਵੇਖਣ ਦੇ। ਬਾਂਹ ਇੱਧਰ।', 'Let them. Give me your arm.', 'calm')];
          const bark = (pa: string, en: string, m: 'sad' | 'glad' | 'shy' = 'shy') => () => s.say([say(W.bittu, pa, en, m)], b); b.after = () => { b.after = null; b.talk = null; s.mode = new Carry(s, b, VAID, [bark('ਹੌਲੀ, ਯਾਰ… ਹੌਲੀ।', 'Slowly, friend… slowly.', 'sad'), bark('ਤੂੰ ਉਹਨੂੰ ਢਾਹ ਲੈਣਾ ਸੀ। ਮੈਨੂੰ ਪਤਾ ਏ।', 'You would have beaten him. I know it.'), bark('ਇਹ ਗੱਲ ਮੈਂ ਕਦੇ ਕਿਸੇ ਨੂੰ ਨਹੀਂ ਦੱਸਣੀ। …ਸਭ ਨੂੰ ਦੱਸੂੰ।', 'I will never tell anyone about this. …I will tell everyone.', 'glad')], (stops) => { s.choose('mela', 'helped'); s.set('stops', stops); s.remember('carried'); s.say([say(W.vaid, 'ਇੱਕ ਘੰਟਾ ਹੋਰ, ਤੇ ਇਹ ਲੱਤ ਸਾਰੀ ਉਮਰ ਲੰਗੜਾਉਂਦੀ। ਲੇਟ ਜਾ, ਪਹਿਲਵਾਨ।', 'One more hour and this leg would have limped for life. Lie down, wrestler.', 'calm'), say(W.bittu, 'ਚਿੜਿਆ। ਇਹ ਮੈਂ ਮੋੜਾਂਗਾ। ਜਿੱਥੇ ਵੀ ਹੋਵੇਂ।', 'Chirrea. I will pay this back. Wherever you are.', 'sad')], b, () => s.next()); }); };
        } else {
          b.put(F(-7.4, -4), 2).act('sitGround'); s.spot({ x: PIT.x - 20, z: PIT.z + 210 }, 'Step into the pit', () => { if (s.memo.go) return; s.memo.go = 1; s.p.sfx('dhol.roll'); s.mode = new Bout(s, k, PIT, { them: 'Kala', round: 'The final', wind: 25, gain: 0.29, loss: 0.27, done: (won) => { s.choose('mela', won ? 'won' : 'lost'); s.remember(won ? 'mala' : 'dust'); s.say(won ? [tell('ਢੋਲ, ਸੀਟੀਆਂ, ਪੱਗਾਂ ਹਵਾ ਚ। ਕਿਸੇ ਨੇ ਗਲ ਚ ਗੇਂਦੇ ਦਾ ਹਾਰ ਪਾ ਦਿੱਤਾ।', 'Drums, whistles, turbans in the air. Somebody hangs marigolds round your neck.',{focus:'garland'}), say(W.jeeta, 'ਬਿੱਟੂ ਨੂੰ ਵੇਖ। ਵੈਦ ਤੁਰ ਗਿਆ।', 'Look to Bittu. The vaid has gone.', 'sad')] : [say(W.kala, 'ਚੰਗਾ ਲੜਿਆ। ਪਰ ਧਿਆਨ ਤੇਰਾ ਕਿਤੇ ਹੋਰ ਸੀ।', 'You fought well. But your mind was somewhere else.', 'calm'), say(W.jeeta, 'ਬਿੱਟੂ ਹਾਲੇ ਉੱਥੇ ਈ ਬੈਠਾ ਏ। ਵੈਦ ਤੁਰ ਗਿਆ।', 'Bittu is still sitting there. The vaid has gone.', 'sad')], undefined, () => s.next()); } }); }, 96, () => !s.memo.go);
        }
      },
      tick: (s) => ambience(s), done: () => false,
    },
    {
      id: 'letter', scene: 'k-mela-eve', from: ff(2, -30, [-6, -44]), goal: 'Deepo is waiting by the way out.', at: (s) => s.folk['sis-elder-young'].pos,
      on: (s) => {
        const d = s.folk['sis-elder-young'], b = s.folk.pehlwan, l = s.folk.photo; crowd(s); d.view!.hidden = false; d.put({ ...GATE, x: GATE.x + 40 }, 0.2).act('handsPockets'); b.put(s.chose('mela') === 'helped' ? { ...VAID, x: VAID.x - 44, y: 0 } : F(-7.4, -4), 2).act('sitGround'); l.put(F(-10.6, -41.4), 1.4).act('sitGround');
        const m = s.chose('mela'); d.talk = () => [
          bought(s, 'bangles') ? say(W.girl, 'ਹਰੀਆਂ! ਤੈਨੂੰ ਯਾਦ ਸੀ।', 'Green! You remembered.', 'glad') : say(W.girl, 'ਚੂੜੀਆਂ? …ਕੋਈ ਗੱਲ ਨਹੀਂ। ਅਗਲੇ ਮੇਲੇ।', 'My bangles? …Never mind. Next mela.', 'shy'),
          say(W.girl, m === 'helped' ? 'ਸਾਰਾ ਮੇਲਾ ਕਹਿੰਦਾ ਤੂੰ ਡਰ ਗਿਆ। ਬਿੱਟੂ ਦੀ ਮਾਂ ਕਹਿੰਦੀ ਤੂੰ ਉਹਦਾ ਪੁੱਤ ਏਂ।' : m === 'won' ? 'ਜਿੱਤ ਗਿਆ। ਬਿੱਟੂ ਕਿੱਥੇ ਏ?' : 'ਸੱਟ ਲੱਗੀ? …ਤੇ ਬਿੱਟੂ?', m === 'helped' ? 'The whole fair says you were afraid. Bittu’s mother says you are her son.' : m === 'won' ? 'You won. Where is Bittu?' : 'Are you hurt? …And Bittu?', m === 'helped' ? 'glad' : 'sad'),
          tell('ਬੱਲਬ ਹੇਠ ਬੈਠਾ ਇੱਕ ਮੁਨਸ਼ੀ ਲੋਕਾਂ ਦੀਆਂ ਚਿੱਠੀਆਂ ਲਿਖਦਾ ਏ, ਜਿਨ੍ਹਾਂ ਦੇ ਪੁੱਤ ਬਾਹਰ ਨੇ।', 'Under a bulb by the gate a clerk is writing letters for people whose sons are abroad.'),
          say(W.photo, '“…ਨਿਊਯਾਰਕ। ਟੈਕਸੀ ਚਲਾਉਂਦਾ ਏ। ਹਰ ਮਹੀਨੇ ਪੈਸੇ ਭੇਜਦਾ ਏ।” ਅੱਗੋਂ ਕੀ ਲਿਖਾਂ, ਬੀਬੀ?', '“…New York. He drives a taxi. Every month he sends money.” And what shall I write after that, Bibi?', 'calm', { who: 'The letter writer' }), { who: 'An old woman', face: 'aunty', mood: 'sad' as const, pa: 'ਲਿਖ, ਆ ਕੇ ਮੂੰਹ ਵਿਖਾ ਜਾ।', text: 'Write: come and let me see your face.' }, say(W.girl, 'ਚੱਲ ਘਰ।', 'Come home.', 'shy')]; d.after = () => s.next();
      },
      tick: (s) => ambience(s), done: () => false,
    },
  ],
});
const ambience = (s: Stage) => { if (s.mode instanceof Bout ? s.t % 44 === 5 : s.t % 130 === 20) s.p.sfx(s.t % 3 ? 'dhol.hit' : 'dhol.roll', F(13, 7), 0.8); if (s.t % 210 === 90) s.p.sfx('kids', F(-20, -20), 0.6); };
/** People gather when the drum calls. */
const crowd = (s: Stage) => Object.entries(s.folk).filter(([k]) => k.startsWith('c')).filter(([k]) => /^c\d/.test(k)).forEach(([, c], i) => { const a = 0.5 + i * 0.44, q = { x: PIT.x + Math.sin(a) * 262, y: 0, z: PIT.z + Math.cos(a) * 262 }; c.put(q, a + Math.PI).act(i % 3 ? 'clap' : 'cheer'); c.face = a + Math.PI; });
export function train(s: Stage, { person }: Set) { person(W.bittu, beside).view!.hidden = false; const l = person(W.jeeta, at(-40.4, -122), 2); l.act('mugdar').hold('mugdar'); l.talk = () => [say(W.jeeta, 'ਤੀਹ ਹੋ ਗਏ। ਤੂੰ?', 'Thirty, so far. And you?', 'glad')]; const d = person(W.girl, at(HOME.step[0], HOME.step[1]), 1.57, { scale: 1.22 }); d.act('wave'); d.talk = () => [say(W.girl, 'ਮੇਲੇ ਤੋਂ ਹਰੀਆਂ ਚੂੜੀਆਂ। ਹਰੀਆਂ। ਭੁੱਲੀਂ ਨਾ।', 'Green bangles from the mela. Green. Do not forget.', 'glad')]; void M; }

const LOOK: [Who, number, number, string][] = [[W.nambar, -7, -30, 'idle'], [W.gagan, -9, -16, 'dance'], [W.preet, 4, -34, 'clap'], [W.churi, 6, -14, 'idle'], [W.lala, -9, -26, 'armsCrossed'], [W.mithi, -5, -20, 'idle'], [W.bapu, 14, -12, 'handsPockets'], [W.gagan, 20, -30, 'cheer'], [W.banto, -20, -4, 'clap'], [W.nambar, 19, 8, 'clap'], [W.preet, -12, 10, 'dance'], [W.jeeta, 26, -24, 'idle']];
const mela = (id: string, hour: 'day' | 'evening'): SceneBuild => () => {
  const k = fair(hour); entrances(k.b, id, (x, z) => k.b.heightAt(x, z)); k.b.actor((p: Play) => new Stage(p, k.nav, id, { model: 'papa-young', pace: 60 }, (s) => {
    const add = (w: Who, q: Vec3, yaw = 0, key: string = w.face, scale = 1) => s.cast(new Folk(w.face, w.name, q, yaw, k.nav, scale), key);
    add(W.bittu, F(-2.6, -9), Math.PI); add(W.kala, F(7.4, 1.6), -1.5).act('armsCrossed'); add(W.jeeta, F(6, -6), 0).act('kushti'); add(W.churi, front(STALLS.churi, 6), Math.PI / 2, 'churi'); add(W.lala, front(STALLS.jalebi, 6), Math.PI / 2, 'jalebi').act('stir'); add(W.photo, front(STALLS.photo, -8), -Math.PI / 2, 'photo'); add(W.dholi, STALLS.dhol, -Math.PI / 2, 'dholi').act('pump').hold('dhol'); add(W.vaid, { ...VAID, z: VAID.z + 60 }, Math.PI, 'vaid').act('sitGround'); add(W.girl, GATE, 0, 'sis-elder-young', 1.22).view!.hidden = true;
    for (const x of ['churi', 'jalebi', 'photo']) s.folk[x].reach = 104; LOOK.forEach(([w, e, n, clip], i) => { const c = add(w, F(e, n), i * 1.7, 'c' + i, 0.96 + (i % 3) * 0.03); c.act(clip); c.solid = i % 2 === 0; }); s.memo.n = distXZ(PIT, GATE);
    // Two families stop by the wheel. They never block a route or take part in the bouts.
    const spectators: [Who, number, number, string][] = [
      [W.tari, -25.5, -18.9, 'handsPockets'], [W.mithi, -26.6, -18.4, 'clap'],
      [W.banto, -34.9, -15, 'idle'], [W.preet, -33.9, -15.8, 'cheer'],
    ];
    spectators.forEach(([who, e, n, clip], i) => {
      const q = F(e, n);
      const visitor = add({ ...who, name: '' }, q, facing(q, WHEEL), 'visitor' + i);
      visitor.act(clip); visitor.watch = visitor.solid = false;
    });
  })); return k.b.build(id, hour === 'day' ? 'The mela' : 'The mela, sundown', fairEnv(hour), false, { nav: k.nav, beds: [{ kind: 'crowd', pts: [F(0, 0)], reach: 2200, gain: hour === 'day' ? 0.5 : 0.36 }] });
};
export const mela4: Record<string, SceneBuild> = { 'k-mela': mela('k-mela', 'day'), 'k-mela-eve': mela('k-mela-eve', 'evening') };
