import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.1/build/three.module.js';
import { createWorld } from './world.js';
import { pathX } from './terrain.js';

const canvas = document.querySelector('#landscape');
const experience = document.querySelector('#experience');
const intro = document.querySelector('.intro');
const beginButton = document.querySelector('#begin-button');
const resetButton = document.querySelector('#reset-button');
const duskButton = document.querySelector('#dusk-button');
const waypointButtons = [...document.querySelectorAll('.waypoint')];
const placeName = document.querySelector('#place-name');
const placeNumber = document.querySelector('#place-number');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
} catch {
  document.querySelector('#scene-error').hidden = false;
  throw new Error('WebGL is unavailable');
}
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.8));
renderer.setSize(innerWidth, innerHeight, false);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.2;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(67, innerWidth / innerHeight, .1, 650);
const world = createWorld(scene);
const places = {
  grove: { x: pathX(23), z: 23, yaw: -.12, pitch: -.045, number: '01', name: 'The grove' },
  bridge: { x: pathX(-11), z: -11, yaw: -.12, pitch: -.045, number: '02', name: 'The river crossing' },
  shrine: { x: pathX(-32), z: -32, yaw: .07, pitch: -.03, number: '03', name: 'The shrine approach' },
};

const position = new THREE.Vector3();
let yaw = 0, pitch = 0, verticalVelocity = 0;
let dragging = false, lastX = 0, lastY = 0;
let lastFrame = 0, elapsed = 0, travelled = 0;
let dusk = false;
const keys = new Set();
const held = new Set();
const look = new THREE.Vector3();

function setExploring(value) {
  experience.classList.toggle('exploring', value);
  intro.inert = value;
}

function visit(name, reveal = true, focus = true) {
  const place = places[name];
  position.set(place.x, world.walkHeight(place.x, place.z) + 2.15, place.z);
  yaw = place.yaw;
  pitch = place.pitch - (reveal && matchMedia('(max-width:700px)').matches ? .13 : 0);
  verticalVelocity = 0;
  if (reveal) setExploring(true);
  updatePlace();
  if (focus) canvas.focus({ preventScroll: true });
}

function currentPlace() {
  return position.z > -9 ? 'grove' : position.z > -30 ? 'bridge' : 'shrine';
}

function updatePlace() {
  const name = currentPlace();
  const place = places[name];
  if (placeName.textContent !== place.name) {
    placeName.textContent = place.name;
    placeNumber.textContent = place.number;
  }
  waypointButtons.forEach(button => {
    const active = button.dataset.place === name;
    button.classList.toggle('active', active);
    if (active) button.setAttribute('aria-current', 'location');
    else button.removeAttribute('aria-current');
  });
}

visit('grove', false, false);
beginButton.addEventListener('click', () => {
  setExploring(true);
  if (matchMedia('(max-width:700px)').matches) pitch -= .13;
  canvas.focus({ preventScroll: true });
});
resetButton.addEventListener('click', () => {
  keys.clear();
  held.clear();
  setExploring(false);
  visit('grove', false, false);
  beginButton.focus({ preventScroll: true });
});
waypointButtons.forEach(button => button.addEventListener('click', () => visit(button.dataset.place)));
duskButton.addEventListener('click', () => {
  dusk = !dusk;
  duskButton.setAttribute('aria-pressed', String(dusk));
  experience.classList.toggle('dusk', dusk);
  world.setDusk(dusk);
});

const moveKeys = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight']);
window.addEventListener('keydown', event => {
  if (!moveKeys.has(event.code) || event.altKey || event.ctrlKey || event.metaKey) return;
  if (event.target instanceof HTMLElement && event.target.closest('button, a')) return;
  event.preventDefault();
  keys.add(event.code);
  if (!experience.classList.contains('exploring')) setExploring(true);
});
window.addEventListener('keyup', event => keys.delete(event.code));
window.addEventListener('blur', () => { keys.clear(); held.clear(); dragging = false; });
document.addEventListener('visibilitychange', () => { if (document.hidden) { keys.clear(); held.clear(); dragging = false; } });

