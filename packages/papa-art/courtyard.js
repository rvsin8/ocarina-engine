import * as THREE from 'three';

const tau = Math.PI * 2;
const embroidery = () => {
  // A repeat of four-petalled diamonds. Warp, weft and diagonal stitches
  // share a texel grid so the thread falls away naturally in mip levels.
  const size = 256, rgba = new Uint8Array(size * size * 4);
  const colors = [0x952529, 0xf09b23, 0xffdb8c, 0x1d5557, 0xf5ebbc, 0x671726];
  for (let v=0; v<size; v++) for (let u=0; u<size; u++) {
    const x=Math.abs((u+0.5)%128-64), y=Math.abs((v+0.5)%128-64);
    const edge=Math.min(u,v,size-u-1,size-v-1);
    const r=x+y, petal=Math.abs(Math.max(x,y)-28)+Math.min(x,y);
    let id = r<8 ? 4 : petal<7 ? 3 : petal<13 ? 4 : petal<19 ? 1 :
      Math.abs(r-54)<2 ? 2 : r>110 ? 1 : r>98 ? 3 : 0;
    if (edge<18) id = edge<3 ? 5 : edge<6 || edge>14 ? 2 :
      Math.abs((edge===u || edge===size-1-u ? v : u)%12-6)+Math.abs(edge-10)<5 ? 4 : 3;
    const c=colors[id], n=4*(u+v*size);
    const f=0.92+0.035*((v+u)%2)+0.08*Math.cos((u+(x>y?v:-v))*1.57);
    for(let j=0;j<3;j++) rgba[n+j]=Math.min(255, ((c>>(16-j*8))&255)*f);
    rgba[n+3]=255;
  }
  const tex = new THREE.DataTexture(rgba,size,size);
  tex.colorSpace=THREE.SRGBColorSpace;
  tex.generateMipmaps=true;
  tex.minFilter=THREE.LinearMipmapLinearFilter;
  tex.magFilter=THREE.LinearFilter;
  tex.needsUpdate=true;
  return tex;
};

