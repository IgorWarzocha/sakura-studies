import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

import {
  buildChunkedWorldMeshes,
  buildHorizonEnvironment,
  sampleWalkableFloor,
} from './voxelWorldEngine.js';
import {
  buildSakuraValley,
  WORLD_X,
  WORLD_Z,
  VOXEL_SCALE,
  WATER_Y,
} from './landscapeBuilder.js';
import { createWorldCreatures, gridToWorld } from './worldCreatures.js';

const loaderFill = document.getElementById('loader-fill');
const loaderStatus = document.getElementById('loader-status');
const loadingOverlay = document.getElementById('loading-overlay');

function setProgress(pct, text) {
  if (loaderFill) loaderFill.style.width = `${pct}%`;
  if (loaderStatus && text) loaderStatus.textContent = text;
}

// ============================================================
// Curated Atmospheric Lighting Presets (with Aerial Perspective Fog!)
// ============================================================
const LIGHTING_PRESETS = {
  morning: {
    skyTop: new THREE.Color(0x9fc8f2),
    skyMid: new THREE.Color(0xebd9e4),
    skyBot: new THREE.Color(0xfceae3),
    fogColor: new THREE.Color(0xe6dce4),
    fogDensity: 0.0034,
    cloudTint: new THREE.Color(0xfff9fb),
    outerLakeCol: new THREE.Color(0x52b0b5),
    sunColor: new THREE.Color(0xfff4e4),
    sunIntensity: 2.75,
    sunPos: new THREE.Vector3(36, 48, 28),
    fillColor: new THREE.Color(0xd2e4ff),
    fillIntensity: 0.8,
    rimColor: new THREE.Color(0xffdfeb),
    rimIntensity: 0.55,
    hemiSky: new THREE.Color(0xe8f3ff),
    hemiGround: new THREE.Color(0xd7c4c6),
    hemiIntensity: 1.05,
    exposure: 1.04,
    bloomStrength: 0.2,
    bloomThreshold: 0.9,
    emissiveIntensity: 0.82,
    lanternMult: 0.24,
    envIntensity: 0.42,
    causticStrength: 1.15,
    starAlpha: 0.0,
    nightFactor: 0.0,
    sunsetFactor: 0.0,
  },
  sunset: {
    skyTop: new THREE.Color(0x32244c),
    skyMid: new THREE.Color(0xc4606b),
    skyBot: new THREE.Color(0xffb578),
    fogColor: new THREE.Color(0xd3817b),
    fogDensity: 0.0052,
    cloudTint: new THREE.Color(0xffbfa0),
    outerLakeCol: new THREE.Color(0x6e6c88),
    sunColor: new THREE.Color(0xff9652),
    sunIntensity: 2.6,
    sunPos: new THREE.Vector3(-42, 20, 32),
    fillColor: new THREE.Color(0xa674c4),
    fillIntensity: 0.7,
    rimColor: new THREE.Color(0xffb276),
    rimIntensity: 0.8,
    hemiSky: new THREE.Color(0xffbca0),
    hemiGround: new THREE.Color(0x5a3850),
    hemiIntensity: 0.8,
    exposure: 1.02,
    bloomStrength: 0.36,
    bloomThreshold: 0.78,
    emissiveIntensity: 1.55,
    lanternMult: 1.15,
    envIntensity: 0.32,
    causticStrength: 0.7,
    starAlpha: 0.28,
    nightFactor: 0.0,
    sunsetFactor: 1.0,
  },
  night: {
    skyTop: new THREE.Color(0x080d20),
    skyMid: new THREE.Color(0x14203e),
    skyBot: new THREE.Color(0x232648),
    fogColor: new THREE.Color(0x131d38),
    fogDensity: 0.0056,
    cloudTint: new THREE.Color(0x36446b),
    outerLakeCol: new THREE.Color(0x1c3752),
    sunColor: new THREE.Color(0x8eb4ff),
    sunIntensity: 1.12,
    sunPos: new THREE.Vector3(-28, 44, -22),
    fillColor: new THREE.Color(0x4760a6),
    fillIntensity: 0.55,
    rimColor: new THREE.Color(0x7ca6ff),
    rimIntensity: 0.65,
    hemiSky: new THREE.Color(0x3a528a),
    hemiGround: new THREE.Color(0x1a1626),
    hemiIntensity: 0.58,
    exposure: 1.02,
    bloomStrength: 0.54,
    bloomThreshold: 0.68,
    emissiveIntensity: 2.3,
    lanternMult: 1.95,
    envIntensity: 0.18,
    causticStrength: 0.35,
    starAlpha: 1.0,
    nightFactor: 1.0,
    sunsetFactor: 0.0,
  },
};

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
    fog: false,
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
          ? mix(uMidColor, uTopColor, pow(h, 0.58))
          : mix(uMidColor, uBotColor, pow(-h, 0.5));

        if (uStarAlpha > 0.01 && h > 0.04) {
          vec3 g = floor(vDir * 165.0);
          float r = hash3(g);
          if (r > 0.992) {
            float tw = 0.55 + 0.45 * sin(uTime * 2.4 + r * 140.0);
            col += vec3(0.92, 0.95, 1.0) * tw * smoothstep(0.04, 0.28, h) * uStarAlpha * 0.95;
          }
          // Glowing Full Moon above Mt. Fuji in Moonlit Night!
          vec3 moonDir = normalize(vec3(0.18, 0.34, -0.92));
          float md = max(0.0, dot(vDir, moonDir));
          float disc = smoothstep(0.9972, 0.9985, md);
          float halo = pow(md, 20.0) * 0.28;
          col += (vec3(0.98, 0.97, 1.0) * disc + vec3(0.55, 0.72, 1.0) * halo) * uStarAlpha;
        }
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  return { dome: new THREE.Mesh(new THREE.SphereGeometry(360, 32, 24), mat), uniforms };
}

