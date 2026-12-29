import { facing, opt, say, tell, chapter } from '@gameplay/papa/stage';
import { HOME } from '../karwal/village';
import { at, from } from './common';
import { W } from './people';

const step = at(...HOME.step);
/** The crossing itself is the finished quest *Who Held the Gate?*, whole and unchanged. This chapter gives it a reason and an answer. */
export const ch3 = chapter({
  ch: 3, pa: 'ਨਹਿਰ', title: 'The Canal', when: 'A courtyard, years later. A small boy has a question.',
  beats: [
    { id: 'start', scene: 'gate-court', from: [0, 173, Math.PI], goal: 'Show him how you ran through.' },
    {
      id: 'truth', scene: 'k-then-eve', from: from(HOME.step[0] + 5, HOME.step[1] - 3, HOME.step), goal: 'Bebe is at the gate. She has seen your shoes.', at: (s) => s.folk.bebe.pos,
      on: (s) => {
        const b = s.folk.bebe, d = s.folk['sis-girl']; for (const k of ['pehlwan', 'kid-red', 'kid-patka', 'kid-shawl']) s.folk[k].view!.hidden = true;
        s.p.player.view!.tag = { ...s.p.player.view!.tag, handR: 'gateLamp' };
        b.put({ ...step, z: step.z - 20 }, 1.57).act('armsCrossed'); d.put({ ...step, z: step.z + 34 }, 1.2).act('idle').hold(''); d.view!.hidden = false; d.talk = null; b.label = 'Go to her';
        b.talk = () => [
          say(W.bebe, 'ਦੋਵੇਂ ਗੋਡਿਆਂ ਤੱਕ ਗਿੱਲੇ। ਨਹਿਰ ਦੇ ਪੰਜ ਬੂਹੇ, ਤੇ ਪੰਜੇ ਖੁੱਲ੍ਹੇ। ਕਿਹਨੇ ਖੋਲ੍ਹੇ?', 'Wet to the knee, both of you. Five gates on that canal, and all five opened. Who opened them?', 'stern'),
          say(W.girl, '…', '…', 'shy'),
          tell('ਦੀਪੋ ਦੇ ਹੱਥ ਛਿੱਲੇ ਹੋਏ ਨੇ। ਉਹ ਪਿੱਠ ਪਿੱਛੇ ਕਰ ਲੈਂਦੀ ਏ। ਤੇਰੇ ਹੱਥ ਚ ਲਾਲਟੈਣ ਏ।', 'Deepo’s palms are raw. She puts them behind her back. The lantern is in your hand.', { face: W.girl.face, who: undefined, focus: 'palms' }),
          { who: 'Bebe', face: 'bebe', mood: 'stern' as const, pa: 'ਬੋਲ, ਚਿੜਿਆ।', text: 'Well, Chirrea?', choices: [
            opt('ਬੂਹੇ ਦੀਪੋ ਨੇ ਫੜੇ। ਸਾਰੇ।', '“Deepo held them. Every one.”', () => s.choose('truth', 'deepo'), [say(W.bebe, 'ਇਹਨੇ? ਇਹ ਤਾਂ ਮੇਰੀ ਕੰਧੋਲੀ ਜਿੱਡੀ ਏ।', 'This one? She is no taller than my grain jar.', 'awe'), say(W.girl, 'ਮੈਂ ਆਪ ਦੱਸਣਾ ਸੀ।', 'I was going to tell it myself.', 'glad'), say(W.bebe, 'ਅੰਦਰ ਆਓ। ਹੱਥਾਂ ਤੇ ਘਿਓ ਲਾਵਾਂ। ਫੇਰ ਦੋਵਾਂ ਦੇ ਕੰਨ ਪੁੱਟਾਂਗੀ।', 'Inside. First butter on those hands. Then I will pull both your ears.', 'sad')]),
            opt('ਲਾਲਟੈਣ ਮੈਂ ਫੜੀ ਸੀ।', '“I carried the lantern.”', () => s.choose('truth', 'mine'), [say(W.bebe, 'ਇਕੱਲਾ? ਪੂਰੀ ਨਹਿਰ? ਵਾਹ ਮੇਰੇ ਸ਼ੇਰ।', 'Alone? The whole canal? My lion.', 'awe'), tell('ਤੂੰ ਝੂਠ ਨਹੀਂ ਬੋਲਿਆ। ਤੂੰ ਸਿਰਫ਼ ਅੱਧੀ ਗੱਲ ਦੱਸੀ। ਦੀਪੋ ਤੇਰੇ ਵੱਲ ਵੇਖਦੀ ਰਹੀ।', 'It was not a lie. It was only half of it. Deepo went on looking at you.'), say(W.girl, 'ਹਾਂ। ਲਾਲਟੈਣ ਇਹਨੇ ਫੜੀ ਸੀ।', 'Yes. He carried the lantern.', 'sad')]),
            opt('ਕੁਝ ਨਾ ਬੋਲੋ', 'Say nothing', () => s.choose('truth', 'silent'), [say(W.bebe, 'ਚੰਗਾ। ਅੱਜ ਦੋਵਾਂ ਦੀ ਜ਼ਬਾਨ ਨਹਿਰ ਲੈ ਗਈ।', 'I see. The canal took both your tongues.', 'stern'), say(W.girl, 'ਦੱਸ ਦਿੰਦਾ ਤਾਂ ਕੀ ਜਾਂਦਾ ਸੀ?', 'What would it have cost you to say it?', 'sad')]),
          ] },
        ];
        b.after = () => { b.after = null; b.talk = null; s.remember('canal'); s.memo.out = 1; }; b.face = facing(b.pos, { x: b.pos.x + 60, z: b.pos.z });
      },
      done: (s) => !!s.memo.out && s.p.panel?.kind !== 'memory',
    },
  ],
});
