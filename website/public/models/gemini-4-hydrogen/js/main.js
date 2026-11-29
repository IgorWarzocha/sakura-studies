import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

import { buildDiorama } from './dioramaBuilder.js';
import { DioramaEffects } from './effects.js';
import { ZenAudio } from './audio.js';

// =========================================================
// Atmosphere & Camera Presets
// =========================================================
const TIME_PRESETS = {
  morning: {
    skyTop: new THREE.Color(0x5b95cf),
    skyMid: new THREE.Color(0xbcd8f2),
    skyBot: new THREE.Color(0xffe6da),
    fogColor: new THREE.Color(0xd9e7f5),
    sunColor: new THREE.Color(0xfff1dc),
    sunIntensity: 2.45,
    sunPos: new THREE.Vector3(92, 115, 76),
    hemiSky: new THREE.Color(0xdceeff),
    hemiGround: new THREE.Color(0x5f4e46),
    hemiIntensity: 1.08,
    fillColor: new THREE.Color(0xa6c8ff),
    fillIntensity: 0.45,
    lanternIntensity: 1.6,
    emissiveBoost: 0.95,
    bloomStrength: 0.24,
    fireflies: 0.12,
    stars: 0.0,
    sunGlow: 0.32,
  },
  dusk: {
    skyTop: new THREE.Color(0x232248),
    skyMid: new THREE.Color(0xa14e70),
    skyBot: new THREE.Color(0xff9b6a),
    fogColor: new THREE.Color(0x754a68),
    sunColor: new THREE.Color(0xff9054),
    sunIntensity: 2.25,
    sunPos: new THREE.Vector3(-104, 46, 84),
    hemiSky: new THREE.Color(0xc97da3),
    hemiGround: new THREE.Color(0x3a2a38),
    hemiIntensity: 0.82,
    fillColor: new THREE.Color(0x6e76bf),
    fillIntensity: 0.48,
    lanternIntensity: 12.0,
    emissiveBoost: 1.75,
    bloomStrength: 0.42,
    fireflies: 0.85,
    stars: 0.35,
    sunGlow: 0.55,
  },
  night: {
    skyTop: new THREE.Color(0x080b18),
    skyMid: new THREE.Color(0x161f3d),
    skyBot: new THREE.Color(0x2d3663),
    fogColor: new THREE.Color(0x131a33),
    sunColor: new THREE.Color(0xbcd3ff),
    sunIntensity: 1.32,
    sunPos: new THREE.Vector3(78, 108, 68),
    hemiSky: new THREE.Color(0x657ac0),
    hemiGround: new THREE.Color(0x222338),
    hemiIntensity: 0.90,
    fillColor: new THREE.Color(0x708ad0),
    fillIntensity: 0.55,
    lanternIntensity: 22.0,
    emissiveBoost: 2.4,
    bloomStrength: 0.56,
    fireflies: 1.0,
    stars: 1.0,
    sunGlow: 0.18,
  },
};

const CAMERA_PRESETS = {
  overview: {
    pos: new THREE.Vector3(124, 82, 132),
    target: new THREE.Vector3(-2, 30, -2),
  },
  sakura: {
    pos: new THREE.Vector3(22, 38, 66),
    target: new THREE.Vector3(-7, 50, -10),
  },
  bridge: {
    pos: new THREE.Vector3(64, 42, 72),
    target: new THREE.Vector3(18, 22, 18),
  },
  pavilion: {
    pos: new THREE.Vector3(-22, 38, 16),
    target: new THREE.Vector3(-35, 31, -35),
  },
};

// =========================================================
// Scene & Renderer Setup
// =========================================================
const container = document.getElementById('canvas-container');
const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(38, window.innerWidth / window.innerHeight, 0.8, 700);
camera.position.copy(CAMERA_PRESETS.overview.pos);

const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;
container.appendChild(renderer.domElement);

