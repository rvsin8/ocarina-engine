import * as T from 'three';
import { HUMAN } from '@engine/animation/library/humanoid';
import { sampleClip } from '@engine/animation/clip';
import { newPose } from '@engine/animation/pose';
import { MARQUEES } from '@world/papa/pandal';
import { Rig } from '@engine/rendering/rig';
import { after, extend } from './shade.js';

// Spectators borrow the fair's already loaded rigs and far indices. A row
// shares one skeleton, with smaller independent shifts of weight per seat.
// There are no extra NPCs in the simulation or changes to either opponent.
const cast = [
  ['farmer','sitGround'], ['aunty','sitWarm'], ['kid-patka','sitGround'],
  ['shopkeeper','sitGround'], ['bapu','sitWarm'], ['kid-red','sitGround'],
  ['masterji','armsCrossed'], ['aunty','idle'], ['farmer','clap'], ['kid-shawl','cheer']
];
// Ratios in linear RGB. Keep the value of the original fabric, and leave
// faces, head coverings, hands and the hems of the garments alone.
const dyes=[
  [1.74,.41,.28],[1.93,1.04,.19],[.22,.8,1.14],[.6,.36,1.24],
  [.16,.77,.48],[1.36,.5,.68],[1.18,1.04,.86],[.58,.73,1.65]
];
// The GLBs store vertex coordinates in a quantized box. Rest height in
// that box isn't the standing height in metres, especially for children.
// Select the cloth region authored by family.py before fading at the hem.
export function coatWeights(geometry) {
  const { position, uv1 } = geometry.attributes;
  const weights = new T.BufferAttribute(new Uint8Array(position.count), 1, true);
  if (!uv1) return weights;
  if (!geometry.boundingBox) geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox;
  const height = max.y - min.y || 1;
  for (let i = 0; i < position.count; i++) {
    if (uv1.getY(i) >= .01 || Math.round(16 * uv1.getX(i)) !== 5) continue;
    const h = (position.getY(i) - min.y) / height;
    weights.setX(i, T.MathUtils.smoothstep(h, .39, .47));
  }
  return weights;
}

