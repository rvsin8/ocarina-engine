import type { Panel } from '@gameplay/papa/panel';
import { CHAPTER_NAMES, MEMORIES, photo } from '@web/lib/memories';
import { CHAPTERS } from '@gameplay/papa/stage';
import { useUI } from '@web/lib/store';

const pc = (v: number) => `${(Math.max(0, Math.min(1, v)) * 100).toFixed(1)}%`;
const hour = (h: number) => { const m = Math.floor((h % 24) * 60 + 0.01), q = Math.floor(m / 60); return `${((q + 11) % 12) + 1}:${String(m % 60).padStart(2, '0')}`; };
/** A page of the album: a print with a white edge, held by its corners. */
export function Print({ id, slot, small }: { id: string; slot: number; small?: boolean }) { const m = MEMORIES[id] ?? ['', id], own = id.startsWith('p-') ? photo.get(slot, id) : null; return <figure className={small ? 'print small' : 'print'}><img src={own ?? `memories/${id}.webp`} alt="" width={600} height={400} loading="lazy" onError={(e) => { const image = e.currentTarget;
    if (image.src.startsWith('data:')) image.src = `memories/${id}.webp`;
    else image.style.visibility = 'hidden'; }} /><figcaption><b lang="pa">{m[0]}</b><span>{m[1]}</span></figcaption></figure>; }
const smudge = (t: string) => t.split(/(■+)/).map((x, i) => (x.startsWith('■') ? <i key={i} className="smudge" aria-label="unreadable" /> : x));
const MOOD: Record<string, string> = { fresh: 'Awake', steady: 'Steady', worn: 'Worn', raw: 'Running on nothing' };
const FACT: Record<string, string> = { money: 'the fare', land: 'the field', leaving: 'that you are going' };
const HOMES: Record<string, string> = { bebe: 'Bebe, rolling pinni', deepo: 'Deepo, with your coat', bapu: 'Bapu ji, doing sums', all: 'All of you, one cot' };
const TELL: Record<string, [string, number]> = { push: ['Give way', 180], pull: ['Drive in', 0], left: ['Step right', 90], right: ['Step left', 270] };

