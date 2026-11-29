import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createGarden } from './garden.js';

const container = document.querySelector('#scene');
const loading = document.querySelector('#loading');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const toastElement = document.querySelector('#toast');
let toastTimeout;
function toast(message) {
  toastElement.textContent = message;
  toastElement.classList.add('visible');
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => toastElement.classList.remove('visible'), 3200);
}

function initializeWorld() {
  const scene = new THREE.Scene();
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(Math.min(Math.max(window.devicePixelRatio, 1.5), 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.04;
  container.appendChild(renderer.domElement);
  const environment = new RoomEnvironment();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(environment, .05).texture;
  scene.environmentIntensity = .22;
  environment.dispose();
  pmrem.dispose();
  const camera = new THREE.OrthographicCamera(-8, 8, 8, -8, .1, 100);
  const home = new THREE.Vector3(11, 9, 15);
  camera.position.copy(home);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(0, 1.85, 0);
  controls.enableDamping = true;
  controls.dampingFactor = .065;
  controls.enablePan = false;
  controls.minPolarAngle = .35;
  controls.maxPolarAngle = Math.PI / 2.15;
  controls.minZoom = .7;
  controls.maxZoom = 2;
  controls.rotateSpeed = .65;
  controls.zoomSpeed = .7;
  controls.update();
  const hemisphere = new THREE.HemisphereLight('#fff6e8', '#7a816b', 1.5);
  scene.add(hemisphere);
  const sun = new THREE.DirectionalLight('#fff0da', 2.7);
  sun.position.set(-3, 10, 6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, near: .5, far: 35 });
  sun.shadow.normalBias = .035;
  sun.shadow.bias = -.00015;
  sun.shadow.radius = 4;
  scene.add(sun);
  const fill = new THREE.DirectionalLight('#ffd5dc', .8);
  fill.position.set(6, 5, -6);
  scene.add(fill);
  // Transparent shadow catchers let the page own the background in both modes.
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.ShadowMaterial({ color: '#434b3e', opacity: .15 }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = -1.32;
  shadow.receiveShadow = true;
  scene.add(shadow);
  const contactCanvas = document.createElement('canvas');
  contactCanvas.width = contactCanvas.height = 256;
  const context = contactCanvas.getContext('2d');
  const gradient = context.createRadialGradient(128, 128, 35, 128, 128, 128);
  gradient.addColorStop(0, '#303e3060');
  gradient.addColorStop(.65, '#303e3028');
  gradient.addColorStop(1, '#303e3000');
  context.fillStyle = gradient;
  context.fillRect(0, 0, 256, 256);
  const contact = new THREE.Mesh(new THREE.PlaneGeometry(13, 10.5), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(contactCanvas), transparent: true, depthWrite: false, toneMapped: false }));
  contact.rotation.x = -Math.PI / 2;
  contact.position.y = -1.31;
  scene.add(contact);
  const garden = createGarden(scene);
  renderer.shadowMap.needsUpdate = true;
  let night = false;
  function resize() {
    const width = container.clientWidth, height = container.clientHeight;
    const aspect = width / height;
    const span = Math.max(6.15, 6.7 / aspect);
    camera.left = -span * aspect;
    camera.right = span * aspect;
    camera.top = span;
    camera.bottom = -span;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height);
  }
  new ResizeObserver(resize).observe(container);
  resize();
  const clock = new THREE.Clock();
  let time = 0;
  function frame() {
    const elapsed = clock.getDelta();
    const delta = Math.min(elapsed, .05);
    if (!document.hidden) {
      if (!reducedMotion.matches) time += delta;
      controls.update();
      garden.update(time, delta, !reducedMotion.matches);
      const blend = reducedMotion.matches ? 1 : 1 - Math.exp(-elapsed * 5);
      hemisphere.intensity = THREE.MathUtils.lerp(hemisphere.intensity, night ? .48 : 1.5, blend);
      sun.intensity = THREE.MathUtils.lerp(sun.intensity, night ? .5 : 2.7, blend);
      sun.color.lerp(new THREE.Color(night ? '#a6bbf4' : '#fff0da'), blend);
      scene.environmentIntensity = THREE.MathUtils.lerp(scene.environmentIntensity, night ? .06 : .22, blend);
      renderer.render(scene, camera);
    }
  }
  renderer.setAnimationLoop(frame);
  loading.remove();
  function setTime(nextNight) {
    night = nextNight;
    document.body.classList.toggle('night', night);
    document.querySelector('meta[name="theme-color"]').content = night ? '#242b32' : '#f4f2eb';
    for (const id of ['day', 'night']) {
      const selected = (id === 'night') === night;
      document.getElementById(id).classList.toggle('selected', selected);
      document.getElementById(id).setAttribute('aria-pressed', String(selected));
    }
    garden.setNight(night);
  }
  document.querySelector('#day').onclick = () => setTime(false);
  document.querySelector('#night').onclick = () => setTime(true);
  const petalsButton = document.querySelector('#petals');
  garden.petals.visible = !reducedMotion.matches;
  petalsButton.classList.toggle('active', garden.petals.visible);
  petalsButton.setAttribute('aria-pressed', String(garden.petals.visible));
  petalsButton.onclick = () => {
    garden.petals.visible = !garden.petals.visible;
    petalsButton.classList.toggle('active', garden.petals.visible);
    petalsButton.setAttribute('aria-pressed', String(garden.petals.visible));
  };
  document.querySelector('#reset').onclick = () => {
    camera.position.copy(home);
    controls.target.set(0, 1.85, 0);
    camera.zoom = 1;
    camera.updateProjectionMatrix();
    controls.update();
    toast('Back to a little stillness.');
  };
  document.querySelector('#explore').onclick = () => {
    document.body.classList.add('immersive');
    document.querySelector('#leave-immersive').hidden = false;
    container.focus({ preventScroll: true });
    camera.zoom = 1;
    camera.updateProjectionMatrix();
    toast('Drag to wander. Use arrow keys to orbit.');
  };
  function leaveImmersive() {
    document.body.classList.remove('immersive');
    document.querySelector('#leave-immersive').hidden = true;
    document.querySelector('#explore').focus({ preventScroll: true });
  }
  document.querySelector('#leave-immersive').onclick = leaveImmersive;
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && document.body.classList.contains('immersive') && !document.querySelector('dialog').open) leaveImmersive();
  });
  container.addEventListener('keydown', (event) => {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', '+', '=', '-'].includes(event.key)) return;
    event.preventDefault();
    if (['+', '=', '-'].includes(event.key)) {
      camera.zoom = THREE.MathUtils.clamp(camera.zoom + (event.key === '-' ? -.1 : .1), controls.minZoom, controls.maxZoom);
      camera.updateProjectionMatrix();
    } else {
      const offset = camera.position.clone().sub(controls.target);
      const spherical = new THREE.Spherical().setFromVector3(offset);
      if (event.key === 'ArrowLeft') spherical.theta -= .12;
      if (event.key === 'ArrowRight') spherical.theta += .12;
      if (event.key === 'ArrowUp') spherical.phi -= .08;
      if (event.key === 'ArrowDown') spherical.phi += .08;
      spherical.phi = THREE.MathUtils.clamp(spherical.phi, controls.minPolarAngle, controls.maxPolarAngle);
      camera.position.copy(controls.target).add(new THREE.Vector3().setFromSpherical(spherical));
      controls.update();
    }
  });
  document.querySelector('#capture').onclick = () => {
    renderer.render(scene, camera);
    const postcard = document.createElement('canvas');
    postcard.width = renderer.domElement.width;
    postcard.height = renderer.domElement.height;
    const context = postcard.getContext('2d');
    context.fillStyle = getComputedStyle(document.body).backgroundColor;
    context.fillRect(0, 0, postcard.width, postcard.height);
    context.drawImage(renderer.domElement, 0, 0);
    postcard.toBlob((blob) => {
      if (!blob) return toast('Could not create the image. Please try again.');
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `komorebi-${night ? 'moonlight' : 'spring'}.png`;
      anchor.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast('A little piece of spring, saved.');
    }, 'image/png');
  };
}

