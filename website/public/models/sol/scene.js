import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.1/build/three.module.js';

const canvas = document.querySelector('#scene');
const panel = document.querySelector('#scene-panel');
const page = document.querySelector('#page');
const rotateButton = document.querySelector('#rotate-button');
const lightButton = document.querySelector('#light-button');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
} catch {
  panel.insertAdjacentHTML('beforeend', '<p class="scene-error">This little world needs WebGL to appear.</p>');
  throw new Error('WebGL is unavailable');
}
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(panel.clientWidth, panel.clientHeight, false);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.22;

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-7, 7, 7, -7, .1, 100);
camera.position.set(12, 11.5, 18);
camera.lookAt(0, 2.05, 0);
const world = new THREE.Group();
scene.add(world);

const ambient = new THREE.HemisphereLight(0xfff4e8, 0x74685f, 1.65);
scene.add(ambient);
const sunlight = new THREE.DirectionalLight(0xffe9d5, 2.65);
sunlight.position.set(-5, 13, 8);
sunlight.castShadow = true;
sunlight.shadow.mapSize.set(2048, 2048);
sunlight.shadow.camera.left = -10;
sunlight.shadow.camera.right = 10;
sunlight.shadow.camera.top = 11;
sunlight.shadow.camera.bottom = -10;
sunlight.shadow.camera.near = 1;
sunlight.shadow.camera.far = 35;
sunlight.shadow.bias = -.0005;
sunlight.shadow.normalBias = .03;
sunlight.shadow.radius = 3;
scene.add(sunlight);

const mat = (color, roughness = 1) => new THREE.MeshStandardMaterial({ color, roughness, metalness: 0 });
const moss = ['#64815b', '#799467', '#8ca574', '#708b61', '#9aae7c'].map(c => mat(c));
const earth = ['#82644e', '#947254', '#765a47', '#ac8564'].map(c => mat(c));
const stone = ['#c4bdb0', '#d3c9b9', '#aaa99b', '#e0d6c5'].map(c => mat(c));
const red = mat('#b34339');
const redLight = mat('#c95545');
const redDark = mat('#873b35');
const wood = mat('#684b3d');
const woodLight = mat('#8b6452');
const roof = mat('#3f514e');
const roofEdge = mat('#283f3d');
const cream = mat('#f2e7d5');
const gold = mat('#d3ab6e');
const water = mat('#578c8c', .32);
const waterLight = mat('#92c0b1', .28);
const boxGeometry = new THREE.BoxGeometry(1, 1, 1);
const rand = (() => { let seed = 92741; return () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296); })();
const between = (a, b) => a + rand() * (b - a);

