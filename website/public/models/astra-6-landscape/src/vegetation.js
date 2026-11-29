import * as THREE from 'three';
import { createSakura } from './sakura.js';
import { heightAt, isRiver, pathDistance, riverX, riverWidth, seededRandom } from './geography.js';

export function createVegetation(scene) {
  const random = seededRandom(825);
  const transform = new THREE.Object3D();
  const obstacles = [];
  const trees = [
    { x: 4, z: -2, s: 1.85 }, { x: 25, z: 12, s: 1.7 }, { x: -18, z: 10, s: 1.8 },
    { x: 15.5, z: -8.5, s: 1.55 }, { x: -17.8, z: -4, s: 1.7 }, { x: -29, z: -15, s: 1.4 },
    { x: 34, z: -19, s: 1.7 }, { x: 18, z: -36, s: 1.6 }, { x: -17, z: -27, s: 1.5 },
    { x: -32, z: 18, s: 1.7 }, { x: 5, z: 23, s: 1.35 }, { x: 34, z: 31, s: 1.6 },
  ];
  for (let attempt = 0; attempt < 700 && trees.length < 76; attempt++) {
    const x = (random() - .5) * 132, z = -82 + random() * 140;
    if (isRiver(x, z) || pathDistance(x, z) < 4 || (Math.abs(x - 25) < 8 && Math.abs(z + 28) < 12)) continue;
    if (trees.some(tree => Math.hypot(x - tree.x, z - tree.z) < 8)) continue;
    trees.push({ x, z, s: 1.05 + random() * .65 });
  }
  for (let detail = 0; detail < 3; detail++) {
    const selected = trees.filter((tree, i) => detail === 0 ? i < 12 : detail === 1 ? i >= 12 && Math.hypot(tree.x, tree.z) < 49 : i >= 12 && Math.hypot(tree.x, tree.z) >= 49);
    const prototype = new THREE.Group();
    createSakura(prototype, [1.35, 2.25, 3.1][detail]);
    for (const part of prototype.children) {
      const instances = new THREE.InstancedMesh(part.geometry, part.material, selected.length);
      selected.forEach((tree, index) => {
        transform.position.set(tree.x, heightAt(tree.x, tree.z), tree.z);
        transform.rotation.set(0, Math.sin(tree.x * 2 + tree.z) * Math.PI, 0);
        transform.scale.set(tree.s, tree.s * (.93 + Math.sin(tree.z) * .07), tree.s);
        transform.updateMatrix();
        instances.setMatrixAt(index, transform.matrix);
        instances.setColorAt(index, new THREE.Color().setHSL(.95, .035 + Math.abs(Math.sin(tree.x)) * .08, .92));
      });
      instances.castShadow = true;
      instances.receiveShadow = true;
      scene.add(instances);
    }
  }
  for (const tree of trees) obstacles.push({ type: 'circle', x: tree.x, z: tree.z, radius: .48 * tree.s });

  const boxes = [];
  const add = (x, y, z, w, h, d, color, angle = 0) => boxes.push({ x, y, z, w, h, d, color, angle });
  for (let i = 0; i < 6200; i++) {
    const x = (random() - .5) * 118, z = (random() - .5) * 120;
    const y = heightAt(x, z);
    if (isRiver(x, z) || pathDistance(x, z) < 1.5 || (Math.abs(x - 25) < 6 && Math.abs(z + 30) < 7)) continue;
    const color = ['#6f8b4b', '#8b9e5f', '#a6af72', '#628149'][i % 4];
    const height = .18 + random() * .36;
    add(x, y + height / 2, z, .05, height, .07, color, random() * 3);
    if (i % 3 === 0) {
      add(x + .12, y + .13, z - .04, .04, .26, .05, color);
      add(x - .07, y + .2, z + .07, .04, .4, .05, color);
    }
    if (i % 5 === 0) add(x, y + height + .035, z, .12, .075, .12, i % 2 ? '#f2c7c9' : '#e6dcc2');
  }
  for (let z = -65; z < 65; z += 2.7) for (const side of [-1, 1]) {
    const x = riverX(z) + side * (riverWidth(z) + 1.6 + random());
    if (pathDistance(x, z) < 2 || Math.abs(z - 4) < 2.2) continue;
    const y = heightAt(x, z), s = .55 + random() * .95;
    add(x, y + s * .3, z, s, s * .6, s * .8, '#8e9c8d');
    add(x - s * .07, y + s * .64, z - s * .08, s * .7, s * .2, s * .6, '#a6b09c');
    add(x + s * .18, y + s * .44, z + .1, s * .35, .1, s * .4, '#789459');
    if (s > .9) obstacles.push({ type: 'circle', x, z, radius: s * .5 });
  }
  for (let i = 0; i < 2200; i++) {
    const tree = trees[Math.floor(random() * Math.min(35, trees.length))];
    const x = tree.x + (random() - .5) * 11, z = tree.z + (random() - .5) * 8;
    if (isRiver(x, z)) continue;
    add(x, heightAt(x, z) + .018, z, .07 + random() * .06, .023, .09, i % 2 ? '#f2afbd' : '#f5c6ce', random() * Math.PI);
  }
  for (let i = 0; i < 56; i++) {
    const side = i % 2 ? 1 : -1;
    const x = side * (38 + random() * 44), z = -28 - random() * 102;
    const y = heightAt(x, z), h = 7 + random() * 6;
    add(x, y + h * .4, z, .45, h * .8, .45, '#635540');
    for (let tier = 0; tier < 8; tier++) {
      const w = (1 - tier / 9) * h * .52;
      const py = y + h * .32 + tier * h * .085;
      add(x, py, z, w, h * .12, w * .74, ['#4b715e', '#587b62', '#66876b'][tier % 3]);
      add(x, py + .13, z, w * .75, h * .12, w, '#5c7f63');
    }
  }
  const cube = new THREE.BoxGeometry(1, 1, 1);
  const details = new THREE.InstancedMesh(cube, new THREE.MeshStandardMaterial({ roughness: 1 }), boxes.length);
  boxes.forEach((box, i) => {
    transform.position.set(box.x, box.y, box.z);
    transform.scale.set(box.w, box.h, box.d);
    transform.rotation.set(0, box.angle, 0);
    transform.updateMatrix();
    details.setMatrixAt(i, transform.matrix);
    details.setColorAt(i, new THREE.Color(box.color));
  });
  details.castShadow = true;
  details.receiveShadow = true;
  scene.add(details);

  const falling = Array.from({ length: 500 }, () => {
    const tree = trees[Math.floor(random() * 25)];
    return { x: tree.x + (random() - .5) * 10, z: tree.z + (random() - .5) * 8, base: heightAt(tree.x, tree.z), phase: random() * 10, height: random() * 10, speed: .3 + random() * .4 };
  });
  const petals = new THREE.InstancedMesh(cube, new THREE.MeshStandardMaterial({ color: '#f7bbcc', roughness: .9, side: THREE.DoubleSide }), falling.length);
  scene.add(petals);
  function update(time, delta, animate) {
    falling.forEach((petal, i) => {
      if (animate) petal.height -= delta * petal.speed;
      if (petal.height < .1) petal.height = 10;
      transform.position.set(petal.x + Math.sin(time * .25 + petal.phase) * 1.3, petal.base + petal.height, petal.z + Math.cos(time * .17 + petal.phase));
      transform.scale.set(.085, .025, .07);
      transform.rotation.set(time * .6 + petal.phase, time * .25, petal.phase);
      transform.updateMatrix();
      petals.setMatrixAt(i, transform.matrix);
    });
    petals.instanceMatrix.needsUpdate = true;
  }
  return { obstacles, trees, petals, update };
}
