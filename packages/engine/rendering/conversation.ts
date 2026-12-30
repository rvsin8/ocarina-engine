import { PUMP_ACTION } from '@world/karwal/pump';
import { CUT_BANK } from '@world/papa/irrigation';
import { bankCamera } from './digging';
import { pumpCamera } from './pumping';
import { angleDelta, clamp, distXZ, lerp, lerpAngle, yawTo, type Vec3 } from '@engine/core/math';
import type { Actor } from '@engine/core/actor';
import type { Game } from '@gameplay/game';
import { kitchen, writingDesk } from './supper';
import { onVerandah, type Seat } from './verandah';
import type { Line } from '@gameplay/interactions/dialogue';
import type { Assets } from './assets';

// The Longhouse memory has its own cast. Only the story version follows
// the two children from the canal into Bebe's courtyard in the next beat.
const family = new Map([
  ['cast/orange-turban-elder','cast/papa-elder'],
  ['cast/peach-turban','cast/papa-boy'],
  ['cast/teal-salwar','cast/sis-girl'],
  ['cast/kid-blocks','cast/kid-court'],
  ['cast/blue-polo-elder','cast/bittu-elder'],
]);
export const costume = (id:string, campaign?:boolean) => campaign ? family.get(id) ?? id : id;

export interface Framing { eye: Vec3; at: Vec3; fov: number; roll: number }
interface Mark { id: number; model: string; eyes: Vec3; yaw: number; seated: boolean; down: boolean }
export interface Part {
  actor: number;
  partner: number;
  yaw: number;
  pitch: number;
  seated: boolean;
  seat?: Seat;
  speaking: boolean;
  greeting: boolean;
  hands: boolean;
  cap: boolean;
  ticket?: boolean;
  phone: boolean;
  mood: number;
  age: number;
  elapsed: number;
  words: string;
}
const moods = ['calm','glad','sad','stern','shy','tired','awe'];
const child = (m: Mark) => m.model.startsWith('cast/kid-');
const elder = 'cast/orange-turban-elder';
export const hosts = ['cast/farmer','cast/aunty','cast/shopkeeper','cast/granthi'];
const offset = (p: Vec3, yaw: number, forward: number, across: number, dy: number): Vec3 => ({
  x: p.x + Math.sin(yaw)*forward + Math.cos(yaw)*across, y: p.y + dy,
  z: p.z + Math.cos(yaw)*forward - Math.sin(yaw)*across,
});

// At the first canal question the two are four metres apart. Stack them in
// depth on a phone. Move towards the side of the court as the screen widens.
function courtyard(g: Game, father: Mark, boy: Mark, aspect: number): Framing | null {
  const p = father.eyes, q = boy.eyes;
  const axis = yawTo(q,p);
  const eye = offset(p,axis-clamp(aspect*.74,.28,1.24),96,0,-10);
  const at = offset(p,axis,-39,0,-22);
  if (g.col.ray(p,eye,undefined,true) || g.col.ray(q,eye,undefined,true)) return null;
  return {eye,at,fov:aspect<1 ? 52 : 43,roll:0};
}

/** Test the whole sightline, not just whether another person is at the lens. */
export function obstructs(head: Vec3, eye: Vec3, other: Vec3, margin = 0) {
  const dx = eye.x-head.x, dz = eye.z-head.z;
  const u = clamp(((other.x-head.x)*dx + (other.z-head.z)*dz) / (dx*dx+dz*dz || 1),0,1);
  return u > .05 && other.y + 7 > head.y + u*(eye.y-head.y)
    && Math.hypot(head.x+u*dx-other.x,head.z+u*dz-other.z) < 10+u*3+margin;
}

// A host can be perfectly centred while a child is split by the edge of
// the picture. Project the top half of the frame before accepting a lens.
export function cutsFace(f:Framing, head:Vec3, aspect:number) {
  const a=yawTo(f.eye,f.at), lean=Math.atan2(f.at.y-f.eye.y,distXZ(f.eye,f.at));
  const dx=head.x-f.eye.x, dz=head.z-f.eye.z, dy=head.y-f.eye.y;
  const along=dx*Math.sin(a)+dz*Math.cos(a);
  const side=Math.abs(dx*Math.cos(a)-dz*Math.sin(a));
  const depth=along*Math.cos(lean)+dy*Math.sin(lean);
  if(depth<=0) return false;
  const height=dy*Math.cos(lean)-along*Math.sin(lean);
  const half=depth*Math.tan(f.fov*Math.PI/360);
  return height>-.56*half && height<half+6 && Math.abs(side-half*aspect)<7;
}

