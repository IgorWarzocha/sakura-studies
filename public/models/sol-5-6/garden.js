import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

const colors = {
  stone: 0xd8cfbf,
  stoneLight: 0xeee6d8,
  stoneDark: 0xa89f91,
  moss: 0x697d55,
  mossLight: 0x89a06d,
  mossDark: 0x4e6244,
  bark: 0x664238,
  barkLight: 0x865b4e,
  barkDark: 0x49322e,
  blush: 0xf3a4ad,
  pink: 0xe77988,
  palePink: 0xffcbd0,
  whitePink: 0xffe1df,
  vermillion: 0xb9362d,
  vermillionLight: 0xdb5344,
  ink: 0x303a35,
  water: 0x67a7a5,
  waterLight: 0x9ac8bf,
  bamboo: 0x9a9f56,
  gold: 0xf0bd65,
};

const material = (color, roughness = 0.72, extra = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness: 0, ...extra });

const mats = {
  stone: material(colors.stone, 0.86),
  stoneLight: material(colors.stoneLight, 0.88),
  stoneDark: material(colors.stoneDark, 0.9),
  moss: material(colors.moss, 0.92),
  mossLight: material(colors.mossLight, 0.9),
  mossDark: material(colors.mossDark, 0.93),
  bark: material(colors.bark, 0.9),
  barkLight: material(colors.barkLight, 0.88),
  barkDark: material(colors.barkDark, 0.92),
  blush: material(colors.blush, 0.68),
  pink: material(colors.pink, 0.64),
  palePink: material(colors.palePink, 0.66),
  whitePink: material(colors.whitePink, 0.68),
  red: material(colors.vermillion, 0.68),
  redLight: material(colors.vermillionLight, 0.66),
  ink: material(colors.ink, 0.82),
  bamboo: material(colors.bamboo, 0.82),
  gold: material(colors.gold, 0.64),
  water: material(colors.water, 0.22, { transparent: true, opacity: 0.82 }),
  waterLight: material(colors.waterLight, 0.25, { transparent: true, opacity: 0.78 }),
  darkWater: material(0x407b7d, 0.35),
  white: material(0xfff4e8, 0.76),
};

let seed = 24861;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

const boxGeometryCache = new Map();

function roundedGeometry(width, height, depth, radius = 0.08, segments = 2) {
  const key = [width, height, depth, radius, segments].join(":");
  if (!boxGeometryCache.has(key)) {
    boxGeometryCache.set(key, new RoundedBoxGeometry(width, height, depth, segments, radius));
  }
  return boxGeometryCache.get(key);
}

