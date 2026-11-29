import * as THREE from 'three';
import { voxelVolume } from './voxels.js';

export function createSakura(scene, detail = 1) {
  const wood = voxelVolume(.09 * detail);
  const pink = voxelVolume(.115 * detail);
  const bark = ['#61463e', '#69463f', '#785144', '#835a49', '#583d38', '#8e624d'];
  const blossoms = ['#df88a3', '#e99bb1', '#f3abc0', '#fac5d2', '#f0aec3', '#d97b9d', '#e891af', '#ffd3dc'];
  const barkColor = (x, y, z) => bark[Math.floor(Math.abs(Math.sin(x * 4.2 + z * 2.9) * 3 + Math.sin(y * .23 + z) * 2)) % bark.length];
  const flowerColor = (x, y, z) => {
    const cloud = Math.sin(x * .38 + z * .22) + Math.cos(z * .42 - y * .39) + Math.sin(x * 1.7 + y * .8) * .4;
    return blossoms[Math.floor(Math.abs(cloud * 2.2 + y * .045)) % blossoms.length];
  };
  const limb = (start, end, a, b) => wood.limb(start, end, a, b, barkColor);

  // A leaning trunk, a low fork, and an asymmetric crown rather than a ball on a pole.
  const root = [-.95, .22, -1.05];
  limb(root, [-1.22, 1.03, -1.1], .43, .32);
  limb([-1.22, 1.03, -1.1], [-1.1, 1.8, -1.13], .32, .28);
  limb([-1.1, 1.8, -1.13], [-1.64, 2.65, -1.04], .28, .24);
  limb([-1.64, 2.65, -1.04], [-2.9, 3.18, -.95], .24, .15);
  limb([-2.9, 3.18, -.95], [-4.05, 3.48, -.72], .15, .06);
  limb([-2.55, 3.02, -.97], [-3.35, 3.95, -1.75], .13, .05);
  limb([-1.4, 2.28, -1.1], [-.36, 3.12, -1.28], .23, .18);
  limb([-.36, 3.12, -1.28], [.73, 3.64, -1.45], .18, .12);
  limb([.73, 3.64, -1.45], [1.85, 4.02, -1.05], .12, .04);
  limb([.55, 3.56, -1.45], [.82, 4.7, -2.06], .1, .04);
  limb([-1.47, 2.47, -1.13], [-1.45, 3.58, -1.96], .2, .14);
  limb([-1.45, 3.58, -1.96], [-1.65, 4.75, -2.23], .14, .04);
  limb([-1.42, 3.65, -1.9], [-.55, 4.8, -2.1], .1, .035);
  limb([-1.61, 2.64, -1], [-1.97, 2.92, .2], .17, .1);
  limb([-1.97, 2.92, .2], [-2.85, 3.1, 1.08], .1, .035);
  limb([-1.95, 2.92, .2], [-1.03, 3.57, .65], .08, .03);
  for (let i = 0; i < 9; i++) {
    const angle = i * Math.PI * 2 / 9;
    const end = [root[0] + Math.cos(angle) * (1.05 + Math.sin(i) * .2), .12, root[2] + Math.sin(angle) * .8];
    limb(root, end, .19, .035);
  }

  const crown = [
    { center: [-4.0, 3.75, -.65], radius: [1.03, .48, .85] },
    { center: [-3.2, 4.27, -1.4], radius: [1.18, .61, 1.02] },
    { center: [-2.28, 4.94, -2.05], radius: [1.25, .63, 1.02] },
    { center: [-1.15, 5.39, -2.1], radius: [1.18, .58, .95] },
    { center: [.15, 4.99, -1.98], radius: [1.3, .61, 1.01] },
    { center: [1.43, 4.43, -1.05], radius: [1.05, .57, .83] },
    { center: [-.95, 4.25, -.67], radius: [1.09, .55, .91] },
    { center: [-2.74, 3.4, .93], radius: [1.0, .38, .73] },
    { center: [-1.2, 3.76, .63], radius: [.68, .39, .58] },
  ];
  for (const { center, radius } of crown) {
    pink.ellipsoid(center, radius, flowerColor, .15);
    // Small peripheral sprays break the big cloud silhouette into flowering boughs.
    for (let i = 0; i < 5; i++) {
      const a = i * 2.4 + center[0];
      const spray = [center[0] + Math.cos(a) * radius[0] * .83, center[1] - .1 + Math.sin(i * 5) * .23, center[2] + Math.sin(a) * radius[2] * .85];
      pink.ellipsoid(spray, [.37, .25, .34], flowerColor, .2);
    }
  }
  const trunk = wood.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95 }));
  const crownMesh = pink.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .84 }));
  for (const mesh of [trunk, crownMesh]) mesh.geometry.translate(.95, -.12, 1.05);
  scene.add(trunk, crownMesh);
}
