// Independent pointer IDs make moving, looking and holding an action simultaneous.
export function mountTouch(root, {move, look, button, menu, cycle, enabled}) {
  const media=matchMedia('(any-pointer: coarse)');
  const layer=document.createElement('div');
  layer.className='papa-touch';
  layer.hidden=true;
  layer.innerHTML=`
    <div class="pt-stick" role="group" aria-label="Movement joystick"><span class="pt-knob"></span><span class="pt-guide">Move</span></div>
    <div class="pt-look" aria-label="Drag to look"></div>
    <div class="pt-actions" role="group" aria-label="Game actions">
      <button data-btn="Guard" aria-label="Guard">Guard</button><button data-btn="Attack" aria-label="Attack">Attack</button>
      <button data-btn="Item" aria-label="Use item">Item</button><button data-btn="Action" aria-label="Interact or roll">Interact</button>
    </div>
    <div class="pt-top"><button data-menu>Menu</button>${cycle?'<button data-cycle>Next view</button>':''}</div>`;
  root.append(layer);
  const stick=layer.querySelector('.pt-stick'), knob=layer.querySelector('.pt-knob'), camera=layer.querySelector('.pt-look');
  const pointers=new Map(), abort=new AbortController(), opts={signal:abort.signal};
  let stickId=null,lookId=null,frame=0;
  const capture=(e,el)=>{ e.preventDefault(); try{el.setPointerCapture(e.pointerId);}catch{} };
  const axis=e=>{
    const r=stick.getBoundingClientRect(), reach=r.width*.32;
    let x=(e.clientX-r.x-r.width/2)/reach,y=(e.clientY-r.y-r.height/2)/reach;
    const m=Math.hypot(x,y);
    if(m>1){x/=m;y/=m;}
    knob.style.transform=`translate(${x*reach}px,${y*reach}px)`;
    const gain=Math.max(0,(Math.min(1,m)-.12)/.88);
    move(m?x/Math.min(m,1)*gain:0,m?-y/Math.min(m,1)*gain:0);
  };
  const resetStick=()=>{stickId=null;knob.style.transform='';move(0,0);};
  const release=id=>{
    if(id===stickId)resetStick();
    if(id===lookId)lookId=null;
    const act=pointers.get(id);
    if(act){pointers.delete(id);act.el.classList.remove('pt-held');if(![...pointers.values()].some(p=>p.name===act.name))button(act.name,false);}
  };
  const clear=()=>{
    if(stickId!==null)resetStick();
    lookId=null;
    for(const id of [...pointers.keys()])release(id);
  };
  stick.addEventListener('pointerdown',e=>{if(stickId!==null||e.pointerType==='mouse')return;stickId=e.pointerId;capture(e,stick);axis(e);},opts);
  stick.addEventListener('pointermove',e=>{if(e.pointerId===stickId){e.preventDefault();axis(e);}},opts);
  let lx=0,ly=0;
  camera.addEventListener('pointerdown',e=>{if(lookId!==null||e.pointerType==='mouse')return;lookId=e.pointerId;lx=e.clientX;ly=e.clientY;capture(e,camera);},opts);
  camera.addEventListener('pointermove',e=>{if(e.pointerId!==lookId)return;e.preventDefault();look(-(e.clientX-lx)*.006,(e.clientY-ly)*.006);lx=e.clientX;ly=e.clientY;},opts);
  for(const el of layer.querySelectorAll('[data-btn]')){
    el.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse')return;capture(e,el);const name=el.dataset.btn;pointers.set(e.pointerId,{name,el});el.classList.add('pt-held');button(name,true);},opts);
  }
  for(const event of ['pointerup','pointercancel','lostpointercapture'])window.addEventListener(event,e=>release(e.pointerId),opts);
  layer.querySelector('[data-menu]').addEventListener('click',()=>{clear();menu();},opts);
  layer.querySelector('[data-cycle]')?.addEventListener('click',()=>{clear();cycle();},opts);
  window.addEventListener('blur',clear,opts);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)clear();},opts);
  const sync=()=>{const visible=media.matches&&enabled();if(!visible&&!layer.hidden)clear();layer.hidden=!visible;frame=requestAnimationFrame(sync);};
  sync();
  return {clear,destroy(){clear();abort.abort();cancelAnimationFrame(frame);layer.remove();}};
}
