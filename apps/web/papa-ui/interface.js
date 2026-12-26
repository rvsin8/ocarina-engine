// Read-only presentation. No game imports, save writes or global style changes.
const esc = value => String(value ?? '').replace(/[&"<>]/g, c => ({'&':'&amp;', '"':'&quot;', '<':'&lt;', '>':'&gt;'})[c]);
const repeat = (n, make) => Array.from({length:n}, (_,i) => make(i)).join('');
const svg = (view, body, cls='') => `<svg class="${cls}" viewBox="${view}" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
const drawings = {
  coin:'<circle cx="16" cy="16" r="13"/><circle cx="16" cy="16" r="10" stroke-dasharray="1 3"/><path d="M16 9l5 7-5 7-5-7z" fill="currentColor"/>',
  key:'<path d="M18 16l-13 13-3-4 4-4 2 2 2-2-2-2 7-7a8 8 0 1 1 3 4Z"/><circle cx="22" cy="9" r="3"/>',
  snacks:'<path d="M4 14h24l-3 14H7zM10 18l1 7m5-7v7m6-7-1 7M6 14q-4-6 5-7l5-5q3 5 6 5 6 2 4 7M11 7q1 5 10 3"/>',
  lantern:'<path d="M8 11h16l-2 14H10ZM5 11l11-7 11 7M7 25h18M11 29h10M16 4V1M16 14q6 9 0 9t0-9Z"/>',
  disc:'<circle cx="16" cy="16" r="13"/><circle cx="16" cy="16" r="5"/><path d="M16 3q-6 4 0 8m0 10q6 4 0 8M3 16q4 6 8 0m10 0q4-6 8 0"/>',
  map:'<path d="M3 7l9-4 8 4 9-4v22l-9 4-8-4-9 4ZM12 3v22m8-18v22M7 15l3-3m-3 0 3 3m4-1 3 2m5 2 4-4"/>',
  journal:'<path d="M9 3h17v21H9a3 3 0 0 0 0 6h17M6 27V6q0-3 3-3m14 21v6M11 3v21M18 8l4 5-4 5-4-5z"/>',
  inventory:'<path d="M11 9V7a5 4 0 0 1 10 0v2M5 14l-2 10q0 5 6 5h14q6 0 6-5l-2-10M6 9h20l2 5-9 5-3 5-3-5-9-5zM16 15v4"/>',
  album:'<path d="M10 2h18v22H10zM7 7H4v23h18v-3M10 17l6-6 7 7 5-5"/><circle cx="22" cy="8" r="2"/>',
  next:'<path d="M4 16h24l-9-8m9 8-9 8"/>',
};
const icon = id => svg('0 0 32 32', drawings[id] || drawings.inventory,'pu-icon');
const flower = svg('-19 -19 38 38',repeat(8,i=>`<g transform="rotate(${i*45})"><path d="M0-17L-4-11 0-5 4-11Z"/><path d="M0-15L-2-11 0-9 2-11Z" fill="currentColor"/></g>`)+'<path d="M0-3L3 0 0 3-3 0Z" fill="currentColor"/>','pu-flower');
const ornament = svg('-160 -29 320 58',[-1,1].map(side=>`<g transform="scale(${side} 1)">
  <path d="M27 0H156M43-3H99L113 0 99 3H43" stroke-width=".7"/><path d="M28 0L37 -6 46 0 37 6Z" fill="#14231d"/>
  <path d="M33 0L37-3 41 0 37 3Z" fill="currentColor"/>${repeat(6,i=>`<path d="M${53+i*7} -6l3-3m-3 15 3 3"/>`)}</g>`).join('')+
  repeat(8,i=>`<g transform="rotate(${i*45})"><path d="M0-26L-6-14 0-6 6-14Z"/><path d="M0-21L-3-14 0-9 3-14Z" fill="currentColor"/></g>`)+
  '<path d="M0-4L4 0 0 4-4 0Z" fill="currentColor"/>','pu-ornament');
const names = {field:'Amber Downs', village:'Lantern Cove', hollow:'The Hollow',longhouse:'The Long House'};
const place = s => names[s] || s || '';
const pages = {journal:'Journal',map:'Map',inventory:'Inventory',album:'Family album'};
const label = (x,y,text) => `<text x="${x}" y="${y}">${text}</text>`;

// A regional chart. Labels refer to the hand-authored scenes, not GPS positions.
function chart(scene) {
  const tree = (x,y,n) => repeat(n,i => {
    const a = x+(i*31)%103, b = y+i*27%39;
    return `<g transform="translate(${a} ${b})"><path d="M0-16L-7 0 0-2 7 0Z" fill="#739177"/><path d="M0-9v14m-6 0h10"/></g>`;
  });
  const mountain = (x,y) => `<g transform="translate(${x} ${y})"><path d="M-50 1L-24-27 -15-24 0-53 18-24 25-34 52 0" fill="#ece2bb"/><path d="M0-53l-3 22 7 10-6 4L17 0l-8-19 6-4Z" fill="#809887"/><path d="M-25-26l-7 19 15-9m-1 12 6-6m29-2 8-21m4 18 6 8"/></g>`;
  const house = (x,y) => `<g transform="translate(${x} ${y})"><path d="M-12 1v-18h23V1Z" fill="#f6dfac"/><path d="M-15-17v-5h28v5ZM-3 1v-9a3 3 0 0 1 6 0V1" fill="#b66343"/><path d="M-8-10v4m15-4v4"/></g>`;
  const river = 'M-15 214Q110 165 230 225T470 216T820 235';
  const marks = {'Lantern Cove':[411,381], 'The Long House':[337,368],'Amber Downs':[410,177],'The Hollow':[464,89]};
  const pin = marks[place(scene)];
  return svg('0 0 800 444',`
    <g stroke="#3f5749" stroke-width="1.6">
      ${[54,136,228,277,358,438,525,611,695,753].map((x,i)=>mountain(x,65+(i*13%45))).join('')}
      ${tree(61,136,13)+tree(548,145,14)+tree(92,350,13)+tree(585,365,15)}
      <path d="${river}" stroke="#6c8d83" stroke-width="18"/><path d="${river}" stroke="#8bb0a6" stroke-width="14"/>
      <path d="${river}" stroke="#fff2cd" stroke-dasharray="7 17"/>
      <path d="M566 222q40-52 106-33t67 42q-20 47-94 33t-79-42Z" fill="#8bb0a6"/><ellipse cx="652" cy="227" rx="22" ry="9" fill="#f1d59d"/>
      ${tree(634,223,1)}
      <path d="M356 232l10-34 26 7-10 34Z" fill="#d2a574"/>
      ${repeat(5,i=>`<path d="M${365-i*1.8} ${202+i*6}l24 6"/>`)}
      <path d="M441 89q-21 50-49 68t-20 67q-21 66 24 96l9 53" stroke="#9a4f32" stroke-dasharray="4 7" stroke-width="3"/>
      <path d="M414 87v-33h8v6h8v-6h7v6h8v-6h8v33h-13v-12a6 6 0 0 0-12 0v12Z" fill="#c78a60"/>
      <path d="M222 301h28l-10-8 4-41h-11l-4 40Z" fill="#875f3e"/>
      <path d="M199 267q-23-30 13-32 8-32 33-13 36-6 33 25 13 22-25 25-8-14-16-3-14-8-38-2Z" fill="#849769"/>
      <path d="M233 270l-8-26m10 28 15-25m-8 16 19-7m-39-4-12-4m25 13 4-26"/>
      ${house(356,373)+house(381,379)+house(399,360)+house(425,370)+house(450,383)}
      ${repeat(9,i=>`<path d="M${506+i*9} ${327-i*2}l-18-40" stroke="#b59045" stroke-width="5"/>`)}
      <g transform="translate(709 119)"><circle r="25"/><path d="M0-30L7-6 29 0 7 6 0 30-6 5-29 0-6-5Z"/><path d="M0-30L0 0-6-5ZM29 0H0L7 6ZM0 30V0L-6 5ZM-29 0H0L-6-5Z" fill="currentColor"/></g>
    </g>
    ${label(710,80,'N')+label(435,118,'The Hollow')+label(485,191,'Amber Downs')+label(654,301,'Lake Island')+label(235,330,'Oak Hill')+label(402,414,'Lantern Cove')}
    ${pin? `<g transform="translate(${pin.join(' ')})"><circle r="15" fill="#9b4022" stroke="#fff4ca" stroke-width="3"/><path d="M0-9L6 0 0 9-6 0Z" fill="#fff2ce" stroke="none"/></g>`:''}`,'pu-chart');
}

const key = name => `<kbd>${esc(name)}</kbd>`;
const button = (id,body,extra='') => `<button type="button" data-act="${id}" ${extra}>${body}</button>`;
function title() {
  return `<div class="pu-title"><div class="pu-brand">${ornament}
    <h1>PAPA<span>The Last Light of Karwal</span></h1></div>
    <nav aria-label="Main menu">${[['start','Begin journey'],['album','Family album'],['settings','Settings']].map(([id,label])=>button(id,flower+label)).join('')}</nav>
  </div>`;
}

function hud(s,pad) {
  const maximum = Math.max(0,Math.ceil(s.maxHealth || 0));
  const health = repeat(maximum,i=>`<span style="--full:${Math.max(0,Math.min(1, s.health-i))*100}%">${flower}${flower}</span>`);
  return `<div class="pu-health pu-fades" role="img" aria-label="Health ${Number(s.health)} of ${maximum}">${health}</div>
    <div class="pu-shortcuts pu-fades">${['map','journal','inventory'].map((id,i)=> button(id,icon(id)+(pad?'':key(['M','J','I'][i])),`aria-label="${pages[id]}"`)).join('')}</div>
    <div class="pu-supplies pu-fades">${icon('coin')}${esc(s.coins)} ${s.keys?icon('key')+esc(s.keys):''}</div>
    ${s.action?`<div class="pu-prompt">${key(pad?'A':'E')}${esc(s.action)}</div>`:''}`;
}

function page(id,s,pad,subtitle,motion) {
  const back = button('back',key(pad?'B':'Esc')+'Back','class="pu-back"');
  if (id==='title') return title();
  if (id==='hud') return hud(s,pad);
  if (id==='dialogue') {
    const options=s.choices?.length ? s.choices.map((label,i)=>
      button('choice-'+i,flower+esc(label))).join('') :
      button('next',key(pad?'A':'Enter')+icon('next'),'aria-label="Advance dialogue"');
    return `<div class="pu-dialogue"><strong>${esc(s.speaker)}</strong><p aria-live="polite">${esc(s.dialogue)}</p>${options}</div>`;
  }
  let content = '';
  if (id==='map') content = `<div class="pu-map">${chart(s.scene)}<div>${flower}${esc(place(s.scene))}</div></div>`;
  if (id==='journal') content = `<article class="pu-leaf">${ornament}<h3>${esc(place(s.scene))}</h3><p>${esc(s.objective)}</p>${icon('lantern')}</article>`;
  if (id==='inventory') {
    const found = (s.items || []).map(item=>[item,null]);
    const list = [...found,['snacks',s.snacks],['key',s.keys],['coin',s.coins]];
    const labels = {key:'Keys',coin:'Coins',disc:'Disc',lantern:'Lantern',snacks:'Snacks'};
    content = `<dl class="pu-bag">${list.map(([id,count])=>`<div><dt>${icon(id)}${esc(labels[id] || id)}</dt><dd>${count===null?(s.equipped===id?'Equipped':''):esc(count)}</dd></div>`).join('')}</dl>`;
  }
  if (id==='album') {
    const cells = (s.slots || []).map((slot,i)=>button('slot-'+i,
      `<span class="pu-photo">${slot && !slot.empty && s.hero?`<img alt="" src="${esc(s.hero)}">`:flower}</span>
       <b>${esc(slot?.name || 'New journey')}</b><small>${esc(slot?.subtitle || 'Page '+(i+1))}</small>`));
    content = `<div class="pu-album">${cells.join('') || '<p>No journeys saved</p>'}</div>`;
  }
  if (id==='settings') content = `<div class="pu-settings">
    ${button('size',`Subtitles <span style="font-size:var(--pu-sub)">${['Standard','Large','Largest'][subtitle]}</span>`)}
    ${button('motion',`Menu motion <span>${motion?'Reduced':'System'}</span>`)}
  </div>`;
  return `<section class="pu-book"><header>${flower}<h2>${pages[id] || 'Settings'}</h2></header>
    <div class="pu-content">${content}</div>
    <footer>${back}${id!=='settings'&&id!=='album'?`<nav aria-label="Travel pages">${['journal','map','inventory'].map(p=>button(p,icon(p)+pages[p],p===id?'aria-current="page"':'')).join('')}</nav>`:''}</footer></section>`;
}

/** Mount in a dedicated overlay. The caller owns simulation, scene transitions and slot selection. */
export function mountUI(root, {onAction=()=>{}} = {}) {
  const ui = document.createElement('div');
  ui.className='papa-ui';
  root.append(ui);
  let data={}, screen='title', previous='title', size=0, motion=false, pad=false;
  let idle=0, frame=0, controllerState='', lastWake=-Infinity, lastView='';
  const find = name=>ui.querySelector(`[data-act="${name}"]`);
  const buttons = ()=>Array.from(ui.querySelectorAll('button'));
  const wake = () => {
    if (screen !== 'hud' || performance.now()-lastWake<200) return;
    lastWake=performance.now();
    clearTimeout(idle);
    ui.classList.remove('pu-idle');
    idle=setTimeout(()=>ui.classList.add('pu-idle'),4600);
  };
  function render(target) {
    // Position can change every tick. Rebuild the overlay only if visible text changes.
    const {health,maxHealth,coins,keys,action,slots,hero,snacks,items,equipped,scene,speaker,dialogue,objective}=data;
    const relevant = {hud:[health,maxHealth,coins,keys,action],album:[slots,hero],map:scene,
      inventory:[items,equipped,snacks,keys,coins],journal:[scene,objective],dialogue:[speaker,dialogue,data.choices]};
    const signature=JSON.stringify([screen,pad,size,motion,relevant[screen]]);
    if (signature===lastView) return;
    lastView=signature;
    const current = ui.contains(document.activeElement)?document.activeElement.dataset.act:null;
    ui.dataset.screen=screen;
    ui.classList.toggle('pu-still',motion);
    ui.classList.toggle('pu-low',data.health<=1);
    ui.style.setProperty('--pu-sub',[1,1.24,1.49][size]+'em');
    ui.innerHTML=page(screen,data,pad,size,motion);
    if (screen==='hud') {
      lastWake=-Infinity;
      wake();
      if (current) find(current)?.focus({preventScroll:true});
    } else {
      (find(target || current) || ui.querySelector('[aria-current="page"]') || buttons()[0])?.focus({preventScroll:true});
    }
  }
  function show(next) {
    if (screen===next || !['title','hud','dialogue','settings', ...Object.keys(pages)].includes(next)) return;
    const from=screen;
    if (from==='hud' || from==='title') previous=from;
    screen=next;
    ui.classList.remove('pu-idle');
    clearTimeout(idle);
    render(next==='title'?from:null);
    onAction('screen',screen);
  }
  function act(name) {
    if (name==='size') { size=(size+1)%3; render(name); }
    else if (name==='motion') { motion=!motion; render(name); }
    else if (name==='back') show(previous);
    else if(name==='next' && data.liveDialogue) onAction('next');
    else if(name.startsWith('choice-')) onAction('choice',Number(name.slice(7)));
    else if (name==='start'||name==='next'||name.startsWith('slot-')) {
      show('hud');
      if (name.startsWith('slot-')) onAction('slot',Number(name.slice(5)));
      else onAction(name);
    } else show(name);
  }
  function input(key) {
    const shortcut=({m:'map',i:'inventory',j:'journal'})[key];
    if (shortcut && (screen==='hud' || ['journal','inventory','map'].includes(screen))) {
      show(screen===shortcut?'hud':shortcut);
      return true;
    }
    const cancel=['Escape','Backspace'].includes(key);
    if (screen==='hud') {
      wake();
      if (cancel) { show('journal'); return true; }
      if (key==='Enter' && pad && data.action) { onAction('interact'); return true; }
      return false;
    }
    if (cancel) {
      if (screen==='dialogue') { if(!data.choices?.length) act('next'); }
      else if (screen!=='title') act('back');
      return true;
    }
    const list=buttons();
    const selected=list.indexOf(document.activeElement);
    if (key==='Enter' || key===' ') { list[Math.max(0,selected)]?.click(); return true; }
    if (!['ArrowLeft','ArrowUp','ArrowRight','ArrowDown','Tab','ReverseTab'].includes(key)) return false;
    const dx=['ArrowUp','ArrowLeft','ReverseTab'].includes(key)?-1:1;
    list[(Math.max(0,selected)+dx+list.length)%list.length]?.focus();
    return true;
  }
  function keydown(e) {
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    if (pad) { pad=false; render(); }
    const k=e.key==='Tab' && e.shiftKey?'ReverseTab':e.key.length===1?e.key.toLowerCase():e.key;
    if (e.repeat && !k.startsWith('Arrow')) return;
    if (input(k)) { e.preventDefault(); e.stopPropagation(); }
  }
  function poll() {
    const gamepad=Array.from(navigator.getGamepads?.() || []).find(Boolean);
    if (gamepad) {
      const down=i=>gamepad.buttons[i]?.pressed;
      const [x,y]=gamepad.axes;
      const k=down(9)?'Escape':down(1)?'Backspace':down(0)?'Enter':down(12)||y<-.55?'ArrowUp':down(13)||y>.55?'ArrowDown':down(14)||x<-.55?'ArrowLeft':down(15)||x>.55?'ArrowRight':'';
      if (k && k!==controllerState) {
        if (!pad) {pad=true;render();}
        input(k);
      }
      controllerState=k;
    } else controllerState='';
    frame=requestAnimationFrame(poll);
  }
  const listeners=new AbortController();
  const options={signal:listeners.signal};
  ui.addEventListener('click',e=>{ const b=e.target.closest('button'); if (b) act(b.dataset.act); },options);
  ui.addEventListener('pointerover',e=>{if (screen!=='hud') e.target.closest('button')?.focus({preventScroll:true});},options);
  window.addEventListener('keydown',keydown,{...options,capture:true});
  window.addEventListener('pointermove',wake,options);
  window.addEventListener('pointerdown',wake,options);
  render();
  frame=requestAnimationFrame(poll);
  return {
    get screen(){return screen;},
    update(state) {
      if ('gamepad' in state && state.gamepad!==data.gamepad) pad=!!state.gamepad;
      data={...data,...state};render();
    },
    show,
    destroy(){listeners.abort();cancelAnimationFrame(frame);clearTimeout(idle);ui.remove();}
  };
}