// Multisampled RenderTarget for crisp anti-aliased post-processing
const renderTarget = new THREE.WebGLRenderTarget(
  window.innerWidth * renderer.getPixelRatio(),
  window.innerHeight * renderer.getPixelRatio(),
  {
    samples: 4,
    type: THREE.HalfFloatType,
  }
);
const composer = new EffectComposer(renderer, renderTarget);
composer.addPass(new RenderPass(scene, camera));

const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  0.24,
  0.55,
  0.86
);
composer.addPass(bloomPass);
composer.addPass(new OutputPass());

// Orbit Controls
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.copy(CAMERA_PRESETS.overview.target);
controls.enableDamping = true;
controls.dampingFactor = 0.055;
controls.minDistance = 38;
controls.maxDistance = 240;
controls.maxPolarAngle = Math.PI * 0.49;
controls.minPolarAngle = 0.16;
controls.autoRotate = true;
controls.autoRotateSpeed = 0.45;

// =========================================================
// Painterly Sky Dome Shader (Gradient + Solar Halo + Stars)
// =========================================================
const skyUniforms = {
  uTopColor: { value: TIME_PRESETS.morning.skyTop.clone() },
  uMidColor: { value: TIME_PRESETS.morning.skyMid.clone() },
  uBotColor: { value: TIME_PRESETS.morning.skyBot.clone() },
  uSunDir: { value: TIME_PRESETS.morning.sunPos.clone().normalize() },
  uSunGlow: { value: TIME_PRESETS.morning.sunGlow },
  uStars: { value: 0.0 },
  uTime: { value: 0.0 },
};

