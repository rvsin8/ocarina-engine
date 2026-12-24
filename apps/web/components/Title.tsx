import { useMemo, useState } from 'react';
import { newSave } from '@gameplay/inventory/save';
import type { Session } from '@web/lib/session';
import { useUI } from '@web/lib/store';
import { CAST, HEROES } from '@world/npcs/cast';
import { SCENES } from '@world/scenes';
import { Heart } from './icons';
import { SettingsPanel } from './Settings';

const PLACE: Record<string, string> = { village: 'Lantern Cove', longhouse: 'The Longhouse', field: 'Amber Downs', hollow: 'The Hollow' };
const time = (t: number) => { const m = Math.floor(t / 1200); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`; };
export function Title({ session }: { session: Session }) {
  const screen = useUI((s) => s.screen), set = useUI((s) => s.set), slots = useMemo(() => session.slots(), [session, screen]), [slot, setSlot] = useState(0), [hero, setHero] = useState('corgi-dad'), [prefs, setPrefs] = useState(false), used = slots.map((s, i) => ({ s, i })).filter((x) => x.s), last = used.sort((a, b) => b.s!.ticks - a.s!.ticks)[0];
  const choose = (id: string) => { setHero(id); session.preview(id); session.audio.play('ui.move'); }; const begin = () => { session.audio.play('fanfare.small'); session.start(newSave(hero), slot); session.capture(); };
  const load = (i: number) => { const s = slots[i]; if (!s || !(s.scene in SCENES)) return; session.start(s, i); session.capture(); };
  if (screen === 'hero') return (
    <div className="pick">
      <div className="panel"><header><button className="back" onClick={() => set({ screen: 'slots' })}>Back</button><h2>Who takes up the lantern?</h2></header>
        <div className="grid" role="listbox" aria-label="Heroes">{HEROES.map((id) => <button key={id} role="option" aria-selected={id === hero} className={id === hero ? 'on' : ''} onClick={() => choose(id)} onDoubleClick={begin} title={CAST[id].name}><img src={`portraits/${id}.webp`} alt="" width={84} height={84} /><span>{CAST[id].name}</span></button>)}</div>
        <footer><b>{CAST[hero].name}</b><button className="go" onClick={begin} data-testid="begin">Set out</button></footer></div>
    </div>);
  return (
    <div className="title">
      <h1>Ember of <em>Lantern Cove</em></h1>
      {prefs ? <div className="card"><SettingsPanel session={session} /><button onClick={() => setPrefs(false)}>Done</button></div> : screen === 'slots' ? (
        <div className="card slots"><h2>Choose a journey</h2>{slots.map((s, i) => s ? (
          <div className="save" key={i}><button onClick={() => load(i)}><img src={`portraits/${s.hero}.webp`} alt="" width={56} height={56} /><span><b>{CAST[s.hero]?.name ?? 'Traveller'}</b><small>{PLACE[s.scene] ?? s.scene}, {time(s.ticks)}{s.won ? ', ember returned' : ''}</small></span><span className="mini">{Array.from({ length: s.maxHealth / 4 }, (_, k) => <Heart key={k} size={15} q={Math.max(0, Math.min(4, s.health - k * 4))} />)}</span></button><Erase onYes={() => { session.store.erase(i); set({ screen: 'title' }); set({ screen: 'slots' }); }} /></div>
        ) : <button className="save empty" key={i} data-testid={`slot-${i}`} onClick={() => { setSlot(i); session.preview(hero); set({ screen: 'hero' }); }}>New journey</button>)}<button className="back" onClick={() => set({ screen: 'title' })}>Back</button></div>
      ) : (
        <nav className="menu">{last && <button className="go" onClick={() => load(last.i)} data-testid="continue">Continue</button>}<button className={last ? '' : 'go'} onClick={() => set({ screen: 'slots' })} data-testid="new">{last ? 'Journeys' : 'New journey'}</button><button onClick={() => setPrefs(true)}>Settings</button></nav>)}
    </div>);
}
function Erase({ onYes }: { onYes: () => void }) { const [ask, setAsk] = useState(false); return ask ? <button className="erase sure" onClick={onYes} onBlur={() => setAsk(false)}>Erase for good</button> : <button className="erase" onClick={() => setAsk(true)}>Erase</button>; }
