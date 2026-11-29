import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

import { buildVoxelMeshes } from './voxelEngine.js';
import { buildSakuraDiorama, GRID_X, GRID_Z, VOXEL_SCALE } from './dioramaBuilder.js';
import { createAnimatedElements } from './animatedElements.js';

const loaderFill = document.getElementById('loader-fill');
const loadingOverlay = document.getElementById('loading-overlay');

function setProgress(pct) {
  if (loaderFill) loaderFill.style.width = `${pct}%`;
}

// ============================================================
// Curated Studio Lighting & Atmosphere Presets
// ============================================================
const LIGHTING_PRESETS = {
  morning: {
    skyTop: new THREE.Color(0xc6dff8),
    skyMid: new THREE.Color(0xf4e3ea),
    skyBot: new THREE.Color(0xfceae3),
    fogColor: new THREE.Color(0xf4e3ea),
    sunColor: new THREE.Color(0xfff4e4),
    sunIntensity: 2.75,
    sunPos: new THREE.Vector3(22, 30, 17),
    fillColor: new THREE.Color(0xd5e6ff),
    fillIntensity: 0.78,
    rimColor: new THREE.Color(0xffe1ec),
    rimIntensity: 0.55,
    hemiSky: new THREE.Color(0xedf5ff),
    hemiGround: new THREE.Color(0xdcc6c8),
    hemiIntensity: 1.02,
    exposure: 1.05,
    bloomStrength: 0.19,
    bloomThreshold: 0.9,
    emissiveIntensity: 0.8,
    lanternMult: 0.25,
    envIntensity: 0.42,
    causticStrength: 1.15,
    starAlpha: 0.0,
    nightFactor: 0.0,
    sunsetFactor: 0.0,
  },
  sunset: {
    skyTop: new THREE.Color(0x362850),
    skyMid: new THREE.Color(0xc7646c),
    skyBot: new THREE.Color(0xfcb478),
    fogColor: new THREE.Color(0xcf7776),
    sunColor: new THREE.Color(0xff9854),
    sunIntensity: 2.55,
    sunPos: new THREE.Vector3(-24, 14, 19),
    fillColor: new THREE.Color(0xa674c4),
    fillIntensity: 0.68,
    rimColor: new THREE.Color(0xffb478),
    rimIntensity: 0.75,
    hemiSky: new THREE.Color(0xffbca0),
    hemiGround: new THREE.Color(0x5a3850),
    hemiIntensity: 0.78,
    exposure: 1.03,
    bloomStrength: 0.36,
    bloomThreshold: 0.78,
    emissiveIntensity: 1.55,
    lanternMult: 1.1,
    envIntensity: 0.34,
    causticStrength: 0.72,
    starAlpha: 0.28,
    nightFactor: 0.0,
    sunsetFactor: 1.0,
  },
  night: {
    skyTop: new THREE.Color(0x090e22),
    skyMid: new THREE.Color(0x162140),
    skyBot: new THREE.Color(0x262848),
    fogColor: new THREE.Color(0x141d38),
    sunColor: new THREE.Color(0x90b6ff),
    sunIntensity: 1.1,
    sunPos: new THREE.Vector3(-16, 26, -13),
    fillColor: new THREE.Color(0x4760a6),
    fillIntensity: 0.52,
    rimColor: new THREE.Color(0x7ca6ff),
    rimIntensity: 0.65,
    hemiSky: new THREE.Color(0x3a528a),
    hemiGround: new THREE.Color(0x1a1626),
    hemiIntensity: 0.56,
    exposure: 1.02,
    bloomStrength: 0.52,
    bloomThreshold: 0.7,
    emissiveIntensity: 2.25,
    lanternMult: 1.9,
    envIntensity: 0.18,
    causticStrength: 0.35,
    starAlpha: 1.0,
    nightFactor: 1.0,
    sunsetFactor: 0.0,
  },
};

