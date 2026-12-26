'use client';
import { useEffect, useState } from 'react';
import { Session } from '@web/lib/session';
import { useUI } from '@web/lib/store';
import { GameCanvas } from './GameCanvas';
import { Hud } from './Hud';
import { DialogueBox } from './DialogueBox';
import { Title } from './Title';
import { PauseMenu } from './PauseMenu';
import { DeadScreen, VictoryScreen } from './EndScreens';
import { DebugOverlay } from './DebugOverlay';
import { useMenuKeys } from './useMenuKeys';
import { mountTouch } from '../papa-ui/touch.js';
import { Btn } from '@engine/input/input';
import '../papa-ui/touch.css';

export default function GameApp() {
  const [session, setSession] = useState<Session | null>(null), screen = useUI((s) => s.screen), error = useUI((s) => s.error), debug = useUI((s) => s.debug); useMenuKeys();
  useEffect(() => { let live = true, made: Session | null = null; Session.create().then((s) => { if (live) { made = s; setSession(s); } }).catch((e: Error) => useUI.getState().set({ screen: 'error', error: e.message })); return () => { live = false; made?.dispose(); }; }, []);
  useEffect(() => {
    if (!session) return;
    const touch = mountTouch(document.body, {
      enabled: () => useUI.getState().screen === 'play',
      move: (x, y) => { session.latch.stickX = x; session.latch.stickY = y; },
      look: (x, y) => session.latch.look(x, y),
      button: (name, down) => session.latch.setButton(Btn[name], down),
      menu: () => session.pause(),
    });
    return () => touch.destroy();
  }, [session]);
  if (screen === 'error') return <main className="fail"><h1>The lantern will not light</h1><p>This game needs WebGL 2 and WebAssembly. Turn on hardware acceleration or try a recent version of Chrome, Edge, Firefox or Safari.</p><code>{error}</code></main>;
  if (!session) return <div className="boot">Lighting the lanterns…</div>;
  return (
    <main className={`app on-${screen}`}>
      <GameCanvas session={session} />
      <div className="curtain" ref={(e) => { session.curtain = e; }}><span>Loading</span></div>
      {(screen === 'play' || screen === 'pause') && <Hud session={session} />}
      {screen === 'play' && <DialogueBox session={session} />}
      {(screen === 'title' || screen === 'slots') && <Title session={session} />}
      {screen === 'pause' && <PauseMenu session={session} />}
      {screen === 'dead' && <DeadScreen session={session} />}
      {screen === 'victory' && <VictoryScreen session={session} />}
      {debug && <DebugOverlay session={session} />}
    </main>
  );
}
