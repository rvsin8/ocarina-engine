'use client';
import { useEffect, useState } from 'react';
import { Session } from '@web/lib/session';
import { useUI } from '@web/lib/store';
import { GameCanvas } from './GameCanvas';
import { Hud } from './Hud';
import { DialogueBox } from './DialogueBox';
import { PauseMenu } from './PauseMenu';
import { DeadScreen, VictoryScreen } from './EndScreens';
import { DebugOverlay } from './DebugOverlay';
import { useMenuKeys } from './useMenuKeys';
import { Photographs } from './papa/Photographs';
import { Karwal, Opening } from './papa/Cover';
import { Front } from './papa/Front';
import { Letter } from './papa/Letter';
import { StoryHud } from './papa/Story';
import { TouchPad } from './papa/Touch';

export default function GameApp() {
  const [session, setSession] = useState<Session | null>(null), screen = useUI((s) => s.screen), error = useUI((s) => s.error), debug = useUI((s) => s.debug), loadStatus = useUI((s) => s.loadStatus), story = useUI((s) => s.hud.story), touch = useUI((s) => s.touch); useMenuKeys();
  useEffect(() => {
    let live = true, made: Session | null = null;
    const timer = window.setTimeout(() => { live = false; useUI.getState().set({ screen: 'error', error: 'The simulation did not finish initializing. Check your connection and retry.' }); }, 60_000);
    Session.create().then((s) => { window.clearTimeout(timer); if (live) { made = s; setSession(s); } else s.dispose(); })
      .catch((e: Error) => { window.clearTimeout(timer); if (live) useUI.getState().set({ screen: 'error', error: e.message }); });
    return () => { live = false; window.clearTimeout(timer); made?.dispose(); };
  }, []);
  const [reading, read] = useState(false);
  if (screen === 'error') {
    if (reading) return <Photographs close={() => read(false)} />;
    const graphics = /webgl|graphics (driver|context)/i.test(error);
    return <main className="fail papa-fail">
      <Karwal />
      <div role="alert">
        <h1>{graphics ? 'The village needs WebGL 2' : 'Karwal could not open'}</h1>
        <p>{graphics ? 'Open this page in Safari or Chrome with graphics acceleration enabled, or try again after closing other tabs.' : error || 'The scene could not be opened.'}</p>
        <p>Your saved journeys stay in this browser. You can read a short introduction without 3D.</p>
      </div>
      <button className="go" onClick={() => read(true)}>Read eight photographs</button>
      <button onClick={() => location.reload()}>Retry the game</button>
      {!graphics && <button onClick={() => { const url = new URL(location.href); url.searchParams.set('q', 'low'); location.href = url.href; }}>Retry with low graphics</button>}
    </main>;
  }
  if (!session) return <Opening />;
  return (
    <main className={`app on-${screen}`}>
      <GameCanvas session={session} />
      {screen === 'boot' && <Opening />}
      <div className="curtain" ref={(e) => { session.curtain = e; }}><span role="status" aria-live="polite">{loadStatus}</span></div>
      {(screen === 'play' || screen === 'pause') && !story && <Hud session={session} />}
      {screen === 'play' && !story && <DialogueBox session={session} />}
      {screen === 'play' && touch && <TouchPad session={session} />}
      {screen === 'play' && story && <StoryHud session={session} />}
      {(screen === 'title' || screen === 'slots') && <Front session={session} />}
      {screen === 'pause' && (story ? <Letter session={session} /> : <PauseMenu session={session} />)}
      {screen === 'dead' && <DeadScreen session={session} />}
      {screen === 'victory' && <VictoryScreen session={session} />}
      {debug && <DebugOverlay session={session} />}
    </main>
  );
}