// ============================================================
// Curated Camera Presets (calibrated for 120x96x120 @ 0.135)
// ============================================================
const CAMERA_PRESETS = {
  overview: {
    pos: new THREE.Vector3(22.6, 17.8, 24.0),
    target: new THREE.Vector3(0.0, 4.3, 0.2),
  },
  sakura: {
    pos: new THREE.Vector3(-13.8, 10.6, 8.8),
    target: new THREE.Vector3(-2.5, 6.2, -1.5),
  },
  pavilion: {
    pos: new THREE.Vector3(13.2, 8.0, 8.6),
    target: new THREE.Vector3(4.3, 5.2, -2.1),
  },
  pond: {
    pos: new THREE.Vector3(11.8, 5.6, 15.4),
    target: new THREE.Vector3(2.3, 2.5, 4.2),
  },
  torii: {
    pos: new THREE.Vector3(-5.8, 5.6, 15.8),
    target: new THREE.Vector3(-3.6, 3.9, 2.8),
  },
};

// ============================================================
// Sky Gradient Dome with Subtle Moonlit Stars & Soft Moon Halo
// ============================================================
function createSkyDome() {
  const uniforms = {
    uTopColor: { value: LIGHTING_PRESETS.morning.skyTop.clone() },
    uMidColor: { value: LIGHTING_PRESETS.morning.skyMid.clone() },
    uBotColor: { value: LIGHTING_PRESETS.morning.skyBot.clone() },
    uStarAlpha: { value: 0.0 },
    uTime: { value: 0.0 },
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uTopColor;
      uniform vec3 uMidColor;
      uniform vec3 uBotColor;
      uniform float uStarAlpha;
      uniform float uTime;
      varying vec3 vDir;

      float hash3(vec3 p) {
        p = fract(p * vec3(443.897, 441.423, 437.195));
        p += dot(p, p.yzx + 19.19);
        return fract((p.x + p.y) * p.z);
      }

      void main() {
        float h = clamp(vDir.y, -1.0, 1.0);
        vec3 col = h >= 0.0
          ? mix(uMidColor, uTopColor, pow(h, 0.62))
          : mix(uMidColor, uBotColor, pow(-h, 0.55));

        if (uStarAlpha > 0.01 && h > 0.06) {
          vec3 grid = floor(vDir * 155.0);
          float rnd = hash3(grid);
          if (rnd > 0.9925) {
            float twinkle = 0.55 + 0.45 * sin(uTime * 2.4 + rnd * 140.0);
            float fade = smoothstep(0.06, 0.32, h);
            col += vec3(0.92, 0.95, 1.0) * twinkle * fade * uStarAlpha * 0.95;
          }
          // Soft lunar glow in back-left night sky
          vec3 moonDir = normalize(vec3(-0.48, 0.42, -0.77));
          float moonDot = max(0.0, dot(vDir, moonDir));
          float moonDisc = smoothstep(0.9975, 0.9988, moonDot);
          float moonHalo = pow(moonDot, 22.0) * 0.25;
          col += (vec3(0.96, 0.97, 1.0) * moonDisc + vec3(0.55, 0.7, 1.0) * moonHalo) * uStarAlpha;
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const dome = new THREE.Mesh(new THREE.SphereGeometry(110, 32, 24), mat);
  return { dome, uniforms };
}

// ============================================================
// Soft Studio Shadow Disc Beneath the Floating Plinth
// ============================================================
function createBaseShadowDisc() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(128, 128, 30, 128, 128, 126);
  grad.addColorStop(0.0, 'rgba(20, 14, 24, 0.44)');
  grad.addColorStop(0.55, 'rgba(20, 14, 24, 0.18)');
  grad.addColorStop(1.0, 'rgba(20, 14, 24, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  const tex = new THREE.CanvasTexture(canvas);
  const geo = new THREE.PlaneGeometry(26, 26);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = -0.35;
  return mesh;
}

// ============================================================
// Main Bootstrap
// ============================================================
function init() {
  setProgress(22);

  const container = document.getElementById('canvas-container');
  const width = window.innerWidth;
  const height = window.innerHeight;

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(width, height);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = LIGHTING_PRESETS.morning.exposure;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(LIGHTING_PRESETS.morning.fogColor, 0.0056);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  scene.environmentIntensity = LIGHTING_PRESETS.morning.envIntensity;

  const camera = new THREE.PerspectiveCamera(34, width / height, 0.25, 240);
  camera.position.copy(CAMERA_PRESETS.overview.pos);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.copy(CAMERA_PRESETS.overview.target);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.autoRotate = true;
  controls.autoRotateSpeed = 0.38;
  controls.minDistance = 8.5;
  controls.maxDistance = 42.0;
  controls.maxPolarAngle = Math.PI * 0.495;
  controls.minPolarAngle = 0.16;
  controls.update();

  // WebGL2 4x MSAA RenderTarget for silky anti-aliased voxel edges + studio bloom
  const renderTarget = new THREE.WebGLRenderTarget(width, height, {
    type: THREE.HalfFloatType,
    samples: 4,
  });
  const composer = new EffectComposer(renderer, renderTarget);
  composer.addPass(new RenderPass(scene, camera));

  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(width, height),
    LIGHTING_PRESETS.morning.bloomStrength,
    0.5,
    LIGHTING_PRESETS.morning.bloomThreshold
  );
  composer.addPass(bloomPass);
  composer.addPass(new OutputPass());

  const { dome: skyDome, uniforms: skyUniforms } = createSkyDome();
  scene.add(skyDome);
  scene.add(createBaseShadowDisc());

  // Studio 3-Point + Hemisphere Lighting Rig with Crisp 4K Shadow Map!
  const sunLight = new THREE.DirectionalLight(
    LIGHTING_PRESETS.morning.sunColor,
    LIGHTING_PRESETS.morning.sunIntensity
  );
  sunLight.position.copy(LIGHTING_PRESETS.morning.sunPos);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.width = 4096;
  sunLight.shadow.mapSize.height = 4096;
  sunLight.shadow.camera.near = 2;
  sunLight.shadow.camera.far = 75;
  const sCam = 14.2;
  sunLight.shadow.camera.left = -sCam;
  sunLight.shadow.camera.right = sCam;
  sunLight.shadow.camera.top = sCam;
  sunLight.shadow.camera.bottom = -sCam;
  sunLight.shadow.bias = -0.00035;
  sunLight.shadow.normalBias = 0.02;
  scene.add(sunLight);

  const fillLight = new THREE.DirectionalLight(
    LIGHTING_PRESETS.morning.fillColor,
    LIGHTING_PRESETS.morning.fillIntensity
  );
  fillLight.position.set(-18, 15, -16);
  scene.add(fillLight);

  const rimLight = new THREE.DirectionalLight(
    LIGHTING_PRESETS.morning.rimColor,
    LIGHTING_PRESETS.morning.rimIntensity
  );
  rimLight.position.set(-14, 18, -22);
  scene.add(rimLight);

  const hemiLight = new THREE.HemisphereLight(
    LIGHTING_PRESETS.morning.hemiSky,
    LIGHTING_PRESETS.morning.hemiGround,
    LIGHTING_PRESETS.morning.hemiIntensity
  );
  scene.add(hemiLight);

  setProgress(52);

  // Build High-Resolution 120x96x120 Voxel Diorama
  const { grid, metadata } = buildSakuraDiorama();
  setProgress(76);

  const voxelResult = buildVoxelMeshes(grid, VOXEL_SCALE);
  scene.add(voxelResult.group);

  const lanternPointLights = metadata.lanternLights.map((info) => {
    const pl = new THREE.PointLight(info.color, info.intensity * 0.25, info.distance, 1.7);
    pl.position.set(
      (info.x - GRID_X * 0.5) * VOXEL_SCALE,
      info.y * VOXEL_SCALE,
      (info.z - GRID_Z * 0.5) * VOXEL_SCALE
    );
    pl.userData.baseIntensity = info.intensity;
    scene.add(pl);
    return pl;
  });

  const animated = createAnimatedElements(scene, metadata);
  setProgress(100);

  // ============================================================
  // Interactive Raycast Click (Pond Ripples & Sakura Blossom Gust!)
  // ============================================================
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let pointerDownPos = { x: 0, y: 0 };

  renderer.domElement.addEventListener('pointerdown', (e) => {
    pointerDownPos = { x: e.clientX, y: e.clientY };
  });

  renderer.domElement.addEventListener('pointerup', (e) => {
    const moveDist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
    if (moveDist > 6) return; // Ignore orbit drags

    pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);

    const hits = raycaster.intersectObjects(voxelResult.group.children, false);
    if (hits.length > 0) {
      const hit = hits[0];
      if (hit.object.name === 'voxel-water') {
        animated.spawnRippleAtWorld(hit.point.x, hit.point.z);
      } else if (hit.point.y > 5.0) {
        // Clicking the sakura canopy unleashes a blossom gust!
        animated.triggerBlossomGust();
      }
    }
  });

  // ============================================================
  // Smooth Atmosphere & Camera Transitions
  // ============================================================
  let targetLight = LIGHTING_PRESETS.morning;
  const liveLight = {
    skyTop: LIGHTING_PRESETS.morning.skyTop.clone(),
    skyMid: LIGHTING_PRESETS.morning.skyMid.clone(),
    skyBot: LIGHTING_PRESETS.morning.skyBot.clone(),
    fogColor: LIGHTING_PRESETS.morning.fogColor.clone(),
    sunColor: LIGHTING_PRESETS.morning.sunColor.clone(),
    sunIntensity: LIGHTING_PRESETS.morning.sunIntensity,
    sunPos: LIGHTING_PRESETS.morning.sunPos.clone(),
    fillColor: LIGHTING_PRESETS.morning.fillColor.clone(),
    fillIntensity: LIGHTING_PRESETS.morning.fillIntensity,
    rimColor: LIGHTING_PRESETS.morning.rimColor.clone(),
    rimIntensity: LIGHTING_PRESETS.morning.rimIntensity,
    hemiSky: LIGHTING_PRESETS.morning.hemiSky.clone(),
    hemiGround: LIGHTING_PRESETS.morning.hemiGround.clone(),
    hemiIntensity: LIGHTING_PRESETS.morning.hemiIntensity,
    exposure: LIGHTING_PRESETS.morning.exposure,
    bloomStrength: LIGHTING_PRESETS.morning.bloomStrength,
    bloomThreshold: LIGHTING_PRESETS.morning.bloomThreshold,
    emissiveIntensity: LIGHTING_PRESETS.morning.emissiveIntensity,
    lanternMult: LIGHTING_PRESETS.morning.lanternMult,
    envIntensity: LIGHTING_PRESETS.morning.envIntensity,
    causticStrength: LIGHTING_PRESETS.morning.causticStrength,
    starAlpha: LIGHTING_PRESETS.morning.starAlpha,
    nightFactor: LIGHTING_PRESETS.morning.nightFactor,
    sunsetFactor: LIGHTING_PRESETS.morning.sunsetFactor,
  };

  let camLerpActive = false;
  const camTargetPos = CAMERA_PRESETS.overview.pos.clone();
  const camTargetLook = CAMERA_PRESETS.overview.target.clone();

  function applyLightingPreset(key, instant = false) {
    const preset = LIGHTING_PRESETS[key];
    if (!preset) return;
    targetLight = preset;
    document.body.setAttribute('data-theme', key);

    document.querySelectorAll('#lighting-controls .seg-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.preset === key);
    });

    if (instant) {
      liveLight.skyTop.copy(preset.skyTop);
      liveLight.skyMid.copy(preset.skyMid);
      liveLight.skyBot.copy(preset.skyBot);
      liveLight.fogColor.copy(preset.fogColor);
      liveLight.sunColor.copy(preset.sunColor);
      liveLight.sunIntensity = preset.sunIntensity;
      liveLight.sunPos.copy(preset.sunPos);
      liveLight.fillColor.copy(preset.fillColor);
      liveLight.fillIntensity = preset.fillIntensity;
      liveLight.rimColor.copy(preset.rimColor);
      liveLight.rimIntensity = preset.rimIntensity;
      liveLight.hemiSky.copy(preset.hemiSky);
      liveLight.hemiGround.copy(preset.hemiGround);
      liveLight.hemiIntensity = preset.hemiIntensity;
      liveLight.exposure = preset.exposure;
      liveLight.bloomStrength = preset.bloomStrength;
      liveLight.bloomThreshold = preset.bloomThreshold;
      liveLight.emissiveIntensity = preset.emissiveIntensity;
      liveLight.lanternMult = preset.lanternMult;
      liveLight.envIntensity = preset.envIntensity;
      liveLight.causticStrength = preset.causticStrength;
      liveLight.starAlpha = preset.starAlpha;
      liveLight.nightFactor = preset.nightFactor;
      liveLight.sunsetFactor = preset.sunsetFactor;
    }
  }

  function applyCameraPreset(key, instant = false) {
    const preset = CAMERA_PRESETS[key];
    if (!preset) return;
    document.querySelectorAll('#camera-controls .seg-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.cam === key);
    });

    if (instant) {
      camera.position.copy(preset.pos);
      controls.target.copy(preset.target);
      controls.update();
      camLerpActive = false;
    } else {
      camTargetPos.copy(preset.pos);
      camTargetLook.copy(preset.target);
      camLerpActive = true;
    }
  }

  controls.addEventListener('start', () => {
    camLerpActive = false;
  });

  // UI Wiring
  document.querySelectorAll('#lighting-controls .seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => applyLightingPreset(btn.dataset.preset));
  });

  document.querySelectorAll('#camera-controls .seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => applyCameraPreset(btn.dataset.cam));
  });

  const btnOrbit = document.getElementById('btn-orbit');
  btnOrbit.addEventListener('click', () => {
    controls.autoRotate = !controls.autoRotate;
    btnOrbit.classList.toggle('active', controls.autoRotate);
    btnOrbit.setAttribute('aria-pressed', String(controls.autoRotate));
  });

  const btnPetals = document.getElementById('btn-petals');
  let petalsOn = true;
  btnPetals.addEventListener('click', () => {
    petalsOn = !petalsOn;
    animated.setPetalsEnabled(petalsOn);
    btnPetals.classList.toggle('active', petalsOn);
    btnPetals.setAttribute('aria-pressed', String(petalsOn));
  });

  const btnGust = document.getElementById('btn-gust');
  if (btnGust) {
    btnGust.addEventListener('click', () => {
      if (!petalsOn) {
        petalsOn = true;
        animated.setPetalsEnabled(true);
        btnPetals.classList.add('active');
      }
      animated.triggerBlossomGust();
    });
  }

  const btnHud = document.getElementById('btn-hud');
  const toggleHud = () => {
    const hidden = document.body.classList.toggle('hud-hidden');
    btnHud.classList.toggle('active', hidden);
  };
  btnHud.addEventListener('click', toggleHud);

  window.addEventListener('keydown', (e) => {
    if (e.key === 'h' || e.key === 'H') toggleHud();
    if (e.key === '1') applyLightingPreset('morning');
    if (e.key === '2') applyLightingPreset('sunset');
    if (e.key === '3') applyLightingPreset('night');
    if (e.code === 'Space') {
      e.preventDefault();
      animated.triggerBlossomGust();
    }
  });

  // Optional URL query params (?preset=night&cam=pond&orbit=0)
  const params = new URLSearchParams(window.location.search);
  if (params.has('preset')) applyLightingPreset(params.get('preset'), true);
  if (params.has('cam')) applyCameraPreset(params.get('cam'), true);
  if (params.get('orbit') === '0') {
    controls.autoRotate = false;
    btnOrbit.classList.remove('active');
  }
  if (params.get('hud') === '0') {
    document.body.classList.add('hud-hidden');
  }

  window.__diorama = {
    applyLightingPreset,
    applyCameraPreset,
    triggerGust: () => animated.triggerBlossomGust(),
    stats: voxelResult.stats,
  };

  window.addEventListener('resize', () => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    composer.setSize(w, h);
    bloomPass.resolution.set(w, h);
  });

  const hintPill = document.getElementById('hint-pill');
  let hintDismissed = false;
  controls.addEventListener('start', () => {
    if (!hintDismissed && hintPill) {
      hintDismissed = true;
      hintPill.style.opacity = '0.35';
    }
  });

  requestAnimationFrame(() => {
    if (loadingOverlay) loadingOverlay.classList.add('hidden');
  });

  // ============================================================
  // Render Loop
  // ============================================================
  const clock = new THREE.Clock();

  function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.05);
    const elapsed = clock.elapsedTime;

    const lerpRate = 1.0 - Math.exp(-3.2 * dt);
    liveLight.skyTop.lerp(targetLight.skyTop, lerpRate);
    liveLight.skyMid.lerp(targetLight.skyMid, lerpRate);
    liveLight.skyBot.lerp(targetLight.skyBot, lerpRate);
    liveLight.fogColor.lerp(targetLight.fogColor, lerpRate);
    liveLight.sunColor.lerp(targetLight.sunColor, lerpRate);
    liveLight.sunPos.lerp(targetLight.sunPos, lerpRate);
    liveLight.fillColor.lerp(targetLight.fillColor, lerpRate);
    liveLight.rimColor.lerp(targetLight.rimColor, lerpRate);
    liveLight.hemiSky.lerp(targetLight.hemiSky, lerpRate);
    liveLight.hemiGround.lerp(targetLight.hemiGround, lerpRate);

    liveLight.sunIntensity += (targetLight.sunIntensity - liveLight.sunIntensity) * lerpRate;
    liveLight.fillIntensity += (targetLight.fillIntensity - liveLight.fillIntensity) * lerpRate;
    liveLight.rimIntensity += (targetLight.rimIntensity - liveLight.rimIntensity) * lerpRate;
    liveLight.hemiIntensity += (targetLight.hemiIntensity - liveLight.hemiIntensity) * lerpRate;
    liveLight.exposure += (targetLight.exposure - liveLight.exposure) * lerpRate;
    liveLight.bloomStrength += (targetLight.bloomStrength - liveLight.bloomStrength) * lerpRate;
    liveLight.bloomThreshold += (targetLight.bloomThreshold - liveLight.bloomThreshold) * lerpRate;
    liveLight.emissiveIntensity += (targetLight.emissiveIntensity - liveLight.emissiveIntensity) * lerpRate;
    liveLight.lanternMult += (targetLight.lanternMult - liveLight.lanternMult) * lerpRate;
    liveLight.envIntensity += (targetLight.envIntensity - liveLight.envIntensity) * lerpRate;
    liveLight.causticStrength += (targetLight.causticStrength - liveLight.causticStrength) * lerpRate;
    liveLight.starAlpha += (targetLight.starAlpha - liveLight.starAlpha) * lerpRate;
    liveLight.nightFactor += (targetLight.nightFactor - liveLight.nightFactor) * lerpRate;
    liveLight.sunsetFactor += (targetLight.sunsetFactor - liveLight.sunsetFactor) * lerpRate;

    skyUniforms.uTopColor.value.copy(liveLight.skyTop);
    skyUniforms.uMidColor.value.copy(liveLight.skyMid);
    skyUniforms.uBotColor.value.copy(liveLight.skyBot);
    skyUniforms.uStarAlpha.value = liveLight.starAlpha;
    skyUniforms.uTime.value = elapsed;

    scene.fog.color.copy(liveLight.fogColor);
    scene.environmentIntensity = liveLight.envIntensity;

    sunLight.color.copy(liveLight.sunColor);
    sunLight.intensity = liveLight.sunIntensity;
    sunLight.position.copy(liveLight.sunPos);

    fillLight.color.copy(liveLight.fillColor);
    fillLight.intensity = liveLight.fillIntensity;

    rimLight.color.copy(liveLight.rimColor);
    rimLight.intensity = liveLight.rimIntensity;

    hemiLight.color.copy(liveLight.hemiSky);
    hemiLight.groundColor.copy(liveLight.hemiGround);
    hemiLight.intensity = liveLight.hemiIntensity;

    renderer.toneMappingExposure = liveLight.exposure;
    bloomPass.strength = liveLight.bloomStrength;
    bloomPass.threshold = liveLight.bloomThreshold;

    const flicker = 1.0 + Math.sin(elapsed * 5.2) * 0.03 + Math.sin(elapsed * 9.7) * 0.02;
    voxelResult.materials.emissive.emissiveIntensity = liveLight.emissiveIntensity * flicker;

    for (let i = 0; i < lanternPointLights.length; i++) {
      const pl = lanternPointLights[i];
      const f = 1.0 + Math.sin(elapsed * 4.7 + i * 2.1) * 0.05;
      pl.intensity = pl.userData.baseIntensity * liveLight.lanternMult * f;
    }

    voxelResult.waterUniforms.uTime.value = elapsed;
    voxelResult.waterUniforms.uCausticStrength.value = liveLight.causticStrength;

    animated.setNightFactor(liveLight.nightFactor, liveLight.sunsetFactor);
    animated.update(elapsed, dt);

    if (camLerpActive) {
      const camRate = 1.0 - Math.exp(-4.5 * dt);
      camera.position.lerp(camTargetPos, camRate);
      controls.target.lerp(camTargetLook, camRate);
      if (
        camera.position.distanceTo(camTargetPos) < 0.05 &&
        controls.target.distanceTo(camTargetLook) < 0.05
      ) {
        camLerpActive = false;
      }
    }

    controls.update();
    composer.render();
  }

  animate();
}

init();
