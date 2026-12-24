'use client';
import dynamic from 'next/dynamic';
/** The game needs a browser, so nothing below this line is rendered on a server. */
const GameApp = dynamic(() => import('@web/components/GameApp'), { ssr: false, loading: () => <div className="boot">Lighting the lanterns…</div> });
export default function Page() { return <GameApp />; }
