import {after, extend} from './shade.js';

/** A lamp at each landing and the line of the rail, broken up by the
 * existing wave normals. Keep everything in the canal's own water pass. */
export function riverLight(m) {
  const old=m.fragmentShader;
  m.fragmentShader=old.replace('float ed = vDp', `
    vec2 p=vWPos.xz;
    float rail=abs(p.x);
    float side=1.-smoothstep(118.,215.,rail);
    float along=mod(p.y+75.,300.)-155.;
    float shadow=exp(-.0027*(rail-121.)*(rail-121.));
    float flame=exp(-along*along*.00028);
    float flicker=smoothstep(.65,1.42,a);
    col=mix(col,vec3(.043,.094,.124),.42+shadow*.30);
    col+=vec3(.82,.37,.155)*(.18+flicker*.5)*(.35+.65*side)*flame;
    col+=vec3(.32,.12,.11)*smoothstep(.91,1.49,a)*.34;
    float ed = vDp`);
  m.needsUpdate=true;
  return ()=>{ m.fragmentShader=old;m.needsUpdate=true; };
}

/** The bunting between the camera and the player dissolves across the
 * eye line. Leave the puzzle, the distant strings and the rail unobstructed. */
export function canalFlags(m, canal=false) {
  return extend(m,'karwal-canal-flags-'+canal,s=>{
    s.fragmentShader=after(s.fragmentShader,'common','uniform vec3 uFocus;');
    s.fragmentShader=after(s.fragmentShader,'alphatest_fragment',`
      if(vWPos.y>97. && vWPos.y<190.){
        vec3 centre = uFocus+vec3(0.,32.,0.)-cameraPosition;
        vec3 ray=vWPos-cameraPosition;
        float u=dot(ray,centre)/max(1.,dot(centre,centre));
        // Cut the cord as well as the triangles. Dissolve the ends to
        // keep the transition gradual as the player walks beneath it.
        float radius=length(ray-centre*u)/max(.09,u);
        float noise=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
        ${canal ? `
          // Each transverse cord spans a single station. Fade all its
          // pennants together before it crosses the player. The long
          // string of lights on the opposite bank stays up.
          float dz = uFocus.z-cameraPosition.z;
          float nearEnd=(vWPos.z-cameraPosition.z)/min(-1.,dz);
          if (dz < -60. && vWPos.x> -241. && vWPos.x<119. && nearEnd<.56+.135*noise) discard;
        ` : `
          if(u<.96 && radius<53.+31.*noise) discard;
        `}
      }
    `);
  });
}

/** The boards catch the lantern in thin slivers, strongest on the wet
 * outer edges. Distinguish pins, end joints and the scuffed central run. */
export function planking(m) {
  return extend(m,'karwal-lock-boards',s=>{
    s.fragmentShader=after(s.fragmentShader,'common','uniform vec3 uFocus;');
    s.fragmentShader=after(s.fragmentShader,'color_fragment',`
      if(abs(vWPos.y)<1. && abs(vWPos.x)<123.){
        vec2 d=vWPos.xz-uFocus.xz;
        vec2 pin=vec2(abs(abs(vWPos.x)-98.),abs(mod(vWPos.z,23.)-11.5));
        float iron=1.-smoothstep(.44,1.12,length(pin));
        float water=smoothstep(79.,123.,abs(vWPos.x));
        float stained=vn3(vec3(vWPos.xz*.022,3.));
        diffuseColor.rgb*=vec3(.88,.87,.92)*(.87+.21*stained-water*.35-iron*.56);
        diffuseColor.rgb+=vec3(.28,.11,.029)*exp(-dot(d,d)/5180.);
      }
    `);
  });
}
