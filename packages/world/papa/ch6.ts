import type { Play } from '@gameplay/context';
import type { SceneBuild } from '@gameplay/game';
import type { Line } from '@gameplay/interactions/dialogue';
import { Drive, type Fare } from '@gameplay/papa/cab';
import { Folk } from '@gameplay/papa/folk';
import { Cook, type Step } from '@gameplay/papa/modes';
import { Stage, chapter, entrances, opt, say, tell } from '@gameplay/papa/stage';
import { Taxi, Thing } from '@gameplay/papa/things';
import { C, GARAGE, QUAY, RIVER, TEA, city, cross, kerb, night, room, roomEnv, roomNav } from './city';
import { KEEPS } from './ch2';
import { W } from './people';
import { M } from '../karwal/geo';

// The meter has stopped. Turn from the next intersection to the same
// water he heard on the tape. Frame the cab wherever the player parked it.
function atTheRiver(s: Stage) {
  const { x, z } = s.props.cab.pos;
  const eye = { x: Math.min(x + 155, RIVER.x + 178), y: 112, z: z + 254 };
  s.p.camera.setShot(eye, { x: x - 86, y: 0, z: z - 12 }, 58);
}

function listenForWater(s: Stage) {
  const { z } = s.props.cab.pos;
  s.p.camera.setShot({ x: QUAY + 125, y: 135, z }, { x: QUAY - 875, y: 80, z: z + 260 }, 61);
}

const me = (pa: string, text: string, mood: Line['mood'] = 'calm', more: Partial<Line> = {}) => say(W.cab, pa, text, mood, more);
const p = (name: string, face: string) => (text: string, mood: Line['mood'] = 'calm', more: Partial<Line> = {}): Line => ({ who: name, face, text, mood, ...more });
const nurse = p('The nurse', 'fare-nurse'), suit = p('The man in the good coat', 'fare-suit'), old = p('The old man', 'fare-old'), harpal = (pa: string, en: string, mood: Line['mood'] = 'calm', more: Partial<Line> = {}): Line => ({ who: 'Harpal', face: 'fare-harpal', pa, text: en, mood, ...more }), father = p('The new father', 'fare-father');
const worn = (d: Drive) => (d.mood === 'raw' ? 'You are too tired to find the words' : undefined);
const key = (s: Stage, k: string, v: string) => () => s.choose(k, v);
const SOUND = (s: Stage) => KEEPS.find((k) => k.what === 'sound' && s.papa.album.includes(k.id)) ?? KEEPS[0];

