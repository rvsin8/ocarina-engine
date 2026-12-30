import { beforeAll, describe, expect, it, onTestFinished } from 'vitest';
import { Bone, Group, Line3, PerspectiveCamera, Quaternion, Ray, Vector3 } from 'three';
import { Btn, makeInput, neutralInput } from '@engine/input/input';
import { CollisionWorld } from '@engine/physics/collision-world';
import { Assets } from '@engine/rendering/assets';
import { cabWindow } from '@engine/rendering/cabin';
import { Conversation, beheads, costume, cutsFace, enterPit, obstructs } from '@engine/rendering/conversation';
import { LaneCamera } from '@engine/rendering/lane-camera';
import { inAlbum, crossing } from '@engine/rendering/crossing';
import { solarTime } from '@engine/rendering/winter';
import { mouth } from '@engine/rendering/performance';
import { reach } from '@engine/rendering/contact';
import { DialogueRunner, type Line } from '@gameplay/interactions/dialogue';
import { newCampaign } from '@gameplay/inventory/save';
import { CHAPTERS } from '@gameplay/papa/stage';
import { LEDGE, SCRATCHED_BRICK } from '@world/karwal/village';
import { kitchen } from '@engine/rendering/supper';
import { room, roomEnv } from '@world/papa/city';
import { F, WHEEL } from '@world/papa/fair';
import { MARQUEES } from '@world/papa/pandal';
import { GRIP, PAN } from '@world/papa/stove';
import { projectRoof } from '@web/components/papa/RoofPhoto';
import { PapaBot } from '../support/papa-bot';

beforeAll(async()=>{ await CollisionWorld.init(); });

function start(ch:number, id:string, bits:string[] = []) {
  const save=newCampaign();
  const beat=CHAPTERS[ch-1].beats.findIndex(b=>b.id===id);
  expect(beat).toBeGreaterThanOrEqual(0);
  Object.assign(save.papa!,{ch,beat,bits});
  const bot=new PapaBot(save);
  onTestFinished(()=>bot.g.col.dispose());
  return bot;
}

const tap = () => makeInput(0,0,0,Btn.Action);
const advance = (d:DialogueRunner)=>{
  for(let i=0;i<8&&!d.complete;i++) d.tick(tap(),()=>{});
  expect(d.complete).toBe(true);
  d.tick(tap(),()=>{});
};