function block(parent, material, x, y, z, sx, sy, sz, cast = true) {
  const mesh = new THREE.Mesh(boxGeometry, material);
  mesh.position.set(x, y, z);
  mesh.scale.set(sx, sy, sz);
  mesh.castShadow = cast;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function segment(parent, material, a, b, width, depth = width) {
  const start = new THREE.Vector3(...a);
  const end = new THREE.Vector3(...b);
  const direction = end.clone().sub(start);
  const mesh = block(parent, material, ...start.clone().add(end).multiplyScalar(.5).toArray(), width, direction.length(), depth);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
  return mesh;
}

// The stacked earth is intentionally made of individual square-cut cells.
const tile = .48;
for (let ix = -11; ix <= 11; ix++) {
  for (let iz = -9; iz <= 9; iz++) {
    const x = ix * tile, z = iz * tile;
    const shape = (x / 5.25) ** 2 + (z / 4.3) ** 2;
    if (shape > 1 + (rand() - .5) * .115) continue;
    const top = (rand() - .5) * .035;
    block(world, moss[Math.floor(rand() * moss.length)], x, -.17 + top, z, tile + .015, .37, tile + .015);
    if (shape < .92 || rand() > .24) block(world, earth[Math.floor(rand() * earth.length)], x, -.62, z, tile, .62, tile);
    if (shape < .74 || (shape < .86 && rand() > .45)) block(world, earth[Math.floor(rand() * earth.length)], x, -1.12, z, tile * .98, .52, tile * .98);
    if (shape < .48 && rand() > .3) block(world, earth[Math.floor(rand() * earth.length)], x, -1.53, z, tile * .97, .36, tile * .97);
  }
}
for (let i = 0; i < 19; i++) {
  const x = between(-3.6, 3.6), z = between(-2.9, 2.9);
  const depth = between(.3, .75);
  block(world, earth[Math.floor(rand() * earth.length)], x, -1.67 - depth / 2, z, between(.26, .44), depth, between(.27, .43));
}
for (let i = 0; i < 38; i++) {
  const x = between(-3.6, 3.6), z = between(-2.8, 2.8);
  if ((x + 2) ** 2 + z ** 2 < 3 || (x - 2.3) ** 2 + z ** 2 < 3) continue;
  const h = between(.05, .13);
  block(world, moss[Math.floor(rand() * moss.length)], x, h / 2, z, between(.1, .29), h, between(.1, .29), false);
}

// Pond inset into the front left of the garden.
for (let ix = -7; ix <= -2; ix++) {
  for (let iz = 3; iz <= 7; iz++) {
    const x = ix * tile, z = iz * tile;
    if (((x + 2.25) / 1.5) ** 2 + ((z - 2.35) / 1.25) ** 2 < 1) {
      block(world, rand() > .76 ? waterLight : water, x, .03, z, .47, .055, .47, false);
    }
  }
}
for (let i = 0; i < 14; i++) {
  const angle = i / 14 * Math.PI * 2;
  const x = -2.25 + Math.cos(angle) * 1.52, z = 2.35 + Math.sin(angle) * 1.22;
  block(world, stone[i % stone.length], x, .085, z, between(.23, .38), between(.12, .21), between(.25, .4));
}
// A few pale ripples and koi remain visible alongside the little bridge.
for (const [x, z, length] of [[-3.05, 2.88, .38], [-1.43, 2.8, .25], [-2.7, 1.67, .22]]) {
  block(world, waterLight, x, .075, z, length, .018, .045, false);
}
for (const [x, z, color] of [[-3.0, 2.68, '#efdfc8'], [-1.6, 1.75, '#d7634d']]) {
  block(world, mat(color), x, .105, z, .25, .045, .1, false);
  block(world, mat(color), x - .15, .105, z, .09, .035, .16, false);
}
const bridge = new THREE.Group();
bridge.position.set(-2.27, 0, 2.3);
world.add(bridge);
for (let i = -4; i <= 4; i++) {
  const x = i * .27;
  const arch = .25 + .28 * (1 - (i / 4) ** 2);
  block(bridge, i % 2 ? woodLight : wood, x, arch, 0, .26, .12, .7);
}
for (const z of [-.43, .43]) {
  for (const x of [-1.05, -.52, 0, .52, 1.05]) {
    const arch = .25 + .28 * (1 - (x / 1.1) ** 2);
    block(bridge, redDark, x, arch + .34, z, .1, .62, .1);
  }
  for (let i = -3; i <= 3; i++) {
    const x = i * .35;
    const arch = .25 + .28 * (1 - (x / 1.1) ** 2);
    block(bridge, red, x, arch + .7, z, .38, .1, .11);
  }
}

// A bent, stepped trunk with visible limbs beneath the blossom masses.
const trunk = new THREE.Group();
world.add(trunk);
segment(trunk, wood, [-2.6, .03, -.35], [-2.52, 1.15, -.35], .66);
segment(trunk, wood, [-2.52, 1.1, -.35], [-2.3, 2.35, -.45], .58);
segment(trunk, wood, [-2.3, 2.3, -.45], [-2.04, 3.52, -.35], .44);
segment(trunk, wood, [-2.05, 3.45, -.35], [-1.8, 4.48, -.34], .29);
[
  [[-2.38, 2.3, -.45], [-3.55, 3.62, .14], .32],
  [[-3.55, 3.62, .14], [-4.15, 4.06, .14], .19],
  [[-2.18, 3.15, -.4], [-3.62, 4.7, -.75], .26],
  [[-2.08, 3.45, -.37], [-1.1, 4.66, .2], .3],
  [[-1.1, 4.66, .2], [-.62, 4.48, .3], .17],
  [[-1.94, 4.02, -.35], [-2.7, 5.38, -.8], .21],
  [[-2.25, 2.85, -.44], [-1.54, 3.85, 1.04], .21],
  [[-2.6, 1.5, -.35], [-3.3, .65, .1], .2],
  [[-2.5, 1.1, -.33], [-1.7, .37, -.52], .22],
].forEach(([a, b, w]) => segment(trunk, wood, a, b, w));
for (let i = 0; i < 12; i++) {
  const y = between(.4, 2.7);
  block(trunk, woodLight, -2.52 + (y - 1) * .15, y, -.06, between(.05, .12), between(.15, .32), .025, false);
}

const blossomColors = ['#f1b9b3', '#e8a2a5', '#d98d9a', '#f5c9bf', '#efaeaa', '#e3a0a4', '#cb798b', '#f2b9ad', '#e69ba3'];
const clusters = [
  { x: -4.16, y: 4.1, z: -.28, rx: 1.02, ry: .67, rz: .83 },
  { x: -3.58, y: 5.02, z: -.84, rx: .93, ry: .73, rz: .88 },
  { x: -2.53, y: 5.73, z: -.65, rx: 1.14, ry: .78, rz: .98 },
  { x: -1.24, y: 5.37, z: -.46, rx: 1.06, ry: .71, rz: .9 },
  { x: -.62, y: 4.45, z: .22, rx: .92, ry: .69, rz: .82 },
  { x: -2.93, y: 4.69, z: 1.13, rx: .99, ry: .7, rz: .84 },
  { x: -1.61, y: 4.58, z: 1.06, rx: .9, ry: .65, rz: .74 },
  { x: -4.27, y: 3.65, z: .56, rx: .75, ry: .58, rz: .68 },
  { x: -2.39, y: 6.19, z: -.41, rx: .79, ry: .48, rz: .7 },
];
const blossoms = [];
const spacing = .32;
for (const c of clusters) {
  for (let x = -c.rx; x <= c.rx; x += spacing) {
    for (let y = -c.ry; y <= c.ry; y += spacing) {
      for (let z = -c.rz; z <= c.rz; z += spacing) {
        const d = (x / c.rx) ** 2 + (y / c.ry) ** 2 + (z / c.rz) ** 2;
        if (d > .87 + (rand() - .5) * .47 || rand() < .045) continue;
        const size = between(.28, .39);
        const shade = y < -.2 && rand() > .5 ? 6 : Math.floor(rand() * blossomColors.length);
        blossoms.push({ x: c.x + x + between(-.055, .055), y: c.y + y + between(-.055, .055), z: c.z + z + between(-.055, .055), size, color: blossomColors[shade] });
      }
    }
  }
}
const flowerMesh = new THREE.InstancedMesh(boxGeometry, mat('#ffffff'), blossoms.length);
flowerMesh.castShadow = true;
flowerMesh.receiveShadow = true;
const dummy = new THREE.Object3D();
blossoms.forEach((b, i) => {
  dummy.position.set(b.x, b.y, b.z);
  dummy.scale.set(b.size, b.size * between(.8, 1.08), b.size);
  dummy.rotation.set(between(-.07, .07), between(-.14, .14), between(-.07, .07));
  dummy.updateMatrix();
  flowerMesh.setMatrixAt(i, dummy.matrix);
  flowerMesh.setColorAt(i, new THREE.Color(b.color));
});
flowerMesh.instanceMatrix.needsUpdate = true;
world.add(flowerMesh);

// Torii gate, including the overhanging upper lintel and its gold plaque.
const gate = new THREE.Group();
gate.position.set(2.1, 0, .75);
world.add(gate);
for (const x of [-1.04, 1.04]) {
  block(gate, redDark, x, .19, 0, .43, .38, .44);
  block(gate, red, x, 1.35, 0, .31, 2.45, .31);
  block(gate, gold, x, 2.18, 0, .34, .075, .35);
}
block(gate, redDark, 0, 1.89, 0, 2.6, .19, .29);
block(gate, redLight, 0, 2.62, 0, 3.05, .29, .51);
block(gate, redDark, 0, 2.79, 0, 3.36, .105, .59);
block(gate, redDark, -1.62, 2.7, 0, .22, .22, .58);
block(gate, redDark, 1.62, 2.7, 0, .22, .22, .58);
block(gate, gold, 0, 2.37, .27, .26, .34, .035);

// Tiny shrine beyond the gate.
const shrine = new THREE.Group();
shrine.position.set(2.12, 0, -2.26);
world.add(shrine);
block(shrine, stone[1], 0, .17, 0, 2.5, .34, 1.88);
block(shrine, wood, 0, .43, 0, 2.33, .18, 1.68);
block(shrine, cream, 0, 1.23, -.27, 1.86, 1.48, 1.02);
for (const x of [-.99, .99]) {
  block(shrine, red, x, 1.26, .57, .17, 1.75, .2);
  block(shrine, redDark, x, 1.25, -.83, .17, 1.66, .17);
}
block(shrine, red, 0, 1.98, .55, 2.3, .17, .22);
block(shrine, wood, 0, 1.12, .55, 1.25, 1.18, .10);
for (const x of [-.28, .28]) block(shrine, cream, x, 1.1, .62, .48, 1.02, .03);
block(shrine, gold, 0, 1.13, .66, .065, .12, .035);
const roofLeft = block(shrine, roof, -.61, 2.17, -.1, 1.55, .18, 2.19);
roofLeft.rotation.z = -.36;
const roofRight = block(shrine, roof, .61, 2.17, -.1, 1.55, .18, 2.19);
roofRight.rotation.z = .36;
block(shrine, roofEdge, 0, 2.47, -.1, .25, .15, 2.35);
for (const x of [-1.27, 1.27]) block(shrine, roofEdge, x, 1.92, -.1, .13, .16, 2.38);
block(shrine, stone[2], 0, .08, 1.2, 1.33, .18, .48);

// The stone path leads in from the near edge of the island.
for (let i = 0; i < 6; i++) {
  const z = 3.7 - i * .57;
  block(world, stone[i % stone.length], 2.05 + Math.sin(i * 1.8) * .12, .08, z, .72 + rand() * .14, .16, .42 + rand() * .09);
}

function lantern(x, z, size = 1) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.scale.setScalar(size);
  world.add(group);
  block(group, stone[2], 0, .09, 0, .58, .18, .58);
  block(group, stone[0], 0, .39, 0, .23, .53, .23);
  block(group, stone[2], 0, .7, 0, .5, .12, .5);
  block(group, stone[1], 0, .99, 0, .49, .48, .49);
  block(group, mat('#e4c99d'), 0, 1, .253, .22, .28, .017, false);
  block(group, stone[2], 0, 1.25, 0, .73, .15, .73);
  block(group, stone[0], 0, 1.36, 0, .44, .10, .44);
  block(group, stone[2], 0, 1.46, 0, .19, .15, .19);
}
lantern(.1, 2.36, .82);
lantern(3.73, 1.85, .71);

