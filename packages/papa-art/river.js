import * as T from 'three';
import { BANK, RIVER } from '@world/papa/city';
import { GRADE, look } from '@engine/rendering/look';

// Across from the last kerb. The city has a solid floor, so the water must
// start behind its west barrier and lie just above it. One world-space
// surface, including on low. It can be seen from the road between fares.
export function tide(world, game, frames) {
  const {scene,air}=world, sky=air.dome.material.uniforms;
  const geometry=new T.PlaneGeometry(3200,19600).rotateX(-Math.PI/2);
  const time={value:0}, dawn={value:0};
  const material=new T.ShaderMaterial({
    uniforms:{ time,dawn,uHdr:look.uHdr,uExposure:look.uExposure,centre:{value:new T.Vector2(BANK,RIVER.z)} },
    vertexShader:`
      varying vec3 point;
      void main() {
        point=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
      }`,
    fragmentShader:`
      varying vec3 point;
      uniform float time, dawn;
      uniform vec2 centre;
      ${GRADE}
      float hash(vec2 p) {
        vec3 h=fract(p.xyx*vec3(.1148,.1027,.1223));
        h+=dot(h,h.zyx+31.27);
        return fract((h.x+h.z)*h.y);
      }
      float noise(vec2 p) {
        vec2 i=floor(p),f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
      }
      void main() {
        vec2 d=point.xz-cameraPosition.xz, p=point.xz-centre;
        float r=max(12.,-d.x), h=max(1.,cameraPosition.y-point.y);
        float crosswind=noise(p*vec2(.014,.002)+vec2(time*.34,.0));
        float wake=noise(p*vec2(.091,.009)-vec2(time*.71,.1*time)+crosswind*1.85);
        float silk=noise(p*vec2(.35,.044)+vec2(time*.39,time*.19)+wake*2.4);
        float ripple=(crosswind-.5)*.3+(wake-.5)*.92+(silk-.5)*.44;
        float slope=d.y/r+ripple*.084, eyeX=cameraPosition.x-centre.x;
        float bankZ=(eyeX+2070.)*slope+cameraPosition.z-centre.y;
        float elevation=h*(eyeX+2070.)/r-h+126.*ripple;
        // Short broken strokes travel down from the opposite warehouse windows.
        float house=floor(bankZ/167.+.5);
        float roof=113.+218.*hash(vec2(house,2.));
        float building=1.-smoothstep(roof-12.,roof+7.,elevation);
        float stripe=abs(fract(bankZ/167.+.5)-.5);
        float blink=hash(vec2(house,floor(elevation/38.)));
        float filament=smoothstep(.25,.5,silk)*smoothstep(.21,.8,wake);
        vec3 horizon=mix(vec3(.35,.31,.51),vec3(.98,.68,.49),dawn);
        vec3 deep=mix(vec3(.067,.094,.196),vec3(.26,.292,.414),dawn);
        vec3 ink=mix(horizon,deep,.48*building+.42*smoothstep(.03,.32,h/r));
        ink+=ripple*.18+vec3(.05,.054,.07)*silk;
        float bulbs=(1.-smoothstep(.02,.19,stripe))*(.10+.94*blink)*building;
        // Reflect the two main piers in their proper direction from any
        // viewpoint. The upright amber strokes narrow as the chop subsides.
        vec2 dist=vec2(1190.,2359.)+eyeX;
        vec2 tower=abs(slope*dist+cameraPosition.z-centre.y-vec2(502.,-827.));
        vec2 below=h*dist/r-h+ripple*112.;
        vec2 shadow=(1.-smoothstep(vec2(20.),vec2(131.),tower))*(1.-smoothstep(vec2(471.),vec2(537.),below));
        ink*=1.-.39*max(shadow.x,shadow.y);
        vec2 lights=exp(-tower*.017)*(1.-smoothstep(vec2(240.),vec2(540.),below));
        bulbs+=max(lights.x,lights.y)*1.8;
        ink+=vec3(1.,.66,.31)*bulbs*filament*(1.1-.6*dawn);
        ink+=vec3(1.,.8,.46)*pow(max(0.,wake+.31*silk-.42),3.)*dawn;
        ink=mix(ink,horizon*.86,smoothstep(2430.,5100.,length(d)));
        gl_FragColor=vec4(uHdr>.5?dIn(ink):ink,1.);
      }`
  });
  const mesh=new T.Mesh(geometry,material);
  mesh.name='New York | the water';
  mesh.position.set(BANK-1600,1.7,0);
  scene.add(mesh);

  // Only the last narration reaches morning. Interruption and reloading
  // another shift must leave all the street lighting at its original hour.
  const morning={zen:'#3e5688',mid:'#afa0b3',hor:'#ffb584',cl:'#ffb7a4',cs:'#8c779d',fogc:'#da9b93'};
  const palette=Object.entries(morning).map(([key,value])=>[
    sky[key].value, sky[key].value.clone(), new T.Color(value).convertLinearToSRGB()
  ]);
  const fog=new T.Color('#c28e94');
  if (look.uHdr.value) fog.convertLinearToSRGB();
  palette.push([air.fog.color,air.fog.color.clone(),fog]);
  const stars=sky.stars.value;
  const apply=value=>{
    if(dawn.value===value) return;
    dawn.value=value;
    for(const [colour,night,day] of palette) colour.lerpColors(night,day,value);
    sky.stars.value=stars*(1-value);
  };
  frames.push(camera=>{
    mesh.visible=camera.position.x-BANK<5300;
    const firstLight=game.dialogue.line?.focus==='dawn';
    const u=game.camera.calm?1:Math.min(1,game.dialogue.lineTicks/51);
    apply(firstLight ? .55+.45*u*u*(3-2*u) : 0);
  });
  return {
    update(t) { if(!game.camera.calm) time.value=t; },
    dispose() { apply(0); mesh.removeFromParent(); material.dispose(); geometry.dispose(); }
  };
}