canvas.addEventListener('pointerdown', event => {
  dragging = true;
  lastX = event.clientX;
  lastY = event.clientY;
  canvas.setPointerCapture(event.pointerId);
  setExploring(true);
  canvas.focus({ preventScroll: true });
});
canvas.addEventListener('pointermove', event => {
  if (!dragging) return;
  yaw += (event.clientX - lastX) * -.0035;
  pitch = THREE.MathUtils.clamp(pitch - (event.clientY - lastY) * .0028, -.95, .75);
  lastX = event.clientX;
  lastY = event.clientY;
});
canvas.addEventListener('pointerup', () => { dragging = false; });
canvas.addEventListener('pointercancel', () => { dragging = false; });

document.querySelectorAll('[data-move]').forEach(button => {
  const direction = button.dataset.move;
  button.addEventListener('pointerdown', event => {
    event.preventDefault();
    button.setPointerCapture(event.pointerId);
    held.add(direction);
    setExploring(true);
  });
  button.addEventListener('pointerup', () => held.delete(direction));
  button.addEventListener('pointercancel', () => held.delete(direction));
  button.addEventListener('lostpointercapture', () => held.delete(direction));
  button.addEventListener('click', event => {
    if (event.detail !== 0) return;
    setExploring(true);
    if (direction === 'left' || direction === 'right') yaw += direction === 'left' ? -.24 : .24;
    else walk(direction === 'forward' ? 1 : -1, 0, 1.35);
  });
});

function resize() {
  const width = canvas.clientWidth, height = canvas.clientHeight;
  if (!width || !height) return;
  camera.aspect = width / height;
  camera.fov = width < 700 ? 76 : 67;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height, false);
}
addEventListener('resize', resize);
resize();

function move(dt) {
  const forward = Number(keys.has('KeyW') || keys.has('ArrowUp') || held.has('forward')) - Number(keys.has('KeyS') || keys.has('ArrowDown') || held.has('backward'));
  const strafe = Number(keys.has('KeyD')) - Number(keys.has('KeyA'));
  const turn = Number(keys.has('ArrowRight') || held.has('right')) - Number(keys.has('ArrowLeft') || held.has('left'));
  yaw += turn * dt * 1.45;
  if (forward || strafe) {
    const speed = keys.has('ShiftLeft') || keys.has('ShiftRight') ? 10 : 6.5;
    const length = Math.hypot(forward, strafe);
    walk(forward / length, strafe / length, dt * speed);
  }
  const bob = reducedMotion.matches || !forward && !strafe ? 0 : Math.sin(travelled * 2.6) * .045;
  const targetY = world.walkHeight(position.x, position.z) + 2.15 + bob;
  verticalVelocity += (targetY - position.y) * Math.min(1, dt * 24);
  verticalVelocity *= Math.exp(-dt * 11);
  position.y += verticalVelocity;
  position.y += (targetY - position.y) * Math.min(1, dt * 5);
}

function walk(forward, strafe, distance) {
  position.x += (Math.sin(yaw) * forward + Math.cos(yaw) * strafe) * distance;
  position.z += (-Math.cos(yaw) * forward + Math.sin(yaw) * strafe) * distance;
  position.x = THREE.MathUtils.clamp(position.x, -57, 57);
  position.z = THREE.MathUtils.clamp(position.z, -76, 34);
  travelled += distance;
  updatePlace();
}

let frameId;
function frame(now) {
  const dt = Math.min((now - (lastFrame || now)) / 1000, .05);
  lastFrame = now;
  if (!reducedMotion.matches) elapsed += dt;
  move(dt);
  camera.position.copy(position);
  look.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
  camera.lookAt(position.clone().add(look));
  world.update(elapsed);
  renderer.toneMappingExposure += ((dusk ? .97 : 1.2) - renderer.toneMappingExposure) * Math.min(1, dt * 2);
  renderer.render(scene, camera);
  frameId = requestAnimationFrame(frame);
}
frameId = requestAnimationFrame(frame);
addEventListener('pagehide', event => {
  cancelAnimationFrame(frameId);
  keys.clear();
  held.clear();
  dragging = false;
  if (!event.persisted) renderer.dispose();
});
addEventListener('pageshow', event => {
  if (!event.persisted) return;
  lastFrame = 0;
  frameId = requestAnimationFrame(frame);
});
