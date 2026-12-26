import * as T from 'three';

// Fade hard map-edge terrain into the new distant ridges in display space.
// Keep the existing terrain shader, vertex data and gameplay surfaces intact.
export function gradeHills(m,night) {
  const before=m.onBeforeCompile,key=m.customProgramCacheKey;
  m.customProgramCacheKey=()=>key.call(m)+':ridgeline:'+night;
  m.onBeforeCompile=function(shader,renderer){
    before.call(this,shader,renderer);
    const end=shader.fragmentShader.lastIndexOf('}');
    const code=`
    float atRidge=smoothstep(940.,1850.,length(cameraPosition-vWPos))*smoothstep(55.,280.,vWPos.y);
    vec3 shadowTint=${night?'vec3(.22,.215,.40)':'vec3(.31,.41,.57)'};
    vec3 topTint=${night?'vec3(.45,.405,.63)':'vec3(.56,.65,.75)'};
    float bluff=vn3(vec3(vWPos.xz*.006,vWPos.y*.002));
    vec3 mountain=mix(topTint,shadowTint,.18+.56*bluff+.25*clamp(vWPos.y/540.,0.,1.));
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
