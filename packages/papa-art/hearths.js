import * as T from 'three';

/** Small chulha flues and the neighbours' open Lohri fires. Streaks rise
 * vertically first, then take the same wind over the roofline. Reuse the
 * height and slow-noise channels of the existing water relief. */
export function hearths(scene, game, noise, high) {
  const mouths = [];
  const locations = game.scene.repeats;
  for (const {x,y,z} of locations?.get('lane-flue')?.list ?? [])
    mouths.push(x,y+52,z,1);
  for (const {x,y,z} of locations?.get('embers')?.list ?? [])
    mouths.push(x,y+13,z,1.56);
  const shape = new T.PlaneGeometry(1,1,1, high ? 16 : 9);
  const g = new T.InstancedBufferGeometry().copy(shape);
  shape.dispose();
  g.instanceCount = mouths.length/4;
  g.setAttribute('mouth',new T.InstancedBufferAttribute(new Float32Array(mouths),4));
  const time = {value:0};
  const m = new T.ShaderMaterial({
    transparent:true, depthWrite:false, side:T.DoubleSide, forceSinglePass:true,
    uniforms:{clock:time, noiseMap:{value:noise}, distanceLimit:{value:high ? 2380 : 1620}},
    vertexShader:`
      attribute vec4 mouth;
      uniform float clock, distanceLimit;
      varying vec4 v;
      void main() {
        vec2 delta = cameraPosition.xz - mouth.xz;
        float d = length(delta);
        float fade = smoothstep(68.,170.,d)*(1.-smoothstep(.68,1.,d/distanceLimit));
        float seed = fract(dot(mouth.xz,vec2(.431,.131)));
        float h = uv.y;
        vec2 right = vec2(delta.y,-delta.x)/max(1.,d);
        float pulse = sin(h*10.-clock*1.35+seed*34.);
        float curl = pulse*18.*h + sin(h*19.-clock*2.+seed*91.)*8.*h;
        vec3 p = mouth.xyz;
        p.xz += vec2(107.,-39.)*h*h;
        p.xz += right*(curl+position.x*(22.+119.*h)*mouth.w);
        p.y += h*(158.+51.*seed)*mouth.w;
        v = vec4(2.*position.x,h,seed,fade);
        gl_Position = fade > .001 ? projectionMatrix*viewMatrix*vec4(p,1.) : vec4(2.,2.,2.,1.);
      }`,
    fragmentShader:`
      varying vec4 v;
      uniform float clock;
      uniform sampler2D noiseMap;
      void main(){
        vec2 uv = vec2(v.x*.14,v.y*.92-clock*.19)+v.z;
        vec2 n = texture2D(noiseMap,uv).ba;
        float swirls = texture2D(noiseMap,uv*2.31+n*.12).b;
        float x = v.x+(n.y-.5)*.83*min(v.y*9.,1.);
        float body = (1.-smoothstep(.09,.92,abs(x)))*(1.-smoothstep(.68,1.,abs(v.x)));
        body *= smoothstep(0.,.09,v.y)*(1.-smoothstep(.21,1.,v.y));
        float alpha = v.w*body*(.12+.38*smoothstep(.25,.74,n.x*.75+swirls*.25));
        vec3 hue = mix(vec3(.31,.25,.25),vec3(.83,.60,.41),n.y+.24*v.y);
        gl_FragColor = vec4(hue,alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new T.Mesh(g,m);
  mesh.name = 'Winter kitchens';
  mesh.frustumCulled = false;
  scene.add(mesh);
  return {
    update(t) { if (!game.camera.calm) time.value=t; },
    dispose() { mesh.removeFromParent(); g.dispose(); m.dispose(); },
  };
}
