import { useEffect } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import type { PerspectiveCamera } from 'three';
import { QUALITY } from '@engine/rendering/quality';
import type { Session } from '@web/lib/session';
import { useUI } from '@web/lib/store';

/** React Three Fiber owns the canvas, the clock and resizing; priority 1 hands the draw call to the session. */
function Stage({ session }: { session: Session }) {
  const gl = useThree((s) => s.gl), scene = useThree((s) => s.scene), camera = useThree((s) => s.camera), size = useThree((s) => s.size), dpr = useThree((s) => s.viewport.dpr);
  useEffect(() => { if (!session.world) session.attach(gl, scene, camera as PerspectiveCamera); }, [session, gl, scene, camera]);
  useEffect(() => { session.world?.resize(size.width, size.height); }, [session, size, dpr]);
  useFrame((_, dt) => session.frame(dt), 1);
  return null;
}
export function GameCanvas({ session }: { session: Session }) {
  const q = useUI((s) => s.quality), top = Math.min(typeof devicePixelRatio === 'number' ? devicePixelRatio : 1, 2);
  return (
    <Canvas flat shadows="percentage" className="view" dpr={Math.min(QUALITY[q].dpr, Math.max(top, QUALITY[q].dpr < 1 ? 1 : top))} gl={{ antialias: true, powerPreference: 'high-performance', stencil: false }} onCreated={({ gl }) => { gl.domElement.addEventListener('webglcontextlost', () => useUI.getState().set({ screen: 'error', error: 'The graphics driver reset. Reload the page to continue from your last save.' })); }}>
      <Stage session={session} />
    </Canvas>
  );
}
