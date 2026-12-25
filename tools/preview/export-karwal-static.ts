import { writeFileSync } from 'node:fs';
import { newSave } from '@gameplay/inventory/save';
import { buildVillage } from '@world/scenes/village';
import { buildField } from '@world/scenes/field';
import * as foliage from '@engine/rendering/foliage';
const base=process.argv[2];
for(const data of [buildVillage(newSave()), buildField(newSave())]){
 const terrain=data.terrain?{...data.terrain,h:Array.from(data.terrain.h),splat:Array.from(data.terrain.splat)}:null;
 const plants=data.instances.get('mustard')??[];
 const fn=(foliage as any).mustardGeometry, g=typeof fn==='function'&&plants.length?fn():null;
 const mustard=g?{pos:Array.from(g.getAttribute('position').array),nrm:Array.from(g.getAttribute('normal').array),col:Array.from(g.getAttribute('color').array),uv:Array.from(g.getAttribute('uv').array),idx:Array.from(g.getIndex()!.array),instances:plants}:null;
 g?.dispose();writeFileSync(base+'-'+data.id+'.json',JSON.stringify({id:data.id,batches:data.batches,terrain,env:data.env,mustard}));
}
