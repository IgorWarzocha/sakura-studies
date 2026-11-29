import * as THREE from 'three';
import { canOccupy, walkingHeight, WALK_LIMIT, places } from './geography.js';

export function createExplorer(camera, canvas, obstacles, announce) {
  const keys = new Set();
  const controller = new AbortController();
  const signal = controller.signal;
  let mode = 'walk', yaw = 0, pitch = 0, drag = null;
  const movementKeys = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight', 'Space', 'KeyC']);
  camera.rotation.order = 'YXZ';

  function travel(place) {
    keys.clear();
    camera.position.set(place.x, walkingHeight(place.x, place.z) + (mode === 'fly' ? 12 : 1.75), place.z);
    camera.lookAt(place.lookX, place.lookY, place.lookZ);
    yaw = camera.rotation.y;
    pitch = camera.rotation.x;
  }
  travel(places[0]);

  function look(dx, dy) {
    yaw -= dx * .0026;
    pitch = THREE.MathUtils.clamp(pitch - dy * .0023, -1.25, 1.25);
  }
  canvas.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    canvas.focus({ preventScroll: true });
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
    canvas.setPointerCapture(event.pointerId);
    canvas.classList.add('looking');
  }, { signal });
  canvas.addEventListener('pointermove', event => {
    if (!drag || drag.id !== event.pointerId || document.pointerLockElement === canvas) return;
    look(event.clientX - drag.x, event.clientY - drag.y);
    drag.x = event.clientX;
    drag.y = event.clientY;
  }, { signal });
  const endDrag = () => { drag = null; canvas.classList.remove('looking'); };
  canvas.addEventListener('pointerup', endDrag, { signal });
  canvas.addEventListener('pointercancel', endDrag, { signal });
  canvas.addEventListener('lostpointercapture', endDrag, { signal });
  document.addEventListener('mousemove', event => {
    if (document.pointerLockElement === canvas) look(event.movementX, event.movementY);
  }, { signal });
  canvas.addEventListener('dblclick', async () => {
    if (!canvas.requestPointerLock || matchMedia('(pointer: coarse)').matches) return;
    try { await canvas.requestPointerLock(); announce('Mouse look on. Press Esc to release.'); }
    catch { announce('Drag to look. Mouse capture is unavailable here.'); }
  }, { signal });
  document.addEventListener('keydown', event => {
    if (!movementKeys.has(event.code) || document.querySelector('dialog[open]')) return;
    if (event.code === 'Space' && event.target instanceof HTMLButtonElement) return;
    event.preventDefault();
    keys.add(event.code);
  }, { signal });
  document.addEventListener('keyup', event => keys.delete(event.code), { signal });
  window.addEventListener('blur', () => keys.clear(), { signal });
  document.addEventListener('visibilitychange', () => { if (document.hidden) keys.clear(); }, { signal });

  function move(forward, sideways, distance) {
    const length = Math.hypot(forward, sideways) || 1;
    const dx = (-Math.sin(yaw) * forward + Math.cos(yaw) * sideways) * distance / length;
    const dz = (-Math.cos(yaw) * forward - Math.sin(yaw) * sideways) * distance / length;
    if (mode === 'fly') {
      camera.position.x = THREE.MathUtils.clamp(camera.position.x + dx, -WALK_LIMIT, WALK_LIMIT);
      camera.position.z = THREE.MathUtils.clamp(camera.position.z + dz, -WALK_LIMIT, WALK_LIMIT);
      return;
    }
    const ground = walkingHeight(camera.position.x, camera.position.z);
    if (canOccupy(camera.position.x + dx, camera.position.z, ground, obstacles)) camera.position.x += dx;
    if (canOccupy(camera.position.x, camera.position.z + dz, walkingHeight(camera.position.x, camera.position.z), obstacles)) camera.position.z += dz;
  }
  for (const button of document.querySelectorAll('[data-move]')) {
    const key = button.dataset.move;
    button.addEventListener('pointerdown', event => {
      event.preventDefault();
      button.setPointerCapture(event.pointerId);
      keys.add(key);
    }, { signal });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) button.addEventListener(type, () => keys.delete(key), { signal });
    button.addEventListener('click', event => {
      if (event.detail !== 0) return;
      if (mode === 'fly' && (key === 'Space' || key === 'KeyC')) camera.position.y += key === 'Space' ? .8 : -.8;
      else move(key === 'KeyW' ? 1 : key === 'KeyS' ? -1 : 0, key === 'KeyA' ? -1 : key === 'KeyD' ? 1 : 0, .35);
    }, { signal });
  }

  function setMode(next) {
    if (next === mode) return;
    keys.clear();
    if (next === 'walk') {
      const { x, z } = camera.position;
      if (!canOccupy(x, z, walkingHeight(x, z), obstacles)) {
        let landing = null;
        for (let radius = 1; radius <= 18 && !landing; radius++) for (let i = 0; i < 16; i++) {
          const px = x + Math.cos(i * Math.PI / 8) * radius, pz = z + Math.sin(i * Math.PI / 8) * radius;
          if (canOccupy(px, pz, walkingHeight(px, pz), obstacles)) { landing = { x: px, z: pz }; break; }
        }
        if (!landing) { announce('Return to a marked place before landing here.'); return; }
        camera.position.x = landing.x;
        camera.position.z = landing.z;
        announce('Landed on the nearest clear bank.');
      }
      camera.position.y = walkingHeight(camera.position.x, camera.position.z) + 1.75;
    } else {
      camera.position.y += 7;
      pitch = -.28;
      announce('Free flight. Space rises, C descends.');
    }
    mode = next;
  }
  function update(delta) {
    if (document.querySelector('dialog[open]')) { keys.clear(); return; }
    const forward = Number(keys.has('KeyW') || keys.has('ArrowUp')) - Number(keys.has('KeyS') || keys.has('ArrowDown'));
    const sideways = Number(keys.has('KeyD')) - Number(keys.has('KeyA'));
    const turn = Number(keys.has('KeyQ') || keys.has('ArrowLeft')) - Number(keys.has('KeyE') || keys.has('ArrowRight'));
    yaw += turn * delta * 1.35;
    const running = keys.has('ShiftLeft') || keys.has('ShiftRight');
    move(forward, sideways, delta * (mode === 'fly' ? running ? 16 : 8 : running ? 6.2 : 3.4));
    const ground = walkingHeight(camera.position.x, camera.position.z);
    if (mode === 'walk') camera.position.y = THREE.MathUtils.lerp(camera.position.y, ground + 1.75, 1 - Math.exp(-delta * 14));
    else {
      camera.position.y += (Number(keys.has('Space')) - Number(keys.has('KeyC'))) * delta * 6;
      camera.position.y = THREE.MathUtils.clamp(camera.position.y, Math.max(ground + 1.75, 2.3), 48);
    }
    camera.rotation.set(pitch, yaw, 0, 'YXZ');
  }
  return { update, travel, setMode, get mode() { return mode; }, get heading() { return ((-yaw * 180 / Math.PI) % 360 + 360) % 360; }, dispose() { controller.abort(); keys.clear(); } };
}
