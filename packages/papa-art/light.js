import * as T from 'three';

/** Colour of the far hills in display space, shared by the ground and by the trees standing on it. */
export const RIDGE = night => `
    float atRidge=smoothstep(940.,1850.,length(cameraPosition-vWPos))*smoothstep(55.,280.,vWPos.y);
    // Haze pools at the foot of the hills and thins toward the crest, so each range sits behind the last.
    vec3 crest=${night?'vec3(.225,.215,.40)':'vec3(.40,.49,.63)'},slope_=${night?'vec3(.34,.30,.51)':'vec3(.52,.60,.70)'},mist=${night?'vec3(.56,.43,.58)':'vec3(.80,.79,.77)'};
    float bluff=vn3(vWPos*.0052)*.65+vn3(vWPos*.0131)*.35;
    vec3 mountain=mix(slope_,crest,smoothstep(.30,.72,bluff*.55+.45*clamp(vWPos.y/420.,0.,1.)));mountain=mix(mist,mountain,smoothstep(30.,250.,vWPos.y+60.*(bluff-.5)));`;

// Fade hard map-edge terrain into the new distant ridges in display space.
// Keep the existing terrain shader, vertex data and gameplay surfaces intact.
export function gradeHills(m,night) {
  const before=m.onBeforeCompile,key=m.customProgramCacheKey;
  m.customProgramCacheKey=()=>key.call(m)+':ridgeline:'+night;
  m.onBeforeCompile=function(shader,renderer){
    before.call(this,shader,renderer);
    const end=shader.fragmentShader.lastIndexOf('}');
    const code=`
    ${RIDGE(night)}
    gl_FragColor.rgb = mix(gl_FragColor.rgb,uHdr>.5?dIn(mountain):mountain,.79*atRidge);
    `;
    shader.fragmentShader=shader.fragmentShader.slice(0,end)+code+shader.fragmentShader.slice(end);
  };
  m.needsUpdate=true;
  return ()=>{m.onBeforeCompile=before;m.customProgramCacheKey=key;m.needsUpdate=true;};
}

// Keep the direct light, cast shadows and the reflection direction in agreement
// as the stock camera's moving shadow frustum is updated each frame.
export function sunAngle(scene,direction) {
  const original=scene.onBeforeRender;
  const sun=scene.getObjectByProperty('isDirectionalLight',true);
  if(!sun) return ()=>{};
  const p=sun.position.clone();
  scene.onBeforeRender=function(...args){
    original.apply(this,args);
    sun.position.copy(sun.target.position).addScaledVector(direction,2100);
    sun.updateMatrixWorld(true);
  };
  return ()=>{scene.onBeforeRender=original;sun.position.copy(p);};
}

export function contact(scene,game){
  const geometry=new T.PlaneGeometry(36,29).rotateX(-Math.PI/2);
  const shader=new T.ShaderMaterial({
    transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,
    vertexShader:`varying vec2 vUV;
      void main(){vUV=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 vUV;
      void main(){float d=length(vUV-.5);gl_FragColor=vec4(.048,.024,.065,.52*(1.-smoothstep(.05,.5,d)));}`
  });
  const pad=new T.Mesh(geometry,shader);
  scene.add(pad);
  return {
    update(){
      const p=game.player.pos, h=game.scene.height(p.x,p.z);
      pad.visible=Math.abs(p.y-h)<6 && game.player.grounded!==false;
      pad.position.set(p.x,p.y+.52,p.z);
      pad.rotation.y=game.player.yaw;
    },
    dispose(){pad.removeFromParent();geometry.dispose();shader.dispose();}
  };
}

/** The last light of Karwal is the brightest thing in the evening: everyone turned to it is lit by it. */
export function lantern(world,frames,strength){
  const set=new Map();
  const apply=()=>{for(const l of world.lights?.lights??[]){
    if(l.distance<900||l.position.y<200)continue;
    const previous=set.get(l);
    if(previous?.boosted===l.intensity)continue;
    const baseline=l.intensity, color=l.color.clone();
    l.intensity=baseline*strength;l.color.set('#ffa64d');
    set.set(l,{baseline,boosted:l.intensity,color:previous&&color.getHex()===0xffa64d?previous.color:color});
  }};
  frames.push(apply);
  return ()=>{
    const index=frames.indexOf(apply);if(index>=0)frames.splice(index,1);
    for(const [light,record] of set){
      if(light.intensity===record.boosted)light.intensity=record.baseline;
      if(light.color.getHex()===0xffa64d)light.color.copy(record.color);
    }
    set.clear();
  };
}
