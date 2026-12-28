'use client';

import { useEffect } from 'react';
import './preview-shell.css';

export default function KarwalPreview() {
  useEffect(() => {
    document.title = 'Papa · The Last Light of Karwal';
    import('../../papa-ui/preview.js').catch(() => {
      const status = document.getElementById('loading');
      if (status) status.textContent = 'The game could not load. Refresh to try again.';
    });
  }, []);

  return (
    <main className="karwal-preview">
      <canvas aria-label="Karwal" />
      <div id="ui" />
      <div id="loading" role="status">Lighting the courtyard…</div>
    </main>
  );
}
