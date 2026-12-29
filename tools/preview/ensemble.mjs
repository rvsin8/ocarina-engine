// Cast studies for comparing a face, stance and profile before approving a change.
//   CHROMIUM_PATH=/usr/bin/chromium node tools/preview/ensemble.mjs /tmp/family
import { execFileSync } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';

const dest=process.argv[2];
if (!dest) throw new Error('Supply a directory for the printed studies.');
await mkdir(dest,{recursive:true});
function sheet(name,cols,w,h,shots) {
  execFileSync(process.execPath,[path.join(import.meta.dirname,'sheet.mjs'),
    path.resolve(dest,name+'.png'),cols,w,h,JSON.stringify(shots)],{stdio:'inherit'});
  console.log(name,shots.length);
}
const papa=['papa-boy','papa-young','papa-cab','papa-elder'];
const family=['sis-girl','sis-elder','son','bapu'];
const children=['kid-red','kid-patka','kid-shawl','kid-court'];
const friends=['pehlwan','bittu-elder','aunty','bebe'];
const passengers=['fare-nurse','fare-suit','fare-old','fare-harpal','fare-father'];
for(const [name,cast] of Object.entries({papa,family,children,friends,passengers})) {
  sheet(name,4,360,340,cast.flatMap(id=>[.12,.84,1.69,2.84].map(yaw=>({
    id,yaw,zoom:'study',bg:'#babab3'
  }))));
}
// Lock camera height across the two rows. Leave out the floor for the shape test.
for (const silhouette of [true,false]) {
  sheet(silhouette?'silhouettes':'costume',8,240,460,[...papa,...family,...children,...friends].map(id=>({
    id,yaw:.78,h:1.82,silhouette,bg:silhouette?'#f4eddb':'#babab3',
  })));
}
sheet('expressions',7,280,290,['papa-elder','sis-girl','kid-red','papa-cab'].flatMap(id=>
  Array.from({length:7},(_,mood)=>({id,yaw:.31,zoom:'study',bg:'#babab3',mood}))));