describe('a clear path through the lanes',()=>{
  it('opens the ride checkpoint on the street side, with the boy between Bebe and the bicycle',()=>{
    const bot=start(2,'ride'), {g}=bot;
    g.step(neutralInput());
    expect(g.dialogue.open).toBe(true);
    for(let i=0;i<32 && g.dialogue.open;i++) g.step(tap());
    expect(g.dialogue.open).toBe(false);
    expect(g.camera.inShot).toBe(false);
    const {props,folk}=bot.stage!;
    const bike=props.bike.pos, bebe=folk.bebe.pos, boy=g.player.pos;
    expect(Math.hypot(bike.x-boy.x,bike.z-boy.z)).toBeLessThan(66);
    for(const aspect of [390/844,844/390]){
      const frame=new LaneCamera().frame(g,g.camera.view(1),aspect,.05);
      // The gateposts are decorative and do not stop the camera's collision ray.
      expect(frame.eye.x).toBeGreaterThan(boy.x);
      const camera=new PerspectiveCamera(frame.fov*(aspect<1?1.35:1),aspect,1,600);
      camera.position.copy(frame.eye);
      camera.lookAt(frame.at.x,frame.at.y,frame.at.z);
      camera.updateMatrixWorld();
      const screen=(p:typeof boy,h:number,dz=0)=>new Vector3(p.x,p.y+h,p.z+dz).project(camera);
      const left=screen(bebe,52), middle=screen(boy,31);
      for(const point of [left,middle,screen(bike,12,-26),screen(bike,12,26)]){
        expect(Math.max(Math.abs(point.x),Math.abs(point.y),Math.abs(point.z))).toBeLessThan(1);
      }
      expect(left.x).toBeLessThan(middle.x-.1);
      expect(screen(bike,12).x).toBeGreaterThan(middle.x+.1);
    }
  });
  it('lifts the view past a close wall without moving the player or changing the input heading',()=>{
    const {g}=start(5,'dusk'), camera=new LaneCamera();
    g.dialogue.close();
    g.camera.clearShot();
    const shot={eye:{x:-3839,y:55,z:-743.1},at:{x:-3850.7,y:50,z:-720.2},fov:58,roll:0};
    const original=structuredClone(shot), yaw=g.camera.inputYaw, player={...g.player.pos};
    const framed=camera.frame(g,shot,1.78,.05);
    expect(framed.eye.y).toBeGreaterThan(shot.eye.y+12);
    const view=(v:typeof shot)=>Math.atan2(v.at.x-v.eye.x,v.at.z-v.eye.z);
    expect(view(framed)).toBeCloseTo(view(shot),4);
    const drop=framed.eye.y-framed.at.y;
    const range=Math.hypot(framed.eye.x-framed.at.x,framed.eye.z-framed.at.z);
    // Leave at least ten degrees above the horizon for the row of roofs.
    expect(Math.atan2(drop,range)).toBeLessThan((framed.fov/2-10)*Math.PI/180);
    expect(framed.fov).toBeGreaterThan(shot.fov);
    expect(g.col.ray(framed.at,framed.eye,undefined,true)).toBeNull();
    expect(g.player.pos).toEqual(player);
    expect(g.camera.inputYaw).toBe(yaw);
    expect(shot).toEqual(original);
    g.camera.setShot(shot.eye,shot.at);
    expect(camera.frame(g,shot,1.78,.05)).toBe(shot);
  });
  it('keeps the horizon in the frame a few steps out from the wall',()=>{
    const {g}=start(2,'errands'), camera=new LaneCamera();
    g.dialogue.close();
    g.camera.clearShot();
    const shot={eye:{x:-2290,y:59,z:-1468},at:{x:-2248,y:50,z:-1487},fov:58,roll:0};
    const {eye,at,fov}=camera.frame(g,shot,1.78,.05);
    const tilt=Math.atan2(eye.y-at.y,Math.hypot(eye.x-at.x,eye.z-at.z));
    expect(tilt).toBeLessThan(fov*Math.PI/360);
    expect(eye.y).toBeGreaterThan(shot.eye.y);
  });
  it('eases away from the courtyard wall and keeps the boy in view',()=>{
    const {g}=start(2,'errands'), camera=new LaneCamera();
    g.dialogue.close();
    g.camera.clearShot();
    const shot={eye:{x:-2230.6,y:100,z:-1723.4},at:{x:-2264.1,y:50,z:-1468.2},fov:58,roll:0};
    const first=camera.frame(g,shot,1.78,.05), settled=camera.frame(g,shot,1.78,.65);
    expect(first.eye.x).toBeGreaterThan(shot.eye.x);
    expect(settled.eye.x).toBeGreaterThan(first.eye.x);
    expect(settled.at).toEqual(shot.at);
    expect(g.col.ray(settled.at,settled.eye,undefined,true)).toBeNull();
    g.camera.calm=true;
    expect(camera.frame(g,shot,1.78,.1)).toBe(shot);
  });
});