// Local decorations follow the existing village's plinths and house transforms.
// No lights are added to the engine's light pool; spill is local to each bowl.
export function courtyard(scene, data, quality='high') {
  const dusk=data.env.sky==='dusk', low=quality==='low';
  const group=new THREE.Group();
  group.name='Karwal | Courtyard textiles and lamps';
  const clock={value:0};
  const place = (geo,mat,list) => {
    const mesh=new THREE.InstancedMesh(geo,mat,list.length);
    const obj=new THREE.Object3D();
    list.forEach(([x,y,z,yaw=0,w=1,h=1,d=1],i)=>{
      obj.position.set(x,y,z); obj.rotation.set(0,yaw,0);
      obj.scale.set(w,h,d); obj.updateMatrix(); mesh.setMatrixAt(i,obj.matrix);
    });
    group.add(mesh);
    return mesh;
  };
  const lamps=[], flags=[], flowers=[];
  function lamp(x,y,z,a) {
    lamps.push([x,y,z,a]);
    const count=low ? 4 : 10;
    for(let i=0;i<count;i++){
      const k=i*2.4+x+z, r=5+((i*13+Math.floor(Math.abs(x)))%7);
      flowers.push([x+Math.cos(k)*r,y+.32,z+Math.sin(k)*r,k,1.26,.28,.74]);
    }
  }
  for (let i=0;i<(dusk?18:9);i++) {
    const a=tau*i/(dusk?18:9);
    lamp(56*Math.sin(a),33,56*Math.cos(a),a);
  }
  for (let i=0;i<6;i++) {
    const a=.35+i*tau/6, x=345*Math.cos(a), z=345*Math.sin(a);
    // Short ribbons hang on the outside face of existing garland posts.
    flags.push([x+Math.cos(a)*6,132,z+Math.sin(a)*6,Math.PI/2-a,29,57,1]);
    if(dusk) for(const k of [-.05,0,.05])
      lamp(333*Math.cos(a+k),2,333*Math.sin(a+k),a);
  }
  // Flank the home approach but leave the center and the two pots free.
  const route=Math.atan2(470,-330);
  for(const s of [-1,1]) for(let i=0;i<(dusk?5:2);i++) {
    const a=route+s*.16, r=315-i*22;
    lamp(r*Math.sin(a),2,r*Math.cos(a),a);
  }
  for(const [x,z] of [[563,-192],[555,-182],[548,-171]]) lamp(x,data.height(x,z),z,route);
  const textile=embroidery();
  const cloth=new THREE.MeshStandardMaterial({map:textile,roughness:.89,side:THREE.DoubleSide,
    emissiveMap:textile,emissive:0xffad75,emissiveIntensity:dusk?.5:.07});
  const folded=(resting)=>{
    const g=new THREE.PlaneGeometry(1,1,low?8:20,low?10:24);
    const p=g.attributes.position;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i), t=.5-p.getY(i), pleat=Math.sin(x*21+t)*1.3+.45*Math.cos(x*42);
      if(resting){
        // Charpai local surface ends at +51.5. Break over that rail.
        p.setXYZ(i,51*x,23.55-Math.max(t-.65,0)*47+pleat*.45,
          22+Math.min(t,.65)*50+pleat*Math.max(0,t-.6));
      } else p.setXYZ(i,x,-t+.014*t*Math.sin(15*x),pleat*(.3+.7*t));
    }
    g.computeVertexNormals();
    return g;
  };
  // The same pattern repeated around the court also hangs on the family bed.
  for(const [x,z,d,h,adjust] of [[470,-330,95,128,0],[-500,250,110,142,0],
    [330,460,90,128,0],[-330,540,90,128,0],[640,90,100,136,.2],[-470,-250,95,128,0]]){
    const a=Math.atan2(-x,-z)+adjust;
    flags.push([x+(d+12)*Math.sin(a),(x===-500?0:data.height(x,z))+h+35,
      z+(d+12)*Math.cos(a),a,50,39,1]);
  }
  place(folded(false),cloth,flags).receiveShadow=true;
  place(folded(true),cloth,[[604,data.height(604,-152),-152,-.68]]).receiveShadow=true;

  // Courtyard coordinates match the front of the house at (470,-330).
  // The floral lintel and recessed wooden panels have no collision bodies.
  const angle=Math.atan2(-470,330), floor=data.height(470,-330);
  const atDoor=(u,y,v,w=1,h=1,d=1)=>[
    470+(u-35)*Math.cos(angle)+v*Math.sin(angle),floor+y,
    -330-(u-35)*Math.sin(angle)+v*Math.cos(angle),angle,w,h,d];
  const beads=[],frame=[],leaves=[],panels=[],nails=[];
  for(const s of [-1,1]){
    frame.push(atDoor(s*27,50,102,2,90,2), atDoor(s*2,50,102,1,90,2));
    for (const y of [26,70]) {
      panels.push(atDoor(s*14,y,101,25,43.6,.8));
      for(const k of [-1,1]) {
        frame.push(atDoor(s*14,y+k*19.8,102,25,2,1.7));
        nails.push(atDoor(s*24,y+k*16,102,.56,.56,.56));
      }
    }
    for(let j=0;j<32;j++) beads.push(atDoor(s*34,102-j*2.12,102.5,2,1.65,2));
    for(let j=0;j<32;j++) {
      const y=101-15*Math.sin(Math.PI*j/32);
      beads.push(atDoor(s*j*1.08,y,104.8,1.68,2.1,1.68));
      if(!(j%4))leaves.push(atDoor(s*j*1.08,y-3,103,1.6,4,1.1));
    }
  }
  const trim=new THREE.MeshStandardMaterial({color:0x14514c,roughness:.63});
  const inset=new THREE.MeshStandardMaterial({color:0x143e40,roughness:.82});
  place(new THREE.BoxGeometry(),trim,frame).receiveShadow=true;
  place(new THREE.BoxGeometry(),inset,panels).receiveShadow=true;
  place(new THREE.OctahedronGeometry(),new THREE.MeshStandardMaterial({color:0x629144}),leaves);
  place(new THREE.IcosahedronGeometry(1,1),new THREE.MeshStandardMaterial({color:0xefbd70,metalness:.6,roughness:.38}),nails);
  const florets=place(new THREE.IcosahedronGeometry(1,low?0:1),
    new THREE.MeshStandardMaterial({flatShading:true,roughness:.95}),beads);
  beads.forEach((_,i)=>florets.setColorAt(i,new THREE.Color(i%7<4?0xff9012:i%7===6?0x982c14:0xffcf25)));

  const petals=place(new THREE.OctahedronGeometry(1),new THREE.MeshLambertMaterial(),flowers);
  const saffron=['#fab51f','#dd5511','#f8bd2b','#ff8040'].map(c=>new THREE.Color(c));
  flowers.forEach((_,i)=>petals.setColorAt(i,saffron[i%4]));

  const turned=(points)=>new THREE.LatheGeometry(points.map(p=>new THREE.Vector2(...p)),low?9:16);
  const bowl=turned([[.01,0],[2.1,0],[3.7,.9],[4.9,2.8],[4.7,3.1],[4.1,2.8],[3.8,2.35],[.01,2.35]]);
  const bp=bowl.attributes.position;
  for(let i=0;i<bp.count;i++) {
    const k=Math.max(0,bp.getZ(i)/4.9)**6;
    bp.setZ(i,bp.getZ(i)+1.8*k); bp.setY(i,bp.getY(i)+.7*k);
  }
  bowl.computeVertexNormals();
  place(bowl,new THREE.MeshStandardMaterial({color:'#ad4f25',roughness:.63,
    emissive:dusk?0x692310:0x130500}),lamps).receiveShadow=true;
  if(dusk){
    const flame=turned([[.01,0],[1.05,.7],[1.2,1.7],[.65,3.2],[.03,5.8]]);
    const wicks=lamps.map(([x,y,z,a])=>[x+4.3*Math.sin(a),y+3.2,z+4.3*Math.cos(a),a]);
    const fire=place(flame,new THREE.MeshBasicMaterial({color:0xffedaa,toneMapped:false}),wicks);
    fire.frustumCulled=false;
    for (const halo of [true,false]) {
      const mat=new THREE.ShaderMaterial({
        uniforms:{clock},transparent:true,depthWrite:false,side:halo?THREE.FrontSide:THREE.BackSide,blending:THREE.AdditiveBlending,
        vertexShader:`
          uniform float clock;
          varying vec2 v;
          varying float power;
          void main(){
            v=position.xy*2.;
            vec3 origin=instanceMatrix[3].xyz;
            float phase=origin.x*.54+origin.z*.75;
            power=.88+.08*sin(clock*8.+phase)+.04*sin(clock*19.+phase*2.);
            vec4 p=modelViewMatrix*vec4(origin,1.);
            ${halo?'p.xy+=v*16.;':'p+=modelViewMatrix*vec4(v.x*29.,.19,v.y*29.,0.);'}
            gl_Position=projectionMatrix*p;
          }`,
        fragmentShader:`
          varying vec2 v;
          varying float power;
          void main(){
            float k=max(0.,1.-length(v));
            gl_FragColor=vec4(vec3(1.,.45,.09),k*k*k*power*${halo?'1.05':'.8'});
          }`
      });
      const centers=halo?wicks.map(([x,y,z])=>[x,y+2,z]):lamps;
      const glow=place(new THREE.PlaneGeometry(1,1),mat,centers);
      glow.frustumCulled=false;
      glow.renderOrder=3;
    }
  }
  scene.add(group);
  return {
    update(seconds){clock.value=seconds;},
    dispose(){
      group.removeFromParent();
      const materials=new Set();
      for (const mesh of group.children) {
        materials.add(mesh.material);
        mesh.geometry.dispose();
        mesh.dispose();
      }
      for(const material of materials) material.dispose();
      textile.dispose();
    }
  };
}
