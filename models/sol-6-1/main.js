import * as THREE from 'three';
import { createGarden, seasons, lighting } from './garden-world.js';

const canvas = document.querySelector('#garden-canvas');
const sceneElement = document.querySelector('#scene');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
let world;
try {
  world = createGarden(canvas, reducedMotion);
} catch (error) {
  console.error('Garden initialization failed:', error);
  document.querySelector('#scene-loading').innerHTML = '<span class="loading-flower">桜</span><span>This garden needs WebGL. Please enable hardware acceleration and reload.</span>';
}

let activeSeason = 'spring', activeLight = 'day', markersVisible = false;
let toastTimeout;
function toast(message) {
  const element = document.querySelector('#toast');
  element.textContent = message; element.classList.add('visible');
  clearTimeout(toastTimeout); toastTimeout = setTimeout(() => element.classList.remove('visible'), 3200);
}
const landmarkData = {
  sakura: { eyebrow: '01 / THE HEART OF THE GARDEN', title: 'A moment in bloom.', description: 'Sakura blossoms last only a little while. In Japan, gathering beneath them is called hanami — a celebration of beauty, exactly as it is.', japanese: '桜 · SAKURA' },
  torii: { eyebrow: '02 / A QUIET THRESHOLD', title: 'Leave the rush behind.', description: 'A vermilion torii marks the passage from the ordinary to the sacred. Look closely for the braided shimenawa rope and folded paper shide.', japanese: '鳥居 · TORII' },
  pond: { eyebrow: '03 / LIFE IN THE LITTLE THINGS', title: 'Go with the flow.', description: 'Five koi wander beneath a lacquered wooden bridge. Symbols of perseverance and good fortune, they ask for nothing but a closer look.', japanese: '鯉 · KOI' },
  pavilion: { eyebrow: '04 / A PLACE TO BE PRESENT', title: 'Tea, and a little time.', description: 'Layered ceramic eaves shelter a miniature tea pavilion. Its delicate shōji lattice and warm paper lanterns are built one small piece at a time.', japanese: '茶室 · CHASHITSU' }
};
const landmarkCard = document.querySelector('#landmark-card');
const hotspots = document.querySelector('#hotspots');
const hotspotButtons = [...document.querySelectorAll('.hotspot')];
function setMarkers(visible) {
  markersVisible = visible; hotspots.hidden = !visible; hotspots.classList.toggle('markers-visible', visible);
  document.querySelector('#details-button').setAttribute('aria-pressed', visible);
  document.querySelector('#explore-button span').textContent = visible ? 'Hide the details' : 'Explore the details';
  if (!visible) landmarkCard.hidden = true;
}
hotspotButtons.forEach(button => button.addEventListener('click', () => {
  const data = landmarkData[button.dataset.landmark];
  document.querySelector('#landmark-eyebrow').textContent = data.eyebrow;
  document.querySelector('#landmark-title').textContent = data.title;
  document.querySelector('#landmark-description').textContent = data.description;
  document.querySelector('#landmark-japanese').textContent = data.japanese;
  landmarkCard.hidden = false;
}));
document.querySelector('.landmark-close').addEventListener('click', () => landmarkCard.hidden = true);
document.querySelector('#details-button').addEventListener('click', () => setMarkers(!markersVisible));
document.querySelector('#explore-button').addEventListener('click', () => {
  setMarkers(!markersVisible);
  if (markersVisible) world?.focus();
});

const notes = document.querySelector('#notes-dialog');
document.querySelector('#notes-nav').addEventListener('click', () => notes.showModal());
document.querySelector('.dialog-close').addEventListener('click', () => notes.close());
notes.addEventListener('click', event => {
  if (event.target !== notes) return;
  const r = notes.getBoundingClientRect();
  if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) notes.close();
});
function reset() { world?.reset(); landmarkCard.hidden = true; setMarkers(false); }
document.querySelector('#reset-button').addEventListener('click', reset);
document.querySelector('#garden-nav').addEventListener('click', reset);
function setFocusView(on) {
  document.body.classList.toggle('focus-view', on);
  document.querySelector('#cinema-button').setAttribute('aria-pressed', on);
  landmarkCard.hidden = true;
}
document.querySelector('#cinema-button').addEventListener('click', () => setFocusView(!document.body.classList.contains('focus-view')));
document.querySelector('#exit-cinema').addEventListener('click', () => setFocusView(false));

