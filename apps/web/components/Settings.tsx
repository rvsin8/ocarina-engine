import type { Session } from '@web/lib/session';
import { Settings, useUI } from '@web/lib/store';
const Seg = <T extends string | number | boolean>({ label, value, opts, on }: { label: string; value: T; opts: [T, string][]; on: (v: T) => void }) => <fieldset><legend>{label}</legend><div className="seg">{opts.map(([v, n]) => <button key={String(v)} aria-pressed={v === value} onClick={() => on(v)}>{n}</button>)}</div></fieldset>;
const Range = ({ label, value, min, max, step, on }: { label: string; value: number; min: number; max: number; step: number; on: (v: number) => void }) => <label className="range"><span>{label}</span><input type="range" min={min} max={max} step={step} value={value} onChange={(e) => on(+e.target.value)} /></label>;
export function SettingsPanel({ session }: { session: Session }) {
  const s = useUI((x) => x.settings), q = useUI((x) => x.quality), up = (p: Partial<Settings>) => session.setSettings(p);
  return <div className="settings">
    <Seg label={`Graphics${s.quality === 'auto' ? ` (now ${q})` : ''}`} value={s.quality} opts={[['auto', 'Auto'], ['low', 'Low'], ['medium', 'Medium'], ['high', 'High'], ['ultra', 'Ultra']]} on={(v) => up({ quality: v })} />
    <Seg label="Subtitles" value={s.subs} opts={[['both', 'ਗੁਰਮੁਖੀ and English'], ['en', 'English'], ['pa', 'ਗੁਰਮੁਖੀ']]} on={(v) => up({ subs: v })} />
    <Seg label="Text size" value={s.text} opts={[['m', 'Regular'], ['l', 'Large']]} on={(v) => up({ text: v })} />
    <Seg label="Touch controls" value={s.touch} opts={[['auto', 'When needed'], ['on', 'Always'], ['off', 'Never']]} on={(v) => up({ touch: v })} />
    <Seg label="Motion" value={s.calm} opts={[[false, 'Full'], [true, 'Calmer camera and pages']]} on={(v) => up({ calm: v })} />
    <Seg label="Target button" value={s.lockMode} opts={[['switch', 'Press once'], ['hold', 'Hold down']]} on={(v) => up({ lockMode: v })} />
    <Seg label="Camera follows" value={s.assist} opts={[[0, 'Never'], [1, 'While moving'], [2, 'Always']]} on={(v) => up({ assist: v as 0 | 1 | 2 })} />
    <Seg label="Look up and down" value={s.invertY} opts={[[false, 'Normal'], [true, 'Inverted']]} on={(v) => up({ invertY: v })} />
    <Range label="Mouse speed" value={s.sensitivity} min={0.3} max={2.5} step={0.1} on={(v) => up({ sensitivity: v })} /><Range label="Music" value={s.music} min={0} max={1} step={0.05} on={(v) => up({ music: v })} /><Range label="Sounds" value={s.sfx} min={0} max={1} step={0.05} on={(v) => up({ sfx: v })} />
    <p className="rights">Village lanes and canal: © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap contributors</a>, ODbL. Building footprints: Google Open Buildings 2.5D Temporal, <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a>, simplified to rectangles.</p>
  </div>;
}
