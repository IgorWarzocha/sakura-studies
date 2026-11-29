import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.1/build/three.module.js';
import { heightAt, pathX, riverZ } from './terrain.js';

const cube = new THREE.BoxGeometry(1, 1, 1);
const random = (() => { let seed = 418127; return () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296); })();
const range = (a, b) => a + (b - a) * random();
const choose = list => list[Math.floor(random() * list.length)];
const material = color => new THREE.MeshStandardMaterial({ color, roughness: 1 });
const clay = material('#ad5145');
const red = material('#c45e4b');
const redDark = material('#7e3c37');
const bark = material('#625044');
const barkLight = material('#816251');
const stone = [material('#b7b7a6'), material('#d0cbb5'), material('#999f90')];
const roof = material('#5a776d');
const roofRidge = material('#3d5d55');
const plaster = material('#eee4cf');
const wood = material('#6c4d3b');
const gold = material('#d7b478');

function block(parent, mat, x, y, z, w, h, d, shadow = true) {
  const mesh = new THREE.Mesh(cube, mat);
  mesh.position.set(x, y, z);
  mesh.scale.set(w, h, d);
  mesh.castShadow = shadow;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function beam(parent, mat, from, to, width, depth = width) {
  const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to);
  const length = b.clone().sub(a);
  const mesh = block(parent, mat, ...a.add(b).multiplyScalar(.5).toArray(), width, length.length(), depth);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), length.normalize());
  return mesh;
}

function makeTree(group, flowers, x, z, scale, tint = 0) {
  const tree = new THREE.Group();
  tree.position.set(x, heightAt(x, z), z);
  tree.scale.setScalar(scale);
  tree.rotation.y = range(-.5, .5);
  group.add(tree);
  const bend = range(-.3, .3);
  beam(tree, bark, [0, 0, 0], [.15, 1.7, 0], .55);
  beam(tree, bark, [.15, 1.65, 0], [bend, 3.4, -.12], .47);
  beam(tree, bark, [bend, 3.3, -.12], [bend + .15, 5.1, -.3], .31);
  const limbs = [
    { end: [-1.55, 5.05, -.3], from: [bend, 3.25, -.12], width: .27 },
    { end: [1.65, 4.7, .15], from: [bend, 3.55, -.12], width: .27 },
    { end: [-.65, 5.95, .95], from: [bend + .1, 4.1, -.2], width: .2 },
    { end: [.9, 6.2, -.9], from: [bend + .1, 4.3, -.2], width: .19 },
  ];
  for (const limb of limbs) beam(tree, bark, limb.from, limb.end, limb.width);
  for (let i = 0; i < 4; i++) block(tree, barkLight, range(-.16, .19), range(.65, 2.7), .28, .06, range(.19, .32), .025, false);
  const lobes = [
    [-1.85, 5.4, -.35, 1.55, .83, 1.12],
    [-.75, 6.2, -.65, 1.6, .95, 1.23],
    [.65, 6.35, -.45, 1.63, .92, 1.2],
    [1.75, 5.3, .25, 1.45, .77, 1.12],
    [-.7, 5.65, 1.1, 1.3, .8, 1.05],
    [.8, 5.55, 1.05, 1.22, .75, .95],
  ];
  const palette = ['#f3c3b8', '#eaa5a8', '#d98c99', '#f6d3c4', '#ebb2af', '#cc7b8b', '#f0b8b1'];
  const spacing = .52;
  for (const [cx, cy, cz, rx, ry, rz] of lobes) {
    for (let lx = -rx; lx <= rx; lx += spacing) for (let ly = -ry; ly <= ry; ly += spacing) for (let lz = -rz; lz <= rz; lz += spacing) {
      const radius = (lx / rx) ** 2 + (ly / ry) ** 2 + (lz / rz) ** 2;
      if (radius > .92 + range(-.25, .18) || random() < .045) continue;
      const size = range(.43, .6) * scale;
      const local = new THREE.Vector3(cx + lx + range(-.06, .06), cy + ly + range(-.05, .05), cz + lz + range(-.06, .06));
      local.applyAxisAngle(new THREE.Vector3(0, 1, 0), tree.rotation.y).multiplyScalar(scale);
      const shade = ly < -.2 && random() > .55 ? '#cc7b8b' : choose(palette);
      flowers.push({ x: x + local.x, y: tree.position.y + local.y, z: z + local.z, size, color: new THREE.Color(shade).offsetHSL(tint, 0, 0) });
    }
  }
}

