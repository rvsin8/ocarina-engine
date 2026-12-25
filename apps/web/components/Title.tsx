import { useMemo, useState } from 'react';
import { newSave } from '@gameplay/inventory/save';
import type { Session } from '@web/lib/session';
import { useUI } from '@web/lib/store';
import { CAST } from '@world/npcs/cast';
import { SCENES } from '@world/scenes';
import { Heart } from './icons';
import { SettingsPanel } from './Settings';

const PLACE: Record<string, string> = { village: 'Lantern Cove', longhouse: 'The Longhouse', field: 'Amber Downs', hollow: 'The Hollow' };
const time = (t: number) => { const m = Math.floor(t / 1200); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`; };
export function Title({ session }: { session: Session }) {
  const screen = useUI((s) => s.screen), set = useUI((s) => s.set), slots = useMemo(() => session.slots(), [session, screen]), [prefs, setPrefs] = useState(false), used = slots.map((s, i) => ({ s, i })).filter((x) => x.s), last = used.sort((a, b) => b.s!.ticks - a.s!.ticks)[0];
  const begin = (i: number) => { session.audio.play('fanfare.small'); session.start(newSave(), i); session.capture(); };
  const load = (i: number) => { const s = slots[i]; if (!s || !(s.scene in SCENES)) return; session.start(s, i); session.capture(); };
  return (
    <div className="title">
      <header className="title-identity">
        {screen === 'title' && !prefs && <svg className="title-stitch" viewBox="0 0 164 28" width="164" height="28" aria-hidden="true">
          <path d="M2 14H56M108 14H162" stroke="currentColor" strokeWidth="1" fill="none" />
          <path d="M56 14 70 2 84 14 70 26ZM80 14 94 2 108 14 94 26Z" fill="none" stroke="currentColor" strokeWidth="1.4" />
          <path d="M66 14 70 10 74 14 70 18ZM90 14 94 10 98 14 94 18Z" fill="currentColor" />
        </svg>}
        <h1>Ember of <em>Lantern Cove</em></h1>
        {screen === 'title' && !prefs && <p className="title-caption">Every light leads home.</p>}
      </header>
      {prefs ? <div className="card"><SettingsPanel session={session} /><button onClick={() => setPrefs(false)}>Done</button></div> : screen === 'slots' ? (
        <div className="card slots"><h2>Choose a journey</h2>{slots.map((s, i) => s ? (
          <div className="save" key={i}><button onClick={() => load(i)}><img src={`portraits/${s.hero}.webp`} alt="" width={56} height={56} /><span><b>{CAST[s.hero]?.name ?? 'Traveller'}</b><small>{PLACE[s.scene] ?? s.scene}, {time(s.ticks)}{s.won ? ', ember returned' : ''}</small></span><span className="mini">{Array.from({ length: s.maxHealth / 4 }, (_, k) => <Heart key={k} size={15} q={Math.max(0, Math.min(4, s.health - k * 4))} />)}</span></button><Erase onYes={() => { session.store.erase(i); set({ screen: 'title' }); set({ screen: 'slots' }); }} /></div>
        ) : <button className="save empty" key={i} data-testid={`slot-${i}`} onClick={() => begin(i)}>New journey</button>)}<button className="back" onClick={() => set({ screen: 'title' })}>Back</button></div>
      ) : (
        <nav className="menu">{last && <button className="go" onClick={() => load(last.i)} data-testid="continue">Continue</button>}<button className={last ? '' : 'go'} onClick={() => { session.pose(); set({ screen: 'slots' }); }} data-testid="new">{last ? 'Journeys' : 'New journey'}</button><button onClick={() => setPrefs(true)}>Settings</button></nav>)}
    </div>);
}
function Erase({ onYes }: { onYes: () => void }) { const [ask, setAsk] = useState(false); return ask ? <button className="erase sure" onClick={onYes} onBlur={() => setAsk(false)}>Erase for good</button> : <button className="erase" onClick={() => setAsk(true)}>Erase</button>; }
