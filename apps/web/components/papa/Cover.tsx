import type { CSSProperties } from 'react';

/** The two canvases are painted separately. The small lantern should be visible in either orientation. */
export function Karwal() {
  return <div className="karwal" aria-hidden="true">
    <picture>
      <source media="(max-aspect-ratio: 4/5)" srcSet="paintings/karwal-tall.webp" />
      <img src="paintings/karwal.webp" alt="" width="1672" height="941" fetchPriority="high" />
    </picture>
    <div className="embers">
      {Array.from({ length: 18 }, (_, n) => <i key={n} style={{
        left: (n * 37 % 100) + '%', bottom: (n * 19 % 47) + '%',
        animationDelay: -(n * 3.7 % 11) + 's', animationDuration: (8 + n * 7 % 6) + 's',
        '--drift': (n % 3 - 1) * 28 + 'px',
      } as CSSProperties} />)}
    </div>
  </div>;
}

export function TitleMark() {
  return <h1 className="nameplate">
    <span lang="pa" className="inscription">ਪਾਪਾ</span>
    <span className="latin">Papa</span>
    <span className="subtitle">The Last Light of Karwal</span>
  </h1>;
}

export function Opening() {
  return <div className="front" data-screen="title">
    <Karwal />
    <header><TitleMark /></header>
    <div className="kindling" role="status">Lighting the lanterns…</div>
  </div>;
}

export function Etching({ mark }: { mark: 'road' | 'prints' | 'settings' | 'next' | 'prev' | 'pause' | 'close' }) {
  return <svg className="etching" viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"
    fill="none" stroke="currentColor" strokeWidth="1.45" strokeLinejoin="round" strokeLinecap="round">
    {mark === 'road' && <><path d="M2.4 4.6c3.4-.9 6-.6 9.6 1.5 3.6-2.1 6.2-2.4 9.6-1.5v15c-3.5-1-6-.5-9.6 1.2-3.6-1.7-6.1-2.2-9.6-1.2zM12 6v14.8M15.2 4.9v7l1.9-1.6 1.7.8v-7" /></>}
    {mark === 'prints' && <><path d="m3.4 16-1.6-11.1L17 2.7l.5 3.1M6.5 7.2l15.8 1.4-1.1 13L5.4 20.3zM5.7 17.7l5.6-4.7 2.9 3 2.2-1.6 4.9 4.6" /><circle cx="17.8" cy="11.8" r=".95" /></>}
    {mark === 'settings' && <><path d="M2 5h3m5 0h12M2 12h12m5 0h3M2 19h5m5 0h10" /><circle cx="7.5" cy="5" r="2.3" /><circle cx="16.5" cy="12" r="2.3" /><circle cx="9.5" cy="19" r="2.3" /></>}
    {mark === 'next' && <path d="M2 12h19m-7-6 7 6-7 6" />}
    {mark === 'prev' && <path d="M22 12H3m7 6-7-6 7-6" />}
    {mark === 'pause' && <path strokeWidth="3" d="M8 5v14M16 5v14" />}
    {mark === 'close' && <path d="m5 5 14 14M19 5 5 19" />}
  </svg>;
}
