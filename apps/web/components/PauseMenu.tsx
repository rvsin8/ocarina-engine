import { useState } from 'react';
import type { Session } from '@web/lib/session';
import { useUI } from '@web/lib/store';
import { CAST } from '@world/npcs/cast';
import { Cap, Heart, Icon } from './icons';
import { SettingsPanel } from './Settings';
import { BackToFire } from './papa/Letter';

const KEYS: [string, string, string][] = [['Move', 'W A S D', 'Left stick'], ['Look', 'Mouse', 'Right stick'], ['Walk slowly', 'Shift', 'Tilt gently'], ['Action, roll, climb, talk', 'Space', 'A'], ['Swing sword (hold to charge)', 'Left click or J', 'X'], ['Raise shield', 'Right click or K', 'RB'], ['Target', 'Q', 'LB'], ['Use item', 'F', 'Y'], ['Eat a snack', 'H', 'D-pad down'], ['Centre camera', 'C', 'Right stick click'], ['Pause', 'Esc or Tab', 'Start'], ['Debug view', 'F3', '']];
export const Controls = () => <table className="keys"><thead><tr><th>Do this</th><th>Keyboard</th><th>Controller</th></tr></thead><tbody>{KEYS.map(([a, k, p]) => <tr key={a}><td>{a}</td><td>{k}</td><td>{p}</td></tr>)}</tbody></table>;
export function PauseMenu({ session }: { session: Session }) {
  const h = useUI((s) => s.hud), [tab, setTab] = useState<'bag' | 'settings' | 'controls'>('bag'), [note, setNote] = useState(''), hero = CAST[session.game.save.hero];
  return (
    <div className="shade"><div className="pause" role="dialog" aria-label="Paused">
      <nav>{([['bag', 'Satchel'], ['controls', 'Controls'], ['settings', 'Settings']] as const).map(([id, n]) => <button key={id} aria-pressed={tab === id} onClick={() => setTab(id)}>{n}</button>)}<span /><button onClick={() => { setNote(session.save() ? session.saveLabel : 'Not saved'); }} data-testid="save" aria-live="polite">{note || 'Save'}</button><BackToFire session={session} /><button onClick={() => { if (!session.quit()) setNote('Save failed. Free up space and retry.'); }}>{!session.game.store ? 'Back to title' : session.store.sessionOnly ? 'Keep in tab and close' : 'Save and quit'}</button><button className="go" onClick={() => session.resume()} data-testid="resume">Resume</button></nav>
      <div className="body">
        {tab === 'settings' ? <SettingsPanel session={session} /> : tab === 'controls' ? <Controls /> : <>
          <div className="who"><img src={`portraits/${session.game.save.hero}.webp`} alt="" width={120} height={120} /><div><h2>{hero?.name}</h2><div className="hearts">{Array.from({ length: h.maxHealth / 4 }, (_, i) => <Heart key={i} q={Math.max(0, Math.min(4, h.health - i * 4))} />)}</div><p>{h.objective}</p></div></div>
          <div className="bag">
            <div className="thing on"><Icon id="sword" size={38} /><b>Sword and shield</b><span>Always with you</span></div>
            {h.items.includes('disc') ? <div className="thing on"><Icon id="disc" size={38} /><b>Ember disc</b><span>Throw with <Cap k="F" />. Hits switches and stuns.</span></div> : <div className="thing"><span>Something is waiting in the Hollow</span></div>}
            <div className="thing on"><Icon id="snack" size={38} /><b>Snacks: {h.snacks}</b><button disabled={!h.snacks || h.health >= h.maxHealth} onClick={() => session.useSnack()}>Eat one</button></div>
            <div className="thing on"><Icon id="heartbit" size={38} /><b>Heart fragments: {h.heartBits} of 4</b><span>Four make a new heart</span></div>
            <div className="thing on"><Icon id="coin" size={38} /><b>{h.coins} coins</b></div>
            {(h.keys > 0 || h.bossKey) && <div className="thing on"><Icon id={h.bossKey ? 'bosskey' : 'key'} size={38} /><b>{h.bossKey ? 'Sun Key' : `Small keys: ${h.keys}`}</b></div>}
          </div></>}
      </div>
    </div></div>);
}
