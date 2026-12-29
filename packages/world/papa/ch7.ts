import type { SceneBuild } from '@gameplay/game';
import type { Line } from '@gameplay/interactions/dialogue';
import { Book, Roof, skyline } from '@gameplay/papa/modes';
import { Stage, chapter, opt, say, tell } from '@gameplay/papa/stage';
import { Thing } from '@gameplay/papa/things';
import { HOME, type Karwal } from '../karwal/village';
import { CUT, SPARROW, type EN } from '../karwal/geo';
import { at, from, SCRATCH, scratched, village, plan, type Plan } from './common';
import { W } from './people';

const H = HOME, step = at(...H.step), court = at(...H.court), cot = at(H.cot[0] + 1.3, H.cot[1] + 0.6), FIELD = at(-212.8, -101.2), BITTU = { name: 'Bittu', face: 'blue-polo-elder' };
let K: Plan | null = null;
interface Shot { id: string; spot: EN; aim: EN; hint: string; way: EN[]; end: EN; label: string; back: string }
// Stay on the same side of the charpai through the logbook and its last page.
// These are the renderer's seat marks. The interaction stays in the open court.
function atBook(s: Stage) {
  const d = s.folk['sis-elder'], centre = at(...H.cot);
  s.folk['blue-polo-elder'].view!.hidden = true;
  d.put({ ...cot, x: cot.x + 46 }, 1.2).act('sitGround');
  Object.assign(d.view!.ch, { bookX: centre.x, bookZ: centre.z });
  return d;
}

