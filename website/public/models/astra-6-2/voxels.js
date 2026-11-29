import * as THREE from './vendor/three.module.min.js';

// Seed the sculpture once; camera movement never regenerates its geometry.
let seed = 183532;
export const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
export const range = (min,max) => min+(max-min)*random();
export const pick = list => list[Math.floor(random()*list.length)];
const block = new THREE.BoxGeometry(1,1,1);
const material = new THREE.MeshLambertMaterial();
export function blockBatch(surface=material) {
  const entries = [], transform = new THREE.Object3D();
  function box(x,y,z,w,h,d,color,ry=0,rz=0,rx=0) {
    transform.position.set(x,y,z); transform.scale.set(w,h,d);
    transform.rotation.set(rx,ry,rz); transform.updateMatrix();
    entries.push([transform.matrix.clone(), color]);
  }
  function beam(a,b,w,d,color) {
    const start = new THREE.Vector3(...a), end = new THREE.Vector3(...b);
    const dir = end.clone().sub(start);
    transform.position.copy(start).lerp(end,.5);
    transform.scale.set(w,dir.length()+.035,d);
    transform.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),dir.normalize());
    transform.updateMatrix(); entries.push([transform.matrix.clone(),color]);
  }
  function finish(parent) {
    const mesh = new THREE.InstancedMesh(block,surface,entries.length);
    entries.forEach(([matrix,color],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,new THREE.Color(color))});
    mesh.castShadow = mesh.receiveShadow = true; parent.add(mesh); entries.length=0;
    return mesh;
  }
  return {box,beam,finish};
}