const fares = (s: Stage): Record<number, Fare[]> => ({
  1: [
    { id: 'nurse', name: 'The nurse', from: kerb(1, 1, 'e', 0.5), to: kerb(4, 3, 'e', 0.6), place: 'under the train', pay: 9,
      board: (d) => [nurse('Sixteen hours. If I close my eyes, I am not being rude.', 'tired'), nurse('…You are new. New drivers sit up straight.', 'calm', { choices: [opt('ਅੱਜ ਪਹਿਲੀ ਰਾਤ ਏ।', '“My first night.”', key(s, 'nurse', 'talk'), [nurse('Mine was in February. I cried in a linen closet. Then I had soup. The soup helped.', 'glad')]), opt('ਚੁੱਪ ਰਹੋ, ਹੌਲੀ ਚਲਾਓ', 'Say nothing. Drive softly', key(s, 'nurse', 'quiet'), [tell('ਤੂੰ ਰੇਡੀਓ ਬੰਦ ਕਰ ਦਿੰਦਾ ਏਂ।', 'You turn the radio off.')])] })],
      barks: () => [{ at: 0.2, pa: 'ਹਰ ਗਲੀ ਤੇ ਨੰਬਰ ਏ। ਨਾਂ ਕਿਸੇ ਦਾ ਨਹੀਂ।', en: 'Every lane here has a number. None of them has a name.' }, { at: 0.55, pa: 'ਸੌਂ ਗਈ।', en: 'She is asleep.' }, { at: 0.8, pa: 'ਬੇਬੇ ਵੀ ਏਸ ਤਰ੍ਹਾਂ ਸੌਂਦੀ ਸੀ, ਆਟਾ ਹੱਥਾਂ ਤੇ।', en: 'Bebe used to fall asleep like that, with flour on her hands.' }],
      alight: (d) => [nurse(d.rough > 2 ? 'Well. I am awake now.' : 'I slept. I never sleep in cabs.', d.rough > 2 ? 'stern' : 'glad', { do: () => { d.tip += d.rough > 2 ? 0 : 4; } }), nurse('Eat something hot. That is a medical opinion.', 'glad')] },
    { id: 'suit', name: 'The man in the good coat', from: kerb(5, 4, 'e', -0.4), to: kerb(2, 5, 'e', 0.4), place: 'the tall building', pay: 12,
      board: (d) => [suit('Quickly, please. What do they call you, driver?', 'stern', { choices: [opt('ਆਪਣਾ ਪੂਰਾ ਨਾਂ ਦੱਸੋ', 'Say your whole name, slowly', key(s, 'name', 'own'), [suit('That is a lot of name for one cab.', 'calm'), me('ਥੋੜ੍ਹੀ ਥਾਂ ਚ ਵੀ ਆ ਜਾਂਦਾ ਏ।', 'It fits.', 'glad')], worn(d)), opt('ਜੋ ਮਰਜ਼ੀ', 'Let him choose one', key(s, 'name', 'jack'), [suit('Jack, then. Everyone can say Jack.', 'glad'), me('…ਜੈਕ।', '…Jack.', 'shy')])] })],
      barks: () => [{ at: 0.25, pa: '', en: '“You people drive all night. I admire that.”' }, { at: 0.6, pa: 'ਬਾਪੂ ਨੇ ਮੇਰਾ ਨਾਂ ਸੋਚਣ ਚ ਗਿਆਰਾਂ ਦਿਨ ਲਾਏ ਸੀ।', en: 'Bapu took eleven days to choose my name.' }],
      alight: (d) => [suit(s.chose('name') === 'jack' ? 'Good night, Jack.' : 'Good night. I will not try to say it.', 'calm', { do: () => { d.tip += d.rough > 3 ? -2 : 2; } })] },
  ],
  2: [
    { id: 'old', name: 'The old man', from: kerb(2, 0, 'e', 0.4), to: kerb(5, 5, 'e', -0.5), place: 'his daughter’s door', pay: 14,
      board: () => [old('Please. My daughter wrote it here. I cannot read this alphabet.', 'shy'), tell('ਕਾਗਜ਼ ਤੇ ਪਤਾ ਏ, ਤੇ ਹੇਠਾਂ: “ਪਾਪਾ, ਜੇ ਗੁਆਚ ਜਾਓ ਤਾਂ ਇਹ ਕਿਸੇ ਨੂੰ ਵਿਖਾ ਦੇਣਾ।”', 'The paper has an address, and underneath: “Papa, if you get lost, show this to somebody.”')],
      barks: () => [{ at: 0.2, pa: '', en: '“Eleven years. She was this high.”' }, { at: 0.5, pa: 'ਗਿਆਰਾਂ ਸਾਲ। ਮੈਨੂੰ ਤਿੰਨ ਹੋਏ ਨੇ।', en: 'Eleven years. For me it is only three.' }, { at: 0.8, pa: '', en: '“What if she does not know me?”' }],
      alight: (d) => [old('I have only this money. It is from home. It is good money, at home.', 'shy', { choices: [opt('ਰੱਖ ਲਓ। ਧੀ ਨੂੰ ਦੇਣਾ।', 'Close his hand around it', () => { s.choose('old', 'free'); d.tip = 0; }, [old('Then take this. I baked them for the aeroplane.', 'glad'), tell('ਬੂਹਾ ਖੁੱਲ੍ਹਦਾ ਏ। ਧੀ ਪਛਾਣ ਲੈਂਦੀ ਏ, ਇੱਕ ਪਲ ਵੀ ਨਹੀਂ ਲੱਗਦਾ।', 'The door opens. She knows him. It does not take her even a moment.')], worn(d)), opt('ਮੀਟਰ ਤਾਂ ਮੀਟਰ ਏ।', 'The meter is the meter', () => { s.choose('old', 'paid'); d.tip = 3; }, [old('Yes. Yes, of course. Three dollars I have. The rest she will bring down.', 'shy'), tell('ਬੂਹਾ ਖੁੱਲ੍ਹਦਾ ਏ। ਤੂੰ ਧੀ ਦੇ ਉੱਤਰਨ ਤੋਂ ਪਹਿਲਾਂ ਤੁਰ ਪੈਂਦਾ ਏਂ।', 'The door opens. You have driven off before she comes down.')])] })] },
    { id: 'harpal', name: 'A boy with a tin trunk', from: kerb(3, 4, 'n', 0.5), to: kerb(1, 2, 'n', 0.5), place: 'a number on a scrap of paper', pay: 0,
      board: () => [harpal('ਭਾਜੀ! ਵਾਹਿਗੁਰੂ, ਪੱਗ ਵੇਖ ਕੇ ਸਾਹ ਆਇਆ। ਇਹ ਪਤਾ ਕਿੱਥੇ ਏ?', 'Bhaji! Waheguru, I saw your turban and I could breathe again. Where is this address?', 'awe'), me('ਕਦੋਂ ਆਇਆਂ?', 'When did you land?', 'calm'), harpal('ਅੱਜ। ਕਾਲਜ ਕਹਿੰਦੇ ਸੀ ਏਜੰਟ ਨੇ ਕਰਾ ਦਿੱਤਾ ਏ।', 'Today. The agent said the college was all arranged.', 'glad')],
      barks: () => [{ at: 0.25, pa: 'ਭਾਜੀ, ਏਥੇ ਤਾਰੇ ਕਿਉਂ ਨਹੀਂ?', en: '“Bhaji, why are there no stars here?”' }, { at: 0.6, pa: 'ਏਜੰਟ। ਮੈਨੂੰ ਪਤਾ ਏ ਅੱਗੇ ਕੀ ਏ।', en: 'An agent. I know what will be standing at that number.' }],
      alight: (d) => [tell('ਇੱਥੇ ਕੋਈ ਕਾਲਜ ਨਹੀਂ। ਇੱਕ ਖਾਲੀ ਪਲਾਟ, ਤੇ ਉਹਦੇ ਚ ਇੱਕ ਮੰਜੇ ਦਾ ਢਾਂਚਾ।', 'There is no college here. An empty lot, with a bed frame lying in it.'), harpal('…ਗ਼ਲਤ ਨੰਬਰ ਹੋਣਾ।', '…It must be the wrong number.', 'shy', { choices: [opt('ਮੇਰੇ ਕਮਰੇ ਚ ਥਾਂ ਏ।', '“There is room on my floor.”', () => { d.onDrop = key(s, 'harpal', 'room'); }, [harpal('ਮੈਂ ਕਿਰਾਇਆ ਦਿਆਂਗਾ। ਜਦੋਂ ਹੋਇਆ।', 'I will pay rent. When I have some.', 'glad')]), opt('ਗੁਰਦੁਆਰੇ ਛੱਡ ਆਓ', 'Drive him to the gurdwara in Queens', () => { d.onDrop = () => { s.choose('harpal', 'gurdwara'); d.tire(0.12); }; }, [me('ਉੱਥੇ ਰੋਟੀ ਮਿਲੂ, ਤੇ ਕੋਈ ਪੁੱਛੂ ਨਹੀਂ ਕਿਉਂ।', 'They will feed you there, and nobody will ask you why.', 'calm'), harpal('ਤੁਸੀਂ ਆਓਗੇ ਮਿਲਣ?', 'Will you come and see me?', 'shy')]), opt('ਪੰਜ ਡਾਲਰ ਦੇ ਕੇ ਤੁਰ ਜਾਓ', 'Give him five dollars and go', () => { d.onDrop = () => { s.choose('harpal', 'left'); s.add('cash', -5); }; }, [harpal('ਮਿਹਰਬਾਨੀ, ਭਾਜੀ।', 'Thank you, Bhaji.', 'sad'), tell('ਸ਼ੀਸ਼ੇ ਚ ਉਹ ਟਰੰਕ ਤੇ ਬੈਠਾ ਦਿਸਦਾ ਰਿਹਾ।', 'For a long way you can see him in the mirror, sitting on the trunk.')])] })] },
  ],
  3: [
    { id: 'father', name: 'The new father', from: kerb(1, 1, 'e', 0.5), to: kerb(4, 5, 'e', 0.5), place: 'home, slowly', pay: 11,
      board: () => [father('Can you go slowly? She is one day old. I do not know how to hold her in a car.', 'awe'), tell('ਜੇਬ ਚ ਇੱਕ ਤਾਰ ਏ। ਨੌਂ ਦਿਨ ਪੁਰਾਣੀ। ਤੂੰ ਅੱਜ ਪੜ੍ਹੀ।', 'There is a telegram in your pocket. It is nine days old. You read it tonight.')],
      barks: () => [{ at: 0.15, pa: 'ਬਾਪੂ ਪੂਰੇ ਹੋ ਗਏ। ਦੋ ਤਰੀਕ। ਪਾਣੀ ਦੀ ਵਾਰੀ ਸੀ।', en: 'BAPU GONE ON THE SECOND. IT WAS HIS TURN FOR THE WATER.' }, { at: 0.42, pa: '', en: '“She has my father’s ears. Is that possible?”' }, { at: 0.66, pa: 'ਹਾਂ। ਹੋ ਸਕਦਾ ਏ।', en: 'Yes. It is possible.' }, { at: 0.86, pa: '', en: '“Are you all right, driver?”' }],
      alight: (d) => [father('What do I owe you?', 'calm', { choices: [opt('ਕੁਝ ਨਹੀਂ। ਅੱਜ ਲੋਹੜੀ ਏ।', '“Nothing. Tonight is Lohri.”', () => { s.choose('baby', 'free'); d.tip = 0; }, [me('ਸਾਡੇ ਪਿੰਡ ਨਵੇਂ ਬੱਚੇ ਦੀ ਲੋਹੜੀ ਵੰਡਦੇ ਨੇ।', 'In my village, when there is a new child, the whole lane gets sweets.', 'glad'), father('Then she has had her first one.', 'awe')]), opt('ਮੀਟਰ ਦੱਸ ਦਿਓ', 'Read him the meter', () => { s.choose('baby', 'paid'); }, [father('Keep the change. I hope your night gets better.', 'glad')])] })] },
    { id: 'river', name: 'No one', from: kerb(3, 5, 'n', -0.5), to: RIVER, place: 'the river', pay: 0,
      board: () => [tell('ਕੋਈ ਸਵਾਰੀ ਨਹੀਂ। ਤੂੰ ਮੀਟਰ ਬੰਦ ਕਰ ਦਿੰਦਾ ਏਂ।', 'Nobody is there. You turn the meter off.'), me('ਪਾਣੀ ਕਿੱਧਰ ਏ ਏਸ ਸ਼ਹਿਰ ਚ?', 'Which way is the water, in this city?', 'sad')],
      barks: () => [{ at: 0.2, pa: 'ਕਾਗਜ਼ ਬਣਨ ਤੱਕ ਬਾਹਰ ਗਿਆ ਤਾਂ ਮੁੜ ਨਹੀਂ ਆ ਸਕਦਾ। ਵਕੀਲ ਕਹਿੰਦਾ ਅਗਲੇ ਸਾਲ।', en: 'If I leave before the papers come, I cannot come back. Next year, the lawyer says.' }, { at: 0.55, pa: 'ਵਕੀਲ ਪਿਛਲੇ ਸਾਲ ਵੀ ਇਹੀ ਕਹਿੰਦਾ ਸੀ।', en: 'The lawyer said that last year too.' }],
      alight: () => { const k = SOUND(s); return [tell('ਤੂੰ ਦਰਿਆ ਕੋਲ ਗੱਡੀ ਰੋਕ ਕੇ ਪੁਰਾਣੀ ਟੇਪ ਲਾਉਂਦਾ ਏਂ।', `You park by the river and play an old tape. ${k.label}. You were eleven.`, { focus: 'shore', do: () => { atTheRiver(s); s.p.sfx(k.source, s.p.player.pos, 1.4); s.p.sfx('tape'); } }), me('ਪਹਿਲਾਂ ਪਾਣੀ ਦੀ ਆਵਾਜ਼ ਸੁਣ।', 'First, listen for water.', 'sad', { do: () => listenForWater(s) }), tell('ਤੂੰ ਦਿਨ ਚੜ੍ਹਨ ਤੱਕ ਉੱਥੇ ਈ ਰਿਹਾ। ਲੌਗ ਬੁੱਕ ਚ ਸਿਰਫ਼ ਇੰਨਾ ਲਿਖਿਆ: “ਮੀਟਰ ਬੰਦ।”', 'You stayed until it was light. In the logbook you wrote only: “Meter off.”', { focus: 'dawn', do: () => s.remember('river') })]; } },
  ],
});
const shift = (n: number, goal: string, when: string) => ({
  id: 'shift' + n, scene: 'k-cab', from: [GARAGE.x, GARAGE.z, 0] as [number, number, number], goal, at: () => null, quiet: true,
  enter: (s: Stage) => {
    s.set('fare', 0);
    s.set('cash', 0);
    s.set('shiftHour', 19);
    if (n > 1) s.set('tired', Math.max(0, s.num('tired')));
  },
  on: (s: Stage) => {
    const list = fares(s)[n];
    // Old checkpoints could be written between paying the last fare and entering the room.
    if (s.num('fare') === list.length) { s.next(); return; }
    const c = s.props.cab as Taxi;
    c.pos = { ...GARAGE };
    c.prevPos = { ...GARAGE };
    c.yaw = c.prevYaw = c.slip = Math.PI;
    s.mode = new Drive(s, c, list, TEA, { from: 19, hours: 9 }, () => s.next());
    s.note(when, n === 1 ? 'Push forward to drive, pull back to brake.' : 'Forward to drive, back to brake.');
  },
  done: () => false,
});
const LEASE = 6;
/** What a man does with the money at the end of a shift. */
const envelope = (s: Stage, n: number): Line[] => {
  const cash = Math.max(0, Math.round(s.num('cash')) - LEASE);
  const send = (v: number) => () => {
    s.set('sent' + n, v);
    s.set('sent', s.num('sent1') + s.num('sent2'));
    s.set('kept' + n, cash - v);
    s.mark('env' + n);
    s.p.sfx('coin');
    s.p.saveQuiet?.();
  };
  if (!cash) return [tell('ਗੈਰਾਜ ਨੇ ਛੇ ਡਾਲਰ ਕੱਟ ਲਏ। ਲਿਫ਼ਾਫ਼ੇ ਲਈ ਕੁਝ ਨਹੀਂ ਬਚਿਆ।', 'The garage takes its six dollars. There is nothing left for the envelope tonight.', { do: send(0) }), me('“ਕੰਮ ਥੋੜ੍ਹਾ ਢਿੱਲਾ ਏ,” ਤੂੰ ਲਿਖਦਾ ਏਂ।', '“Business is a little slow,” you write.', 'shy')]; return [
  tell(`ਗੈਰਾਜ ਨੇ ਛੇ ਡਾਲਰ ਕੱਟ ਲਏ। ਬਚੇ ${cash}।`, `The garage takes six dollars for the cab. That leaves ${cash}.`), { text: 'The envelope for home is on the table.', pa: 'ਘਰ ਵਾਲਾ ਲਿਫ਼ਾਫ਼ਾ ਮੇਜ਼ ਤੇ ਪਿਆ ਏ।', choices: [opt('ਸਾਰੇ ਭੇਜੋ', `Send all ${cash}, and eat at the gurdwara`, send(cash)), opt('ਅੱਧੇ', `Send ${Math.floor(cash / 2)}`, send(Math.floor(cash / 2))), opt('ਇਸ ਹਫ਼ਤੇ ਨਹੀਂ', 'Nothing this week. Write that business is slow', send(0))] }]; };
