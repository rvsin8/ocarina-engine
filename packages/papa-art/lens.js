import * as T from 'three';
import { GRADE, look } from '@engine/rendering/look';

// Title and portrait only. Render to the same linear working space as the
// game's HDR presets, then focus on Papa's eyes using the actual depth buffer.
export function portraitLens(gl,camera) {
  const target=new T.WebGLRenderTarget(1,1,{
    type:T.HalfFloatType, depthTexture:new T.DepthTexture(1,1),
    samples:Math.min(4,gl.capabilities.maxSamples)
  });
  const uniforms={
    picture:{value:target.texture}, depthMap:{value:target.depthTexture},
    stepUV:{value:new T.Vector2()}, focus:{value:90}, near:{value:camera.near},
    far:{value:camera.far},uExposure:look.uExposure
  };
  const material=new T.ShaderMaterial({uniforms,depthWrite:false,depthTest:false,
    vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`${GRADE}
      varying vec2 v; uniform sampler2D picture,depthMap;
      uniform vec2 stepUV; uniform float focus,near,far;
      float linearZ(vec2 uv){
        float z=texture2D(depthMap,uv).x;
        return near*far/(far+z*(near-far));
      }
      void main(){
        float d=linearZ(v);
        float blur=smoothstep(.11,.63,abs(1.-focus/d));
        vec3 color=texture2D(picture,v).rgb;
        float weight=1.;
        if(blur>.015){
          vec2 disk=vec2(1.,0.);
          for(int i=1;i<=18;i++){
            disk=mat2(-.73737,.67549,-.67549,-.73737)*disk;
            vec2 q=v+disk*stepUV*blur*sqrt(float(i)/18.);
            float gather=smoothstep(.65,1.,linearZ(q)/min(d,focus*1.6));
            color+=texture2D(picture,q).rgb*gather;weight+=gather;
          }
        }
        vec3 rgb=dOut(color/weight);
        gl_FragColor=vec4(rgb,1.);
      }`});
  const screen=new T.Scene(),quad=new T.Mesh(new T.PlaneGeometry(2,2),material);
  quad.frustumCulled=false;screen.add(quad);
  const flat=new T.OrthographicCamera(-1,1,1,-1,0,1);
  const size=new T.Vector2(),eye=new T.Vector3();
  return {
    draw(render,player) {
      gl.getDrawingBufferSize(size);
      target.setSize(size.x,size.y);uniforms.stepUV.value.set(.007*size.y/size.x,.007);
      const previous=gl.getRenderTarget(), hdr=look.uHdr.value;
      try {
        gl.setRenderTarget(target);look.uHdr.value=1;
        render();
      } finally {
        look.uHdr.value=hdr;gl.setRenderTarget(previous);
      }
      eye.copy(player.pos);eye.y+=59;eye.applyMatrix4(camera.matrixWorldInverse);
      uniforms.focus.value=-eye.z;
      gl.render(screen,flat);
    },
    dispose(){target.dispose();quad.geometry.dispose();material.dispose();}
  };
}
