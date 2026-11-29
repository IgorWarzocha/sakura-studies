import * as THREE from 'three';
import { GRID_X, GRID_Z, VOXEL_SCALE } from './dioramaBuilder.js';

export function gridToWorld(gx, gy, gz) {
  return new THREE.Vector3(
    (gx - GRID_X * 0.5) * VOXEL_SCALE,
    gy * VOXEL_SCALE,
    (gz - GRID_Z * 0.5) * VOXEL_SCALE
  );
}

export function createAnimatedElements(scene, metadata) {
  const animGroup = new THREE.Group();
  animGroup.name = 'animated-elements';
  scene.add(animGroup);

  const koiSystem = buildKoiFish(animGroup);
  const petalSystem = buildSakuraPetals(animGroup, metadata.sakuraBounds);
  const chochinSystem = buildHangingLanterns(animGroup, metadata.hangingLanternAnchors);
  const floatingLanterns = buildFloatingWaterLanterns(animGroup, metadata.floatingLanternSpots);
  const waterfallSystem = buildWaterfallParticles(animGroup, metadata.waterfallPos);
  const shishiSystem = buildShishiOdoshi(animGroup, metadata.shishiOdoshiPos);
  const steamSystem = buildTeaSteam(animGroup, metadata.teapotPos);
  const fireflySystem = buildFireflies(animGroup);
  const butterflySystem = buildButterflies(animGroup);
  const rippleSystem = buildWaterRipples(animGroup);

  return {
    group: animGroup,
    setPetalsEnabled(enabled) {
      petalSystem.fallingMesh.visible = enabled;
    },
    triggerBlossomGust() {
      petalSystem.triggerGust();
    },
    spawnRippleAtWorld(worldX, worldZ) {
      rippleSystem.spawnDynamicRipple(worldX, worldZ);
    },
    setNightFactor(nightFactor, sunsetFactor) {
      const ffVis = Math.max(0, Math.min(1, sunsetFactor * 0.45 + nightFactor * 1.0));
      fireflySystem.setVisibility(ffVis);

      // Butterflies fly in morning & sunset, rest at moonlit night
      butterflySystem.setVisibility(Math.max(0, 1.0 - nightFactor * 1.35));

      // Hanging chochin lanterns glow warmly at dusk/night
      const glow = 0.6 + sunsetFactor * 0.9 + nightFactor * 1.65;
      for (const m of chochinSystem.emissiveMats) m.emissiveIntensity = glow;
      for (const l of chochinSystem.lights) {
        l.intensity = l.userData.baseIntensity * (0.2 + sunsetFactor * 0.85 + nightFactor * 1.65);
      }

      // Floating Toro Nagashi water lanterns emerge beautifully at Sunset & Moonlit Night!
      const toroVis = Math.max(0, Math.min(1, sunsetFactor * 0.7 + nightFactor * 1.0));
      floatingLanterns.setNightMode(toroVis);
    },
    update(time, dt) {
      koiSystem.update(time);
      petalSystem.update(time, dt);
      chochinSystem.update(time);
      floatingLanterns.update(time);
      waterfallSystem.update(time, dt);
      shishiSystem.update(time);
      steamSystem.update(time, dt);
      fireflySystem.update(time);
      butterflySystem.update(time);
      rippleSystem.update(time, dt);
    },
  };
}

