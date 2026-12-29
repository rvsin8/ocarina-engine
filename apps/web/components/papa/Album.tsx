import { useRef, useState } from 'react';
import { MEMORIES } from '@web/lib/memories';
import { Print } from './Panels';

/** The letter stays open underneath. Native modal focus returns to the same print on close. */
export function Album({ ids, slot }: { ids: string[]; slot: number }) {
  const [index, turn] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const change = (n: number) => turn((i) => (i + ids.length + n) % ids.length);
  return <>
    <ul className="album">
      {ids.map((id, i) => <li key={id}>
        <button className="open-print" aria-label={`Enlarge · ${MEMORIES[id]?.[1] ?? id}`}
          onClick={() => { turn(i); dialog.current?.showModal(); }}>
          <Print id={id} slot={slot} small />
        </button>
      </li>)}
    </ul>
    <dialog aria-label="Photograph" ref={dialog} className="enlarged"
      onKeyDown={(e) => {
        if (e.key === 'Escape') { e.stopPropagation(); return; }
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
          e.stopPropagation();
          e.preventDefault();
          change(e.key === 'ArrowLeft' ? -1 : 1);
        }
      }}>
      <div className="viewer">
        <div aria-live="polite"><Print key={ids[index]} id={ids[index]} slot={slot} /></div>
        <nav aria-label="Turn photographs">
          <p>{index + 1} / {ids.length}</p>
          {ids.length > 1 && <>
            <button onClick={() => change(-1)}>Previous</button>
            <button onClick={() => change(1)}>Next</button>
          </>}
          <button data-back onClick={() => dialog.current?.close()}>Close</button>
        </nav>
      </div>
    </dialog>
  </>;
}