// ============================================================
// Main World Bootstrap
// ============================================================
function init() {
  setProgress(18, 'Sculpting valley terrain & Mirror Lake...');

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
  scene.fog = new THREE.FogExp2(LIGHTING_PRESETS.morning.fogColor, LIGHTING_PRESETS.morning.fogDensity);

  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = LIGHTING_PRESETS.morning.envIntensity;

  const camera = new THREE.PerspectiveCamera(56, width / height, 0.18, 480);

  // Aerial Orbit Controls (enabled when in Aerial mode)
  const orbitControls = new OrbitControls(camera, renderer.domElement);
  orbitControls.enableDamping = true;
  orbitControls.dampingFactor = 0.06;
  orbitControls.maxDistance = 88;
  orbitControls.minDistance = 7;
  orbitControls.maxPolarAngle = Math.PI * 0.48;
  orbitControls.enabled = false;

  // WebGL2 4x MSAA Post-Processing Composer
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

  // Studio Valley Lighting Rig with Crisp 4K Shadows covering the 56x56m Valley!
  const sunLight = new THREE.DirectionalLight(LIGHTING_PRESETS.morning.sunColor, LIGHTING_PRESETS.morning.sunIntensity);
  sunLight.position.copy(LIGHTING_PRESETS.morning.sunPos);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.width = 4096;
  sunLight.shadow.mapSize.height = 4096;
  sunLight.shadow.camera.near = 4;
  sunLight.shadow.camera.far = 140;
  const sBound = 36;
  sunLight.shadow.camera.left = -sBound;
  sunLight.shadow.camera.right = sBound;
  sunLight.shadow.camera.top = sBound;
  sunLight.shadow.camera.bottom = -sBound;
  sunLight.shadow.bias = -0.00035;
  sunLight.shadow.normalBias = 0.03;
  scene.add(sunLight);

  const fillLight = new THREE.DirectionalLight(LIGHTING_PRESETS.morning.fillColor, LIGHTING_PRESETS.morning.fillIntensity);
  fillLight.position.set(-34, 24, -28);
  scene.add(fillLight);

  const rimLight = new THREE.DirectionalLight(LIGHTING_PRESETS.morning.rimColor, LIGHTING_PRESETS.morning.rimIntensity);
  rimLight.position.set(-22, 30, -40);
  scene.add(rimLight);

  const hemiLight = new THREE.HemisphereLight(
    LIGHTING_PRESETS.morning.hemiSky,
    LIGHTING_PRESETS.morning.hemiGround,
    LIGHTING_PRESETS.morning.hemiIntensity
  );
  scene.add(hemiLight);

  // Build 224x104x224 Explorable Valley
  setProgress(42, 'Carving Torii Avenue, Pagoda & Millennium Sakura...');
  const { grid, metadata } = buildSakuraValley();

  setProgress(68, 'Meshing chunks & baking soft sky occlusion...');
  const worldResult = buildChunkedWorldMeshes(grid, VOXEL_SCALE, WATER_Y);
  scene.add(worldResult.group);

  setProgress(84, 'Raising distant mountains & snow-capped Mt. Fuji...');
  const horizon = buildHorizonEnvironment(scene, WORLD_X * 0.5 * VOXEL_SCALE, (WATER_Y + 0.5) * VOXEL_SCALE);

  // Add warm local point lights to key valley lanterns, Tea House & Pagoda!
  const lanternPointLights = metadata.lanternLights.map((info) => {
    const pl = new THREE.PointLight(info.color, info.intensity * 0.25, info.distance, 1.65);
    pl.position.copy(gridToWorld(info.x, info.y, info.z));
    pl.userData.baseIntensity = info.intensity;
    scene.add(pl);
    return pl;
  });

  setProgress(95, 'Awakening koi, cranes, petals & fireflies...');
  const creatures = createWorldCreatures(scene, metadata);

  // Subtle Click-to-Walk Destination Blossom Ring Indicator
  const destGeo = new THREE.RingGeometry(0.28, 0.42, 24);
  destGeo.rotateX(-Math.PI / 2);
  const destMat = new THREE.MeshBasicMaterial({
    color: 0xffd0df,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
  });
  const walkMarker = new THREE.Mesh(destGeo, destMat);
  walkMarker.visible = false;
  walkMarker.renderOrder = 4;
  scene.add(walkMarker);

  // ============================================================
  // Player Walker State & Dual-Mode Controller (Walk + Aerial Orbit)
  // ============================================================
  let navMode = 'walk'; // 'walk' | 'orbit'
  const EYE_HEIGHT = 1.68; // Human explorer eye height in meters (6.7 voxels)

  const player = {
    x: 0,
    z: 0,
    footGridY: 17,
    smoothY: 17 * VOXEL_SCALE,
    velY: 0,
    onGround: true,
    yaw: 0,
    pitch: 0.05,
    bobPhase: 0,
    clickTarget: null, // { x, z } for effortless Click-to-Walk strolling!
  };

  // Smooth aerial camera transition
  let aerialLerp = false;
  const aerialTargetPos = new THREE.Vector3(-16, 14, 34);
  const aerialTargetLook = new THREE.Vector3(0, 7, -4);

  const keys = { w: false, a: false, s: false, d: false, shift: false, up: false, down: false, left: false, right: false };

  function placeWalkerAt(spot) {
    const wp = gridToWorld(spot.gx, spot.gy, spot.gz);
    const probe = sampleWalkableFloor(grid, wp.x, wp.z, spot.gy, VOXEL_SCALE);
    player.x = wp.x;
    player.z = wp.z;
    player.footGridY = probe.walkable ? probe.floorY : spot.gy;
    player.smoothY = player.footGridY * VOXEL_SCALE;
    player.velY = 0;
    player.onGround = true;
    player.yaw = spot.yaw;
    player.pitch = spot.pitch;
    player.clickTarget = null;
    walkMarker.visible = false;
    syncWalkCamera();
  }

  function syncWalkCamera() {
    const bob = player.onGround ? Math.sin(player.bobPhase) * 0.045 : 0;
    camera.position.set(player.x, player.smoothY + EYE_HEIGHT + bob, player.z);
    camera.rotation.order = 'YXZ';
    camera.rotation.y = player.yaw;
    camera.rotation.x = player.pitch;
    camera.rotation.z = 0;
  }

  // Spawn at iconic Torii Avenue vista!
  placeWalkerAt(metadata.landmarks.torii.walk);

  // Mode Switching
  const modeBadge = document.getElementById('mode-badge');
  const hintText = document.getElementById('hint-text');

  function setNavMode(mode, instant = false) {
    navMode = mode;
    document.body.setAttribute('data-mode', mode);
    document.querySelectorAll('#mode-controls .seg-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.mode === mode);
    });

    if (mode === 'walk') {
      orbitControls.enabled = false;
      camera.fov = 56;
      camera.updateProjectionMatrix();
      if (modeBadge) modeBadge.textContent = 'Explore';
      if (hintText) hintText.textContent = 'WASD to walk · Drag or double-click to look · Click path to stroll';
      syncWalkCamera();
    } else {
      if (document.pointerLockElement === renderer.domElement) document.exitPointerLock();
      player.clickTarget = null;
      walkMarker.visible = false;
      orbitControls.enabled = true;
      camera.fov = 40;
      camera.updateProjectionMatrix();
      if (modeBadge) modeBadge.textContent = 'Aerial';
      if (hintText) hintText.textContent = 'Drag to orbit · Scroll to zoom · Right-drag to pan';

      if (instant) {
        camera.position.copy(aerialTargetPos);
        orbitControls.target.copy(aerialTargetLook);
        orbitControls.update();
        aerialLerp = false;
      } else {
        // Lift gracefully above player's current location!
        aerialTargetPos.set(player.x + 12, Math.max(14, player.smoothY + 12), player.z + 18);
        aerialTargetLook.set(player.x * 0.4, player.smoothY + 2.5, player.z * 0.4 - 4);
        aerialLerp = true;
      }
    }
  }

  function travelToLandmark(spotKey, instant = false) {
    const lm = metadata.landmarks[spotKey];
    if (!lm) return;
    document.querySelectorAll('#landmark-controls .seg-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.spot === spotKey);
    });
    if (navMode === 'walk') {
      placeWalkerAt(lm.walk);
    } else {
      aerialTargetPos.set(...lm.aerial.pos);
      aerialTargetLook.set(...lm.aerial.target);
      if (instant) {
        camera.position.copy(aerialTargetPos);
        orbitControls.target.copy(aerialTargetLook);
        orbitControls.update();
        aerialLerp = false;
      } else {
        aerialLerp = true;
      }
    }
  }

  // ============================================================
  // Mouse Look (Drag OR Double-Click Pointer Lock) + Click-to-Walk + Pond Ripples!
  // ============================================================
  let isDragging = false;
  let dragMoved = 0;
  let lastMouse = { x: 0, y: 0 };
  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2();

  renderer.domElement.addEventListener('pointerdown', (e) => {
    if (navMode !== 'walk' || e.button !== 0) return;
    isDragging = true;
    dragMoved = 0;
    lastMouse = { x: e.clientX, y: e.clientY };
  });

  window.addEventListener('pointermove', (e) => {
    if (navMode !== 'walk') return;

    if (document.pointerLockElement === renderer.domElement) {
      player.yaw -= e.movementX * 0.0022;
      player.pitch = Math.max(-1.15, Math.min(1.15, player.pitch - e.movementY * 0.0022));
      return;
    }

    if (!isDragging) return;
    const dx = e.clientX - lastMouse.x;
    const dy = e.clientY - lastMouse.y;
    lastMouse = { x: e.clientX, y: e.clientY };
    dragMoved += Math.hypot(dx, dy);

    player.yaw -= dx * 0.0032;
    player.pitch = Math.max(-1.15, Math.min(1.15, player.pitch - dy * 0.0032));
  });

  window.addEventListener('pointerup', (e) => {
    const wasClick = isDragging && dragMoved < 6;
    isDragging = false;
    if (!wasClick) return;

    // Raycast world for Click-to-Walk, Pond Ripples, or Sakura Breeze!
    pointerNdc.x = (e.clientX / window.innerWidth) * 2 - 1;
    pointerNdc.y = -(e.clientY / window.innerHeight) * 2 + 1;
    raycaster.setFromCamera(pointerNdc, camera);
    const hits = raycaster.intersectObjects(worldResult.group.children, false);
    if (hits.length === 0) return;

    const hit = hits[0];
    if (hit.object.name === 'world-water') {
      creatures.spawnRippleAtWorld(hit.point.x, hit.point.z);
    } else if (navMode === 'walk' && hit.face && hit.face.normal.y > 0.6) {
      // Check if clicked ground is walkable — smoothly stroll there!
      const probe = sampleWalkableFloor(grid, hit.point.x, hit.point.z, hit.point.y / VOXEL_SCALE + 1, VOXEL_SCALE);
      if (probe.walkable) {
        player.clickTarget = { x: hit.point.x, z: hit.point.z };
        walkMarker.position.set(hit.point.x, probe.floorY * VOXEL_SCALE + 0.06, hit.point.z);
        walkMarker.visible = true;
      } else if (hit.point.y > 10.5) {
        creatures.triggerBlossomGust();
      }
    }
  });

  renderer.domElement.addEventListener('dblclick', () => {
    if (navMode === 'walk' && document.pointerLockElement !== renderer.domElement) {
      renderer.domElement.requestPointerLock?.();
    }
  });

  document.addEventListener('pointerlockchange', () => {
    const locked = document.pointerLockElement === renderer.domElement;
    document.body.classList.toggle('pointer-locked', locked);
  });

  orbitControls.addEventListener('start', () => {
    aerialLerp = false;
  });

  // Keyboard Navigation
  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (k === 'w') keys.w = true;
    if (k === 'a') keys.a = true;
    if (k === 's') keys.s = true;
    if (k === 'd') keys.d = true;
    if (k === 'arrowup') keys.up = true;
    if (k === 'arrowdown') keys.down = true;
    if (k === 'arrowleft') keys.left = true;
    if (k === 'arrowright') keys.right = true;
    if (e.key === 'Shift') keys.shift = true;

    if (e.code === 'Space' && navMode === 'walk' && player.onGround) {
      e.preventDefault();
      player.velY = 5.4;
      player.onGround = false;
    }
    if (k === 'b') creatures.triggerBlossomGust();
    if (k === 'h') toggleHud();
    if (k === '1') applyLightingPreset('morning');
    if (k === '2') applyLightingPreset('sunset');
    if (k === '3') applyLightingPreset('night');
    if (k === 'm') setNavMode(navMode === 'walk' ? 'orbit' : 'walk');
  });

  window.addEventListener('keyup', (e) => {
    const k = e.key.toLowerCase();
    if (k === 'w') keys.w = false;
    if (k === 'a') keys.a = false;
    if (k === 's') keys.s = false;
    if (k === 'd') keys.d = false;
    if (k === 'arrowup') keys.up = false;
    if (k === 'arrowdown') keys.down = false;
    if (k === 'arrowleft') keys.left = false;
    if (k === 'arrowright') keys.right = false;
    if (e.key === 'Shift') keys.shift = false;
  });

  // ============================================================
  // Smooth Lighting Transitions & Zone Arrival Detection
  // ============================================================
  let targetLight = LIGHTING_PRESETS.morning;
  const liveLight = {
    skyTop: LIGHTING_PRESETS.morning.skyTop.clone(),
    skyMid: LIGHTING_PRESETS.morning.skyMid.clone(),
    skyBot: LIGHTING_PRESETS.morning.skyBot.clone(),
    fogColor: LIGHTING_PRESETS.morning.fogColor.clone(),
    fogDensity: LIGHTING_PRESETS.morning.fogDensity,
    cloudTint: LIGHTING_PRESETS.morning.cloudTint.clone(),
    outerLakeCol: LIGHTING_PRESETS.morning.outerLakeCol.clone(),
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

  function applyLightingPreset(key, instant = false) {
    const p = LIGHTING_PRESETS[key];
    if (!p) return;
    targetLight = p;
    document.body.setAttribute('data-theme', key);
    document.querySelectorAll('#lighting-controls .seg-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.preset === key);
    });
    if (instant) {
      liveLight.skyTop.copy(p.skyTop);
      liveLight.skyMid.copy(p.skyMid);
      liveLight.skyBot.copy(p.skyBot);
      liveLight.fogColor.copy(p.fogColor);
      liveLight.fogDensity = p.fogDensity;
      liveLight.cloudTint.copy(p.cloudTint);
      liveLight.outerLakeCol.copy(p.outerLakeCol);
      liveLight.sunColor.copy(p.sunColor);
      liveLight.sunIntensity = p.sunIntensity;
      liveLight.sunPos.copy(p.sunPos);
      liveLight.fillColor.copy(p.fillColor);
      liveLight.fillIntensity = p.fillIntensity;
      liveLight.rimColor.copy(p.rimColor);
      liveLight.rimIntensity = p.rimIntensity;
      liveLight.hemiSky.copy(p.hemiSky);
      liveLight.hemiGround.copy(p.hemiGround);
      liveLight.hemiIntensity = p.hemiIntensity;
      liveLight.exposure = p.exposure;
      liveLight.bloomStrength = p.bloomStrength;
      liveLight.bloomThreshold = p.bloomThreshold;
      liveLight.emissiveIntensity = p.emissiveIntensity;
      liveLight.lanternMult = p.lanternMult;
      liveLight.envIntensity = p.envIntensity;
      liveLight.causticStrength = p.causticStrength;
      liveLight.starAlpha = p.starAlpha;
      liveLight.nightFactor = p.nightFactor;
      liveLight.sunsetFactor = p.sunsetFactor;
    }
  }

  // Zone Discovery Banner
  const zoneSubtitle = document.getElementById('zone-subtitle');
  const zoneBanner = document.getElementById('zone-banner');
  const bannerJp = document.getElementById('banner-jp');
  const bannerEn = document.getElementById('banner-en');
  let activeZoneId = 'torii';
  let bannerTimer = null;

  function checkCurrentZone() {
    const gx = player.x / VOXEL_SCALE + WORLD_X * 0.5;
    const gz = player.z / VOXEL_SCALE + WORLD_Z * 0.5;
    let best = null;
    let bestD = Infinity;
    for (const z of metadata.zones) {
      const d = Math.hypot(gx - z.x, gz - z.z);
      if (d < z.r && d < bestD) {
        best = z;
        bestD = d;
      }
    }
    if (best && best.id !== activeZoneId) {
      activeZoneId = best.id;
      if (zoneSubtitle) zoneSubtitle.textContent = `${best.jp} · ${best.en}`;
      if (bannerJp) bannerJp.textContent = best.jp;
      if (bannerEn) bannerEn.textContent = best.en;
      if (zoneBanner) {
        zoneBanner.classList.add('visible');
        clearTimeout(bannerTimer);
        bannerTimer = setTimeout(() => zoneBanner.classList.remove('visible'), 2600);
      }
      document.querySelectorAll('#landmark-controls .seg-btn').forEach((b) => {
        b.classList.toggle('active', b.dataset.spot === best.id);
      });
    }
  }

  // UI Event Wiring
  document.querySelectorAll('#mode-controls .seg-btn').forEach((b) => {
    b.addEventListener('click', () => setNavMode(b.dataset.mode));
  });
  document.querySelectorAll('#lighting-controls .seg-btn').forEach((b) => {
    b.addEventListener('click', () => applyLightingPreset(b.dataset.preset));
  });
  document.querySelectorAll('#landmark-controls .seg-btn').forEach((b) => {
    b.addEventListener('click', () => travelToLandmark(b.dataset.spot));
  });

  const btnGust = document.getElementById('btn-gust');
  if (btnGust) btnGust.addEventListener('click', () => creatures.triggerBlossomGust());

  const btnHud = document.getElementById('btn-hud');
  function toggleHud() {
    const hidden = document.body.classList.toggle('hud-hidden');
    if (btnHud) btnHud.classList.toggle('active', hidden);
  }
  if (btnHud) btnHud.addEventListener('click', toggleHud);

  // URL Query Parameters (?mode=orbit&preset=night&spot=pagoda)
  const params = new URLSearchParams(window.location.search);
  if (params.has('preset')) applyLightingPreset(params.get('preset'), true);
  if (params.has('mode')) setNavMode(params.get('mode'), true);
  if (params.has('spot')) travelToLandmark(params.get('spot'), true);
  if (params.get('hud') === '0') document.body.classList.add('hud-hidden');

  window.__landscape = {
    applyLightingPreset,
    setNavMode,
    travelToLandmark,
    triggerGust: () => creatures.triggerBlossomGust(),
    stats: worldResult.stats,
  };

  window.addEventListener('resize', () => {
    const w = window.innerWidth, h = window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    composer.setSize(w, h);
    bloomPass.resolution.set(w, h);
  });

  setProgress(100, 'Welcome to Sakura Valley');
  requestAnimationFrame(() => {
    if (loadingOverlay) loadingOverlay.classList.add('hidden');
  });

  // ============================================================
  // Frame Update Loop
  // ============================================================
  const clock = new THREE.Clock();

  function updateWalker(dt) {
    let moveForward = (keys.w || keys.up ? 1 : 0) - (keys.s || keys.down ? 1 : 0);
    let moveRight = (keys.d || keys.right ? 1 : 0) - (keys.a || keys.left ? 1 : 0);

    let vx = 0, vz = 0;
    const speed = keys.shift ? 8.2 : 4.8;

    if (moveForward !== 0 || moveRight !== 0) {
      // Manual keyboard input overrides click-to-walk
      player.clickTarget = null;
      walkMarker.visible = false;
      const len = Math.hypot(moveForward, moveRight);
      moveForward /= len;
      moveRight /= len;

      const sinY = Math.sin(player.yaw);
      const cosY = Math.cos(player.yaw);
      vx = (-sinY * moveForward + cosY * moveRight) * speed;
      vz = (-cosY * moveForward - sinY * moveRight) * speed;
    } else if (player.clickTarget) {
      const dx = player.clickTarget.x - player.x;
      const dz = player.clickTarget.z - player.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.45) {
        player.clickTarget = null;
        walkMarker.visible = false;
      } else {
        const strollSpeed = 4.6;
        vx = (dx / dist) * strollSpeed;
        vz = (dz / dist) * strollSpeed;
      }
    }

    // Attempt X and Z movement independently for smooth wall/shoreline sliding!
    const nextX = player.x + vx * dt;
    const nextZ = player.z + vz * dt;
    let moved = false;

    const probeX = sampleWalkableFloor(grid, nextX, player.z, player.footGridY, VOXEL_SCALE);
    if (probeX.walkable) {
      player.x = nextX;
      player.footGridY = probeX.floorY;
      moved = Math.abs(vx) > 0.05;
    }
    const probeZ = sampleWalkableFloor(grid, player.x, nextZ, player.footGridY, VOXEL_SCALE);
    if (probeZ.walkable) {
      player.z = nextZ;
      player.footGridY = probeZ.floorY;
      moved = moved || Math.abs(vz) > 0.05;
    } else if (!probeX.walkable && player.clickTarget) {
      // Gently stop click-to-walk if blocked by shoreline/wall
      player.clickTarget = null;
      walkMarker.visible = false;
    }

    // Smooth vertical stepping & optional jump gravity
    const targetGroundWorldY = player.footGridY * VOXEL_SCALE;
    if (!player.onGround || player.velY > 0) {
      player.velY -= 15.0 * dt;
      player.smoothY += player.velY * dt;
      if (player.smoothY <= targetGroundWorldY) {
        player.smoothY = targetGroundWorldY;
        player.velY = 0;
        player.onGround = true;
      }
    } else {
      player.smoothY += (targetGroundWorldY - player.smoothY) * (1.0 - Math.exp(-14.0 * dt));
    }

    if (moved && player.onGround) {
      player.bobPhase += dt * (keys.shift ? 11.5 : 8.2);
    }

    if (walkMarker.visible) {
      walkMarker.scale.setScalar(0.88 + Math.sin(clock.elapsedTime * 5.0) * 0.14);
    }

    syncWalkCamera();
    checkCurrentZone();
  }

  function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.05);
    const elapsed = clock.elapsedTime;

    // Smoothly interpolate lighting & atmosphere
    const lr = 1.0 - Math.exp(-3.0 * dt);
    liveLight.skyTop.lerp(targetLight.skyTop, lr);
    liveLight.skyMid.lerp(targetLight.skyMid, lr);
    liveLight.skyBot.lerp(targetLight.skyBot, lr);
    liveLight.fogColor.lerp(targetLight.fogColor, lr);
    liveLight.cloudTint.lerp(targetLight.cloudTint, lr);
    liveLight.outerLakeCol.lerp(targetLight.outerLakeCol, lr);
    liveLight.sunColor.lerp(targetLight.sunColor, lr);
    liveLight.sunPos.lerp(targetLight.sunPos, lr);
    liveLight.fillColor.lerp(targetLight.fillColor, lr);
    liveLight.rimColor.lerp(targetLight.rimColor, lr);
    liveLight.hemiSky.lerp(targetLight.hemiSky, lr);
    liveLight.hemiGround.lerp(targetLight.hemiGround, lr);

    liveLight.fogDensity += (targetLight.fogDensity - liveLight.fogDensity) * lr;
    liveLight.sunIntensity += (targetLight.sunIntensity - liveLight.sunIntensity) * lr;
    liveLight.fillIntensity += (targetLight.fillIntensity - liveLight.fillIntensity) * lr;
    liveLight.rimIntensity += (targetLight.rimIntensity - liveLight.rimIntensity) * lr;
    liveLight.hemiIntensity += (targetLight.hemiIntensity - liveLight.hemiIntensity) * lr;
    liveLight.exposure += (targetLight.exposure - liveLight.exposure) * lr;
    liveLight.bloomStrength += (targetLight.bloomStrength - liveLight.bloomStrength) * lr;
    liveLight.bloomThreshold += (targetLight.bloomThreshold - liveLight.bloomThreshold) * lr;
    liveLight.emissiveIntensity += (targetLight.emissiveIntensity - liveLight.emissiveIntensity) * lr;
    liveLight.lanternMult += (targetLight.lanternMult - liveLight.lanternMult) * lr;
    liveLight.envIntensity += (targetLight.envIntensity - liveLight.envIntensity) * lr;
    liveLight.causticStrength += (targetLight.causticStrength - liveLight.causticStrength) * lr;
    liveLight.starAlpha += (targetLight.starAlpha - liveLight.starAlpha) * lr;
    liveLight.nightFactor += (targetLight.nightFactor - liveLight.nightFactor) * lr;
    liveLight.sunsetFactor += (targetLight.sunsetFactor - liveLight.sunsetFactor) * lr;

    skyUniforms.uTopColor.value.copy(liveLight.skyTop);
    skyUniforms.uMidColor.value.copy(liveLight.skyMid);
    skyUniforms.uBotColor.value.copy(liveLight.skyBot);
    skyUniforms.uStarAlpha.value = liveLight.starAlpha;
    skyUniforms.uTime.value = elapsed;

    scene.fog.color.copy(liveLight.fogColor);
    scene.fog.density = liveLight.fogDensity;
    scene.environmentIntensity = liveLight.envIntensity;
    horizon.outerWaterMat.color.copy(liveLight.outerLakeCol);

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
    worldResult.materials.emissive.emissiveIntensity = liveLight.emissiveIntensity * flicker;
    for (let i = 0; i < lanternPointLights.length; i++) {
      const pl = lanternPointLights[i];
      pl.intensity = pl.userData.baseIntensity * liveLight.lanternMult * (1.0 + Math.sin(elapsed * 4.7 + i * 2.1) * 0.05);
    }

    worldResult.waterUniforms.uTime.value = elapsed;
    worldResult.waterUniforms.uCausticStrength.value = liveLight.causticStrength;

    creatures.setAtmosphere(liveLight.nightFactor, liveLight.sunsetFactor, liveLight.cloudTint);
    creatures.update(elapsed, dt);

    // Keep sky dome centered on camera so horizon feels infinite
    skyDome.position.copy(camera.position);

    if (navMode === 'walk') {
      updateWalker(dt);
    } else {
      if (aerialLerp) {
        const cr = 1.0 - Math.exp(-4.2 * dt);
        camera.position.lerp(aerialTargetPos, cr);
        orbitControls.target.lerp(aerialTargetLook, cr);
        if (camera.position.distanceTo(aerialTargetPos) < 0.08 && orbitControls.target.distanceTo(aerialTargetLook) < 0.08) {
          aerialLerp = false;
        }
      }
      orbitControls.update();
    }

    composer.render();
  }

  animate();
}

init();
