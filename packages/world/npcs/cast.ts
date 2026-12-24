import type { Play } from '@gameplay/context';
import type { Line } from '@gameplay/interactions/dialogue';
import { objective, quest } from '@gameplay/quest';

/**
 * Everyone in the game, one entry per person per reference photo. Names are descriptions of an outfit or a role,
 * not identities: replace `name` with real ones, or delete an entry when two photos show the same person.
 */
export interface CastMember { name: string; hero: boolean; hi: string[]; after: string[]; scale?: number }
const c = (name: string, hi: string[], after: string[], o: Partial<CastMember> = {}): CastMember => ({ name, hero: true, hi, after, ...o });
export const CAST: Record<string, CastMember> = {
  'corgi-dad': c('Corgi Captain', ['Best seat on the boardwalk. The skyline does all the talking and I just hold the leashes.', 'If a corgi runs ahead of you and barks at nothing, it is never nothing.'], ['They have not stopped wagging since the lantern came back on.']),
  'coral-gown': c('Coral Gown', ['We rehearsed the entrance for a month. The limo, the dress, the big light coming up behind us.', 'So you can see why I would like the big light back.'], ['That was worth every rehearsal. Come on, one more dance!']),
  'black-tux': c('Coral Bow Tie', ['Tie matches the dress. That part was not optional.', 'Tip from someone in stiff shoes: hold your shield up and let the other fellow get tired first.'], ['I can finally take these shoes off.']),
  'kid-blocks': c('Little Builder', ['I made a tower. Then I made it fall down. That is the best part!', 'Knights made of sticks are the same. They fall down best right after they miss you.'], ['The big light is the same colour as my blue one! No. The yellow one!'], { hero: false }),
  'teal-salwar': c('Teal Dupatta', ['Someone has built the same tower eleven times since breakfast.', 'If you are heading out, eat first. A snack puts two hearts back on you.'], ['Look at everyone. Nobody wants to go home, and neither do I.']),
  'peach-turban': c('Festival Host', [], ['You brought it home. Tonight the whole cove gets to say so.']),
  'cream-windbreaker': c('Cream Windbreaker', ['I parked here for five minutes and somehow it became the car park.', 'The north road is lovely this time of day. Mind the round things in the long grass, they bite.'], ['I am not driving anywhere tonight.']),
  'striped-dress': c('Front Row Stripes', ['Front row, camera ready, tissues ready.', 'They said a few words would be said. I was not told how few.'], ['I got the photo. Everybody in it, everybody lit.']),
  graduate: c('The Graduate', ['Four years of studying and today I learned that this hat does not survive wind.', 'Here is a lesson for free: press attack three times and the third cut lands twice as hard.'], ['Best commencement speaker ever: a lantern.']),
  'blue-shirt-elder': c('Sky Blue Shirt', ['I walked a long way to see somebody walk across a stage.', 'You look like a person about to do the same thing, only with more running.'], ['Now that was worth the walk.'], { hero: true }),
  'graphic-tee': c('Tan Tee', ['The cake is guarded. By me. Until the candle is lit.', 'And the candle is waiting for the lantern, so no pressure.'], ['Candle lit, cake cut. We saved you a corner piece.']),
  'party-hat': c('Party Hat', [], ['Second slice? The hat says yes.']),
  'birthday-baby': c('Birthday Baby', ['Ba!', '...Ba?'], ['BAAA!'], { hero: false }),
  'orange-turban-elder': c('Elder in Orange', ['The Hollow was here before the houses were. People carved it to keep the sun in for the winter.', 'Two crystals on the Downs hold its door: one on the oak hill, one on the lake island. Strike them and they remember their work.', 'Stone does not bleed, so do not waste your arm on it. Look for the ember.'], ['The old stories end with the light coming home. I am glad you read to the end.']),
  'selfie-brows': c('Selfie Taker', ['Hold still. No, the other still. Perfect.', 'I got the whole ruin tower in one shot this morning. There are vines up the back of it. Something was glinting on top.'], ['Everyone squeeze in! More! MORE!']),
  'ivory-headscarf': c('Ivory Scarf', ['That portrait on the wall is older than the wall. We had the house built around it.', 'Sit as long as you like. The door has never been locked.'], ['We heard it before we saw it. The whole street went quiet, then loud.']),
  'ivory-turban': c('Ivory Turban', ['A long journey is only a short one, repeated.', 'When you jump a gap out there, run at it. Your feet know when to leave the ground.'], ['Come, sit. Tell us all of it from the beginning.']),
  'toast-friend': c('Peace and Bubbles', ['Peace! Also, cheers. Also, careful, this is sparkling.', 'I am saving the good toast for when the lantern is lit.'], ['To you! To everyone! To whoever brought ice!']),
  'white-shirt-host': c('Patio Host', ['The patio is open, the chairs are out, and the dogs have already chosen their favourites.', 'The disc game out here got a bit serious. Somebody threw one all the way to the Hollow.'], ['This is what the patio was for.']),
  'blue-polo-elder': c('Royal Blue Polo', ['Sandals are correct footwear for every occasion.', 'Not for the lake, though. Take a breath before you swim to that island.'], ['Still wearing the sandals. Still correct.']),
  'glasses-sherwani': c('Gold-Trim Sherwani', ['We are six people trying to stand in one straight line. It has been twenty minutes.', 'If you see the photographer, tell them we are getting better at it.'], ['We stood in a line! For almost a second!']),
  'salmon-kurta': c('Salmon Kurta', ['The secret to a good entrance is to arrive as if the music was already playing.'], ['See? The music was already playing.']),
  'mirror-vest': c('Mirror-Work Vest', ['Every little mirror on this throws a light somewhere. Imagine it under the Great Lantern.'], ['Do not look straight at me. I am mostly reflections now.']),
  'gold-kurta': c('Gold Kurta', ['I wore gold to match the lantern. The lantern has let me down.'], ['We match! Finally!']),
  'cream-kurta': c('Cream Kurta', ['Quick feet win on a dance floor. Lock on to someone and hop sideways, you will see what I mean.'], ['Told you. Quick feet.']),
  'long-hair-kurta': c('White Kurta', ['I tied my hair back for the dancing, and now there is no dancing.', 'Bring it home and I will teach you the shoulder move.'], ['Shoulders! Up! Up! There it is!']),
  'red-lanyard': c('Red Lanyard', ['The lanyard means I am with the car. The car is with nobody. It has not moved.', 'Hold the attack button, let go, and you spin. Clears a crowd.'], ['Now it is a night out.']),
  'navy-tee-cap': c('Navy Cap', [], ['You did the thing! You did all of the things!']),
  'track-pants': c('Three Stripes', ['These are not for running. People see stripes and assume.', 'You, though. Try rolling into the crates. Very satisfying.'], ['Fine. I will dance. But I will not run.']),
  'red-cap': c('Red Cap', ['We came out here to study. We brought nine bags of snacks and one book.'], ['We passed. Do not ask what subject.']),
  'striped-sweater': c('Grey Stripes', ['Thornwood knights raise their shield when they see you swing. Wait for them to miss, then go.', 'A block at the very last moment rattles them, too.'], ['I am putting that fight in my notes.']),
  'camo-sweater': c('Camo Sweater', ['You cannot see me. Fine, you can see me. I am holding a sandwich.'], ['I ate the sandwich. No regrets.']),
  'navy-hoodie-cap': c('Black-and-Red Cap', ['One crystal is up on the oak hill. There is a guard, and it does not get bored.', 'The other one is out on the island. Swim, or be very good at jumping.'], ['Saw the beam from here. Whole sky went gold.']),
  'black-hoodie-glasses': c('Hood and Glasses', ['The third thing in the Hollow is a door with a sun on it. Second thing is a hole. First thing is also a hole.'], ['Statistically, you should not have made that jump.']),
  'blue-cardigan': c('Blue Cardigan', ['Is it nearly sunset, or has my watch stopped? With the lantern out nobody can tell.'], ['Exactly on time.']),
  'red-hoodie': c('Purple Headphones', ['Sorry, what? I had a song on.', 'There are pots in every ruin around here and most have something in them. Just saying.'], ['Now THIS is the song.']),
  'black-sweater-khakis': c('Collar and Khakis', ['Red cups are on the left, slightly redder cups are on the right.', 'We hung every bulb on this boardwalk. We did not check if any of them work without the ember.'], ['They work! Every single one works!']),
  'black-shirt-shades': c('Indoor Shades', ['I wear these at night so I am ready when it stops being night.'], ['Told you I would need them.']),
  'sky-hoodie': c('Sky Hoodie', ['Same bench, same fence, same three of us. It is a good system.'], ['We moved benches. Big day.']),
  'black-hoodie-hightops': c('White High-Tops', ['If I step in that puddle, it is over.', 'You can climb those vines, you know. Grey wall, green vines, up you go.'], ['Still clean.']),
  'navy-hoodie-shy': c('Hood Up', ['No photos.', '...The dogs can stay.'], ['...Okay. One photo.']),
};
export const HEROES = Object.keys(CAST).filter((k) => CAST[k].hero);

