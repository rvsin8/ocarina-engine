import { distXZ, type Vec3 } from '@engine/core/math';
import type { SceneBuild } from '@gameplay/game';
import { Day } from '@gameplay/papa/gossip';
import { Stage, chapter, facing, opt, say, tell, type Who } from '@gameplay/papa/stage';
import type { Line } from '@gameplay/interactions/dialogue';
import { Thing } from '@gameplay/papa/things';
import { HOME, type Karwal } from '../karwal/village';
import { SPARROW } from '../karwal/geo';
import { AKHARA, BEND, BOHR, at, door, from, SCRATCH, scratched, village, plan, type Plan } from './common';
import { W } from './people';

const H = HOME, step = at(...H.step), cot = at(H.cot[0] + 1.3, H.cot[1] + 0.6), chulha = at(H.chulha[0] - 1, H.chulha[1] - 1), FIELD = at(-214, -100), shade = (a: number): Vec3 => ({ x: BOHR.x + Math.sin(a) * 104, y: BOHR.y, z: BOHR.z + Math.cos(a) * 104 }), hut = at(-32.4, -120.6);
const FACTS = [{ id: 'money', en: 'they are short for the ticket' }, { id: 'land', en: 'he may sell the canal field' }, { id: 'leaving', en: 'the boy is going abroad' }];
let K: Plan | null = null; const D = (e: number, n: number) => door(K!, e, n);
const day = (s: Stage) => s.memo2 as Day;
const greet: Record<string, Record<string, [string, string, ('glad' | 'sad' | 'calm' | 'shy' | 'awe' | 'stern')?]>> = {
  bebe: { money: ['ਮੇਰੇ ਕੋਲ ਆਟੇ ਵਾਲੇ ਪੀਪੇ ਚ ਚਾਲੀ ਰੁਪਏ ਨੇ। ਬਾਪੂ ਨੂੰ ਨਾ ਦੱਸੀਂ।', 'There are forty rupees in the flour tin. Do not tell your Bapu I have them.', 'shy'], land: ['ਉਹ ਖੇਤ ਉਹਦੇ ਪਿਓ ਨੇ ਹੱਥਾਂ ਨਾਲ ਪੱਧਰਾ ਕੀਤਾ ਸੀ।', 'His father levelled that field by hand.', 'sad'], leaving: ['ਜਾਣਾ ਏ ਤਾਂ ਜਾ। ਪਰ ਅੱਜ ਮੇਰੇ ਸਾਹਮਣੇ ਨਾ ਕਹਿ।', 'If you must go, go. Only do not say it in front of me today.', 'sad'] },
  'sis-girl': { money: ['ਕਿੰਨੇ ਘੱਟ ਨੇ? …ਮੈਨੂੰ ਦੱਸ ਤਾਂ ਸਹੀ।', 'How much is missing? …You can tell me that much.', 'calm'], land: ['ਨਹਿਰ ਵਾਲਾ? ਉੱਥੇ ਤਾਂ ਮੈਂ ਤੈਨੂੰ ਪਾਣੀ ਖੋਲ੍ਹਦੇ ਵੇਖਿਆ ਸੀ।', 'The one by the canal? That is where I watched you let the water in.', 'sad'], leaving: ['…ਕਦੋਂ?', '…When?', 'sad'] },
  aunty: { money: ['ਹਾਏ, ਪੈਸੇ? ਮੇਰੇ ਮੂੰਹੋਂ ਕਿਸੇ ਨੇ ਨਹੀਂ ਸੁਣਨਾ। ਸਿਰਫ਼ ਦੋ ਜਣਿਆਂ ਨੂੰ ਦੱਸੂੰ।', 'Oh, money? Nobody will hear it from me. I will tell two people at the most.', 'awe'], land: ['ਨੰਬਰਦਾਰ ਦੀ ਤਾਂ ਕਦੋਂ ਦੀ ਅੱਖ ਏ ਉਸ ਖੇਤ ਤੇ।', 'The Nambardar has had his eye on that field for years.', 'stern'], leaving: ['ਅਮਰੀਕਾ! ਠਹਿਰ, ਮੈਂ ਜ਼ਰਾ ਬਾਹਰ ਜਾ ਕੇ ਆਈ।', 'America! Wait there. I just have to step out for a moment.', 'awe'] },
  shopkeeper: { money: ['ਅਠਾਰਾਂ ਸੌ? ਮੈਂ ਦੇ ਦਿੰਨਾਂ। ਸਿਰਫ਼ ਤਿੰਨ ਰੁਪਏ ਸੈਂਕੜਾ, ਮਹੀਨੇ ਦਾ।', 'Eighteen hundred? I can lend it. Only three in the hundred, by the month.', 'glad'], land: ['ਜ਼ਮੀਨ ਵੇਚਣ ਨਾਲੋਂ ਕਰਜ਼ਾ ਚੰਗਾ। ਮੇਰੇ ਲਈ ਤਾਂ ਜ਼ਰੂਰ।', 'A loan is better than selling land. Better for me, certainly.', 'calm'], leaving: ['ਬਾਹਰ ਜਾ ਕੇ ਉਧਾਰ ਭੁੱਲ ਨਾ ਜਾਈਂ।', 'Do not forget your tab once you are abroad.', 'glad'] },
  farmer: { money: ['ਤੇਰੇ ਬਾਪੂ ਨੂੰ ਕਹਿ ਮੇਰੇ ਨਾਲ ਗੱਲ ਕਰੇ।', 'Tell your Bapu he may come and talk to me.', 'calm'], land: ['ਨਹਿਰ ਵਾਲਾ ਕਿੱਲਾ? ਅੱਜ ਸ਼ਾਮ ਤੱਕ ਨਕਦ।', 'The killa on the canal? Cash, by this evening.', 'glad'], leaving: ['ਜਿਹੜੇ ਜਾਂਦੇ ਨੇ, ਜ਼ਮੀਨ ਪਿੱਛੇ ਰਹਿ ਜਾਂਦੀ ਏ।', 'The ones who go always leave land behind.', 'calm'] },
  granthi: { money: ['ਗੋਲਕ ਲੋੜਵੰਦ ਲਈ ਹੁੰਦੀ ਏ, ਪੁੱਤ। ਪਰ ਪਿੰਡ ਨੂੰ ਪਤਾ ਹੋਵੇ ਤਾਂ ਹੱਥ ਆਪ ਖੁੱਲ੍ਹਦੇ ਨੇ।', 'The common chest is for whoever is in need, son. And when a village knows, hands open by themselves.', 'calm'], land: ['ਖੇਤ ਵਿਕ ਜਾਵੇ ਤਾਂ ਮੁੜਨ ਦਾ ਰਾਹ ਵੀ ਔਖਾ ਹੋ ਜਾਂਦਾ ਏ।', 'When the field goes, the way back grows harder too.', 'sad'], leaving: ['ਜਿੱਥੇ ਜਾਵੇਂ, ਮਿਹਨਤ ਦੀ ਖਾਈਂ, ਵੰਡ ਕੇ ਖਾਈਂ।', 'Wherever you go, eat what you have worked for, and share it.', 'calm'] },
  pehlwan: { money: ['ਮੇਰੇ ਕੋਲ ਤਾਂ ਮੱਝ ਏ। ਮੱਝ ਵੇਚ ਦੇਈਏ?', 'All I have is a buffalo. Shall we sell the buffalo?', 'calm'], land: ['ਤੇਰੇ ਬਾਪੂ ਨੂੰ ਉਸ ਖੇਤ ਤੋਂ ਬਿਨਾਂ ਮੈਂ ਸੋਚ ਈ ਨਹੀਂ ਸਕਦਾ।', 'I cannot picture your Bapu without that field.', 'sad'], leaving: ['ਮੈਨੂੰ ਪਤਾ ਸੀ। ਤੂੰ ਮੇਲੇ ਤੋਂ ਬਾਅਦ ਅਸਮਾਨ ਵੇਖਦਾ ਰਹਿੰਦਾ ਏਂ।', 'I knew. Ever since the mela you have been looking at the sky.', 'sad'] },
};
const NAMES: Record<string, Who> = { bebe: W.bebe, 'sis-girl': W.girl, aunty: W.banto, shopkeeper: W.lala, farmer: W.nambar, granthi: W.gyani, pehlwan: W.bittu };
const told = (s: Stage, k: string, f: string) => s.has(`k:${k}:${f}`);
/** Who ended up paying, from who knew by six o'clock. */
export const fare = (s: Stage) => { const m = (k: string) => told(s, k, 'money'); return m('granthi') && ['bebe', 'sis-girl', 'aunty', 'shopkeeper', 'farmer', 'pehlwan'].filter(m).length >= 2 ? 'village' : m('sis-girl') ? 'deepo' : m('shopkeeper') ? 'lala' : 'land'; };
const PAID: Record<string, Line[]> = {
  village: [say(W.gyani, 'ਪਿੰਡ ਨੇ ਸ਼ਾਮ ਤੱਕ ਰੱਖ ਦਿੱਤੇ। ਕਿਸੇ ਦੇ ਦੋ ਰੁਪਏ, ਕਿਸੇ ਦੇ ਵੀਹ। ਗਿਣਤੀ ਪੂਰੀ ਏ।', 'The village had it on the cloth by evening. Two rupees from one house, twenty from another. It comes out exact.', 'glad'), say(W.bapu, 'ਮੈਂ ਕਿਸੇ ਤੋਂ ਮੰਗਿਆ ਨਹੀਂ ਸੀ।', 'I never asked anyone.', 'shy'), say(W.banto, 'ਏਸੇ ਕਰਕੇ ਤਾਂ ਅਸੀਂ ਦਿੱਤੇ।', 'That is exactly why we gave.', 'glad')],
  deepo: [say(W.girl, 'ਆਹ ਲਓ। ਪੂਰੇ ਨੇ। ਨਾ ਪੁੱਛਿਓ ਕਿੱਥੋਂ।', 'Here. It is all there. Do not ask me where from.', 'calm'), tell('ਉਹਦੇ ਕੰਨ ਖਾਲੀ ਨੇ। ਨਾਨੀ ਦੀਆਂ ਵਾਲੀਆਂ ਸਨ ਉਹ।', 'Her ears are bare. Those were her grandmother’s gold rings.'), say(W.bapu, 'ਧੀਏ…', 'Daughter…', 'sad')],
  lala: [say(W.lala, 'ਅੰਗੂਠਾ ਏਥੇ, ਸਰਦਾਰ ਜੀ। ਤਿੰਨ ਰੁਪਏ ਸੈਂਕੜਾ। ਦੋਸਤੀ ਆਪਣੀ ਥਾਂ।', 'Your thumb here, Sardar ji. Three in the hundred. Friendship is a separate matter.', 'glad'), say(W.bapu, 'ਪੜ੍ਹ ਕੇ ਸੁਣਾ ਪਹਿਲਾਂ, ਪੁੱਤ। ਪੂਰਾ।', 'Read it to me first, son. All of it.', 'stern')],
  land: [say(W.nambar, 'ਨਹਿਰ ਵਾਲਾ ਕਿੱਲਾ। ਅਠਾਰਾਂ ਸੌ, ਗਿਣ ਲਓ।', 'The killa on the canal. Eighteen hundred. Count it.', 'calm'), say(W.bapu, 'ਗਿਣਨ ਦੀ ਲੋੜ ਨਹੀਂ। …ਇਸ ਸਾਲ ਦੀ ਕਣਕ ਮੈਂ ਵੱਢਾਂਗਾ। ਬੱਸ ਇਹ।', 'No need to count. …I will cut this year’s wheat. Only that.', 'sad')],
};
const SECRETS = [
  { id: 'sparrow', at: at(...SCRATCH), label: 'Hold the lamp to the wall', lines: (s: Stage): Line[] => [tell('ਤੇਰੀ ਖੁਰਚੀ ਚਿੜੀ ਦੇ ਹੇਠਾਂ, ਗੋਡੇ ਜਿੰਨੀ ਉੱਚੀ, ਇੱਕ ਹੋਰ ਏ। ਨਿੱਕੀ। ਉਹਦੇ ਕੋਲ ਦੀਵਾ ਏ।', 'Under the sparrow you scratched, no higher than your knee, there is a second one. Smaller. It is carrying a lamp.'), say(W.young, s.chose('mark') === 'high' ? 'ਮੈਂ ਤਾਂ ਕਿਸੇ ਨੂੰ ਦੱਸਿਆ ਈ ਨਹੀਂ ਸੀ।' : 'ਉਹ ਸੱਚੀਂ ਆਈ ਸੀ।', s.chose('mark') === 'high' ? 'I never told anyone about this place.' : 'She really came to look.', 'awe')] },
  { id: 'room', at: { ...FIELD, x: FIELD.x + 40, z: FIELD.z + 40 }, label: 'Look at the bricks', lines: (): Line[] => [tell('ਖੇਤ ਦੀ ਨੁੱਕਰ ਚ ਚਾਰ ਇੱਟਾਂ ਚੌਰਸ ਰੱਖੀਆਂ ਨੇ, ਤੇ ਸੂਤ ਨਾਲ ਕੰਧਾਂ ਦੀ ਲੀਕ।', 'In the corner of the field, four bricks are set in a square, with string pegged out where walls would go.'), tell('ਬਾਪੂ ਨੇ ਤੇਰੇ ਲਈ ਕਮਰਾ ਨਾਪਿਆ ਏ। ਜਦੋਂ ਤੂੰ ਮੁੜੇਂ।', 'Bapu has been measuring out a room. For when you come back.')] },
  { id: 'bittu', at: { ...hut }, label: 'Go to him', lines: (s: Stage): Line[] => (s.chose('mela') === 'helped' ? [say(W.bittu, 'ਵੇਖ। ਸੌ ਕਦਮ, ਬਿਨਾਂ ਸੋਟੀ। ਤੈਨੂੰ ਵਿਖਾਉਣਾ ਸੀ, ਪਰ ਸੋਚਿਆ ਤੂੰ ਰੋ ਪਏਂਗਾ।', 'Look. A hundred steps, no stick. I meant to show you, but I thought you would cry.', 'glad'), say(W.young, 'ਮੈਂ ਕਿੱਥੇ ਰੋਂਦਾ।', 'I am not crying.', 'sad')] : [say(W.bittu, 'ਮੈਂ ਰਾਤ ਨੂੰ ਤੁਰਦਾ ਹਾਂ, ਜਦੋਂ ਕੋਈ ਲੰਗੜਾ ਨਾ ਵੇਖੇ। …ਮੈਨੂੰ ਤੇਰੇ ਤੇ ਗੁੱਸਾ ਨਹੀਂ। ਗੁੱਸਾ ਹੁੰਦਾ ਤਾਂ ਸੌਖਾ ਸੀ।', 'I walk at night, so that nobody watches me limp. …I am not angry with you. Angry would be easier.', 'sad')]) },
];
const HOMES = [{ id: 'bebe', from: 18.2, to: 19.4 }, { id: 'deepo', from: 19.2, to: 20.4 }, { id: 'bapu', from: 20.2, to: 21.4 }, { id: 'all', from: 21.1, to: 22 }];
const had = (s: Stage, id: string) => s.has('home:' + id), found = (s: Stage, id: string) => s.has('dark:' + id);

