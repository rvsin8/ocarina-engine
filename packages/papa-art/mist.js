import * as T from 'three';

/** Low, separate banks across the fields. They stay in the landscape as
 * the view turns. Depth testing keeps walls, branches and nearby people
 * in front. A small, repeating value field is shared by every layer. */
export function mist(scene,game,high) {
  const night=game.sceneId==='k-last';
  let seed=8253;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const pixels=Uint8Array.from({length:128*128},()=>Math.floor(256*rand()));
  const map=new T.DataTexture(pixels,128,128,T.RedFormat);
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.minFilter=T.LinearMipmapLinearFilter;
  map.generateMipmaps=true;
  map.magFilter=T.LinearFilter;
  map.needsUpdate=true;
  const g=new T.InstancedBufferGeometry();
  const corners=[-1,0,0,1,0,0,1,1,0,-1,1,0];
  g.setIndex([0,1,2,0,2,3]);
  g.setAttribute('position',new T.Float32BufferAttribute(corners,3));
  const banks=[];
  for(let i=-13;i<=7;i++) for(let j=-9;j<=8;j++) {
    // A narrow break in the village and an uneven edge to the banks.
    const x=760*(i+rand()),z=760*(j+rand());
    if(Math.abs(x)<4760 && Math.abs(z)<3450 && rand()<.68) continue;
    banks.push(x,z,rand(),rand());
    if(high && rand()<.32) banks.push(x-400,z+180,rand(),rand());
  }
  g.instanceCount=banks.length/4;
  g.setAttribute('bank',new T.InstancedBufferAttribute(new Float32Array(banks),4));
  const t={value:0};
  const m=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    uniforms:{field:{value:map},clock:t,colour:{value:new T.Color(night?'#848bb2':'#dedac3')}},
    vertexShader:`
      attribute vec4 bank;
      varying vec4 v;
      varying vec2 st;
      uniform float clock;
      void main(){
        vec2 delta=cameraPosition.xz-bank.xy;
        float d=length(delta);
        vec2 right=vec2(delta.y,-delta.x)/max(1.,d);
        vec2 xz=bank.xy+position.x*(500.+bank.w*630.)*right;
        float top=62.+bank.z*88.;
        vec3 p=vec3(xz.x,position.y*top-29.+bank.w*13.,xz.y);
        float fade=smoothstep(120.,470.,d)*(1.-smoothstep(1020.,2070.,d));
        float overhead=1.-smoothstep(170.,520.,cameraPosition.y);
        v=vec4(position.xy,fade*overhead,bank.w);
        st=(vec2(position.x*6.+bank.w*89.+clock*.044,position.y*2.+bank.z*77.))/128.;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec4 v;
      varying vec2 st;
      uniform vec3 colour;
      uniform sampler2D field;
      void main(){
        float f=texture2D(field,st).r*.77+texture2D(field,st*3.5).r*.23;
        float y=(v.y-.31)*1.69;
        float alpha=max(0.,1.-v.x*v.x-y*y);
        alpha*=alpha*v.z*(.085+.27*f)*smoothstep(.12,.81,f+v.w*.17);
        gl_FragColor=vec4(colour,alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const mass=new T.Mesh(g,m);
  mass.frustumCulled=false;
  mass.renderOrder=2;
  scene.add(mass);
  return {update(time){if(!game.camera.calm)t.value=time;},dispose(){
    scene.remove(mass);g.dispose();m.dispose();map.dispose();
  }};
}
