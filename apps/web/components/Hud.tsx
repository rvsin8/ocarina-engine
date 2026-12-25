import { useEffect, useRef } from 'react';
import type { Session } from '@web/lib/session';
import { useUI } from '@web/lib/store';
import { Cap, Heart, Icon } from './icons';

function Reticle({ session }: { session: Session }) {
  const el = useRef<HTMLDivElement>(null), hint = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const f = (s: Session) => {
      const l = s.game.player.lock, w = s.world!, put = (e: HTMLDivElement | null, a: typeof l.target, up: number) => { if (!e) return; const p = a && !s.game.dialogue.open && !a.dead ? w.project({ x: a.pos.x, y: a.pos.y + (a.focus?.height ?? 40) + up, z: a.pos.z }) : null; e.style.opacity = p ? '1' : '0'; if (p) { e.style.transform = `translate(${p.x * innerWidth}px, ${p.y * innerHeight}px) scale(${Math.min(1.3, Math.max(0.55, 240 / p.d))})`; e.dataset.foe = String(!!a!.focus?.hostile); } };
      put(el.current, l.target, 0); put(hint.current, l.target && l.mode === 'hold' ? null : l.hint, 26);
    }; session.hooks.add(f); return () => { session.hooks.delete(f); };
  }, [session]);
  return <><div ref={el} className="reticle" data-testid="reticle"><i /><i /><i /><i /></div><div ref={hint} className="hint"><svg width="26" height="20" viewBox="0 0 26 20" aria-hidden="true"><path d="M3 4l10 11L23 4l-10 4z" /></svg></div></>;
}
export function Hud({ session }: { session: Session }) {
  const h = useUI((s) => s.hud), toasts = useUI((s) => s.toasts), banner = useUI((s) => s.banner), talk = useUI((s) => s.talk), pad = h.device === 'pad', n = Math.ceil(h.maxHealth / 4), low = h.health <= 4;
  return (
    <div className={`hud ${h.cinematic || talk ? 'quiet' : ''}`}>
      <div className="danger-vignette" data-low={low && !h.cinematic && !talk} aria-hidden="true" />
      <Reticle session={session} />
      <div className="tl">
        <div className={`hearts ${low ? 'low' : ''}`} role="img" aria-label={`Health ${h.health / 4} of ${n} hearts`} data-testid="hearts" data-health={h.health}>{Array.from({ length: n }, (_, i) => <Heart key={i} q={Math.max(0, Math.min(4, h.health - i * 4))} />)}</div>
        <p className="goal" data-testid="objective">{h.objective}</p>
      </div>
      <div className="bl"><span className="count"><Icon id="coin" />{h.coins}</span>{h.keys > 0 && <span className="count"><Icon id="key" />{h.keys}</span>}{h.bossKey && <span className="count"><Icon id="bosskey" /></span>}</div>
      <div className="br">
        <div className="slot"><Icon id="snack" size={26} /><b>{h.snacks}</b><Cap k={pad ? '↓' : 'H'} /></div>
        {h.item && <div className="slot"><Icon id={h.item} size={30} /><Cap k={pad ? 'Y' : 'F'} /></div>}
      </div>
      {h.prompt && !talk && <div className="prompt" data-testid="prompt"><Cap k={pad ? 'A' : 'Space'} />{h.prompt}</div>}
      {h.boss >= 0 && <div className="boss"><span>The Hollow Warden</span><div><i style={{ width: `${h.boss * 100}%` }} /></div></div>}
      {banner && <div className="banner" key={banner.id}><h2>{banner.text}</h2></div>}
      <div className="toasts" aria-live="polite">{toasts.map((t) => <div className="toast" key={t.id}><Icon id={t.icon} size={30} /><div><b>{t.text}</b>{t.sub && <span>{t.sub}</span>}</div></div>)}</div>
      <div className="bars" data-on={h.cinematic} />
    </div>
  );
}