// Sparse garden detail keeps the miniature readable from a distance.
const foliage = [mat('#4e714d'), mat('#638455'), mat('#91a471')];
for (let i = 0; i < 72; i++) {
  const x = between(-4.7, 4.7), z = between(-3.6, 3.6);
  if ((x / 5.2) ** 2 + (z / 4.25) ** 2 > .83 || (x + 2.6) ** 2 + (z + .3) ** 2 < 1.1 || (x - 2.1) ** 2 + (z - 1) ** 2 < 2.2 || (x + 2.25) ** 2 + (z - 2.35) ** 2 < 2) continue;
  const height = between(.11, .32);
  block(world, foliage[Math.floor(rand() * foliage.length)], x, height / 2, z, between(.1, .2), height, between(.1, .2));
  if (rand() > .68) block(world, mat(rand() > .5 ? '#ecc4a9' : '#e4a9a5'), x, height + .045, z, .13, .10, .13, false);
}

const petals = [];
const petalMesh = new THREE.InstancedMesh(boxGeometry, mat('#f6d5cf', .85), 55);
petalMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
petalMesh.frustumCulled = false;
world.add(petalMesh);
for (let i = 0; i < 55; i++) petals.push({ x: between(-5, .9), y: between(.25, 6), z: between(-2.3, 3.7), speed: between(.12, .35), phase: between(0, 7), size: between(.065, .13) });