describe('direction follows the line',()=>{
  it('keeps the foot of the village walls after the collision meshes have been released',()=>{
    const {scene}=start(1,'arrive').g;
    expect(scene.solids.every(q=>q.pos.length===0 && q.idx.length===0)).toBe(true);
    expect(scene.groundEdges?.length).toBeGreaterThan(500);
    expect(scene.groundEdges!.length%5).toBe(0);
  });
  it('restarts the local clock even on a branch to the same line',()=>{
    const d=new DialogueRunner();
    const line:Line={text:'A wait',choices:[{label:'Again'}]};
    line.choices![0].to=[line];
    d.start([line]);
    for(let i=0;i<67;i++) d.tick(neutralInput(),()=>{});
    expect(d.lineTicks).toBe(67);
    advance(d);
    expect(d.line).toBe(line);
    expect(d.lineTicks).toBe(0);
    expect(d.shown).toBe(0);
    expect(d.ticks).toBe(68);
  });
  it('closes the mouth on pauses and at the end of a long hold',()=>{
    expect(mouth('A',.13)).toBeGreaterThan(.8);
    expect(mouth('M',.10)).toBeLessThan(.05);
    expect(mouth('A…',.25)).toBe(0);
    expect(mouth('Baba ji',120)).toBe(0);
  });
  it('catches someone between the lens and face, even far from both',()=>{
    const face={x:0,y:40,z:10}, eye={x:100,y:56,z:10};
    expect(obstructs(face,eye,{x:45,y:51,z:8})).toBe(true);
    expect(obstructs(face,eye,{x:45,y:30,z:8})).toBe(false);
    expect(obstructs(face,eye,{x:45,y:55,z:31})).toBe(false);
    expect(obstructs(face,eye,{x:-10,y:63,z:10})).toBe(false);
  });
  it('rejects half a face at a picture edge without rejecting people behind the lens',()=>{
    const lens={eye:{x:0,y:50,z:100},at:{x:0,y:50,z:0},fov:45,roll:0};
    expect(cutsFace(lens,{x:72,y:39,z:0},16/9)).toBe(true);
    expect(cutsFace(lens,{x:37,y:39,z:0},16/9)).toBe(false);
    expect(cutsFace(lens,{x:0,y:39,z:102},16/9)).toBe(false);
  });
  it('sees into the pan and past the counter to Harpal at floor level',()=>{
    // Collision intentionally covers just the counter. The ray for this
    // regression needs the actual painted geometry, including the rim.
    const data=room().build('k-room','Laundry',roomEnv,true);
    const visible=(eye:{x:number;y:number;z:number},at:Vector3)=>{
      const from=new Vector3().copy(eye), depth=from.distanceTo(at);
      const ray=new Ray(from,at.clone().sub(from).normalize());
      const a=new Vector3(), b=new Vector3(), c=new Vector3(), hit=new Vector3();
      for(const {pos,idx} of data.batches) {
        for(let i=0;i<idx.length;i+=3){
          a.fromArray(pos,3*idx[i]);
          b.fromArray(pos,3*idx[i+1]);
          c.fromArray(pos,3*idx[i+2]);
          if(ray.intersectTriangle(a,b,c,false,hit) && hit.distanceTo(from)<depth-.01) return false;
        }
      }
      return true;
    };
    const bot=start(6,'saag',['harpal:room']), g=bot.g;
    g.step(neutralInput());
    const guest=bot.stage!.folk['fare-harpal'];
    const cam=new Conversation(new Assets());
    g.dialogue.start([{who:'Harpal',text:'Bhaji…',face:'fare-harpal'}],guest);
    for (const aspect of [390/844,667/375,1440/900,844/390]){
      const lens=kitchen(aspect), greens=new Vector3(PAN.x,PAN.y+6.35,PAN.z);
      expect(visible(lens.eye,greens)).toBe(true);
      const camera=new PerspectiveCamera(lens.fov,aspect,1,500);
      camera.position.copy(lens.eye);
      camera.lookAt(lens.at.x,lens.at.y,lens.at.z);
      camera.updateMatrixWorld();
      for(const p of [greens,new Vector3().copy(GRIP)]){
        const screen=p.project(camera);
        if(aspect>1) expect(screen.x).toBeGreaterThan(.04);
        else expect(screen.y).toBeGreaterThan(.18);
        expect(Math.max(Math.abs(screen.y),Math.abs(screen.x))).toBeLessThan(.91);
      }
      const shot=cam.frame(g,aspect,1)!;
      const {x,z}=guest.pos;
      for(const dx of [-4,4]) expect(visible(shot.eye,new Vector3(x+dx,28,z+5))).toBe(true);
    }
  });
  it('keeps both eyelines in the courtyard on a phone',()=>{
    const g=start(3,'start').g;
    g.step(neutralInput());
    expect(g.sceneId).toBe('gate-court');
    expect(g.dialogue.line?.pa).toContain('ਲਾਲਟੈਣ');
    const cam=new Conversation(new Assets()), yaw=g.camera.inputYaw;
    const frame=cam.frame(g,390/844,1)!;
    expect(cam.parts.get(g.dialogue.speaker!.id)?.speaking).toBe(true);
    expect(cam.parts.get(g.player.id)?.partner).toBe(g.dialogue.speaker!.id);
    expect(g.camera.inputYaw).toBe(yaw);
    const camera=new PerspectiveCamera(frame.fov,390/844,1,500);
    camera.position.copy(frame.eye);
    camera.lookAt(frame.at.x,frame.at.y,frame.at.z);
    camera.updateMatrixWorld();
    for(const a of [g.dialogue.speaker!,g.player]){
      const p=new Vector3().copy(a.pos); p.y+=a===g.player ? 56 : 35;
      const screen=p.project(camera);
      expect(Math.abs(screen.x)).toBeLessThan(.75);
      expect(Math.abs(screen.y)).toBeLessThan(.48);
      expect(screen.z).toBeLessThan(1);
    }
  });
  it('shows the new speaker without taking dialogue ownership or changing the controls',()=>{
    const bot=start(1,'arrive'), g=bot.g;
    expect(bot.until(g=>g.dialogue.line?.who==='Preet',300),bot.report).toBe(true);
    const owner=g.dialogue.speaker, cam=new Conversation(new Assets());
    const initialYaw=g.camera.inputYaw, first=cam.frame(g,1.78,1);
    expect(g.camera.inputYaw).toBe(initialYaw);
    expect(first).toBeTruthy();
    expect(cam.parts.get(g.player.id)?.speaking).toBe(false);
    for(let i=0;i<25;i++) g.step(neutralInput());
    g.step(tap());
    expect(g.dialogue.line?.who).toBe('Papa');
    const yaw=g.camera.inputYaw, reply=cam.frame(g,1.78,1);
    expect(reply).toBeTruthy();
    expect(reply).not.toEqual(first);
    expect(cam.parts.get(g.player.id)?.speaking).toBe(true);
    expect(g.dialogue.speaker).toBe(owner);
    expect(g.camera.inputYaw).toBe(yaw);
    advance(g.dialogue);
    expect(cam.frame(g,1.78,1)).toBe(reply);
    g.dialogue.close();
    expect(cam.frame(g,.46,1)).toBeNull();
    expect(cam.parts.size).toBe(0);
  });
});