// ============================================================
// 1. High-Detail Articulated Voxel Koi Fish (7 Nishikigoi varieties)
// ============================================================
function buildKoiFish(parent) {
  const koiConfigs = [
    {
      cx: 81, cz: 105, rx: 12.5, rz: 7.2, y: 13.6, speed: 0.40, phase: 0.0, dir: 1, figure8: true,
      colors: { head: 0xfff8f2, body: 0xdc3e2c, patch: 0xfff8f2, fin: 0xf67c5a }, // Kohaku
    },
    {
      cx: 97, cz: 103, rx: 10.2, rz: 6.6, y: 12.8, speed: 0.35, phase: 2.1, dir: -1, figure8: false,
      colors: { head: 0xf8c846, body: 0xefb22c, patch: 0xfee288, fin: 0xfad86c }, // Yamabuki Ogon
    },
    {
      cx: 66, cz: 102, rx: 10.5, rz: 7.0, y: 14.2, speed: 0.45, phase: 4.3, dir: 1, figure8: false,
      colors: { head: 0xfffaf6, body: 0xfffaf6, patch: 0x25252b, fin: 0xdc3c2c }, // Sanke
    },
    {
      cx: 90, cz: 111, rx: 14.8, rz: 4.4, y: 13.2, speed: 0.32, phase: 1.0, dir: -1, figure8: true,
      colors: { head: 0xdc362a, body: 0xfff8f0, patch: 0xfff8f0, fin: 0xfff8f0 }, // Tancho
    },
    {
      cx: 60, cz: 82, rx: 5.4, rz: 12.2, y: 13.6, speed: 0.37, phase: 3.2, dir: 1, figure8: false,
      colors: { head: 0xee6c36, body: 0xf58e46, patch: 0xfff4ea, fin: 0xf9a864 }, // Orange Ogon under bridge
    },
    {
      cx: 108, cz: 109, rx: 6.4, rz: 4.8, y: 14.0, speed: 0.46, phase: 5.1, dir: -1, figure8: false,
      colors: { head: 0xfff8f4, body: 0xd63628, patch: 0x222228, fin: 0xfff8f4 }, // Showa
    },
    {
      cx: 74, cz: 93, rx: 8.0, rz: 5.2, y: 13.4, speed: 0.39, phase: 2.8, dir: 1, figure8: false,
      colors: { head: 0xf4f8fc, body: 0x82b4d8, patch: 0xe8563c, fin: 0xf4f8fc }, // Asagi (blue-red)
    },
  ];

  const v = VOXEL_SCALE * 2.15;
  const fishes = [];

  for (const cfg of koiConfigs) {
    const root = new THREE.Group();
    const makeMat = (hex) =>
      new THREE.MeshStandardMaterial({
        color: hex,
        roughness: 0.25,
        metalness: 0.08,
        emissive: new THREE.Color(hex),
        emissiveIntensity: 0.14,
      });

    // Tapered nose & head
    const snout = new THREE.Mesh(new THREE.BoxGeometry(v * 0.56, v * 0.42, v * 0.45), makeMat(cfg.colors.head));
    snout.position.set(0, 0, v * 0.85);
    root.add(snout);

    const head = new THREE.Mesh(new THREE.BoxGeometry(v * 0.78, v * 0.58, v * 0.72), makeMat(cfg.colors.head));
    head.position.set(0, 0, v * 0.42);
    root.add(head);

    const body = new THREE.Mesh(new THREE.BoxGeometry(v * 0.86, v * 0.66, v * 0.96), makeMat(cfg.colors.body));
    body.position.set(0, 0, -v * 0.2);
    root.add(body);

    // Dorsal patch & dorsal fin ridge
    const dorsalPatch = new THREE.Mesh(new THREE.BoxGeometry(v * 0.64, v * 0.2, v * 0.68), makeMat(cfg.colors.patch));
    dorsalPatch.position.set(0, v * 0.34, -v * 0.12);
    root.add(dorsalPatch);

    const dorsalFin = new THREE.Mesh(new THREE.BoxGeometry(v * 0.12, v * 0.32, v * 0.65), makeMat(cfg.colors.fin));
    dorsalFin.position.set(0, v * 0.46, -v * 0.22);
    root.add(dorsalFin);

    // Sweeping pectoral fins
    const finGeo = new THREE.BoxGeometry(v * 0.64, v * 0.09, v * 0.4);
    const finMat = makeMat(cfg.colors.fin);
    const leftFin = new THREE.Mesh(finGeo, finMat);
    leftFin.position.set(v * 0.56, -v * 0.12, v * 0.1);
    leftFin.rotation.y = -0.38;
    root.add(leftFin);

    const rightFin = new THREE.Mesh(finGeo, finMat);
    rightFin.position.set(-v * 0.56, -v * 0.12, v * 0.1);
    rightFin.rotation.y = 0.38;
    root.add(rightFin);

    // Articulated rear spine + forked tail fin
    const midPivot = new THREE.Group();
    midPivot.position.set(0, 0, -v * 0.66);
    root.add(midPivot);

    const rearBody = new THREE.Mesh(new THREE.BoxGeometry(v * 0.54, v * 0.46, v * 0.68), makeMat(cfg.colors.patch));
    rearBody.position.set(0, 0, -v * 0.32);
    midPivot.add(rearBody);

    const tailPivot = new THREE.Group();
    tailPivot.position.set(0, 0, -v * 0.64);
    midPivot.add(tailPivot);

    const tailTop = new THREE.Mesh(new THREE.BoxGeometry(v * 0.14, v * 0.34, v * 0.72), makeMat(cfg.colors.fin));
    tailTop.position.set(0, v * 0.14, -v * 0.32);
    tailTop.rotation.x = 0.18;
    tailPivot.add(tailTop);

    const tailBot = new THREE.Mesh(new THREE.BoxGeometry(v * 0.14, v * 0.32, v * 0.68), makeMat(cfg.colors.fin));
    tailBot.position.set(0, -v * 0.14, -v * 0.30);
    tailBot.rotation.x = -0.18;
    tailPivot.add(tailBot);

    parent.add(root);
    fishes.push({ root, midPivot, tailPivot, leftFin, rightFin, cfg });
  }

  return {
    update(time) {
      for (const fish of fishes) {
        const { cfg, root, midPivot, tailPivot, leftFin, rightFin } = fish;
        const t = time * cfg.speed * cfg.dir + cfg.phase;
        const getPos = (ang) => ({
          gx: cfg.cx + Math.cos(ang) * cfg.rx,
          gz: cfg.figure8
            ? cfg.cz + Math.sin(ang * 2) * cfg.rz * 0.65
            : cfg.cz + Math.sin(ang) * cfg.rz,
        });
        const cur = getPos(t);
        const nxt = getPos(t + 0.04 * cfg.dir);
        const bob = Math.sin(time * 1.85 + cfg.phase) * 0.22;

        root.position.copy(gridToWorld(cur.gx, cfg.y + bob, cur.gz));
        root.rotation.y = Math.atan2(nxt.gx - cur.gx, nxt.gz - cur.gz);

        const wag = Math.sin(time * 7.4 + cfg.phase * 3.0);
        midPivot.rotation.y = wag * 0.24;
        tailPivot.rotation.y = Math.sin(time * 7.4 + cfg.phase * 3.0 - 0.85) * 0.4;
        leftFin.rotation.z = wag * 0.18;
        rightFin.rotation.z = -wag * 0.18;
      }
    },
  };
}

