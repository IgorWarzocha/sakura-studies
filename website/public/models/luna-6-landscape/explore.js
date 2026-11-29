import * as THREE from "three";
import { createLandscape } from "./landscape.js";

const viewport = document.querySelector("#viewport");
const world = createLandscape(THREE);
const {
  scene,
  terrainHeight,
  riverZ,
  riverHalfWidth,
  loose,
  looseData,
  dummy,
} = world;
const camera = new THREE.PerspectiveCamera(
  66,
  innerWidth / innerHeight,
  .1,
  420,
);
const player = { x: 0, z: 38, yaw: 0, pitch: -.035 };
player.y = terrainHeight(player.x, player.z) + 1.68;
camera.position.set(player.x, player.y, player.z);
camera.rotation.order = "YXZ";
const renderer = new THREE.WebGLRenderer({
  antialias: true,
  alpha: false,
  powerPreference: "high-performance",
});
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.domElement.tabIndex = 0;
renderer.domElement.setAttribute(
  "aria-label",
  "3D spring landscape. Enter the garden to walk and look around.",
);
viewport.appendChild(renderer.domElement);

const enterButton = document.querySelector("#enter"),
  resumeButton = document.querySelector("#resume"),
  stick = document.querySelector("#stick");
const place = document.querySelector("#place"),
  instruction = document.querySelector("#instructionText");
const keys = new Set();
let entered = false,
  locked = false,
  activeTouch = null,
  lookPointer = null,
  stickPointer = null,
  stickVector = { x: 0, y: 0 },
  elapsed = 0,
  last = performance.now();
const touchMode = matchMedia("(pointer:coarse)").matches;
const reduceMotion = matchMedia("(prefers-reduced-motion:reduce)").matches;
const requestLook = () => {
  if (!touchMode && renderer.domElement.requestPointerLock) {
    renderer.domElement.requestPointerLock();
  }
};
function enterWorld() {
  entered = true;
  document.body.classList.add("entered");
  renderer.domElement.focus({ preventScroll: true });
  requestLook();
}
enterButton.addEventListener("click", enterWorld);
resumeButton.addEventListener("click", requestLook);
renderer.domElement.addEventListener("click", () => {
  if (entered && !touchMode && !locked) requestLook();
});
document.addEventListener("pointerlockchange", () => {
  locked = document.pointerLockElement === renderer.domElement;
  document.body.classList.toggle("locked", locked);
});
document.addEventListener("pointerlockerror", () => {
  instruction.textContent =
    "WASD to walk · Click and drag to look · Shift to hurry";
});
document.addEventListener("mousemove", (event) => {
  if (!locked) return;
  player.yaw -= event.movementX * .0021;
  player.pitch = Math.max(
    -1.25,
    Math.min(1.18, player.pitch - event.movementY * .0018),
  );
});
renderer.domElement.addEventListener("pointerdown", (event) => {
  if (!entered || touchMode || locked || event.button !== 0) return;
  lookPointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
  renderer.domElement.setPointerCapture(event.pointerId);
});
renderer.domElement.addEventListener("pointermove", (event) => {
  if (touchMode || locked || lookPointer?.id !== event.pointerId) return;
  player.yaw -= (event.clientX - lookPointer.x) * .0021;
  player.pitch = Math.max(
    -1.25,
    Math.min(1.18, player.pitch - (event.clientY - lookPointer.y) * .0018),
  );
  lookPointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
});
renderer.domElement.addEventListener("pointerup", (event) => {
  if (lookPointer?.id === event.pointerId) lookPointer = null;
});

document.addEventListener("keydown", (event) => {
  if (
    [
      "KeyW",
      "KeyA",
      "KeyS",
      "KeyD",
      "ArrowUp",
      "ArrowDown",
      "ArrowLeft",
      "ArrowRight",
      "ShiftLeft",
      "ShiftRight",
    ].includes(event.code)
  ) event.preventDefault();
  keys.add(event.code);
});
document.addEventListener("keyup", (event) => keys.delete(event.code));
addEventListener("blur", () => keys.clear());

