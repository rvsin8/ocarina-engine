// Executed once in a fresh, fixed-clock village preview. No persistence.
export async function checkControls() {
  const key=(key,type='keydown')=>window.dispatchEvent(new KeyboardEvent(type,{key,cancelable:true}));
  const screen=expected=>{
    const actual=window.papa.info().screen;
    if(actual!==expected) throw Error('Expected '+expected+', got '+actual);
  };
  const ui=document.querySelector('.papa-ui');
  const active=()=>document.activeElement?.dataset?.act;
  const before=window.papa.info();
  screen('title');
  if(active()!=='start') throw Error('No initial focus');
  key('ArrowDown'); key('Enter'); screen('album');
  key('ArrowRight'); key('Enter'); screen('hud');
  key('m'); screen('map'); key('i'); screen('inventory'); key('j'); screen('journal');
  key('Escape'); screen('hud');
  window.papa.show('title');
  ui.querySelector('[data-act=settings]').click();
  screen('settings');
  ui.querySelector('[data-act=size]').click();
  ui.querySelector('[data-act=size]').click();
  ui.querySelector('[data-act=motion]').click();
  if(!ui.classList.contains('pu-still')) throw Error('Reduced motion missing');
  window.papa.show('dialogue');
  const text=ui.querySelector('.pu-dialogue p');
  if(!text.textContent || text.getBoundingClientRect().bottom>innerHeight) throw Error('Subtitle clipped');
  const font=parseFloat(getComputedStyle(text).fontSize);
  if(font<parseFloat(getComputedStyle(ui).fontSize)*1.7) throw Error('Subtitle size did not change');
  key('Enter'); screen('hud');
  key('w');
  // Let the existing opening camera shot run its full length.
  for(let i=0;i<16;i++){
    await new Promise(resolve=>requestAnimationFrame(resolve));
    window.papa.frame(.2);
  }
  key('w','keyup');
  const after=window.papa.info();
  if(after.tick<=before.tick || (after.hero.x===before.hero.x && after.hero.z===before.hero.z)) {
    throw Error('No movement '+JSON.stringify(after));
  }
  return {tickBefore:before.tick,tickAfter:after.tick,largestSubtitlePx:font,
    heroBefore:before.hero,heroAfter:after.hero,shaderErrors:after.shaderErrors};
}