// ============================================================
// 2. Falling Sakura Petals + Pond Flower Rafts + Interactive Gust (Sakura Fubuki)
// ============================================================
function buildSakuraPetals(parent, sakuraBounds) {
  const FALL_COUNT = 540;
  const FLOAT_COUNT = 110;

  const petalGeo = new THREE.BoxGeometry(VOXEL_SCALE * 0.85, VOXEL_SCALE * 0.16, VOXEL_SCALE * 0.62);
  const petalMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.62,
    metalness: 0.0,
    emissive: new THREE.Color(0xffb8cf),
    emissiveIntensity: 0.16,
  });

  const palette = [
    new THREE.Color(0xffd2e0),
    new THREE.Color(0xf7aac3),
    new THREE.Color(0xfff2f6),
    new THREE.Color(0xef90b0),
  ];

  const fallingMesh = new THREE.InstancedMesh(petalGeo, petalMat, FALL_COUNT);
  parent.add(fallingMesh);

  const petals = [];
  const dummy = new THREE.Object3D();
  let gustStrength = 0;

  const pickSpawn = () => {
    if (sakuraBounds && sakuraBounds.length > 0 && Math.random() < 0.85) {
      const c = sakuraBounds[Math.floor(Math.random() * sakuraBounds.length)];
      return {
        x: c.cx + (Math.random() - 0.5) * c.rx * 1.9,
        y: c.cy + (Math.random() - 0.4) * c.ry * 1.3,
        z: c.cz + (Math.random() - 0.5) * c.rz * 1.9,
      };
    }
    return {
      x: 10 + Math.random() * 96,
      y: 52 + Math.random() * 34,
      z: 14 + Math.random() * 92,
    };
  };

  for (let i = 0; i < FALL_COUNT; i++) {
    const s = pickSpawn();
    petals.push({
      x: s.x,
      y: 18 + Math.random() * 68,
      z: s.z,
      vy: 2.5 + Math.random() * 2.5,
      vx: 1.4 + Math.random() * 1.7,
      vz: 1.1 + Math.random() * 1.5,
      rx: Math.random() * Math.PI * 2,
      ry: Math.random() * Math.PI * 2,
      rz: Math.random() * Math.PI * 2,
      spinX: (Math.random() - 0.5) * 3.0,
      spinY: (Math.random() - 0.5) * 2.5,
      spinZ: (Math.random() - 0.5) * 2.8,
      swayPhase: Math.random() * Math.PI * 2,
      scale: 0.65 + Math.random() * 0.65,
    });
    fallingMesh.setColorAt(i, palette[i % palette.length]);
  }
  fallingMesh.instanceColor.needsUpdate = true;

  // Floating pond flower rafts (hana-ikada)
  const floatMesh = new THREE.InstancedMesh(petalGeo, petalMat, FLOAT_COUNT);
  parent.add(floatMesh);

  const floaters = [];
  for (let i = 0; i < FLOAT_COUNT; i++) {
    const inStream = i < 28;
    const gx = inStream ? (51 + Math.random() * 16) : (48 + Math.random() * 68);
    const gz = inStream ? (40 + Math.random() * 44) : (91 + Math.random() * 25);
    floaters.push({
      baseX: gx,
      baseZ: gz,
      phase: Math.random() * Math.PI * 2,
      radius: 0.65 + Math.random() * 1.25,
      speed: 0.28 + Math.random() * 0.36,
      rot: Math.random() * Math.PI * 2,
      scale: 0.72 + Math.random() * 0.5,
    });
    floatMesh.setColorAt(i, palette[i % palette.length]);
  }
  floatMesh.instanceColor.needsUpdate = true;

  return {
    fallingMesh,
    triggerGust() {
      gustStrength = 1.0;
    },
    update(time, dt) {
      const clampedDt = Math.min(dt, 0.05);
      gustStrength = Math.max(0, gustStrength - clampedDt * 0.38);
      const gustMul = 1.0 + gustStrength * 4.5;

      if (fallingMesh.visible) {
        for (let i = 0; i < FALL_COUNT; i++) {
          const p = petals[i];
          const swirl = Math.sin(time * 0.8 + p.swayPhase) * (1.8 + gustStrength * 6.0);
          p.y -= p.vy * (1.0 + gustStrength * 0.45) * clampedDt;
          p.x += (p.vx * gustMul + swirl) * clampedDt;
          p.z += (p.vz * gustMul + Math.cos(time * 0.65 + p.swayPhase) * (1.4 + gustStrength * 4.2)) * clampedDt;
          p.rx += p.spinX * gustMul * clampedDt;
          p.ry += p.spinY * gustMul * clampedDt;
          p.rz += p.spinZ * gustMul * clampedDt;

          if (p.y < 16.8 || p.x > GRID_X + 6 || p.z > GRID_Z + 6 || p.x < -6) {
            const s = pickSpawn();
            p.x = s.x;
            p.y = s.y;
            p.z = s.z;
          }

          dummy.position.copy(gridToWorld(p.x, p.y, p.z));
          dummy.rotation.set(p.rx, p.ry, p.rz);
          dummy.scale.setScalar(p.scale);
          dummy.updateMatrix();
          fallingMesh.setMatrixAt(i, dummy.matrix);
        }
        fallingMesh.instanceMatrix.needsUpdate = true;
      }

      for (let i = 0; i < FLOAT_COUNT; i++) {
        const f = floaters[i];
        const gx = f.baseX + Math.sin(time * f.speed + f.phase) * f.radius;
        const gz = f.baseZ + Math.cos(time * f.speed * 0.8 + f.phase) * f.radius;
        const gy = 16.58 + Math.sin(time * 1.9 + f.phase) * 0.1;
        dummy.position.copy(gridToWorld(gx, gy, gz));
        dummy.rotation.set(0, f.rot + time * 0.14, 0);
        dummy.scale.setScalar(f.scale);
        dummy.updateMatrix();
        floatMesh.setMatrixAt(i, dummy.matrix);
      }
      floatMesh.instanceMatrix.needsUpdate = true;
    },
  };
}

