import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

import { buildLandscape } from './worldBuilder.js';
import { ValleyEffects } from './effects.js';
import { PlayerController } from './playerController.js';
import { ZenAudio } from '../audio.js';

// =========================================================
// Atmosphere Presets
// =========================================================
const TIME_PRESETS = {
  morning: {
    skyTop: new THREE.Color(0x5b95cf),
    skyMid: new THREE.Color(0xbcd8f2),
    skyBot: new THREE.Color(0xffe6da),
    fogColor: new THREE.Color(0xd9e7f5),
    fogDensity: 0.0028,
    sunColor: new THREE.Color(0xfff1dc),
    sunIntensity: 2.45,
    sunPos: new THREE.Vector3(140, 165, 110),
    hemiSky: new THREE.Color(0xdceeff),
    hemiGround: new THREE.Color(0x5f4e46),
    hemiIntensity: 1.08,
    fillColor: new THREE.Color(0xa6c8ff),
    fillIntensity: 0.45,
    lanternIntensity: 2.2,
    emissiveBoost: 0.95,
    bloomStrength: 0.24,
    fireflies: 0.12,
    stars: 0.0,
    sunGlow: 0.34,
  },
  dusk: {
    skyTop: new THREE.Color(0x232248),
    skyMid: new THREE.Color(0xa14e70),
    skyBot: new THREE.Color(0xff9b6a),
    fogColor: new THREE.Color(0x88536e),
    fogDensity: 0.0032,
    sunColor: new THREE.Color(0xff9054),
    sunIntensity: 2.25,
    sunPos: new THREE.Vector3(-150, 62, 120),
    hemiSky: new THREE.Color(0xc97da3),
    hemiGround: new THREE.Color(0x3a2a38),
    hemiIntensity: 0.84,
    fillColor: new THREE.Color(0x6e76bf),
    fillIntensity: 0.48,
    lanternIntensity: 16.0,
    emissiveBoost: 1.75,
    bloomStrength: 0.42,
    fireflies: 0.85,
    stars: 0.35,
    sunGlow: 0.58,
  },
  night: {
    skyTop: new THREE.Color(0x080b18),
    skyMid: new THREE.Color(0x161f3d),
    skyBot: new THREE.Color(0x2d3663),
    fogColor: new THREE.Color(0x161f3b),
    fogDensity: 0.0034,
    sunColor: new THREE.Color(0xbcd3ff),
    sunIntensity: 1.35,
    sunPos: new THREE.Vector3(110, 155, 95),
    hemiSky: new THREE.Color(0x657ac0),
    hemiGround: new THREE.Color(0x222338),
    hemiIntensity: 0.92,
    fillColor: new THREE.Color(0x708ad0),
    fillIntensity: 0.55,
    lanternIntensity: 26.0,
    emissiveBoost: 2.4,
    bloomStrength: 0.56,
    fireflies: 1.0,
    stars: 1.0,
    sunGlow: 0.18,
  },
};

// =========================================================
// Scene & Renderer Setup
// =========================================================
const container = document.getElementById('canvas-container');
const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.4, 900);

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

// OrbitControls (used in Aerial mode)
const orbitControls = new OrbitControls(camera, renderer.domElement);
orbitControls.enabled = false;
orbitControls.enableDamping = true;
orbitControls.dampingFactor = 0.06;
orbitControls.minDistance = 24;
orbitControls.maxDistance = 260;
orbitControls.maxPolarAngle = Math.PI * 0.48;

// =========================================================
// Sky Dome & Atmospheric Valley Fog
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

