import * as T from 'three';
import { patch } from '@engine/rendering/look';

// Deepo ties her plait at the same ochre ribbon as the knot in family.py.
// Three strands cross over the shoulder. The knot follows the head while
// the lower loops and the two wool tassels lie against the cardigan.
export function paranda(chest, head, high) {
  const positions = [], colours = [], joints = [], weights = [], indices = [];
  const sides = high ? 7 : 5, turns = 5;
  const V = (x, y, z) => new T.Vector3(x, y, z);
  const rest = head.position.clone().add(head.parent.position);
  const braid = new T.CatmullRomCurve3([
    rest.clone().add(V(-.008,.104,-.147)),
    rest.clone().add(V(-.026,.045,-.139)),
    V(-.078,.248,-.097), V(-.111,.217,-.043), V(-.114,.207,.012),
    V(-.103,.157,.084), V(-.093,.092,.134), V(-.085,.031,.148),
    V(-.082,-.035,.129), V(-.09,-.086,.11)
  ]);
  // One draw for the whole plait. The sweater and hair move on separate
  // joints, so blend the weights through the curved section at the nape.
  const sweep = (path, count, radius, colour) => {
    const base = positions.length / 3;
    const frames = path.computeFrenetFrames(count, false);
    for (let i = 0; i <= count; i++) {
      const t = i/count, p = path.getPointAt(t), r = radius(t), c = new T.Color(colour(t));
      const mix = T.MathUtils.smoothstep(p.y, .208, .349);
      for (let s = 0; s < sides; s++) {
        const a = 2*Math.PI*s/sides;
        const v = p.clone().addScaledVector(frames.normals[i], Math.cos(a)*r)
          .addScaledVector(frames.binormals[i], Math.sin(a)*r);
        positions.push(v.x,v.y,v.z);
        colours.push(c.r,c.g,c.b);
        joints.push(0,1,0,0);
        weights.push(1-mix,mix,0,0);
        if (i > 0) {
          const j = base+(i-1)*sides, a = j+s, b = j+(s+1)%sides;
          indices.push(a,b,a+sides, b,b+sides,a+sides);
        }
      }
    }
  };
  for (let i = 0; i < 3; i++) {
    const strand = [];
    const count = turns * (high ? 18 : 12);
    for (let j = 0; j <= count; j++) {
      const t = j/count, point = braid.getPointAt(t), tangent = braid.getTangentAt(t);
      const across = V(1,0,0).addScaledVector(tangent,-tangent.x).normalize();
      const out = tangent.cross(across);
      const phase = Math.PI*2*(turns*t + i/3);
      const width = (1 - .35*t)*(.28 + .72*Math.sin(Math.PI*t)**.34);
      strand.push(point.addScaledVector(across,.017*width*Math.sin(phase))
        .addScaledVector(out,.008*width*Math.sin(2*phase)));
    }
    const hair = ['#211a21','#15131b','#2c2021'][i];
    sweep(new T.CatmullRomCurve3(strand),count,t=>.0115-.004*t,t=>t>.86 && i===1 ? '#9e3627' : hair);
  }
  const tie = braid.getPoint(1);
  const strand = (x,y,z) => tie.clone().add(V(x,y,z));
  sweep(new T.LineCurve3(strand(.002,.008,.003),strand(-.003,-.014,-.003)),7,
    t=>.009+.006*Math.sin(Math.PI*t), t=>t>.26 && t<.74 ? '#e9a127' : '#a23420');
  for (const k of [-1,1]) {
    const end = new T.CatmullRomCurve3([strand(0,-.008,0),strand(k*.008,-.029,.002),strand(k*.016,-.068,.006)]);
    sweep(end,9,t=>t===1 ? .001 : .003 + .009*t,t=>t<.28 ? '#54201d' : t<.46 ? '#e9ad45' : '#b03524');
  }

  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(colours,3));
  geometry.setAttribute('skinIndex',new T.Uint16BufferAttribute(joints,4));
  geometry.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const material = patch(new T.MeshStandardMaterial({ vertexColors:true, roughness:.78 }),
    { key:'paranda', wrap:.3, rim:.09, fx:true });
  material.userData.family = true;
  const mesh = new T.SkinnedMesh(geometry,material);
  const skeleton = new T.Skeleton([chest,head],[new T.Matrix4(),new T.Matrix4().makeTranslation(rest.negate())]);
  mesh.bind(skeleton,new T.Matrix4());
  mesh.name = 'Deepo | paranda';
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  chest.add(mesh);
  return {
    update() {},
    dispose() {
      mesh.removeFromParent();
      skeleton.dispose();
      geometry.dispose();
      material.dispose();
    }
  };
}
