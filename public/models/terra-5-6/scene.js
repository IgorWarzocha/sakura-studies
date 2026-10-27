import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.161.0/build/three.module.js';
import { OrbitControls } from 'https://cdn.jsdelivr.net/npm/three@0.161.0/examples/jsm/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'https://cdn.jsdelivr.net/npm/three@0.161.0/examples/jsm/geometries/RoundedBoxGeometry.js';

const canvas = document.querySelector('.webgl');
const scene = new THREE.Scene();
scene.background = new THREE.Color('#f7eee6');
scene.fog = new THREE.Fog('#f7eee6', 23, 44);

const camera = new THREE.PerspectiveCamera(34, innerWidth / innerHeight, .1, 100);
camera.position.set(13.5, 10.5, 16.5);

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.18;

const controls = new OrbitControls(camera, canvas);
controls.target.set(0, 2.1, 0);
controls.enableDamping = true;
controls.dampingFactor = .055;
controls.minDistance = 11;
controls.maxDistance = 27;
controls.maxPolarAngle = Math.PI * .47;
controls.minPolarAngle = Math.PI * .22;
controls.autoRotate = true;
controls.autoRotateSpeed = .32;

const hemi = new THREE.HemisphereLight('#fff5ee', '#53605d', 2.35);
scene.add(hemi);
const sun = new THREE.DirectionalLight('#fff0d6', 3.1);
sun.position.set(-10, 15, 8);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -13;
sun.shadow.camera.right = 13;
sun.shadow.camera.top = 13;
sun.shadow.camera.bottom = -13;
sun.shadow.bias = -.0005;
scene.add(sun);
const rim = new THREE.DirectionalLight('#eab6bd', 1.4);
rim.position.set(11, 8, -10);
scene.add(rim);

const mat = (color, roughness = .82, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness, flatShading: true });
const earth = mat('#806355');
const soil = mat('#6b5041');
const moss = mat('#7b9271');
const mossDark = mat('#596b58');
const water = new THREE.MeshPhysicalMaterial({ color: '#7fb8bd', roughness: .2, metalness: .05, transmission: .05, transparent: true, opacity: .84, flatShading: true });
const bark = mat('#4d3028');
const barkLight = mat('#75493a');
const stone = mat('#8a8981');
const stoneDark = mat('#62665f');
const vermilion = mat('#b84d43');
const roof = mat('#33454a');
const gold = mat('#e4b65e', .48, .28);
const paper = new THREE.MeshStandardMaterial({ color: '#ffd9aa', emissive: '#be7148', emissiveIntensity: .28, roughness: .82, flatShading: true });
const bamboo = mat('#587451');
const bambooLight = mat('#8fa46f');
const pink = [mat('#ee9db0'), mat('#f5b9c6'), mat('#fad3d8'), mat('#dc748c')];

function mesh(geometry, material, x = 0, y = 0, z = 0, scale = 1) {
  const item = new THREE.Mesh(geometry, material);
  item.position.set(x, y, z);
  item.scale.setScalar(scale);
  item.castShadow = true;
  item.receiveShadow = true;
  scene.add(item);
  return item;
}

function group() { const item = new THREE.Group(); scene.add(item); return item; }
function box(parent, size, material, position, bevel = 0) {
  const geometry = bevel ? new RoundedBoxGeometry(...size, 3, bevel) : new THREE.BoxGeometry(...size);
  const item = new THREE.Mesh(geometry, material);
  item.position.set(...position);
  item.castShadow = item.receiveShadow = true;
  parent.add(item);
  return item;
}

// Layered earthen island
const island = group();
const top = new THREE.CylinderGeometry(7.2, 7.8, .48, 8);
mesh(top, earth, 0, -.12, 0).rotation.y = Math.PI / 8;
const grassTop = mesh(new THREE.CylinderGeometry(6.98, 7.22, .1, 8), moss, 0, .17, 0);
grassTop.rotation.y = Math.PI / 8;
const lower = mesh(new THREE.CylinderGeometry(7.8, 8.25, .88, 8), soil, 0, -.77, 0);
lower.rotation.y = Math.PI / 8;

// Pond cut-in illusion, sitting on the island surface
const pond = mesh(new THREE.CylinderGeometry(2.85, 2.85, .075, 48), water, 2.25, .255, 1.85);
pond.scale.z = .62;
pond.rotation.y = -.15;
const pondEdge = new THREE.TorusGeometry(2.92, .09, 6, 48);
const pondRing = mesh(pondEdge, stoneDark, 2.25, .31, 1.85);
pondRing.scale.z = .62;
pondRing.rotation.x = Math.PI / 2;
pondRing.rotation.z = -.15;

