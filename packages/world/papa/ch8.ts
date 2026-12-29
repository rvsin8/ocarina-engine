import { distXZ, yawTo, type Vec3 } from '@engine/core/math';
import type { SceneBuild } from '@gameplay/game';
import type { Line, Mood } from '@gameplay/interactions/dialogue';
import { Close } from '@gameplay/papa/modes';
import { Stage, chapter, opt, say, tell } from '@gameplay/papa/stage';
import { Thing } from '@gameplay/papa/things';
import { FIELD_COT, HOME, LEDGE, SCRATCHED_BRICK, type Karwal } from '../karwal/village';
import { SPARROW } from '../karwal/geo';
import { charpai } from '../karwal/props';
import { at, from, SCRATCH, scratched, village } from './common';
import { W } from './people';

const H = HOME, step = at(...H.step), COT = at(...FIELD_COT), SEAT: Vec3 = { x: COT.x + 6, y: COT.y, z: COT.z }, BITTU = { name: 'Bittu', face: 'blue-polo-elder' };
const WATER = at(-210, -96.4), EAST = at(...SPARROW[5]), WEST = at(...SPARROW[0]);
const son = (pa: string, en: string, mood: Mood = 'calm', more: Partial<Line> = {}) => say(W.son, pa, en, mood, more), papa = (pa: string, en: string, mood: Mood = 'calm', more: Partial<Line> = {}) => say(W.papa, pa, en, mood, more);
/** What he knows of the way, in the order it was taught to him. */
const CUES: { at: Vec3; r: number; id: string; pa: string; en: string }[] = [
  { at: EAST, r: 150, id: 'in', pa: 'ਚਿੜੀ। ਉਹ ਕਹਿੰਦੇ ਸਨ ਜਿੱਥੇ ਚਿੜੀ ਏ, ਉੱਥੇ ਰਾਹ ਏ।', en: 'A sparrow. He always said: where there is a sparrow, there is a way through.' },
  { at: WEST, r: 150, id: 'out', pa: 'ਬਾਹਰ। ਹੁਣ ਧੂੰਆਂ, ਤੇ ਪਾਣੀ।', en: 'Out. Now smoke on one side, and water on the other. Take the water.' },
  { at: at(-168, -88.4), r: 170, id: 'path', pa: 'ਬਨੇਰੇ ਪਿੱਛੇ ਰਹਿ ਗਏ। ਖੇਤ ਸ਼ੁਰੂ।', en: 'The rooflines are behind me. These are the fields.' },
];
const QUESTIONS: { id: string; q: [string, string]; a: (s: Stage) => Line[] }[] = [
  { id: 'gate', q: ['ਬੂਹਾ ਕਿਹਨੇ ਫੜਿਆ ਸੀ?', 'Who held the gate?'], a: (s) => [papa(s.chose('truth') === 'deepo' ? 'ਤੇਰੀ ਭੂਆ ਨੇ। ਮੈਂ ਪਹਿਲੀ ਰਾਤ ਈ ਦੱਸ ਦਿੱਤਾ ਸੀ। ਕਿਸੇ ਨੇ ਸੁਣਿਆ ਨਹੀਂ।' : 'ਤੇਰੀ ਭੂਆ ਨੇ। ਮੈਨੂੰ ਇਹ ਕਹਿਣ ਚ ਸੱਠ ਸਾਲ ਲੱਗੇ।', s.chose('truth') === 'deepo' ? 'Your aunt did. I said so that very night. Nobody was listening.' : 'Your aunt did. It has taken me nearly sixty years to say it.', 'shy'), papa({ hers: 'ਹੁਣ ਲਿਖਿਆ ਹੋਇਆ ਏ, ਉਹਦੇ ਆਪਣੇ ਹੱਥ ਨਾਲ।', his: 'ਮੈਂ ਆਪਣੇ ਤਰੀਕੇ ਨਾਲ ਲਿਖਿਆ। ਉਹਨੇ ਕਿਨਾਰੇ ਤੇ ਸੁਧਾਰ ਦਿੱਤਾ।', both: 'ਕਿਤਾਬ ਚ ਦੋਵੇਂ ਗੱਲਾਂ ਨੇ। ਤੂੰ ਪੜ੍ਹ ਕੇ ਫ਼ੈਸਲਾ ਕਰੀਂ।' }[s.chose('record')] ?? 'ਉਹਨੂੰ ਪੁੱਛੀਂ।', { hers: 'It is written down now, in her own hand.', his: 'I wrote it my way. She has corrected me in the margin.', both: 'The book has both of our stories in it. You can read them and argue with us.' }[s.chose('record')] ?? 'Ask her about it.', 'glad')] },
  { id: 'name', q: ['ਭੂਆ ਤੁਹਾਨੂੰ ਚਿੜਾ ਕਿਉਂ ਕਹਿੰਦੀ ਏ?', 'Why does she call you Chirra?'], a: (s) => [papa(s.chose('mark') === 'high' ? 'ਮੈਂ ਕੰਧਾਂ ਤੇ ਚਿੜੀਆਂ ਖੁਰਚਦਾ ਸੀ, ਇੰਨੀਆਂ ਉੱਚੀਆਂ ਕਿ ਕੋਈ ਵੇਖੇ ਨਾ। ਉਹਨੇ ਫੇਰ ਵੀ ਵੇਖ ਲਈਆਂ।' : 'ਮੈਂ ਜਿੱਥੇ ਰਾਹ ਲੱਭਦਾ, ਚਿੜੀ ਖੁਰਚ ਦਿੰਦਾ। ਨੀਵੀਂ, ਤਾਂ ਕਿ ਉਹ ਵੀ ਆ ਸਕੇ।', s.chose('mark') === 'high' ? 'I used to scratch sparrows on the walls, too high for anyone to notice. She noticed.' : 'Wherever I found a way through, I scratched a sparrow. Low down, so that she could follow.', 'glad'), son('ਤੁਸੀਂ ਮੈਨੂੰ ਕਦੇ ਦੱਸਿਆ ਨਹੀਂ।', 'You never told me that.', 'calm'), papa('ਤੂੰ ਉਹਨਾਂ ਦੇ ਮਗਰ ਤੁਰ ਕੇ ਤਾਂ ਆਇਆ ਏਂ।', 'You followed them here, did you not?', 'glad')] },
  { id: 'mela', q: ['ਬਿੱਟੂ ਅੰਕਲ ਕਹਿੰਦੇ ਤੁਸੀਂ ਪਹਿਲਵਾਨ ਸੀ।', 'Bittu Uncle says you used to wrestle.'], a: (s) => [papa(...({ won: ['ਇੱਕ ਵਾਰੀ ਜਿੱਤਿਆ। ਗਲ ਚ ਹਾਰ ਸੀ, ਤੇ ਅੱਖਾਂ ਬਿੱਟੂ ਤੇ। ਹਾਰ ਮੈਨੂੰ ਯਾਦ ਨਹੀਂ।', 'I won, once. There was a garland, and there was Bittu on the ground. I cannot remember the garland.', 'sad'], lost: ['ਸਭ ਤੋਂ ਵੱਡੀ ਕੁਸ਼ਤੀ ਹਾਰ ਗਿਆ। ਉਸ ਤੋਂ ਵੱਡੀ ਗੱਲ ਉਸੇ ਵੇਲੇ ਪਿੱਛੇ ਰਹਿ ਗਈ।', 'I lost the biggest bout of my life. And something bigger was happening right behind me.', 'sad'], helped: ['ਫ਼ਾਈਨਲ ਤਾਂ ਮੈਂ ਲੜੀ ਈ ਨਹੀਂ। ਸਭ ਤੋਂ ਚੰਗੀ ਕੁਸ਼ਤੀ ਉਹੀ ਸੀ।', 'I never fought the final. It is the best bout I ever had.', 'glad'] } as Record<string, [string, string, Mood]>)[s.chose('mela')] ?? ['ਉਹ ਬਹੁਤ ਗੱਲਾਂ ਕਰਦਾ ਏ।', 'He talks too much.', 'glad'])] },
  { id: 'fare', q: ['ਤੁਹਾਨੂੰ ਬਾਹਰ ਕਿਹਨੇ ਭੇਜਿਆ ਸੀ?', 'Who paid for you to go?'], a: (s) => [papa(...({ village: ['ਸਾਰੇ ਪਿੰਡ ਨੇ। ਦੋ ਦੋ ਰੁਪਏ। ਮੈਂ ਕਿਸੇ ਦਾ ਵੀ ਪੂਰਾ ਮੋੜਿਆ ਨਹੀਂ।', 'All of them. Two rupees at a time. I never finished paying any of it back.', 'shy'], deepo: ['ਤੇਰੀ ਭੂਆ ਦੇ ਕੰਨਾਂ ਨੇ।', 'Your aunt’s earrings.', 'sad'], lala: ['ਲਾਲੇ ਨੇ, ਤੇ ਫੇਰ ਸੱਤ ਸਾਲ ਤੇਰੇ ਬਾਬੇ ਨੇ।', 'Lala did. And then your grandfather did, for seven years.', 'sad'], land: ['ਇਸ ਖੇਤ ਨੇ। ਜਿੱਥੇ ਤੂੰ ਬੈਠਾ ਏਂ।', 'This field did. The one you are sitting in.', 'sad'] } as Record<string, [string, string, Mood]>)[s.chose('fare')] ?? ['ਘਰ ਨੇ।', 'The house did.', 'calm'])] },
  { id: 'cab', q: ['ਟੈਕਸੀ ਚਲਾਉਣੀ ਕਿਹੋ ਜਿਹੀ ਸੀ?', 'What was it like, driving a cab?'], a: (s) => [papa(s.chose('name') === 'jack' ? 'ਇੱਕ ਰਾਤ ਮੈਂ ਜੈਕ ਸੀ। ਬੁਰੀ ਰਾਤ ਸੀ।' : 'ਲੋਕ ਮੇਰਾ ਨਾਂ ਔਖਾ ਕਹਿੰਦੇ ਸਨ। ਮੈਂ ਹੌਲੀ ਹੌਲੀ ਕਹਿੰਦਾ ਸੀ।', s.chose('name') === 'jack' ? 'For one night my name was Jack. It was a bad night.' : 'People told me my name was difficult. So I said it slowly.', 'calm'), papa(s.chose('harpal') === 'room' ? 'ਹਰਪਾਲ ਅੰਕਲ? ਉਹ ਮੇਰੀ ਪਿਛਲੀ ਸੀਟ ਤੇ ਮਿਲਿਆ ਸੀ, ਟਰੰਕ ਸਣੇ।' : s.chose('harpal') === 'left' ? 'ਇੱਕ ਮੁੰਡੇ ਨੂੰ ਮੈਂ ਖਾਲੀ ਪਲਾਟ ਤੇ ਛੱਡ ਆਇਆ ਸੀ। ਹੁਣ ਵੀ ਕਦੇ ਕਦੇ ਸ਼ੀਸ਼ੇ ਚ ਦਿਸਦਾ ਏ।' : 'ਜਿਹੜਾ ਰਾਹ ਭੁੱਲਿਆ ਹੋਵੇ, ਉਹਨੂੰ ਗੁਰਦੁਆਰੇ ਛੱਡ ਆਓ। ਇੰਨਾ ਤਾਂ ਮੈਨੂੰ ਪਤਾ ਸੀ।', s.chose('harpal') === 'room' ? 'Your Harpal Uncle? I found him on my back seat, with a trunk.' : s.chose('harpal') === 'left' ? 'I left a boy at an empty lot once. Some nights I still see him in the mirror.' : 'If somebody is lost, you take them to a gurdwara. That much I knew.', s.chose('harpal') === 'left' ? 'sad' : 'glad')] },
  { id: 'why', q: ['ਤੁਸੀਂ ਮੁੜੇ ਕਿਉਂ ਨਹੀਂ?', 'Why did you never come back?'], a: (s) => [papa({ lohri: 'ਅਗਲੀ ਲੋਹੜੀ ਕਿਹਾ ਸੀ। ਫੇਰ ਅਗਲੀ। ਫੇਰ ਸ਼ਰਮ ਆਉਣ ਲੱਗ ਪਈ।', send: 'ਕਿਹਾ ਸੀ ਉਹਨੂੰ ਸੱਦਾਂਗਾ। ਨਹੀਂ ਸੱਦਿਆ। ਫੇਰ ਕਿਹੜੇ ਮੂੰਹ ਨਾਲ ਆਉਂਦਾ?', free: 'ਕਿਹਾ ਸੀ ਦੀਵਾ ਨਾ ਰੱਖੀਂ। ਡਰਦਾ ਰਿਹਾ ਕਿ ਉਹਨੇ ਮੰਨ ਲਿਆ ਹੋਊ।' }[s.chose('promise')] ?? 'ਪਹਿਲਾਂ ਕਾਗਜ਼। ਫੇਰ ਕੰਮ। ਫੇਰ ਤੂੰ।', { lohri: 'I said next Lohri. Then the next. After a while I was ashamed to pick a date.', send: 'I said I would send for her. I never did. What face would I have come home with?', free: 'I told her not to keep a lamp. I was afraid that she had listened.' }[s.chose('promise')] ?? 'First it was the papers. Then work. Then you.', 'sad'), son('ਤੇ ਹੁਣ?', 'And now?', 'calm'), papa('ਹੁਣ ਬੂਹੇ ਤੇ ਕੁੰਡਾ ਨਹੀਂ ਸੀ। ਕਦੇ ਸੀ ਈ ਨਹੀਂ।', 'It turns out the gate was never locked.', 'awe')] },
  { id: 'here', q: ['ਇਹ ਕਿਹੜੀ ਥਾਂ ਏ?', 'What is this place?'], a: () => [papa('ਮੇਰਾ ਕਮਰਾ। ਬਾਰਾਂ ਗੁਣਾ ਦਸ। ਤੂੰ ਬੂਹੇ ਚ ਖਲੋਤਾ ਏਂ।', 'My room. Twelve by ten. You are standing in the doorway.', 'glad'), son('ਖਿੜਕੀ ਕਿੱਥੇ ਏ?', 'Where is the window?', 'glad'), papa('ਉੱਥੇ, ਜਿੱਧਰੋਂ ਪਾਣੀ ਦੀ ਆਵਾਜ਼ ਆਉਂਦੀ ਏ।', 'There. Where you can hear the water.', 'calm')] },
];
const left = (s: Stage) => QUESTIONS.filter((q) => !s.has('ask:' + q.id)), asked = (s: Stage) => QUESTIONS.length - left(s).length;
/** One line for every chapter, each decided there. */
export const epilogue = (s: Stage) => {
  const T = (k: string, m: Record<string, [string, string]>, d: [string, string]) => { const v = m[s.chose(k)] ?? d; return { pa: v[0], en: v[1] }; };
  return [
    { art: 'photo-boy', ...T('gate', { knock: ['ਹੁਣ ਬੱਚੇ ਉਸ ਬੂਹੇ ਤੇ ਦੋ ਵਾਰੀ ਖੜਕਾਉਂਦੇ ਨੇ।', 'The children knock twice at that gate now. Nobody told them to.'], sweets: ['ਥੜ੍ਹੇ ਤੇ ਹੁਣ ਬੱਚੇ ਮਿਠਾਈ ਕਤਾਰ ਚ ਰੱਖਦੇ ਨੇ।', 'The children leave a row of sweets on that ledge now, for whoever comes next.'], call: ['ਗਲੀ ਚ ਹੁਣ ਕੋਈ ਵੀ ਉਹਨੂੰ ਨਾਂ ਲੈ ਕੇ ਬੁਲਾ ਲੈਂਦਾ ਏ।', 'Anyone in the lane will call her by her name now.'] }, ['ਬੱਚੇ ਹੁਣ ਕੋਈ ਬੂਹਾ ਨਹੀਂ ਛੱਡਦੇ।', 'The children do not skip a gate any more.']) },
    { art: 'sparrow', ...T('ball', { back: ['ਬਿੱਟੂ ਦੀ ਗੇਂਦ ਸਕੂਲ ਦੀ ਸ਼ੈਲਫ਼ ਤੇ ਪਈ ਏ: “ਸਭ ਤੋਂ ਵੱਡਾ ਛੱਕਾ, ੧੯੬੮”।', 'Bittu’s ball sits on a shelf at the school. The card says: biggest six, 1968.'], kept: ['ਉਹਨੇ ਗੇਂਦ ਬਿੱਟੂ ਨੂੰ ਮੋੜ ਦਿੱਤੀ। ਅਠਵੰਜਾ ਸਾਲ ਲੇਟ।', 'He gave Bittu his ball back. Fifty-eight years late.'] }, ['ਛੱਕਾ ਹਾਲੇ ਵੀ ਗਿਣਿਆ ਜਾਂਦਾ ਏ।', 'They still count that six.']) },
    { art: 'canal', ...T('record', { hers: ['ਨਹਿਰ ਦੀ ਕਹਾਣੀ ਹੁਣ ਦੀਪੋ ਸੁਣਾਉਂਦੀ ਏ। ਲੰਮੀ ਹੋ ਗਈ ਏ।', 'Deepo tells the story of the canal now. It has got longer.'], his: ['ਕਿਤਾਬ ਦੇ ਕਿਨਾਰੇ ਤੇ ਦੀਪੋ ਦੀਆਂ ਗਿਆਰਾਂ ਟਿੱਪਣੀਆਂ ਨੇ।', 'There are eleven of Deepo’s notes in the margin of that page.'], both: ['ਸਫ਼ੇ ਤੇ ਦੋ ਲਿਖਤਾਂ ਨੇ, ਇੱਕ ਦੂਜੇ ਦੇ ਵਿਚਾਲੇ।', 'There are two hands on that page, one writing between the lines of the other.'] }, ['ਬੂਹੇ ਉਹਨੇ ਫੜੇ ਸਨ।', 'She held the gates.']) },
    { art: s.chose('mela') === 'won' ? 'mala' : s.chose('mela') === 'lost' ? 'dust' : 'carried', ...T('mela', { won: ['ਬਿੱਟੂ ਦੀ ਸੋਟੀ ਤੇ ਹੁਣ ਮੇਲੇ ਵਾਲਾ ਪਿੱਤਲ ਦਾ ਤਮਗ਼ਾ ਲੱਗਾ ਏ।', 'There is a brass medal from an old mela on the handle of Bittu’s stick.'], lost: ['ਉਹ ਤੇ ਬਿੱਟੂ ਹਰ ਸਵੇਰ ਹੌਲੀ ਹੌਲੀ ਸੈਰ ਕਰਦੇ ਨੇ। ਕੋਈ ਕਿਸੇ ਨੂੰ ਨਹੀਂ ਹਰਾਉਂਦਾ।', 'He and Bittu walk every morning, slowly. Neither of them wins.'], helped: ['ਬਿੱਟੂ ਨੇ ਉਹਨੂੰ ਪਿੱਠ ਤੇ ਚੁੱਕ ਕੇ ਪੂਰੀ ਗਲੀ ਘੁਮਾਇਆ। ਕਰਜ਼ਾ ਲਹਿ ਗਿਆ।', 'Bittu carried him the whole length of the lane on his back. He says they are even now.'] }, ['ਅਖਾੜਾ ਹਾਲੇ ਵੀ ਗੋਡਿਆ ਜਾਂਦਾ ਏ।', 'Somebody still turns the earth of the akhara.']) },
    { art: 'ticket', ...T('fare', { village: ['ਗੁਰਦੁਆਰੇ ਚ ਇੱਕ ਡੱਬਾ ਏ: “ਜੀਹਨੂੰ ਕਿਰਾਇਆ ਘੱਟ ਪਵੇ”।', 'There is a box at the gurdwara now. It says: for whoever is short of the fare.'], deepo: ['ਦੀਪੋ ਦੇ ਕੰਨਾਂ ਚ ਨਵੀਆਂ ਵਾਲੀਆਂ ਨੇ। ਕਹਿੰਦੀ ਪੁਰਾਣੀਆਂ ਹਲਕੀਆਂ ਸਨ।', 'Deepo has new earrings. She says the old ones were lighter.'], lala: ['ਲਾਲੇ ਦੇ ਵਹੀ ਖਾਤੇ ਚ ਇੱਕ ਪੁਰਾਣਾ ਸਫ਼ਾ ਕੱਟਿਆ ਹੋਇਆ ਏ: “ਪੂਰਾ”।', 'In Lala’s old ledger one line is crossed through: paid in full.'], land: ['ਨੰਬਰਦਾਰ ਦੇ ਪੋਤੇ ਨੇ ਉਹ ਨੁੱਕਰ ਮੋੜ ਦਿੱਤੀ। ਬਾਰਾਂ ਗੁਣਾ ਦਸ।', 'The Nambardar’s grandson gave back the corner. Twelve by ten.'] }, ['ਹਿਸਾਬ ਬਰਾਬਰ।', 'The accounts are settled.']) },
    { art: 'river', ...T('harpal', { room: ['ਹਰਪਾਲ ਹਰ ਐਤਵਾਰ ਫੋਨ ਕਰਦਾ ਏ। ਹਾਲੇ ਵੀ ਕਿਰਾਇਆ ਦੇਣ ਨੂੰ ਕਹਿੰਦਾ ਏ।', 'Harpal telephones on Sundays. He is still offering to pay the rent.'], gurdwara: ['ਕੁਈਨਜ਼ ਦੇ ਲੰਗਰ ਚ ਇੱਕ ਬੰਦਾ ਹਰ ਨਵੇਂ ਮੁੰਡੇ ਨੂੰ ਪੁੱਛਦਾ ਏ: ਰੋਟੀ ਖਾਧੀ?', 'In a kitchen in Queens a man asks every new boy the same thing: have you eaten?'], left: ['ਉਹਨੇ ਹਰਪਾਲ ਨੂੰ ਚਿੱਠੀ ਲਿਖੀ। ਪਤਾ ਕੋਈ ਨਹੀਂ। ਫੇਰ ਵੀ ਲਿਖੀ।', 'He wrote Harpal a letter. He has no address for it. He wrote it all the same.'] }, ['ਲੌਗ ਬੁੱਕ ਹੁਣ ਪੁੱਤ ਕੋਲ ਏ।', 'The logbook belongs to his son now.']) },
    { art: 'cap', ...T('promise', { lohri: ['“ਅਗਲੀ ਲੋਹੜੀ ਘਰ,” ਉਹ ਕਹਿੰਦਾ ਏ। ਇਸ ਵਾਰੀ ਉਹ ਘਰ ਈ ਏ।', '“Home by next Lohri,” he says. This time he is already here.'], send: ['ਦੀਪੋ ਦਾ ਪਾਸਪੋਰਟ ਆ ਗਿਆ। “How do you do,” ਉਹ ਫੋਟੋ ਨੂੰ ਕਹਿੰਦੀ ਏ।', 'Deepo’s passport has come. “How do you do,” she tells the photograph.'], free: ['ਦੀਵਾ ਜਗਦਾ ਏ। ਕਿਸੇ ਨੇ ਇਜਾਜ਼ਤ ਨਹੀਂ ਮੰਗੀ।', 'The lamp is lit. Nobody asked permission.'] }, ['ਦੀਵਾ ਜਗਦਾ ਏ।', 'The lamp is lit.']) },
    { art: 'lamp', pa: asked(s) === 0 ? 'ਪੁੱਤ ਨੇ ਕੁਝ ਨਹੀਂ ਪੁੱਛਿਆ। ਉਹ ਰੋਜ਼ ਸ਼ਾਮ ਮੰਜੇ ਤੇ ਬਹਿੰਦੇ ਨੇ।' : asked(s) >= QUESTIONS.length ? 'ਪੁੱਤ ਦੇ ਸਵਾਲ ਮੁੱਕ ਗਏ। ਫੇਰ ਪਾਪਾ ਨੇ ਪੁੱਛਣੇ ਸ਼ੁਰੂ ਕੀਤੇ।' : 'ਬਾਕੀ ਸਵਾਲ ਕੱਲ੍ਹ ਲਈ ਰੱਖ ਲਏ।', en: asked(s) === 0 ? 'His son did not ask him anything. They sit on that cot every evening.' : asked(s) >= QUESTIONS.length ? 'His son ran out of questions. Then Papa began asking his.' : 'They are keeping the rest of the questions for tomorrow.' },
  ];
};
const pulse = (s: Stage) => { // Stand still, and the place tells you: water first, for the eye as well as the ear.
  const me = s.p.player.pos, d = distXZ(me, WATER), a = yawTo(me, WATER); s.p.sfx('gush', WATER, 1.6); s.p.fx('ripple', { x: me.x + Math.sin(a) * 120, y: me.y + 10, z: me.z + Math.cos(a) * 120 }, { scale: 1.2 + Math.min(1.4, 900 / d), color: '#8ad0e8' });
};
export const ch8 = chapter({
  ch: 8, pa: 'ਆਖ਼ਰੀ ਚਾਨਣ', title: 'The Last Light', when: 'The same evening. The mist has come down.',
  beats: [
    { id: 'walk', scene: 'k-last', from: from(-139, -52, [-150, -88]), goal: 'Walk out to the field, while there is still some light.', at: () => SEAT,
      on: (s) => { s.dress({ model: 'orange-turban-elder', pace: 48 }); s.folk['orange-turban-elder'].view!.hidden = true; s.folk['sis-elder'].view!.hidden = true; s.memo.w = 0; s.spot(SEAT, 'Sit down', () => { s.memo.w = 1; }, 92, () => !s.memo.w); },
      tick: (s) => {
        // One unbroken move: he sits, the view lifts over the roofs, and comes down behind his son.
        const t = s.memo.w ? s.memo.w++ : 0; if (!t) return; const p = s.p, pl = p.player, K0 = 40, K1 = 170; if (t === 1) {
          // Keep the pre-interaction mark for the last steps into the seat.
          // The save, the controls and the crane still share one fixed mark.
          Object.assign(pl.view!.ch,{cotX:pl.pos.x,cotY:pl.pos.y,cotZ:pl.pos.z,cotYaw:pl.yaw,cotTick:p.tick});
          pl.pos = { ...SEAT }; pl.script('sitCot', Math.PI * 0.6, 'scripted'); p.sfx('sit', SEAT);
        }
        if (t <= K0) p.camera.setShot({ x: SEAT.x + 120, y: SEAT.y + 60, z: SEAT.z + 170 }, { ...SEAT, y: SEAT.y + 30 }, 44, 0.08); else if (t < K1) { const u = (t - K0) / (K1 - K0), e = u * u * (3 - 2 * u), a = SEAT, b = step, lift = Math.sin(Math.PI * e) * 620 + 90, x = a.x + (b.x - a.x) * e, z = a.z + (b.z - a.z) * e; p.camera.setShot({ x: x + 130, y: lift, z: z + 190 }, { x: x + 40, y: lift * 0.35, z: z - 60 }, 50, 0.16); }
        if (t === 100) { const f = s.folk['orange-turban-elder']; f.put(SEAT, Math.PI * 0.6).act('sitCot'); f.face = Math.PI * 0.6; f.view!.hidden = false; s.dress({ model: 'son', pace: 60 }); pl.teleport({ ...step, x: step.x + 40 }, -1.57); pl.release(); } if (t > K1) { p.camera.clearShot(); s.next(); }
      }, done: () => false },
    { id: 'find', scene: 'k-last', from: from(H.step[0] + 1.2, H.step[1], H.gate), quiet: true, goal: 'Find him. He taught you how.', at: (s) => (!s.memo.met ? s.folk['sis-elder'].pos : !s.memo.in ? EAST : !s.memo.out ? WEST : SEAT),
      call: (s) => { const d = distXZ(s.p.player.pos, SEAT); s.p.sfx('whistle', s.p.player.pos); s.memo.ans = s.t + 24; s.memo.near = d < 2700 ? 1 : 0; },
      on: (s) => {
        s.dress({ model: 'son', pace: 60, hold: s.has('met-son') ? 'gateLamp' : undefined }); const f = s.folk['orange-turban-elder'], d = s.folk['sis-elder'], m = s.folk['kid-shawl']; f.put(SEAT, Math.PI * 0.6).act('sitCot'); f.face = Math.PI * 0.6; f.view!.hidden = false; d.view!.hidden = false; d.put({ ...step, x: step.x - 10, z: step.z - 6 }, 1.57).act('handsPockets'); m.put(at(-101, 27.4), 1).act('handsPockets'); if (s.has('met-son')) s.memo.met = 1;
        d.talk = () => (s.has('met-son') ? [say(W.deepo, 'ਖਲੋ ਕੇ ਸੁਣ। ਪਹਿਲਾਂ ਪਾਣੀ। ਜੇ ਲੱਗੇ ਨੇੜੇ ਏ, ਸੀਟੀ ਮਾਰ।', 'Stand still and listen. Water first. And when you think you are near, whistle.', 'calm')] : [
          say(W.deepo, 'ਤੂੰ ਉਹਦਾ ਪੁੱਤ ਏਂ। ਤੁਰਦਾ ਵੀ ਉਹਦੇ ਵਾਂਗ ਏਂ।', 'You are his son. You even walk like him.', 'awe'), son('ਸਤਿ ਸ੍ਰੀ ਅਕਾਲ, ਭੂਆ ਜੀ। ਪਾਪਾ ਕਿੱਥੇ ਨੇ?', 'Sat sri akal, Bhua ji. Where is Papa?', 'shy'), say(W.deepo, 'ਘੰਟਾ ਹੋ ਗਿਆ ਬਾਹਰ ਗਏ ਨੂੰ। ਧੁੰਦ ਉੱਤਰ ਆਈ। ਉੱਥੇ ਈ ਹੋਣਾ ਜਿੱਥੇ ਹਮੇਸ਼ਾ ਹੁੰਦਾ ਸੀ।', 'He went out an hour ago, and then the mist came down. He will be where he always used to be.', 'calm'),
          son('ਕਿੱਥੇ? ਉਹਨਾਂ ਮੈਨੂੰ ਕਦੇ ਨਹੀਂ ਦੱਸਿਆ।', 'Where? He never told me.', 'sad'), say(W.deepo, 'ਦੱਸਿਆ ਹੋਊ। ਕਹਾਣੀ ਬਣਾ ਕੇ।', 'He told you. He will have told it as a story.', 'glad'),
          tell('ਰਾਹ ਭੁੱਲ ਜਾਵੇਂ ਤਾਂ ਖਲੋ ਜਾ। ਪਹਿਲਾਂ ਪਾਣੀ ਸੁਣ। ਫੇਰ ਧੂੰਆਂ ਵੇਖ। ਫੇਰ ਬਨੇਰੇ। ਤੇ ਜਿੱਥੇ ਚਿੜੀ ਹੋਵੇ, ਉੱਥੇ ਰਾਹ ਏ।', 'When you lose your way, stand still. Listen for water. Then look for smoke. Then the rooflines. And where there is a sparrow, there is a way through.'), say(W.deepo, 'ਆਹ ਲਾਲਟੈਣ ਲੈ ਜਾ। ਢੱਕਣ ਇਹਦਾ ਉਹਦੇ ਕੋਲ ਏ।', 'Take this lantern. The cap of it is with him.', 'calm', { do: () => { s.mark('met-son'); s.memo.met = 1; s.p.player.view!.tag = { handR: 'gateLamp' }; s.p.saveQuiet?.(); } })]);
        m.talk = () => [say(W.mithi, 'ਬਾਬਾ ਜੀ ਕੰਧ ਦੇ ਵਿੱਚੋਂ ਲੰਘ ਗਏ। ਸੱਚੀਂ। ਇੱਧਰੋਂ।', 'Baba ji walked straight through the wall. Truly. Just there.', 'awe')];
      },
      tick: (s) => {
        const pl = s.p.player; s.memo.still = pl.speed < 0.3 ? (s.memo.still ?? 0) + 1 : 0; if (s.memo.met && s.memo.still > 24 && s.memo.still % 34 === 25) pulse(s); if (s.t % 170 === 60) s.p.sfx('bell', at(250, 206), 0.7, 0.7); if (s.t % 45 === 10) s.p.fx('embers', { ...at(-36, -127), y: 60 }, { scale: 2 });
        if (s.memo.ans && s.t >= s.memo.ans) { s.memo.ans = 0; if (s.memo.near) { s.p.sfx('canal.knock', SEAT, 2); s.p.fx('ring', { ...SEAT, y: 40 }, { scale: 2.4, color: '#ffd067' }); if (!s.memo.kn) { s.memo.kn = 1; s.note('Two knocks.', 'Out in the field.'); } } else if (!s.memo.no) { s.memo.no = 1; s.note('No answer yet.', 'You are still too far away.'); } }
        for (const c of CUES) if (s.memo.met && !s.memo[c.id] && s.near(c.at, c.r)) { s.memo[c.id] = 1; s.note(c.en); s.p.sfx('sparrow', c.at, 0.5); }
        if (!s.memo.end && s.near(SEAT, 150)) { s.memo.end = 1; s.memo.met = 1; s.next(); }
      }, done: () => false },
    { id: 'ask', scene: 'k-last', from: from(-207.6, -98.6, [-211.2, -100.2]), goal: 'Sit with him.', at: () => SEAT,
      on: (s) => { s.p.music?.('home');
        // The search is over. Returning to the lane should not restart it.
        s.folk['sis-elder'].talk = s.folk['kid-shawl'].talk = null;
        s.dress({ model: 'son', pace: 40, hold: 'gateLamp' }); const f = s.folk['orange-turban-elder']; f.put(SEAT, Math.PI * 0.6).act('sitCot'); f.face = Math.PI * 0.6; f.view!.hidden = false; s.folk['sis-elder'].view!.hidden = false; f.label = 'Sit with him'; const c = { x: SEAT.x + 128, y: SEAT.y + 58, z: SEAT.z + 128 };
        // Ask again after an interruption. The answer counts only when its last line closes.
        let pending: string | null = null;
        const menu = (): Line => ({ who: 'Puttar', face: 'son', mood: 'calm', pa: asked(s) ? 'ਹੋਰ?' : 'ਕੀ ਪੁੱਛਾਂ?', text: asked(s) ? 'And…' : 'All the way here you were thinking of what to ask him.', choices: [...left(s).slice(0, 4).map((q) => opt(q.q[0], q.q[1], () => { pending = q.id; }, q.a(s))), opt(asked(s) ? 'ਘਰ ਚੱਲੀਏ, ਪਾਪਾ।' : 'ਕੁਝ ਨਾ ਪੁੱਛੋ। ਬਹਿ ਜਾਓ।', asked(s) ? '“Let’s go home, Papa.”' : 'Ask nothing. Just sit', () => { s.memo.done = 1; })] });
        const loop = () => {
          if (pending) { s.mark('ask:' + pending); pending = null; s.p.saveQuiet?.(); }
          if (s.memo.done) { s.say(asked(s) ? [papa('ਉੱਠਣ ਚ ਹੱਥ ਦੇ। ਗੋਡੇ ਪਹਿਲਾਂ ਤੇਜ਼ ਹੁੰਦੇ ਸਨ।', 'Give me your hand. These knees used to be quicker.', 'glad')] : [tell('ਦੋਵੇਂ ਪਾਣੀ ਸੁਣਦੇ ਨੇ।', 'The two of you listen to the water for a while.'), papa('ਮੈਨੂੰ ਪਤਾ ਸੀ ਤੂੰ ਲੱਭ ਲਵੇਂਗਾ।', 'I knew that you would find it.', 'glad')], f, () => { s.p.camera.clearShot(); s.next(); }); return; } s.p.camera.setShot(c, { ...SEAT, y: SEAT.y + 34 }, 40, 0.1); s.say([menu()], f, loop); };
        f.talk = () => [papa('…ਕੌਣ ਏ?', '…Who is it?', 'awe'), son('ਮੈਂ ਆਂ, ਪਾਪਾ।', 'It is me, Papa.', 'glad'), papa('ਕਿਵੇਂ ਲੱਭਿਆ?', 'How did you find me?', 'awe', { focus:'together' }), son('ਪਹਿਲਾਂ ਪਾਣੀ ਸੁਣਿਆ।', 'First I listened for water.', 'glad', { focus:'together' }), papa('…ਬਹਿ ਜਾ। ਜੋ ਪੁੱਛਣਾ ਏ, ਪੁੱਛ।', '…Sit down. Ask me what you came to ask.', 'sad')]; f.after = () => { f.after = null; f.talk = null; s.remember('charpai'); s.p.camera.setShot(c, { ...SEAT, y: SEAT.y + 34 }, 40, 0.1); loop(); };
      }, done: () => false },
    { id: 'home', scene: 'k-last', from: from(-207.6, -98.6, [-160, -88]), goal: 'Walk him home. There is a light on the ledge.', at: () => step,
      on: (s) => { s.p.music?.('home');
        s.dress({ model: 'son', pace: 46, hold: 'gateLamp' }); const f = s.folk['orange-turban-elder'], d = s.folk['sis-elder']; f.view!.hidden = false; if (s.cold) f.put(SEAT, 1); f.solid = false; f.act('handsPockets'); f.face = null; d.view!.hidden = false; d.put({ ...step, x: step.x - 8, z: step.z + 26 }, 1.57).act('handsPockets'); s.props.lamp.view!.hidden = true; s.folk['kid-shawl'].put({ ...step, x: step.x + 60, z: step.z + 70 }, 2.6).act('clap');
        const more: [string, Vec3, number, string][] = [['blue-polo-elder', { ...step, x: step.x + 74, z: step.z - 50 }, -2, s.chose('mela') === 'helped' ? 'wave' : 'handsPockets'], ['aunty', { ...step, x: step.x + 98, z: step.z + 14 }, -1.5, 'clap'], ['kid-red', { ...step, x: step.x + 86, z: step.z + 52 }, -2, 'cheer']]; for (const [id, q, yaw, clip] of more) { s.folk[id].put(q, yaw).act(clip); s.folk[id].view!.hidden = false; s.folk[id].face = yaw; }
        s.memo.go = 0; s.memo.wait = 0;
      },
      tick: (s) => {
        const f = s.folk['orange-turban-elder'], me = s.p.player.pos, d = distXZ(f.pos, me); if (s.t % 16 === 4 && d > 74) f.go({ ...me }, Math.min(3.4, 1.6 + d / 160)); else if (d < 58 && f.busy) f.halt();
        const talk: [number, string, string][] = [[0.3, 'ਬਾਪੂ ਜੀ ਕਹਿੰਦੇ ਸਨ, ਪਾਣੀ ਨੂੰ ਰਾਹ ਵਿਖਾ, ਧੱਕਾ ਨਾ ਦੇ।', '“Show water the way, my father used to say. Never push it.”'], [0.62, 'ਤੂੰ ਵੀ ਚਿੜੀ ਖੁਰਚੀਂ ਕਿਤੇ। ਕਿਸੇ ਲਈ।', '“You should scratch a sparrow somewhere, too. For somebody.”']]; const u = 1 - distXZ(me, step) / 7000, i = s.memo.go; if (i < talk.length && u > talk[i][0] && d < 200) { s.memo.go++; s.note(talk[i][2]); }
        if (!s.memo.end && s.near(step, 130) && (d < 150 || s.memo.wait++ > 60)) { s.memo.end = 1; f.halt(); f.put({ ...step, x: step.x + 34, z: step.z - 34 }, -1.2); s.p.player.teleport({ ...step, x: step.x + 62, z: step.z + 4 }, -1.57); s.p.camera.setShot({ x: step.x + 210, y: 86, z: step.z + 150 }, { ...step, y: 34 }, 42, 0.12); s.say([
          say(W.deepo, 'ਆ ਗਏ ਦੋਵੇਂ।', 'There you are. Both of you.', 'glad'), tell('ਪਾਪਾ ਜੇਬ ਚੋਂ ਪਿੱਤਲ ਦਾ ਢੱਕਣ ਕੱਢਦੇ ਨੇ। ਘਸਿਆ ਹੋਇਆ, ਨਿੱਘਾ।', 'Papa takes a small brass cap out of his pocket. It is worn smooth, and warm.', { focus: 'cap', do: () => { f.view!.ch.cap=1; } }), papa('ਅੱਧਾ ਮੇਰੇ ਕੋਲ ਸੀ।', 'I have had half of it all this time.', 'shy', { focus:'together' }), say(W.deepo, 'ਮੈਨੂੰ ਪਤਾ ਏ। ਮੈਂ ਆਪ ਦਿੱਤਾ ਸੀ।', 'I know. I gave it to you.', 'glad', { focus:'together' }),
          tell('ਢੱਕਣ ਚੂੜੀ ਤੇ ਬਹਿ ਜਾਂਦਾ ਏ, ਜਿਵੇਂ ਕੱਲ੍ਹ ਖੋਲ੍ਹਿਆ ਹੋਵੇ। ਲਾਟ ਸਿੱਧੀ ਹੋ ਜਾਂਦੀ ਏ।', 'It screws on as if it had been taken off yesterday. The flame stops shaking and stands up straight.', { insert: LEDGE, do: () => { // Match cut. The son sets down the only lantern, and
            // the cap that was in Papa's palm now fits the neck.
            f.view!.ch.cap=0;
            const tag=s.p.player.view!.tag;
            if(tag) delete tag.handR;
            const lamp=s.props.lamp.view!;
            lamp.hidden=false;
            lamp.ch.steady=1;
            s.p.sfx('secret'); s.p.fx('sparkle', { ...LEDGE, y: LEDGE.y+14 }, { scale: .65 }); } }),
          ...(s.chose('mela') === 'helped' ? [say(BITTU, 'ਹੁਣ ਕੋਈ ਰੋਵੇ ਨਾ। ਮੈਂ ਪਹਿਲਾਂ ਈ ਰੋ ਚੁੱਕਾ ਹਾਂ।', 'Nobody cry now. I have done it for everyone.', 'glad')] : [say(W.banto, 'ਅੰਦਰ ਚੱਲੋ, ਸਾਗ ਠੰਢਾ ਹੁੰਦਾ ਪਿਆ ਏ।', 'Come inside. The saag is getting cold.', 'glad')]), papa('ਪੁੱਤ। …ਇਹ ਦੀਪੋ ਏ। ਬੂਹਾ ਇਹਨੇ ਫੜਿਆ ਸੀ।', 'Son. …This is Deepo. She held the gate.', 'glad')], undefined, () => { s.remember('lamp'); s.mode = new Close(epilogue(s), () => { s.mark('told'); s.p.camera.clearShot(); s.next(); }); }); }
      }, done: () => false },
  ],
});
export const last8: Record<string, SceneBuild> = { 'k-last': village('k-last', 'Karwal, night', 'now', 'last', (q) => (q.papa?.beat ? { model: 'son', pace: 60 } : { model: 'orange-turban-elder', pace: 48 }), (k: Karwal) => { const b = k.b; charpai(b,COT.x,COT.z,Math.PI*.6,COT.y,false);
  b.at(COT.x,COT.y,COT.z,Math.PI*.6,()=>{
    for (const s of [-1,1]) for(let k=-8;k<=8;k++)
      b.box(k*3.3,13.4,s*15,1.7,3.6,4.8,{mat:'cloth',tint:k%4?'#d2b992':'#aa5540',solid:false,bevel:.25});
    // Cool spill picks out the twisted jute. The field has no beacon.
    b.light(10,72,26,'#acbff8',.53,145);
  }); b.light(step.x + 33, 51, step.z - 11, '#ffb562', .66, 365, .045); for (const [x, z] of [[-60, -44], [60, -44], [60, 44], [-60, 44]]) b.box(COT.x + x, COT.y - 2, COT.z + z, 9, 7, 18, { mat: 'brick', tint: '#a8674b', bevel: 0.6, solid: false }); for (const q of [EAST, WEST]) b.light(q.x, 50, q.z, '#ffcf92', 0.8, 240); }, (s, { k, person }) => {
  person(W.papa, SEAT).view!.hidden = true; person(W.deepo, step, 1.57); person(W.mithi, at(-101, 27.4)); for (const w of [BITTU, W.banto, W.preet]) person(w, step).view!.hidden = true;
  s.prop('brick',new Thing('sparrow-mark',SCRATCHED_BRICK,Math.PI/2,{scale:.715}));
  s.prop('fire', new Thing('bonfire', at(-36, -127))); s.prop('lamp', new Thing('ledge-lamp', LEDGE)).view!.hidden = true; s.prop('mark', scratched(k.plots, ...SCRATCH, s.chose('mark') === 'low' ? 44 : 62)); s.prop('mark2', scratched(k.plots, ...SCRATCH, 20, { scale: 0.7, tag: { lamp: '1' } })); s.prop('mark3', scratched(k.plots, -105.7, 24.4, 40, { tag: { lit: '1' } }));
}, ['son', 'orange-turban-elder']) };
