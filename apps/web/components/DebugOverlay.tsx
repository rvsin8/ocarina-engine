import { useEffect, useRef } from 'react';
import { Cat } from '@engine/core/actor';
import type { Session } from '@web/lib/session';
/** F3: live state of every system, plus a state label over each enemy. */
export function DebugOverlay({ session }: { session: Session }) {
  const box = useRef<HTMLPreElement>(null), tags = useRef<HTMLDivElement>(null);
  useEffect(() => { let n = 0; const f = (s: Session) => {
    const g = s.game, w = s.world!, foes = [...g.actors.in(Cat.Enemy), ...g.actors.in(Cat.Boss)].filter((a) => !a.dead), T = tags.current!; while (T.children.length < foes.length) T.appendChild(document.createElement('span')); while (T.children.length > foes.length) T.lastChild!.remove();
    foes.forEach((a, i) => { const e = T.children[i] as HTMLElement, p = a.toPlayer < 900 ? w.project({ x: a.pos.x, y: a.pos.y + 84 * (a.view?.scale ?? 1), z: a.pos.z }) : null; e.style.display = p ? '' : 'none'; if (p) { e.textContent = a.debug; e.style.transform = `translate(${p.x * innerWidth}px, ${p.y * innerHeight}px) translate(-50%, -100%)`; } });
    if (n++ % 8) return; const p = g.player, c = g.camera; box.current!.textContent = [`${s.fps.toFixed(0)} fps  frame ${s.frameMs.toFixed(1)} ms  worst ${s.worst.toFixed(0)} ms`, `sim ${g.stats.simMs.toFixed(2)} ms/tick  max ${g.stats.simMax.toFixed(2)}  dropped ${g.loop.dropped}`, `${w.info.calls} draws  ${(w.info.triangles / 1000).toFixed(0)}k tris  ${w.quality.id}`, `tick ${g.tick}  scene ${g.sceneId}  phase ${g.phase}`, '', `player ${p.debug}`, `pos ${p.pos.x.toFixed(0)} ${p.pos.y.toFixed(0)} ${p.pos.z.toFixed(0)}  yaw ${(p.yaw * 57.3).toFixed(0)}`, `lock ${p.lock.target?.type ?? (p.lock.parallel ? 'parallel' : 'none')}  chain ${p.chain}  safe ${p.safe}`, `camera ${c.mode}  dist ${c.cur.dist.toFixed(0)}  pitch ${(c.cur.pitch * 57.3).toFixed(0)}`, '', ...foes.sort((a, b) => a.toPlayer - b.toPlayer).slice(0, 8).map((a) => `${a.type} ${a.debug}  ${a.toPlayer.toFixed(0)}u`)].join('\n');
  }; session.hooks.add(f); return () => { session.hooks.delete(f); }; }, [session]);
  return <><pre className="debug" ref={box} data-testid="debug" /><div className="tags" ref={tags} /></>;
}