export function PanelView({ p, pad }: { p: Panel; pad: string }) {
  const slot = useUI((s) => s.slot), subs = useUI((s) => s.settings.subs); if (!p) return null;
  switch (p.kind) {
    case 'card': { const c = CHAPTERS[p.ch - 1], n = CHAPTER_NAMES[p.ch - 1]; return <header className="chapter" data-out={p.left < 14}>
      <div className="chapter-words">
        <span className="chapter-count">Chapter <span lang="pa" className="numeral">{n[0]}</span></span>
        <h2 lang="pa">{n[1]}</h2>
        <p className="en">{n[2]}</p>
        <p className="when">{c?.when}</p>
      </div>
    </header>; }
    case 'memory': return <div className="kept" data-out={p.left < 12} data-testid="memory"><Print id={p.id} slot={slot} /></div>;
    case 'keep': return <div className="finder" data-what={p.what}><i /><i /><i /><i /><p>{p.label}</p><div className="reel" role="progressbar" aria-valuenow={Math.round(p.fill * 100)} aria-valuemin={0} aria-valuemax={100}><b style={{ width: pc(p.fill) }} /></div><small>{p.what === 'picture' ? 'Hold still' : p.steady ? 'The reel is turning. Hold still' : 'Hold still, the tape can hear you'}</small></div>;
    case 'cricket': return <div className="score"><strong>{p.runs}</strong><span>of {p.need}</span><div className="ballway"><b style={{ left: pc(p.swing) }} data-now={p.swing > 0.82} /><i /></div><p aria-live="polite">{p.call}</p></div>;
    case 'beat': return <div className="pulse"><b lang="pa">{p.pa}</b><div className="track"><i style={{ left: pc(p.from), width: pc(p.to - p.from) }} /><u style={{ left: pc(p.mark) }} data-in={p.mark >= p.from && p.mark <= p.to} /></div><p>{p.label}<span>{p.done} of {p.need}</span></p></div>;
    case 'bout': return <div className="bout"><p className="round">{p.round}</p><div className="grip" aria-label={`Grip ${Math.round(p.grip * 100)}`}><i style={{ left: pc((p.grip + 1) / 2) }} /><span>{p.them}</span><span>You</span></div>{p.tell ? <div className="hold" data-late={p.ring <= 0.42}><svg viewBox="-50 -50 100 100" width="150" height="150" aria-hidden="true"><circle r="24" /><circle r={24 + p.ring * 22} className="closing" /><path d="M0 -15L11 5H4V15H-4V5H-11Z" transform={`rotate(${TELL[p.tell][1]})`} /></svg><p>{TELL[p.tell][0]}<small>push that way and press {pad} as the ring closes</small></p></div> : <p className="call" aria-live="polite">{p.call}</p>}</div>;
    case 'carry': return <div className="carry"><p>{p.pain > 0.75 ? 'Stop. Let him breathe.' : p.pain > 0.4 ? 'Slower.' : `${Math.round(p.far)} metres to the vaid`}</p><div className="track"><b style={{ width: pc(p.pain) }} data-bad={p.pain > 0.7} /></div></div>;
    case 'day': { const u = p.dusk ? (p.clock - 18) / 4 : (p.clock - 7) / 11, a = Math.PI * (1 - u); return <div className="day" data-dusk={p.dusk}><svg viewBox="0 0 200 74" width="230" height="85" aria-hidden="true"><path d="M12 66A88 60 0 0 1 188 66" /><circle cx={100 + 88 * Math.cos(a)} cy={66 - 60 * Math.sin(a)} r={p.dusk ? 6 : 8} /></svg><strong>{hour(p.clock)}</strong><span>{p.dusk ? 'The lamp goes out at ten' : 'Due at the bend by six'}</span>{p.dusk ? <ul>{p.home.map((h) => <li key={h.id} data-had={h.had} data-gone={!h.had && !h.left}>{HOMES[h.id]}</li>)}</ul> : p.knows.length > 0 && <dl>{p.knows.map((k) => <div key={k.who}><dt>{k.who}</dt><dd>{k.facts.map((f) => FACT[f]).join(', ')}</dd></div>)}</dl>}{p.heard && <p className="heard" aria-live="polite">{p.heard}</p>}</div>; }
    case 'cab': return <><div className="meter" data-mood={p.mood}><strong>${Math.max(0, Math.round(p.cash))}</strong><span>{hour(p.clock)}</span><p>{MOOD[p.mood]}</p><div className="track" aria-label="Tiredness"><b style={{ width: pc(p.tired) }} data-bad={p.tired > 0.8} /></div></div><div className="bearing"><svg viewBox="-20 -20 40 40" width="54" height="54" style={{ transform: `rotate(${(-p.bearing * 180) / Math.PI}deg)` }} aria-hidden="true"><path d="M0 -16L10 12L0 6L-10 12Z" /></svg><div><b>{p.fare}</b><span>{p.far < 6 ? 'Pull over here' : `${Math.round(p.far)} metres`}</span></div></div>{(p.bark || p.barkPa) && <div className="spoken bark">{p.barkPa && subs !== 'en' && <p className="pa" lang="pa">{p.barkPa}</p>}{(subs !== 'pa' || !p.barkPa) && <p className="en">{p.bark}</p>}</div>}</>;
    case 'cook': return <div className="kitchen"><div className="letter">{subs !== 'en' && <p className="pa" lang="pa">{smudge(p.notePa)}</p>}{subs !== 'pa' && <p className="en">{smudge(p.note)}</p>}</div>{p.phase === 'stir' ? <div className="stir"><div className="track"><b style={{ width: pc(p.fill) }} /></div><p>Turn the stick, or keep pressing {pad}</p></div> : <><ul className="shelf">{p.shelf.map((s, i) => <li key={s.id} className={i === p.pick ? 'on' : ''}>{subs !== 'en' && <b lang="pa">{s.pa}</b>}{subs !== 'pa' && <span>{s.en}</span>}</li>)}</ul><p className="recipe-hint">Step {p.step + 1} of {p.steps} · Move left or right, then press {pad}</p></>}</div>;
    case 'roof': { const k = innerWidth < innerHeight ? Math.tan((26 * Math.PI) / 180) / Math.tan((35.1 * Math.PI) / 180) : 1, h = innerHeight * k, w = h * 1.5, ok = p.near && Math.abs(p.turn) < 0.055; return <div className="roof"><svg width={w} height={h} viewBox="-150 -100 300 200" preserveAspectRatio="none" style={{ position: 'absolute', left: (innerWidth - w) / 2, top: (innerHeight - h) / 2 }} aria-hidden="true"><polygon points={[...p.line.map(([x, y]) => `${x * 150},${-y * 100}`), '150,40', '-150,40'].join(' ')} data-ok={ok} /><polyline points={p.line.map(([x, y]) => `${x * 150},${-y * 100}`).join(' ')} data-ok={ok} /></svg><p aria-live="polite">{ok ? 'Hold it there.' : p.near ? (p.turn > 0 ? 'Turn right a little' : 'Turn left a little') : 'Step until the roofs are the right size'}{ok && <span className="track"><b style={{ width: pc(p.held) }} /></span>}</p></div>; }
    case 'book': { const q = p.pages[p.page]; return <div className="ledger" key={p.page}><h2>{q.title}</h2>{q.lines.map((l) => <p key={l}>{l}</p>)}<small>Page {p.page + 1} of {p.pages.length}. {p.page < p.pages.length - 1 ? `${pad} turns the page` : `${pad} closes the book`}</small></div>; }
    case 'end': { const l = p.lines[p.i]; return <div className="closing" key={p.i}><Print id={l.art} slot={slot} /><div className="spoken">{subs !== 'en' && <p className="pa" lang="pa">{l.pa}</p>}{subs !== 'pa' && <p className="en">{l.en}</p>}</div></div>; }
  }
}
