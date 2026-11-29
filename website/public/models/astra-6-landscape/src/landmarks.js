import * as THREE from 'three';

const C = {
  red: '#bb4936', bright: '#db6447', darkRed: '#84362e', wood: '#81543b',
  darkWood: '#48382b', gold: '#c8a66a', stone: '#8e988b', paleStone: '#b8b8a1',
  moss: '#697b4e', roof: '#364f50', tile: '#526b67', ivory: '#e8dfc7', ink: '#283733',
};

// A pair of instance batches keeps even the small joinery and tilework cheap.
function blockBuilder(scene) {
  const solid = [], glowing = [];
  const glowMaterial = new THREE.MeshStandardMaterial({
    color: '#ffe2a0', emissive: '#ffb657', emissiveIntensity: .12, roughness: .8,
  });
  function box(x, y, z, w, h, d, color, glow = false, rotation = 0) {
    (glow ? glowing : solid).push({ x, y, z, w, h, d, color, rotation });
  }
  function flush() {
    const geometry = new THREE.BoxGeometry(1, 1, 1);
    const matrix = new THREE.Matrix4(), quaternion = new THREE.Quaternion();
    const position = new THREE.Vector3(), scale = new THREE.Vector3();
    const color = new THREE.Color(), up = new THREE.Vector3(0, 1, 0);
    for (const [entries, material] of [
      [solid, new THREE.MeshStandardMaterial({ roughness: .88 })],
      [glowing, glowMaterial],
    ]) {
      if (!entries.length) continue;
      const mesh = new THREE.InstancedMesh(geometry, material, entries.length);
      entries.forEach((entry, index) => {
        position.set(entry.x, entry.y, entry.z);
        scale.set(entry.w, entry.h, entry.d);
        quaternion.setFromAxisAngle(up, entry.rotation);
        matrix.compose(position, quaternion, scale);
        mesh.setMatrixAt(index, matrix);
        mesh.setColorAt(index, color.set(entry.color));
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.needsUpdate = true;
      mesh.castShadow = entries === solid;
      mesh.receiveShadow = true;
      mesh.name = entries === solid ? 'Landmark joinery and masonry' : 'Lantern paper';
      mesh.computeBoundingSphere();
      scene.add(mesh);
    }
  }
  return { box, flush, glowMaterial };
}

function bridge(scene, box, colliders, centerX) {
  const surface = x => 1.95 + 1.2 * Math.cos((x - centerX) / 6 * Math.PI / 2);
  const positions = [], colors = [], color = new THREE.Color();
  function quad(a, b, c, d) {
    for (const point of [a, b, c, a, c, d]) {
      positions.push(...point);
      colors.push(color.r, color.g, color.b);
    }
  }
  // The plank vertices use the navigation's exact cosine, never a second arch.
  // Subdivisions keep the continuous walk profile within 0.02 mm of the mesh.
  for (let plank = 0; plank < 60; plank++) {
    color.set(plank % 4 ? '#ab684a' : '#c2865d');
    const start = centerX - 6 + plank * .2;
    for (let step = 0; step < 4; step++) {
      const a = start + step * .05, b = a + .05;
      const ya = surface(a), yb = surface(b);
      quad([a, ya, 2.3], [a, ya, 5.7], [b, yb, 5.7], [b, yb, 2.3]);
      quad([a, ya - .23, 2.3], [a, ya, 2.3], [b, yb, 2.3], [b, yb - .23, 2.3]);
      quad([b, yb - .23, 5.7], [b, yb, 5.7], [a, ya, 5.7], [a, ya - .23, 5.7]);
    }
    for (const side of [-1, 1]) {
      const x = start + .1, deckY = surface(x), z = 4 + side * 1.7;
      box(x, deckY + 1.18, z, .204, .13, .16, C.red);
      box(x, deckY + .57, z, .204, .095, .11, C.red);
      box(x, deckY - .18, z, .204, .27, .22, C.darkRed);
      if (plank % 5 === 0 || plank === 59) {
        box(x, deckY + .58, z, .19, 1.47, .2, C.red);
        box(x, deckY + 1.36, z, .29, .14, .29, C.ink);
        box(x, deckY + 1.46, z, .12, .1, .12, C.gold);
        colliders.push({ type: 'box', x, z, halfX: .1, halfZ: .1 });
      }
      box(x, deckY + .019, 4 + side * 1.43, .035, .014, .07, C.darkWood);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  const deck = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9 }));
  deck.castShadow = deck.receiveShadow = true;
  deck.name = 'Cosine-arched bridge deck';
  scene.add(deck);
}

function torii(box, obstacle, heightAt) {
  const x = 23, z = -22, y = heightAt(x, z);
  for (const side of [-1, 1]) {
    const px = x + side * 2.05;
    const ground = heightAt(px, z);
    box(px, ground + .13, z, .9, .26, .9, C.stone);
    box(px, ground + .66, z, .53, 1.05, .55, C.ink);
    box(px, y + 2.85, z, .44, 5.4, .46, C.red);
    box(px, y + 5.45, z, .7, .18, .7, C.bright);
    box(px, y + 4.45, z + .31, .62, .18, .24, C.gold);
    obstacle(px, z, .31, .32);
  }
  box(x, y + 4.5, z, 5.5, .3, .38, C.red);
  box(x, y + 5.65, z, 6.3, .36, .68, C.red);
  box(x, y + 5.91, z, 6.7, .2, .85, C.ink);
  for (const side of [-1, 1]) for (let i = 0; i < 4; i++) {
    box(x + side * (3.05 + i * .15), y + 5.94 + i * .075, z, .4, .18, .85, C.ink);
  }
  box(x, y + 5.02, z, .2, 1.1, .28, C.darkRed);
  box(x, y + 5.03, z + .4, .66, .87, .13, C.gold);
  box(x, y + 5.03, z + .48, .49, .69, .04, C.ink);
  for (let i = 0; i < 3; i++) box(x, y + 5.21 - i * .18, z + .51, .19, .05, .02, C.gold);
  for (let i = 0; i <= 40; i++) {
    const t = i / 40, px = x - 2.05 + t * 4.1;
    const py = y + 4.37 - Math.sin(t * Math.PI) * .34;
    box(px, py, z + .28, .12, .09, .085, i % 2 ? C.gold : '#d7bc85');
    if (i % 8 === 4) {
      box(px, py - .18, z + .33, .09, .3, .035, C.ivory);
      box(px + .08, py - .34, z + .33, .22, .1, .035, C.ivory);
      box(px + .13, py - .48, z + .33, .09, .22, .035, C.ivory);
    }
  }
}

function shrine(box, obstacle, heightAt) {
  const x = 25, z = -31, y = heightAt(x, z);
  // The shrine is closed: flight must not land inside its walls.
  obstacle(x, z, 2.65, 2.02);
  const foundationBottom = Math.min(...[-2.7, 2.7].flatMap(dz => [-3.35, 3.35].map(dx => heightAt(x + dx, z + dz)))) - .1;
  box(x, (foundationBottom + y + .12) / 2, z, 6.7, y + .12 - foundationBottom, 5.4, C.stone);
  box(x, y + .12, z, 6.7, .24, 5.4, C.stone);
  box(x, y + .3, z, 6.3, .13, 5, C.darkWood);
  for (let i = 0; i < 25; i++) box(x - 3 + i * .25, y + .4, z, .235, .1, 4.9, C.wood);
  for (const side of [-1, 1]) {
    box(x + side * 2.48, y + 1.98, z, .2, 3.2, 3.85, C.wood);
    box(x + side * 1.78, y + 1.98, z + 1.87, 1.25, 3.2, .18, C.wood);
    for (const dz of [-1.85, 1.85]) {
      box(x + side * 2.48, y + 2.05, z + dz, .34, 3.5, .34, C.red);
      box(x + side * 2.48, y + 3.6, z + dz, .7, .2, .6, C.bright);
      box(x + side * 2.48, y + 3.83, z + dz, 1.02, .18, .8, C.wood);
    }
  }
  box(x, y + 1.98, z - 1.9, 5, 3.2, .2, C.wood);
  // A dark interior remains visible through paired golden lattice doors.
  box(x, y + 1.87, z + 1.82, 2.15, 2.8, .14, C.darkWood);
  for (let i = 0; i < 13; i++) box(x - 1 + i / 6, y + 1.9, z + 1.94, .045, 2.62, .06, C.gold);
  for (let i = 0; i < 7; i++) box(x, y + .7 + i * .39, z + 1.96, 2.1, .04, .07, C.gold);
  for (const side of [-1, 1]) box(x + side * .12, y + 1.75, z + 2.03, .055, .23, .06, C.ink);
  for (let i = 0; i < 3; i++) {
    const pz = z + 2.9 - i * .22, bottom = heightAt(x, pz) - .08, top = y + .14 + i * .11;
    box(x, (top + bottom) / 2, pz, 2.9, top - bottom, 1 - i * .2, C.stone);
  }
  // Gable faces and deep eaves: stepped tiles curl upwards at either end.
  for (let i = -18; i <= 18; i++) {
    const dx = i * .2, rise = 1.76 * (1 - Math.abs(i) / 18);
    const curl = Math.max(0, (Math.abs(i) - 14) / 4) ** 2 * .32;
    const roofY = y + 3.98 + rise + curl;
    if (Math.abs(dx) < 2.5) box(x + dx, y + 3.68 + rise / 2, z, .2, .42 + rise, 3.8, C.darkWood);
    box(x + dx, roofY, z, .23, .17, 6.4, i % 2 ? C.roof : C.tile);
    for (let j = -13; j <= 13; j++) box(x + dx, roofY + .115, z + j * .24, .205, .06, .055, C.tile);
    for (const side of [-1, 1]) {
      box(x + dx, roofY - .13, z + side * 3.11, .22, .18, .17, C.gold);
      box(x + dx, roofY + .035, z + side * 3.23, .22, .15, .18, C.ink);
    }
  }
  box(x, y + 5.94, z, .32, .28, 6.8, C.tile);
  for (const side of [-1, 1]) {
    box(x, y + 6.15, z + side * 3.35, .44, .43, .23, C.gold);
    box(x, y + 6.36, z + side * 3.35, .24, .12, .29, C.ink);
  }
  box(x, y + .88, z + 3.45, 1.5, .85, .7, C.wood);
  const chestGround = heightAt(x, z + 3.45), chestBottom = y + .455;
  for (const dx of [-.59, .59]) box(x + dx, (chestGround + chestBottom) / 2, z + 3.45, .16, chestBottom - chestGround, .53, C.darkWood);
  obstacle(x, z + 3.45, .75, .35);
  for (let i = 0; i < 12; i++) box(x - .7 + i * .127, y + 1.32, z + 3.45, .07, .045, .7, C.darkWood);
  box(x, y + 2.31, z + 2.57, .1, 2.1, .1, C.gold);
  box(x, y + 1.3, z + 2.57, .22, .25, .22, '#d7be86');
}

function kitsune(box, obstacle, heightAt, x, z, side) {
  const y = heightAt(x, z);
  box(x, y + .18, z, .95, .36, 1.05, C.stone);
  box(x, y + .4, z, .78, .12, .88, C.paleStone);
  box(x, y + .87, z, .44, .9, .5, C.ivory);
  box(x, y + 1.43, z + .08, .49, .45, .52, C.ivory);
  box(x, y + 1.34, z + .39, .28, .2, .33, C.ivory);
  box(x, y + 1.39, z + .57, .12, .09, .055, C.ink);
  for (const dx of [-.17, .17]) {
    box(x + dx, y + 1.82, z, .14, .39, .17, C.ivory);
    box(x + dx, y + 1.81, z + .09, .06, .19, .02, '#bc8d7a');
    box(x + dx, y + 1.5, z + .347, .065, .045, .025, C.ink);
    box(x + dx, y + .61, z + .23, .15, .35, .23, C.ivory);
  }
  box(x, y + 1.12, z + .28, .5, .37, .055, C.red);
  box(x, y + .91, z + .29, .24, .13, .055, C.red);
  box(x + side * .31, y + .79, z - .26, .23, .62, .28, C.ivory);
  box(x + side * .34, y + 1.13, z - .3, .2, .24, .22, C.paleStone);
  obstacle(x, z, .48, .53);
}

function teaRest(box, obstacle, heightAt) {
  const x = 10.8, z = 7, y = heightAt(x, z);
  // No raised model base: individual pavers sink directly into the bank.
  for (let i = -3; i <= 3; i++) for (let j = -2; j <= 2; j++) {
    const px = x + i * .52, pz = z + j * .52;
    box(px, heightAt(px, pz) + .025, pz, .49, .08, .49, i % 2 ? C.stone : C.paleStone);
  }
  box(x, y + .58, z + .55, 2.8, .18, .67, C.darkWood);
  obstacle(x, z + .55, 1.4, .335);
  for (const dx of [-1.1, 1.1]) {
    box(x + dx, y + .27, z + .55, .16, .55, .56, C.wood);
    obstacle(x + dx, z + .55, .1, .28);
  }
  box(x - .55, y + .71, z + .55, .8, .09, .62, C.red);
  box(x + .62, y + .71, z + .55, .67, .07, .56, C.ink);
  box(x + .5, y + .84, z + .53, .25, .22, .24, C.ivory);
  box(x + .82, y + .8, z + .67, .12, .15, .12, C.ivory);
  box(x, y + 1.8, z - .5, .09, 3.6, .09, C.darkWood);
  obstacle(x, z - .5, .07, .07);
  const radius = 2.05, cell = .13;
  for (let ix = -15; ix <= 15; ix++) for (let iz = -15; iz <= 15; iz++) {
    const dx = ix * cell, dz = iz * cell, r = Math.hypot(dx, dz);
    if (r > radius) continue;
    const sector = Math.floor((Math.atan2(dz, dx) + Math.PI) / (Math.PI / 8));
    box(x + dx, y + 3.25 + .65 * (1 - r / radius), z - .5 + dz, .134, .07, .134, sector % 2 ? C.red : C.bright);
  }
  for (let i = 0; i < 16; i++) for (let r = .15; r <= radius; r += .09) {
    const angle = i * Math.PI / 8;
    box(x + Math.cos(angle) * r, y + 3.3 + .65 * (1 - r / radius), z - .5 + Math.sin(angle) * r, .045, .035, .045, C.gold);
  }
  box(x, y + 3.99, z - .5, .15, .21, .15, C.ink);
}

/** Human-scale landmarks. Terrain and navigation remain owned by the caller. */
export function createLandmarks(scene, { heightAt, riverX }) {
  const { box, flush, glowMaterial } = blockBuilder(scene);
  const colliders = [], lights = [];
  const obstacle = (x, z, halfX, halfZ) => colliders.push({ type: 'box', x, z, halfX, halfZ });
  const centerX = riverX(4);
  bridge(scene, box, colliders, centerX);
  torii(box, obstacle, heightAt);
  shrine(box, obstacle, heightAt);
  teaRest(box, obstacle, heightAt);

  // Courtyard paving follows the valley floor rather than flattening a pedestal.
  for (let i = -5; i <= 5; i++) for (let j = -4; j <= 4; j++) {
    const x = 25 + i * .87, z = -25.5 + j * .78;
    if (Math.abs(i) > 3 && Math.abs(j) > 2) continue;
    box(x, heightAt(x, z) + .018, z, .82, .07, .73, (i + j) % 3 ? C.stone : C.paleStone);
  }
  kitsune(box, obstacle, heightAt, 20.1, -24.2, -1);
  kitsune(box, obstacle, heightAt, 27.5, -24.2, 1);

  function lantern(x, z, size, lit) {
    const ground = heightAt(x, z);
    const b = (dx, y, dz, w, h, d, color, glow = false) => box(x + dx * size, ground + y * size, z + dz * size, w * size, h * size, d * size, color, glow);
    b(0, .11, 0, .85, .22, .85, C.stone);
    b(0, .3, 0, .62, .16, .62, C.paleStone);
    b(0, .79, 0, .25, .9, .25, C.stone);
    b(0, 1.23, 0, .68, .15, .68, C.paleStone);
    b(0, 1.56, 0, .42, .53, .42, '#fff0c8', true);
    for (const dx of [-.27, .27]) for (const dz of [-.27, .27]) b(dx, 1.55, dz, .1, .6, .1, C.stone);
    for (let i = 0; i < 5; i++) b(0, 1.9 + i * .1, 0, 1.05 - i * .19, .12, 1.05 - i * .19, i % 2 ? C.paleStone : C.stone);
    b(0, 2.48, 0, .15, .2, .15, C.paleStone);
    b(.28, 1.98, -.2, .36, .04, .32, C.moss);
    obstacle(x, z, .43 * size, .43 * size);
    if (lit) {
      const light = new THREE.PointLight('#ffbd73', 0, 8, 2);
      light.position.set(x, ground + 1.55 * size, z);
      light.castShadow = false;
      scene.add(light);
      lights.push(light);
    }
  }
  lantern(centerX - 6.9, 6.4, .95, true);
  lantern(centerX + 6.9, 1.6, .95, true);
  lantern(18.7, -20.5, 1, true);
  lantern(27.3, -20.5, 1, false);
  lantern(20.5, -28.3, 1.1, true);
  lantern(29.5, -28.3, 1.1, false);
  lantern(14.1, -7.0, .85, false);
  lantern(15.4, -15.6, .85, false);
  lantern(10.8, 8.4, .8, false);
  flush();
  return {
    colliders,
    setNight(night) {
      glowMaterial.emissiveIntensity = night ? 2.4 : .12;
      lights.forEach(light => { light.intensity = night ? 7 : 0; });
    },
  };
}
