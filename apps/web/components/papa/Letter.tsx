import { useState } from 'react';
import { JourneyActions } from './JourneyActions';
import type { Session } from '@web/lib/session';
import { useUI } from '@web/lib/store';
import { CHAPTER_NAMES } from '@web/lib/memories';
import { Controls } from '../PauseMenu';
import { SettingsPanel } from '../Settings';
import { Album } from './Album';
import { Scratch } from './Front';

/** Pausing unfolds an inland letter: where you are on the first fold, what you have kept on the second. */
export function Letter({ session }: { session: Session }) {
  const h = useUI((s) => s.hud), slot = useUI((s) => s.slot), [tab, setTab] = useState<'album' | 'settings' | 'controls'>('album'), p = session.game.save.papa, ch = p?.ch ?? 1, album = [...(p?.album ?? [])].reverse(), gate = session.game.sceneId.startsWith('gate-');
  return <div className="shade letter-shade"><div className="aerogramme" role="dialog" aria-label="Paused">
    <aside>
      <Postmark numeral={CHAPTER_NAMES[ch - 1]?.[0] ?? '੮'} />
      <h2><span lang="pa">{CHAPTER_NAMES[ch - 1]?.[1] ?? 'ਕਰਵਾਲ'}</span><span>{CHAPTER_NAMES[ch - 1]?.[2] ?? 'Karwal, after'}</span></h2><p>{h.objective}</p>
      <nav><button className="line go" autoFocus onClick={() => session.resume()} data-testid="resume"><Scratch />Go on</button><button className="line" aria-pressed={tab === 'album'} onClick={() => setTab('album')}><Scratch />Album</button><button className="line" aria-pressed={tab === 'controls'} onClick={() => setTab('controls')}><Scratch />Controls</button><button className="line" aria-pressed={tab === 'settings'} onClick={() => setTab('settings')}><Scratch />Settings</button>{gate && <button className="line" onClick={() => { session.resume(); session.game.goTo(session.game.sceneId, session.game.save.spawn); }}><Scratch />Restart this stretch</button>}<JourneyActions session={session} story /></nav></aside>
    <div className="fold" key={tab}>
      <h3>{tab === 'settings' ? 'Settings' : tab === 'controls' ? 'Controls' : 'Album'}</h3>
      {tab === 'settings' ? <SettingsPanel session={session} />
        : tab === 'controls' ? <StoryControls />
        : album.length ? <Album ids={album} slot={slot} />
        : <div className="blank-print"><Lamp /><p>Nothing kept yet. The first picture comes from the Lohri fire.</p></div>}
    </div>
  </div></div>;
}
const StoryControls = () => <><p className="lead">In the story: walk, look, and one button for everything else. The rest are for the tale of the Hollow.</p><table className="keys"><thead><tr><th>Do this</th><th>Keyboard</th><th>Controller</th><th>Touch</th></tr></thead><tbody>{[['Walk, ride, drive', 'W A S D', 'Left stick', 'Left circle'], ['Look around', 'Mouse', 'Right stick', 'Drag the right side'], ['Talk, press, choose', 'Space', 'A', 'Large button'], ['Whistle for the sparrow. On the canal, run a stretch again', 'C', 'Right stick click', 'Whistle'], ['Bell or horn', 'J', 'X', 'Bell or Horn'], ['Pause', 'Esc', 'Start', 'Menu']].map((r) => <tr key={r[0]}>{r.map((c) => <td key={c}>{c}</td>)}</tr>)}</tbody></table><details><summary>All controls</summary><Controls /></details></>;
/** While the old tale is being told, the way back to the fire is always one step away. */
export function BackToFire({ session }: { session: Session }) { const b = session.game.save.papa?.back; if (!b) return null; return <button data-testid="back-to-fire" onClick={() => { const s = session.game.save; delete s.papa!.back; session.resume(); session.game.goTo(b[0], b[1]); }}>Back to the fire in Karwal</button>; }

/** The chapter number sits inside the Karwal cancellation on the letter. */
function Postmark({ numeral }: { numeral: string }) {
  return <div className="postmark" aria-hidden="true">
    <svg viewBox="0 0 156 82" fill="none" stroke="currentColor">
      <circle cx="41" cy="41" r="38" strokeWidth="2.2" />
      <circle cx="41" cy="41" r="34.5" />
      <path d="M13 47Q41 42 69 47M18 61Q41 56 64 61" />
      <g strokeWidth="1.7">{[22, 30, 38, 46, 54].map(y =>
        <path key={y} d={`M72 ${y}q11 5 23 0t23 0 23 0l11 -3`} />)}</g>
    </svg>
    <span lang="pa">{numeral}</span><small>Karwal</small>
  </div>;
}

/** The same hurricane lamp Deepo carries, here in two colours of ink. */
function Lamp() {
  return <svg className="lamp" role="presentation" aria-hidden="true" viewBox="0 0 226 164"
    fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <g strokeWidth="1.3">
      <path d="M65 147q38-3 99-1m-107 5 94 1m-78 5 37-1M43 147l13 1m86 9 37-1m-7-6 20-1" />
      <path d="M81 66C55 61 59 9 102 5c39-4 54 30 48 56" />
      <path d="M81 68C52 60 57 13 99 5m50 58c13-30-9-56-29-56" />
    </g>
    <path d="M88 122C72 122 70 113 72 96l6-39q2-15 19-12m-7 71c-12 2-14-4-13-16l6-40q2-10 13-10M137 122c15 1 17-9 15-26l-6-39q-2-15-18-12m7 71c11 2 13-4 12-16l-6-40q-2-10-12-10" />
    <path d="M90 114c-10-10 3-38 4-49l36-1c1 12 14 37 4 50zM91 68l39 40m2-40-40 41M85 62q1-6 11-8l1-17 29-1 2 17q10 2 11 8zM94 36q4-8 12-8l1-7h9l2 7q9 1 11 7z" />
    <g fill="#ad432e" strokeWidth="1.6">
      <path d="M110 106c-14-8 3-19 0-29 4 2 19 24 1 29z" />
      <path d="M84 123q2-9 6-9h43q6 3 7 9l5 14H80zM96 51l1-13 29-1 1 14z" />
    </g>
    <path d="M79 138q-4 1-4 6h74q0-6-5-6zm25-25v-5h16v5m-18-71v5m7-5v5m7-5v5m6-5v5m-28 70-3 5m8-5-3 5m8-5-3 5m6 2h26m-45 4-3 7m7-7-3 7m6-7-3 7m8-7-3 7m8-7-3 7m8-7-3 7m7-7-3 7m9-7-3 7m7-7-3 7m7-7-3 7" strokeWidth="1.35" />
    <path d="M58 87l-28-2m28 17-14 4m20-35L46 59m15 62-24 12m130-61 25-10m-25 25 18-2m-19 21 29 3m-31 13 15 10" stroke="#ad432e" strokeWidth="1.4" />
  </svg>;
}