const skyGeo = new THREE.SphereGeometry(560, 36, 24);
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
      vec3 col = mix(uBotColor, uMidColor, smoothstep(0.45, 0.62, h));
      col = mix(col, uTopColor, smoothstep(0.60, 0.90, h));

      float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
      col += vec3(1.0, 0.88, 0.72) * pow(sunDot, 10.0) * uSunGlow;

      if (uStars > 0.01 && dir.y > 0.05) {
        vec3 cell = floor(dir * 220.0);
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

scene.fog = new THREE.FogExp2(TIME_PRESETS.morning.fogColor.getHex(), TIME_PRESETS.morning.fogDensity);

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
sunLight.shadow.camera.far = 420;
sunLight.shadow.camera.left = -130;
sunLight.shadow.camera.right = 130;
sunLight.shadow.camera.top = 130;
sunLight.shadow.camera.bottom = -130;
sunLight.shadow.bias = -0.0005;
sunLight.shadow.normalBias = 0.05;
scene.add(sunLight);

const fillLight = new THREE.DirectionalLight(TIME_PRESETS.morning.fillColor, TIME_PRESETS.morning.fillIntensity);
fillLight.position.set(-100, 75, -90);
scene.add(fillLight);

// =========================================================
// Build Explorable World, Effects & Player Controller
// =========================================================
const world = buildLandscape();
scene.add(world.group);
scene.add(world.horizonGroup);

document.getElementById('voxel-count-badge').textContent = world.voxelCount.toLocaleString();

function makeLanternLight(pos, distance = 36, baseColor = 0xffa64d) {
  const light = new THREE.PointLight(baseColor, 2.2, distance, 1.45);
  light.position.copy(pos);
  scene.add(light);
  return light;
}

const lanternLights = [
  ...world.lightAnchors.lanterns.map((pos, idx) => ({
    light: makeLanternLight(pos, 32),
    phase: idx * 1.1,
    scale: 0.9,
  })),
  { light: makeLanternLight(world.lightAnchors.pavilionInside, 48, 0xffbe6b), phase: 2.9, scale: 1.35 },
  { light: makeLanternLight(world.lightAnchors.branchChochin, 34, 0xff8b52), phase: 4.1, scale: 0.95 },
  { light: makeLanternLight(world.lightAnchors.pagoda, 30, 0xffa64d), phase: 5.3, scale: 0.85 },
  { light: makeLanternLight(world.lightAnchors.floatingLantern, 26, 0xffb347), phase: 0.9, scale: 0.78 },
];

const effects = new ValleyEffects(scene, world.animatedAnchors);
const audio = new ZenAudio();
const player = new PlayerController(camera, renderer.domElement, world.grid, orbitControls, world.waypoints[0]);

// =========================================================
// Location Card Banner & Proximity Discovery
// =========================================================
const locationCard = document.getElementById('landmark-card');
const locJp = document.getElementById('landmark-jp');
const locTitle = document.getElementById('landmark-title');
const locDesc = document.getElementById('landmark-desc');
let activeZoneId = null;

function showLocationBanner(wp) {
  if (activeZoneId === wp.id) return;
  activeZoneId = wp.id;
  locJp.textContent = wp.jp;
  locTitle.textContent = wp.label;
  locDesc.textContent = wp.desc;
  locationCard.classList.remove('hidden');
}

showLocationBanner(world.waypoints[0]);

document.getElementById('landmark-close').addEventListener('click', () => {
  locationCard.classList.add('hidden');
});

// =========================================================
// HUD Wiring & Shortcuts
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

document.querySelectorAll('[data-wp]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const id = btn.dataset.wp;
    const wp = world.waypoints.find((w) => w.id === id);
    if (wp) {
      setSegmentedActive('wp', id);
      player.goToWaypoint(wp);
      activeZoneId = null;
      showLocationBanner(wp);
    }
  });
});

document.querySelectorAll('[data-wind]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const w = btn.dataset.wind;
    setSegmentedActive('wind', w);
    effects.setWindPreset(w);
  });
});

const btnMode = document.getElementById('btn-mode');
const modeLabel = document.getElementById('mode-label');

function toggleExploreMode() {
  const next = player.mode === 'walk' ? 'aerial' : 'walk';
  player.setMode(next);
  camera.fov = next === 'walk' ? 58 : 42;
  camera.updateProjectionMatrix();
  btnMode.classList.toggle('active', next === 'walk');
  modeLabel.textContent = next === 'walk' ? 'Walk' : 'Aerial';
  document.getElementById('mode-subtitle').textContent =
    next === 'walk' ? 'First-Person Walk' : 'Aerial Valley View';
}

btnMode.addEventListener('click', toggleExploreMode);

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
  locationCard,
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
  if (e.key === 'v' || e.key === 'V') {
    toggleExploreMode();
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
// Main Loop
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
  world.waterUniforms.uWaterTime.value = elapsed;

  scene.fog.color.lerp(targetAtmo.fogColor, lerpRate);
  scene.fog.density += (targetAtmo.fogDensity - scene.fog.density) * lerpRate;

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
  world.emissiveMat.emissiveIntensity = currentAtmo.emissiveBoost;
  effects.setAtmosphere(currentAtmo.fireflies, currentAtmo.emissiveBoost);

  for (const item of lanternLights) {
    const flicker = 0.92 + 0.08 * Math.sin(elapsed * 5.2 + item.phase) + 0.04 * Math.cos(elapsed * 11.7 + item.phase);
    item.light.intensity = currentAtmo.lanternIntensity * item.scale * flicker;
  }

  player.update(dt);
  effects.update(dt, elapsed);

  // Proximity waypoint discovery while walking
  if (player.mode === 'walk') {
    for (const wp of world.waypoints) {
      if (player.pos.distanceTo(wp.pos) < 16) {
        if (activeZoneId !== wp.id) {
          setSegmentedActive('wp', wp.id);
          showLocationBanner(wp);
        }
        break;
      }
    }
  }

  composer.render();
}

requestAnimationFrame(() => {
  animate();
  setTimeout(() => {
    document.getElementById('loading-overlay').classList.add('fade-out');
  }, 240);
});
