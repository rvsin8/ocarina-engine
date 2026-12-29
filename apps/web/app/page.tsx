'use client';
import { useEffect, useState } from 'react';
import { Photographs } from '@web/components/papa/Photographs';
import { Opening } from '@web/components/papa/Cover';
import dynamic from 'next/dynamic';
/** The game needs a browser, so nothing below this line is rendered on a server. */
const GameApp = dynamic(() => import('@web/components/GameApp'), { ssr: false, loading: Opening });
export default function Page() {
  const [reader, setReader] = useState<boolean | null>(null);
  useEffect(() => setReader(new URLSearchParams(location.search).has('photos')), []);
  if (reader === null) return <Opening />;
  if (reader) return <Photographs close={() => {
    const url = new URL(location.href);
    url.searchParams.delete('photos');
    history.replaceState(null, '', url.href);
    setReader(false);
  }} />;
  return <GameApp />;
}