const skyGeo = new THREE.SphereGeometry(360, 36, 24);
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  depthWrite: false,
  uniforms: skyUniforms,
  vertexShader: `
    varying vec3 vWorldPos;
    void main() {
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorldPos = wp.xyz;
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: `
    uniform vec3 uTopColor;
    uniform vec3 uMidColor;
    uniform vec3 uBotColor;
    uniform vec3 uSunDir;
    uniform float uSunGlow;
    uniform float uStars;
    uniform float uTime;
    varying vec3 vWorldPos;

    float hash(vec3 p) {
      p = fract(p * 0.3183099 + 0.1);
      p *= 17.0;
      return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
    }

    void main() {
      vec3 dir = normalize(vWorldPos);
      float h = clamp(dir.y * 0.5 + 0.5, 0.0, 1.0);
      vec3 col = mix(uBotColor, uMidColor, smoothstep(0.32, 0.56, h));
      col = mix(col, uTopColor, smoothstep(0.54, 0.88, h));

      // Subtle atmospheric sun/moon halo
      float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
      col += vec3(1.0, 0.88, 0.72) * pow(sunDot, 10.0) * uSunGlow;

      if (uStars > 0.01 && dir.y > 0.05) {
        vec3 cell = floor(dir * 210.0);
        float rnd = hash(cell);
        if (rnd > 0.9942) {
          float twinkle = 0.65 + 0.35 * sin(uTime * 2.2 + rnd * 120.0);
          float fade = smoothstep(0.05, 0.35, dir.y);
          col += vec3(0.92, 0.95, 1.0) * uStars * twinkle * fade * 0.9;
        }
      }
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
scene.add(new THREE.Mesh(skyGeo, skyMat));

scene.fog = new THREE.FogExp2(TIME_PRESETS.morning.fogColor.getHex(), 0.0014);

// =========================================================
// Lighting
// =========================================================
const hemiLight = new THREE.HemisphereLight(
  TIME_PRESETS.morning.hemiSky,
  TIME_PRESETS.morning.hemiGround,
  TIME_PRESETS.morning.hemiIntensity
);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(TIME_PRESETS.morning.sunColor, TIME_PRESETS.morning.sunIntensity);
sunLight.position.copy(TIME_PRESETS.morning.sunPos);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(2048, 2048);
sunLight.shadow.camera.near = 25;
sunLight.shadow.camera.far = 310;
sunLight.shadow.camera.left = -78;
sunLight.shadow.camera.right = 78;
sunLight.shadow.camera.top = 78;
sunLight.shadow.camera.bottom = -78;
sunLight.shadow.bias = -0.0005;
sunLight.shadow.normalBias = 0.045;
scene.add(sunLight);

const fillLight = new THREE.DirectionalLight(TIME_PRESETS.morning.fillColor, TIME_PRESETS.morning.fillIntensity);
fillLight.position.set(-72, 52, -62);
scene.add(fillLight);

// =========================================================
// Build Voxel Diorama & Living Effects
// =========================================================
const diorama = buildDiorama();
scene.add(diorama.group);

document.getElementById('voxel-count-badge').textContent = diorama.voxelCount.toLocaleString();

function makeLanternLight(pos, distance = 36, baseColor = 0xffa64d) {
  const light = new THREE.PointLight(baseColor, 1.6, distance, 1.5);
  light.position.copy(pos);
  scene.add(light);
  return light;
}

const lanternLights = [
  { light: makeLanternLight(diorama.lightAnchors.kasugaLantern, 36), phase: 0.3, scale: 1.1 },
  { light: makeLanternLight(diorama.lightAnchors.yukimiLantern, 32), phase: 1.7, scale: 0.95 },
  { light: makeLanternLight(diorama.lightAnchors.pavilionInterior, 44, 0xffbe6b), phase: 2.9, scale: 1.3 },
  { light: makeLanternLight(diorama.lightAnchors.branchChochin, 28, 0xff8b52), phase: 4.1, scale: 0.85 },
  { light: makeLanternLight(diorama.lightAnchors.pagodaLantern, 26, 0xffa64d), phase: 5.3, scale: 0.78 },
  { light: makeLanternLight(diorama.lightAnchors.floatingLantern, 24, 0xffb347), phase: 0.9, scale: 0.72 },
];

const effects = new DioramaEffects(scene, diorama.animatedAnchors);
const audio = new ZenAudio();

// =========================================================
// Atmospheric & Camera State Transitions
// =========================================================
let activeTimeKey = 'morning';
const currentAtmo = {
  lanternIntensity: TIME_PRESETS.morning.lanternIntensity,
  emissiveBoost: TIME_PRESETS.morning.emissiveBoost,
  bloomStrength: TIME_PRESETS.morning.bloomStrength,
  fireflies: TIME_PRESETS.morning.fireflies,
  stars: TIME_PRESETS.morning.stars,
  sunGlow: TIME_PRESETS.morning.sunGlow,
};

let camAnim = null;
function moveCameraTo(presetKey) {
  const p = CAMERA_PRESETS[presetKey];
  if (!p) return;
  camAnim = {
    startPos: camera.position.clone(),
    startTarget: controls.target.clone(),
    endPos: p.pos.clone(),
    endTarget: p.target.clone(),
    progress: 0,
    duration: 1.05,
  };
}

// =========================================================
// Cultural Landmark Raycasting & Inspector
// =========================================================
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
const hoverTooltip = document.getElementById('hover-tooltip');
const landmarkCard = document.getElementById('landmark-card');
const landmarkJp = document.getElementById('landmark-jp');
const landmarkTitle = document.getElementById('landmark-title');
const landmarkDesc = document.getElementById('landmark-desc');

let pointerDownPos = { x: 0, y: 0 };

function findLandmarkAtEvent(clientX, clientY) {
  const rect = renderer.domElement.getBoundingClientRect();
  pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;

  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObject(diorama.opaqueMesh, false);
  if (hits.length === 0) return null;

  const hitPt = hits[0].point;
  let best = null;
  let bestDist = Infinity;
  for (const lm of diorama.landmarks) {
    const d = hitPt.distanceTo(lm.center);
    if (d <= lm.radius && d < bestDist) {
      bestDist = d;
      best = lm;
    }
  }
  return best;
}

renderer.domElement.addEventListener('pointerdown', (e) => {
  pointerDownPos = { x: e.clientX, y: e.clientY };
});

renderer.domElement.addEventListener('pointermove', (e) => {
  const lm = findLandmarkAtEvent(e.clientX, e.clientY);
  if (lm) {
    container.classList.add('hovering-landmark');
    hoverTooltip.textContent = `${lm.jp} · ${lm.title}`;
    hoverTooltip.style.left = `${e.clientX}px`;
    hoverTooltip.style.top = `${e.clientY}px`;
    hoverTooltip.classList.remove('hidden');
  } else {
    container.classList.remove('hovering-landmark');
    hoverTooltip.classList.add('hidden');
  }
});

renderer.domElement.addEventListener('pointerleave', () => {
  container.classList.remove('hovering-landmark');
  hoverTooltip.classList.add('hidden');
});

renderer.domElement.addEventListener('pointerup', (e) => {
  const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
  if (dist > 5) return;

  const lm = findLandmarkAtEvent(e.clientX, e.clientY);
  if (lm) {
    landmarkJp.textContent = lm.jp;
    landmarkTitle.textContent = lm.title;
    landmarkDesc.textContent = lm.desc;
    landmarkCard.classList.remove('hidden');
  }
});

document.getElementById('landmark-close').addEventListener('click', () => {
  landmarkCard.classList.add('hidden');
});

// =========================================================
// HUD Wiring & Shortcuts
// =========================================================
function setSegmentedActive(attr, val) {
  document.querySelectorAll(`[data-${attr}]`).forEach((btn) => {
    btn.classList.toggle('active', btn.dataset[attr] === val);
  });
}

document.querySelectorAll('[data-time]').forEach((btn) => {
  btn.addEventListener('click', () => {
    activeTimeKey = btn.dataset.time;
    setSegmentedActive('time', activeTimeKey);
  });
});

document.querySelectorAll('[data-cam]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const key = btn.dataset.cam;
    setSegmentedActive('cam', key);
    moveCameraTo(key);
  });
});