// ============================================================
// 3. Detailed Swaying Hanging Chochin Paper Lanterns
// ============================================================
function buildHangingLanterns(parent, anchors) {
  const lanterns = [];
  const lights = [];
  const emissiveMats = [];
  const v = VOXEL_SCALE;

  const capMat = new THREE.MeshStandardMaterial({ color: 0x222026, roughness: 0.35 });
  const cordMat = new THREE.MeshStandardMaterial({ color: 0x3b2d26, roughness: 0.8 });
  const tasselMat = new THREE.MeshStandardMaterial({ color: 0xc9353c, roughness: 0.65 });

  anchors.forEach((anchor, idx) => {
    const pivot = new THREE.Group();
    pivot.position.copy(gridToWorld(anchor.x, anchor.y, anchor.z));

    const cord = new THREE.Mesh(new THREE.BoxGeometry(v * 0.38, v * 1.5, v * 0.38), cordMat);
    cord.position.y = -v * 0.75;
    pivot.add(cord);

    const topCap = new THREE.Mesh(new THREE.BoxGeometry(v * 1.6, v * 0.45, v * 1.6), capMat);
    topCap.position.y = -v * 1.6;
    pivot.add(topCap);

    const isRedChochin = idx === 0;
    const bodyCol = isRedChochin ? 0xff7652 : 0xffe2a2;
    const bodyMat = new THREE.MeshStandardMaterial({
      color: bodyCol,
      emissive: new THREE.Color(isRedChochin ? 0xff5a36 : 0xffbe5e),
      emissiveIntensity: 0.85,
      roughness: 0.42,
      toneMapped: false,
    });
    emissiveMats.push(bodyMat);

    // Sculpted ribbed chochin body (wider center + slightly tapered ends)
    const globe = new THREE.Mesh(new THREE.BoxGeometry(v * 2.1, v * 2.5, v * 2.1), bodyMat);
    globe.position.y = -v * 3.05;
    pivot.add(globe);

    const rib = new THREE.Mesh(new THREE.BoxGeometry(v * 2.25, v * 0.25, v * 2.25), capMat);
    rib.position.y = -v * 3.05;
    pivot.add(rib);

    const botCap = new THREE.Mesh(new THREE.BoxGeometry(v * 1.5, v * 0.4, v * 1.5), capMat);
    botCap.position.y = -v * 4.5;
    pivot.add(botCap);

    const tassel = new THREE.Mesh(new THREE.BoxGeometry(v * 0.38, v * 1.25, v * 0.38), tasselMat);
    tassel.position.y = -v * 5.3;
    pivot.add(tassel);

    const light = new THREE.PointLight(isRedChochin ? 0xff8244 : 0xffc068, 1.1, 6.2, 1.75);
    light.position.y = -v * 3.05;
    light.userData.baseIntensity = 1.1;
    pivot.add(light);
    lights.push(light);

    parent.add(pivot);
    lanterns.push({ pivot, phase: idx * 1.9 + 0.4 });
  });

  return {
    lights,
    emissiveMats,
    update(time) {
      for (const l of lanterns) {
        l.pivot.rotation.z = Math.sin(time * 1.45 + l.phase) * 0.06;
        l.pivot.rotation.x = Math.cos(time * 1.15 + l.phase) * 0.038;
      }
    },
  };
}

