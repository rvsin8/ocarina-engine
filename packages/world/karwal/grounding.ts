import type { SceneData } from '../scenes/builder';

/** Save the foot of each wall before the game hands the meshes to physics.
 * Each base triangle contributes a line segment and height. The second
 * triangle, elevated lintels, invisible blockers and the fields cast none. */
export function groundEdges(data: Pick<SceneData, 'solids' | 'terrain'>): Float32Array {
  const edges: number[] = [];
  for (const {pos,idx,surf} of data.solids) {
    if (surf.invisible || (data.terrain && pos.length === 3*data.terrain.nx*data.terrain.nz)) continue;
    for (let i=0; i<idx.length; i+=3) {
      let a=3*idx[i], b=3*idx[i+1], c=3*idx[i+2];
      if (pos[a+1]>pos[c+1]) { const high=a; a=c; c=high; }
      if (pos[b+1]>pos[c+1]) { const high=b; b=c; c=high; }
      if (pos[a+1]>6 || pos[b+1]>6 || pos[c+1]<9) continue;
      edges.push(pos[a],pos[a+2],pos[b],pos[b+2],pos[c+1]);
    }
  }
  return Float32Array.from(edges);
}
