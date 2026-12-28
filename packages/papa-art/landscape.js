import * as T from 'three';
import { brickCrossing } from './canal.js';
import { MUSTARD_PLOTS } from '@world/scenes/karwal';
import { CROP, cropAt, strips } from './land.js';
import { canalZ } from './layout.js';

const TAU=2*Math.PI;
function seed(initial) {
  let n=initial;
  return ()=>((n=Math.imul(1664525,n)+1013904223>>>0)/4294967296);
}

// Paint four variations in an atlas. Separate petals, curved stems and serrated
// leaves preserve some negative space even where the rows are several layers deep.
function mustardAtlas(){
  const c=document.createElement('canvas'); c.width=1024;c.height=384;
  const b=c.getContext('2d'),r=seed(447);
  for(let cell=0;cell<4;cell++){
    b.save();b.translate(256*cell,0);
    for(let i=0;i<12;i++){
      const x=28+200*r(),y=37+r()*100,foot=65+126*r(),lean=r()*56-28;
      b.lineWidth=3+r()*2;
      b.strokeStyle=['#9eae30','#617c2f','#b2bb48'][i%3];
      b.beginPath();b.moveTo(foot,389);b.quadraticCurveTo(x+lean,185,x,y);b.stroke();
      for(let j=0;j<6;j++){
        const q=.22+j*.14, cx=(1-q)**2*x+2*(1-q)*q*(x+lean)+q*q*foot;
        const cy=(1-q)**2*y+2*(1-q)*q*185+q*q*389;
        const s=(j%2?1:-1)*(18+r()*37);
        b.fillStyle=['#758d21','#435f21','#8da035','#b1bf43','#4a712f'][Math.floor(5*r())];
        b.beginPath();b.moveTo(cx,cy);b.quadraticCurveTo(cx+s*.7,cy-38,cx+s,cy-31);
        b.quadraticCurveTo(cx+s*.8,cy-5,cx,cy);b.fill();
      }
      for(let j=0;j<22;j++){
        const a=r()*TAU,d=Math.sqrt(r()),u=x+16*d*Math.sin(a),v=y+23*d*Math.cos(a);
        const scale=3+r()*4;
        b.fillStyle=['#ffe83f','#ffd30d','#f6b306','#fff387','#ffe32b'][Math.floor(5*r())];
        for(let k=0;k<4;k++){
          const h=a+k*Math.PI*.5;
          b.beginPath();b.ellipse(u+scale*Math.cos(h),v+scale*Math.sin(h),scale*1.12,scale*.77,h,0,TAU);b.fill();
        }
        b.fillStyle='#d88707';b.fillRect(u-1,v-1,3,3);
      }
    }
    b.restore();
  }
  const texture=new T.CanvasTexture(c);
  texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=2;
  return texture;
}

