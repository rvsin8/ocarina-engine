'use client';

import { useEffect, useRef, useState } from 'react';
import { CHAPTER_NAMES } from '@web/lib/memories';

/** A short, illustrated introduction that also works without a graphics context.
 * These are prints from the game. It never reads, unlocks or writes a journey. */
const PAGES = [
  ['photo-boy', 'A boy in a blue turban beside a bicycle in the courtyard.',
    'A photograph falls out of Papa’s pocket. The boy is too small for the bicycle. He has tied a block of wood to each pedal.',
    'ਸਾਈਕਲ ਮੇਰੇ ਨਾਲੋਂ ਵੱਡਾ ਸੀ।', 'The bicycle was bigger than I was.'],
  ['sparrow', 'A sparrow scratched into the wall in Karwal.',
    'Deepo knows where her brother has gone. She can read the little birds he scratches into the walls. She has to stand on her toes for this one.',
    'ਜਿੱਥੇ ਚਿੜੀ ਏ, ਉੱਥੇ ਰਾਹ ਏ।', 'Where there is a sparrow, there is a way through.'],
  ['canal', 'The crossing at the canal.',
    'In the story Papa tells his son, he gets himself across the canal. Deepo turns the photograph over. There is a question on the back.',
    'ਬੂਹਾ ਕਿਹਨੇ ਫੜਿਆ ਸੀ?', 'Who held the gate?'],
  ['friends', 'Bittu and Papa posing for a picture at the fair.',
    'Bittu and Papa sit for a picture at the fair. The photographer tells them to hold still. They take him very seriously.',
    'ਸਾਡੇ ਦੋਵਾਂ ਵਿੱਚੋਂ ਕੋਈ ਵੀ ਨਹੀਂ ਹੱਸਿਆ।', 'Neither of us smiled.'],
  ['ticket', 'The ticket that will take Papa away from home.',
    'The ticket fits in a shirt pocket. The things Papa wants to say to his sister will have to wait until morning.',
    'ਅਗਲੀ ਲੋਹੜੀ ਘਰ।', 'Home by next Lohri.'],
  ['river', 'A yellow cab in New York.',
    'New York. A passenger asks how to say the name on the licence. For once there is time. The meter is off.',
    'ਮੈਂ ਹੌਲੀ ਹੌਲੀ ਕਹਿੰਦਾ ਸੀ।', 'I would say it slowly.'],
  ['page', 'A page from Papa’s old logbook.',
    'The front of the logbook is full of fares and miles. His son starts at the back. The handwriting changes halfway down a page.',
    'ਇਹ ਲਿਖਤ ਕਿਸ ਦੀ ਏ?', 'Whose handwriting is this?'],
  ['charpai', 'Father and son on a woven cot in the mist.',
    'In Karwal the fog comes down before supper. Papa’s son will have to find him. All he has to go on are the stories.',
    'ਪਹਿਲਾਂ ਪਾਣੀ ਸੁਣ।', 'First, listen for water.'],
] as const;

export function Photographs({ close }: { close: () => void }) {
  const [index, show] = useState(0);
  const [id, alt, prose, pa, en] = PAGES[index];
  const [numeral, , title] = CHAPTER_NAMES[index];
  const last = index === PAGES.length - 1;
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    panel.current?.scrollTo(0, 0);
  }, [index]);
  return <div className="photographs" ref={panel} role="region" aria-label="Eight photographs"
    onKeyDown={(e) => {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.stopPropagation();
        e.preventDefault();
        show(Math.min(PAGES.length - 1, Math.max(0, index + (e.key === 'ArrowLeft' ? -1 : 1))));
      } else if (e.key === 'Escape') { e.stopPropagation(); close(); }
    }}>
    <div className="spread">
      <figure key={id}><img src={`memories/${id}.webp`} alt={alt} width="600" height="400" />
        <figcaption><span lang="pa">{pa}</span>{en}</figcaption>
      </figure>
      <section>
        <div aria-live="polite" aria-atomic="true">
          <p className="folio">Papa &nbsp; / &nbsp; {index + 1} of {PAGES.length}</p>
          <h2><span lang="pa">{numeral}</span> {title}</h2>
          <p>{prose}</p>
        </div>
        <nav aria-label="Photographs">
          <button disabled={index === 0} onClick={() => show(index - 1)}>Previous</button>
          <button autoFocus data-back={last || undefined} className="go" onClick={() => last ? close() : show(index + 1)}>{last ? 'Close album' : 'Next photo'}</button>
        </nav>
        {!last && <button data-back className="close-book" onClick={close}>Close album</button>}
      </section>
    </div>
  </div>;
}