// ============================================================
// 4. Floating Glowing Toro Nagashi Paper Water Lanterns (Sunset & Night Magic!)
// ============================================================
function buildFloatingWaterLanterns(parent, spots) {
  const v = VOXEL_SCALE;
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x6c4c34, roughness: 0.72 });
  const paperMat = new THREE.MeshStandardMaterial({
    color: 0xfff0c8,
    emissive: new THREE.Color(0xffb44c),
    emissiveIntensity: 1.5,
    roughness: 0.35,
    toneMapped: false,
  });

  const group = new THREE.Group();
  parent.add(group);

  const items = spots.map((s, idx) => {
    const item = new THREE.Group();

    const raft = new THREE.Mesh(new THREE.BoxGeometry(v * 2.8, v * 0.42, v * 2.8), woodMat);
    item.add(raft);

    const body = new THREE.Mesh(new THREE.BoxGeometry(v * 1.8, v * 2.2, v * 1.8), paperMat);
    body.position.y = v * 1.25;
    item.add(body);

    const cornerGeo = new THREE.BoxGeometry(v * 0.25, v * 2.3, v * 0.25);
    for (const dx of [-0.9, 0.9]) {
      for (const dz of [-0.9, 0.9]) {
        const post = new THREE.Mesh(cornerGeo, woodMat);
        post.position.set(v * dx, v * 1.25, v * dz);
        item.add(post);
      }
    }

    const light = new THREE.PointLight(0xffb04a, 0.0, 4.5, 1.8);
    light.position.y = v * 1.6;
    item.add(light);

    group.add(item);
    return { item, light, base: s, phase: idx * 2.2 + 0.5 };
  });

  let currentVis = 0;

  return {
    setNightMode(vis) {
      currentVis = vis;
      group.visible = vis > 0.05;
      paperMat.emissiveIntensity = 0.8 + vis * 1.6;
      for (const it of items) {
        it.light.intensity = vis * 1.35;
      }
    },
    update(time) {
      if (!group.visible) return;
      for (const it of items) {
        const gx = it.base.x + Math.sin(time * 0.26 + it.phase) * 2.4;
        const gz = it.base.z + Math.cos(time * 0.22 + it.phase) * 1.8;
        const gy = 16.58 + Math.sin(time * 1.7 + it.phase) * 0.14;
        it.item.position.copy(gridToWorld(gx, gy, gz));
        it.item.rotation.y = time * 0.12 + it.phase;
        it.item.rotation.z = Math.sin(time * 1.4 + it.phase) * 0.04;
        it.item.scale.setScalar(0.6 + currentVis * 0.4);
      }
    },
  };
}