document.querySelectorAll('[data-wind]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const w = btn.dataset.wind;
    setSegmentedActive('wind', w);
    effects.setWindPreset(w);
  });
});

const btnOrbit = document.getElementById('btn-autorotate');
btnOrbit.addEventListener('click', () => {
  controls.autoRotate = !controls.autoRotate;
  btnOrbit.classList.toggle('active', controls.autoRotate);
});

const btnAudio = document.getElementById('btn-audio');
btnAudio.addEventListener('click', () => {
  const on = audio.toggle();
  btnAudio.classList.toggle('active', on);
});

const hudEls = [
  document.getElementById('hud-header'),
  document.getElementById('hud-actions'),
  document.getElementById('hud-dock'),
  document.getElementById('controls-hint'),
  landmarkCard,
];
const btnShowUi = document.getElementById('btn-show-ui');
let uiHidden = false;

function toggleZenUI() {
  uiHidden = !uiHidden;
  for (const el of hudEls) {
    el.classList.toggle('hud-hidden', uiHidden);
  }
  btnShowUi.classList.toggle('hidden', !uiHidden);
}

document.getElementById('btn-hide-ui').addEventListener('click', toggleZenUI);
btnShowUi.addEventListener('click', toggleZenUI);

window.addEventListener('keydown', (e) => {
  if (e.code === 'Space') {
    e.preventDefault();
    controls.autoRotate = !controls.autoRotate;
    btnOrbit.classList.toggle('active', controls.autoRotate);
  } else if (e.key === 'h' || e.key === 'H') {
    toggleZenUI();
  } else if (e.key === 'm' || e.key === 'M') {
    const on = audio.toggle();
    btnAudio.classList.toggle('active', on);
  } else if (e.key === '1') {
    activeTimeKey = 'morning';
    setSegmentedActive('time', 'morning');
  } else if (e.key === '2') {
    activeTimeKey = 'dusk';
    setSegmentedActive('time', 'dusk');
  } else if (e.key === '3') {
    activeTimeKey = 'night';
    setSegmentedActive('time', 'night');
  }
});

