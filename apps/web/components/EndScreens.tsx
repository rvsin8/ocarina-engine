import type { Session } from '@web/lib/session';
import { useUI } from '@web/lib/store';
export const DeadScreen = ({ session }: { session: Session }) => <div className="shade end"><h1>The light went out</h1><p>You keep everything you found.</p><div className="row"><button className="go" autoFocus onClick={() => session.retry()} data-testid="retry">Try again</button><button onClick={() => { if (!session.quit() && window.confirm(session.saveError + ' Leave without saving?')) session.quit(true); }}>Back to title</button></div></div>;
export function VictoryScreen({ session }: { session: Session }) {
  const s = session.game.save, m = Math.max(1, Math.round(s.ticks / 1200));
  return <div className="victory"><h1>The ember is home</h1><p>Lantern Cove is lit again, and everyone turned up to dance.</p><p className="stat">{m} {m === 1 ? 'minute' : 'minutes'}, {s.coins} {s.coins === 1 ? 'coin' : 'coins'}, {s.maxHealth / 4} hearts</p><button className="go" autoFocus onClick={() => { useUI.getState().set({ screen: 'play' }); session.capture(); }}>Join the festival</button>{s.papa?.back && <button onClick={() => { const b = s.papa!.back!; delete s.papa!.back; useUI.getState().set({ screen: 'play' }); session.game.goTo(b[0], b[1]); }}>Back to the fire in Karwal</button>}</div>;
}