export const ch5 = chapter({
  ch: 5, pa: 'ਫ਼ੈਸਲਾ', title: 'The Decision', when: 'The telegram gives him until six o’clock.',
  beats: [
    {
      id: 'day', scene: 'k-leave', from: from(H.court[0], H.court[1], H.gate), quiet: true, goal: 'The fare is eighteen hundred rupees short and due by six. Who you tell decides who pays.',
      at: (s) => { const d = day(s); if (!d) return null; if (!d.knows('aunty', 'money')) return s.folk.aunty.pos; if (!d.knows('granthi', 'money')) return s.folk.granthi.pos; return cot; },
      enter: (s) => {
        s.set('clock', 7);
        for (const f of ['money', 'land', 'leaving']) s.mark('k:bapu:' + f);
        s.mark('k:bebe:leaving');
        // The same courtyard as the boy's first morning. Now the young man
        // faces the gate as his father reads him the telegram.
        const { x, z } = s.p.player.pos;
        s.frameDialogue({ x: x + 111, y: 54, z: z - 3 }, { x: x - 67, y: 34, z: z + 89 }, 49, [
          say(W.bapu, 'ਤਾਰ ਆ ਗਈ। ਚਾਚੇ ਨੇ ਨਿਊਯਾਰਕ ਚ ਕੰਮ ਲੱਭ ਦਿੱਤਾ। ਬੱਸ ਕੱਲ੍ਹ ਤੜਕੇ ਏ।', 'The telegram has come. Your uncle has found you work in New York. The bus is tomorrow, before light.', 'calm'), say(W.young, 'ਤੇ ਕਿਰਾਇਆ?', 'And the fare?', 'shy'),
          say(W.bapu, 'ਅਠਾਰਾਂ ਸੌ ਘੱਟ ਏ। ਅੱਜ ਛੇ ਵਜੇ ਤੱਕ ਮੋੜ ਤੇ ਦੇਣਾ ਏ। ਨਹਿਰ ਵਾਲੇ ਖੇਤ ਬਾਰੇ ਸੋਚਦਾ ਪਿਆਂ।', 'We are eighteen hundred short. It is due at the bend by six tonight. I have been thinking about the canal field.', 'sad'),
          say(W.bapu, 'ਪਿੰਡ ਚ ਗੱਲ ਆਪੇ ਤੁਰਦੀ ਏ। ਜੀਹਨੂੰ ਦੱਸੇਂ, ਸੋਚ ਕੇ ਦੱਸੀਂ। ਤੇ ਦੀਪੋ ਨੂੰ ਹਾਲੇ ਕਿਸੇ ਨੇ ਨਹੀਂ ਦੱਸਿਆ।', 'In a village, words walk by themselves. Think before you tell anyone. And nobody has told Deepo yet.', 'calm')
        ]);
      },
      on: (s) => {
        const f = s.folk, bh = D(-30, 4), la = D(-18, 77), na = D(24, -44), g = (x: number) => shade(x); f['sis-girl'].hold('bangles');
        const d = new Day(s, {
          bebe: { folk: f.bebe, keeps: true, stops: [{ h: 7, at: chulha, clip: 'stir', yaw: 0.8 }, { h: 11, at: at(H.e + 3.6, H.n - 4.6), clip: 'pump' }, { h: 13, at: cot, clip: 'idle' }, { h: 14.5, at: { ...bh.at, x: bh.at.x + 40 }, clip: 'handsPockets' }, { h: 17, at: chulha, clip: 'stir', yaw: 0.8 }] },
          bapu: { folk: f.bapu, keeps: true, stops: [{ h: 7, at: at(H.e - 0.4, H.n - 2.6), clip: 'handsPockets', yaw: 2.1 }, { h: 8, at: FIELD, clip: 'armsCrossed' }, { h: 12, at: g(2.4), clip: 'idle' }, { h: 14.6, at: { ...na.at, x: na.at.x + 44 }, clip: 'handsPockets' }, { h: 16.4, at: { ...BEND, x: BEND.x + 30 }, clip: 'handsPockets' }] },
          'sis-girl': { folk: f['sis-girl'], stops: [{ h: 7, at: step, clip: 'idle', yaw: 1.57 }, { h: 9, at: { ...bh.at, z: bh.at.z + 44 }, clip: 'sitGround' }, { h: 12, at: at(H.e + 2.4, H.n + 2), clip: 'idle' }, { h: 15, at: step, clip: 'handsPockets', yaw: 1.57 }] },
          aunty: { folk: f.aunty, stops: [{ h: 7, at: bh.at, clip: 'armsCrossed', yaw: bh.yaw }, { h: 11, at: g(1.5), clip: 'handsPockets' }, { h: 13.4, at: bh.at, clip: 'armsCrossed', yaw: bh.yaw }, { h: 16, at: { ...la.at, x: la.at.x + 44 }, clip: 'idle' }] },
          shopkeeper: { folk: f.shopkeeper, stops: [{ h: 7, at: la.at, clip: 'armsCrossed', yaw: la.yaw }, { h: 12, at: g(0.6), clip: 'handsPockets' }, { h: 13.5, at: la.at, clip: 'armsCrossed', yaw: la.yaw }] },
          farmer: { folk: f.farmer, stops: [{ h: 7, at: na.at, clip: 'handsPockets', yaw: na.yaw }, { h: 10, at: g(3.2), clip: 'sitGround' }, { h: 14, at: na.at, clip: 'handsPockets', yaw: na.yaw }] },
          granthi: { folk: f.granthi, keeps: true, stops: [{ h: 7, at: { ...bh.at, x: bh.at.x - 110 }, clip: 'handsPockets' }, { h: 9.5, at: g(4.2), clip: 'idle' }, { h: 15, at: { ...step, z: step.z + 90 }, clip: 'handsPockets' }, { h: 16.6, at: { ...BEND, x: BEND.x - 40 }, clip: 'handsPockets' }] },
          pehlwan: { folk: f.pehlwan, keeps: true, stops: [{ h: 7, at: hut, clip: s.chose('mela') === 'helped' ? 'mugdar' : 'sitGround' }, { h: 11, at: g(5.2), clip: 'sitGround' }, { h: 15, at: hut, clip: 'sitGround' }] },
        }, FACTS, 7, 18, 300); s.memo2 = d;
        for (const [k, w] of Object.entries(NAMES)) f[k].talk = () => {
          const news = FACTS.filter((x) => !d.knows(k, x.id)), line = (x: string) => greet[k][x]; const last = [...FACTS].reverse().find((x) => d.knows(k, x.id));
          const first: Line = last && !news.length ? say(w, ...line(last.id)) : { who: w.name, face: w.face, pa: k === 'sis-girl' ? 'ਅੱਜ ਸਾਰੇ ਘੁਸਰ ਮੁਸਰ ਕਿਉਂ ਕਰਦੇ ਪਏ ਨੇ?' : 'ਦੱਸ, ਕਿਵੇਂ ਆਇਆਂ?', text: k === 'sis-girl' ? 'Why is everybody whispering today?' : 'Well then. What brings you?', mood: 'calm' };
          if (!news.length) return [first]; const say1: Record<string, [string, string]> = { money: ['ਕਿਰਾਇਆ ਪੂਰਾ ਨਹੀਂ।', 'Tell: “We are short for the fare.”'], land: ['ਬਾਪੂ ਖੇਤ ਵੇਚਣ ਲੱਗਾ ਏ।', 'Tell: “Bapu may sell the field.”'], leaving: ['ਮੈਂ ਜਾ ਰਿਹਾ ਹਾਂ।', 'Tell: “I am leaving.”'] };
          return [{ ...first, choices: [...news.map((x) => opt(say1[x.id][0], say1[x.id][1], () => { d.learn(k, x.id); if (k === 'sis-girl' && x.id === 'leaving') s.choose('told-deepo', 'me'); s.p.saveQuiet?.(); }, [say(w, ...line(x.id))])), opt('ਕੁਝ ਨਹੀਂ। ਐਵੇਂ ਈ।', 'Say nothing much')] }];
        };
        f.bapu.talk = () => [say(W.bapu, d.clock > 14 ? 'ਖੇਤ ਦੀ ਗੱਲ ਪੱਕੀ ਨਹੀਂ। ਛੇ ਵਜੇ ਤੱਕ ਵੇਖਦੇ ਆਂ।' : 'ਮੈਂ ਮੰਗਣ ਵਾਲਾ ਨਹੀਂ, ਪੁੱਤ। ਵੇਚ ਸਕਦਾ ਹਾਂ, ਮੰਗ ਨਹੀਂ ਸਕਦਾ।', d.clock > 14 ? 'Nothing is settled about the field. We have until six.' : 'I am not a man who asks, son. I can sell. I cannot ask.', 'calm')];
        s.spot(cot, 'Sit a while', () => { s.memo.rest = 1; s.p.player.script('sitWarm', 0, 'scripted'); s.note('The shade moves.', 'Press again to get up.'); s.memo.up = s.t + 12; }, 60, () => !s.memo.rest); s.actions.push(() => (s.memo.rest && s.t > s.memo.up ? { label: 'Get up', priority: 9, run: () => rise(s) } : null));
      },
      tick: (s) => { const d = day(s); d.fast = s.memo.rest ? 9 : 1; d.tick(); if (s.memo.rest && s.p.input.mag > 30) rise(s); if (d.knows('sis-girl', 'leaving') && !s.chose('told-deepo')) { s.choose('told-deepo', 'gossip'); s.note('Deepo has heard.', 'Not from you.'); } if (s.p.panel?.kind !== 'memory' && s.p.panel?.kind !== 'card') s.p.panel = { kind: 'day', clock: d.clock, end: 18, knows: d.board, heard: d.heard, dusk: false, home: [] }; if (s.t % 400 === 30) s.p.saveQuiet?.(); },
      done: (s) => day(s).clock >= 18,
    },
    {
      id: 'paid', scene: 'k-leave', from: from(22, -86, [30, -92]), goal: 'Six o’clock. Go to the bend.', at: (s) => s.folk.bapu.pos,
      enter: (s) => { s.choose('fare', fare(s)); },
      on: (s) => {
        if (!Object.hasOwn(PAID, s.chose('fare'))) s.choose('fare', fare(s));
        const f = s.folk, p = s.chose('fare'), v = p === 'village' ? 'granthi' : p === 'deepo' ? 'sis-girl' : p === 'lala' ? 'shopkeeper' : 'farmer'; if (s.p.player.state === 'scripted') s.p.player.release(); s.p.player.teleport(at(22, -86), 2.2); f.bapu.put({ ...BEND }, -2.4).act('handsPockets'); f[v].put({ ...BEND, x: BEND.x - 46, z: BEND.z + 34 }, 1.2).act('idle'); if (p === 'village') { f.aunty.put({ ...BEND, x: BEND.x + 34, z: BEND.z - 50 }, -1).act('clap'); f.pehlwan.put({ ...BEND, x: BEND.x - 70, z: BEND.z - 34 }, 1).act('clap'); }
        for (const k of Object.keys(NAMES)) f[k].talk = null; f.bapu.label = 'Go to him'; f.bapu.talk = () => [...PAID[p], tell('ਟਿਕਟ ਪਤਲੇ ਨੀਲੇ ਕਾਗਜ਼ ਦੀ ਏ। ਭਾਰੀ ਲੱਗਦੀ ਏ।', 'The ticket is thin blue paper. It weighs more than it should.', { who: undefined, focus: 'ticket', do: () => s.remember('ticket') })]; f.bapu.after = () => s.next();
      },
      done: () => false,
    },
    {
      id: 'dusk', scene: 'k-leave-eve', from: from(H.step[0] + 1, H.step[1], H.gate), quiet: true, goal: 'Your last evening. The dark has things to show you. So does the house.',
      at: (s) => { const c = s.num('clock'); const h = HOMES.find((q) => !had(s, q.id) && c >= q.from && c < q.to - 0.1); if (h) return s.folk[h.id === 'bebe' ? 'bebe' : h.id === 'deepo' ? 'sis-girl' : 'bapu'].pos; const n = SECRETS.find((q) => !found(s, q.id)); return c > 21 ? s.folk.bapu.pos : n ? n.at : cot; },
      enter: (s) => { s.set('clock', 18); s.say([say(W.bebe, 'ਜਿੱਥੇ ਮਰਜ਼ੀ ਘੁੰਮ ਆ। ਪਰ ਦਸ ਵਜੇ ਬੱਤੀ ਬੁਝ ਜਾਣੀ ਏ।', 'Go and look at whatever you want to look at. But the lamp goes out at ten.', 'sad')]); },
      on: (s) => {
        const f = s.folk; f.bebe.put(chulha, 0.8).act('stir'); f['sis-girl'].put(step, 1.57).act('sitGround'); f.bapu.put(cot, 0.6).act('sitGround'); f.pehlwan.put(hut, 1).act(s.chose('mela') === 'helped' ? 'armsCrossed' : 'sitGround'); f.pehlwan.talk = null;
        const c = () => s.num('clock'), open = (id: string) => { const q = HOMES.find((x) => x.id === id)!; return !had(s, id) && c() >= q.from && c() < q.to; }, take = (id: string) => { s.mark('home:' + id); s.p.sfx('coin'); s.p.saveQuiet?.(); };
        f.bebe.talk = () => (open('bebe') ? [say(W.bebe, 'ਬਹਿ। ਪਿੰਨੀਆਂ ਵੱਟ ਮੇਰੇ ਨਾਲ। ਅੱਠ ਦਿਨ ਖ਼ਰਾਬ ਨਹੀਂ ਹੁੰਦੀਆਂ।', 'Sit. Roll these pinni with me. They keep for eight days.', 'calm'), say(W.young, 'ਤੇ ਨੌਵੇਂ ਦਿਨ?', 'And on the ninth day?', 'sad'), say(W.bebe, 'ਨੌਵੇਂ ਦਿਨ ਆਪ ਬਣਾਉਣੀ ਸਿੱਖ ਲਈਂ।', 'On the ninth day you will have learned to make your own.', 'glad', { do: () => take('bebe') })] : [say(W.bebe, c() < 18.2 ? 'ਘਿਓ ਤੱਤਾ ਹੋ ਲੈਣ ਦੇ।' : 'ਸਭ ਬੰਨ੍ਹ ਦਿੱਤਾ ਏ।', c() < 18.2 ? 'Let the ghee get hot first.' : 'It is all packed now.', 'calm')]);
        f['sis-girl'].talk = () => (open('deepo') ? [say(W.girl, 'ਹਿੱਲ ਨਾ। ਬਟਨ ਲਾਉਂਦੀ ਪਈ ਆਂ।', 'Hold still. I am sewing on your button.', 'calm'), say(W.girl, s.chose('told-deepo') === 'me' ? 'ਘੱਟੋ ਘੱਟ ਤੂੰ ਮੈਨੂੰ ਆਪ ਦੱਸਿਆ।' : 'ਮੈਨੂੰ ਗਲੀ ਤੋਂ ਪਤਾ ਲੱਗਾ, ਚਿੜਿਆ। ਗਲੀ ਤੋਂ।', s.chose('told-deepo') === 'me' ? 'At least you told me yourself.' : 'I found out from the lane, Chirrea. From the lane.', 'sad'), say(W.young, '…', '…', 'shy'), say(W.girl, 'ਬਟਨ ਹਰੇ ਧਾਗੇ ਨਾਲ ਲਾਇਆ ਏ। ਹੋਰ ਕਿਸੇ ਦੇ ਕੋਟ ਤੇ ਨਹੀਂ ਹੋਣਾ।', 'I have used green thread. No other coat in New York will have it.', 'glad', { do: () => take('deepo') })] : [say(W.girl, c() < 19.2 ? 'ਸੂਈ ਲੱਭ ਲਵਾਂ ਪਹਿਲਾਂ।' : 'ਬਟਨ ਲੱਗ ਗਿਆ। ਜਾ।', c() < 19.2 ? 'Let me find my needle first.' : 'The button is done. Go on.', 'calm')]);
        f.bapu.talk = () => (open('all') ? [tell('ਚਾਰੇ ਇੱਕੋ ਮੰਜੇ ਤੇ। ਕੋਈ ਕੁਝ ਨਹੀਂ ਕਹਿੰਦਾ। ਕੋਈ ਉੱਠਦਾ ਵੀ ਨਹੀਂ।', 'All four of you on one cot. Nobody says anything. Nobody gets up, either.', { who: undefined, cot: at(...H.cot), do: () => { s.remember('cot'); if (open('bapu')) s.mark('home:bapu'); take('all'); } })] : open('bapu') ? [say(W.bapu, 'ਜਦੋਂ ਰਾਹ ਭੁੱਲ ਜਾਵੇਂ, ਖਲੋ ਜਾ। ਪਹਿਲਾਂ ਪਾਣੀ ਦੀ ਆਵਾਜ਼ ਸੁਣ। ਫੇਰ ਧੂੰਆਂ ਵੇਖ। ਫੇਰ ਬਨੇਰੇ।', 'When you lose your way, stand still. First listen for water. Then look for smoke. Then the rooflines.', 'calm'), say(W.young, 'ਨਿਊਯਾਰਕ ਚ ਵੀ?', 'In New York too?', 'glad'), say(W.bapu, 'ਹਰ ਥਾਂ ਲੋਕ ਰੋਟੀ ਪਕਾਉਂਦੇ ਨੇ, ਪੁੱਤ।', 'People cook everywhere, son.', 'calm', { do: () => { s.mark('taught-way'); take('bapu'); } })] : [say(W.bapu, 'ਹਾਲੇ ਹਿਸਾਬ ਕਰਦਾ ਪਿਆਂ। ਥੋੜ੍ਹਾ ਠਹਿਰ ਕੇ ਆਈਂ।', 'I am still at my sums. Come a little later.', 'calm')]);
        for (const q of SECRETS) s.spot(q.at, q.label, () => s.say(q.lines(s), undefined, () => { s.mark('dark:' + q.id); s.p.sfx('secret'); s.p.saveQuiet?.(); }), 84, () => !found(s, q.id)); s.spot(cot, 'Call it a night', () => s.set('clock', 22), 62, () => HOMES.every((q) => had(s, q.id)));
      },
      tick: (s) => { const c = Math.min(22, Math.max(18, s.num('clock')) + 4 / (260 * 20)); s.set('clock', c); if (s.t % 160 === 60) s.p.sfx('bell', at(...H.court), 0.25, 0.5); if (s.p.panel?.kind !== 'memory' && s.p.panel?.kind !== 'card') s.p.panel = { kind: 'day', clock: c, end: 22, knows: [], heard: HOMES.some((q) => !had(s, q.id) && c > q.from && c < q.to) && distXZ(s.p.player.pos, step) > 700 ? 'A lamp is lit at home.' : '', dusk: true, home: HOMES.map((q) => ({ id: q.id, left: c < q.to, had: had(s, q.id) })) }; if (s.t % 400 === 30) s.p.saveQuiet?.(); },
      done: (s) => s.num('clock') >= 22 && s.p.panel?.kind !== 'memory',
    },
    {
      id: 'promise', scene: 'k-leave-dawn', from: from(H.court[0], H.court[1], H.gate), goal: (s) => (s.papa.album.includes('cap') ? 'Walk to the bend. The bus will not wait.' : 'Deepo is at the gate.'), at: (s) => (s.papa.album.includes('cap') ? BEND : s.folk['sis-girl'].pos),
      enter: (s) => { s.set('dark', SECRETS.filter((q) => found(s, q.id)).length); s.set('home', HOMES.filter((q) => had(s, q.id)).length); },
      on: (s) => {
        const f = s.folk, d = f['sis-girl'], go = () => { f.bapu.put({ ...BEND, x: BEND.x - 60, z: BEND.z + 40 }, 1).act('handsPockets'); f.bebe.put({ ...BEND, x: BEND.x - 80, z: BEND.z - 20 }, 1).act('fateh'); if (s.chose('mela') === 'helped' || found(s, 'bittu')) f.pehlwan.put({ ...BEND, x: BEND.x - 20, z: BEND.z + 80 }, 2).act('wave'); else f.pehlwan.view!.hidden = true; };
        d.put({ ...step, z: step.z + 24 }, 1.57).act('handsPockets').hold('gateLamp'); go(); d.talk = () => (s.chose('promise') ? [say(W.girl, 'ਬੱਸ ਨਹੀਂ ਰੁਕਣੀ। ਜਾ।', 'The bus will not wait. Go.', 'sad')] : [
          say(W.girl, 'ਹਰ ਲੋਹੜੀ ਮੈਂ ਏਸ ਥੜ੍ਹੇ ਤੇ ਦੀਵਾ ਰੱਖਾਂਗੀ। ਤੈਨੂੰ ਨਹਿਰ ਤੋਂ ਵਿਖੂ।', 'Every Lohri I will put a lamp on this ledge. You will see it from the canal.', 'calm'),
          { who: 'Deepo', face: 'sis-girl', mood: 'shy' as const, pa: 'ਕੁਝ ਕਹਿ ਕੇ ਜਾ। ਜੋ ਵੀ।', text: 'Say something before you go. Anything.', choices: [
            opt('ਅਗਲੀ ਲੋਹੜੀ ਘਰ।', '“I will be home by next Lohri.”', () => s.choose('promise', 'lohri'), [say(W.girl, 'ਗਿਣਾਂਗੀ।', 'I will be counting.', 'glad')]),
            opt('ਤੈਨੂੰ ਵੀ ਸੱਦਾਂਗਾ।', '“I will send for you.”', () => s.choose('promise', 'send'), [say(W.girl, 'ਮੈਂ? …ਉੱਥੇ ਬੂਹੇ ਕੌਣ ਫੜੂ?', 'Me? …And who will hold the gates here?', 'glad')]),
            opt('ਮੇਰੇ ਲਈ ਦੀਵਾ ਨਾ ਰੱਖੀਂ।', '“Do not keep a lamp for me.”', () => s.choose('promise', 'free'), [say(W.girl, 'ਮੈਂ ਤੇਰੇ ਤੋਂ ਪੁੱਛਿਆ ਨਹੀਂ ਸੀ।', 'I was not asking your permission.', 'stern')]) ] }]);
        d.after = () => { if (!s.chose('promise') || s.papa.album.includes('cap')) return; d.after = null; s.say([tell('ਉਹ ਲਾਲਟੈਣ ਦਾ ਪਿੱਤਲ ਦਾ ਢੱਕਣ ਖੋਲ੍ਹ ਕੇ ਤੇਰੀ ਮੁੱਠੀ ਚ ਦੇ ਦਿੰਦੀ ਏ। ਹਾਲੇ ਨਿੱਘਾ ਏ।', 'She unscrews the little brass cap of the lantern and closes your hand around it. It is still warm.', { who: undefined, focus: 'parting' }), say(W.girl, 'ਬਾਕੀ ਲਾਲਟੈਣ ਮੇਰੇ ਕੋਲ ਰਹੂ। ਅੱਧੀ ਅੱਧੀ।', 'The rest of the lantern stays with me. Half each.', 'shy')], d, () => { s.remember('cap'); s.p.saveQuiet?.(); }); };
      },
      tick: (s) => { if (s.t === 40) s.p.sfx('engine', BEND, 1, 0.6); if (s.papa.album.includes('cap') && !s.memo.bye && s.p.panel?.kind !== 'memory' && s.near(BEND, 150)) { s.memo.bye = 1; s.say([say(W.bebe, 'ਰੋਟੀ ਖਾ ਲਈਂ। ਜਿੱਥੇ ਵੀ ਹੋਵੇਂ, ਪਹਿਲਾਂ ਰੋਟੀ।', 'Eat. Wherever you are, eat first.', 'sad'), say(W.bapu, 'ਜਾ, ਪੁੱਤ। ਪਿੱਛੇ ਮੁੜ ਕੇ ਨਾ ਵੇਖੀਂ, ਬੱਸ ਚ ਚੜ੍ਹਿਆ ਨਹੀਂ ਜਾਣਾ।', 'Go on, son. Do not look back, or you will never get on.', 'calm'), ...(s.chose('mela') === 'helped' ? [say(W.bittu, 'ਉੱਥੇ ਕੋਈ ਧੱਕਾ ਦੇਵੇ ਤਾਂ ਪਿੱਛੇ ਹੋ ਜਾਈਂ। ਫੇਰ ਪਤਾ ਏ ਨਾ ਕੀ ਕਰਨਾ।', 'If anybody pushes you over there, give way. And then, you know what to do.', 'glad')] : []), tell('ਬੱਸ ਮੋੜ ਮੁੜਦੀ ਏ। ਥੜ੍ਹੇ ਤੇ ਦੀਵਾ ਦਿਸਦਾ ਰਹਿੰਦਾ ਏ, ਜਿੰਨਾ ਚਿਰ ਧੁੰਦ ਰਹਿਣ ਦਿੰਦੀ ਏ।', 'The bus turns at the bend. You can see the lamp on the ledge for as long as the mist allows.')], undefined, () => s.next()); } },
      done: () => false,
    },
  ],
});
const rise = (s: Stage) => { s.memo.rest = 0; s.p.player.release(); };
const cast = (s: Stage, person: (w: Who, pos: Vec3, yaw?: number, o?: { scale?: number; key?: string }) => unknown) => { person(W.bebe, chulha); person(W.bapu, cot); person(W.girl, step, 1.57, { scale: 1.22 }); person(W.banto, at(-30, 4)); person(W.lala, at(-18, 77)); person(W.nambar, at(24, -44)); person(W.gyani, shade(4)); person(W.bittu, hut); void s; };
const bus = (k: Karwal) => { const b = k.b, q = { x: BEND.x + 130, y: BEND.y, z: BEND.z - 10 }; b.at(q.x, q.y, q.z, 0.35, () => { b.box(0, 16, 0, 78, 74, 250, { mat: 'paint', tint: '#c9632e', bevel: 5, solid: {} }); b.box(0, 90, 0, 70, 5, 236, { mat: 'paint', tint: '#efe3c4', bevel: 2, solid: false }); for (const s of [-1, 1]) { for (let i = 0; i < 7; i++) b.box(s * 39.4, 52, -92 + i * 30, 1.4, 24, 23, { mat: 'glow', tint: '#ffdca0', bevel: 0, solid: false }); for (const z of [-78, 80]) b.cyl(s * 34, 15 - 10 / 2, z, 16, 16, 10, { mat: 'dark', roll: Math.PI / 2, seg: 18, solid: false }); b.box(s * 39.6, 36, 0, 1.4, 5, 244, { mat: 'paint', tint: '#2f4f86', bevel: 0, solid: false }); } b.box(0, 50, 125.6, 66, 28, 1.6, { mat: 'glass', bevel: 0, solid: false }); for (const s of [-1, 1]) b.cyl(s * 27, 30 - 3 / 2, 126, 6, 6, 3, { mat: 'glow', tint: '#fff0c0', pitch: Math.PI / 2, seg: 12, solid: false }); b.box(0, 95, -20, 60, 12, 120, { mat: 'timber', tint: '#8a6238', bevel: 1, solid: false }); }); k.nav.rect(q.x, q.z, 90, 260, 0.35, 10); b.light(q.x - 10, 60, q.z + 150, '#ffe0a8', 1.4, 420); };
const look = () => ({ model: 'papa-young', pace: 60 });
// A shaded bulb below the verandah. Its pool covers the family just
// before the lights go out at ten, even on the lowest graphics setting.
function eveningBulb(k:Karwal) {
  const b=k.b, p=at(...H.cot);
  b.at(p.x-32,0,p.z-55,0,()=>{
    b.cyl(0,77,0,.41,.45,26,{mat:'timber',tint:'#352b26',seg:6,solid:false});
    b.cyl(0,74,0,2.3,1.85,5,{mat:'brass',seg:10,solid:false});
    b.lathe(0,70,0,[[9.6,0],[9.6,1],[3.75,3.1],[2,5.7]],{mat:'metal',tint:'#844c28',solid:false,seg:16});
    b.lathe(0,66,0,[[.3,0],[2.71,1.4],[3,3.6],[1.2,6.8]],{mat:'glow',tint:'#ffd48d',solid:false,seg:12});
    b.light(0,65,0,'#ffb46c',1.28,184,.024);
  });
}

