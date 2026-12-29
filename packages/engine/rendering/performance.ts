import * as THREE from 'three';
import { angleDelta, clamp, lerp } from '@engine/core/math';
import type { Part } from './conversation';
import type { Expression } from './face';
import type { Rig } from './rig';

const ease = (x:number) => { const f = clamp(x,0,1); return f*f*(3-2*f); };
const beat = (age:number, on:number, peak:number, off:number) =>
  ease((age-on)/(peak-on))*(1-ease((age-peak)/(off-peak)));

/** Give the jaw syllables, holds for long vowels, and air at punctuation.
 * Finish the thought once, however long the reader leaves the caption up.
 * This is mime, with no generated voice or dependence on audio playback. */
export function mouth(words:string, seconds:number) {
  let a = seconds - .08;
  if (a < 0 || !words) return 0;
  for (let i = 0; i < words.length; i++) {
    const letter = words[i];
    const vowel = /[aeiouy]/i.test(letter);
    const rest = /[.!?,…:–—]/.test(letter);
    const closed = /[pbm]/i.test(letter);
    const len = rest ? .168 : /\s/.test(letter) ? .038 : vowel ? .103 : .048;
    if (a < len) {
      const value = rest ? 0 : closed ? .04 : vowel ? (/[ao]/i.test(letter) ? .93 : .67) : .28;
      return value * (.68+.32*Math.sin(Math.PI*a/len));
    }
    a -= len;
  }
  return 0;
}

/** All bends are applied after the authored animation. No pose or skeleton is
 * shared between two actors. Lids, iris, and brows use the same clock. */