/** Would somebody stand in the picture from the chest down, with the head
 * above its top edge? Beside a seated or fallen speaker that is what a
 * close lens does to everyone on their feet. */
export function beheads(f:Framing, head:Vec3, aspect:number) {
  const a=yawTo(f.eye,f.at), lean=Math.atan2(f.at.y-f.eye.y,distXZ(f.eye,f.at));
  const dx=head.x-f.eye.x, dz=head.z-f.eye.z;
  const along=dx*Math.sin(a)+dz*Math.cos(a), side=Math.abs(dx*Math.cos(a)-dz*Math.sin(a));
  const up=(y:number)=>{
    const dy=head.y+y-f.eye.y, depth=along*Math.cos(lean)+dy*Math.sin(lean);
    return depth>6 ? (dy*Math.cos(lean)-along*Math.sin(lean))/(depth*Math.tan(f.fov*Math.PI/360)) : NaN;
  };
  const wide=Math.max(1,along)*Math.tan(f.fov*Math.PI/360)*aspect;
  return along>6 && side-9<wide && up(2)>1 && up(-19)<1;
}

/** Compose the listener and speaker on the same side of the axis for
 * both lines. Keep the lower face clear of the bilingual subtitle band.
 * If a wall or another actor crosses an eyeline, keep the single shot. */
function together(g:Game,a:Mark,b:Mark,cast:Mark[],aspect:number) {
  const p=a.eyes, q=b.eyes, gap=distXZ(p,q);
  if(gap>130 || gap<25) return null;
  const span=Math.max(59,44+1.65*Math.abs(q.y-p.y),(gap+43)/aspect);
  const centre={x:(p.x+q.x)*.5,y:(p.y+q.y)*.5,z:(p.z+q.z)*.5};
  const fov=36,dist=.5*span/Math.tan(fov*Math.PI/360);
  const axis=yawTo(p,q), side=a.seated?-1:1;
  for(const turn of [1.48,1.75,1.26,1.96,1.08,-1.48,-1.78,-1.27]) {
    const eye=offset(centre,axis+turn*side,dist,0,a.seated?0:2);
    const at={...centre,y:centre.y-span*.184};
    if(g.col.ray(at,eye,undefined,true) || g.col.ray(p,eye,undefined,true)
      || g.col.ray(q,eye,undefined,true)) continue;
    if(cast.some(m=>m!==a && m!==b && (obstructs(p,eye,m.eyes)||obstructs(q,eye,m.eyes)))) continue;
    return {eye,at,fov,roll:0};
  }
  return null;
}

/**
 * Cut only the rendered camera. The dialogue owner keeps its callbacks, and
 * the camera controller keeps its input heading, collision state and history.
 * All times here are in game ticks so pausing also pauses the performance.
 */
export class Conversation {
  readonly parts = new Map<number, Part>();
  private held: Framing | null = null;
  private cut = 0;
  private width = 0;
  private key = '';
  private listener = -1;
  private last = -1;
  private subject = -1;
  private checked = 0;
  constructor(private assets: Assets) {}

  clear() {
    this.parts.clear();
    this.held = null;
    this.key = '';
    this.last = this.listener = this.subject = -1;
  }

  private mark(a: Actor<never>): Mark {
    const v = a.view!, model = v.model, h = this.assets.ready(costume(model,true))?.height ?? 1.7;
    const clip = v.animator?.clip.name ?? '';
    const seated = /^sit/.test(clip);
    const drop = clip === 'sitWarm' || clip==='sitGround' ? 28 : seated ? 17 : 0;
    // Thrown in a bout, a man lies on his back with his feet towards his heading.
    const down = clip === 'pinned';
    const y = down ? 12 : (h*36 - 4.3 - drop) * (v.scale ?? 1);
    return { id:a.id, model, eyes:offset(a.pos,a.yaw,down?-24:clip==='sitCot'?6:0,0,y), yaw:a.yaw, seated, down };
  }

