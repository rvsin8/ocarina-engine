import * as THREE from 'three';

// A view across the beam travels through more dust than one grazing its
// edge. Fade the sides and the final third so the pool has no end disc.
function dust() {
  return new THREE.ShaderMaterial({
    transparent:true, depthWrite:false, blending:THREE.AdditiveBlending, side:THREE.DoubleSide,
    forceSinglePass:true,
    vertexShader:`
      varying float along;
      varying vec3 radial;
      varying vec3 across;
      void main() {
        vec4 p=modelViewMatrix*vec4(position,1.);
        vec3 axis=normalize(modelViewMatrix[1].xyz);
        radial=normalize(mat3(modelViewMatrix)*vec3(position.x,0.,position.z));
        across=p.xyz-axis*dot(axis,p.xyz);
        along=position.y;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying float along;
      varying vec3 radial;
      varying vec3 across;
      void main() {
        float chord=abs(dot(normalize(radial),normalize(across)));
        float air=smoothstep(.01,.12,along)*(1.-smoothstep(.45,1.,along));
        float alpha=air*(.16+.84*chord)*smoothstep(.015,.44,chord);
        gl_FragColor=vec4(1.,.63,.24,.113*alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

// During the campaign, begin at the little flame in the carrier's hand.
// Keep the simulated aim point fixed. The unaffiliated puzzle gets the
// original lighting and cone with its own source position.
export function canalBeam(value: (key:string, alpha:number)=>number, campaign=false) {
  const root = new THREE.Group();
  const pool = new THREE.PointLight('#ffb549', 640, 135, 1.35);
  const wick = new THREE.PointLight('#ffae48', campaign ? 186 : 355, 148, 1.35);
  const geo = new THREE.CylinderGeometry(31, 2, 1, 24, 1, true).translate(0, 0.5, 0);
  const mat = campaign ? dust() : new THREE.MeshBasicMaterial({
    color: '#ffbf50',
    transparent: true,
    opacity: 0.13,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const cone = new THREE.Mesh(geo, mat);
  root.add(cone, pool, wick);
  const up = new THREE.Vector3(0, 1, 0);
  const dir = new THREE.Vector3(), target = new THREE.Vector3();
  const pose=(flame?:THREE.Object3D)=>{
    if (campaign && flame) root.worldToLocal(flame.localToWorld(wick.position.set(0,2.38,0)));
    else wick.position.set(0,0,0);
    dir.subVectors(target,wick.position);
    cone.position.copy(wick.position);
    cone.scale.y = dir.length();
    pool.position.copy(wick.position).addScaledVector(dir,.89);
    cone.quaternion.setFromUnitVectors(up, dir.normalize());
  };
  return {
    root,
    update(_: unknown, c: { alpha: number }) {
      target.set(value('x', c.alpha), value('y', c.alpha), value('z', c.alpha));
      if(!campaign) pose();
    },
    aimFrom:campaign ? pose : undefined,
    dispose() {
      geo.dispose();
      mat.dispose();
    },
  };
}