function updatePetals(time) {
  petals.forEach((p, i) => {
    const fall = (time * p.speed + p.phase) % 6.2;
    dummy.position.set(p.x + Math.sin(time * .75 + p.phase) * .23 + fall * .12, 6.1 - fall, p.z + Math.cos(time * .5 + p.phase) * .17);
    dummy.rotation.set(time * .8 + p.phase, time * .5 + p.phase, time * .4);
    dummy.scale.set(p.size, .025, p.size * 1.4);
    dummy.updateMatrix();
    petalMesh.setMatrixAt(i, dummy.matrix);
  });
  petalMesh.instanceMatrix.needsUpdate = true;
}

function resize() {
  const width = panel.clientWidth, height = panel.clientHeight;
  if (!width || !height) return;
  const aspect = width / height;
  const vertical = Math.max(aspect < 1.1 ? 12.8 : 11.9, 12.5 / aspect);
  camera.left = -vertical * aspect / 2;
  camera.right = vertical * aspect / 2;
  camera.top = vertical / 2;
  camera.bottom = -vertical / 2;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height, false);
}
new ResizeObserver(resize).observe(panel);
resize();

let rotating = !reducedMotion.matches;
let evening = false;
let dragging = false;
let previousX = 0;
let lastTime = 0;
let elapsed = 0;
let currentAngle = -.17;
let targetAngle = -.17;

