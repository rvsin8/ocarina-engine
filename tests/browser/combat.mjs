// Lock on, trade blows with a swordfighter, watch it think.
export default async (h) => {
  const { page, open, ready } = h; await open('?debug&q=probe&scene=lab&spawn=duel'); await ready(); let s = await h.until((q) => q.phase === 'play' && !q.busy, 'play'); await page.keyboard.press('F3'); await h.frames(2);
  const foe = (q) => q.foes.find((f) => f.type === 'thornguard'); await h.watch(); const full = foe(s).hp, note = (q) => q; h.ok('the enemy starts on patrol', foe(s).state === 'patrol', foe(s).state);
  // A swing at thin air must not hurt anyone, however near they stand in the actor list.
  await h.tap('j'); s = note(await h.frames(5)); h.ok('a swing out of reach does nothing', foe(s).hp === full && foe(s).d > 120, `${foe(s).d.toFixed(0)} units away, hp ${foe(s).hp}`);
  for (let i = 0; i < 60 && foe(s).d > 190; i++) { await h.head(s, foe(s).x, foe(s).z); s = note(await h.look()); } await h.keys([]);
  for (let i = 0; i < 12 && s.lock !== 'thornguard'; i++) { await h.head(s, foe(s).x, foe(s).z); await h.keys([]); s = note(await h.tap('q')); } h.ok('Q locks on', s.lock === 'thornguard', s.lock); await h.frames(3); h.ok('the target marker shows', (await page.$('[data-testid="reticle"]')) !== null); await h.shot('1-lock-on');
  const face = () => { const f = foe(s), a = Math.atan2(f.x - s.x, f.z - s.z) - s.yaw; return Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); }; await h.keys(['d']); s = note(await h.frames(4)); const mid = { ...s }; await h.keys([]); h.ok('strafing keeps facing the target', face() < 0.5, `${(face() * 57.3).toFixed(0)}° off, ${mid.state}`);
  // Stand still: a real opponent takes its turn.
  const hp0 = s.hp; for (const t0 = s.tick; s.tick < t0 + 500 && s.hp === hp0; ) s = note(await h.look()); h.ok('the enemy attacks and lands a blow', s.hp < hp0, `health ${hp0} → ${s.hp}`); await h.shot('2-hit');
  await h.keys(['k']); const hp1 = (await h.frames(3)).hp; let blocked = false; for (const t0 = s.tick; s.tick < t0 + 500 && !blocked; ) { s = note(await h.look()); if (foe(s)?.state === 'attack') { for (const t1 = s.tick; s.tick < t1 + 24; ) s = note(await h.look()); blocked = s.hp === hp1; if (s.hp < hp1) break; } } h.ok('a raised shield stops the next one', blocked, `health ${hp1} → ${s.hp}`); await h.shot('3-block'); await h.keys([]);
};