// A small vermilion bridge makes the pond a destination rather than a prop.
const bridge = group(); bridge.position.set(2.24, .4, 1.84); bridge.rotation.y = -.15;
for (let i = 0; i < 9; i++) {
  const x = -1.8 + i * .45;
  const plank = box(bridge, [.43, .13, .72], vermilion, [x, .28 + Math.sin((i / 8) * Math.PI) * .34, 0], .035);
  plank.rotation.y = (i - 4) * .026;
}
for (const side of [-.43, .43]) {
  for (const x of [-1.73, 0, 1.73]) {
    const post = box(bridge, [.11, .75, .11], vermilion, [x, .62 + Math.sin(((x + 1.8) / 3.6) * Math.PI) * .34, side], .025);
    post.rotation.z = -Math.cos(((x + 1.8) / 3.6) * Math.PI) * .12;
  }
  const rail = box(bridge, [3.65, .1, .09], vermilion, [0, 1.12, side], .025);
  rail.rotation.z = -.02;
}

// stepping stones
for (const [x, z, s, r] of [[.15, 1.3, .42, .4], [.8, 1.42, .34, -.3], [1.42, 1.55, .44, .2], [2.0, 1.75, .35, -.45]]) {
  const rock = mesh(new THREE.DodecahedronGeometry(s, 0), stone, x, .42, z);
  rock.scale.y = .22; rock.rotation.y = r;
}

// Ground accents: rocks, moss, grass clumps
const grassBlade = new THREE.ConeGeometry(.07, .44, 4);
for (let i = 0; i < 68; i++) {
  const a = i * 2.399 + .3;
  const r = 2.4 + ((i * 13) % 32) / 10;
  const x = Math.cos(a) * r, z = Math.sin(a) * r;
  if ((x - 2.25) ** 2 + (z - 1.85) ** 2 < 8) continue;
  const blade = mesh(grassBlade, i % 3 ? mossDark : moss, x, .47, z, .8 + (i % 4) * .14);
  blade.rotation.z = Math.sin(i * 4) * .3;
}
for (const [x, z, s] of [[-5.3, 1.5, .58],[-4.8, 1.8,.34],[-1.8,-4.8,.46],[4.3,-3.9,.48],[5.5,.3,.27],[-2.5,4.75,.33]]) {
  const rock = mesh(new THREE.DodecahedronGeometry(s, 0), stone, x, .45, z);
  rock.scale.y = .65; rock.rotation.y = x * z;
}

// Sakura tree: segmented trunk and a physical branching skeleton
const tree = group();
tree.position.set(-.65, .37, -.3);
function branch(points, width, material) {
  for (let i = 0; i < points.length - 1; i++) {
    const a = new THREE.Vector3(...points[i]), b = new THREE.Vector3(...points[i + 1]);
    const segment = new THREE.Mesh(new THREE.CylinderGeometry(width * .72, width, a.distanceTo(b), 6), material);
    segment.position.copy(a).add(b).multiplyScalar(.5);
    segment.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
    segment.castShadow = true; segment.receiveShadow = true;
    tree.add(segment);
  }
}
branch([[0,0,0],[-.12,1.5,.1],[.12,2.95,-.1],[-.18,4.35,.08]], .48, bark);
branch([[.05,1.15,0],[1.2,2.15,.15],[2.02,2.9,-.1],[2.92,3.52,.15]], .28, barkLight);
branch([[.0,1.75,.05],[-1.1,2.63,.25],[-2.1,3.12,-.05],[-3.0,3.67,.2]], .27, bark);
branch([[.04,2.45,0],[.85,3.52,.08],[1.38,4.22,-.22],[2.1,4.84,.14]], .22, bark);
branch([[-.1,2.78,0],[-.92,3.72,.15],[-1.76,4.48,-.18],[-2.7,4.86,.05]], .22, barkLight);
branch([[-.18,3.75,.05],[.46,4.75,.15],[.3,5.55,-.1]], .19, bark);
branch([[-1.1,2.62,.25],[-1.15,3.45,1.05],[-1.8,4.1,1.5]], .15, bark);
branch([[1.15,2.12,.15],[1.35,2.95,.96],[2.15,3.38,1.3]], .14, bark);

