// A fight to the finish against one swordfighter, sword and shield only.
export default async (h) => {
  const { page, open, ready } = h; await open('?debug&q=probe&scene=lab&spawn=duel'); await ready(); let s = await h.until((q) => q.phase === 'play' && !q.busy, 'play'); await page.keyboard.press('F3'); await h.watch(); const foe = (q) => q.foes.find((f) => f.type === 'thornguard'), full = foe(s).hp; let cut = false;
  for (let i = 0; i < 260 && foe(s) && s.phase !== 'dead'; i++) {
    const f = foe(s); if (s.lock !== 'thornguard') { await h.head(s, f.x, f.z); s = f.d < 260 ? await h.tap('q') : await h.look(); continue; }
    if (/windup|attack/.test(f.state) && f.d < 130) await h.keys(['k']); else if (f.d > 62) await h.keys(['w']); else { await h.keys([]); await h.tap('j'); } s = await h.look();
    if (!cut && foe(s) && foe(s).hp < full) { cut = true; h.ok('a connecting swing does damage', true, `enemy hp ${full} → ${foe(s).hp}`); await h.shot('1-damage'); }
  } await h.keys([]); if (!cut) h.ok('a connecting swing does damage', false); s = await h.look(); h.ok('the enemy is beaten', !foe(s) && s.hp > 0, `health left ${s.hp}`); const seen = await h.states('thornguard');
  h.ok('it patrolled, noticed you, sized you up and reacted', [/patrol/, /detect/, /approach|hold/, /react|block|evade|recover/].every((r) => seen.some((x) => r.test(x))), seen.join(' ')); await h.shot('2-beaten');
};
