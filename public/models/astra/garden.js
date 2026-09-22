import * as THREE from 'three';
import { createSakura } from './sakura.js';
import { createArchitecture } from './architecture.js';

// A seeded palette keeps each visit to this hand-built world the same.
function randomSource() {
  let seed = 628;
  return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
}

export function createGarden(scene) {
  const random = randomSource();
  const pick = (colors) => colors[Math.floor(random() * colors.length)];
  const batches = new Map();
  const cube = new THREE.BoxGeometry(1, 1, 1);
  const materials = {
    solid: new THREE.MeshStandardMaterial({ roughness: 0.9 }),
    water: new THREE.MeshStandardMaterial({ roughness: 0.16, metalness: 0.28, envMapIntensity: 1.2 }),
    glow: new THREE.MeshStandardMaterial({ color: '#fff1bb', emissive: '#ffb34f', emissiveIntensity: 0.3 }),
    paper: new THREE.MeshStandardMaterial({ emissive: '#ff632b', emissiveIntensity: .04, roughness: .8 }),
  };
  const waterTime = { value: 0 };
  materials.water.onBeforeCompile = (shader) => {
    shader.uniforms.uWaterTime = waterTime;
    shader.vertexShader = 'varying vec3 vWaterPosition;\n' + shader.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvWaterPosition = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = 'uniform float uWaterTime;\nvarying vec3 vWaterPosition;\n' + shader.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\nfloat ripple = sin(vWaterPosition.x * 18.0 + uWaterTime * .7 + sin(vWaterPosition.z * 12.0)) * sin(vWaterPosition.z * 17.0 - uWaterTime * .5);\nfloat caustic = pow(max(0.0, ripple), 12.0);\ndiffuseColor.rgb += vec3(.07, .13, .11) * caustic;');
  };
  function box(x, y, z, w, h, d, color, kind = 'solid', rotation = 0) {
    if (!batches.has(kind)) batches.set(kind, []);
    batches.get(kind).push({ x, y, z, w, h, d, color, rotation });
  }
  const grass = ['#718452', '#7f9059', '#899a63', '#8c9e66', '#81945c', '#93a56d'];
  const rock = ['#7b8c83', '#91a097', '#a6afa0', '#6c8077'];
  const blossoms = ['#f2a4ba', '#f6bbcc', '#f8cbd6', '#ee96b0', '#e680a3', '#ffd5dd', '#f8bacd', '#e995b3'];
  const waterAt = (x, z) => ((x - 1.1) / 2.15) ** 2 + ((z - 1.75) / 1.5) ** 2 < 1 || (x < 0.3 && Math.abs(z - (1.25 + Math.sin(x * .9) * .3)) < .65) || (Math.abs(x - 1.4) < .4 && z > 2.8);
  const inside = (x, z) => Math.abs(x) < 4.9 && Math.abs(z) < 3.8 && Math.abs(x) + Math.abs(z) < 7.6;

  // Separate stacked strata give the miniature a visible, cut-earth edge.
  box(0, -1.05, 0, 8.8, .27, 6.6, '#575e4c');
  for (let x = -4.75; x <= 4.75; x += .25) {
    for (let z = -3.625; z <= 3.625; z += .25) {
      if (!inside(x, z)) continue;
      const terrainNoise = Math.sin(x * 1.4 + z * .9) * Math.cos(z * 2.3 - x * .6);
      const edge = Math.abs(x) > 4.25 || Math.abs(z) > 3.05;
      box(x, -.64, z, .25, .84, .25, pick(['#817759', '#908364', '#857b5c', '#968a6b']));
      box(x, -.97, z, .25, .17, .25, pick(['#686b51', '#717153', '#5f634d']));
      if (waterAt(x, z)) {
        const bank = !waterAt(x + .3, z) || !waterAt(x - .3, z) || !waterAt(x, z + .3) || !waterAt(x, z - .3);
        box(x, -.16, z, .25, .19, .25, bank ? '#76b4a6' : '#559b96', 'water');
        if (random() < .06) box(x, -.059, z, .14, .007, .018, '#c0ded0', 'water');
        if (bank && random() < .4) box(x, -.07, z, .13, .09, .13, pick(rock));
      } else {
        const top = .06 + (edge ? .065 + Math.max(terrainNoise, 0) * .12 : 0);
        const color = grass[Math.floor((terrainNoise + 1) * 2.4)];
        box(x, top - .12, z, .25, .3, .25, color);
        if (random() < .34) box(x + random() * .13, top + .05, z + random() * .13, .09, .035, .095, pick(grass));
        if (edge && random() < .3) box(x, -.3, z, .255, .16 + random() * .18, .255, '#697d4c');
      }
      if (edge && random() < .3) {
        box(x, -.65, z, .27, .1 + random() * .13, .27, pick(['#a1a18b', '#656e5c', '#737661']));
      }
    }
  }

  function stone(x, z, scale = 1) {
    box(x, .16 * scale, z, .59 * scale, .42 * scale, .49 * scale, pick(rock));
    box(x - .07 * scale, .34 * scale, z, .47 * scale, .25 * scale, .41 * scale, pick(rock));
    box(x - .1 * scale, .5 * scale, z - .05, .29 * scale, .1 * scale, .31 * scale, '#a2ad99');
    for (let i = 0; i < 4; i++) box(x + (random() - .5) * .35 * scale, .48 * scale, z + (random() - .5) * .3 * scale, .16 * scale, .045, .16 * scale, pick(grass));
  }
  // Irregular stepping stones lead from the bridge to the shrine.
  for (const [x, z, w, d] of [[-2.9, 2.8, .65, .55], [-2.7, 3.4, .6, .4], [-2.9, -.2, .65, .5], [-2.5, -.7, .6, .45], [-1.9, -.45, .6, .5], [-1.25, -.35, .65, .5], [-.5, -.25, .6, .45], [.2, -.45, .6, .5], [.8, -.75, .6, .5], [1.5, -1, .65, .55], [2.15, -1.3, .65, .5], [2.65, -1.85, .85, .6], [2.7, -2.45, .9, .5]]) {
    box(x, .13, z, w, .14, d, pick(['#d2cdb8', '#c1c3ac', '#dcd5c0']), 'solid', (random() - .5) * .2);
    box(x - .05, .206, z, w * .6, .018, d * .7, '#dbd8c6');
  }
  for (const [x, z, s] of [[3.4, 1.1, 1], [3.25, 2, .65], [2.85, 2.8, .8], [.4, 3.1, .65], [-.7, 2.8, .85], [-1.6, 1.85, .6], [-4.1, .3, .8], [-3.8, -2.6, 1], [4, -3, 1.2]]) stone(x, z, s);

  createSakura(scene);
  const architecture = createArchitecture(box, scene);
  function foliage(cx, cy, cz, rx, ry, rz, palette, size = .20) {
    for (let x = -rx; x <= rx; x += size) for (let y = -ry; y <= ry; y += size) for (let z = -rz; z <= rz; z += size) {
      const r = (x / rx) ** 2 + (y / ry) ** 2 + (z / rz) ** 2;
      if (r > .87 + random() * .25 || (r > .7 && random() < .16)) continue;
      // Inner voxels need not be rendered. Retain a thick, irregular outer shell.
      if (r < .48) continue;
      const s = size * (.92 + random() * .14);
      box(cx + x, cy + y, cz + z, s, s, s, pick(palette));
    }
  }
  // Low azaleas, bamboo with visible nodes, and a small wooden garden fence.
  for (const [x, z, s] of [[4, -2.9, .6], [4, 1, .4], [-4.1, -2.7, .8], [-4.1, 2.9, .6], [.7, -3.1, .55], [-.7, 3.3, .35], [3.1, 3.05, .35], [-4.35, -.4, .4]]) {
    foliage(x, .38, z, s, .4, s, ['#526f47', '#678351', '#7d965c', '#8ea36b'], .12);
    for (let i = 0; i < 13; i++) {
      const a = random() * Math.PI * 2;
      const r = random() * s * .8;
      box(x + Math.cos(a) * r, .76 - r * .35, z + Math.sin(a) * r, .08, .065, .08, pick(['#eea8b5', '#f4c6cc', '#cb7494']));
    }
  }
  for (let i = 0; i < 11; i++) {
    const x = 3.6 + random() * .75, z = -2.7 - random() * .55, h = 1.3 + random() * 1.2;
    box(x, h / 2, z, .075, h, .075, '#778e52');
    for (let y = .35; y < h; y += .35) {
      box(x, y, z, .095, .035, .095, '#b0b47b');
      if (y > .8) for (const side of [-1, 1]) box(x + side * .14, y + .1, z, .3, .045, .12, pick(['#618350', '#7d9b5a']), 'solid', side * .4);
    }
  }
  for (let i = 0; i < 9; i++) {
    const x = -.2 + i * .49;
    box(x, .39, -3.42, .075, .67, .075, '#827557');
    box(x, .26, -3.42, .5, .055, .065, '#9c8e69');
    box(x, .52, -3.42, .5, .055, .065, '#9c8e69');
  }
  for (let i = 0; i < 400; i++) {
    const x = -1.5 + (random() - .5) * 6, z = -1 + (random() - .5) * 5;
    if (!inside(x, z)) continue;
    box(x, waterAt(x, z) ? -.051 : .105, z, .035 + random() * .04, .014, .045, pick(blossoms), 'solid', random() * Math.PI);
  }
  for (let i = 0; i < 110; i++) {
    const x = (random() - .5) * 8.5, z = (random() - .5) * 6.5;
    if (waterAt(x, z)) continue;
    for (let j = 0; j < 4; j++) box(x + j * .05, .17, z + random() * .12, .022, .14 + random() * .16, .025, pick(['#597648', '#77914e', '#a6ad64']));
  }
  // Water spills over the cut stone edge in a narrow, stepped cascade.
  for (let i = 0; i < 8; i++) {
    box(1.05 + i * .095, -.65, 3.775, .1, 1.12, .07, i % 3 ? '#80bcad' : '#badbd0', 'water');
    box(1.05 + i * .095, -1.2, 3.83 + random() * .1, .12, .07, .14, '#c6dfd2', 'water');
  }
  // Flat lotus leaves and white iris-like flowers give the pond a sense of scale.
  for (const [x, z] of [[2.2, 2.55], [2.65, 1.9], [.12, 1.65], [.75, 2.8]]) {
    box(x, -.048, z, .25, .017, .18, '#527e59');
    box(x - .045, -.043, z, .16, .017, .26, '#6b966a');
    box(x + .055, -.01, z, .08, .065, .08, '#ead8c0');
    box(x + .055, .033, z, .045, .035, .045, '#e9b476');
  }
  const dummy = new THREE.Object3D();
  for (const [kind, instances] of batches) {
    const mesh = new THREE.InstancedMesh(cube, materials[kind], instances.length);
    instances.forEach((item, i) => {
      dummy.position.set(item.x, item.y, item.z);
      dummy.scale.set(item.w, item.h, item.d);
      dummy.rotation.set(0, item.rotation, 0);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, new THREE.Color(item.color));
    });
    mesh.castShadow = kind === 'solid';
    mesh.receiveShadow = true;
    scene.add(mesh);
  }

  const koi = [];
  for (let i = 0; i < 5; i++) {
    const fish = new THREE.Group();
    const colors = ['#e78348', '#fff1d9', '#e65e37'];
    for (let j = 0; j < 4; j++) {
      const part = new THREE.Mesh(cube, new THREE.MeshStandardMaterial({ color: j === 1 ? '#fff3dc' : colors[i % 3], roughness: .5 }));
      part.scale.set(j === 3 ? .15 : .12, .045, j === 3 ? .08 : .11);
      part.position.z = j * .09;
      fish.add(part);
    }
    scene.add(fish);
    koi.push(fish);
  }
  const petalCount = 65;
  const petals = new THREE.InstancedMesh(cube, new THREE.MeshStandardMaterial({ color: '#f4b0c4', roughness: .8 }), petalCount);
  const drifting = Array.from({ length: petalCount }, () => ({ x: -3.5 + random() * 5, y: .3 + random() * 6, z: -2.5 + random() * 5, speed: .16 + random() * .22, phase: random() * Math.PI * 2 }));
  scene.add(petals);
  function update(time, delta, animate) {
    waterTime.value = time;
    koi.forEach((fish, i) => {
      const angle = (animate ? time * .14 : 0) + i * 1.35;
      fish.position.set(1.1 + Math.cos(angle) * (1.1 + i * .08), -.03, 1.65 + Math.sin(angle) * .85);
      fish.rotation.y = -angle;
    });
    drifting.forEach((petal, i) => {
      if (animate) petal.y -= delta * petal.speed;
      if (petal.y < .05) petal.y = 5.5;
      dummy.position.set(petal.x + Math.sin(time * .32 + petal.phase) * .45, petal.y, petal.z + Math.cos(time * .25 + petal.phase) * .3);
      dummy.scale.set(.075, .025, .07);
      dummy.rotation.set(time * .4 + petal.phase, time * .25, petal.phase);
      dummy.updateMatrix();
      petals.setMatrixAt(i, dummy.matrix);
    });
    petals.instanceMatrix.needsUpdate = true;
  }
  return { update, petals, setNight(night) {
    materials.glow.emissiveIntensity = night ? 3 : .3;
    materials.paper.emissiveIntensity = night ? .65 : .04;
    architecture.setNight(night);
  } };
}