document.querySelectorAll('[data-season]').forEach(button => button.addEventListener('click', () => {
  const next = button.dataset.season;
  if (next === activeSeason) return;
  activeSeason = next; world?.setSeason(next);
  const settings = seasons[next];
  document.querySelector('#season-kanji').textContent = settings.kanji;
  document.querySelector('#season-kanji').style.background = settings.badge;
  document.querySelector('#season-kanji').style.color = settings.ink;
  document.querySelector('#season-title').textContent = settings.title;
  document.querySelector('#season-subtitle').textContent = settings.subtitle;
  document.querySelectorAll('[data-season]').forEach(b => {
    const selected = b.dataset.season === next;
    b.classList.toggle('selected', selected); b.setAttribute('aria-pressed', selected);
  });
}));

const timeButton = document.querySelector('#time-button'), timeMenu = document.querySelector('#time-menu');
function closeTimeMenu() { timeMenu.hidden = true; timeButton.setAttribute('aria-expanded', 'false'); }
timeButton.addEventListener('click', () => {
  timeMenu.hidden = !timeMenu.hidden; timeButton.setAttribute('aria-expanded', !timeMenu.hidden);
  if (!timeMenu.hidden) timeMenu.querySelector(`[data-time="${activeLight}"]`).focus();
});
document.querySelectorAll('[data-time]').forEach(button => button.addEventListener('click', () => {
  activeLight = button.dataset.time; world?.setLight(activeLight);
  document.body.dataset.light = activeLight;
  document.querySelector('#time-label').textContent = lighting[activeLight].label;
  document.querySelector('#time-icon use').setAttribute('href', `#icon-${lighting[activeLight].icon}`);
  document.querySelectorAll('[data-time]').forEach(b => b.querySelector('.time-check').textContent = b.dataset.time === activeLight ? '✓' : '');
  closeTimeMenu(); timeButton.focus();
}));
timeMenu.addEventListener('keydown', event => {
  if (!['ArrowDown', 'ArrowUp'].includes(event.key)) return;
  event.preventDefault();
  const buttons = [...timeMenu.querySelectorAll('button')], index = buttons.indexOf(document.activeElement);
  buttons[(index + (event.key === 'ArrowDown' ? 1 : 2)) % 3].focus();
});
document.addEventListener('click', event => { if (!event.target.closest('.time-menu-wrap')) closeTimeMenu(); });

document.querySelector('#capture-button').addEventListener('click', () => {
  if (!world) return;
  world.render();
  const postcard = document.createElement('canvas'); postcard.width = canvas.width; postcard.height = canvas.height + 104;
  const ctx = postcard.getContext('2d');
  ctx.fillStyle = getComputedStyle(document.body).getPropertyValue('--paper').trim();
  ctx.fillRect(0, 0, postcard.width, postcard.height); ctx.drawImage(canvas, 0, 0);
  ctx.fillStyle = activeLight === 'night' ? '#eee9df' : '#4a4940';
  ctx.font = '34px Georgia'; ctx.textAlign = 'center'; ctx.fillText('Hanami — 花見', postcard.width / 2, canvas.height + 43);
  ctx.font = '12px sans-serif'; ctx.fillText(`${seasons[activeSeason].title}  ·  ${lighting[activeLight].label}  ·  komorebi`, postcard.width / 2, canvas.height + 72);
  postcard.toBlob(blob => {
    if (!blob) return toast('Please try saving your postcard again.');
    const url = URL.createObjectURL(blob), link = document.createElement('a');
    link.href = url; link.download = `hanami-${activeSeason}-${activeLight}.png`; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000); toast('Your little world, saved.');
  }, 'image/png');
});

