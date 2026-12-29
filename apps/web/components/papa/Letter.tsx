import { useState } from 'react';
import type { Session } from '@web/lib/session';
import { useUI } from '@web/lib/store';
import { CHAPTER_NAMES } from '@web/lib/memories';
import { Controls } from '../PauseMenu';
import { SettingsPanel } from '../Settings';
import { Print } from './Panels';
import { Scratch } from './Front';

/** Pausing unfolds an inland letter: where you are on the first fold, what you have kept on the second. */
export function Letter({ session }: { session: Session }) {
  const h = useUI((s) => s.hud), slot = useUI((s) => s.slot), [tab, setTab] = useState<'album' | 'settings' | 'controls'>('album'), [note, setNote] = useState(''), p = session.game.save.papa, ch = p?.ch ?? 1, album = [...(p?.album ?? [])].reverse(), gate = session.game.sceneId.startsWith('gate-');
  return <div className="shade letter-shade"><div className="aerogramme" role="dialog" aria-label="Paused">
    <aside><p className="numeral" lang="pa" aria-hidden="true">{CHAPTER_NAMES[ch - 1]?.[0] ?? '੮'}</p><h2><span lang="pa">{CHAPTER_NAMES[ch - 1]?.[1] ?? 'ਕਰਵਾਲ'}</span><span>{CHAPTER_NAMES[ch - 1]?.[2] ?? 'Karwal, after'}</span></h2><p>{h.objective}</p>
      <nav><button className="line go" autoFocus onClick={() => session.resume()} data-testid="resume"><Scratch />Go on</button><button className="line" aria-pressed={tab === 'album'} onClick={() => setTab('album')}><Scratch />Album</button><button className="line" aria-pressed={tab === 'controls'} onClick={() => setTab('controls')}><Scratch />Controls</button><button className="line" aria-pressed={tab === 'settings'} onClick={() => setTab('settings')}><Scratch />Settings</button>{gate && <button className="line" onClick={() => { session.resume(); session.game.goTo(session.game.sceneId, session.game.save.spawn); }}><Scratch />Restart this stretch</button>}<button className="line" onClick={() => setNote(session.save() ? session.saveLabel : 'Could not save')} data-testid="save" aria-live="polite"><Scratch />{note || 'Save'}</button><button className="line" onClick={() => { if (!session.quit()) setNote('Save failed. Free up space and retry.'); }}><Scratch />{!session.game.store ? 'Back to title' : session.store.sessionOnly ? 'Keep in tab and close' : 'Save and close'}</button></nav></aside>
    <div className="fold">{tab === 'settings' ? <SettingsPanel session={session} /> : tab === 'controls' ? <StoryControls /> : album.length ? <ul className="album">{album.map((id) => <li key={id}><Print id={id} slot={slot} small /></li>)}</ul> : <p className="empty">Nothing kept yet. The first picture comes from the Lohri fire.</p>}</div>
  </div></div>;
}
const StoryControls = () => <><p className="lead">In the story: walk, look, and one button for everything else. The rest are for the tale of the Hollow.</p><table className="keys"><thead><tr><th>Do this</th><th>Keyboard</th><th>Controller</th><th>Touch</th></tr></thead><tbody>{[['Walk, ride, drive', 'W A S D', 'Left stick', 'Left circle'], ['Look around', 'Mouse', 'Right stick', 'Drag the right side'], ['Talk, press, choose', 'Space', 'A', 'Large button'], ['Whistle for the sparrow. On the canal, run a stretch again', 'C', 'Right stick click', 'Whistle'], ['Bell or horn', 'J', 'X', 'Bell or Horn'], ['Pause', 'Esc', 'Start', 'Menu']].map((r) => <tr key={r[0]}>{r.map((c) => <td key={c}>{c}</td>)}</tr>)}</tbody></table><details><summary>All controls</summary><Controls /></details></>;
/** While the old tale is being told, the way back to the fire is always one step away. */
export function BackToFire({ session }: { session: Session }) { const b = session.game.save.papa?.back; if (!b) return null; return <button data-testid="back-to-fire" onClick={() => { const s = session.game.save; delete s.papa!.back; session.resume(); session.game.goTo(b[0], b[1]); }}>Back to the fire in Karwal</button>; }