const petalGeo = new RoundedBoxGeometry(.24, .18, .22, 3, .045);
const blossomCenters = [
  [-3.0,3.75,.2,1.25],[-2.1,3.18,-.05,1.22],[-2.7,4.9,.05,1.28],[-1.7,4.5,-.18,1.36],[-1.15,3.6,1.05,1.1],
  [-.4,4.75,.1,1.5],[.3,5.5,-.1,1.28],[.85,3.55,.05,1.38],[1.55,4.25,-.2,1.3],[2.1,4.85,.14,1.32],
  [2.05,2.95,-.1,1.13],[2.92,3.52,.15,1.13],[1.35,2.95,.96,1.12],[2.15,3.4,1.3,1.08]
];
for (let c = 0; c < blossomCenters.length; c++) {
  const [cx, cy, cz, radius] = blossomCenters[c];
  for (let i = 0; i < 48; i++) {
    const phi = Math.acos(1 - 2 * ((i + .5) / 48));
    const theta = Math.PI * (1 + Math.sqrt(5)) * i + c;
    const jitter = .5 + ((i * 17 + c * 7) % 10) / 31;
    const petal = new THREE.Mesh(petalGeo, pink[(i + c) % pink.length]);
    petal.position.set(cx + Math.cos(theta) * Math.sin(phi) * radius * jitter, cy + Math.cos(phi) * radius * .66 * jitter, cz + Math.sin(theta) * Math.sin(phi) * radius * jitter);
    petal.scale.set(.8 + (i % 3) * .11, .84 + (i % 4) * .045, .8 + (i % 2) * .1);
    petal.rotation.set(i * 1.7, theta, i * .63);
    petal.castShadow = true;
    tree.add(petal);
  }
}

// The visible outer layer gets five-petal blooms; this keeps the tree readable at a distance.
const flowerPetal = new RoundedBoxGeometry(.13, .07, .1, 2, .025);
const flowerCenter = new THREE.SphereGeometry(.04, 8, 8);
for (let c = 0; c < blossomCenters.length; c++) {
  const [cx, cy, cz, radius] = blossomCenters[c];
  for (let i = 0; i < 6; i++) {
    const theta = i * 2.4 + c * .8;
    const phi = .62 + ((i * 7) % 9) * .24;
    const bloom = new THREE.Group();
    bloom.position.set(cx + Math.cos(theta) * Math.sin(phi) * radius * .92, cy + Math.cos(phi) * radius * .61, cz + Math.sin(theta) * Math.sin(phi) * radius * .92);
    bloom.rotation.set(theta * .32, theta, phi);
    for (let p = 0; p < 5; p++) {
      const petal = new THREE.Mesh(flowerPetal, pink[(p + c + i) % pink.length]);
      petal.position.set(Math.cos(p * Math.PI * .4) * .105, 0, Math.sin(p * Math.PI * .4) * .105);
      petal.rotation.y = -p * Math.PI * .4;
      petal.castShadow = true;
      bloom.add(petal);
    }
    const center = new THREE.Mesh(flowerCenter, gold);
    center.scale.setScalar(.55); bloom.add(center); tree.add(bloom);
  }
}

// Torii gate behind the tree
const torii = group(); torii.position.set(-4.55, .42, -3.35); torii.rotation.y = .42;
box(torii, [.3, 3.2, .3], vermilion, [-1.05, 1.6, 0]);
box(torii, [.3, 3.2, .3], vermilion, [1.05, 1.6, 0]);
box(torii, [2.8, .28, .48], vermilion, [0, 3.14, 0]);
box(torii, [3.35, .34, .66], vermilion, [0, 3.58, 0]);
box(torii, [.65, .25, .58], gold, [0, 3.18, 0]);

// A quiet bamboo screen gives the gate depth without competing with the sakura.
const bambooGrove = group(); bambooGrove.position.set(-4.9, .4, -1.45);
for (let i = 0; i < 11; i++) {
  const stalk = new THREE.Mesh(new THREE.CylinderGeometry(.065, .08, 2.2 + (i % 4) * .28, 7), i % 3 ? bamboo : bambooLight);
  const x = (i % 4) * .38 + (i % 2) * .14, z = Math.floor(i / 4) * .34;
  stalk.position.set(x, 1.45 + (i % 4) * .12, z); stalk.rotation.z = (i % 3 - 1) * .06; stalk.castShadow = true; bambooGrove.add(stalk);
  for (let node = 0; node < 3; node++) {
    const joint = new THREE.Mesh(new THREE.CylinderGeometry(.09, .09, .05, 7), bambooLight);
    joint.position.set(x, .74 + node * .66 + (i % 4) * .12, z); bambooGrove.add(joint);
  }
  if (i % 2 === 0) {
    const leaf = new THREE.Mesh(new THREE.ConeGeometry(.13, .6, 4), bambooLight);
    leaf.position.set(x + .2, 2.45 + (i % 3) * .2, z); leaf.rotation.z = -.7; leaf.rotation.y = i; leaf.castShadow = true; bambooGrove.add(leaf);
  }
}

