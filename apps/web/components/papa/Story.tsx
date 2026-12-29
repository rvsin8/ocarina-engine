import { costume } from '@engine/rendering/conversation';
import { useEffect, useRef } from 'react';
import type { Session } from '@web/lib/session';
import { useUI } from '@web/lib/store';
import { Portrait } from './Portrait';
import { Scratch } from './Front';
import { PanelView } from './Panels';

const Key = ({ k }: { k: string }) => <kbd className="cap">{k}</kbd>;
/** What stands over the picture in the campaign: one line of purpose, one line of what the button does, and whatever is being said. */
export function StoryHud({ session }: { session: Session }) {
  const h = useUI((s) => s.hud), notes = useUI((s) => s.toasts), talk = useUI((s) => s.talk), banner = useUI((s) => s.banner), subs = useUI((s) => s.settings.subs), size = useUI((s) => s.settings.text), touch = useUI((s) => s.touch), pad = touch ? 'the button' : h.device === 'pad' ? 'A' : 'Space', p = h.panel, full = p && ['end', 'book', 'roof', 'memory', 'card'].includes(p.kind);
  const line = useRef<HTMLElement>(null);
  const chapter = session.game.save.papa?.ch;
  useEffect(() => {
    if (chapter === 7) {
      for (const id of ['wall', 'corner', 'field']) new Image().src = `tex/print-${id}.webp`;
    }
  }, [chapter]);
  useEffect(() => {
    if (talk?.done && talk.choices.length) line.current?.querySelector('button.on')?.scrollIntoView({ block: 'nearest' });
    else if (line.current) line.current.scrollTop = 0;
  }, [talk?.text, talk?.done, talk?.choice]);
  return <div className="story" data-panel={p?.kind} data-chapter={chapter} data-text={size} data-touch={touch}>
    {!talk && !full && p?.kind !== 'cook' && h.objective && <p className="purpose" data-testid="objective"><Scratch />{h.objective}</p>}
    {banner?.text === 'chapter:3' && !p && <div className="passing" key={banner.id}><PanelView p={{ kind: 'card', ch: 3, left: 99 }} pad={pad} /></div>}
    {p && !(talk && ['card', 'cab', 'day', 'memory'].includes(p.kind)) && <PanelView p={p} pad={pad} />}
    {h.prompt && h.prompt !== 'Roll' && !talk && !touch && !full && <p className="act" data-testid="prompt"><Key k={pad} />{h.prompt}</p>}
    {h.teach && !talk && !full && <p className="teach" key={h.teach} data-testid="teach">{h.teach === 'lost' ? <>{touch ? <b>Whistle</b> : <Key k={h.device === 'pad' ? 'Right stick' : 'C'} />} Whistle, and watch which way the sparrow goes</> : h.teach === 'walk' ? (touch ? 'Slide a thumb on the left circle to walk' : h.device === 'pad' ? 'Left stick to walk' : <><Key k="W A S D" /> to walk</>) : touch ? 'Drag anywhere on the right to look around' : h.device === 'pad' ? 'Right stick to look around' : 'Click the picture, then move the mouse to look around'}</p>}
    {!talk && !full && <div className="notes" aria-live="polite">{notes.map((t) => <p key={t.id}><b>{t.text}</b>{t.sub && <span>{t.sub}</span>}</p>)}</div>}
    {talk && <section ref={line} className="spoken talk-line" data-testid="dialogue" aria-live="polite" onClick={() => { if (!talk.done || !talk.choices.length) session.press(); }}>
      {talk.face && <Portrait key={talk.face} id={costume('cast/'+talk.face,true).slice(5)} />}
      <div>{talk.who && <h3>{talk.who}</h3>}
        {talk.pa && subs !== 'en' && <p className="pa" lang="pa">{talk.pa}</p>}
        {(subs !== 'pa' || !talk.pa) && <p className="en">{talk.text.slice(0, talk.shown)}<span className="ghost">{talk.text.slice(talk.shown)}</span></p>}
        {talk.done && talk.choices.length > 0 && <ul>{talk.choices.map((c, i) => <li key={c.label + i}><button className={i === talk.choice ? 'on' : ''} disabled={!!c.shut} aria-current={i === talk.choice} onClick={(e) => { e.stopPropagation(); session.choose(i); }}>{c.pa && subs !== 'en' && <b lang="pa">{c.pa}</b>}{(subs !== 'pa' || !c.pa) && <span>{c.label}</span>}{c.shut && <em>{c.shut}</em>}</button></li>)}</ul>}
        {talk.done && !talk.choices.length && <span className="go-on" aria-hidden="true">{touch ? 'Tap to go on' : <Key k={pad} />}</span>}</div>
    </section>}
  </div>;
}