const PROMISE: Record<string, [string, string]> = { lohri: ['ਲੋਹੜੀ ਤੇ ਆਵੇਂਗਾ ਨਾ? ਮੈਂ ਗਿਣਦੀ ਪਈ ਆਂ।', 'You are coming for Lohri? I have been counting.'], send: ['ਮੈਂ ਕਦੋਂ ਆਵਾਂ? ਮੈਂ ਅੰਗਰੇਜ਼ੀ ਸਿੱਖਦੀ ਪਈ ਆਂ। “How do you do.”', 'When do I come? I am learning English. “How do you do.”'], free: ['ਦੀਵਾ ਮੈਂ ਫੇਰ ਵੀ ਰੱਖਿਆ। ਤੂੰ ਪੁੱਛਿਆ ਨਹੀਂ, ਪਰ ਦੱਸਦੀ ਆਂ।', 'I put the lamp out all the same. You did not ask, but I am telling you.'] };
const deepo = (pa: string, en: string, mood: Line['mood'] = 'calm', more: Partial<Line> = {}) => say(W.girl, pa, en, mood, { ...more });

export const RECIPE: Step[] = [
  { need: ['sarson', 'palak', 'bathu'], pa: '“ਸਾਗ ਤਿੰਨ ਹੁੰਦੇ ਨੇ। ਸਰ੍ਹੋਂ, ਪਾਲਕ, ਤੇ ਤੀਜਾ ਜਿਹੜਾ ਨਹਿਰ ਕੰਢੇ ਆਪੇ ਉੱਗਦਾ ■■■”', en: '“It takes three greens. Mustard, spinach, and the third one, which nobody plants and which ■■■ by the canal.”', after: { pa: '“ਧੋ ਲਈਂ। ਤਿੰਨ ਵਾਰੀ। ਤੂੰ ਇੱਕ ਵਾਰੀ ਧੋਣੀ ਏ, ਮੈਨੂੰ ਪਤਾ ਏ।”', en: '“Wash them three times. You will wash them once. I know you.”' }, wrong: { '*': ['Not yet. She starts with what is green.', 'ਹਾਲੇ ਨਹੀਂ। ਪਹਿਲਾਂ ਸਾਗ।'] }, stir: false },
  { need: ['adrak', 'lasan', 'mirch'], pa: '“ਫੇਰ ਅਦਰਕ, ਲਸਣ, ਤੇ ਉਹ ਜਿਹੜੀ ਤੈਨੂੰ ■■■ ਰੁਆ ਗਈ ਸੀ।”', en: '“Then ginger, garlic, and the one that once made you ■■■ in front of your uncle.”', after: { pa: '“ਹੁਣ ਬਹਿ ਜਾ। ਸਾਗ ਨੂੰ ਜਲਦੀ ਨਹੀਂ ਹੁੰਦੀ।”', en: '“Now sit down. Greens are never in a hurry.” Stir.' }, wrong: { atta: ['Wheat flour is for roti. It would turn to paste.', 'ਕਣਕ ਦਾ ਆਟਾ ਰੋਟੀ ਲਈ ਏ। ਲੇਵੀ ਬਣ ਜੂ।'], '*': ['That comes later. First, the things that bite.', 'ਉਹ ਬਾਅਦ ਚ। ਪਹਿਲਾਂ ਤਿੱਖੀਆਂ।'] } },
  { need: ['makki'], pa: '“ਘੋਟ, ਜਦੋਂ ਤੱਕ ਬਾਂਹ ਨਾ ਪੁੱਛੇ ਕਿਉਂ। ਫੇਰ ਪੀਲਾ ਆਟਾ, ਮੁੱਠ ਕੁ, ■■■ ਬੰਨ੍ਹਣ ਲਈ।”', en: '“Mash until your arm asks you why. Then a fist of the yellow flour, to hold it ■■■.”', after: { pa: '“ਘੋਟ। ਹੋਰ। ਹੋਰ।”', en: '“Mash. More. More than that.”' }, wrong: { atta: ['The yellow one. This is white.', 'ਪੀਲਾ ਆਟਾ। ਇਹ ਚਿੱਟਾ ਏ।'], '*': ['Hold it together first.', 'ਪਹਿਲਾਂ ਬੰਨ੍ਹ ਤਾਂ ਲੈ।'] } },
  { need: ['ganda', 'ghio'], pa: '“ਤੜਕਾ: ਗੰਢਾ, ਤੇ ■■■। ਕਿੰਨਾ, ਇਹ ਆਪਣੀ ਚਾਚੀ ਨੂੰ ਨਾ ਦੱਸੀਂ।”', en: '“For the tarka, onion, and ■■■. How much of it, you must never tell your aunt.”', after: { pa: '“ਜਦੋਂ ਗੁਆਂਢੀ ਬੂਹਾ ਖੜਕਾਵੇ, ਤਿਆਰ ਏ।”', en: '“When a neighbour knocks to ask what that is, it is ready.”' }, wrong: { '*': ['A tarka starts in something hot and golden.', 'ਤੜਕਾ ਤਾਂ ਤੱਤੇ ਤੇ ਸੁਨਹਿਰੀ ਚ ਲੱਗਦਾ ਏ।'] } },
  { need: ['loon'], pa: '“ਤੇ ਉਹ, ਜਿਹੜਾ ਮੈਂ ਹਰ ਵਾਰੀ ਲਿਖਣਾ ਭੁੱਲ ਜਾਂਦੀ ਆਂ। ਚੱਖ ਕੇ ਵੇਖ।”', en: '“And the thing I always forget to write down. Taste it. You will know.”', after: { pa: '“ਬੱਸ। ਹੁਣ ਕਿਸੇ ਨਾਲ ਬਹਿ ਕੇ ਖਾਈਂ।”', en: '“There. Now eat it with somebody.”' }, wrong: { '*': ['It tastes of nothing at all. What is missing?', 'ਕੋਈ ਸਵਾਦ ਈ ਨਹੀਂ। ਕੀ ਰਹਿ ਗਿਆ?'] }, stir: false },
];
export const SHELF = [['sarson', 'Mustard greens', 'ਸਰ੍ਹੋਂ'], ['atta', 'Wheat flour', 'ਆਟਾ'], ['palak', 'Spinach', 'ਪਾਲਕ'], ['ghio', 'Ghee', 'ਘਿਓ'], ['bathu', 'Lamb’s quarters, from the vacant lot', 'ਬਾਥੂ'], ['adrak', 'Ginger', 'ਅਦਰਕ'], ['makki', 'Maize flour', 'ਮੱਕੀ ਦਾ ਆਟਾ'], ['lasan', 'Garlic', 'ਲਸਣ'], ['khand', 'Sugar', 'ਖੰਡ'], ['mirch', 'Green chilli', 'ਹਰੀ ਮਿਰਚ'], ['ganda', 'Onion', 'ਗੰਢਾ'], ['loon', 'Salt', 'ਲੂਣ']].map(([id, en, pa]) => ({ id, en, pa }));
/** Keep the shot on Papa while Deepo is on the line, including the replies to each choice. */
const onPhone = (lines:Line[]):Line[] => lines.map(line=>({
  ...line,focus:'phone',
  choices:line.choices?.map(choice=>({...choice,to:choice.to && onPhone(choice.to)})),
}));
const TABLE = { x: 4, y: 0, z: 46 }, PHONE = { x: 116, y: 0, z: 0 }, STOVE = { x: 104, y: 0, z: -62 }, BED = { x: -52, y: 0, z: -40 };
const sleep = (s: Stage, n: number) => s.spot(BED, 'Sleep', () => { s.set('tired', Math.max(0, s.num('tired') - (s.num('kept' + n) > 0 ? 0.6 : 0.45))); s.next(); }, 62, () => s.has('env' + n));
const money = (s: Stage, n: number) => {
  // An older build saved the sums before marking the envelope closed, even on a zero-dollar night.
  if (Object.hasOwn(s.papa.n, 'sent' + n) && Object.hasOwn(s.papa.n, 'kept' + n)) s.mark('env' + n);
  s.spot(TABLE, 'The envelope', () => s.say(envelope(s, n)), 60, () => !s.has('env' + n));
};
const logCall = (s: Stage) => {
  s.set('calls', Number(s.has('call1')) + Number(!!s.chose('call')));
  s.p.saveQuiet?.();
};

