import { useEffect, useRef } from 'react';
import { Etching } from './Cover';
import { Scratch } from './Front';
import { Btn } from '@engine/input/input';
import type { Session } from '@web/lib/session';
import { useUI } from '@web/lib/store';

/** Thumb stick on the left, the view on the right, and only the buttons this moment has a use for. Every finger is tracked by its own id, so walking, looking and pressing can all happen at once. */
export function TouchPad({ session }: { session: Session }) {
  const h = useUI((s) => s.hud), talk = useUI((s) => s.talk), stick = useRef<HTMLDivElement>(null), knob = useRef<HTMLSpanElement>(null), ids = useRef({ stick: -1, look: -1, x: 0, y: 0, held: new Map<number, number>() });
  const invert = useUI((s) => s.settings.invertY);
  const t = session.touch; useEffect(() => { const clear = () => { t.clear(); ids.current.stick = ids.current.look = -1; ids.current.held.clear(); if (knob.current) knob.current.style.transform = ''; }, hide = () => { if (document.hidden) clear(); }; window.addEventListener('blur', clear); document.addEventListener('visibilitychange', hide); return () => { clear(); window.removeEventListener('blur', clear); document.removeEventListener('visibilitychange', hide); }; }, [t]);
  const grab = (e: React.PointerEvent) => { e.preventDefault(); e.stopPropagation(); try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ } session.audio.unlock(); };
  const axis = (e: React.PointerEvent) => { const r = stick.current!.getBoundingClientRect(), reach = r.width * 0.34; let x = (e.clientX - r.x - r.width / 2) / reach, y = (e.clientY - r.y - r.height / 2) / reach; const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; } if (knob.current) knob.current.style.transform = `translate(${x * reach}px, ${y * reach}px)`; const k = Math.min(1, m), g = k ? Math.max(0, (k - 0.12) / 0.88) / k : 0; t.stickX = x * g; t.stickY = -y * g; };
  const letGo = (e: React.PointerEvent) => { const q = ids.current; if (e.pointerId === q.stick) { q.stick = -1; t.stickX = t.stickY = 0; if (knob.current) knob.current.style.transform = ''; } if (e.pointerId === q.look) q.look = -1; const b = q.held.get(e.pointerId); if (b) { q.held.delete(e.pointerId); if (![...q.held.values()].includes(b)) t.setButton(b, false); } };
  const button = (b: number, label: string, cls = '') => <button className={cls} onPointerDown={(e) => { grab(e); ids.current.held.set(e.pointerId, b); t.setButton(b, true); }} onPointerUp={letGo} onPointerCancel={letGo} onLostPointerCapture={letGo}>
    {label === 'Whistle' && <Scratch />}{label}{label === 'Skip' && <Etching mark="next" />}
  </button>;
  const story = h.story, panel = h.panel, wheel = panel?.kind === 'cab', bike = story && h.riding;
  const whistle = !panel || panel.kind === 'day' || panel.kind === 'carry';
  const cues = {
    card: 'Skip', beat: 'Press', cricket: 'Swing', bout: 'Counter', roof: 'Put down',
    cook: panel?.kind === 'cook' && panel.phase === 'stir' ? 'Stir' : 'Add',
    book: panel?.kind === 'book' && panel.page === panel.pages.length - 1 ? 'Close' : 'Turn page',
    end: 'Next',
  };
  const cue = panel && Object.hasOwn(cues, panel.kind) ? cues[panel.kind as keyof typeof cues] : h.prompt;
  return <div className="touch" data-testid="touch" data-dialogue={!!talk} data-panel={panel?.kind}>
    <div className="look" aria-hidden="true" onPointerDown={(e) => { grab(e); if (talk) { if (!talk.done || !talk.choices.length) session.press(); return; } if (ids.current.look >= 0) return; Object.assign(ids.current, { look: e.pointerId, x: e.clientX, y: e.clientY }); }} onPointerMove={(e) => { const q = ids.current; if (e.pointerId !== q.look) return; t.look(-(e.clientX - q.x) * 0.006, (e.clientY - q.y) * (invert ? -0.006 : 0.006)); q.x = e.clientX; q.y = e.clientY; }} onPointerUp={letGo} onPointerCancel={letGo} onLostPointerCapture={letGo} />
    <div hidden={panel?.kind === 'end'} ref={stick} className="stick" role="group" aria-label="Move" onPointerDown={(e) => { grab(e); if (ids.current.stick >= 0) return; ids.current.stick = e.pointerId; axis(e); }} onPointerMove={(e) => { if (e.pointerId === ids.current.stick) axis(e); }} onPointerUp={letGo} onPointerCancel={letGo} onLostPointerCapture={letGo}>
      <svg aria-hidden="true" className="bearings" viewBox="0 0 100 100">
        <path d="m46 12 4-5 4 5m34 34 5 4-5 4M54 88l-4 5-4-5M12 54l-5-4 5-4" />
        <circle cx="50" cy="50" r="34" strokeDasharray="1 4.34" />
      </svg>
      <span ref={knob} /></div>
    {!talk && <div className="thumbs" data-story={story} data-riding={bike}>{story ? <>{(wheel || bike) && button(Btn.Attack, wheel ? 'Horn' : 'Bell')}{whistle && button(Btn.Recenter, session.game.sceneId.startsWith('gate-') ? 'Again' : 'Whistle')}{button(Btn.Action, cue || 'Act', cue ? 'main live' : 'main')}</> : <>{button(Btn.Guard, 'Guard')}{button(Btn.Attack, 'Attack')}{button(Btn.Target, 'Target')}{button(Btn.Item, 'Item')}{button(Btn.Recenter, 'Centre')}{button(Btn.Action, h.prompt || 'Roll', 'main live')}</>}</div>}
    <button className="menu-key" onClick={() => session.pause()}><Etching mark="pause" />Menu</button>
  </div>;
}