// Stone lantern
const lantern = group(); lantern.position.set(4.25, .42, -1.75); lantern.rotation.y = -.35;
function cylinder(parent, radiusTop, radiusBottom, height, material, y, sides = 6) {
  const item = new THREE.Mesh(new THREE.CylinderGeometry(radiusTop, radiusBottom, height, sides), material);
  item.position.y = y; item.castShadow = item.receiveShadow = true; parent.add(item); return item;
}
cylinder(lantern, .58, .74, .2, stoneDark, .12);
cylinder(lantern, .22, .28, 1.02, stone, .7);
cylinder(lantern, .62, .48, .42, stone, 1.38);
cylinder(lantern, .81, .52, .18, stoneDark, 1.7);
const lanternLight = new THREE.PointLight('#ffbc70', 2.4, 6, 2);
lanternLight.position.set(4.25, 1.72, -1.75); scene.add(lanternLight);

// Small shrine on distant bank
const shrine = group(); shrine.position.set(3.75, .42, -4.1); shrine.rotation.y = -.48;
box(shrine, [2.2, .22, 1.55], bark, [0, .72, 0]);
box(shrine, [1.76, 1.24, 1.2], vermilion, [0, 1.38, 0]);
box(shrine, [.22, 1.28, .18], barkLight, [-.62, 1.35, .67]);
box(shrine, [.22, 1.28, .18], barkLight, [.62, 1.35, .67]);
for (const x of [-.33, .33]) {
  box(shrine, [.08, .78, .04], barkLight, [x, 1.37, .63]);
  const shoji = box(shrine, [.49, .68, .04], paper, [x, 1.37, .605], .012);
  shoji.castShadow = false;
}
const roofGeo = new THREE.ConeGeometry(1.75, .72, 4);
const shrineRoof = new THREE.Mesh(roofGeo, roof); shrineRoof.position.set(0, 2.35, 0); shrineRoof.rotation.y = Math.PI / 4; shrineRoof.castShadow = true; shrine.add(shrineRoof);
const finial = new THREE.Mesh(new THREE.SphereGeometry(.12, 8, 8), gold); finial.position.y = 2.75; shrine.add(finial);
for (const x of [-.78, .78]) {
  const lamp = new THREE.Mesh(new THREE.CylinderGeometry(.12, .12, .32, 8), paper);
  lamp.position.set(x, 1.78, .78); lamp.castShadow = true; shrine.add(lamp);
}

// Koi and drifting petals bring the pond alive
for (let i = 0; i < 5; i++) {
  const angle = i * 1.25;
  const koi = new THREE.Mesh(new THREE.CapsuleGeometry(.075, .34, 4, 8), i % 2 ? gold : vermilion);
  koi.position.set(2.3 + Math.cos(angle) * (1 + i * .16), .35, 1.85 + Math.sin(angle) * (.55 + i * .07));
  koi.rotation.set(Math.PI / 2, 0, -angle + .2); koi.castShadow = true; scene.add(koi);
}
const driftingPetals = [];
for (let i = 0; i < 38; i++) {
  const petal = new THREE.Mesh(new THREE.OctahedronGeometry(.06 + (i % 3) * .018, 0), pink[i % 3]);
  petal.position.set(((i * 37) % 100) / 10 - 5, 1.1 + ((i * 19) % 100) / 40, ((i * 53) % 100) / 12 - 4);
  petal.rotation.set(i, i * .72, i * .2); petal.castShadow = true; scene.add(petal); driftingPetals.push({ petal, phase: i * .61 });
}

const clock = new THREE.Clock();
function render() {
  const time = clock.getElapsedTime();
  for (const { petal, phase } of driftingPetals) {
    petal.position.y += Math.sin(time * .8 + phase) * .002;
    petal.position.x += Math.cos(time * .37 + phase) * .0012;
    petal.rotation.x += .008; petal.rotation.y += .006;
  }
  controls.update();
  renderer.render(scene, camera);
  requestAnimationFrame(render);
}
render();

function resetView() { camera.position.set(13.5, 10.5, 16.5); controls.target.set(0, 2.1, 0); controls.update(); }
document.querySelector('#reset-view').addEventListener('click', resetView);

let audioContext;
let ambient;
document.querySelector('#sound-toggle').addEventListener('click', async (event) => {
  const button = event.currentTarget;
  if (!audioContext) audioContext = new AudioContext();
  if (audioContext.state === 'suspended') await audioContext.resume();
  if (ambient) {
    ambient.stop(); ambient = null; button.setAttribute('aria-pressed', 'false'); document.querySelector('#sound-label').textContent = 'Ambient off'; return;
  }
  ambient = audioContext.createOscillator();
  const gain = audioContext.createGain();
  ambient.type = 'sine'; ambient.frequency.value = 184.5; gain.gain.value = .012;
  ambient.connect(gain).connect(audioContext.destination); ambient.start();
  button.setAttribute('aria-pressed', 'true'); document.querySelector('#sound-label').textContent = 'Ambient on';
});

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight); renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
});