export const ch6 = chapter({
  ch: 6, pa: 'ਸਮੁੰਦਰੋਂ ਪਾਰ', title: 'Across the Ocean', when: 'New York. The first winter, and the ones after it.',
  beats: [
    shift(1, 'Pick up whoever has a hand out. Drive so they can sleep.', 'The first winter'),
    { id: 'room1', scene: 'k-room', from: [30, 80, Math.PI], goal: (s) => (!s.has('env1') ? 'Count the night’s money at the table.' : s.has('call1') ? 'Sleep before the next shift.' : 'Call home, or sleep.'), at: (s) => (!s.has('env1') ? TABLE : !s.has('call1') ? PHONE : BED),
      on: (s) => { money(s, 1); sleep(s, 1); s.spot(PHONE, 'Call home. Three dollars', () => { s.p.sfx('ring'); s.say(onPhone([tell('ਤਲੀਬਪੁਰ ਦੇ ਡਾਕਖਾਨੇ ਚ ਘੰਟੀ। ਕੋਈ ਦੌੜਦਾ ਹੋਇਆ ਕਰਵਾਲ ਜਾਂਦਾ ਏ। ਗਿਆਰਾਂ ਮਿੰਟ।', 'It rings in the post office at Talibpur. Somebody runs to Karwal. Eleven minutes.'), deepo('ਚਿੜਿਆ? ਉੱਥੇ ਦਿਨ ਏ ਕਿ ਰਾਤ?', 'Chirrea? Is it day there, or night?', 'awe'), me('ਰਾਤ। ਤੇ ਉੱਥੇ?', 'Night. And there?', 'glad'), deepo('ਦਿਨ। ਮੈਂ ਤੇਰੇ ਤੋਂ ਅੱਗੇ ਆਂ।', 'Day. I am ahead of you.', 'glad'), deepo(...(PROMISE[s.chose('promise')] ?? PROMISE.free), 'shy'), me('ਲਾਈਨ ਕੱਟਣ ਲੱਗੀ ਏ…', 'The line is going…', 'sad')]), undefined, () => { s.mark('call1'); logCall(s); }); }, 60, () => s.has('env1') && !s.has('call1')); }, done: () => false },
    shift(2, 'Two more fares, and the wheel is getting heavy. There is a tea cart on the middle avenue.', 'The third winter'),
    { id: 'room2', scene: 'k-room', from: [30, 80, Math.PI], goal: (s) => (!s.has('env2') ? 'Count the night’s money at the table.' : s.chose('call') ? 'Sleep before the next shift.' : 'Answer the phone.'), at: (s) => (!s.has('env2') ? TABLE : !s.chose('call') ? PHONE : BED),
      on: (s) => { money(s, 2); s.spot(BED, 'Sleep', () => { s.set('tired', Math.max(0, s.num('tired') - (s.num('kept2') > 0 ? 0.55 : 0.4))); s.next(); }, 62, () => !!s.chose('call')); if (s.chose('harpal') === 'room') guest(s);
        s.spot(PHONE, 'Answer it', () => { s.say(onPhone([deepo('ਬਾਪੂ ਜੀ ਖੰਘਦੇ ਨੇ। ਕਹਿੰਦੇ ਧੁੰਦ ਨਾਲ ਏ। ਮੈਨੂੰ ਨਹੀਂ ਲੱਗਦਾ ਧੁੰਦ ਨਾਲ ਏ।', 'Bapu ji is coughing. He says it is the fog. I do not think it is the fog.', 'sad'), deepo('ਤੂੰ ਆ ਜਾ। ਥੋੜ੍ਹੇ ਦਿਨ।', 'Come home. Only for a few days.', 'sad'), tell('ਕਾਗਜ਼ ਵਕੀਲ ਕੋਲ ਨੇ। ਗਿਆ, ਤਾਂ ਮੁੜਨਾ ਨਹੀਂ ਹੋਣਾ। ਤੇ ਮਹੀਨੇ ਦੇ ਪੈਸੇ ਵੀ ਨਹੀਂ।', 'Your papers are with the lawyer. If you go, they will not let you back in. And then there is no money every month.'),
          { who: 'Papa', face: 'papa-cab', mood: 'shy' as const, pa: 'ਦੀਪੋ, ਮੈਂ…', text: 'Deepo, I…', choices: [opt('ਸੱਚ ਦੱਸੋ', 'Tell her about the papers', () => s.choose('call', 'truth'), [deepo('…ਤੂੰ ਪਹਿਲਾਂ ਕਿਉਂ ਨਹੀਂ ਦੱਸਿਆ? ਅਸੀਂ ਸੋਚਿਆ ਤੇਰਾ ਜੀ ਲੱਗ ਗਿਆ।', '…Why did you not say so before? We thought you had got to like it there.', 'sad')], s.num('tired') > 0.82 ? 'You are too tired to find the words' : undefined), opt('ਅਗਲੇ ਸਾਲ, ਪੱਕਾ', '“Next year. For certain.”', () => s.choose('call', 'nextyear'), [deepo('ਪਿਛਲੇ ਸਾਲ ਵੀ “ਅਗਲੇ ਸਾਲ” ਸੀ।', 'Last year it was “next year” too.', 'sad')]), opt('ਪੈਸੇ ਮਿਲ ਗਏ ਸੀ?', '“Did the money reach you?”', () => s.choose('call', 'money'), [deepo('ਮਿਲ ਗਏ। …ਪੈਸਿਆਂ ਤੋਂ ਨਹੀਂ ਪੁੱਛਿਆ ਸੀ ਮੈਂ।', 'It did. …I was not asking about the money.', 'sad')])] }]), undefined, () => logCall(s)); }, 60, () => s.has('env2') && !s.chose('call')); if (s.has('env2') && !s.chose('call')) s.p.sfx('ring'); },
      tick: (s) => { if (s.has('env2') && !s.chose('call') && s.t % 70 === 0) s.p.sfx('ring', PHONE, 1); }, done: () => false },
    shift(3, 'Lohri night. There is a telegram in your pocket.', 'The fifth winter. Lohri'),
    { id: 'saag', scene: 'k-room', from: [30, 80, Math.PI], goal: (s) => (s.papa.album.includes('saag') ? 'Write it down.' : 'Bebe’s letter got wet in the post. Cook what is left of it.'), at: (s) => (s.papa.album.includes('saag') ? TABLE : STOVE),
      on: (s) => {
        if (s.chose('harpal') === 'room') guest(s); s.spot(STOVE, 'Cook', () => { const pl = s.p.player; pl.pos = { ...STOVE }; pl.yaw = Math.PI; s.mode = new Cook(s, SHELF, RECIPE, (miss) => { s.set('miss', miss); s.remember('saag'); s.p.saveQuiet?.(); s.say(s.chose('harpal') === 'room' ? [harpal('ਭਾਜੀ… ਇਹ ਤਾਂ ਮੇਰੀ ਮਾਂ ਵਾਲਾ ਏ।', 'Bhaji… this is my mother’s.', 'awe'), me('ਸਭ ਦੀ ਮਾਂ ਵਾਲਾ ਏ।', 'It is everybody’s mother’s.', 'glad')] : [tell('ਕੋਈ ਬੂਹਾ ਖੜਕਾਉਂਦਾ ਏ। ਉੱਪਰਲੀ ਗੁਆਂਢਣ ਏ, ਕੌਲੀ ਲੈ ਕੇ।', 'Somebody knocks. It is the woman from upstairs. She has brought her own bowl.'), me('ਆਓ। ਬਹੁਤ ਏ।', 'Come in. There is plenty.', 'glad')]); }); }, 66, () => !s.papa.album.includes('saag'));
        s.spot(TABLE, 'The logbook', () => s.say([tell('ਲੌਗ ਬੁੱਕ ਚ ਸਵਾਰੀਆਂ, ਮੀਲ, ਪੈਸੇ। ਅੱਜ ਤੂੰ ਪਿਛਲੇ ਪਾਸੇ ਲਿਖਦਾ ਏਂ।', 'The logbook is for fares, miles, money. Tonight you turn it over and write from the back.', { focus:'desk' }), me('“ਅੱਜ ਬਾਪੂ ਜੀ ਦਾ ਸਾਗ ਬਣਾਇਆ। ਲੂਣ ਠੀਕ ਸੀ।”', '“Made Bapu ji’s saag tonight. The salt was right.”', 'sad'), tell('ਬਾਕੀ ਗੱਲਾਂ ਤੂੰ ਕਿਸੇ ਨੂੰ ਨਹੀਂ ਦੱਸੀਆਂ। ਪਰ ਲਿਖੀਆਂ ਸਾਰੀਆਂ।', 'The rest of it you never told anyone. But you wrote all of it down.')], undefined, () => { s.remember('logbook'); s.memo.out = 1; }), 60, () => s.papa.album.includes('saag') && !s.memo.out);
      }, done: (s) => !!s.memo.out && s.p.panel?.kind !== 'memory' },
  ],
});
const guest = (s: Stage) => { if (s.folk['fare-harpal']) return; const f = new Folk('fare-harpal', 'Harpal', { x: 22, y: 0, z: -84 }, 0.2, null); f.act('sitGround'); f.talk = () => [harpal('ਭਾਜੀ, ਅੱਜ ਮੈਂ ਤਿੰਨ ਭਾਂਡੇ ਧੋਤੇ ਤੇ ਦੋ ਤੋੜੇ। ਨੌਕਰੀ ਫੇਰ ਵੀ ਰਹਿ ਗਈ।', 'Bhaji, today I washed three dishes and broke two. I still have the job.', 'glad')]; s.cast(f); };
export const away6: Record<string, SceneBuild> = {
  'k-cab': (save) => {
    const { b, nav } = city();
    // The same corner of town is loaded in three winters. Only load
    // passengers belonging to the current shift, including on resume.
    const riders = [['nurse', 'suit'], ['old', 'harpal'], ['father']];
    const preload = (riders[(save.papa?.beat ?? 0) / 2] ?? []).map(id => 'cast/fare-' + id);
    entrances(b, 'k-cab', () => 0); b.actor((q: Play) => new Stage(q, nav, 'k-cab', { model: 'papa-cab' }, (s) => { s.prop('cab', new Taxi({ ...GARAGE }, Math.PI)); traffic(s); }));
    return b.build('k-cab', 'New York', night, false, { nav, preload });
  },
  'k-room': () => { const b = room(), nav = roomNav(); entrances(b, 'k-room', () => 0); b.actor((q: Play) => new Stage(q, nav, 'k-room', { model: 'papa-cab', pace: 38 }, () => {})); return b.build('k-room', 'A room over a laundry', roomEnv, true, { nav }); },
};
/** Other cars keep to their lanes and stop for you. */
function traffic(s: Stage) {
  for (let i = 0; i < 9; i++) { const ew = i % 2 === 0, lane = i % 2 ? 1 + ((i * 2) % 5) : ((i * 3) % 5) + 1, dir = i % 4 < 2 ? 1 : -1, [e0, n0] = cross(0, 0), [e1, n1] = cross(6, 6), [le, ln] = cross(lane, lane); let t = (i * 0.377) % 1, v = 0, wait = 0, round = 0;
    s.prop('car' + i, new Thing('car', C(0, 0), 0, { tag: { tint: ['#5a6b7a', '#8c3f33', '#3f5a4a', '#a58a5a', '#33363f'][i % 5] }, tick: (q, a) => { const c = s.props.cab as Taxi, f = { x: Math.sin(a.yaw), z: Math.cos(a.yaw) }, dx = c.pos.x - a.pos.x, dz = c.pos.z - a.pos.z, ahead = dx * f.x + dz * f.z, side = Math.abs(dx * f.z - dz * f.x), stop = ahead > -40 && ahead < 230 && side < 64; /* nose to nose it waits a moment, then pulls out and goes round, as anyone would */ wait = stop && Math.abs(c.speed) < 5 ? wait + 1 : ahead < -150 || ahead > 400 ? 0 : wait; round += ((wait > 34 ? 1 : 0) - round) * 0.06; const want = stop ? (wait > 34 ? 2.2 : 0) : round > 0.3 ? 4 : 7; v += (want - v) * (want < v ? 0.3 : 0.05); const L = ((ew ? e1 - e0 : n1 - n0) + 40) * M; t = (t + v / L) % 1; const u = dir > 0 ? t : 1 - t, k = (u - 0.5) * (L / M), o = 3.2 * dir * (1 - 1.85 * round); a.pos = ew ? C((e0 + e1) / 2 + k, ln - o) : C(le + o, (n0 + n1) / 2 + k); a.yaw = ew ? (dir > 0 ? Math.PI / 2 : -Math.PI / 2) : dir > 0 ? Math.PI : 0; if (Math.hypot(a.pos.x - a.prevPos.x, a.pos.z - a.prevPos.z) > 400) a.prevPos = { ...a.pos };
      // A slow nudge rather than a crash, if you do meet.
      const d = Math.hypot(dx, dz); if (d < 74 && d > 1) { c.pos.x += (dx / d) * (74 - d) * 0.5; c.pos.z += (dz / d) * (74 - d) * 0.5; if (Math.abs(c.speed) > 4) { c.speed *= 0.5; c.bumps++; q.sfx('bonk', c.pos, 0.8, 0.7); } } } })); }
}
