import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.1/build/three.module.js';

const random = (() => { let seed = 418127; return () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296); })();
const range = (a, b) => a + (b - a) * random();

export const pathX = z => 2.8 * Math.sin((z + 6) * .035) + 1.4 * Math.sin(z * .08);
export const riverZ = x => -22 + 1.7 * Math.sin(x * .055);
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export function heightAt(x, z) {
  const hills = .85 * Math.sin(x * .095 + z * .025) * Math.cos(z * .072) + .55 * Math.sin(x * .23 + z * .04) * Math.sin(z * .12) + .28 * Math.sin((x + z) * .15);
  const pathBlend = smooth(2.2, 9, Math.abs(x - pathX(z)));
  const riverBlend = 1 - smooth(2.7, 6.5, Math.abs(z - riverZ(x)));
  return (hills * pathBlend) * (1 - riverBlend) - 1.35 * riverBlend;
}

export function makeTerrain(scene) {
  const resolution = 1.6;
  const xs = 160, zs = 190;
  const positions = [], colors = [], indices = [];
  const grassA = new THREE.Color('#73956c'), grassB = new THREE.Color('#a0ae7c');
  const path = new THREE.Color('#c6b394'), bank = new THREE.Color('#778f78');
  for (let j = 0; j <= zs; j++) {
    const z = 72 - j * resolution;
    for (let i = 0; i <= xs; i++) {
      const x = (i - xs / 2) * resolution;
      const y = heightAt(x, z);
      positions.push(x, y, z);
      const variation = .5 + .27 * Math.sin(x * .27 + z * .13) + .18 * Math.sin(x * .7 - z * .31);
      const c = grassA.clone().lerp(grassB, Math.max(.08, Math.min(.95, variation)));
      const pathMix = 1 - smooth(2.2, 3.65, Math.abs(x - pathX(z)));
      const bankMix = (1 - smooth(4.4, 8.5, Math.abs(z - riverZ(x)))) * .55;
      c.lerp(path, pathMix * (1 - bankMix)).lerp(bank, bankMix);
      colors.push(c.r, c.g, c.b);
      if (i < xs && j < zs) {
        const n = j * (xs + 1) + i;
        indices.push(n, n + xs + 1, n + 1, n + 1, n + xs + 1, n + xs + 2);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const ground = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide }));
  ground.receiveShadow = true;
  scene.add(ground);

  const pathPositions = [], pathIndices = [];
  let row = 0;
  let previousZ = null;
  for (let z = 34; z >= -76; z -= .55) {
    if (Math.abs(z - riverZ(pathX(z))) < 4.4) continue;
    const centre = pathX(z);
    for (const offset of [-2.1, -1.65, 0, 1.65, 2.1]) {
      const x = centre + offset;
      pathPositions.push(x, heightAt(x, z) + .055, z);
    }
    if (row && previousZ !== null && Math.abs(previousZ - z) < .6) for (let k = 0; k < 4; k++) {
      const n = (row - 1) * 5 + k;
      pathIndices.push(n, n + 5, n + 1, n + 1, n + 5, n + 6);
    }
    row++;
    previousZ = z;
  }
  const pathGeo = new THREE.BufferGeometry();
  pathGeo.setAttribute('position', new THREE.Float32BufferAttribute(pathPositions, 3));
  pathGeo.setIndex(pathIndices);
  pathGeo.computeVertexNormals();
  const pathMesh = new THREE.Mesh(pathGeo, new THREE.MeshStandardMaterial({ color: '#c4ae8d', roughness: 1, side: THREE.DoubleSide }));
  pathMesh.receiveShadow = true;
  scene.add(pathMesh);

  const waterVertices = [], waterIndices = [];
  for (let i = 0; i <= 200; i++) {
    const x = -120 + i * 1.2;
    const z = riverZ(x);
    waterVertices.push(x, -.32, z - 3.15, x, -.32, z + 3.15);
    if (i) {
      const n = (i - 1) * 2;
      waterIndices.push(n, n + 2, n + 1, n + 1, n + 2, n + 3);
    }
  }
  const waterGeo = new THREE.BufferGeometry();
  waterGeo.setAttribute('position', new THREE.Float32BufferAttribute(waterVertices, 3));
  waterGeo.setIndex(waterIndices);
  waterGeo.computeVertexNormals();
  const water = new THREE.Mesh(waterGeo, new THREE.MeshStandardMaterial({ color: '#79a9a6', roughness: .25, metalness: .08, transparent: true, opacity: .91, side: THREE.DoubleSide }));
  water.receiveShadow = true;
  scene.add(water);

  const ripple = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: '#d7eee2', transparent: true, opacity: .3, side: THREE.DoubleSide, depthWrite: false }), 320);
  const marker = new THREE.Object3D();
  for (let i = 0; i < 320; i++) {
    const x = range(-75, 75), z = riverZ(x) + range(-2.6, 2.6);
    marker.position.set(x, -.29, z);
    marker.rotation.set(-Math.PI / 2, 0, range(-.35, .35));
    marker.scale.set(range(.3, 1.5), range(.025, .075), 1);
    marker.updateMatrix();
    ripple.setMatrixAt(i, marker.matrix);
  }
  ripple.instanceMatrix.needsUpdate = true;
  scene.add(ripple);
}

export function makeSky(scene) {
  const uniforms = {
    zenith: { value: new THREE.Color('#a9cbd0') },
    horizon: { value: new THREE.Color('#f1d9c0') },
  };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(450, 32, 20), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms,
    vertexShader: 'varying vec3 vDirection; void main(){ vDirection = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec3 vDirection; uniform vec3 zenith; uniform vec3 horizon; void main(){ float t = smoothstep(-0.12, 0.85, vDirection.y); gl_FragColor = vec4(mix(horizon, zenith, t), 1.0); }',
  }));
  scene.add(sky);
  for (const [z, base, peak, color] of [[-105, -3, 17, '#8ca9a2'], [-145, -5, 25, '#a9b9aa']]) {
    const vertices = [], colours = [], indices = [];
    const top = new THREE.Color(color), bottom = top.clone().multiplyScalar(.86);
    for (let i = 0; i <= 80; i++) {
      const x = -160 + i * 4;
      const y = base + peak * (.3 + .3 * Math.sin(i * .43 + z) + .18 * Math.sin(i * 1.17 + z * .02)) + Math.max(0, 10 - Math.abs(x) * .1);
      vertices.push(x, base, z, x, y, z);
      colours.push(bottom.r, bottom.g, bottom.b, top.r, top.g, top.b);
      if (i) { const n = (i - 1) * 2; indices.push(n, n + 2, n + 1, n + 1, n + 2, n + 3); }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
    geometry.setIndex(indices);
    scene.add(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })));
  }
  return uniforms;
}
