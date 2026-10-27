import * as THREE from 'three';
import { heightAt, pathDistance, riverX, riverWidth, waterLevel } from './geography.js';

function terrainMesh(extent, step, inner = 0) {
  const positions = [], normals = [], colors = [], indices = [];
  const color = new THREE.Color();
  function quad(vertices, normal, tint) {
    const first = positions.length / 3;
    color.set(tint);
    for (const vertex of vertices) { positions.push(...vertex); normals.push(...normal); colors.push(color.r, color.g, color.b); }
    indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }
  for (let x = -extent; x < extent; x += step) for (let z = -extent; z < extent; z += step) {
    if (inner && x >= -inner && x < inner && z >= -inner && z < inner) continue;
    const y = heightAt(x + step / 2, z + step / 2);
    const variation = Math.sin(x * .19 + z * .1) * Math.cos(z * .25 - x * .11);
    const path = pathDistance(x + step / 2, z + step / 2);
    const bank = Math.abs(x - riverX(z)) < riverWidth(z) + 2;
    const palette = y > 25 ? ['#929d89', '#9ba58f', '#a8af98'] : ['#809969', '#8aa271', '#91a877'];
    let top = palette[Math.floor((variation + 1) * 1.45)];
    if (path < 1.25 && y > waterLevel(z)) top = ['#c2b89b', '#c9bfa4', '#bdb599'][Math.floor((variation + 1) * 1.45)];
    else if (bank) top = y < waterLevel(z) ? '#7a9c88' : '#a4ae8c';
    quad([[x, y, z + step], [x + step, y, z + step], [x + step, y, z], [x, y, z]], [0, 1, 0], top);
    const left = heightAt(x - step / 2, z + step / 2), right = heightAt(x + step * 1.5, z + step / 2);
    const front = heightAt(x + step / 2, z + step * 1.5), back = heightAt(x + step / 2, z - step / 2);
    const side = y > 20 ? '#788978' : '#778666';
    if (left < y) quad([[x, left, z + step], [x, y, z + step], [x, y, z], [x, left, z]], [-1, 0, 0], side);
    if (right < y) quad([[x + step, right, z], [x + step, y, z], [x + step, y, z + step], [x + step, right, z + step]], [1, 0, 0], side);
    if (front < y) quad([[x, front, z + step], [x + step, front, z + step], [x + step, y, z + step], [x, y, z + step]], [0, 0, 1], '#81906c');
    if (back < y) quad([[x + step, back, z], [x, back, z], [x, y, z], [x + step, y, z]], [0, 0, -1], '#738363');
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeBoundingSphere();
  const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .96 }));
  mesh.receiveShadow = true;
  mesh.castShadow = true;
  return mesh;
}

function createRiver(scene) {
  const positions = [], indices = [], colors = [];
  const edge = new THREE.Color('#75b7a6'), center = new THREE.Color('#438f91');
  for (let z = -220; z < 220; z++) {
    if (z === -44) continue;
    for (let lane = 0; lane < 8; lane++) {
      const first = positions.length / 3;
      for (const [dz, fraction] of [[0, lane / 8], [1, lane / 8], [1, (lane + 1) / 8], [0, (lane + 1) / 8]]) {
        const pz = z + dz, width = riverWidth(pz) + .8;
        positions.push(riverX(pz) + (fraction * 2 - 1) * width, waterLevel(z), pz);
        const tint = center.clone().lerp(edge, Math.abs(fraction - .5) * 1.7);
        colors.push(tint.r, tint.g, tint.b);
      }
      indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .18, metalness: .32, transparent: true, opacity: .95, envMapIntensity: 1.5 });
  const time = { value: 0 };
  material.onBeforeCompile = shader => {
    shader.uniforms.uTime = time;
    shader.vertexShader = 'varying vec3 vRiver;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvRiver = position;');
    shader.fragmentShader = 'uniform float uTime;\nvarying vec3 vRiver;\n' + shader.fragmentShader
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(normal + mat3(viewMatrix) * vec3(sin(vRiver.x*2.1+uTime*.7)*.085,0.0,cos(vRiver.z*1.7-uTime*.6)*.055));')
      .replace('#include <color_fragment>', '#include <color_fragment>\nfloat caustic=pow(max(0.0,sin(vRiver.x*5.0+sin(vRiver.z*2.0)+uTime*.6)*cos(vRiver.z*4.3-uTime*.5)),14.0);\ndiffuseColor.rgb += vec3(.13,.16,.12)*caustic;');
  };
  const river = new THREE.Mesh(geometry, material);
  river.receiveShadow = true;
  scene.add(river);

  const falls = new THREE.Mesh(new THREE.PlaneGeometry(7.7, 6.75), new THREE.ShaderMaterial({
    transparent: true, side: THREE.DoubleSide, uniforms: { time, color: { value: new THREE.Color('#acd5c6') } },
    vertexShader: 'varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader: 'uniform float time;uniform vec3 color;varying vec2 vUv;void main(){float stripes=pow(abs(sin(vUv.x*65.0+sin(vUv.y*5.0+time*2.0)*.4)),6.0);float foam=pow(max(0.0,sin(vUv.y*33.0+time*5.0)),9.0);gl_FragColor=vec4(color+vec3(stripes*.13+foam*.08),.88);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}',
  }));
  falls.position.set(riverX(-44), 3.925, -43.95);
  scene.add(falls);
  return time;
}

export function createTerrain(scene) {
  scene.add(terrainMesh(72, 1), terrainMesh(220, 4, 72));
  const riverTime = createRiver(scene);
  return { update(time) { riverTime.value = time; } };
}
