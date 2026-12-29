import type { Game } from '@gameplay/game';
import { SceneBuilder, type Batch, type SceneData } from '@world/scenes/builder';

export function inAlbum(g: Pick<Game,'save'|'sceneId'>) {
  return g.sceneId.startsWith('k-') || (g.sceneId.startsWith('gate-') && g.save.papa?.ch===3 && !g.save.papa.back);
}

// A walnut frame around the existing portrait. Keep the original print's
// coordinates and UVs, including the centre used by the knock particles.
function photograph(s:SceneData):Batch[] {
  const b=new SceneBuilder();
  b.at(145,0,-113,0,()=>{
    for(const dir of [-1,1]){
      b.box(dir*46.4,21,0,5,87,12,{mat:'timber',tint:'#64412c',bevel:.9,solid:false});
      b.box(dir*44.4,26,6.2,1.2,78,1,{mat:'brass',bevel:.17,solid:false});
      for(const y of [21,103]){
        if(dir>0) b.box(0,y,0,95,5,11.9,{mat:'timber',tint:'#795538',bevel:.7,solid:false});
        b.box(dir*46,y+1.5,6,2,2,1.4,{mat:'brass',bevel:.31,solid:false});
      }
    }
    b.box(0,18,0,103,3,21,{mat:'timber',tint:'#986334',bevel:.4,solid:false});
    b.box(0,2,-2,88,16,14,{mat:'timber',tint:'#70422c',bevel:.4,solid:false});
  });
  const batches=s.batches.map<Batch>(batch=>batch.mat==='photo' ? {...batch,mat:'siblings'} : batch);
  return batches.concat(b.build(s.id,s.name,s.env,false).batches);
}

/** The same playable portrait belongs to two games. In Chapter 3 the
 * remembered light changes as the story is told a second time. Only the
 * renderer sees this copy. The recorded crossing keeps all its landmarks. */
export function crossing(g:Pick<Game,'scene'|'sceneId'|'save'>):SceneData {
  if (!inAlbum(g) || !g.sceneId.startsWith('gate-')) return g.scene;
  const court=g.sceneId==='gate-court', late=g.sceneId==='gate-wall'||g.sceneId==='gate-home';
  const {scene:s}=g;
  return {...s,batches:court?photograph(s):s.batches,env:{
    ...s.env, sunset:true, clouds:.39,
    pal: court ? ['#6483aa','#a1a4b8','#eab484','#ffebc9','#ecc4a3','#846b85',0] :
      late ? ['#1d2550','#60466c','#b95142','#ffd091','#aa6265','#3d3552',.44] :
        ['#36345e','#805370','#e06b49','#ffdaa2','#d58b78','#4d365d',.16],
    sun:{az:-2.73,el:court ? .42 : late ? .16 : .26,color:late?'#ff9667':'#ffbf83',power:court?2.27:late?1.53:1.96},
    ambient:{sky:'#a3b2eb',ground:'#af7667',power:1.12},
    fog:{color:late?'#644363':'#985963',sun:'#ed916c',near:360,far:late?1900:2220},
    exposure:1.15,
  }};
}