describe('the canal, the gate and the lamp',()=>{
  it('keeps the original portrait and cast outside the campaign',()=>{
    const bot=start(3,'start'),g=bot.g;
    expect(g.sceneId).toBe('gate-court');
    expect(inAlbum(g)).toBe(true);
    const next=crossing(g);
    expect(next.env).not.toBe(g.scene.env);
    expect(next.solids).toBe(g.scene.solids);
    expect(next.actors).toBe(g.scene.actors);
    const original=g.scene.batches.find(b=>b.mat==='photo')!;
    expect(original).toBeDefined();
    expect(next.batches.find(b=>b.mat==='siblings')?.pos).toBe(original.pos);
    expect(costume('cast/orange-turban-elder',true)).toBe('cast/papa-elder');
    for(const [id,part] of [
      ['peach-turban','papa-boy'], ['teal-salwar','sis-girl'], ['kid-blocks','kid-court'], ['blue-polo-elder','bittu-elder'],
    ]){
      expect(costume('cast/'+id,true)).toBe('cast/'+part);
      expect(costume('cast/'+id,false)).toBe('cast/'+id);
    }
    g.save.papa!.back=['longhouse','portrait'];
    expect(inAlbum(g)).toBe(false);
    expect(crossing(g)).toBe(g.scene);
    expect(costume('cast/orange-turban-elder',false)).toBe('cast/orange-turban-elder');
  });
  it('puts the lantern in the boy’s hand and frees both of Deepo’s hands',()=>{
    const bot=start(3,'truth'),g=bot.g;
    expect(bot.until(g=>g.dialogue.line?.focus==='palms',350),bot.report).toBe(true);
    expect(g.player.view?.tag?.handR).toBe('gateLamp');
    expect(bot.stage!.folk['sis-girl'].view?.tag?.handR).toBeFalsy();
    const cam=new Conversation(new Assets());
    const palms=cam.frame(g,1.75,1);
    expect(palms).toBeTruthy();
    for(let i=0;i<40;i++) g.step(neutralInput());
    expect(cam.frame(g,1.75,1)).not.toEqual(palms);
    g.camera.calm=true; cam.clear();
    expect(cam.frame(g,1.75,1)).toEqual(palms);
    advance(g.dialogue);
    expect(g.dialogue.line?.choices?.length).toBeGreaterThan(1);
    // Even a fast advance should leave the insert for the person speaking.
    expect(g.dialogue.line?.face).toBe('bebe');
    const reply=cam.frame(g,1.75,1);
    expect(reply).toBeTruthy();
    expect(reply).not.toEqual(palms);
  });
  it.each([
    ['paid','ticket'], ['promise','parting'],
  ])('shows the object at %s without moving the player or speaking the narration', (beat,focus)=>{
    const bot=start(5,beat),g=bot.g;
    expect(bot.until(g=>g.dialogue.line?.focus===focus,1100),bot.report).toBe(true);
    expect(g.dialogue.line?.who).toBeFalsy();
    const cam=new Conversation(new Assets()), at={...g.player.pos};
    const earlier=cam.frame(g,1.75,1);
    const holder=focus==='ticket' ? bot.stage!.folk.bapu : g.player;
    const part=cam.parts.get(holder.id)!;
    expect(part.speaking).toBe(false);
    expect(part.ticket).toBe(focus==='ticket');
    expect(part.cap).toBe(focus==='parting');
    if (focus==='parting') expect(bot.stage!.folk['sis-girl'].view?.tag?.handR).toBe('gateLamp');
    for(let i=0;i<35;i++)g.step(neutralInput());
    expect(cam.frame(g,1.75,1)).toBeTruthy();
    expect(cam.parts.get(holder.id)?.age).toBeGreaterThan(1.6);
    expect(g.player.pos).toEqual(at);
    g.camera.calm=true; cam.clear();
    expect(cam.frame(g,1.75,1)).toEqual(earlier);
    advance(g.dialogue);
    cam.frame(g,1.75,1);
    expect([...cam.parts.values()].some(p=>p.ticket||p.cap)).toBe(false);
  });
  it('keeps the four silent and on one cot on a wide screen and a phone',()=>{
    const bot=start(5,'dusk'), g=bot.g;
    expect(bot.until(g=>!!bot.stage?.ready && !g.dialogue.line,180),bot.report).toBe(true);
    const stage=bot.stage!, father=stage.folk.bapu;
    stage.set('clock',21.35);
    father.say(g,father.talk!(g));
    expect(g.dialogue.line?.cot).toBeTruthy();
    expect(g.dialogue.line?.who).toBeFalsy();
    const cam=new Conversation(new Assets());
    const people=[g.player,stage.folk.bebe,stage.folk['sis-girl'],father];
    const positions=people.map(a=>({...a.pos}));
    for(const aspect of [390/844,16/9,844/390]) {
      const lens=cam.frame(g,aspect,.5)!;
      expect(cam.parts.size).toBe(4);
      const camera=new PerspectiveCamera(lens.fov,aspect,1,500);
      camera.position.copy(lens.eye);
      camera.lookAt(lens.at.x,lens.at.y,lens.at.z);
      camera.updateMatrixWorld();
      const faces=people.map(a=>{
        const part=cam.parts.get(a.id)!;
        expect(part.speaking || part.seat?.book).toBe(false);
        const p=new Vector3().copy(part.seat!.point);
        p.y+=44;
        p.project(camera);
        expect(Math.abs(p.x)).toBeLessThan(.83);
        expect(p.y).toBeGreaterThan(.04);
        expect(p.y).toBeLessThan(.69);
        return p.x;
      }).sort((a,b)=>a-b);
      for(let i=1;i<4;i++) expect(faces[i]-faces[i-1]).toBeGreaterThan(.16);
    }
    expect(people.map(a=>a.pos)).toEqual(positions);
    expect(g.dialogue.speaker).toBe(father);
    advance(g.dialogue);
    expect(stage.papa.album).toContain('cot');
    expect(cam.frame(g,1.7,1)).toBeNull();
    expect(cam.parts.size).toBe(0);
  });
  it('shares the open book with Deepo through the reading and frees both views afterwards',()=>{
    const bot=start(7,'settle'), g=bot.g;
    expect(bot.until(g=>!!g.dialogue.line?.who,240),bot.report).toBe(true);
    const cam=new Conversation(new Assets()), owner=g.dialogue.speaker;
    const shot=cam.frame(g,1.78,1);
    const seats=()=>[...cam.parts.values()].map(p=>p.seat);
    const first=seats();
    expect(first).toHaveLength(2);
    expect(first.filter(s=>s?.book)).toHaveLength(1);
    expect(cam.parts.get(g.player.id)?.seat?.book).toBe(true);
    expect(cam.parts.get(bot.stage!.folk['sis-elder'].id)?.seat?.book).toBe(false);
    expect(g.dialogue.speaker).toBe(owner);
    expect(bot.until(g=>g.panel?.kind==='book',110),bot.report).toBe(true);
    expect(cam.frame(g,1.78,1)).toEqual(shot);
    expect(seats()).toEqual(first);
    expect([...cam.parts.values()].every(p=>!p.speaking)).toBe(true);
    expect(bot.until(g=>g.save.papa?.ch===8,1100),bot.report).toBe(true);
    cam.frame(g,1.78,1);
    expect(seats().filter(Boolean)).toHaveLength(0);
  });
  it.each([['train',/I yield/,'pehlwan'],['round',/Give me your hand/,'challenger'],['round',/fight him/,'pehlwan'],['round',/He is not fine/,'challenger']] as const)(
    'looks down at a man thrown on his back when he speaks (%s, %s)',(beat,words,model)=>{
    const bot=start(4,beat), g=bot.g;
    expect(bot.until(g=>words.test(g.dialogue.line?.text ?? ''),6000),bot.report).toBe(true);
    // The bout has its own camera. Wait for it to let go.
    for(let i=0;i<40 && !new Conversation(new Assets()).frame(g,16/9,1);i++) g.step(neutralInput());
    expect(g.dialogue.line?.text).toMatch(words);
    const down=[...g.actors.all()].find(a=>a.view?.model==='cast/'+model && a.view.animator?.clip.name==='pinned')!;
    expect(down).toBeTruthy();
    for(const aspect of [390/844,16/9,844/390]) {
      const frame=new Conversation(new Assets()).frame(g,aspect,1)!;
      expect(frame).toBeTruthy();
      const camera=new PerspectiveCamera(frame.fov,aspect,1,900);
      camera.position.copy(frame.eye);
      camera.lookAt(frame.at.x,frame.at.y,frame.at.z);
      camera.updateMatrixWorld();
      // His face is 24 units behind his feet and 12 above the pit.
      const face=new Vector3(down.pos.x-24*Math.sin(down.yaw),down.pos.y+12,down.pos.z-24*Math.cos(down.yaw)).project(camera);
      expect(face.z).toBeLessThan(1);
      expect(Math.abs(face.x)).toBeLessThan(.6);
      expect(face.y).toBeGreaterThan(.05);
      expect(face.y).toBeLessThan(.8);
      expect(frame.eye.y).toBeGreaterThan(g.scene.height(frame.eye.x,frame.eye.z)+20);
    }
  });
  it('turns back to a speaker who has moved since the shot was chosen, and then holds still',()=>{
    const bot=start(1,'fire'), g=bot.g;
    expect(bot.until(g=>g.dialogue.line?.who==='Banto Bhabi',900),bot.report).toBe(true);
    const cam=new Conversation(new Assets()), owner=g.dialogue.speaker!, seen:string[]=[];
    for(let i=0;i<70;i++) {
      const f=cam.frame(g,16/9,1)!, k=JSON.stringify(f);
      if(seen.at(-1)!==k) seen.push(k);
      if(i>40) {
        const part=[...cam.parts.values()].find(p=>p.speaking)!;
        const off=Math.atan2(f.eye.x-owner.pos.x,f.eye.z-owner.pos.z)-part.yaw;
        expect(Math.cos(off)).toBeGreaterThan(0);
      }
      g.step(neutralInput());
    }
    // One cut to put it right, not a new angle for every step they take.
    expect(seen.length).toBeLessThan(4);
  });
  it('counts a neighbour as headless only when the neck is cut by the top of the picture',()=>{
    const f={eye:{x:0,y:30,z:0},at:{x:0,y:30,z:100},fov:31,roll:0}; // 28 units either way at 100
    expect(beheads(f,{x:20,y:65,z:100},16/9)).toBe(true);
    expect(beheads(f,{x:20,y:50,z:100},16/9)).toBe(false);
    expect(beheads(f,{x:90,y:65,z:100},16/9)).toBe(false);
    expect(beheads(f,{x:20,y:65,z:-60},16/9)).toBe(false);
    expect(beheads(f,{x:20,y:65,z:220},16/9)).toBe(false);
  });
  it('returns to the scratched brick and seats a single lamp only after the cap is shown',()=>{
    const bot=start(8,'home'),g=bot.g;
    expect(bot.until(g=>g.phase==='play'&&!!bot.stage?.ready,60)).toBe(true);
    const s=bot.stage!, target=s.beat!.at!(s)!;
    expect(s.props.brick.pos).toEqual(SCRATCHED_BRICK);
    expect(s.props.lamp.pos).toEqual(LEDGE);
    expect(s.props.lamp.view?.hidden).toBe(true);
    expect(g.player.view?.tag?.handR).toBe('gateLamp');
    g.player.teleport({...target,y:g.scene.height(target.x,target.z)},0);
    const papa=s.folk['orange-turban-elder'];
    papa.put({...g.player.pos,x:g.player.pos.x+44});
    g.step(neutralInput());
    advance(g.dialogue);
    expect(g.dialogue.line?.focus).toBe('cap');
    expect(papa.view?.ch.cap).toBe(1);
    for(let i=0;i<3;i++) advance(g.dialogue);
    expect(g.dialogue.line?.insert).toEqual(LEDGE);
    expect(s.props.lamp.view?.hidden).toBe(false);
    expect(s.props.lamp.view?.ch.steady).toBe(1);
    expect(g.player.view?.tag?.handR).toBeUndefined();
    expect(papa.view?.ch.cap).toBe(0);
  });
});