function setButton(button, pressed) {
  button.setAttribute('aria-pressed', String(pressed));
  button.querySelector('.control-state').textContent = pressed ? 'ON' : 'OFF';
}
setButton(rotateButton, rotating);
rotateButton.disabled = reducedMotion.matches;
reducedMotion.addEventListener('change', () => {
  rotateButton.disabled = reducedMotion.matches;
  if (reducedMotion.matches) {
    rotating = false;
    setButton(rotateButton, false);
  }
});
rotateButton.addEventListener('click', () => { rotating = !rotating; setButton(rotateButton, rotating); });
lightButton.addEventListener('click', () => {
  evening = !evening;
  page.classList.toggle('evening', evening);
  setButton(lightButton, evening);
});
panel.addEventListener('pointerdown', event => {
  dragging = true;
  previousX = event.clientX;
  panel.setPointerCapture(event.pointerId);
});
panel.addEventListener('pointermove', event => {
  if (!dragging) return;
  targetAngle += (event.clientX - previousX) * .008;
  previousX = event.clientX;
});
panel.addEventListener('pointerup', () => { dragging = false; });
panel.addEventListener('pointercancel', () => { dragging = false; });
panel.addEventListener('keydown', event => {
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
  event.preventDefault();
  targetAngle += event.key === 'ArrowLeft' ? -.2 : .2;
});

function animate(now) {
  const dt = Math.min((now - (lastTime || now)) / 1000, .05);
  lastTime = now;
  if (!reducedMotion.matches) elapsed += dt;
  if (rotating && !dragging && !reducedMotion.matches) targetAngle += dt * .09;
  currentAngle += (targetAngle - currentAngle) * Math.min(1, dt * 7);
  world.rotation.y = currentAngle;
  updatePetals(elapsed);
  const desiredExposure = evening ? .88 : 1.22;
  renderer.toneMappingExposure += (desiredExposure - renderer.toneMappingExposure) * Math.min(1, dt * 2);
  sunlight.intensity += ((evening ? 1.4 : 2.65) - sunlight.intensity) * Math.min(1, dt * 2);
  sunlight.color.lerp(new THREE.Color(evening ? '#e9a681' : '#ffefd9'), Math.min(1, dt * 2));
  ambient.intensity += ((evening ? 1.15 : 1.65) - ambient.intensity) * Math.min(1, dt * 2);
  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}
requestAnimationFrame(animate);
