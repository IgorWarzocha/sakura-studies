import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { seeded, voxelBatch } from './voxels.js';
import { buildTerrain, shadowUnderIsland, waterfall } from './terrain.js';
import { buildSakura, driftingPetals } from './sakura.js';
import { buildLandmarks, streamLife } from './landmarks.js';

const home = { target: [-.04, 1.76, .05], theta: .63, phi: 1.125, zoom: 1 };
const features = {
  sakura: { target: [-2.98, 3.58, -.73], theta: .66, phi: 1.16, zoom: 1.59 },
  torii: { target: [3.48, 1.78, -2.91], theta: .36, phi: 1.18, zoom: 2.44 },
  stream: { target: [1.40, .38, 2.35], theta: .76, phi: .89, zoom: 2.23 }
};

const palettes = {
  day: { sky:'#fff0eb', ground:'#7b9fa6', ambient:1.68, sun:'#fff0de', strength:2.28,
    fill:.79, lamp:.04, flame:0, exposure:.99 },
  dusk: { sky:'#a1acf5', ground:'#68679b', ambient:1.21, sun:'#ffb2c4', strength:1.05,
    fill:.64, lamp:1.93, flame:5.4, exposure:.96 }
};

export function mountGarden() {
  const viewer = document.querySelector('#viewer');
  const stage = document.querySelector('#stage');
  const status = document.querySelector('#scene-status');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.65));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  stage.append(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-10,10,7,-7,.1,100);
  const controls = setupOrbit(camera, renderer.domElement);
  const view = cameraMotion(camera, controls, reduced);
  const { animateGarden, lamp, flames } = populate(scene);
  const lighting = setupLighting(scene, renderer, lamp, flames);
  let visible = true;

  function resize() {
    const { clientWidth: w, clientHeight: h } = stage;
    if (!w || !h) return;
    const aspect = w / h;
    const vertical = Math.max(16.1, (w < 570 ? 17.6 : 18.75) / aspect);
    camera.top = vertical / 2;
    camera.bottom = -camera.top;
    camera.right = vertical * aspect / 2;
    camera.left = -camera.right;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    requestFrame();
  }

  const clock = new THREE.Clock();
  let frame;
  function requestFrame() {
    if (!frame && visible) frame = requestAnimationFrame(render);
  }
  function render(now) {
    frame = 0;
    const time = clock.getElapsedTime();
    const moving = view.update(now);
    const relighting = lighting.update(reduced.matches);
    controls.update();
    animateGarden(reduced.matches ? 12 : time);
    renderer.render(scene, camera);
    if (!reduced.matches || moving || relighting) requestFrame();
  }

  const setFeature = bindInterface(viewer, status, {
    focus: (feature, pointer) => {
      if (pointer && viewer.getBoundingClientRect().top < 0 && matchMedia('(max-width: 680px)').matches) {
        viewer.scrollIntoView({ block:'start', behavior:reduced.matches ? 'instant' : 'smooth' });
      }
      view.go(features[feature] ?? home);
      requestFrame();
    },
    adjust: action => { view.adjust(action); requestFrame(); },
    light: mode => { lighting.select(mode); requestFrame(); }
  });
  controls.addEventListener('start', () => { view.cancel(); setFeature(null); });
  controls.addEventListener('change', requestFrame);
  reduced.addEventListener('change', () => { controls.enableDamping = !reduced.matches; requestFrame(); });
  controls.enableDamping = !reduced.matches;

  new ResizeObserver(resize).observe(stage);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    requestFrame();
  }).observe(viewer);
  view.go(home, true);
  resize();
}

function setupOrbit(camera, canvas) {
  camera.position.set(9.5, 11.8, 15.3);
  const controls = new OrbitControls(camera, canvas);
  controls.enablePan = false;
  controls.rotateSpeed = .47;
  controls.zoomSpeed = .75;
  controls.dampingFactor = .14;
  controls.minPolarAngle = .28;
  controls.maxPolarAngle = 1.39;
  controls.minZoom = .72;
  controls.maxZoom = 2.9;
  return controls;
}

function cameraMotion(camera, controls, reduced) {
  const start = new THREE.Vector3(), end = new THREE.Vector3();
  let transition = null;

  function pose() {
    const orbit = new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target));
    return { target:controls.target.toArray(), theta:orbit.theta, phi:orbit.phi, zoom:camera.zoom };
  }

  function go(to, immediate = reduced.matches) {
    const from = pose();
    const thetaDelta = Math.atan2(Math.sin(to.theta-from.theta), Math.cos(to.theta-from.theta));
    start.fromArray(from.target);
    end.fromArray(to.target);
    transition = { from, to, thetaDelta, since:performance.now(), duration:immediate ? 0 : 570 };
    if (immediate) update(performance.now());
  }

  function update(now) {
    if (!transition) return false;
    const { from,to,thetaDelta,since,duration } = transition;
    const t = duration ? THREE.MathUtils.clamp((now-since)/duration,0,1) : 1;
    const eased = t*t*(3-2*t);
    if (t === 1) controls.target.copy(end);
    else controls.target.lerpVectors(start,end,eased);
    const theta = t === 1 ? to.theta : from.theta + thetaDelta*eased;
    camera.position.setFromSphericalCoords(22, THREE.MathUtils.lerp(from.phi,to.phi,eased), theta)
      .add(controls.target);
    camera.zoom = THREE.MathUtils.lerp(from.zoom,to.zoom,eased);
    camera.updateProjectionMatrix();
    if (t === 1) transition = null;
    return transition !== null;
  }

  function adjust(action) {
    const next = transition?.to ? { ...transition.to } : pose();
    if (action === 'reset') return go(home);
    if (action === 'turn') next.theta += Math.PI / 4;
    else next.zoom = THREE.MathUtils.clamp(next.zoom * (action === 'in' ? 1.24 : 1/1.24),controls.minZoom,controls.maxZoom);
    go(next);
  }

  return { go, update, adjust, cancel:() => { transition = null; } };
}

