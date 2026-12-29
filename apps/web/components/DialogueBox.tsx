import type { Session } from '@web/lib/session';
import { useUI } from '@web/lib/store';
import { CAST } from '@world/npcs/cast';
import { Cap } from './icons';

const FACE = new Map(Object.entries(CAST).map(([id, c]) => [c.name, id]));
export function DialogueBox({ session }: { session: Session }) {
  const t = useUI((s) => s.talk), pad = useUI((s) => s.hud.device === 'pad'); if (!t) return null; const face = FACE.get(t.who);
  return (
    <section className="talk" data-testid="dialogue" aria-live="polite" onClick={() => {
      if (!useUI.getState().touch) session.capture();
      else if (!t.done || !t.choices.length) session.press();
    }}>
      {face && <img src={`portraits/${face}.webp`} alt="" width={112} height={112} />}
      <div className="say">{t.who && <h3>{t.who}</h3>}<p>{t.text.slice(0, t.shown)}<span className="ghost">{t.text.slice(t.shown)}</span></p>
        {t.done && t.choices.length > 0 && <ul>{t.choices.map((c, i) => <li key={c.label} className={i === t.choice ? 'on' : ''}>
          <button disabled={!!c.shut} onClick={(e) => { e.stopPropagation(); session.choose(i); }}>{c.label}</button>
        </li>)}</ul>}</div>
      <div className="more" data-on={t.done}><Cap k={pad ? 'A' : 'Space'} /></div>
    </section>
  );
}