// =========================================================
// Resize Handler
// =========================================================
window.addEventListener('resize', () => {
  const w = window.innerWidth;
  const h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  composer.setSize(w, h);
  bloomPass.setSize(w, h);
});

// =========================================================
// Main Animation Loop
// =========================================================
const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const elapsed = clock.getElapsedTime();

  const targetAtmo = TIME_PRESETS[activeTimeKey];
  const lerpRate = 1 - Math.exp(-3.2 * dt);

  skyUniforms.uTopColor.value.lerp(targetAtmo.skyTop, lerpRate);
  skyUniforms.uMidColor.value.lerp(targetAtmo.skyMid, lerpRate);
  skyUniforms.uBotColor.value.lerp(targetAtmo.skyBot, lerpRate);
  skyUniforms.uSunDir.value.copy(sunLight.position).normalize();
  skyUniforms.uTime.value = elapsed;
  diorama.waterUniforms.uWaterTime.value = elapsed;

  scene.fog.color.lerp(targetAtmo.fogColor, lerpRate);
  sunLight.color.lerp(targetAtmo.sunColor, lerpRate);
  sunLight.intensity += (targetAtmo.sunIntensity - sunLight.intensity) * lerpRate;
  sunLight.position.lerp(targetAtmo.sunPos, lerpRate);

  hemiLight.color.lerp(targetAtmo.hemiSky, lerpRate);
  hemiLight.groundColor.lerp(targetAtmo.hemiGround, lerpRate);
  hemiLight.intensity += (targetAtmo.hemiIntensity - hemiLight.intensity) * lerpRate;

  fillLight.color.lerp(targetAtmo.fillColor, lerpRate);
  fillLight.intensity += (targetAtmo.fillIntensity - fillLight.intensity) * lerpRate;

  currentAtmo.lanternIntensity += (targetAtmo.lanternIntensity - currentAtmo.lanternIntensity) * lerpRate;
  currentAtmo.emissiveBoost += (targetAtmo.emissiveBoost - currentAtmo.emissiveBoost) * lerpRate;
  currentAtmo.bloomStrength += (targetAtmo.bloomStrength - currentAtmo.bloomStrength) * lerpRate;
  currentAtmo.fireflies += (targetAtmo.fireflies - currentAtmo.fireflies) * lerpRate;
  currentAtmo.stars += (targetAtmo.stars - currentAtmo.stars) * lerpRate;
  currentAtmo.sunGlow += (targetAtmo.sunGlow - currentAtmo.sunGlow) * lerpRate;

  skyUniforms.uStars.value = currentAtmo.stars;
  skyUniforms.uSunGlow.value = currentAtmo.sunGlow;
  bloomPass.strength = currentAtmo.bloomStrength;
  diorama.emissiveMat.emissiveIntensity = currentAtmo.emissiveBoost;
  effects.setAtmosphere(currentAtmo.fireflies, currentAtmo.emissiveBoost);

  for (const item of lanternLights) {
    const flicker = 0.92 + 0.08 * Math.sin(elapsed * 5.2 + item.phase) + 0.04 * Math.cos(elapsed * 11.7 + item.phase);
    item.light.intensity = currentAtmo.lanternIntensity * item.scale * flicker;
  }

  if (camAnim) {
    camAnim.progress += dt / camAnim.duration;
    const t = Math.min(1, camAnim.progress);
    const ease = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    camera.position.lerpVectors(camAnim.startPos, camAnim.endPos, ease);
    controls.target.lerpVectors(camAnim.startTarget, camAnim.endTarget, ease);
    if (t >= 1) camAnim = null;
  }

  controls.update();
  effects.update(dt, elapsed);
  composer.render();
}

requestAnimationFrame(() => {
  animate();
  setTimeout(() => {
    document.getElementById('loading-overlay').classList.add('fade-out');
  }, 220);
});
