import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.1/build/three.module.js';
import { heightAt, makeSky, makeTerrain, pathX } from './terrain.js';
import { makeBridge, makeDetails, makeGrove, makePetals, makeShrine, makeTorii } from './garden.js';

export function createWorld(scene) {
  scene.fog = new THREE.FogExp2('#dce3db', .0085);
  const sky = makeSky(scene);
  const ambient = new THREE.HemisphereLight('#fff4e4', '#617367', 2.05);
  scene.add(ambient);
  const sun = new THREE.DirectionalLight('#fff0dc', 3.1);
  sun.position.set(-20, 42, 24);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -45;
  sun.shadow.camera.right = 45;
  sun.shadow.camera.top = 45;
  sun.shadow.camera.bottom = -45;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 110;
  sun.shadow.bias = -.0004;
  sun.shadow.normalBias = .035;
  scene.add(sun);
  makeTerrain(scene);
  makeGrove(scene);
  makeTorii(scene, pathX(3), 3);
  const bridge = makeBridge(scene);
  makeShrine(scene);
  makeDetails(scene);
  const updatePetals = makePetals(scene);
  let evening = false;
  return {
    bridge,
    walkHeight(x, z) {
      const dx = Math.abs(x - bridge.x), dz = Math.abs(z - bridge.z);
      if (dx < 1.68 && dz < 5.1) {
        const deck = .52 + .5 * (1 - (dz / 5.1) ** 2);
        return Math.max(heightAt(x, z), deck);
      }
      return heightAt(x, z);
    },
    update(time) { updatePetals(time); },
    setDusk(value) {
      evening = value;
      sky.zenith.value.set(evening ? '#465e70' : '#a9cbd0');
      sky.horizon.value.set(evening ? '#dc9a82' : '#f1d9c0');
      scene.fog.color.set(evening ? '#a48f87' : '#dce3db');
      ambient.intensity = evening ? 1.35 : 2.05;
      sun.intensity = evening ? 1.8 : 3.1;
      sun.color.set(evening ? '#efaa84' : '#fff0dc');
    },
  };
}
