import * as THREE from 'three';

export function seeded(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

export function voxelBatch(parent, material = new THREE.MeshStandardMaterial({ roughness: .94 })) {
  const entries = [];
  const marker = new THREE.Object3D();
  const color = new THREE.Color();
  const box = (x, y, z, width, height, depth, shade, rx = 0, ry = 0, rz = 0) => {
    marker.position.set(x, y, z);
    marker.scale.set(width, height, depth);
    marker.rotation.set(rx, ry, rz);
    marker.updateMatrix();
    entries.push({ matrix: marker.matrix.clone(), color: color.set(shade).clone() });
  };

  const beam = (a, b, width, depth, shade) => {
    const start = new THREE.Vector3(...a);
    const stop = new THREE.Vector3(...b);
    const axis = stop.clone().sub(start);
    marker.position.copy(start).lerp(stop, .5);
    marker.scale.set(width, axis.length() + width * .17, depth);
    marker.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis.normalize());
    marker.updateMatrix();
    entries.push({ matrix: marker.matrix.clone(), color: color.set(shade).clone() });
  };

  function finish({ cast = true, receive = true } = {}) {
    const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), material, entries.length);
    entries.forEach((entry, i) => {
      mesh.setMatrixAt(i, entry.matrix);
      mesh.setColorAt(i, entry.color);
    });
    mesh.castShadow = cast;
    mesh.receiveShadow = receive;
    parent.add(mesh);
    return mesh;
  }

  return { box, beam, finish };
}