function fields(root, data, high, clock){
  const atlas=mustardAtlas(),rnd=seed(118);
  const mat=new T.MeshBasicMaterial({map:atlas,side:T.DoubleSide,alphaTest:.51,vertexColors:false,toneMapped:false});
  mat.onBeforeCompile=shader=>{
    shader.uniforms.tWind=clock;
    shader.vertexShader='uniform float tWind; varying float vLight;\n'+shader.vertexShader
      .replace('#include <uv_vertex>', `#include <uv_vertex>
        float id=fract(sin(instanceMatrix[3].x*.77)*496.);
        vMapUv.x=(vMapUv.x+floor(id*4.))*.25;`)
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        vec2 patchPos = instanceMatrix[3].xz;
        // Turn a card seen edge-on part of the way to the eye, and shrink one that touches the lens.
        vec2 toLens=cameraPosition.xz-patchPos; float lens=length(toLens); toLens/=max(lens,.01);
        vec2 own=normalize(instanceMatrix[0].xz), facing_=vec2(toLens.y,-toLens.x); facing_*=dot(own,facing_)<0.?-1.:1.; vec2 axis=normalize(mix(own,facing_,.62));
        float wide_=length(instanceMatrix[0].xz)*mix(.35,1.,smoothstep(34.,86.,lens));
        float wave=sin(dot(patchPos,vec2(.025,.014))+tWind*1.4);
        float bend=sin(dot(patchPos,vec2(.079,-.04))+tWind*3.);
        float along=transformed.x+uv.y*uv.y*(wave*.10+bend*.045+.08);
        vec2 xz_=axis*along*wide_; transformed=vec3(0.,transformed.y*mix(.55,1.,smoothstep(34.,86.,lens)),0.);
        vLight=(.36+.72*uv.y)*(.87+.15*wave+.06*bend);
      `);
    shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>','vec4 mvPosition=instanceMatrix*vec4(transformed,1.); mvPosition.xz+=xz_; mvPosition=modelViewMatrix*mvPosition; gl_Position=projectionMatrix*mvPosition;');
    shader.fragmentShader='varying float vLight;\n'+shader.fragmentShader.replace('#include <map_fragment>',
      '#include <map_fragment>\n diffuseColor.rgb *= vLight;');
  };
  // The scene's three southern plots, then every canal strip sown with sarson. Nearest the
  // viewpoint the rows are closer and the plants shorter, so Papa stands in them, not under them.
  const plots=[...MUSTARD_PLOTS.map(p=>({...p,detail:false})),...strips(CROP.mustard).map(q=>{
    const a=canalZ((q.x0+q.x1)/2)+q.side*q.near,b=canalZ((q.x0+q.x1)/2)+q.side*q.far;
    return {minX:q.x0,maxX:q.x1,minZ:Math.min(a,b)-34,maxZ:Math.max(a,b)+34,strip:true,detail:q.side<0&&q.x0<-800};
  }),
  // Self-sown plants along the lip of the bank, between the path and the water.
  {minX:-1190,maxX:-560,minZ:-866,maxZ:-640,verge:-1,detail:true},{minX:-1010,maxX:-420,minZ:-500,maxZ:-290,verge:1,detail:true}];
  const tiles=[];
  for(const p of plots){
    const list=[],{detail}=p,step=detail? (high?10:15) : (high?17:25);
    for(let x=p.minX;x<p.maxX;x+=step)for(let z=p.minZ;z<p.maxZ;z+=step){
      const u=x+rnd()*step*.76,v=z+rnd()*step*.76,y=data.height(u,v);
      if (y < -7 || Math.abs(data.height(u+7,v)-y)>8 || Math.abs(data.height(u,v+8)-y)>9)continue;
      if(p.verge){const d=(v-canalZ(u))*p.verge;if(d<151||d>225||Math.abs(d-206)<10+3*Math.sin(u*.05)||(p.verge>0&&Math.sin(u*.017)+Math.sin(u*.041+1)<.35))continue;}
      if(p.strip){const c=cropAt(u,v);if(!c||c.crop!==CROP.mustard||c.bund<11)continue;}
      // Clear the shrine and the way up to it.
      if(Math.hypot(u+1050,v+1050)<128 || Math.hypot(u+1030,v+827)<24)continue;
      if(rnd()<.09)continue;
      const height=detail?12+18*rnd():24+24*rnd();
      list.push([u,y-3,v,height,rnd()*3.14]);
    }
    if(!list.length)continue;
    const group=new T.LOD();
    const coord=new T.Object3D(), cx=(p.minX+p.maxX)/2, cz=(p.minZ+p.maxZ)/2;
    group.position.set(cx,0,cz);
    for (let level=0;level<2;level++){
      const geo=new T.PlaneGeometry(1,1,1,level?1:3).translate(0,.5,0);
      const count=level?Math.ceil(list.length/2):list.length;
      const bed=new T.InstancedMesh(geo,mat,count);
      for(let j=0;j<count;j++){
        const [x,y,z,h,yaw]=list[level?j*2:j];
        coord.position.set(x-cx,y,z-cz);
        coord.rotation.y=yaw;
        coord.scale.set(h*(level?1.32:1.03),h,1);
        coord.updateMatrix();bed.setMatrixAt(j,coord.matrix);
        const tint=new T.Color(0xfff7c4).multiplyScalar(.72+.37*rnd());
        bed.setColorAt(j,tint);
      }
      bed.computeBoundingSphere();group.addLevel(bed,level?(high?580:395):0,.15);
    }
    group.addLevel(new T.Group(),high?2250:1620,.1);
    root.add(group);tiles.push(group);
  }
  return ()=>{for(const tile of tiles)tile.traverse(m=>{if(m.isMesh){m.dispose();m.geometry.dispose();}});mat.dispose();atlas.dispose();};
}

// Mountain strips use shared ridgelines, with the uphill side catching sunlight.
// Their lower faces are hidden behind the original walkable terrain.
function foothills(root,night){
  const p=[],colors=[],idx=[];
  const n=768;
  for (let layer=0;layer<3;layer++){
    const rnd=seed(417+layer);
    const tint=new T.Color((night?[0x715e8e,0x48446e,0x353559]:[0xa49cb3,0x767eab,0x526c8c])[layer]);
    const rad=7800-layer*1550;
    const ridge=a=>.25+.055*Math.sin(5*a+layer)+.041*Math.cos(13*a+layer*3)+
      .019*Math.sin(32*a+layer*5)+.009*Math.sin(71*a)-.042*layer;
    const start=p.length/3;
    for(let i=0;i<=n;i++){
      const a=i*TAU/n,y=ridge(a)+rnd()*.006;
      const c=tint.clone().lerp(new T.Color(night?0xc18091:0xfac3a1),
        Math.min(1,Math.max(0,(ridge(a+.014)-ridge(a))*15))*.7);
      const bottom=tint.clone().lerp(new T.Color(night?0xdd8896:0xffdfb8),.48);
      for (const [e,col] of [[-.05,bottom],[.11,c],[y,c]]) {
        p.push(Math.sin(a)*rad,e*rad,Math.cos(a)*rad);colors.push(col.r,col.g,col.b);
      }
      if(i)for(let j=0;j<2;j++) {
        const b=start+(i-1)*3+j;idx.push(b,b+3,b+1,b+1,b+3,b+4);
      }
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setIndex(idx);
  const mesh=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,toneMapped:false,fog:false}));
  root.add(mesh);return ()=>{g.dispose();mesh.material.dispose();};
}

export function countryside(scene,data,quality) {
  const root=new T.Group(), releases=[], t={value:0}, night=data.env.sky==='dusk', field=data.env.sky==='gold';
  root.name='Karwal | field edges and sky';
  const rnd=seed(862),high=quality==='high';
  if(field) releases.push(fields(root,data,high,t), brickCrossing(root));
  releases.push(foothills(root,night));

  const n=high?205:74, p=[];
  for(let i=0;i<n;i++)p.push(rnd()*940-470,rnd()*144+9,rnd()*940-470);
  const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(p,3));
  const motes=new T.Points(geometry,new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{time:t,night:{value:night?1:0}},
    vertexShader:`uniform float time,night; varying float vAlpha;
      void main(){
        vec3 q=position;
        q.x+=sin(time*.5+position.z)*12.;q.y+=sin(time+position.x)*4.;
        vec4 eye=modelViewMatrix*vec4(q,1.);
        gl_Position=projectionMatrix*eye;
        gl_PointSize=clamp((night*5.+3.)*235./max(1.,-eye.z),1.,12.);
        vAlpha=(.48+.4*sin(time*2.+position.z))*smoothstep(15.,80.,-eye.z)*(1.-smoothstep(280.,650.,-eye.z));
      }`,
    fragmentShader:`varying float vAlpha;uniform float night;
    void main(){float d=length(gl_PointCoord-.5);
      gl_FragColor=vec4(1.,.78,.33,vAlpha*(.45+.5*night)*pow(max(0.,1.-d*2.),1.8));}`
  }));
  motes.position.set(field?-990:140,field?182:0,field?-820:-120);
  root.add(motes);releases.push(()=>{geometry.dispose();motes.material.dispose();});
  const count=night?0:7, a=new T.BufferGeometry(), v=new Float32Array(count*18);
  const wing=new T.BufferAttribute(v,3).setUsage(T.DynamicDrawUsage);
  a.setAttribute('position',wing);
  const birds=new T.Mesh(a,new T.MeshBasicMaterial({color:0x333847,side:T.DoubleSide,fog:false}));
  birds.frustumCulled=false;
  root.add(birds);releases.push(()=>{a.dispose();birds.material.dispose();});
  scene.add(root);
  return {
    update(seconds){
      t.value=seconds;
      for(let j=0;j<count;j++) {
        const phase=seconds*.062+j*.042,flap=Math.sin(seconds*5.4+j*2.3)*7;
        const x=850*Math.sin(phase+.2), z=930*Math.cos(phase)-Math.abs(3-j)*46,
          y=510+14*Math.cos(phase*2+j*1.1);
        v.set([x,y,z,x-3,y+2,z,x-4,y+flap,z-18,x,y,z,x-3,y+2,z,x-4,y+flap,z+18],j*18);
      }
      wing.needsUpdate=true;
    },
    dispose(){root.removeFromParent();releases.forEach(f=>f());}
  };
}
