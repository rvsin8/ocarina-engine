'use client';

import { useEffect, useRef, useState } from 'react';
import { Etching } from './Cover';
import { CHAPTER_NAMES } from '@web/lib/memories';

/** A short, illustrated introduction that also works without a graphics context.
 * The eight painted plates are separate from the prints kept in a journey.
 * This reader never reads, unlocks or writes a save. */
const PAGES = [
  ['photo-boy', 'A boy in a blue turban beside a bicycle in the courtyard.',
    'Banto has kept this photograph in her trunk for forty years. In the light of the Lohri fire, the wheel seems to turn.',
    'ਸਾਈਕਲ ਮੇਰੇ ਨਾਲੋਂ ਵੱਡਾ ਸੀ।', 'The bicycle was bigger than I was.'],
  ['sparrow', 'A sparrow scratched into the wall in Karwal.',
    'Deepo knows where her brother has gone. She can read the little birds he scratches into the walls. She remembers the way, even now.',
    'ਜਿੱਥੇ ਚਿੜੀ ਏ, ਉੱਥੇ ਰਾਹ ਏ।', 'Where there is a sparrow, there is a way through.'],
  ['canal', 'A lantern lights the canal crossing at dusk.',
    'Papa tells his son how he carried a lantern through five gates. His son has one question.',
    'ਬੂਹਾ ਕਿਹਨੇ ਫੜਿਆ ਸੀ?', 'Who held the gate?'],
  ['friends', 'Bittu and Papa posing for a picture at the fair.',
    'Bittu and Papa sit for a picture at the fair. The photographer tells them to hold still. They take him very seriously.',
    'ਸਾਡੇ ਦੋਵਾਂ ਵਿੱਚੋਂ ਕੋਈ ਵੀ ਨਹੀਂ ਹੱਸਿਆ।', 'Neither of us smiled.'],
  ['ticket', 'Papa takes a ticket from a man at the edge of the fields.',
    'The ticket fits in a shirt pocket. Before the bus comes, Deepo presses the brass cap of her lantern into Papa’s palm.',
    'ਅੱਧੀ ਅੱਧੀ।', 'Half each.'],
  ['river', 'A man stands beside a yellow cab on the New York waterfront.',
    'New York. There is nobody in the back seat. By the river, Papa plays a tape he made when he was eleven.',
    'ਮੀਟਰ ਬੰਦ।', 'Meter off.'],
  ['page', 'Papa sits beside the courtyard pump, studying the last page.',
    'The logbook begins with fares and miles. Papa and Deepo have one page left. Whose handwriting will his son find there?',
    'ਸਫ਼ਾ ਛੋਟਾ ਏ।', 'It is a small page.'],
  ['charpai', 'Father and son on a woven cot in the mist.',
    'In Karwal the fog comes down before supper. Papa’s son will have to find him. All he has to go on are the stories.',
    'ਪਹਿਲਾਂ ਪਾਣੀ ਸੁਣ।', 'First, listen for water.'],
] as const;

export function Photographs({ close }: { close: () => void }) {
  const [index, show] = useState(0);
  const [id, alt, prose, pa, en] = PAGES[index];
  const [numeral, , title] = CHAPTER_NAMES[index];
  const last = index === PAGES.length - 1;
  // Two sheets, four exposures apiece. Fetch the second before turning the page.
  const source = index < 4 ? 'paintings/summer.webp' : 'paintings/winter.webp';
  useEffect(() => {
    if (index === 2) {
      const sheet = new Image();
      sheet.fetchPriority = 'low';
      sheet.src = 'paintings/winter.webp';
    }
  }, [index]);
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
      <figure key={id}>
        <div className="exposure">
          <img src={source} alt={alt} width="1536" height="1024"
            style={{ left: index % 2 ? '-101.5%' : '-.5%', top: index % 4 >= 2 ? '-101.5%' : '-.5%' }} />
        </div>
        <figcaption><span lang="pa">{pa}</span>{en}</figcaption>
      </figure>
      <section>
        <div aria-live="polite" aria-atomic="true">
          <p className="folio">Papa <span>{index + 1} of {PAGES.length}</span></p>
          <div className="exposures" aria-hidden="true">
            {PAGES.map(([key], n) => <i key={key} data-current={index === n} />)}
          </div>
          <h2><span lang="pa">{numeral}</span> {title}</h2>
          <p>{prose}</p>
        </div>
        <nav aria-label="Photographs">
          <button disabled={index === 0} onClick={() => show(index - 1)}><Etching mark="prev" />Previous</button>
          <button autoFocus data-back={last || undefined} className="go" onClick={() => last ? close() : show(index + 1)}>
            {last ? 'Close album' : 'Next photo'}<Etching mark={last ? 'close' : 'next'} />
          </button>
        </nav>
        {!last && <button data-back className="close-book" onClick={close}><Etching mark="close" />Close album</button>}
      </section>
    </div>
  </div>;
}