class GardenAudio {
  constructor() { this.context = null; this.on = false; this.timer = null; }
  async toggle() {
    if (!this.context) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return toast('Garden sound is not supported by this browser.');
      this.context = new AudioContext();
      this.master = this.context.createGain(); this.master.gain.value = 0; this.master.connect(this.context.destination);
      const buffer = this.context.createBuffer(1, this.context.sampleRate * 4, this.context.sampleRate), data = buffer.getChannelData(0);
      let last = 0;
      for (let i = 0; i < data.length; i++) { last = (last + (Math.random() * 2 - 1) * .035) / 1.025; data[i] = last * 3; }
      const noise = this.context.createBufferSource(); noise.buffer = buffer; noise.loop = true;
      const filter = this.context.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 600;
      const gain = this.context.createGain(); gain.gain.value = .10;
      noise.connect(filter); filter.connect(gain); gain.connect(this.master); noise.start();
    }
    await this.context.resume(); this.on = !this.on;
    this.master.gain.setTargetAtTime(this.on ? .32 : 0, this.context.currentTime, .5);
    const button = document.querySelector('#sound-button'); button.setAttribute('aria-pressed', this.on);
    button.querySelector('span').textContent = this.on ? 'Sound on' : 'Sound off';
    button.querySelector('use').setAttribute('href', this.on ? '#icon-sound' : '#icon-muted');
    button.title = this.on ? 'Turn off garden sounds' : 'Turn on garden sounds';
    clearInterval(this.timer); if (this.on) { this.chime(); this.timer = setInterval(() => this.chime(), 5900); }
  }
  chime() {
    if (!this.on || document.hidden) return;
    const pitches = [523.25, 587.33, 659.25, 783.99, 880], t = this.context.currentTime;
    for (let i = 0; i < 2; i++) {
      const oscillator = this.context.createOscillator(), gain = this.context.createGain(); oscillator.type = 'sine';
      oscillator.frequency.value = pitches[Math.floor(Math.random() * pitches.length)];
      gain.gain.setValueAtTime(0, t + i * .7); gain.gain.linearRampToValueAtTime(.08, t + i * .7 + .02); gain.gain.exponentialRampToValueAtTime(.0001, t + i * .7 + 4.5);
      oscillator.connect(gain); gain.connect(this.master); oscillator.start(t + i * .7); oscillator.stop(t + i * .7 + 4.6);
    }
  }
}
const audio = new GardenAudio();
document.querySelector('#sound-button').addEventListener('click', () => audio.toggle().catch(() => toast('Tap once more to start garden sounds.')));
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') { closeTimeMenu(); landmarkCard.hidden = true; setFocusView(false); }
});
canvas.addEventListener('keydown', event => {
  if (!world) return;
  const { camera, controls } = world;
  if (event.key.toLowerCase() === 'r') reset();
  if (['+', '=', '-'].includes(event.key)) {
    camera.zoom = THREE.MathUtils.clamp(camera.zoom + (event.key === '-' ? -.1 : .1), .7, 1.85); camera.updateProjectionMatrix();
  }
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault(); const offset = camera.position.clone().sub(controls.target);
    offset.applyAxisAngle(new THREE.Vector3(0, 1, 0), event.key === 'ArrowLeft' ? .1 : -.1); camera.position.copy(controls.target).add(offset);
  }
});

if (world) {
  const resize = () => { const { width, height } = sceneElement.getBoundingClientRect(); if (width && height) world.resize(width, height); };
  new ResizeObserver(resize).observe(sceneElement); resize();
  const count = document.querySelector('#block-count'); if (count) count.textContent = world.stats.blocks.toLocaleString();
  let previous = performance.now(), start = previous, firstFrame = true;
  function animate(now) {
    const dt = Math.min((now - previous) / 1000, .05); previous = now;
    if (!document.hidden) {
      world.update(now, dt, (now - start) / 1000);
      if (markersVisible) hotspotButtons.forEach(button => {
        const point = world.project(world.landmarks[button.dataset.landmark]);
        button.style.left = `${(point.x * .5 + .5) * 100}%`; button.style.top = `${(-point.y * .5 + .5) * 100}%`;
        button.style.visibility = Math.abs(point.x) > .97 || Math.abs(point.y) > .97 ? 'hidden' : 'visible';
      });
      world.render();
      if (firstFrame) {
        firstFrame = false; document.querySelector('#scene-loading').classList.add('loaded');
        setTimeout(() => document.querySelector('#scene-loading')?.remove(), 900);
      }
    }
    requestAnimationFrame(animate);
  }
  requestAnimationFrame(animate);
}