function setupLighting(scene, renderer, lamp, flames) {
  const sky = new THREE.HemisphereLight();
  const sun = new THREE.DirectionalLight();
  sun.position.set(-6.8,12.6,6.6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048,2048);
  Object.assign(sun.shadow.camera,{left:-10, right:10, top:10, bottom:-10, near:.5, far:35});
  sun.shadow.normalBias = .022;
  sun.shadow.bias = -.00017;
  const fill = new THREE.DirectionalLight('#c3d9ff');
  fill.position.set(4,5,-9);
  scene.add(sky,sun,fill);
  let current = 0;
  let goal = 0;
  const color = new THREE.Color();

  function apply() {
    const mix = field => THREE.MathUtils.lerp(palettes.day[field],palettes.dusk[field],current);
    const tint = (target,field) => target.set(palettes.day[field]).lerp(color.set(palettes.dusk[field]),current);
    tint(sky.color,'sky');
    tint(sky.groundColor,'ground');
    tint(sun.color,'sun');
    sky.intensity = mix('ambient');
    sun.intensity = mix('strength');
    fill.intensity = mix('fill');
    lamp.emissiveIntensity = mix('lamp');
    const candle = mix('flame');
    flames.forEach(flame => { flame.intensity = candle; });
    renderer.toneMappingExposure = mix('exposure');
  }
  apply();

  return {
    select: mode => { goal = mode === 'dusk' ? 1 : 0; },
    update(immediate) {
      if (current === goal) return false;
      current = immediate || Math.abs(current-goal)<.008 ? goal : THREE.MathUtils.lerp(current,goal,.093);
      apply();
      return current !== goal;
    }
  };
}

function populate(scene) {
  const solid = voxelBatch(scene);
  const water = voxelBatch(scene, new THREE.MeshStandardMaterial({ roughness:.40, metalness:.045 }));
  const lamp = new THREE.MeshStandardMaterial({ emissive:'#ffaf64', roughness:.82 });
  const lamps = voxelBatch(scene, lamp);
  buildTerrain(solid, water, seeded(8218));
  buildSakura(solid);
  const flames = buildLandmarks(solid, lamps, scene);
  solid.finish();
  water.finish({ cast:false });
  lamps.finish({ cast:false, receive:false });
  shadowUnderIsland(scene);
  const ambient = [streamLife(scene), waterfall(scene), driftingPetals(scene)];
  return { lamp, flames, animateGarden: t => ambient.forEach(animate => animate(t)) };
}

function bindInterface(viewer, status, actions) {
  const landmarks = [...document.querySelectorAll('[data-feature]')];
  const lights = [...viewer.querySelectorAll('[data-light]')];
  const views = [...viewer.querySelectorAll('[data-view]')];
  const fullscreen = views.find(button => button.dataset.view === 'expand');
  const mark = active => landmarks.forEach(button => {
    if (button.dataset.feature === active) button.setAttribute('aria-current','true');
    else button.removeAttribute('aria-current');
  });
  landmarks.forEach(button => button.addEventListener('click', event => {
    mark(button.dataset.feature);
    actions.focus(button.dataset.feature, event.detail > 0);
  }));
  lights.forEach(button => button.addEventListener('click', () => {
    const mode = button.dataset.light;
    viewer.dataset.palette = mode;
    lights.forEach(light => light.setAttribute('aria-pressed',String(button === light)));
    actions.light(mode);
  }));
  views.filter(button => button !== fullscreen).forEach(button => button.addEventListener('click', () => {
    if (button.dataset.view === 'reset') mark(null);
    actions.adjust(button.dataset.view);
  }));
  bindFullscreen(viewer, fullscreen, status);
  [...landmarks,...lights,...views].forEach(button => { button.disabled = false; });
  status.textContent = '';
  return mark;
}

function bindFullscreen(viewer, button, status) {
  if (!document.fullscreenEnabled) {
    button.hidden = true;
    return;
  }
  button.addEventListener('click', async () => {
    try {
      if (document.fullscreenElement === viewer) await document.exitFullscreen();
      else await viewer.requestFullscreen();
      status.textContent = '';
    } catch (error) {
      status.textContent = 'Fullscreen is not available in this browser.';
      console.error(error);
    }
  });
  document.addEventListener('fullscreenchange', () => {
    const expanded = document.fullscreenElement === viewer;
    const label = expanded ? 'Exit fullscreen' : 'Enter fullscreen';
    button.setAttribute('aria-label',label);
    button.title = label;
    button.querySelector('use').setAttribute('href',expanded ? '#collapse' : '#expand');
  });
}
