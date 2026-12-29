import { Component, useEffect, type ReactNode } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import type { PerspectiveCamera } from 'three';
import { QUALITY } from '@engine/rendering/quality';
import type { Session } from '@web/lib/session';
import { useUI } from '@web/lib/store';
const renderError = (e: unknown) => { console.error(e); useUI.getState().set({ screen: 'error', error: e instanceof Error ? e.message : String(e) }); };
class RenderBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(e: Error) { renderError(e); }
  render() { return this.state.failed ? null : this.props.children; }
}

/** React Three Fiber owns the canvas, the clock and resizing; priority 1 hands the draw call to the session. */
function Stage({ session }: { session: Session }) {
  const gl = useThree((s) => s.gl), scene = useThree((s) => s.scene), camera = useThree((s) => s.camera), size = useThree((s) => s.size), dpr = useThree((s) => s.viewport.dpr);
  useEffect(() => { try { if (!session.world) session.attach(gl, scene, camera as PerspectiveCamera); } catch (e) { renderError(e); } }, [session, gl, scene, camera]);
  useEffect(() => { session.world?.resize(size.width, size.height); }, [session, size, dpr]);
  useFrame((_, dt) => { if (useUI.getState().screen === 'error') return; try { session.frame(dt); } catch (e) { renderError(e); } }, 1);
  return null;
}
export function GameCanvas({ session }: { session: Session }) {
  // A pause letter can stay open for minutes. Only redraw the world behind it on resize or invalidation.
  const paused = useUI((s) => s.screen === 'pause');
  const q = useUI((s) => s.quality), top = Math.min(typeof devicePixelRatio === 'number' ? devicePixelRatio : 1, 2);
  return (
    <RenderBoundary><Canvas frameloop={paused ? 'demand' : 'always'} flat shadows="percentage" className="view" dpr={Math.min(QUALITY[q].dpr, Math.max(top, QUALITY[q].dpr < 1 ? 1 : top))} gl={{ antialias: true, powerPreference: 'high-performance', stencil: false }} onCreated={({ gl }) => { gl.domElement.addEventListener('webglcontextlost', () => { if (useUI.getState().screen === 'error') return; useUI.getState().set({ screen: 'error', error: 'The graphics driver reset. Reload the page to continue from your last save.' }); }); }}>
      <Stage session={session} />
    </Canvas></RenderBoundary>
  );
}
