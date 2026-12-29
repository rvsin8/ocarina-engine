import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { Session } from '@web/lib/session';
import { Scratch } from './Front';

/** Both the letter and the winter tale keep a failed save open for recovery. */
export function JourneyActions({ session, story, children }: { session: Session; story?: boolean; children?: ReactNode }) {
  const [note, setNote] = useState('');
  const [error, setError] = useState(() => session.game.store && (session.store.problem === 'storage' || session.store.problem === 'changed') ? session.saveError : '');
  const recovery = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (error) recovery.current?.scrollIntoView({ block: 'end' });
  }, [error]);
  const [confirm, setConfirm] = useState(false);
  const style = story ? 'line' : undefined, mark = story && <Scratch />;
  const result = (message: string | null, copy = false) => {
    setConfirm(false);
    setError(message ?? '');
    setNote(message ? 'Retry save' : session.saveLabel + (copy ? ` · Journey ${session.game.slot + 1}` : ''));
  };
  return <>
    {session.game.store && <button className={style} onClick={() => result(session.save() ? null : session.saveError)} data-testid="save" aria-live="polite">{mark}{note || 'Save'}</button>}
    {children}
    <button className={style} onClick={() => { if (!session.quit()) result(session.saveError); }}>
      {mark}{!session.game.store ? 'Back to title' : session.store.sessionOnly ? 'Keep in tab and close' : story ? 'Save and close' : 'Save and quit'}
    </button>
    {error && <div className="save-recovery" ref={recovery}>
      <p role="alert">{error}</p>
      <button className={style} onClick={() => result(session.saveCopy(), true)}>{mark}Save in an empty slot</button>
      <button className={style} onBlur={() => setConfirm(false)} onClick={() => confirm ? session.quit(true) : setConfirm(true)}>
        {mark}{confirm ? 'Discard unsaved progress?' : 'Leave without saving'}
      </button>
    </div>}
  </>;
}