function cube(parent, size, position, mat, radius = 0.08, rotation = [0, 0, 0]) {
  const [width, height, depth] = size;
  const mesh = new THREE.Mesh(roundedGeometry(width, height, depth, radius), mat);
  mesh.position.set(...position);
  mesh.rotation.set(...rotation);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function branch(parent, start, end, width, mat = mats.bark) {
  const a = new THREE.Vector3(...start);
  const b = new THREE.Vector3(...end);
  const direction = b.clone().sub(a);
  const mesh = cube(parent, [width, direction.length(), width], [0, 0, 0], mat, width * 0.2);
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
  return mesh;
}

function buildIsland(root) {
  cube(root, [14.3, 0.75, 10.8], [0, -0.52, 0], mats.stoneDark, 0.36);
  cube(root, [13.8, 0.72, 10.3], [0, -0.18, 0], mats.stone, 0.32);
  cube(root, [13.25, 0.48, 9.75], [0, 0.2, 0], mats.moss, 0.3);

  const edgeStones = [
    [-5.8, 0.48, 4.35, 1.35, 0.3, 0.7], [-4.35, 0.5, 4.45, 1.2, 0.28, 0.55],
    [-2.95, 0.51, 4.5, 1.15, 0.25, 0.48], [-1.55, 0.49, 4.46, 1.35, 0.3, 0.56],
    [-6.28, 0.5, 3.12, 0.52, 0.3, 1.28], [-6.32, 0.49, 1.55, 0.48, 0.27, 1.22],
    [6.28, 0.47, -3.45, 0.54, 0.28, 1.25], [6.3, 0.49, -1.9, 0.5, 0.29, 1.18],
  ];
  edgeStones.forEach(([x, y, z, w, h, d], index) => {
    cube(root, [w, h, d], [x, y, z], index % 2 ? mats.stoneLight : mats.stone, 0.1, [0, (index % 3 - 1) * 0.05, 0]);
  });

  for (let i = 0; i < 24; i += 1) {
    const x = -5.8 + random() * 11.6;
    const z = -4.2 + random() * 8.4;
    const scale = 0.12 + random() * 0.14;
    cube(root, [scale, 0.06, scale * 0.85], [x, 0.48, z], random() > 0.45 ? mats.mossLight : mats.mossDark, 0.025, [0, random() * Math.PI, 0]);
  }
}

function buildPond(root, animated) {
  cube(root, [5.05, 0.22, 3.45], [3.1, 0.52, 2.28], mats.stoneDark, 0.48);
  cube(root, [4.72, 0.18, 3.14], [3.1, 0.65, 2.28], mats.darkWater, 0.42);
  const water = cube(root, [4.55, 0.08, 2.98], [3.1, 0.77, 2.28], mats.water, 0.38);
  water.castShadow = false;

  [
    [1.03, 0.78, 1.2, 0.72, 0.14, 0.64],
    [1.18, 0.81, 2.17, 0.85, 0.15, 0.7],
    [1.03, 0.84, 3.23, 0.72, 0.14, 0.63],
    [5.24, 0.8, 1.05, 0.88, 0.17, 0.65],
    [5.35, 0.82, 3.22, 0.72, 0.15, 0.72],
  ].forEach(([x, y, z, w, h, d], i) => cube(root, [w, h, d], [x, y, z], i % 2 ? mats.stoneLight : mats.stone, 0.16, [0, i * 0.18, 0]));

  const rippleGeometry = new THREE.TorusGeometry(0.34, 0.018, 6, 28);
  [
    [2.05, 1.54], [4.35, 2.72], [3.15, 3.1],
  ].forEach(([x, z], i) => {
    const ripple = new THREE.Mesh(rippleGeometry, mats.waterLight);
    ripple.rotation.x = Math.PI / 2;
    ripple.position.set(x, 0.835 + i * 0.002, z);
    ripple.scale.setScalar(0.75 + i * 0.24);
    ripple.castShadow = false;
    root.add(ripple);
  });

  const koi = new THREE.Group();
  cube(koi, [0.58, 0.1, 0.19], [0, 0, 0], mats.white, 0.07);
  cube(koi, [0.22, 0.115, 0.2], [-0.04, 0.03, 0], mats.redLight, 0.055);
  cube(koi, [0.18, 0.06, 0.28], [-0.34, 0, 0], mats.red, 0.035, [0, 0.35, 0]);
  koi.position.set(3.2, 0.87, 2.05);
  koi.rotation.y = -0.5;
  root.add(koi);
  animated.koi = koi;

  const lily = cube(root, [0.62, 0.04, 0.54], [4.35, 0.86, 1.62], mats.mossLight, 0.2, [0, 0.28, 0]);
  lily.castShadow = false;
  cube(root, [0.13, 0.12, 0.13], [4.3, 0.93, 1.62], mats.palePink, 0.04, [0, 0.25, 0]);

  [
    [2.15, 1.42, 0.62], [3.62, 2.86, 0.46], [4.46, 2.12, 0.34],
  ].forEach(([x, z, width], index) => {
    const glint = cube(root, [width, 0.025, 0.045], [x, 0.89, z], mats.waterLight.clone(), 0.012, [0, index * 0.18, 0]);
    glint.castShadow = false;
    animated.waterGlints.push({ mesh: glint, phase: index * 1.9 });
  });
}

function buildBridge(root) {
  const bridge = new THREE.Group();
  bridge.position.set(3.08, 0, 1.18);
  root.add(bridge);

  const deckPoints = [];
  for (let i = -3; i <= 3; i += 1) {
    const x = i * 0.54;
    const y = 0.92 + (1 - Math.abs(i) / 3) * 0.38;
    deckPoints.push([x, y]);
    cube(bridge, [0.56, 0.13, 0.74], [x, y, 0], i % 2 ? mats.bark : mats.barkLight, 0.045, [0, 0, i * -0.015]);
    if (i % 2 === 0 || Math.abs(i) === 3) {
      [-0.48, 0.48].forEach((z) => {
        cube(bridge, [0.1, 0.52, 0.1], [x, y + 0.27, z], mats.red, 0.025);
        cube(bridge, [0.16, 0.09, 0.16], [x, y + 0.55, z], mats.redLight, 0.03);
      });
    }
  }

  [-0.48, 0.48].forEach((z) => {
    for (let i = 0; i < deckPoints.length - 1; i += 1) {
      const [x1, y1] = deckPoints[i];
      const [x2, y2] = deckPoints[i + 1];
      branch(bridge, [x1, y1 + 0.42, z], [x2, y2 + 0.42, z], 0.085, mats.redLight);
    }
  });
}

function buildTorii(root) {
  const torii = new THREE.Group();
  torii.position.set(-4.45, 0.46, -3.28);
  torii.rotation.y = 0.06;
  root.add(torii);

  cube(torii, [0.44, 3.7, 0.44], [-1.12, 1.85, 0], mats.red, 0.08, [0, 0, -0.035]);
  cube(torii, [0.44, 3.7, 0.44], [1.12, 1.85, 0], mats.red, 0.08, [0, 0, 0.035]);
  cube(torii, [3.75, 0.4, 0.62], [0, 3.62, 0], mats.redLight, 0.11);
  cube(torii, [4.35, 0.28, 0.56], [0, 4.05, 0], mats.red, 0.1, [0, 0, -0.005]);
  cube(torii, [4.65, 0.14, 0.62], [0, 4.25, 0], mats.ink, 0.06);
  cube(torii, [0.74, 0.68, 0.22], [0, 3.53, 0.36], mats.gold, 0.04);
  cube(torii, [0.7, 0.18, 0.76], [-1.12, 0.17, 0], mats.stoneDark, 0.06);
  cube(torii, [0.7, 0.18, 0.76], [1.12, 0.17, 0], mats.stoneDark, 0.06);
}

function buildBambooFence(root) {
  const fence = new THREE.Group();
  fence.position.set(3.35, 0.4, -4.15);
  root.add(fence);
  for (let i = 0; i < 8; i += 1) {
    const height = 1.2 + (i % 3) * 0.16;
    const x = (i - 3.5) * 0.48;
    cube(fence, [0.25, height, 0.24], [x, height / 2, 0], i % 2 ? mats.bamboo : mats.mossLight, 0.06);
    cube(fence, [0.28, 0.045, 0.27], [x, height * 0.67, 0], mats.ink, 0.012);
  }
  cube(fence, [4.05, 0.18, 0.22], [0, 0.38, 0.08], mats.barkDark, 0.04);
  cube(fence, [4.05, 0.18, 0.22], [0, 0.92, 0.08], mats.barkDark, 0.04);
}

function buildStoneLantern(root) {
  const lantern = new THREE.Group();
  lantern.position.set(5.05, 0.48, -1.1);
  lantern.rotation.y = -0.14;
  root.add(lantern);
  cube(lantern, [1.12, 0.22, 0.92], [0, 0.12, 0], mats.stoneDark, 0.12);
  cube(lantern, [0.46, 1.18, 0.46], [0, 0.78, 0], mats.stone, 0.08);
  cube(lantern, [0.9, 0.22, 0.76], [0, 1.36, 0], mats.stoneLight, 0.06);
  cube(lantern, [0.78, 0.72, 0.68], [0, 1.78, 0], mats.stone, 0.08);
  cube(lantern, [0.48, 0.38, 0.06], [0, 1.79, 0.355], mats.ink, 0.025);
  cube(lantern, [1.18, 0.2, 1.03], [0, 2.2, 0], mats.stoneDark, 0.1);
  cube(lantern, [0.82, 0.18, 0.82], [0, 2.38, 0], mats.stone, 0.08);
  cube(lantern, [0.18, 0.28, 0.18], [0, 2.6, 0], mats.stoneDark, 0.04);
}

function buildTsukubai(root) {
  const basin = new THREE.Group();
  basin.position.set(3.62, 0.48, -2.62);
  basin.rotation.y = 0.16;
  root.add(basin);

  cube(basin, [1.18, 0.22, 0.98], [0, 0.11, 0], mats.stoneDark, 0.14);
  cube(basin, [0.98, 0.58, 0.82], [0, 0.48, 0], mats.stone, 0.16);
  cube(basin, [0.7, 0.035, 0.55], [0, 0.785, 0], mats.darkWater, 0.12);
  cube(basin, [0.18, 1.3, 0.18], [-0.82, 0.65, -0.15], mats.bamboo, 0.045);
  cube(basin, [1.02, 0.16, 0.16], [-0.38, 1.2, -0.15], mats.bamboo, 0.04);
  cube(basin, [0.07, 0.32, 0.07], [0.08, 1.04, -0.15], mats.waterLight, 0.025);
}

function buildKitsune(root) {
  const fox = new THREE.Group();
  fox.position.set(-4.18, 0.55, 0.72);
  fox.rotation.y = 0.72;
  root.add(fox);

  cube(fox, [0.48, 0.72, 0.5], [0, 0.42, 0], mats.stoneLight, 0.15);
  cube(fox, [0.52, 0.48, 0.48], [0, 0.95, 0.04], mats.stone, 0.14);
  cube(fox, [0.22, 0.16, 0.2], [0, 0.92, 0.34], mats.stoneLight, 0.05);
  cube(fox, [0.14, 0.3, 0.14], [-0.16, 1.26, 0.02], mats.stone, 0.035, [0, 0, -0.25]);
  cube(fox, [0.14, 0.3, 0.14], [0.16, 1.26, 0.02], mats.stone, 0.035, [0, 0, 0.25]);
  cube(fox, [0.09, 0.08, 0.05], [-0.14, 1.02, 0.29], mats.ink, 0.02);
  cube(fox, [0.09, 0.08, 0.05], [0.14, 1.02, 0.29], mats.ink, 0.02);
  cube(fox, [0.11, 0.1, 0.07], [0, 0.92, 0.46], mats.ink, 0.02);
  cube(fox, [0.64, 0.22, 0.24], [-0.28, 0.45, -0.28], mats.stone, 0.08, [0.35, 0.25, 0.55]);
  cube(fox, [0.56, 0.09, 0.08], [0, 0.76, 0.27], mats.red, 0.025);
}

function buildTeaPicnic(root) {
  const picnic = new THREE.Group();
  picnic.position.set(-2.55, 0.57, 2.18);
  picnic.rotation.y = 0.12;
  root.add(picnic);
  cube(picnic, [2.25, 0.08, 1.45], [0, 0, 0], mats.red, 0.025);
  cube(picnic, [0.46, 0.2, 0.46], [-0.65, 0.14, -0.25], mats.ink, 0.08);
  cube(picnic, [0.2, 0.22, 0.18], [-0.4, 0.15, -0.26], mats.ink, 0.045);
  cube(picnic, [0.18, 0.12, 0.18], [0.08, 0.1, -0.28], mats.white, 0.045);
  cube(picnic, [0.18, 0.12, 0.18], [0.38, 0.1, -0.18], mats.white, 0.045);
  cube(picnic, [0.36, 0.08, 0.36], [0.12, 0.08, 0.3], mats.stoneLight, 0.06);
  cube(picnic, [0.1, 0.07, 0.1], [0.05, 0.15, 0.3], mats.palePink, 0.025);
  cube(picnic, [0.1, 0.07, 0.1], [0.2, 0.15, 0.25], mats.palePink, 0.025);
}

function blossomCube(parent, position, scale, mat, rotation) {
  const mesh = new THREE.Mesh(roundedGeometry(0.64, 0.56, 0.64, 0.14, 2), mat);
  mesh.position.copy(position);
  mesh.scale.set(scale * (0.85 + random() * 0.25), scale * (0.8 + random() * 0.28), scale);
  mesh.rotation.set(rotation * 0.5, rotation, rotation * 0.25);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
}

function flower(parent, position, scale, rotation) {
  const group = new THREE.Group();
  group.position.copy(position);
  group.rotation.set(0, -0.48 + rotation * 0.08, rotation * 0.16);
  group.scale.setScalar(scale);
  parent.add(group);
  for (let i = 0; i < 5; i += 1) {
    const angle = (i / 5) * Math.PI * 2;
    cube(
      group,
      [0.23, 0.32, 0.1],
      [Math.sin(angle) * 0.18, Math.cos(angle) * 0.18, 0],
      i % 2 ? mats.palePink : mats.whitePink,
      0.08,
      [0, 0, -angle],
    );
  }
  cube(group, [0.14, 0.14, 0.14], [0, 0, 0.08], mats.gold, 0.05);
}

function buildSakura(root, animated) {
  const tree = new THREE.Group();
  tree.position.set(-0.45, 0.45, -0.25);
  root.add(tree);

  branch(tree, [0, 0, 0], [-0.1, 2.05, 0.04], 0.72, mats.barkDark);
  branch(tree, [-0.1, 1.85, 0.04], [0.28, 3.78, -0.16], 0.61, mats.bark);
  branch(tree, [0.25, 3.52, -0.12], [-0.14, 5.18, 0.15], 0.48, mats.bark);
  branch(tree, [0.12, 2.62, -0.04], [-1.55, 4.2, 0.05], 0.42, mats.barkLight);
  branch(tree, [-1.4, 4.06, 0.05], [-2.55, 5.18, 0.42], 0.31, mats.bark);
  branch(tree, [-0.72, 3.38, 0.02], [-1.55, 5.55, -0.65], 0.32, mats.barkDark);
  branch(tree, [0.2, 3.65, -0.12], [1.68, 5.08, -0.28], 0.38, mats.barkLight);
  branch(tree, [1.35, 4.76, -0.25], [2.72, 5.7, 0.32], 0.28, mats.bark);
  branch(tree, [0.05, 4.52, 0.04], [1.25, 6.1, 0.55], 0.3, mats.barkDark);
  branch(tree, [-0.02, 4.35, 0.08], [-0.35, 6.42, -0.36], 0.3, mats.barkLight);
  branch(tree, [-0.22, 5.4, -0.06], [-1.42, 6.48, 0.2], 0.24, mats.bark);
  branch(tree, [-0.08, 0.12, 0], [-0.66, 0.16, 0.42], 0.2, mats.barkDark);
  branch(tree, [0.04, 0.1, 0], [0.56, 0.14, 0.34], 0.18, mats.bark);
  branch(tree, [-0.02, 0.1, -0.02], [0.46, 0.14, -0.43], 0.16, mats.barkDark);

  const clusterCenters = [
    [-2.65, 5.5, 0.45, 1.15], [-1.78, 6.15, -0.54, 1.25], [-0.58, 6.85, -0.45, 1.32],
    [0.67, 6.75, 0.14, 1.35], [1.65, 6.2, 0.72, 1.28], [2.75, 5.87, 0.38, 1.05],
    [2.03, 5.55, -0.82, 1.1], [0.95, 5.85, -1.02, 1.18], [-0.35, 5.9, 0.88, 1.22],
    [-1.72, 5.55, 1.05, 1.1], [0.12, 7.48, 0.4, 1.08], [-1.4, 6.85, 0.7, 1.12],
  ];
  const blossomMats = [mats.blush, mats.pink, mats.palePink, mats.whitePink];
  clusterCenters.forEach(([cx, cy, cz, spread], clusterIndex) => {
    const center = new THREE.Vector3(cx, cy, cz);
    const cluster = new THREE.Group();
    tree.add(cluster);
    animated.blossomClusters.push({ group: cluster, phase: clusterIndex * 0.57 });
    const count = clusterIndex % 3 === 0 ? 15 : 12;
    for (let i = 0; i < count; i += 1) {
      const theta = random() * Math.PI * 2;
      const distance = Math.pow(random(), 0.55) * spread;
      const position = center.clone().add(new THREE.Vector3(
        Math.cos(theta) * distance,
        (random() - 0.48) * spread * 0.85,
        Math.sin(theta) * distance * 0.78,
      ));
      const matIndex = Math.floor(random() * blossomMats.length);
      blossomCube(cluster, position, 0.78 + random() * 0.5, blossomMats[matIndex], random() * Math.PI);
    }
  });

  [
    [-2.72, 5.1, 1.25], [-1.22, 6.55, 1.65], [0.35, 6.3, 1.65],
    [1.62, 5.78, 1.42], [2.7, 5.55, 0.95], [-0.24, 7.55, 0.95],
    [-1.95, 5.85, 1.48], [0.92, 7.03, 1.15], [2.24, 6.18, 1.02],
  ].forEach((point, i) => flower(tree, new THREE.Vector3(...point), 0.72 + (i % 2) * 0.15, i * 0.71));

  const lantern = new THREE.Group();
  lantern.position.set(1.4, 4.43, 0.65);
  tree.add(lantern);
  cube(lantern, [0.38, 0.72, 0.38], [0, 0, 0], mats.redLight, 0.12);
  cube(lantern, [0.44, 0.08, 0.44], [0, 0.39, 0], mats.ink, 0.025);
  cube(lantern, [0.44, 0.08, 0.44], [0, -0.39, 0], mats.ink, 0.025);
  branch(tree, [1.4, 5.2, 0.65], [1.4, 4.84, 0.65], 0.035, mats.ink);
  animated.lantern = lantern;
}

function buildPetals(root, animated) {
  const geometry = roundedGeometry(0.14, 0.045, 0.09, 0.022, 1);
  const petalMats = [mats.palePink, mats.whitePink, mats.blush];
  for (let i = 0; i < 48; i += 1) {
    const petal = new THREE.Mesh(geometry, petalMats[i % petalMats.length]);
    const base = new THREE.Vector3(
      -4.1 + random() * 8.3,
      0.62 + random() * 7.8,
      -3.1 + random() * 6.8,
    );
    petal.position.copy(base);
    petal.rotation.set(random() * Math.PI, random() * Math.PI, random() * Math.PI);
    petal.castShadow = true;
    root.add(petal);
    animated.petals.push({
      mesh: petal,
      base,
      phase: random() * Math.PI * 2,
      speed: 0.15 + random() * 0.17,
      sway: 0.12 + random() * 0.35,
    });
  }
}

function buildGroundDetails(root) {
  const steps = [
    [-4.6, 0.68, 2.8, 0.82, 0.15, 0.62], [-3.65, 0.69, 2.74, 0.72, 0.16, 0.62],
    [-2.8, 0.7, 2.77, 0.75, 0.14, 0.59], [-1.9, 0.7, 3.05, 0.7, 0.14, 0.58],
  ];
  steps.forEach(([x, y, z, w, h, d], i) => cube(root, [w, h, d], [x, y, z], i % 2 ? mats.stoneLight : mats.stone, 0.16, [0, (i - 1) * 0.08, 0]));

  for (let i = 0; i < 18; i += 1) {
    const group = new THREE.Group();
    const x = -5.4 + random() * 10.8;
    const z = -3.8 + random() * 7.4;
    group.position.set(x, 0.58, z);
    group.rotation.y = random() * Math.PI;
    root.add(group);
    const height = 0.18 + random() * 0.22;
    cube(group, [0.055, height, 0.07], [-0.07, height / 2, 0], mats.mossDark, 0.015, [0, 0, -0.22]);
    cube(group, [0.055, height * 0.85, 0.07], [0.07, height * 0.43, 0], mats.mossLight, 0.015, [0, 0, 0.25]);
  }
}

export function createGarden() {
  const root = new THREE.Group();
  root.rotation.y = -0.12;
  const animated = { petals: [], blossomClusters: [], waterGlints: [], koi: null, lantern: null };

  buildIsland(root);
  buildPond(root, animated);
  buildBridge(root);
  buildTorii(root);
  buildBambooFence(root);
  buildStoneLantern(root);
  buildTsukubai(root);
  buildKitsune(root);
  buildTeaPicnic(root);
  buildGroundDetails(root);
  buildSakura(root, animated);
  buildPetals(root, animated);

  return {
    object: root,
    update(elapsed, motion = true) {
      if (!motion) return;
      animated.petals.forEach(({ mesh, base, phase, speed, sway }) => {
        const cycle = (elapsed * speed + phase / (Math.PI * 2)) % 1;
        mesh.position.y = 0.56 + (base.y - 0.56) * (1 - cycle);
        mesh.position.x = base.x + Math.sin(elapsed * 0.75 + phase) * sway + cycle * 0.5;
        mesh.position.z = base.z + Math.cos(elapsed * 0.55 + phase) * sway;
        mesh.rotation.x += 0.006;
        mesh.rotation.z += 0.011;
      });
      animated.blossomClusters.forEach(({ group, phase }) => {
        group.rotation.z = Math.sin(elapsed * 0.55 + phase) * 0.007;
      });
      if (animated.koi) {
        animated.koi.position.x = 3.2 + Math.sin(elapsed * 0.42) * 0.36;
        animated.koi.position.z = 2.05 + Math.cos(elapsed * 0.42) * 0.18;
        animated.koi.rotation.y = -0.5 + Math.sin(elapsed * 0.42) * 0.3;
      }
      animated.waterGlints.forEach(({ mesh, phase }) => {
        mesh.material.opacity = 0.38 + Math.sin(elapsed * 1.4 + phase) * 0.25;
        mesh.scale.x = 0.8 + Math.sin(elapsed * 0.9 + phase) * 0.22;
      });
      if (animated.lantern) animated.lantern.rotation.z = Math.sin(elapsed * 0.7) * 0.015;
    },
  };
}