// ============================================================
// 5. Twin Waterfall Droplets & Plunge Pool Mist
// ============================================================
function buildWaterfallParticles(parent, wfPos) {
  const COUNT = 85;
  const geo = new THREE.BoxGeometry(VOXEL_SCALE * 0.78, VOXEL_SCALE * 0.78, VOXEL_SCALE * 0.78);
  const mat = new THREE.MeshStandardMaterial({
    color: 0xeafcff,
    roughness: 0.25,
    transparent: true,
    opacity: 0.82,
  });
  const mesh = new THREE.InstancedMesh(geo, mat, COUNT);
  parent.add(mesh);

  const drops = Array.from({ length: COUNT }, (_, i) => {
    const isMist = i >= 55;
    return {
      isMist,
      t: Math.random(),
      lane: (Math.random() - 0.5) * 6.0,
      speed: isMist ? (0.42 + Math.random() * 0.35) : (0.95 + Math.random() * 0.65),
      spreadX: (Math.random() - 0.5) * 6.2,
      spreadZ: (Math.random() - 0.5) * 3.8,
    };
  });
  const dummy = new THREE.Object3D();

  return {
    update(time, dt) {
      const clampedDt = Math.min(dt, 0.05);
      for (let i = 0; i < COUNT; i++) {
        const d = drops[i];
        d.t = (d.t + clampedDt * d.speed) % 1.0;

        let gx, gy, gz, sc;
        if (!d.isMist) {
          gx = wfPos.x + d.lane;
          if (d.t < 0.5) {
            const u = d.t * 2.0;
            gy = 32.5 - u * 9.5;
            gz = 23.2 + u * 2.2;
          } else {
            const u = (d.t - 0.5) * 2.0;
            gy = 23.0 - u * 6.5;
            gz = 30.8 + u * 2.8;
          }
          sc = 0.65 + Math.sin(d.t * Math.PI) * 0.6;
        } else {
          gx = wfPos.x + d.spreadX + Math.sin(time * 1.4 + i) * 0.45;
          gy = 16.8 + d.t * 5.2;
          gz = 33.0 + d.spreadZ + d.t * 1.6;
          sc = Math.sin(d.t * Math.PI) * 1.05;
        }

        dummy.position.copy(gridToWorld(gx, gy, gz));
        dummy.rotation.set(time * 2 + i, time * 1.5, 0);
        dummy.scale.setScalar(Math.max(0.01, sc));
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

// ============================================================
// 6. Rocking Shishi-Odoshi Bamboo Water Clapper
// ============================================================
function buildShishiOdoshi(parent, pos) {
  if (!pos) return { update() {} };
  const v = VOXEL_SCALE;
  const pivot = new THREE.Group();
  pivot.position.copy(gridToWorld(pos.x, pos.y, pos.z));

  const bambooMat = new THREE.MeshStandardMaterial({ color: 0x73a454, roughness: 0.6 });
  const nodeMat = new THREE.MeshStandardMaterial({ color: 0x98bf76, roughness: 0.55 });

  const tube = new THREE.Mesh(new THREE.BoxGeometry(v * 1.15, v * 1.15, v * 5.6), bambooMat);
  tube.position.z = v * 0.4;
  pivot.add(tube);

  const ring = new THREE.Mesh(new THREE.BoxGeometry(v * 1.28, v * 1.28, v * 0.42), nodeMat);
  pivot.add(ring);

  parent.add(pivot);

  return {
    update(time) {
      const cycle = (time * 0.26) % 1.0;
      let angle = -0.24;
      if (cycle < 0.72) {
        angle = -0.24 + (cycle / 0.72) * 0.16;
      } else if (cycle < 0.84) {
        const u = (cycle - 0.72) / 0.12;
        angle = -0.08 + Math.sin(u * Math.PI * 0.5) * 0.58;
      } else {
        const u = (cycle - 0.84) / 0.16;
        angle = 0.50 - u * 0.74 + Math.sin(u * Math.PI * 2) * 0.04 * (1 - u);
      }
      pivot.rotation.x = angle;
    },
  };
}

// ============================================================
// 7. Matcha Tetsubin Teapot Rising Steam
// ============================================================
function buildTeaSteam(parent, teapotPos) {
  if (!teapotPos) return { update() {} };
  const COUNT = 18;
  const geo = new THREE.BoxGeometry(VOXEL_SCALE * 0.72, VOXEL_SCALE * 0.72, VOXEL_SCALE * 0.72);
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.34,
    roughness: 1.0,
    depthWrite: false,
  });
  const mesh = new THREE.InstancedMesh(geo, mat, COUNT);
  parent.add(mesh);

  const wisps = Array.from({ length: COUNT }, (_, i) => ({
    t: i / COUNT,
    speed: 0.26 + Math.random() * 0.12,
    phase: Math.random() * Math.PI * 2,
  }));
  const dummy = new THREE.Object3D();

  return {
    update(time, dt) {
      const clampedDt = Math.min(dt, 0.05);
      for (let i = 0; i < COUNT; i++) {
        const w = wisps[i];
        w.t = (w.t + clampedDt * w.speed) % 1.0;
        const gx = teapotPos.x + Math.sin(time * 1.4 + w.phase + w.t * 4) * (0.45 + w.t * 0.85);
        const gy = teapotPos.y + w.t * 7.2;
        const gz = teapotPos.z + Math.cos(time * 1.1 + w.phase) * (0.35 + w.t * 0.65);
        const sc = Math.sin(w.t * Math.PI) * (0.45 + w.t * 0.85);

        dummy.position.copy(gridToWorld(gx, gy, gz));
        dummy.rotation.set(time * 0.5, time * 0.8 + i, 0);
        dummy.scale.setScalar(Math.max(0.01, sc));
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

// ============================================================
// 8. Evening & Moonlit Fireflies (Hotaru)
// ============================================================
function buildFireflies(parent) {
  const COUNT = 54;
  const geo = new THREE.BoxGeometry(VOXEL_SCALE * 0.56, VOXEL_SCALE * 0.56, VOXEL_SCALE * 0.56);
  const mat = new THREE.MeshBasicMaterial({
    color: 0xffe482,
    transparent: true,
    opacity: 0.0,
    toneMapped: false,
  });
  const mesh = new THREE.InstancedMesh(geo, mat, COUNT);
  parent.add(mesh);

  const flies = Array.from({ length: COUNT }, () => ({
    bx: 18 + Math.random() * 88,
    by: 19 + Math.random() * 34,
    bz: 26 + Math.random() * 84,
    rx: 2.8 + Math.random() * 6.0,
    ry: 1.6 + Math.random() * 3.8,
    rz: 2.8 + Math.random() * 6.0,
    speed: 0.42 + Math.random() * 0.55,
    phase: Math.random() * Math.PI * 2,
    blinkSpeed: 1.8 + Math.random() * 2.5,
  }));
  const dummy = new THREE.Object3D();
  let visibility = 0;

  return {
    setVisibility(v) {
      visibility = v;
      mat.opacity = v * 0.96;
      mesh.visible = v > 0.02;
    },
    update(time) {
      if (!mesh.visible) return;
      for (let i = 0; i < COUNT; i++) {
        const f = flies[i];
        const gx = f.bx + Math.sin(time * f.speed + f.phase) * f.rx;
        const gy = f.by + Math.sin(time * f.speed * 1.3 + f.phase * 2) * f.ry;
        const gz = f.bz + Math.cos(time * f.speed * 0.9 + f.phase) * f.rz;
        const pulse = 0.3 + 0.7 * Math.pow(0.5 + 0.5 * Math.sin(time * f.blinkSpeed + f.phase), 2);
        dummy.position.copy(gridToWorld(gx, gy, gz));
        dummy.scale.setScalar(pulse * (0.65 + visibility * 0.55));
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

// ============================================================
// 9. Delicate Fluttering Voxel Butterflies (Morning & Sunset)
// ============================================================
function buildButterflies(parent) {
  const v = VOXEL_SCALE;
  const group = new THREE.Group();
  parent.add(group);

  const configs = [
    { cx: 82, cy: 23, cz: 98, rx: 10, rz: 8, speed: 0.65, phase: 0.0, col: 0xfff2c6 },
    { cx: 34, cy: 36, cz: 62, rx: 12, rz: 10, speed: 0.55, phase: 2.3, col: 0xffd2e2 },
    { cx: 62, cy: 26, cz: 84, rx: 9, rz: 11, speed: 0.6, phase: 4.1, col: 0xf7cf68 },
  ];

  const bflies = configs.map((cfg) => {
    const root = new THREE.Group();
    const wingMat = new THREE.MeshStandardMaterial({ color: cfg.col, roughness: 0.5 });
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x2b2428, roughness: 0.7 });

    const body = new THREE.Mesh(new THREE.BoxGeometry(v * 0.25, v * 0.25, v * 0.85), bodyMat);
    root.add(body);

    const wingGeo = new THREE.BoxGeometry(v * 0.85, v * 0.1, v * 0.95);
    const leftPivot = new THREE.Group();
    const leftWing = new THREE.Mesh(wingGeo, wingMat);
    leftWing.position.x = v * 0.48;
    leftPivot.add(leftWing);
    root.add(leftPivot);

    const rightPivot = new THREE.Group();
    const rightWing = new THREE.Mesh(wingGeo, wingMat);
    rightWing.position.x = -v * 0.48;
    rightPivot.add(rightWing);
    root.add(rightPivot);

    group.add(root);
    return { root, leftPivot, rightPivot, cfg };
  });

  return {
    setVisibility(vis) {
      group.visible = vis > 0.05;
    },
    update(time) {
      if (!group.visible) return;
      for (const b of bflies) {
        const { cfg, root, leftPivot, rightPivot } = b;
        const t = time * cfg.speed + cfg.phase;
        const gx = cfg.cx + Math.sin(t) * cfg.rx;
        const gz = cfg.cz + Math.cos(t * 0.8) * cfg.rz;
        const gy = cfg.cy + Math.sin(t * 2.4) * 2.6;
        const nx = cfg.cx + Math.sin(t + 0.05) * cfg.rx;
        const nz = cfg.cz + Math.cos((t + 0.05) * 0.8) * cfg.rz;

        root.position.copy(gridToWorld(gx, gy, gz));
        root.rotation.y = Math.atan2(nx - gx, nz - gz);

        const flap = Math.sin(time * 16.0 + cfg.phase * 5.0) * 0.72;
        leftPivot.rotation.z = flap;
        rightPivot.rotation.z = -flap;
      }
    },
  };
}

// ============================================================
// 10. Expanding Concentric Pond Ripples (Ambient + Interactive Click!)
// ============================================================
function buildWaterRipples(parent) {
  const spots = [
    { gx: 60, gz: 34, period: 2.0, maxScale: 1.9, phase: 0.0 },
    { gx: 60, gz: 34, period: 2.0, maxScale: 1.9, phase: 1.0 },
    { gx: 84, gz: 103, period: 3.4, maxScale: 1.5, phase: 0.6 },
    { gx: 98, gz: 100, period: 4.0, maxScale: 1.4, phase: 2.1 },
  ];

  const makeRing = () => {
    const geo = new THREE.RingGeometry(0.16, 0.22, 28);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xe8fdff,
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.renderOrder = 3;
    parent.add(mesh);
    return { mesh, mat };
  };

  const ambientRings = spots.map((s) => {
    const r = makeRing();
    r.mesh.position.copy(gridToWorld(s.gx, 16.65, s.gz));
    return { ...r, s };
  });

  // Pool of dynamic click ripples
  const dynamicPool = Array.from({ length: 6 }, () => {
    const r = makeRing();
    r.mesh.visible = false;
    return { ...r, active: false, age: 0, duration: 1.8 };
  });
  let poolIdx = 0;

  return {
    spawnDynamicRipple(worldX, worldZ) {
      const r = dynamicPool[poolIdx];
      poolIdx = (poolIdx + 1) % dynamicPool.length;
      r.active = true;
      r.age = 0;
      r.mesh.visible = true;
      r.mesh.position.set(worldX, 16.65 * VOXEL_SCALE, worldZ);
    },
    update(time, dt) {
      for (const r of ambientRings) {
        const u = ((time + r.s.phase) % r.s.period) / r.s.period;
        r.mesh.scale.setScalar(0.32 + u * r.s.maxScale);
        r.mat.opacity = (1.0 - u) * 0.34;
      }
      const clampedDt = Math.min(dt, 0.05);
      for (const r of dynamicPool) {
        if (!r.active) continue;
        r.age += clampedDt;
        const u = r.age / r.duration;
        if (u >= 1.0) {
          r.active = false;
          r.mesh.visible = false;
        } else {
          r.mesh.scale.setScalar(0.35 + u * 2.6);
          r.mat.opacity = (1.0 - u) * 0.55;
        }
      }
    },
  };
}