export const SHOTS: Shot[] = [
  { id: 'wall', spot: [-98, 28.4], aim: [-112, 8], hint: 'A boy on a wall, squinting. The inner lane, near its western bend.', way: [...SPARROW].reverse() as EN[], end: SPARROW[1], label: 'Two scratches in the brick', back: 'On the back: “He says there is no way through. He is lying.”' },
  { id: 'corner', spot: [-137.5, -42], aim: [-118, -78], hint: 'Two wrestlers, not smiling. The west lane, looking toward the school.', way: CUT as EN[], end: CUT[5], label: 'Somebody is waiting there', back: 'On the back: “Before the mela. Do not show Bebe the knee.”' },
  { id: 'field', spot: [-150, -88.2], aim: [-196, -78], hint: 'A man with a spade, and water behind him. Where the west lane becomes a path.', way: [[-160, -88], [-185, -89], [-205, -96], [-212.8, -101.2]], end: [-212.8, -101.2], label: 'Four bricks in the wheat', back: 'On the back, in Bapu’s hand: “Room, 12 by 10. Window to the canal.”' },
];
const lined = (s: Stage, id: string) => s.has('lined:' + id), seen = (s: Stage, id: string) => s.has('seen:' + id);
const FOUND: Record<string, (s: Stage) => Line[]> = {
  wall: (s) => [tell('ਦੋ ਚਿੜੀਆਂ। ਇੱਕ ਉੱਚੀ, ਇੱਕ ਗੋਡੇ ਜਿੰਨੀ, ਦੀਵੇ ਵਾਲੀ। ਕੰਧ ਤਿੰਨ ਵਾਰੀ ਲਿੱਪੀ ਗਈ ਏ। ਹਰ ਵਾਰੀ ਕਿਸੇ ਨੇ ਇਹ ਥਾਂ ਛੱਡ ਦਿੱਤੀ।', 'Two sparrows. One high, one at knee height, carrying a lamp. This wall has been plastered three times since. Each time, somebody went round them.'), say(W.papa, s.has('dark:sparrow') ? 'ਹਾਲੇ ਵੀ ਇੱਥੇ ਏ।' : 'ਇਹ ਮੈਂ ਪਹਿਲਾਂ ਕਦੇ ਨਹੀਂ ਵੇਖੀ। ਉਹ ਮੇਰੇ ਮਗਰ ਆਈ ਸੀ।', s.has('dark:sparrow') ? 'It is still here.' : 'I never saw the second one. She had followed me.', 'awe')],
  corner: (s) => { const m = s.chose('mela'); return [say(BITTU, 'ਓਏ। ਪੱਗ ਤਾਂ ਉਹੀ ਰੰਗ ਦੀ ਏ, ਬੰਦਾ ਵੀ ਉਹੀ ਏ ਕਿ ਨਹੀਂ?', 'Oi. The turban is the same colour. Is it the same man?', 'awe'), say(W.papa, 'ਬਿੱਟੂ!', 'Bittu!', 'glad'), say(BITTU, m === 'helped' ? 'ਵੇਖ, ਦੋਵੇਂ ਲੱਤਾਂ। ਸਕੂਲ ਦੇ ਮੁੰਡਿਆਂ ਨੂੰ ਕੁਸ਼ਤੀ ਮੈਂ ਸਿਖਾਉਂਦਾ ਹਾਂ। ਇਹ ਗੋਡਾ ਤੇਰਾ ਦਿੱਤਾ ਹੋਇਆ ਏ।' : m === 'won' ? 'ਤੂੰ ਉਹ ਹਾਰ ਪਾਇਆ ਹੋਇਆ ਸੀ, ਤੇ ਮੈਂ ਤੇਰੇ ਵੱਲ ਵੇਖਦਾ ਰਿਹਾ। …ਬੱਸ ਇਹ ਸੋਟੀ ਰਹਿ ਗਈ। ਕੋਈ ਗੱਲ ਨਹੀਂ।' : 'ਤੂੰ ਹਾਰਿਆ, ਮੈਂ ਲੰਗੜਾ ਹੋਇਆ, ਕਾਲਾ ਵਿਧਾਇਕ ਬਣ ਗਿਆ। ਰੱਬ ਦਾ ਹਿਸਾਬ।', m === 'helped' ? 'Look: two good legs. I teach the schoolboys to wrestle. This knee is a present from you.' : m === 'won' ? 'You had the garland on, and I kept looking at you. …It left me with a stick, that is all. Never mind.' : 'You lost, I limp, and Kala ran for office. God keeps strange accounts.', m === 'helped' ? 'glad' : 'sad'), say(BITTU, s.has('mela:photo') ? 'ਆਹ ਲੈ, ਮੇਲੇ ਵਾਲੀ ਫੋਟੋ। ਮੈਂ ਲੈ ਆਇਆ ਸੀ। ਤੂੰ ਤਾਂ ਤੁਰ ਗਿਆ।' : 'ਫੋਟੋ ਖਿਚਵਾ ਲੈਣੀ ਸੀ ਉਸ ਦਿਨ। ਸਿਰਫ਼ ਇਹੀ ਰਹਿ ਗਈ, ਦੀਪੋ ਵਾਲੀ।', s.has('mela:photo') ? 'Here. The picture from the mela. I went and collected it. You had already gone.' : 'We should have had our picture taken that day. This one of Deepo’s is all there is.', 'calm'), say(BITTU, 'ਉਹ ਹਰ ਲੋਹੜੀ ਥੜ੍ਹੇ ਤੇ ਦੀਵਾ ਰੱਖਦੀ ਸੀ। ਪਿਛਲੇ ਸਾਲ ਤੋਂ ਛੱਡ ਦਿੱਤਾ। ਉਹਨੂੰ ਦੱਸ ਦੇਈਂ ਮੈਂ ਕੁਝ ਨਹੀਂ ਕਿਹਾ।', 'She put a lamp on that ledge every Lohri. Last year she stopped. Do not tell her I said so.', 'sad')]; },
  field: (s) => { const f = s.chose('fare'); return [tell(f === 'land' ? 'ਖੇਤ ਹੁਣ ਨੰਬਰਦਾਰ ਦੇ ਪੋਤੇ ਦਾ ਏ। ਪਰ ਇਸ ਨੁੱਕਰ ਤੇ ਹਲ ਮੁੜ ਜਾਂਦਾ ਏ। ਚਾਰ ਇੱਟਾਂ ਉੱਥੇ ਈ ਨੇ।' : 'ਇਸ ਨੁੱਕਰ ਚ ਕਣਕ ਨਹੀਂ ਬੀਜੀ ਜਾਂਦੀ। ਚਾਰ ਇੱਟਾਂ ਉੱਥੇ ਈ ਨੇ।', f === 'land' ? 'The field belongs to the Nambardar’s grandson now. But the plough turns aside at this corner. The four bricks are still here.' : 'Nobody sows this corner. The four bricks are still here.'), say(W.papa, s.has('dark:room') ? 'ਬਾਰਾਂ ਗੁਣਾ ਦਸ। ਖਿੜਕੀ ਨਹਿਰ ਵੱਲ।' : 'ਇਹ… ਮੇਰੇ ਲਈ ਸੀ?', s.has('dark:room') ? 'Twelve by ten. Window to the canal.' : 'This was… for me?', 'sad')]; },
};
/** What the logbook says, made from what was actually done. */
export const pages = (s: Stage) => { const n = (k: string) => s.num(k), c = s.chose; void c; return [
  { title: 'First winter', lines: [`Two fares. Sent ${n('sent1')}. Kept ${n('kept1')}.`, s.chose('name') === 'jack' ? 'A man called me Jack. I let him.' : 'Said my whole name to a man in a good coat.', s.has('call1') ? 'Called home. Eleven minutes to fetch her. She said: I am ahead of you.' : 'Did not call. Three dollars.'] },
  { title: 'Third winter', lines: [s.chose('old') === 'paid' ? 'Old man, address in his daughter’s hand. Took his three dollars. Should not have.' : 'Old man, address in his daughter’s hand. No charge.', s.chose('harpal') === 'room' ? 'Boy with a trunk. He is on my floor. He snores.' : s.chose('harpal') === 'left' ? 'Boy with a trunk. Left him at an empty lot. Went back at four. He was gone.' : 'Boy with a trunk. Drove him to the gurdwara. They gave me tea as well.', `Sent ${n('sent2')}. Teas: ${n('teas')}.`] },
  { title: 'The lawyer, third time', lines: ['If I go now I cannot come back in. “Next year.”', s.chose('call') === 'truth' ? 'Told Deepo. The line was bad. I do not know how much she heard.' : 'Did not tell Deepo. Said something else.'] },
  { title: 'Lohri', lines: ['Telegram, nine days old. BAPU GONE ON THE SECOND.', s.chose('baby') === 'free' ? 'Drove a one-day-old girl home. No charge. It is Lohri.' : 'Drove a one-day-old girl home.', 'Then nobody. River. METER OFF. Until light.'] },
  { title: 'From the back', lines: [`Made the saag from Bebe’s letter.${n('miss') ? ` Got it wrong ${n('miss')} time${n('miss') === 1 ? '' : 's'}.` : ''} The salt was right.`, s.has('home:deepo') ? 'Coat button, green thread, still holding.' : 'I keep the letter in my coat pocket.'] },
]; };
interface Ask { id: string; ask: (s: Stage) => Line[]; q: [string, string]; right: string; yes: (s: Stage) => Line[] }
const EVID: Record<string, [string, string]> = { sparrows: ['ਕੰਧ ਤੇ ਦੋ ਚਿੜੀਆਂ', 'The two sparrows on the wall'], bricks: ['ਖੇਤ ਚ ਚਾਰ ਇੱਟਾਂ', 'The four bricks in the field'], page: ['“ਮੀਟਰ ਬੰਦ।” ਲੋਹੜੀ ਵਾਲਾ ਸਫ਼ਾ', 'The Lohri page: “Meter off”'], sent: ['ਭੇਜੇ ਪੈਸਿਆਂ ਦਾ ਹਿਸਾਬ', 'The sums he sent home'] };
const NO: Record<string, [string, string]> = { sparrows: ['ਚਿੜੀਆਂ ਸੋਹਣੀਆਂ ਨੇ। ਪਰ ਮੈਂ ਇਹ ਨਹੀਂ ਪੁੱਛਿਆ।', 'They are good sparrows. That is not what I asked.'], bricks: ['ਉਹ ਬਾਪੂ ਜੀ ਦੀ ਗੱਲ ਏ। ਮੈਂ ਤੇਰੀ ਪੁੱਛੀ ਏ।', 'That is about Bapu ji. I asked about something else.'], page: ['ਇਹ ਸਫ਼ਾ ਰੱਖ ਲੈ। ਇਹਦੀ ਵਾਰੀ ਆਵੇਗੀ।', 'Hold on to that page. We will come to it.'], sent: ['ਪੈਸੇ ਪਹੁੰਚ ਗਏ ਸੀ, ਚਿੜਿਆ। ਮੈਂ ਪੈਸਿਆਂ ਤੋਂ ਨਹੀਂ ਪੁੱਛਦੀ।', 'The money arrived, Chirrea. I am not asking about money.'] };
const ASKS: Ask[] = [
  { id: 'canal', right: 'sparrows', q: ['ਤੇ ਤੈਨੂੰ ਕੀ ਪਤਾ ਸੀ ਮੈਂ ਕਿੱਥੇ ਕਿੱਥੇ ਤੇਰੇ ਮਗਰ ਆਈ?', 'So what do you know about how far I followed you?'], ask: (s) => [say(W.deepo, s.chose('truth') === 'deepo' ? 'ਤੂੰ ਤਾਂ ਸੱਚ ਦੱਸ ਦਿੱਤਾ ਸੀ ਉਸ ਰਾਤ। ਪਰ ਪਿੰਡ ਨੇ ਫੇਰ ਵੀ ਕਹਾਣੀ ਮੁੰਡੇ ਦੀ ਬਣਾਈ।' : 'ਪੰਜਾਹ ਸਾਲ ਲੋਕ ਮੈਨੂੰ ਤੇਰੀ ਬਹਾਦਰੀ ਸੁਣਾਉਂਦੇ ਰਹੇ। ਤੇ ਬੂਹੇ ਮੈਂ ਫੜੇ ਸਨ।', s.chose('truth') === 'deepo' ? 'You told the truth, that night. The village made it a story about a boy all the same.' : 'For fifty years people have been telling me how brave you were at the canal. I held those gates.', 'sad')], yes: () => [say(W.deepo, '…ਤੂੰ ਵੇਖ ਲਈ।', '…You found it.', 'awe'), say(W.papa, 'ਮੈਂ ਰਾਹ ਲੱਭਦਾ ਸੀ। ਤੂੰ ਵੇਖਦੀ ਸੀ ਕਿ ਮੁੜ ਆਵਾਂ।', 'I was finding ways through. You were making sure I came back out.', 'shy'), say(W.deepo, 'ਹੁਣ ਪਤਾ ਲੱਗਾ?', 'And you have only just noticed?', 'glad')] },
  { id: 'fare', right: 'bricks', q: ['ਬਾਪੂ ਜੀ ਗੁੱਸੇ ਸਨ ਕਿ ਨਹੀਂ, ਤੈਨੂੰ ਕੀ ਲੱਗਦਾ ਏ?', 'Was Bapu ji angry that you went? What do you think?'], ask: (s) => [say(W.papa, 'ਮੈਂ ਸਾਰੀ ਉਮਰ ਸੋਚਿਆ ਬਾਪੂ ਜੀ ਨੇ ਮੈਨੂੰ ਮਾਫ਼ ਨਹੀਂ ਕੀਤਾ।', 'All my life I have thought Bapu ji never forgave me for going.', 'sad'), say(W.deepo, { village: 'ਸਾਰੇ ਪਿੰਡ ਨੇ ਭੇਜਿਆ ਤੈਨੂੰ। ਉਹ ਕਿਵੇਂ ਗੁੱਸੇ ਹੁੰਦੇ?', deepo: 'ਵਾਲੀਆਂ ਮੇਰੀਆਂ ਸਨ, ਗੁੱਸਾ ਉਹਨਾਂ ਦਾ ਕਿਉਂ?', lala: 'ਕਰਜ਼ਾ ਉਹਨਾਂ ਨੇ ਸੱਤ ਸਾਲ ਲਾਹਿਆ। ਇੱਕ ਵਾਰੀ ਨਹੀਂ ਬੋਲੇ।', land: 'ਖੇਤ ਵੇਚ ਕੇ ਉਹ ਤਿੰਨ ਦਿਨ ਚੁੱਪ ਰਹੇ। ਫੇਰ ਤੇਰੀ ਪਹਿਲੀ ਚਿੱਠੀ ਆਈ।' }[s.chose('fare')] ?? '…', { village: 'The whole village sent you. How could he be angry?', deepo: 'They were my earrings. Why would he be the angry one?', lala: 'It took him seven years to clear that loan. He never said a word about it.', land: 'After he sold the field he did not speak for three days. Then your first letter came.' }[s.chose('fare')] ?? '…', 'calm')], yes: () => [say(W.deepo, 'ਹਰ ਸਾਲ ਵਾਹੀ ਤੋਂ ਪਹਿਲਾਂ ਉਹ ਇੱਟਾਂ ਸਿੱਧੀਆਂ ਕਰਦੇ ਸਨ। ਆਖ਼ਰੀ ਸਾਲ ਮੈਂ ਕੀਤੀਆਂ, ਉਹ ਮੰਜੇ ਤੋਂ ਦੱਸਦੇ ਰਹੇ।', 'Every year before ploughing he straightened those bricks. The last year I did it, and he gave me directions from the cot.', 'sad'), say(W.papa, 'ਖਿੜਕੀ ਨਹਿਰ ਵੱਲ।', 'Window to the canal.', 'sad')] },
  { id: 'why', right: 'page', q: ['ਤੇ ਜਦੋਂ ਉਹ ਗਏ, ਤੂੰ ਕਿੱਥੇ ਸੀ?', 'And when he died. Where were you?'], ask: (s) => [say(W.deepo, s.chose('call') === 'truth' ? 'ਤੂੰ ਕਾਗਜ਼ਾਂ ਦੀ ਗੱਲ ਕੀਤੀ ਸੀ। ਮੈਂ ਸਮਝ ਗਈ। ਪਰ ਉਸ ਰਾਤ ਤੋਂ ਬਾਅਦ ਫੋਨ ਕਿਉਂ ਬੰਦ ਹੋ ਗਏ?' : 'ਮੈਂ ਤਾਰ ਭੇਜੀ। ਕੋਈ ਜਵਾਬ ਨਹੀਂ। ਪੈਸੇ ਆਏ, ਤੂੰ ਨਹੀਂ।', s.chose('call') === 'truth' ? 'You told me about the papers. I understood that. But why did the calls stop after that night?' : 'I sent the telegram. No answer. The money came. You did not.', 'stern')], yes: (s) => [say(W.deepo, '“ਮੀਟਰ ਬੰਦ। ਦਿਨ ਚੜ੍ਹਨ ਤੱਕ।” …ਤੂੰ ਨੌਂ ਦਿਨ ਬਾਅਦ ਸੁਣਿਆ?', '“Meter off. Until light.” …You heard nine days later?', 'awe'), say(W.papa, 'ਮੈਨੂੰ ਪਾਣੀ ਲੱਭਣਾ ਸੀ।', 'I had to find some water.', 'sad'), say(W.deepo, s.has('taught-way') ? 'ਪਹਿਲਾਂ ਪਾਣੀ ਦੀ ਆਵਾਜ਼ ਸੁਣ। ਮੈਨੂੰ ਵੀ ਇਹੀ ਦੱਸਿਆ ਸੀ।' : 'ਮੈਂ ਇੱਥੇ, ਤੂੰ ਉੱਥੇ, ਤੇ ਦੋਵੇਂ ਇਕੱਲੇ ਬੈਠੇ ਰਹੇ। ਪਾਗਲ।', s.has('taught-way') ? 'First, listen for water. He taught me that as well.' : 'I was here and you were there, both of us sitting alone. Fools.', 'sad')] },
];