export const leave5: Record<string, SceneBuild> = {
  'k-leave': village('k-leave', 'Karwal, the last day', 'then', 'day', look, (k) => { K = plan(k); }, (s, { person }) => cast(s, person)),
  'k-leave-eve': village('k-leave-eve', 'Karwal, the last evening', 'then', 'evening', look, (k) => { K = plan(k); eveningBulb(k); const q = FIELD; for (const [x, z] of [[-60, -44], [60, -44], [60, 44], [-60, 44]]) k.b.box(q.x + 40 + x, q.y - 2, q.z + 40 + z, 9, 7, 18, { mat: 'brick', tint: '#c8805f', bevel: 0.6, solid: false }); }, (s, { person }) => { cast(s, person); s.prop('mark', scratched(K!.plots, ...SCRATCH, s.chose('mark') === 'low' ? 44 : 62)); s.prop('mark2', scratched(K!.plots, ...SCRATCH, 20, { scale: 0.7, tag: { lamp: '1' } })); s.prop('mark3', scratched(K!.plots, -105.7, 24.4, s.chose('mark') === 'low' ? 44 : 62)); }),
  'k-leave-dawn': village('k-leave-dawn', 'Karwal, before light', 'then', 'mist', look, (k) => { K = plan(k); bus(k); }, (s, { person }) => cast(s, person)),
};
void facing; void AKHARA;