const say = (t: string[]): Line[] => t.map((text) => ({ text }));
/** Default conversation: what they say before the ending, and after it. */
export const talk = (id: string) => (p: Play): Line[] => say(p.save.won ? CAST[id].after : CAST[id].hi);

export function hostTalk(p: Play): Line[] {
  if (p.save.won) return say(CAST['peach-turban'].after);
  if (quest.has(p.save, 'started')) return [{ text: objective(p.save) }, { text: 'We will keep the tables set.' }];
  const go = () => { quest.set(p.save, 'started'); p.temp.add('gate-look'); };
  const plan: Line[] = [{ text: 'Out the north gate and across Amber Downs. The old ruin is cut into the far cliff, and its door is held shut by two sun crystals.' }, { text: 'Find both, strike them awake, and the way in should open. I will have the gate raised for you.', do: go }];
  return [
    { text: 'You are here! Good. Everybody is here, in fact. Everybody except the light.' },
    { text: 'The ember that burns in the Great Lantern was taken last night. Something made of stone walked in, picked it up, and walked out north.' },
    { text: 'No ember, no lantern. No lantern, no festival. Will you go after it?', choices: [{ label: 'I will bring it back.', to: plan }, { label: 'Something made of stone?', to: [{ text: 'Taller than a house, hollow in the chest. The elder calls it the Warden. The elder also says it has one soft spot, and that is where it put our ember.' }, ...plan] }] },
  ];
}
export function snackTalk(p: Play): Line[] {
  if (p.save.won) return say(CAST['party-hat'].after);
  return [{ text: 'Party snacks! Five coins each, and each one is worth two hearts on the road. Press H to eat one.', choices: [
    { label: 'One, please. (5 coins)', to: p.save.coins < 5 ? [{ text: 'Ah, you are a little short. Look in the pots and the tall grass. People drop coins everywhere.' }] : p.save.snacks >= 9 ? [{ text: 'Your pockets are full! Eat something first.' }] : [{ text: 'One for the road. Mind the frosting.', do: () => { p.save.coins -= 5; p.save.snacks++; p.sfx('coin'); } }] },
    { label: 'Not now.', to: [{ text: 'The cake is not going anywhere. I checked. I am also guarding it.' }] }] }];
}
