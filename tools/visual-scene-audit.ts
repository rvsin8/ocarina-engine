import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { CollisionWorld } from '@engine/physics/collision-world';
import { makeInput } from '@engine/input/input';
import { Game } from '@gameplay/game';
import { newSave } from '@gameplay/inventory/save';
import { SCENES } from '@world/scenes';
const digest=(x:unknown)=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
async function run(){
 await CollisionWorld.init();const report=[];
 for(const [scene,spawn,won] of [['village','start',false],['village','festival',true],['village','north',false],['village','longhouse',false],['longhouse','door',false],['field','south',false],['field','hollow',false],['hollow','entry',false],['lab','start',false]] as const){
  const g=new Game(SCENES,{...newSave(),scene,spawn,won});const s=g.scene;
  const actors=Array.from(g.actors.all()).map(a=>({type:a.type,pos:a.pos,who:(a as any).who??null}));
  const spawns=digest(s.spawns),actorHash=digest(actors),terrainHash=digest(s.terrain?.h??null),collisionHash=digest(s.solids),existingInstancesHash=digest([...s.instances].filter(([k])=>k!=='mustard')),lightsHash=digest(s.lights),waterHash=digest(s.water),splatHash=digest(s.terrain?.splat??null);
  const staticTriangles=s.batches.reduce((t,b)=>t+b.idx.length/3,0),staticVertices=s.batches.reduce((t,b)=>t+b.pos.length/3,0),plants=s.instances.get('mustard')?.length??0;
  for(let i=0;i<90;i++)g.step(makeInput(0,0));
  const at=s.spawns[spawn].pos;assert(g.player.grounded,scene+'/'+spawn+' grounded');assert(Math.hypot(g.player.pos.x-at.x,g.player.pos.z-at.z)<30,scene+'/'+spawn+' near entrance');assert.equal(g.sceneId,scene);assert.equal(g.player.health,16);
  report.push({scene,spawn,won,actorCount:actors.length,spawns,actorHash,terrainHash,collisionHash,existingInstancesHash,lightsHash,waterHash,splatHash,staticTriangles,staticVertices,plants,grounded:g.player.grounded,playerHealth:g.player.health});
 }
 console.log(JSON.stringify(report,null,2));
}
void run().catch(e=>{console.error(e);process.exitCode=1});
