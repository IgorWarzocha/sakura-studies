import * as THREE from 'three';
import { createTerrain } from './terrain.js';
import { createVegetation } from './vegetation.js';
import { createLandmarks } from './landmarks.js';
import { createAtmosphere } from './atmosphere.js';
import { createExplorer } from './explorer.js';
import { createMinimap } from './minimap.js';
import { createAmbience } from './ambience.js';
import { heightAt, riverX, places } from './geography.js';

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const loading = document.querySelector('#loading');
const toastElement = document.querySelector('#toast');
let toastTimer;
function announce(message) {
  toastElement.textContent = message; toastElement.classList.add('visible');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => toastElement.classList.remove('visible'), 3500);
}

const scene = new THREE.Scene();
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.shadowMap.autoUpdate = false;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.03;
const canvas = renderer.domElement;
canvas.tabIndex = 0;
canvas.setAttribute('aria-label', 'Sakura Valley. WASD to walk, drag to look, Q and E to turn.');
document.querySelector('#world').appendChild(canvas);
const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, .08, 420);
const atmosphere = createAtmosphere(scene, renderer);
const terrain = createTerrain(scene);
const vegetation = createVegetation(scene);
const landmarks = createLandmarks(scene, { heightAt, riverX });
const explorer = createExplorer(camera, canvas, [...vegetation.obstacles, ...landmarks.colliders], announce);
const minimap = createMinimap(document.querySelector('#minimap'), vegetation.trees);
const ambience = createAmbience();
renderer.shadowMap.needsUpdate = true;

let evening = false, time = 0, lastMap = 0, activePlace = 'overlook';
const clock = new THREE.Clock();
const compass = document.querySelector('#bearing');
const altitude = document.querySelector('#altitude');
const petalsButton = document.querySelector('#petals');
vegetation.petals.visible = !reduced.matches;
petalsButton.setAttribute('aria-pressed', String(vegetation.petals.visible));
petalsButton.classList.toggle('active', vegetation.petals.visible);

function showLocation(place) {
  if (activePlace === place.id) return;
  activePlace = place.id;
  document.querySelector('#location-name').textContent = place.name;
  document.querySelector('#location-jp').textContent = place.japanese;
  document.querySelectorAll('[data-place]').forEach(button => button.setAttribute('aria-current', String(button.dataset.place === place.id)));
}

function frame() {
  const elapsed = clock.getDelta(), delta = Math.min(elapsed, .05);
  if (document.hidden) return;
  explorer.update(delta);
  if (!reduced.matches) time += delta;
  terrain.update(time);
  vegetation.update(time, delta, !reduced.matches);
  atmosphere.update(elapsed, reduced.matches);
  if (performance.now() - lastMap > 180) {
    lastMap = performance.now();
    minimap.update(camera.position, explorer.heading);
    const directions = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
    const direction = Math.round(explorer.heading / 45) % 8;
    compass.textContent = directions[direction];
    const compassLabels = compass.parentElement.querySelectorAll('span');
    compassLabels[0].textContent = directions[(direction + 7) % 8];
    compassLabels[2].textContent = directions[(direction + 1) % 8];
    compass.title = `${Math.round(explorer.heading)}°`;
    altitude.textContent = `${Math.round(camera.position.y)} m`;
    const nearby = places.slice(1).map(place => ({ place, distance: Math.hypot(place.x - camera.position.x, place.z - camera.position.z) })).filter(item => item.distance < (item.place.id === 'shrine' ? 14 : 8)).sort((a, b) => a.distance - b.distance);
    showLocation(nearby[0]?.place ?? places[0]);
  }
  renderer.render(scene, camera);
}
renderer.setAnimationLoop(frame);
renderer.render(scene, camera);
loading.classList.add('ready');
setTimeout(() => loading.remove(), 800);

window.addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight);
  updateMode();
});

function updateMode() {
  for (const id of ['walk', 'fly']) {
    document.getElementById(id).classList.toggle('selected', explorer.mode === id);
    document.getElementById(id).setAttribute('aria-pressed', String(explorer.mode === id));
  }
  document.querySelector('#flight-touch').hidden = explorer.mode !== 'fly' || innerWidth > 700;
  document.querySelector('#mode-hint').textContent = explorer.mode === 'fly' ? 'Above the blossoms. Space to rise, C to descend.' : 'Wander at your own pace.';
}
for (const id of ['walk', 'fly']) document.getElementById(id).onclick = () => { explorer.setMode(id); updateMode(); canvas.focus({ preventScroll: true }); };

let travelTimer;
function visit(place) {
  const shade = document.querySelector('#travel-shade');
  clearTimeout(travelTimer);
  if (document.pointerLockElement) document.exitPointerLock();
  shade.classList.add('visible');
  travelTimer = setTimeout(() => {
    explorer.travel(place);
    showLocation(place);
    shade.classList.remove('visible');
    canvas.focus({ preventScroll: true });
    announce(place.name);
  }, reduced.matches ? 0 : 200);
}
document.querySelectorAll('[data-place]').forEach(button => { button.onclick = () => visit(places.find(place => place.id === button.dataset.place)); });
document.querySelector('#home').onclick = () => visit(places[0]);

document.querySelector('#time').onclick = () => {
  evening = !evening;
  atmosphere.setNight(evening); landmarks.setNight(evening);
  document.body.classList.toggle('night', evening);
  const button = document.querySelector('#time');
  button.setAttribute('aria-pressed', String(evening));
  button.setAttribute('aria-label', evening ? 'Switch to daybreak' : 'Switch to evening');
  button.querySelector('span').textContent = evening ? 'Evening' : 'Daybreak';
  button.querySelector('use').setAttribute('href', evening ? '#i-moon' : '#i-sun');
};
petalsButton.onclick = () => {
  vegetation.petals.visible = !vegetation.petals.visible;
  petalsButton.classList.toggle('active', vegetation.petals.visible);
  petalsButton.setAttribute('aria-pressed', String(vegetation.petals.visible));
};
document.querySelector('#sound').onclick = async () => {
  const button = document.querySelector('#sound'); button.disabled = true;
  try {
    const enabled = await ambience.toggle();
    button.setAttribute('aria-pressed', String(enabled)); button.classList.toggle('active', enabled);
    announce(enabled ? 'The river, a breeze, a distant wind chime.' : 'Sound off.');
  } catch (error) { console.error(error); announce('Audio is unavailable in this browser.'); }
  finally { button.disabled = false; }
};
document.querySelector('#capture').onclick = () => {
  renderer.render(scene, camera);
  canvas.toBlob(blob => {
    if (!blob) return announce('The image could not be saved. Try again.');
    const url = URL.createObjectURL(blob), link = document.createElement('a');
    link.href = url; link.download = `sakura-valley-${evening ? 'evening' : 'daybreak'}.png`; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    announce('A moment from the valley, saved.');
  }, 'image/png');
};
const dialog = document.querySelector('#help-dialog');
document.querySelector('#help').onclick = () => { if (document.pointerLockElement) document.exitPointerLock(); dialog.showModal(); };
document.querySelector('#close-help').onclick = () => dialog.close();
dialog.addEventListener('click', event => {
  if (event.target !== dialog) return;
  const rect = dialog.getBoundingClientRect();
  if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
});