  frame(g: Game, aspect: number, alpha: number, lift?: (p: Vec3) => number): Framing | null {
    if(g.sceneId==='k-mela-eve' && g.player.view?.animator?.clip.name==='support'){
      // The pair keeps the same heading through the short calls on the walk.
      this.clear();
      return null;
    }
    if(g.sceneId==='k-then' && g.panel?.kind==='beat' && (g.panel.label===PUMP_ACTION || g.panel.label===CUT_BANK)) {
      this.clear();
      return g.panel.label===PUMP_ACTION ? pumpCamera(aspect) : bankCamera(aspect);
    }
    if(g.sceneId==='k-room' && !g.camera.inShot) {
      if (g.panel?.kind==='cook') { this.clear(); return kitchen(aspect); }
      if (g.dialogue.line?.focus==='desk') { this.clear(); return writingDesk(aspect); }
    }
    const d = g.dialogue, inBook=g.sceneId==='k-return' && g.panel?.kind==='book';
    const line:Line|null = d.line ?? (inBook ? {text:''} : null);
    const last = g.sceneId === 'k-last', lohri = g.sceneId === 'k-lohri', beat = g.save.papa?.beat;
    if (!line || !g.player.view || g.player.view.hidden || (g.camera.inShot && !last)) {
      this.clear();
      return null;
    }
    this.parts.clear();
    const now = g.tick + alpha;
    const age = (d.lineTicks+alpha)/20;
    const hero = this.mark(g.player);
    if(g.sceneId==='k-mela-eve' && line.focus==='garland' && !g.camera.calm){
      this.held=null;
      this.key='';
      const angle=hero.yaw-.27;
      const eye=offset(hero.eyes,angle,aspect<1 ? 100 : 78,0,-8);
      return {eye,at:offset(hero.eyes,angle,0,0,-13.65),fov:39,roll:0};
    }
    const question = g.sceneId === 'gate-court' && line.face === 'kid-blocks' && !!d.speaker;
    const cast = [hero];
    const family = g.sceneId==='k-leave-eve' && line.cot;
    let book:Vec3|undefined;
    for (const a of g.actors.all()) {
      if ((a.type === 'folk' || (question && a === d.speaker)) && a.view && !a.view.hidden && (family || distXZ(a.pos,hero.eyes)<280)) {
        cast.push(this.mark(a));
        if(g.sceneId==='k-return' && a.view.ch.bookX!==undefined)
          book={x:a.view.ch.bookX,y:0,z:a.view.ch.bookZ};
      }
    }
    const centre = book || family;
    if (centre) {
      const shot = onVerandah(centre,cast,this.parts,line,!!book,age,(d.ticks+alpha)/20,aspect,inBook,g.camera.calm);
      if (shot) {
        this.held=null;
        this.key='';
        return shot;
      }
    }
    if (lift) for(const m of cast) m.eyes.y += lift(m.eyes);
    const find = (model: string) => cast.find(m => m.model === 'cast/'+model);
    const owner = cast.find(m => m.id === d.speaker?.id);
    const hands = line.focus === 'palms';
    const parting = line.focus === 'parting', ticket = line.focus === 'ticket';
    const cap = line.focus === 'cap' || parting;
    const gift = cap || ticket;
    const phone = line.focus === 'phone' && g.sceneId==='k-room';
    const greeting = lohri && beat === 0;
    const end = last && beat === 3;
    const atDoor = line.insert;
    const actor = phone || parting ? hero : ticket ? find('bapu') : hands ? find('sis-girl') : cap ? find('orange-turban-elder') :
      line.face ? find(line.face) : !atDoor ? owner : undefined;
    if (actor && actor !== hero) this.listener = actor.id;
    const other = cast.find(m => m.id === this.listener);
    const opposite = phone ? undefined : parting ? find('sis-girl') : actor === hero ? other ?? owner ?? cast[1] : end && actor?.model === 'cast/sis-elder'
      ? find('orange-turban-elder') : end && actor?.model === elder ? find('sis-elder') : hero;
    const gathering = lohri && beat !== undefined && beat >= 1 && beat <= 4;
    for (const m of cast) {
      if (m !== hero && m !== actor && m !== opposite && m !== owner && !child(m) && !end) continue;
      const who = hands && m===hero ? owner : m === actor ? opposite : greeting && child(m) ? hero :
        gathering && child(m) && owner && actor !== hero ? owner : actor;
      const target = phone && m===hero ? offset(hero.eyes,1.27,90,0,-10) : who?.eyes ?? atDoor;
      if (!target || who === m) continue;
      const dist = Math.max(10,distXZ(m.eyes,target));
      let yaw = yawTo(m.eyes,target);
      if (m.seated) yaw = m.yaw+clamp(angleDelta(m.yaw,yaw),-.64,.64);
      const speaking = actor === m && (!!line.who || question) && !hands && !gift && (!phone || line.face==='papa-cab');
      this.parts.set(m.id,{
        actor:m.id, partner:who?.id ?? -1, yaw,
        pitch:clamp(Math.atan2(m.eyes.y-target.y,dist),-.37,.39),
        seated:m.seated, speaking, greeting, hands:hands && m===actor, cap:cap && m===actor, ticket:ticket && m===actor, phone:phone && m===actor,
        mood:phone && !speaking ? (beat===1 ? 4 : 5) : speaking ? Math.max(0,moods.indexOf(line.mood ?? 'calm')) : hands && m===actor ? 4 :
          greeting && (actor === hero || m===hero) ? (m===hero?4:6) : end ? 1 : 0,
        age, elapsed:(d.ticks+alpha)/20, words:speaking ? line.text : ''
      });
    }
    const change = aspect !== this.width || g.tick - this.last > 15 || this.last > g.tick;
    this.last = g.tick;
    // Never fan through a pile of reverse angles when the reader skips.
    // Allow a held line to settle into its own shot after the burst.
    const pair = greeting && aspect > 1.16 && actor &&
      (actor.model==='cast/kid-patka' || actor.model==='cast/kid-shawl');
    const lamp = hands && !g.camera.calm && age>1.87;
    const palm = gift && !g.camera.calm && age>1.14;
    const reunion=last && line.focus==='together' && aspect>=1.28;
    const both=reunion && find('orange-turban-elder');
    const beside=reunion && (end?find('sis-elder'):hero);
    if(both && beside && !change && this.key==='together' && this.held) return this.held;
    const wide=both && beside ? together(g,both,beside,cast,aspect) : null;
    const key = wide ? 'together' : palm ? 'palm-'+line.focus : lamp ? 'his-hand' : atDoor ? 'ledge' : pair ? 'friends' : actor ? actor.id+'-'+(line.focus ?? '') : '';
    // A shot of Deepo's palms cannot carry Bebe's next spoken line.
    // Return to the speaker even when the player advances the insert quickly.
    const leavingHands = !hands && (this.key === 'his-hand' || this.key.endsWith('-palms'));
    // People go on walking to their places after a shot is chosen. Look again
    // twice a second, and cut once more if it now has the speaker's back, or
    // somebody without a head.
    const settled = this.key === key && this.subject >= 0 && now-this.cut >= 18 && now-this.checked >= 10;
    if (settled) this.checked = now;
    const subject = settled ? cast.find(m => m.id === this.subject) : undefined;
    const behind = !!subject && !!this.held && Math.abs(angleDelta(yawTo(subject.eyes,this.held.eye),this.parts.get(subject.id)?.yaw ?? subject.yaw))>1.66;
    const stale = !!subject && !!this.held && (behind || cast.some(m => m!==subject && !m.down && beheads(this.held!,m.eyes,aspect)));
    if (!change && this.held && !leavingHands && ((this.key === key && !stale) || now-this.cut < (g.camera.calm ? 18 : 11))) return this.held;
    this.width = aspect;
    let clean = true, single = -1;
    let frame: Framing | null = question && owner ? courtyard(g,hero,owner,aspect) : wide;
    if (g.sceneId==='k-room' && actor?.model==='cast/fare-harpal') {
      // Harpal sits on the floor behind the corner of the counter.
      // Shoot from the aisle, between the stove and the table.
      const {x,z}=actor.eyes;
      frame={eye:{x:x+13,y:47,z:z+(aspect<1?78:61)},at:{x:x+3,y:21,z:z+5},fov:39,roll:0};
    }
    if (lamp) {
      const yaw=this.parts.get(hero.id)?.yaw ?? hero.yaw;
      const centre=offset(hero.eyes,yaw,9,-12,-27);
      const from=yaw-1.11;
      const eye=offset(centre,from,aspect<1 ? 79 : 60,3,6);
      if(!g.col.ray(centre,eye,undefined,true))
        frame={eye,at:{...centre,y:centre.y-6},fov:35,roll:0};
    }
    if (palm && actor) {
      // Both the ticket and the lid rest just beyond the knuckles.
      // Match the morning of the bus to the last night at the gate.
      // Leave the cuff in view and the lower third free for the caption.
      const yaw=this.parts.get(actor.id)?.yaw ?? actor.yaw;
      const lid=offset(actor.eyes,yaw,14,-2.8,-14);
      const eye=offset(lid,yaw-.56,aspect<1 ? 43 : 33,0,ticket ? 23 : 11);
      if(!g.col.ray(lid,eye,undefined,true) &&
        !cast.some(m=>m!==actor && obstructs(lid,eye,m.eyes)))
        frame={eye,at:{...lid,y:lid.y-3.1},fov:33,roll:0};
    }
    if (atDoor) {
      const eye = offset(atDoor,1.91,aspect < 1 ? 107 : 108,0,21);
      frame = { eye, at:{ ...atDoor, y:atDoor.y-(aspect<1 ? 14.3 : 16.6) }, fov:aspect < 1 ? 49 : 43, roll:0 };
    } else if (!frame && actor && (opposite || last || greeting || hands || gift || phone)) {
      const target = pair ? find('kid-patka') ?? actor : actor;
      const part = this.parts.get(target.id);
      const yaw = part?.yaw ?? target.yaw;
      const side = target === hero && !phone ? 1 : -1;
      const tall = aspect < 1.05;
      const group = !tall && greeting && target !== hero;
      const offering=gathering && hosts.includes(target.model);
      const span = offering ? (tall ? 74 : 57) : phone ? (tall ? 56 : 43) : hands ? (tall ? 76 : 62) : gift ? (tall ? 68 : 58) : tall ? clamp(32/aspect,46,63) :
        group ? 47 : target.down ? 54 : target.seated ? 40 : child(target) ? 35 : 39;
      const offsetY = offering ? -14.6 : hands ? -20 : ticket ? -12.9 : gift ? -16 : group ? -6 : tall ? -.19*span : -.174*span;
      const fov = phone ? 44 : gift ? 37 : tall ? 40 : hands ? 40 : 31;
      const dist = span*.5/Math.tan(fov*Math.PI/360);
      const width = span*aspect;
      const bias = group ? 12.5 : -side*Math.min(width*(tall?.056:.097),8);
      let spare: Framing | null = null, crowd = 99;
      const ordinary = !phone && !hands && !gift;
      if (ordinary) single = target.id;
      for (const angle of [phone ? .13 : hands ? .82 : gift ? .28 : offering ? .36 : group ? .32 : .50,...(offering ? [.14,.51] : []),.73,.25,.94,...(phone ? [1.12,1.32,1.48] : []),-.50,-.78,0,...(ordinary ? [1.18,-1.02,1.42,-1.26,1.62,-1.5] : [])]) {
        const from = yaw + side*angle;
        const shift = angle < 0 ? -bias : bias;
        // Back off along the listener's side, leaving clear negative space
        // for the nameplate under the face and looking into the frame.
        const eye = offset(target.eyes,from,dist,shift,clamp(-(part?.pitch??0)*dist*.35,-6,6)+(hands ? -16 : gift ? -8 : target.down ? 46 : 0));
        const at = offset(target.eyes,from,0,shift,offsetY);
        // Beside a man on the ground the aim falls just under the earth.
        const low = target.down ? {...at,y:target.eyes.y} : at;
        if (g.col.ray(target.eyes,eye,undefined,true) || g.col.ray(low,eye,undefined,true)) continue;
        if (phone && obstructs(target.eyes,eye,{x:84,y:62,z:29})) continue;
        // The eyes of a leaning actor can move several units away from
        // their standing mark. Reserve that room on both sides of the line.
        if (cast.some(m => m !== target && obstructs(target.eyes,eye,m.eyes,5))) continue;
        const shot = { eye, at, fov, roll:0 };
        const poor = (offering ? cast.filter(m=>child(m) && cutsFace(shot,m.eyes,aspect)).length : 0)
          + (ordinary ? cast.filter(m=>m!==target && !m.down && beheads(shot,m.eyes,aspect)).length : 0);
        // The speaker's face comes first. A bystander cropped at the edge is
        // better than a profile, so only a crowd is worth going far round for.
        const cost = .5*poor + 4*Math.max(0,Math.abs(angle)-.8);
        if(!poor && (!spare || cost===0)) { frame=shot; break; }
        if(cost<crowd) { spare=shot; crowd=cost; clean=!poor; }
      }
      if(frame) clean=true; else if(spare) frame=spare;
      // At Lohri the usual reverse angles can all slice through another
      // member of the group. Keep the chosen side of the conversation.
      if (lohri && ordinary && !tall && frame && !clean) {
        const clipped = cast.filter(m => m !== target && !m.down && beheads(frame!,m.eyes,aspect));
        const tryView = (eye:Vec3, at:Vec3) => {
          const view = {eye, at, fov, roll:0};
          if (g.col.ray(target.eyes,eye,undefined,true) || g.col.ray(at,eye,undefined,true)) return;
          if (cast.some(m => m !== target && (obstructs(target.eyes,eye,m.eyes,5)
            || (!m.down && beheads(view,m.eyes,aspect))))) return;
          frame = view;
          clean = true;
        };
        if (child(target) && clipped.some(child)) {
          // Lift the two-shot so the taller, nearer child fits above the captions.
          const from = yawTo(frame.at,frame.eye);
          tryView(offset(frame.eye,from,0,-3,14),offset(frame.at,from,0,-3,8));
        } else if (target.seated && clipped.some(m => !m.seated)) {
          // Look between the standing adults at the seated storyteller.
          const from = yaw + .20;
          tryView(offset(target.eyes,from,dist*.69,1.6,7),offset(target.eyes,from,0,1.6,-.65));
        }
      }
    }
    if (!frame && !actor && this.held && !change) return this.held;
    // Looking again found nothing better, so leave the picture alone.
    if (stale && !change && this.key === key && (!frame || (!clean && !behind))) return this.held;
    this.subject = frame ? single : -1;
    this.checked = now;
    this.held = frame;
    this.cut = now;
    this.key = key;
    return frame;
  }
}