describe('geometry of a performance',()=>{
  it('keeps the fair tents out of the sightline to the wheel on the five-rupee cut',()=>{
    const bot=start(4,'fair'), g=bot.g;
    expect(bot.until(g=>g.dialogue.line?.text==='Five rupees. A whole fair.',240),bot.report).toBe(true);
    g.step(neutralInput());
    expect(g.camera.inShot).toBe(true);
    const {eye}=g.camera.view(1);
    const sight=new Line3(new Vector3(eye.x,0,eye.z),new Vector3(WHEEL.x,0,WHEEL.z));
    for(const [e,n,scale] of MARQUEES) {
      const pole=new Vector3().copy(F(e,n));
      const nearest=sight.closestPointToPoint(pole,true,new Vector3());
      // The lowest row of fabric hangs at lens height, 139 units from the pole.
      expect(nearest.distanceTo(pole),`tent at ${e}, ${n}`).toBeGreaterThan(139*scale);
    }
  });
  it('keeps feet and heads in frame inside the fairground posts on the way into the pit',()=>{
    const entry={eye:{x:-63,y:92,z:405},at:{x:-49,y:55,z:170},fov:55,roll:0};
    const orbit={eye:{x:205,y:92,z:0},at:{x:0,y:30,z:0},fov:46,roll:0};
    for(const aspect of [390/844,1440/900,844/390]) {
      expect(enterPit(orbit,aspect)).toBe(orbit);
      const {eye,at,fov}=enterPit(entry,aspect);
      expect(Math.hypot(eye.x,eye.z)).toBeLessThan(250);
      const cam=new PerspectiveCamera(fov*(aspect<1?1.35:1),aspect,1,1000);
      cam.position.copy(eye);
      cam.lookAt(at.x,at.y,at.z);
      cam.updateMatrixWorld();
      for (const [x,z] of [[-49,159],[28,-23]]) for (const y of [10,78]) {
        const pt=new Vector3(x,y,z).project(cam);
        expect(Math.abs(pt.x)).toBeLessThan(.9);
        expect(Math.abs(pt.y)).toBeLessThan(.78);
      }
    }
  });
  it('holds the speaker over the captions in the taxi and leaves the river seat empty',()=>{
    for(const aspect of [390/844,1440/900,844/390,667/375]) {
      for(const [id,face,front] of [
        ['nurse','fare-nurse',false], ['harpal','papa-cab',true],
        ['father','fare-father',false], ['river',undefined,true],
      ] as const) {
        const shot = cabWindow(id,face,aspect);
        expect(shot.front).toBe(front);
        const cam=new PerspectiveCamera(shot.fov,aspect,6,500);
        cam.position.copy(shot.eye);
        cam.lookAt(shot.at);
        cam.updateMatrixWorld();
        const top=new Vector3(front?13.5:-13,front?55.65:54,front?4:-27).project(cam);
        expect(top.y).toBeLessThan(.973);
        if(front && id!=='river' && aspect>1.25) {
          for(const x of [-18,-8]) expect(Math.abs(new Vector3(x,48,-27).project(cam).x)).toBeLessThan(.89);
        }
        for(const edge of [-1,1]) {
          const eye=new Vector3(front?12.1:-11.8,46,front?6:-24).add(new Vector3(edge*2.6,0,0)).project(cam);
          expect(Math.abs(eye.x)).toBeLessThan(.82);
          expect(eye.y).toBeGreaterThan(.08);
          expect(eye.y).toBeLessThan(.62);
          expect(eye.z).toBeLessThan(1);
        }
      }
    }
  });
  it('tracks the winter sun continuously across the change of scene',()=>{
    expect(solarTime(5)).toEqual(solarTime(7));
    expect(solarTime(19).el).toBeLessThan(solarTime(16).el);
    expect(solarTime(16).el).toBeLessThan(solarTime(12.5).el);
    for(const h of [12.5,16,18,19.7]) {
      const a=solarTime(h-.00001),b=solarTime(h+.00001);
      expect(a.el).toBeCloseTo(b.el,4);
      expect(a.az).toBeCloseTo(b.az,4);
    }
  });
  it('projects the original roofline through the pitched lens',()=>{
    const half=Math.tan(26*Math.PI/180);
    for(const pitch of [-.1,0,.06,.35]) {
      const cam=new PerspectiveCamera(52,1.5,.1,100);
      cam.rotation.x=pitch;
      cam.updateMatrixWorld(true);
      for(const [x,y] of [[0,0],[.51,.71],[-.84,-.05]]){
        const v=new Vector3(1.5*half*x,half*y,-1).project(cam);
        const [u,w]=projectRoof(x,y,pitch);
        expect(u).toBeCloseTo(v.x*150,5);
        expect(w).toBeCloseTo(-v.y*100,5);
      }
    }
  });
  it('keeps a wrist level without stretching a limb, including a straight start',()=>{
    const parent=new Group(),a=new Bone(),b=new Bone(),c=new Bone();
    parent.add(a);a.add(b);b.add(c);
    parent.rotation.y=.43;parent.scale.setScalar(3);
    b.position.y=-4;c.position.y=-3;
    const wrist=c.getWorldQuaternion(new Quaternion()), p=new Vector3();
    for(const target of [new Vector3(0,-14,0),new Vector3(-9,5,3),new Vector3(80,-1,0)]){
      reach(a,b,c,target,new Vector3(0,-1,0));
      c.getWorldPosition(p);
      expect(p.length()).toBeCloseTo(Math.min(21,target.length()),3);
      expect(p.clone().normalize().dot(target.normalize())).toBeCloseTo(1,4);
      expect(wrist.angleTo(c.getWorldQuaternion(new Quaternion()))).toBeCloseTo(0,5);
      expect(b.position.length()).toBe(4);
      expect(c.position.length()).toBe(3);
    }
  });
});