viewport.addEventListener("pointerdown", (event) => {
  if (event.pointerType !== "touch" || !entered) return;
  activeTouch = event.pointerId;
  lookPointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
  viewport.setPointerCapture(event.pointerId);
});
viewport.addEventListener("pointermove", (event) => {
  if (event.pointerId !== activeTouch || !lookPointer) return;
  player.yaw -= (event.clientX - lookPointer.x) * .004;
  player.pitch = Math.max(
    -1.18,
    Math.min(1.1, player.pitch - (event.clientY - lookPointer.y) * .003),
  );
  lookPointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
});
function releaseLook(event) {
  if (event.pointerId === activeTouch) {
    activeTouch = null;
    lookPointer = null;
  }
}
viewport.addEventListener("pointerup", releaseLook);
viewport.addEventListener("pointercancel", releaseLook);
function updateStick(event) {
  const r = stick.getBoundingClientRect(),
    cx = r.left + r.width / 2,
    cy = r.top + r.height / 2,
    dx = event.clientX - cx,
    dy = event.clientY - cy,
    l = Math.hypot(dx, dy),
    n = Math.min(l, 36);
  stickVector = { x: l ? dx / l * n / 36 : 0, y: l ? dy / l * n / 36 : 0 };
  const knob = stick.firstElementChild;
  knob.style.transform = `translate(${stickVector.x * 36}px,${
    stickVector.y * 36
  }px)`;
}
stick.addEventListener("pointerdown", (event) => {
  event.preventDefault();
  event.stopPropagation();
  stickPointer = event.pointerId;
  stick.setPointerCapture(event.pointerId);
  updateStick(event);
});
stick.addEventListener("pointermove", (event) => {
  if (event.pointerId === stickPointer) updateStick(event);
});
function releaseStick(event) {
  if (event.pointerId !== stickPointer) return;
  stickPointer = null;
  stickVector = { x: 0, y: 0 };
  stick.firstElementChild.style.transform = "translate(0,0)";
}
stick.addEventListener("pointerup", releaseStick);
stick.addEventListener("pointercancel", releaseStick);

function updateLocation() {
  const d = Math.abs(player.z - riverZ(player.x));
  const next = player.z > riverZ(player.x) + riverHalfWidth + 6
    ? "The valley path"
    : d < riverHalfWidth + 7
    ? "The old river crossing"
    : player.x > 8 && player.z < -19 && player.z > -49
    ? "The hillside shrine"
    : player.z < -16 && player.z > -43
    ? "The sakura grove"
    : "The hillside trail";
  if (place.textContent !== next) place.textContent = next;
}
function updatePlayer(dt) {
  if (!entered) return;
  const forward = Number(keys.has("KeyW") || keys.has("ArrowUp")) -
    Number(keys.has("KeyS") || keys.has("ArrowDown")) - stickVector.y;
  const strafe = Number(keys.has("KeyD") || keys.has("ArrowRight")) -
    Number(keys.has("KeyA") || keys.has("ArrowLeft")) + stickVector.x;
  const length = Math.hypot(forward, strafe) || 1,
    speed = (keys.has("ShiftLeft") || keys.has("ShiftRight") ? 10.5 : 6.3) * dt;
  const oldX = player.x, oldZ = player.z;
  player.x +=
    ((Math.sin(player.yaw) * forward + Math.cos(player.yaw) * strafe) /
      length) * speed;
  player.z +=
    ((-Math.cos(player.yaw) * forward + Math.sin(player.yaw) * strafe) /
      length) * speed;
  player.x = THREE.MathUtils.clamp(player.x, -98, 98);
  player.z = THREE.MathUtils.clamp(player.z, -98, 98);
  const oldSide = oldZ - riverZ(oldX), newSide = player.z - riverZ(player.x);
  const enteringWater = Math.sign(oldSide) !== Math.sign(newSide) ||
    Math.abs(newSide) < Math.abs(oldSide);
  if (
    enteringWater && Math.abs(newSide) < riverHalfWidth + .75 &&
    Math.abs(player.x) > 6.2
  ) {
    player.x = oldX;
    player.z = oldZ;
  }
  player.y = terrainHeight(player.x, player.z) + 1.68;
  camera.position.set(player.x, player.y, player.z);
  camera.rotation.set(player.pitch, player.yaw, 0, "YXZ");
  updateLocation();
}
function updatePetals() {
  looseData.forEach((p, i) => {
    const fall = (elapsed * p.rate + p.phase) % 16;
    dummy.position.set(
      player.x + p.x + Math.sin(elapsed * .27 + p.phase) * 1.4,
      player.y + 13 - fall,
      player.z + p.z + Math.cos(elapsed * .2 + p.phase) * 1.3,
    );
    dummy.rotation.set(
      .35 + Math.sin(elapsed + p.phase) * .3,
      Math.cos(elapsed * .4 + p.phase) * .35,
      elapsed * p.turn + p.phase,
    );
    dummy.scale.set(.19, .19, .19);
    dummy.updateMatrix();
    loose.setMatrixAt(i, dummy.matrix);
  });
  loose.instanceMatrix.needsUpdate = true;
}
function resize() {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
}
addEventListener("resize", resize);
function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min((now - last) / 1000, .045);
  last = now;
  if (!reduceMotion) elapsed += dt;
  updatePlayer(dt);
  updatePetals();
  renderer.render(scene, camera);
}
requestAnimationFrame(animate);
setTimeout(() => document.querySelector("#loading").classList.add("done"), 750);
