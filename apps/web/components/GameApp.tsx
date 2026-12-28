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
  if (screen === 'error') return <main className="fail" role="alert"><h1>The lantern will not light</h1><p>{error || 'The scene could not be opened.'}</p><p>Try again with hardware acceleration enabled. Your existing save slots will be kept.</p><button onClick={() => location.reload()}>Retry</button><button onClick={() => { const url = new URL(location.href); url.searchParams.set('q', 'low'); location.href = url.href; }}>Retry with low graphics</button></main>;
  if (!session) return <div className="boot" role="status">Lighting the lanterns…</div>;
  return (
    <main className={`app on-${screen}`}>
      <GameCanvas session={session} />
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