/** Both fair bouts start at the south lip of the pit. A straight track in
 * from the follow camera would go right through the garland and its posts.
 * Start above the front row, looking along the pair on a narrow screen.
 * The scripted focus tends to the centre of the circle as they close. */
export function enterPit(c:Framing, aspect:number):Framing {
  const radius = Math.hypot(c.eye.x, c.eye.z);
  const focus = Math.hypot(c.at.x, c.at.z);
  if (focus <= 16 && radius <= 225) return c;
  const u = clamp((focus - 16) / 110, 0, 1);
  const weight = u*u*(3 - 2*u);
  const tall = aspect < 1;
  const angle = lerpAngle(Math.atan2(c.eye.x, c.eye.z), tall ? -.11 : .53, weight);
  const reach = lerp(Math.min(radius, 245), 245, weight);
  const eye = {
    x: Math.sin(angle)*reach, y: lerp(c.eye.y, tall ? 159 : 131, weight),
    z: Math.cos(angle)*reach,
  };
  const at = {
    x: c.at.x*(1 - .5*weight), y: lerp(c.at.y, 27, weight),
    z: c.at.z*(1 - .48*weight),
  };
  return {eye, at, fov:lerp(c.fov, 59, weight), roll:c.roll};
}

/** A moment of recognition on the ordinary follow rig. Pull in along the
 * already tested boom, and return to the unaltered heading at the bend.
 * No takeover, input remapping, or new information on the HUD. */
