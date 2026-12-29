import { mkdtemp, rm, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

export default async ({ ok }) => {
  const dir = await mkdtemp(join(tmpdir(), 'papa-replay-'));
  const run = async (...args) => {
    const { stdout, stderr } = await promisify(execFile)(process.execPath, args, { timeout: 420000 });
    if (stderr) console.error(stderr);
    return stdout;
  };
  try {
    const path = join(dir, 'campaign.json');
    await run('--import', 'tsx', 'tools/papa/record.ts', path);
    const { end, marks, ticks } = JSON.parse(await readFile(path, 'utf8'));
    const order = [...new Set(marks.map(([, beat]) => Number(beat.split('.')[0])))];
    ok('one recorded journey spans all eight chapters and returns to Karwal',
      order.join() === '1,2,3,4,5,6,7,8,9' && end.ch === 9 && end.scene === 'k-lohri', ticks + ' inputs');
    const log = await run('tools/papa/film.mjs', 'check', path);
    ok('the built page replays those inputs to the same ending', log.includes('same ending after ' + ticks + ' ticks'), log.trim());
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
};