export class Performance {
  private yaw = 0;
  private last = -1;
  private mood = 0;
  private jaw = 0;
  private phase: number;
  private side: number;
  constructor(private model:string) {
    let code = 0;
    for (let i=0;i<model.length;i++) code = (code*31+model.charCodeAt(i))%1009;
    this.phase = code*.182;
    this.side = code%2 ? 1 : -1;
  }
  // A blink belongs to a glance, never to the browser frame that happened
  // to arrive first. Leave the key poses and the start of each line clear.
  blink(tick:number, part?:Part) {
    const period=3.71+.57*Math.cos(this.phase);
    let since=(tick/20+this.phase)%period;
    if (part) {
      const rest=part.age-(part.speaking && part.mood===4 ? .28 : 1.4+.46*Math.cos(this.phase));
      if (rest<0) return 0;
      since=rest%period;
    }
    return beat(since,0,.062,.165);
  }
  play(r:Rig, root:THREE.Group, part:Part | undefined, look:Expression, gaze:THREE.Vector3,
       tick:number, dt:number, clip:string, blink:number, baseMood:number, hush:number, hushYaw:number) {
    const gap = tick-this.last, jump = this.last<0 || gap>12 || gap<0;
    this.last = tick;
    const id = this.model, kid = id.startsWith('cast/kid-');
    const elder = id==='cast/papa-elder', patka = id==='cast/kid-patka', mithi = id==='cast/kid-shawl';
    const t = tick/20, source = root.rotation.y;
    const rest = Math.sin(t*(1.58+.14*this.side)+this.phase);
    const restYaw = this.side*.035 + rest*.018;
    const constrained = part?.seated || /^(warm|stir|lie|cycle|sit|pinned)/.test(clip);
    const target = part && !constrained ? part.yaw+restYaw : source;
    if (jump || part && gap>4 || !part && Math.abs(angleDelta(this.yaw,target))>1.8) this.yaw = target;
    // Keep a stationary listener on its mark. Moving feet keep the navigation yaw.
    if(part?.seat) this.yaw=target;
    const delta = angleDelta(this.yaw,target);
    this.yaw += delta * (part ? 1-Math.exp(-dt*13) : 1);
    root.rotation.y = this.yaw;
    const active = part?.speaking;
    const shy = part?.mood===4, sad = part?.mood===2, tired = part?.mood===5;
    const age = (part?.age ?? 0) - (active ? 0 : patka ? .26 : mithi ? .53 : .15);
    const pulse = part ? beat(age,0,.32,1.12) : 0;
    const settle = ease((age-.12)/.41);
    const engaged = part && (part.speaking || part.hands || part.cap || part.ticket || kid && part.greeting);
    const mood = shy && elder && age<.4 ? 0 : part?.mood ?? baseMood;
    this.mood = part || hush ? (hush ? 2 : mood) : baseMood;
    const smile = shy && elder ? .45*ease((age-.4)/.56) : 0;
    look.update(this.mood,0,t,jump ? 1 : dt,smile,mithi && !active ? .28 : 0);
    const words = part?.words ?? '';
    const open = mouth(words,age);
    this.jaw = lerp(this.jaw,open,jump ? 1 : 1-Math.exp(-dt*22));
    look.now.w = this.jaw;
    const down = (shy?.14:sad?.18:tired?.13:0)*pulse;
    const lift = (kid || mood===6 ? .08 : .036)*pulse;
    const nod = engaged ? beat(age,.3,.54,.84)*.059 + beat(age,.92,1.10,1.43)*.036 : 0;
    const pitch = (part?.pitch ?? 0)*.81 + down-lift+nod + (sad || tired ? .056 : 0)
      +(part?.hands ? .29*settle : part?.cap || part?.ticket ? .26 : 0);
    const glance = part ? clamp(angleDelta(this.yaw,part.yaw),-.68,.68) : 0;
    const watch = hush && mithi ? hushYaw*hush : 0;
    const tilt = (kid?.09:.044) * this.side * pulse + rest*.012;
    const eyesX = clamp((glance+watch)*.34 + this.side*.046*beat(age,1.34,1.46,1.91),-.21,.21);
    gaze.set(eyesX,clamp(-pitch*.43 - down*.32,-.145,.14),Math.max(look.lids,blink));
    if (part || hush) {
      // The resting cot clip bends the spine. When the son speaks, Papa
      // can look him in the eye without straightening the whole back.
      const chin = clip==='sitCot' ? .295 : 0;
      r.add('neck',pitch*.35-chin*.43,.34*glance+watch*.3,tilt*.32);
      r.add('head',pitch*.65-chin*.57,.6*glance+watch*.7,tilt*.68);
      r.add('chest',0,glance*.06+watch*.32,0);
    }
    if (part && !part.seated) {
      const relax = elder && shy ? ease((age-.18)/.62) : 0;
      const lean = kid ? (patka?.17:.105)*pulse : sad || tired ? .08 : .036*pulse;
      r.add('spine',lean,0,elder ? -.046*relax : .026*pulse*this.side);
      r.add('chest',-lift*.35+down*.17,0,-.036*relax);
      r.add('head',-lean*.8,0,0);
      if (part.greeting && kid) {
        // The call opens both hands, then dies down on the reply. Each
        // child gets a separate reaction and a different resting pose.
        const wave = active ? beat(age,0,.4,1.6) : .24*pulse;
        r.arm('L',1,-9-32*wave,-28-41*wave,14+15*wave,-12,-12);
        r.arm('R',1,-8-54*wave,-26-44*wave,mithi?7:11+18*wave,-14,-16);
        if (patka) r.add('spine',0,-.06,.063*pulse);
      } else if (elder && part.greeting) {
        const offer = active ? beat(age,.28,.85,2.43) : 0;
        r.arm('R',1,-6-23*offer,-16-63*offer,10+7*offer,-26*offer,-32+22*offer);
        r.add('head',relax*.06,0,relax*.04);
      } else if (part.hands) {
        const hide = ease((age-.88)/.83);
        for (const side of ['L','R'] as const) {
          r.arm(side,1,lerp(-35,49,hide),lerp(-79,-17,hide),lerp(13,9,hide),lerp(-14,26,hide),-8);
          r.add('hand'+side,0,(side==='L'?-1:1)*1.2*(1-hide),0);
        }
        r.add('chest',.105*hide,-.16*hide,0);
      } else if (part.cap || part.ticket) {
        const take = ease(age/.79);
        r.arm('R',1,lerp(17,-22,take),lerp(-34,-91,take),17,-32,-54);
        r.arm('L',1,-16,-67*take,10,-34,-17);
      } else if (active && clip==='idle') {
        const a = beat(age,.14,.43,1.63);
        r.arm('L',.8*a,-28,-64,12,-12,-17);
      }
    }
    if (hush && kid) {
      for (const side of ['L','R'] as const) r.arm(side,.9*hush,5,-22,9,-12,-26);
      r.add('head',.14*hush,0,0);
    }
    if (clip==='idle' || clip==='handsPockets') {
      r.add('chest',.016*rest + (elder?.044:0),0,.01*rest);
      r.add('neck',-.014*rest,rest*.037,0);
    }
    r.add('jaw',.15*this.jaw,0,0);
  }
}
