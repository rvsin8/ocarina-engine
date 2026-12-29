import { useMemo, useState } from 'react';
import { newCampaign, newSave, type SaveData } from '@gameplay/inventory/save';
import type { Session } from '@web/lib/session';
import { useUI } from '@web/lib/store';
import { CHAPTER_NAMES, photo } from '@web/lib/memories';
import { Photographs } from './Photographs';
import { SettingsPanel } from '../Settings';

const PLACE: Record<string, string> = { village: 'Lantern Cove', longhouse: 'The Longhouse', field: 'Amber Downs', hollow: 'The Hollow' };
const time = (t: number) => { const m = Math.max(1, Math.floor(t / 1200)); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`; };
const where = (s: SaveData) => { const p = s.papa; if (!p) return ['The tale of the Hollow', PLACE[s.scene] ?? 'On the way']; if (p.back) return ['The tale, told at the fire', PLACE[s.scene] ?? 'On the way']; if (p.ch > 8) return ['Karwal, after', 'The story is told']; const c = CHAPTER_NAMES[p.ch - 1]; return [c[2], `Chapter ${p.ch} of 8`]; };
/** The scratch he left wherever there was a way through. Here it marks the line you are on. */
export const Scratch = () => <svg className="scratch" viewBox="0 0 34 24" width="34" height="24" aria-hidden="true"><path d="M3 14C9 20 19 20 24 13C26 9 24 6 21 7C18 8 16 12 9 13C6 13.500 4 12 1 11M24.500 9.500L29 10M11 15C15 18 18 16 20 14.500M14 19L13.500 23M18 18.500L18.500 22.500" fill="none" stroke="currentColor" strokeWidth="1.700" strokeLinecap="round" /></svg>;

export function Front({ session }: { session: Session }) {
  const screen = useUI((s) => s.screen), set = useUI((s) => s.set), [prefs, setPrefs] = useState(false);
  const [reading, read] = useState(false);
  const [revision, refresh] = useState(0), [error, setError] = useState('');
  const slots = useMemo(() => session.slots(), [session, screen, revision]);
  const last = session.store.latest(slots);
  const erase = (i: number) => {
    const erased = session.store.erase(i);
    if (erased && !session.store.sessionOnly) photo.clear(i);
    setError(erased ? '' : 'Could not erase this journey. Check the latest journeys and try again.');
    refresh((r) => r + 1);
  };
  const go = (s: SaveData, i: number) => {
    if (!session.store.unchanged(i) && session.store.state(i) !== 'unavailable') {
      setError('Your saved journeys changed. Check the latest journeys and choose again.');
      refresh((r) => r + 1);
      set({ screen: 'slots' });
      return;
    }
    session.audio.play('page');
    session.start(s, i);
    session.capture();
  };
  const load = (i: number) => { const s = slots[i]; if (s) go(s, i); };
  const open = slots.findIndex((_, i) => session.store.state(i) === 'empty');
  if (reading) return <Photographs close={() => read(false)} />;
  return <div className="front" data-screen={prefs ? 'prefs' : screen}>
    {screen === 'title' && <div className="karwal-sunset" aria-hidden="true">
      <img src={`${process.env.NEXT_PUBLIC_BASE ?? '.'}/karwal.webp`} alt="" fetchPriority="high" />
      {Array.from({ length: 18 }, (_, i) => <i key={i} style={{
        left: `${14 + i * 37 % 71}%`, bottom: `${i * 7 % 30}%`,
        animationDelay: `-${i * 1.73}s`, animationDuration: `${7 + i % 6}s`,
      }} />)}
    </div>}
    <header><h1><span lang="pa">ਪਾਪਾ</span><span className="latin">Papa</span><span className="subtitle">The Last Light of Karwal</span></h1>
      {session.store.sessionOnly && <p role="alert">Storage unavailable. Journeys last only until you reload or close this tab.</p>}
    </header>
    {prefs ? <div className="letter-sheet"><h2>Settings</h2><SettingsPanel session={session} /><button className="line" data-back onClick={() => setPrefs(false)}><Scratch />Done</button></div>
      : screen === 'slots' ? <div className="letter-sheet"><h2>Journeys</h2>{error && <p role="alert">{error}</p>}<ul className="journeys">
        {slots.map((s, i) => {
          const state = session.store.state(i);
          return <li key={i}>
            {s ? <button className="line" onClick={() => load(i)}><Scratch /><span><b>{where(s)[0]}</b><small>{where(s)[1]}, {time(s.ticks)}</small></span></button>
              : state === 'empty' ? <button className="line" data-testid={`slot-${i}`} onClick={() => go(newCampaign(), i)}><Scratch /><span><b>New journey</b></span></button>
              : <p>Journey {i + 1} · {state === 'damaged' ? 'Unreadable save' : 'Storage unavailable'}</p>}
            {(state === 'ready' || state === 'damaged') && <Tear key={revision} onYes={() => erase(i)} />}
          </li>;
        })}
      </ul>
        {open >= 0 && <button className="line quiet" data-testid="tale" onClick={() => go(newSave(), open)}><Scratch /><span><b>Only the tale of the Hollow</b><small>The winter story he told his son, by itself</small></span></button>}<button className="line" data-back onClick={() => set({ screen: 'title' })}><Scratch />Back</button></div>
      : <nav>{last >= 0 ? <button autoFocus className="line go" onClick={() => load(last)} data-testid="continue"><Scratch /><span><b>Continue</b><small>{where(slots[last]!)[0]}</small></span></button> : open >= 0 && <button autoFocus className="line go" onClick={() => go(newCampaign(), open)} data-testid="begin"><Scratch />Begin</button>}<button className="line" onClick={() => { session.pose(); set({ screen: 'slots' }); }} data-testid="new"><Scratch />{last >= 0 ? 'Journeys' : 'Choose a journey'}</button><button className="line" onClick={() => setPrefs(true)}><Scratch />Settings</button><button className="line" onClick={() => read(true)}><Scratch />Eight photographs</button></nav>}
    <p className="fiction">Karwal is a real village. The family is invented.</p>
  </div>;
}
function Tear({ onYes }: { onYes: () => void }) { const [ask, setAsk] = useState(false); return ask ? <button className="tear sure" onClick={onYes} onBlur={() => setAsk(false)}>Erase for good</button> : <button className="tear" onClick={() => setAsk(true)}>Erase</button>; }
