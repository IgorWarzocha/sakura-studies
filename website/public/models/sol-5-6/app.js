import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { GTAOPass } from "three/addons/postprocessing/GTAOPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { createGarden } from "./garden.js";

const canvas = document.querySelector("#scene");
const loader = document.querySelector("#loader");
const orbitButton = document.querySelector("#orbit-toggle");
const resetButton = document.querySelector("#reset-view");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-8, 8, 8, -8, 0.1, 100);
const homePosition = new THREE.Vector3(15.5, 12.5, 18.5);
const homeTarget = new THREE.Vector3(0.3, 3.05, 0.1);
camera.position.copy(homePosition);

const controls = new OrbitControls(camera, canvas);
controls.target.copy(homeTarget);
controls.enableDamping = true;
controls.dampingFactor = 0.055;
controls.enablePan = false;
controls.minZoom = 0.74;
controls.maxZoom = 1.55;
controls.minPolarAngle = Math.PI * 0.2;
controls.maxPolarAngle = Math.PI * 0.48;
controls.autoRotate = !reducedMotion.matches;
controls.autoRotateSpeed = 0.34;
controls.saveState();

const hemisphere = new THREE.HemisphereLight(0xfff5e8, 0x405445, 2.1);
scene.add(hemisphere);

const sunlight = new THREE.DirectionalLight(0xffe7d0, 4.2);
sunlight.position.set(-7, 15, 11);
sunlight.castShadow = true;
sunlight.shadow.mapSize.set(2048, 2048);
sunlight.shadow.camera.left = -11;
sunlight.shadow.camera.right = 11;
sunlight.shadow.camera.top = 13;
sunlight.shadow.camera.bottom = -9;
sunlight.shadow.camera.near = 1;
sunlight.shadow.camera.far = 42;
sunlight.shadow.bias = -0.0007;
scene.add(sunlight);

const rimLight = new THREE.DirectionalLight(0xffaab7, 1.0);
rimLight.position.set(10, 8, -10);
scene.add(rimLight);

const garden = createGarden();
scene.add(garden.object);

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const ambientOcclusion = new GTAOPass(
  scene,
  camera,
  window.innerWidth,
  window.innerHeight,
  undefined,
  { radius: 0.95, distanceExponent: 1.2, thickness: 1.1, distanceFallOff: 0.8, scale: 1, samples: 8 },
);
ambientOcclusion.blendIntensity = 0.72;
composer.addPass(ambientOcclusion);
composer.addPass(new OutputPass());

function resize() {
  const width = window.innerWidth;
  const height = window.innerHeight;
  const aspect = width / height;
  const verticalSize = aspect < 1 ? 15.5 / aspect : 14.2;
  camera.left = (-verticalSize * aspect) / 2;
  camera.right = (verticalSize * aspect) / 2;
  camera.top = verticalSize / 2;
  camera.bottom = -verticalSize / 2;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height, false);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  composer.setSize(width, height);
  ambientOcclusion.enabled = width > 680;
}

let autoOrbit = !reducedMotion.matches;
function setOrbit(active) {
  autoOrbit = active;
  controls.autoRotate = active;
  orbitButton.classList.toggle("is-active", active);
  orbitButton.setAttribute("aria-pressed", String(active));
}

orbitButton.addEventListener("click", () => setOrbit(!autoOrbit));
resetButton.addEventListener("click", () => {
  camera.position.copy(homePosition);
  camera.zoom = 1;
  controls.target.copy(homeTarget);
  camera.updateProjectionMatrix();
  controls.update();
});

canvas.addEventListener("pointerdown", () => {
  if (autoOrbit) setOrbit(false);
});

reducedMotion.addEventListener("change", ({ matches }) => {
  if (matches) setOrbit(false);
});

window.addEventListener("resize", resize);
resize();

const clock = new THREE.Clock();
let shown = false;

function render() {
  const elapsed = clock.getElapsedTime();
  controls.update();
  garden.update(elapsed, !reducedMotion.matches);
  composer.render();

  if (!shown) {
    shown = true;
    requestAnimationFrame(() => loader.classList.add("is-hidden"));
  }
  requestAnimationFrame(render);
}

render();