export const ch7 = chapter({
  ch: 7, pa: 'ਜੋ ਉਹਨੇ ਕਦੇ ਨਹੀਂ ਕਿਹਾ', title: 'The Things He Never Said', when: 'Karwal. The morning after Lohri. Mist.',
  beats: [
    // Aim past Deepo’s shoulder so she stays visible beside Papa as he takes his first step.
    { id: 'gate', scene: 'k-return', from: from(H.step[0] + 2.4, H.step[1] - 2.9, [H.east, H.n]), goal: 'The gate is not locked.', at: (s) => s.folk['sis-elder'].pos,
      // Deepo stands where Bebe stood with the bicycle. Look back at the
      // gate across the decades until the title fades or the player moves.
      enter: (s) => {
        if (s.p.panel?.kind !== 'card') return;
        s.memo.gateYaw = s.p.camera.inputYaw;
        s.p.camera.setShot({ x: step.x + 176, y: 53, z: step.z - 68 }, { x: step.x - 50, y: 22, z: step.z + 113 }, 46);
      },
      tick: (s) => {
        const { input, camera, panel, player } = s.p;
        if (s.memo.gateYaw === undefined || (panel?.kind === 'card' && !input.mag && !input.lookX && !input.lookY)) return;
        camera.snapBehind({ ...player.cameraSubject(), yaw: s.memo.gateYaw });
        delete s.memo.gateYaw;
      },
      on: (s) => { const d = s.folk['sis-elder']; d.put({ ...step, x: step.x - 60 }, 1.57).act('handsPockets'); d.label = 'Go in'; d.talk = () => [
        say(W.deepo, 'ਤੂੰ ਬੁੱਢਾ ਹੋ ਗਿਆ ਏਂ।', 'You have got old.', 'awe'), say(W.papa, 'ਤੂੰ ਨਹੀਂ ਹੋਈ।', 'You have not.', 'shy'), say(W.deepo, 'ਹਾਲੇ ਵੀ ਝੂਠ ਬੋਲਦਾ ਏ। …ਚਾਹ ਪੀ। ਫੇਰ ਕੰਮ ਏ।', 'Still a liar. …Drink your tea. Then there is work to do.', 'glad'),
        tell('ਉਹ ਟਰੰਕ ਖੋਲ੍ਹਦੀ ਏ। ਤਿੰਨ ਫੋਟੋਆਂ।', 'She opens a tin trunk and takes out three photographs.'), say(W.deepo, 'ਮੈਂ ਤੈਨੂੰ ਦੱਸਣਾ ਨਹੀਂ ਕਿ ਮੈਨੂੰ ਕੀ ਯਾਦ ਏ। ਤੂੰ ਪਹਿਲਾਂ ਜਾ ਕੇ ਉੱਥੇ ਖਲੋ ਜਿੱਥੇ ਇਹ ਖਿੱਚੀਆਂ ਗਈਆਂ ਸਨ। ਛੱਤਾਂ ਮਿਲਾ ਕੇ ਵੇਖ। ਫੇਰ ਗੱਲ ਕਰਾਂਗੇ।', 'I am not going to tell you what I remember. First go and stand where these were taken. Hold them up until the roofs agree. Then we will talk.', 'calm', { do: () => s.p.sfx('page') })]; d.after = () => s.next(); }, done: () => false },
    { id: 'photos', scene: 'k-return', from: from(H.step[0] + 2, H.step[1], [-70, 40]), at: (s) => { const q = SHOTS.find((x) => lined(s, x.id) && !seen(s, x.id)) ?? SHOTS.find((x) => !seen(s, x.id)); return q ? at(...(lined(s, q.id) ? q.end : q.spot)) : step; },
      goal: (s) => { const open = SHOTS.find((q) => lined(s, q.id) && !seen(s, q.id)); if (open) return 'The photograph shows a way through. Follow it.'; const n = SHOTS.filter((q) => !seen(s, q.id)); return n.length ? `${n[0].hint} ${3 - n.length} of 3.` : 'Take them back to Deepo.'; },
      on: (s) => {
        const d = s.folk['sis-elder'], b = s.folk['blue-polo-elder']; d.put({ ...cot, x: cot.x + 46 }, 1.2).act('sitGround'); d.talk = () => [say(W.deepo, 'ਛੱਤਾਂ ਝੂਠ ਨਹੀਂ ਬੋਲਦੀਆਂ। ਜਾ।', 'Roofs do not lie. Go on.', 'glad')]; b.put(at(...CUT[5]), -0.6).act('armsCrossed'); b.view!.hidden = false; b.talk = null;
        for (const q of SHOTS) { const spot = at(...q.spot), aim = Math.atan2(at(...q.aim).x - spot.x, at(...q.aim).z - spot.z); s.spot(spot, 'Hold up the photograph', () => { s.p.player.pos = { ...spot }; s.mode = new Roof(s, q.id, spot, aim, skyline(K!.tops, spot, aim), () => { s.mark('lined:' + q.id); s.memo.trail = 1; s.memo.which = SHOTS.indexOf(q); s.note('The roofs agree.', q.back); s.p.saveQuiet?.(); }); }, 120, () => !lined(s, q.id)); s.spot(at(...q.end), q.label, () => s.say(FOUND[q.id](s), q.id === 'corner' ? b : undefined, () => { s.mark('seen:' + q.id); s.p.saveQuiet?.(); }), 86, () => lined(s, q.id) && !seen(s, q.id)); }
        s.spot(step, 'Go in', () => s.next(), 90, () => SHOTS.every((q) => seen(s, q.id)));
      },
      tick: (s) => { const k = SHOTS.findIndex((q) => lined(s, q.id) && !seen(s, q.id)); if (k >= 0 && s.t % 3 === 0) { const w = SHOTS[k].way, u = ((s.t % 150) / 150) * (w.length - 1), i = Math.min(w.length - 2, Math.floor(u)), f = u - i, q = at(w[i][0] + (w[i + 1][0] - w[i][0]) * f, w[i][1] + (w[i + 1][1] - w[i][1]) * f); s.p.fx('sparkle', { ...q, y: q.y + 26 }, { scale: 0.7, color: '#ffe0a0' }); } }, done: () => false },
    { id: 'settle', scene: 'k-return', from: from(H.court[0] + 1, H.court[1], H.cot), goal: 'Sit with Deepo. The logbook is in your coat.', at: (s) => s.folk['sis-elder'].pos,
      on: (s) => {
        const d = atBook(s); d.label = 'Sit with her';
        // Finish hearing the answer before the checkpoint retires the question.
        const next = () => {
          const a = ASKS.find((q) => !s.has('settled:' + q.id));
          if (!a) { s.memo.out = 1; return; }
          ask(a, true);
        };
        const ask = (a: Ask, intro: boolean) => {
          let matched = false;
          const question: Line = {
            who: 'Deepo', face: 'sis-elder', mood: 'calm', pa: a.q[0], text: a.q[1],
            choices: Object.entries(EVID).map(([id, [pa, en]]) => id === a.right
              ? opt(pa, en, () => { matched = true; }, a.yes(s))
              : opt(pa, en, undefined, [say(W.deepo, ...NO[id], 'calm')])),
          };
          s.say(intro ? [...a.ask(s), question] : [question], d, () => {
            if (!matched) { ask(a, false); return; }
            s.mark('settled:' + a.id);
            s.p.saveQuiet?.();
            next();
          });
        };
        d.talk = () => (s.has('read-book') ? [say(W.deepo, 'ਚੰਗਾ। ਹੁਣ ਮੇਰੀ ਵਾਰੀ ਪੁੱਛਣ ਦੀ।', 'Good. Now it is my turn to ask.', 'calm')] : [say(W.papa, 'ਮੈਨੂੰ ਕਹਿਣਾ ਨਹੀਂ ਆਉਂਦਾ। ਪਰ ਮੈਂ ਲਿਖਿਆ ਸਾਰਾ ਸੀ।', 'I am no good at saying things. But I wrote all of it down.', 'shy'), say(W.deepo, 'ਪੜ੍ਹ।', 'Read it.', 'calm', {focus:'reading'})]);
        d.after = () => { if (s.mode || s.memo.busy) return; s.memo.busy = 1; d.talk = null; if (s.has('read-book')) next(); else s.mode = new Book(pages(s), () => { s.mark('read-book'); next(); }); };
      }, done: (s) => !!s.memo.out },
    { id: 'record', scene: 'k-return', from: from(H.court[0] + 1, H.court[1], H.cot), goal: 'One page is left.', at: (s) => s.folk['sis-elder'].pos,
      on: (s) => {
        const d = atBook(s); d.label = 'The last page'; d.talk = () => [
          say(W.deepo, 'ਇੱਕ ਸਫ਼ਾ ਬਚਿਆ ਏ। ਤੇਰਾ ਪੁੱਤ ਪੜ੍ਹੇਗਾ ਕਿਸੇ ਦਿਨ। ਕੀ ਲਿਖੀਏ?', 'There is one page left. Your son will read this some day. What shall we put?', 'calm', { choices: [
            opt('ਤੇਰੀ ਗੱਲ, ਤੇਰੇ ਲਫ਼ਜ਼ਾਂ ਚ', 'Her version, in her words', () => s.choose('record', 'hers'), [say(W.deepo, 'ਕਲਮ ਫੜਾ। “ਬੂਹੇ ਮੈਂ ਫੜੇ।”', 'Give me the pen. “I held the gates.”', 'glad', {focus:'reading'})]),
            opt('ਮੇਰੀ ਗੱਲ, ਜਿਵੇਂ ਮੈਨੂੰ ਯਾਦ ਏ', 'Mine, the way I remember it', () => s.choose('record', 'his'), [say(W.deepo, 'ਲਿਖ। ਮੈਂ ਕਿਨਾਰੇ ਤੇ ਨਿਸ਼ਾਨ ਲਾਉਂਦੀ ਜਾਊਂ।', 'Write it, then. I will put marks in the margin.', 'calm')]),
            opt('ਦੋਵੇਂ। ਜਿੱਥੇ ਨਹੀਂ ਮਿਲਦੀਆਂ, ਉੱਥੇ ਵੀ', 'Both, and where they do not agree, both', () => s.choose('record', 'both'), [say(W.deepo, 'ਸਫ਼ਾ ਛੋਟਾ ਏ।', 'It is a small page.', 'glad'), say(W.papa, 'ਅਸੀਂ ਵੀ ਨਿੱਕਾ ਨਿੱਕਾ ਲਿਖਾਂਗੇ।', 'We will write small.', 'glad')]) ] })]; d.after = () => { d.after = null; d.talk = null; s.remember('page'); s.say([say(W.deepo, 'ਤੇਰੇ ਪੁੱਤ ਦਾ ਫੋਨ ਆਇਆ ਸੀ। ਜਹਾਜ਼ ਸ਼ਾਮ ਨੂੰ ਉੱਤਰਨਾ ਏ। ਤੈਨੂੰ ਦੱਸਣ ਤੋਂ ਡਰਦਾ ਸੀ।', 'Your son telephoned. His plane lands this evening. He was afraid to tell you himself.', 'glad'), say(W.papa, 'ਉਹ? ਇੱਥੇ? …ਮੈਂ ਜ਼ਰਾ ਬਾਹਰ ਘੁੰਮ ਆਵਾਂ।', 'Him? Here? …I will just go out and walk for a bit.', 'awe'), say(W.deepo, 'ਜਾ, ਚਿੜਿਆ। ਮੈਂ ਦੀਵਾ ਸਾਫ਼ ਕਰਦੀ ਆਂ।', 'Go on, Chirrea. I am going to clean the lamp.', 'glad')], d, () => { s.memo.out = 1; }); };
      }, done: (s) => !!s.memo.out && s.p.panel?.kind !== 'memory' },
  ],
});
export const return7: Record<string, SceneBuild> = { 'k-return': village('k-return', 'Karwal', 'now', 'mist', () => ({ model: 'orange-turban-elder', pace: 56 }), (k) => { K = plan(k); for (const [x, z] of [[-60, -44], [60, -44], [60, 44], [-60, 44]]) k.b.box(FIELD.x + x, FIELD.y - 2, FIELD.z + z, 9, 7, 18, { mat: 'brick', tint: '#a8674b', bevel: 0.6, solid: false }); }, (s, { k, person }) => {
  person(W.deepo, court); person(BITTU, at(...CUT[5])).view!.hidden = true; person(W.banto, at(-32, 6), 1).act('armsCrossed'); person(W.preet, at(-50, 14), 0).act('idle'); person(W.gagan, at(-48.6, 12.6), 2).act('clap'); s.folk.aunty.talk = () => [say(W.banto, 'ਦੀਪੋ ਨੇ ਅੱਜ ਬੂਹਾ ਖੁੱਲ੍ਹਾ ਰੱਖਿਆ ਏ। ਸਾਰੀ ਗਲੀ ਬਾਹਰ ਬੈਠੀ ਏ, ਵੇਖ।', 'Deepo has left her gate open this morning. Look, the whole lane is sitting outside.', 'glad')];
  s.prop('mark', scratched(k.plots, ...SCRATCH, s.chose('mark') === 'low' ? 44 : 62)); s.prop('mark2', scratched(k.plots, ...SCRATCH, 20, { scale: 0.7, tag: { lamp: '1' } }));
}) };