// Optional local synthesis: a soft stream and occasional wind-chime notes.
let audioContext, ambience, chimeTimer;
async function toggleSound() {
  const button = document.querySelector('#sound');
  const enabled = button.getAttribute('aria-pressed') !== 'true';
  button.disabled = true;
  try {
    if (!audioContext) {
      audioContext = new AudioContext();
      ambience = audioContext.createGain();
      ambience.gain.value = .11;
      ambience.connect(audioContext.destination);
      const buffer = audioContext.createBuffer(1, audioContext.sampleRate * 4, audioContext.sampleRate);
      const data = buffer.getChannelData(0);
      let previous = 0;
      for (let i = 0; i < data.length; i++) { previous = (previous + .02 * (Math.random() * 2 - 1)) / 1.02; data[i] = previous * 3.5; }
      const stream = audioContext.createBufferSource();
      stream.buffer = buffer;
      stream.loop = true;
      const filter = audioContext.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 1100;
      stream.connect(filter).connect(ambience);
      stream.start();
    }
    if (enabled) {
      await audioContext.resume();
      chimeTimer = setInterval(() => {
        const note = audioContext.createOscillator();
        const gain = audioContext.createGain();
        note.type = 'sine';
        note.frequency.value = [523.25, 659.25, 783.99, 1046.5][Math.floor(Math.random() * 4)];
        const now = audioContext.currentTime;
        gain.gain.setValueAtTime(0, now);
        gain.gain.linearRampToValueAtTime(.14, now + .015);
        gain.gain.exponentialRampToValueAtTime(.001, now + 3);
        note.connect(gain).connect(ambience);
        note.start();
        note.stop(now + 3.1);
        note.onended = () => { note.disconnect(); gain.disconnect(); };
      }, 3200);
    } else { clearInterval(chimeTimer); await audioContext.suspend(); }
    button.setAttribute('aria-pressed', String(enabled));
    button.classList.toggle('active', enabled);
    button.querySelector('.off-dot').hidden = enabled;
    toast(enabled ? 'Sound on. A stream, a breeze, a distant chime.' : 'Sound off. Enjoy the quiet.');
  } catch (error) { console.error(error); toast('Audio is unavailable in this browser.'); }
  finally { button.disabled = false; }
}
document.querySelector('#sound').onclick = toggleSound;
const dialog = document.querySelector('#about-dialog');
document.querySelector('#about-open').onclick = () => dialog.showModal();
document.querySelector('#about-close').onclick = () => dialog.close();
dialog.addEventListener('click', event => { if (event.target === dialog && (event.clientX < dialog.getBoundingClientRect().left || event.clientX > dialog.getBoundingClientRect().right || event.clientY < dialog.getBoundingClientRect().top || event.clientY > dialog.getBoundingClientRect().bottom)) dialog.close(); });
try { initializeWorld(); } catch (error) {
  console.error(error);
  loading.textContent = 'The garden could not load. Please enable WebGL and refresh.';
  for (const button of document.querySelectorAll('.world-controls button, #explore')) button.disabled = true;
}