export function makeGrove(scene) {
  const trees = new THREE.Group();
  scene.add(trees);
  const flowers = [];
  const anchors = [
    [-8, 12, 1.42], [8.8, 10, 1.35], [-10, 0, 1.2], [10, -2, 1.18],
    [-8, -13, 1.12], [9.5, -12, 1.12], [-10, -32, 1.1], [10, -35, 1.07],
    [-7, -48, 1.15], [9, -49, 1.16],
  ];
  for (const [x, z, scale] of anchors) makeTree(trees, flowers, x, z, scale);
  for (let z = 20; z >= -82; z -= 8) {
    for (const side of [-1, 1]) for (let row = 0; row < 2; row++) {
      const x = pathX(z) + side * (8 + row * 9 + range(-2.1, 3.4));
      const zz = z + range(-4.5, 4.5);
      if (Math.abs(zz - riverZ(x)) < 5.4 || (zz < -46 && zz > -60 && Math.abs(x - pathX(-53)) < 9)) continue;
      makeTree(trees, flowers, x, zz, range(.75, 1.23), range(-.035, .035));
    }
  }
  const blossomMesh = new THREE.InstancedMesh(cube, material('#ffffff'), flowers.length);
  blossomMesh.castShadow = true;
  blossomMesh.receiveShadow = true;
  const marker = new THREE.Object3D();
  flowers.forEach((flower, i) => {
    marker.position.set(flower.x, flower.y, flower.z);
    marker.scale.set(flower.size, flower.size * range(.85, 1.1), flower.size);
    marker.rotation.set(range(-.08, .08), range(-.14, .14), range(-.08, .08));
    marker.updateMatrix();
    blossomMesh.setMatrixAt(i, marker.matrix);
    blossomMesh.setColorAt(i, flower.color);
  });
  blossomMesh.instanceMatrix.needsUpdate = true;
  scene.add(blossomMesh);
}

export function makeTorii(scene, x, z, scale = 1) {
  const gate = new THREE.Group();
  gate.position.set(x, heightAt(x, z), z);
  gate.scale.setScalar(scale);
  scene.add(gate);
  for (const side of [-1, 1]) {
    const px = side * 2.35;
    block(gate, stone[0], px, .24, 0, .72, .48, .72);
    block(gate, red, px, 2.6, 0, .42, 4.45, .42);
    block(gate, gold, px, 4.14, .01, .45, .09, .45);
  }
  block(gate, clay, 0, 3.75, 0, 5.4, .24, .39);
  block(gate, red, 0, 5.02, 0, 6.35, .39, .68);
  block(gate, redDark, 0, 5.28, 0, 6.85, .14, .74);
  block(gate, redDark, -3.3, 5.08, 0, .24, .32, .78);
  block(gate, redDark, 3.3, 5.08, 0, .24, .32, .78);
  block(gate, gold, 0, 4.66, .36, .38, .46, .04);
}

export function makeBridge(scene) {
  const centreZ = riverZ(pathX(-22));
  const centreX = pathX(centreZ);
  const bridge = new THREE.Group();
  bridge.position.set(centreX, 0, centreZ);
  scene.add(bridge);
  for (let i = -10; i <= 10; i++) {
    const z = i * .48;
    const arch = .44 + .5 * (1 - (i / 10) ** 2);
    block(bridge, i % 2 ? wood : barkLight, 0, arch, z, 3.3, .16, .46);
  }
  for (const side of [-1, 1]) {
    for (let i = -5; i <= 5; i++) {
      const z = i * .94;
      const arch = .44 + .5 * (1 - (i / 5) ** 2);
      block(bridge, redDark, side * 1.77, arch + .54, z, .16, 1.16, .17);
      block(bridge, gold, side * 1.77, arch + 1.14, z, .18, .11, .19);
    }
    for (let i = -10; i <= 10; i++) {
      const z = i * .48;
      const arch = .44 + .5 * (1 - (i / 10) ** 2);
      block(bridge, red, side * 1.77, arch + 1.07, z, .19, .13, .53);
      block(bridge, clay, side * 1.77, arch + .48, z, .11, .1, .53);
    }
  }
  return { x: centreX, z: centreZ };
}

function makeLantern(scene, x, z, scale = 1) {
  const lantern = new THREE.Group();
  lantern.position.set(x, heightAt(x, z), z);
  lantern.scale.setScalar(scale);
  scene.add(lantern);
  block(lantern, stone[2], 0, .16, 0, .75, .32, .75);
  block(lantern, stone[0], 0, .63, 0, .26, .65, .26);
  block(lantern, stone[2], 0, 1.02, 0, .7, .13, .7);
  block(lantern, plaster, 0, 1.35, 0, .61, .55, .61);
  for (const side of [-1, 1]) {
    block(lantern, stone[2], side * .28, 1.36, 0, .1, .62, .74);
    block(lantern, stone[2], 0, 1.36, side * .28, .74, .62, .1);
  }
  block(lantern, stone[0], 0, 1.7, 0, 1.02, .18, 1.02);
  block(lantern, stone[2], 0, 1.84, 0, .65, .12, .65);
  block(lantern, stone[0], 0, 1.96, 0, .23, .16, .23);
}

