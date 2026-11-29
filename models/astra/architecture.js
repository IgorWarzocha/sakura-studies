import * as THREE from 'three';

export function createArchitecture(box, scene) {
  const lights = [];
  const halos = [];
  const glowCanvas = document.createElement('canvas');
  glowCanvas.width = glowCanvas.height = 64;
  const context = glowCanvas.getContext('2d');
  const gradient = context.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, 'rgba(255,220,146,.5)');
  gradient.addColorStop(.2, 'rgba(255,167,65,.2)');
  gradient.addColorStop(1, 'rgba(255,135,45,0)');
  context.fillStyle = gradient;
  context.fillRect(0, 0, 64, 64);
  const glowTexture = new THREE.CanvasTexture(glowCanvas);
  function light(x, y, z, power, distance) {
    const lamp = new THREE.PointLight('#ffb75d', 0, distance, 2);
    lamp.position.set(x, y, z);
    lamp.userData.power = power;
    lights.push(lamp);
    scene.add(lamp);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    halo.position.copy(lamp.position);
    halo.scale.setScalar(power > 2 ? 1.1 : .7);
    halo.visible = false;
    scene.add(halo);
    halos.push(halo);
  }

  // A gently arched bridge with individually stepped planks and pegged rails.
  for (let i = 0; i < 19; i++) {
    const z = -.02 + i * .15;
    const y = .25 + Math.sin(i / 18 * Math.PI) * .42;
    box(-2.9, y, z, 1.32, .12, .142, i % 3 ? '#b85b42' : '#c26e4c');
    for (const side of [-1, 1]) {
      const x = -2.9 + side * .66;
      box(x, y + .57, z, .105, .095, .175, '#a83d31');
      box(x, y + .28, z, .055, .055, .16, '#b84633');
      box(-2.9 + side * .46, y + .065, z, .035, .006, .025, '#714235');
      if (i % 3 === 0) {
        box(x, y + .26, z, .11, .73, .11, '#a84030');
        box(x, y + .65, z, .17, .075, .17, '#463b30');
      }
    }
  }
  for (const z of [.12, 2.48]) for (const x of [-3.43, -2.37]) box(x, -.1, z, .17, .62, .17, '#633d30');

  const tx = 2.28, tz = -1.04;
  for (const side of [-1, 1]) {
    box(tx + side * .9, 1.45, tz, .24, 2.75, .26, '#b94732');
    box(tx + side * .9, .24, tz, .3, .36, .34, '#363b34');
    box(tx + side * .9, .075, tz, .47, .12, .46, '#a4a697');
    box(tx + side * .9, 2.77, tz, .37, .10, .36, '#d5734a');
  }
  box(tx, 2.22, tz, 2.55, .17, .23, '#bf5237');
  box(tx, 2.83, tz, 2.83, .23, .4, '#bf5338');
  box(tx, 2.99, tz, 3.08, .12, .47, '#303b35');
  for (const side of [-1, 1]) {
    box(tx + side * 1.49, 3.065, tz, .38, .11, .47, '#303b35');
    box(tx + side * 1.6, 3.13, tz, .19, .08, .47, '#303b35');
    box(tx + side * 1.36, 2.89, tz + .21, .35, .035, .035, '#e09a60');
  }
  box(tx, 2.57, tz, .14, .48, .16, '#a13a2d');
  box(tx, 2.58, tz + .19, .31, .42, .075, '#ba9b58');
  box(tx, 2.58, tz + .235, .22, .32, .025, '#354037');
  for (let i = 0; i < 3; i++) box(tx, 2.66 - i * .074, tz + .254, .075, .025, .015, '#e8c88b');
  for (let i = 0; i < 25; i++) {
    const x = tx - .87 + i * .073;
    const y = 2.32 - Math.sin(i / 24 * Math.PI) * .17;
    box(x, y, tz + .16, .08, .047, .043, i % 2 ? '#b59b65' : '#d0b781');
    if (i % 6 === 0 && i > 0 && i < 24) {
      box(x, y - .09, tz + .18, .065, .16, .025, '#fff4d9');
      box(x + .045, y - .19, tz + .18, .11, .06, .025, '#fff4d9');
      box(x + .065, y - .26, tz + .18, .065, .13, .025, '#fff4d9');
    }
  }

  // A small roofed hokora stands behind the gate.
  const sx = 2.7, sz = -2.63;
  box(sx, .19, sz, 1.62, .26, 1.3, '#858e7e');
  box(sx, .36, sz, 1.45, .12, 1.17, '#b8b7a0');
  box(sx, 1.03, sz, 1.17, 1.25, .86, '#77503b');
  box(sx, 1.07, sz + .44, .68, .9, .035, '#332f28');
  for (let i = 0; i < 7; i++) box(sx - .32 + i * .107, 1.07, sz + .47, .036, .9, .045, '#b28959');
  for (const side of [-1, 1]) box(sx + side * .57, 1.04, sz + .42, .14, 1.31, .14, '#a96b43');
  for (let i = 0; i < 9; i++) {
    const x = sx + (i - 4) * .2;
    const y = 1.75 + (1 - Math.abs(i - 4) / 4) * .38;
    box(x, y, sz, .23, .1, 1.4, i % 2 ? '#4d6261' : '#425855');
    for (let j = 0; j < 8; j++) box(x, y + .065, sz - .66 + j * .19, .2, .045, .055, '#647775');
    if (i === 0 || i === 8) box(x, y + .08, sz, .24, .08, 1.52, '#556d68');
  }
  box(sx, 2.2, sz, .14, .1, 1.52, '#637773');
  box(sx, .57, sz + .66, .66, .27, .38, '#90663e');
  for (let i = 0; i < 7; i++) box(sx - .3 + i * .1, .717, sz + .66, .07, .035, .38, '#3c3b2c');

  function lantern(x, z, scale = 1) {
    const stone = '#929d90';
    box(x, .17, z, .65 * scale, .22, .65 * scale, '#7b897c');
    box(x, .54 * scale, z, .22 * scale, .68 * scale, .22 * scale, stone);
    box(x, .86 * scale, z, .51 * scale, .12 * scale, .51 * scale, '#afb39f');
    box(x, 1.07 * scale, z, .34 * scale, .31 * scale, .34 * scale, '#fff2c8', 'glow');
    for (const dx of [-.22, .22]) for (const dz of [-.22, .22]) box(x + dx * scale, 1.07 * scale, z + dz * scale, .075 * scale, .4 * scale, .075 * scale, stone);
    for (let i = 0; i < 4; i++) box(x, (1.3 + i * .095) * scale, z, (.76 - i * .15) * scale, .105 * scale, (.76 - i * .15) * scale, i % 2 ? '#a2aa93' : '#899986');
    box(x, 1.73 * scale, z, .12 * scale, .17 * scale, .12 * scale, '#b1b79c');
    box(x + .18 * scale, 1.37 * scale, z - .1 * scale, .24 * scale, .035, .23 * scale, '#6b824c');
    light(x, 1.1 * scale, z, 5, 4);
  }
  lantern(-.1, 2.95, .82);
  lantern(3.78, -.25, .82);
  lantern(-3.88, -1.25, .68);

  // Two tiny kitsune with red votive bibs flank the shrine approach.
  for (const side of [-1, 1]) {
    const x = tx + side * .92, z = -.35;
    box(x, .21, z, .43, .25, .4, '#939b8a');
    box(x, .48, z, .23, .37, .25, '#dfd7bc');
    box(x, .72, z + .025, .25, .22, .25, '#e9dfc5');
    box(x, .68, z + .17, .13, .09, .16, '#e9dfc5');
    for (const dx of [-.08, .08]) {
      box(x + dx, .9, z - .025, .075, .16, .08, '#d8caaa');
      box(x + dx, .75, z + .159, .03, .03, .014, '#403b30');
    }
    box(x, .58, z + .135, .22, .14, .025, '#bd4739');
    box(x + side * .15, .41, z - .12, .12, .25, .12, '#d6cbae');
  }

  // A tea bench and a ribbed, vermilion wagasa on the pond's far bank.
  const ux = 3.65, uz = 2.32;
  box(ux - .13, .16, uz, 1.3, .09, 1.18, '#b1aa7d');
  box(ux - .12, .45, uz + .35, 1.05, .12, .42, '#843e32');
  for (const dx of [-.43, .43]) box(ux + dx - .12, .27, uz + .35, .09, .32, .3, '#614033');
  box(ux - .41, .52, uz + .35, .36, .05, .38, '#bd5647');
  box(ux + .16, .52, uz + .35, .3, .055, .3, '#503e2b');
  box(ux + .14, .59, uz + .33, .13, .1, .13, '#e8dfc3');
  box(ux + .3, .568, uz + .4, .06, .075, .06, '#e8dfc3');
  box(ux, 1.33, uz - .2, .065, 2.3, .065, '#654b36');
  for (let x = -.9; x <= .9; x += .09) for (let z = -.9; z <= .9; z += .09) {
    const r = Math.hypot(x, z);
    if (r > .9) continue;
    const sector = Math.floor((Math.atan2(z, x) + Math.PI) / (Math.PI / 6));
    const y = 2.23 + .34 * (1 - r / .9);
    box(ux + x, y, uz - .2 + z, .094, .052, .094, sector % 2 ? '#c34b3c' : '#db6147');
  }
  for (let i = 0; i < 12; i++) for (let r = .15; r < .9; r += .075) {
    const a = i * Math.PI / 6;
    box(ux + Math.cos(a) * r, 2.272 + .34 * (1 - r / .9), uz - .2 + Math.sin(a) * r, .033, .027, .033, '#e5a071');
  }
  box(ux, 2.61, uz - .2, .095, .14, .095, '#4e4433');

  // Paper lanterns hang from the low flowering bough.
  for (let i = 0; i < 3; i++) {
    const x = -3.05 + i * .64, z = .84, y = 2.35 + i * .17;
    box(x, y + .46, z, .018, .45, .018, '#6e5340');
    for (let j = 0; j < 7; j++) {
      const width = .16 + Math.sin(j / 6 * Math.PI) * .13;
      box(x, y + j * .055, z, width, .056, width, i === 1 ? '#fff0cd' : (j % 2 ? '#c96545' : '#df8056'), i === 1 ? 'glow' : 'paper');
    }
    box(x, y - .035, z, .12, .045, .12, '#5a4833');
    box(x, y + .375, z, .12, .045, .12, '#5a4833');
    light(x, y + .15, z, 1.1, 2.7);
  }
  return { setNight(night) {
    lights.forEach(lamp => { lamp.intensity = night ? lamp.userData.power : 0; });
    halos.forEach(halo => { halo.visible = night; });
  } };
}