export function passingDoor(g:Game, c:Framing, alpha:number, aspect:number) {
  if(g.sceneId!=='k-lohri'||g.save.papa?.beat!==3||g.camera.inShot||g.camera.calm) return c;
  const v=g.player.view;
  if(!v?.ch.remember) return c;
  const x=v.ch.rememberX,z=v.ch.rememberZ;
  const toward={x,y:33,z};
  const d=distXZ(g.player.pos,toward);
  const scale=(n:number)=>{ const a=clamp(n,0,1);return a*a*(3-2*a); };
  const heading=yawTo(c.eye,c.at), delta=angleDelta(heading,yawTo(c.eye,toward));
  const f=lerp(v.prevCh.remember??0,v.ch.remember,alpha)*scale((610-d)/205)*scale((1.05-Math.abs(delta))/.55)
    *scale((g.player.pos.z-z+110)/194);
  if(f<.002) return c;
  const t=aspect<1 ? .22 : .38;
  const eye={x:lerp(c.eye.x,c.at.x,t*f),y:lerp(c.eye.y,c.at.y,t*f),z:lerp(c.eye.z,c.at.z,t*f)};
  const pull=(aspect<1 ? .27 : .47)*f;
  const at={x:lerp(c.at.x,x,pull),y:lerp(c.at.y,31,pull),z:lerp(c.at.z,z,pull)};
  return {eye,at,fov:c.fov-(aspect<1?3:9)*f,roll:c.roll};
}