export function makeShrine(scene) {
  const z = -53, x = pathX(z);
  const shrine = new THREE.Group();
  shrine.position.set(x, heightAt(x, z), z);
  shrine.scale.setScalar(1.8);
  scene.add(shrine);
  block(shrine, stone[1], 0, .18, 0, 5.8, .36, 4.4);
  block(shrine, wood, 0, .44, 0, 5.4, .18, 4.0);
  block(shrine, plaster, 0, 2.1, -.34, 4.6, 3.1, 3.1);
  for (const px of [-2.42, 2.42]) {
    block(shrine, red, px, 2.2, 1.7, .27, 3.45, .29);
    block(shrine, redDark, px, 2.25, -1.85, .25, 3.35, .25);
  }
  block(shrine, red, 0, 3.87, 1.7, 5.5, .3, .3);
  block(shrine, wood, 0, 2.05, 1.65, 3.3, 2.65, .11);
  for (const px of [-.8, .8]) block(shrine, plaster, px, 2.05, 1.73, 1.48, 2.45, .04);
  block(shrine, gold, 0, 2.03, 1.78, .1, .18, .05);
  const left = block(shrine, roof, -1.49, 4.35, -.25, 3.35, .25, 5.15);
  left.rotation.z = -.36;
  const right = block(shrine, roof, 1.49, 4.35, -.25, 3.35, .25, 5.15);
  right.rotation.z = .36;
  block(shrine, roofRidge, 0, 5.0, -.25, .5, .23, 5.5);
  for (const px of [-3.04, 3.04]) block(shrine, roofRidge, px, 3.76, -.25, .22, .23, 5.5);
  for (let i = 0; i < 4; i++) block(scene, stone[i % 3], x, heightAt(x, z + 4.1 + i * .67) + .09, z + 4.1 + i * .67, 3.4 + i * .32, .18, .55);
  makeTorii(scene, x, z + 13, .77);
  makeLantern(scene, x - 4.6, z + 6, 1.2);
  makeLantern(scene, x + 4.6, z + 6, 1.2);
}

export function makeDetails(scene) {
  const grass = new THREE.InstancedMesh(cube, material('#ffffff'), 4400);
  const pebble = new THREE.InstancedMesh(cube, material('#ffffff'), 500);
  const marker = new THREE.Object3D();
  const grassColors = ['#577e5a', '#789966', '#9fb076', '#b7ad7d'];
  for (let i = 0; i < 4400; i++) {
    const x = range(-61, 61), z = range(-85, 37);
    const nearPath = Math.abs(x - pathX(z)) < 3.6;
    const nearWater = Math.abs(z - riverZ(x)) < 5;
    marker.position.set(x, heightAt(x, z) + .16, z);
    marker.rotation.set(0, range(0, Math.PI), range(-.3, .3));
    marker.scale.set(range(.06, .16), nearPath || nearWater ? .02 : range(.18, .48), range(.05, .12));
    marker.updateMatrix();
    grass.setMatrixAt(i, marker.matrix);
    grass.setColorAt(i, new THREE.Color(choose(grassColors)));
  }
  grass.instanceMatrix.needsUpdate = true;
  scene.add(grass);
  for (let i = 0; i < 500; i++) {
    const x = range(-46, 46), z = range(-78, 32);
    marker.position.set(x, heightAt(x, z) + .045, z);
    marker.rotation.set(0, range(0, Math.PI), 0);
    marker.scale.set(range(.12, .5), range(.08, .22), range(.12, .43));
    marker.updateMatrix();
    pebble.setMatrixAt(i, marker.matrix);
    pebble.setColorAt(i, new THREE.Color(choose(['#b1ad98', '#d0c8aa', '#8d9a87'])));
  }
  pebble.instanceMatrix.needsUpdate = true;
  scene.add(pebble);

  for (const z of [15, 8, -6, -13, -32, -43]) for (const side of [-1, 1]) {
    const x = pathX(z) + side * 3.8;
    makeLantern(scene, x, z, range(.76, .98));
  }
  for (let i = 0; i < 85; i++) {
    const z = 25 - i * 1.12;
    if (Math.abs(z - riverZ(pathX(z))) < 5.5) continue;
    const side = i % 2 ? -1 : 1;
    const x = pathX(z) + side * range(2.4, 3.1);
    block(scene, choose(stone), x, heightAt(x, z) + .07, z, range(.25, .6), range(.1, .22), range(.25, .6), false);
  }
}

export function makePetals(scene) {
  const positions = Array.from({ length: 180 }, () => ({ x: range(-26, 26), z: range(-70, 27), phase: range(0, 10), speed: range(.22, .52), size: range(.06, .17) }));
  const mesh = new THREE.InstancedMesh(cube, material('#f0b8b2'), positions.length);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  scene.add(mesh);
  const marker = new THREE.Object3D();
  return time => {
    positions.forEach((p, i) => {
      const fall = (time * p.speed + p.phase) % 8;
      marker.position.set(p.x + Math.sin(time * .8 + p.phase) * .7, 8 - fall, p.z + Math.cos(time * .45 + p.phase) * .5);
      marker.rotation.set(time * .5 + p.phase, time * .7, time * .4);
      marker.scale.set(p.size, .018, p.size * 1.3);
      marker.updateMatrix();
      mesh.setMatrixAt(i, marker.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  };
}