function locations() {
  const groups = cast.map(()=>[]);
  function add(i,a,r,h,standing=false) {
    const j=standing?6+((i*7+Math.floor(i/5))%4):(i*11+Math.floor(i/6))%6;
    const scale = 35 + 2.6*Math.sin(i*4.7) + (standing?1:0);
    groups[j].push([Math.sin(a)*r,h,Math.cos(a)*r,a+Math.PI+.18*Math.sin(i*67),
      scale,...dyes[(i*5+j*3)%dyes.length]]);
  }
  // Leave an aisle in front of the playable approach from the south and
  // clear the wrestlers' waiting spots at the east and west corners.
  for(let i=0;i<41;i++) {
    const a=i*Math.PI*2/41;
    if(Math.cos(a)>.9 || i%11===1 || i%11===9) continue;
    add(i,a,197+Math.cos(i*3)*4,11);
    if((i*9)%7<4) add(i,a+.08,296+10*Math.cos(i*.47),0,true);
  }
  // Pairs in conversation in the shade. Use the same rotation as the
  // canvas. The space in front of every counter stays walkable.
  MARQUEES.forEach(([e,n,s],i)=>{
    const a=Math.atan2(-e,n)+.17*Math.sin(i*1.47);
    const place=(j,x,z,angle,scale)=>{
      const xx=36*e+s*(x*Math.cos(a)+z*Math.sin(a));
      const zz=-36*n+s*(-x*Math.sin(a)+z*Math.cos(a));
      groups[j].push([xx,1,zz,a+angle,scale,...dyes[(3*i+5*j)%dyes.length]]);
    };
    place(i%2?6:7,-31,13,.8+Math.sin(i*.9),35);
    place(i%2?7:6,22,28,-1.95,33+i%4);
    if(i%3) place((i*7)%6,-66,51,-.55,34);
  });
  return groups;
}
// Larger pools beneath the canvas and small, dense patches at the
// sitters' feet. One mask for the ground and the raised lip, built once.
function shadeMap(data,places) {
  const n=1024, extent=2330;
  const mask=new Uint8Array(n*n), scale=n/(2*extent);
  function put(x,z,r,w) {
    const xx=x*scale+n/2,zz=z*scale+n/2,d=r*scale;
    for(let j=Math.max(0,Math.floor(zz-d));j<Math.min(n,zz+d);j++)
      for(let i=Math.max(0,Math.floor(xx-d));i<Math.min(n,xx+d);i++){
        const f=((i+.5-xx)**2+(j+.5-zz)**2)/(d*d);
        if(f<1) mask[j*n+i]=Math.min(255,mask[j*n+i]+w*(1-f)**2);
      }
  }
  for(const [k,v] of data.repeats||[]) if(k.startsWith('pandal-')) {
    for(const {x,z,s} of v.list) put(x,z,235*s,163);
  }
  for(const row of places) for(const [x,,z] of row) put(x,z,36,184);
  const t=new T.DataTexture(mask,n,n,T.RedFormat);
  t.minFilter=t.magFilter=T.LinearFilter; t.needsUpdate=true;
  return {
    dispose:()=>t.dispose(),
    shade(m) {
      return extend(m,'mela-shade',s=>{
        s.uniforms.uMela={value:t};
        s.fragmentShader=after(s.fragmentShader,'common','uniform sampler2D uMela;');
        s.fragmentShader=after(s.fragmentShader,'roughnessmap_fragment',`
          float foot_=texture2D(uMela,.5+vWPos.xz/${2*extent}.).r;
          diffuseColor.rgb*=1.-vec3(.64,.55,.43)*foot_;
        `);
      });
    },
  };
}
export function spectators(world,game,frames) {
  const crowd=new T.Group(), all=[], places=locations(), time={value:0};
  const batches=[],shade=shadeMap(game.scene,places);
  for (const [i,[id,clipName]] of cast.entries()) {
    const model=world.assets.ready('cast/'+id);
    if(!model || !places[i].length) continue;
    const {root,mats}=world.assets.instance(model,.13,new T.Vector4(.16,.1,.66,.08));
    const rig=new Rig(root,'humanoid',model.extras.armBind??42);
    const clip=HUMAN[clipName], pose=newPose(clip.skel);
    root.updateMatrixWorld(true);
    root.traverse(m=>{
      if(!m.isSkinnedMesh) return;
      const src=m.geometry, far=src.userData.coarse;
      const g=new T.InstancedBufferGeometry();
      for(const [name,a] of Object.entries(src.attributes)) g.setAttribute(name,a.clone());
      const range=far?.levels.at(-1);
      if(!range) { m.visible=false; return; }
      g.setIndex(new T.BufferAttribute(far.index.array.slice(range.start,range.start+range.count),1));
      g.instanceCount=places[i].length;
      const fields=new T.InstancedInterleavedBuffer(new Float32Array(places[i].flat()),8);
      fields.setUsage(T.DynamicDrawUsage);
      batches.push({g,fields,people:places[i]});
      g.setAttribute('aCoat',coatWeights(src));
      g.setAttribute('aSeat',new T.InterleavedBufferAttribute(fields,4,0));
      g.setAttribute('aClothes',new T.InterleavedBufferAttribute(fields,4,4));
      m.geometry=g; m.frustumCulled=false; m.castShadow=false;
      // Quantized GLBs need their authored bind-to-model transform here.
      const matrix=m.matrixWorld.clone(), inverse=matrix.clone().invert();
      extend(m.material,'mela-seats',shader=>{
        Object.assign(shader.uniforms,{uBowl:time,uToModel:{value:matrix},uToBind:{value:inverse}});
        shader.vertexShader=after(shader.vertexShader,'common',`
          attribute float aCoat;
          attribute vec4 aSeat;
          attribute vec4 aClothes;
          uniform mat4 uToModel, uToBind;
          uniform float uBowl;
          varying float vCloth;
          varying vec3 vCoat;
          mat3 turnSeat(float a) {
            float s=sin(a),c=cos(a);
            return mat3(c,0.,-s, 0.,1.,0., s,0.,c);
          }`);
        shader.vertexShader=after(shader.vertexShader,'skinnormal_vertex',
          'objectNormal=turnSeat(aSeat.w)*objectNormal;');
        shader.vertexShader=after(shader.vertexShader,'skinning_vertex',`
          vec3 seated=(uToModel*vec4(transformed,1.)).xyz;
          float tilt=smoothstep(.3,1.7,seated.y);
          float phase=aSeat.x*2.9;
          seated.x+=tilt*(.04*sin(uBowl*1.81+phase)+.042*cos(phase));
          seated.z+=tilt*(.024*sin(uBowl*2.17+phase)+.067*sin(phase));
          vec3 q=aSeat.xyz+turnSeat(aSeat.w)*seated*aClothes.x;
          transformed=(uToBind*vec4(q,1.)).xyz;
          vCloth=aCoat;
          vCoat=aClothes.yzw;
        `);
        shader.fragmentShader=after(after(shader.fragmentShader,'common','varying vec3 vCoat; varying float vCloth;'),
          'color_fragment',`vec3 dye=vCoat*dot(diffuseColor.rgb,vec3(.41,.4,.23));
            diffuseColor.rgb=mix(diffuseColor.rgb,dye,.86*vCloth);`);
      });
    });
    all.push({root,mats,pose,rig,clip,seed:i*13.52});
    crowd.add(root);
  }
  // The poses share a draw. Submit only seats in the current frustum.
  const frustum=new T.Frustum(),vp=new T.Matrix4(),sphere=new T.Sphere(undefined,47);
  frames.push(camera=>{
    frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    const p=game.player.pos;
    for(const {g,fields,people} of batches) {
      let count=0;
      for(const row of people) {
        const [x,y,z]=row;
        sphere.center.set(x,y+29,z);
        if(!frustum.intersectsSphere(sphere)) continue;
        if((x-p.x)**2+(z-p.z)**2<25**2) continue;
        const radius2=(x-camera.position.x)**2+(z-camera.position.z)**2;
        if(radius2<49**2 || radius2>1980**2) continue;
        fields.array.set(row,count++*8);
      }
      g.instanceCount=count;
      if(count) fields.needsUpdate=true;
    }
  });
  world.scene.add(crowd);
  return {
    shade:shade.shade,
    update(t) {
      time.value=game.camera.calm?0:t;
      for(const {rig,clip,pose,seed} of all) {
        sampleClip(clip,(t*(24+seed*.06)+seed)%clip.len,pose);
        rig.apply(pose,pose,0,{lookYaw:.1*Math.sin(t*1.25+seed),lookPitch:.035*Math.cos(t+seed)});
      }
    },
    dispose() {
      crowd.removeFromParent(); shade.dispose();
      for(const {root,mats} of all) {
        root.traverse(m=>{
          if(m.isSkinnedMesh) {
            if(m.geometry.isInstancedBufferGeometry)m.geometry.dispose();
            m.skeleton.dispose();
          }
        });
        mats.forEach(m=>m.dispose());
      }
    }
  };
}
