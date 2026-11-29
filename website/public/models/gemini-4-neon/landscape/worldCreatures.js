import * as THREE from 'three';
import { WORLD_X, WORLD_Z, VOXEL_SCALE, WATER_Y } from './landscapeBuilder.js';

export function gridToWorld(gx, gy, gz) {
  return new THREE.Vector3(
    (gx - WORLD_X * 0.5) * VOXEL_SCALE,
    gy * VOXEL_SCALE,
    (gz - WORLD_Z * 0.5) * VOXEL_SCALE
  );
}

export function createWorldCreatures(scene, metadata) {
  const group = new THREE.Group();
  group.name = 'world-living-elements';
  scene.add(group);

  const koi = buildLakeKoi(group);
  const petals = buildValleyPetals(group, metadata.sakuraBounds);
  const chochin = buildHangingChochin(group, metadata.hangingLanternAnchors);
  const waterLanterns = buildFloatingWaterLanterns(group, metadata.floatingLanternSpots);
  const waterfall = buildTwinWaterfallParticles(group);
  const shishi = buildShishiOdoshi(group, metadata.shishiOdoshiPos);
  const steam = buildTeaSteam(group, metadata.teapotPos);
  const fireflies = buildValleyFireflies(group);
  const butterflies = buildButterflies(group);
  const cranes = buildSoaringCranes(group);
  const clouds = buildVoxelClouds(group);
  const ripples = buildLakeRipples(group);

  return {
    group,
    triggerBlossomGust() {
      petals.triggerGust();
    },
    spawnRippleAtWorld(wx, wz) {
      ripples.spawnDynamic(wx, wz);
    },
    setAtmosphere(nightFactor, sunsetFactor, cloudTint) {
      const ffVis = Math.max(0, Math.min(1, sunsetFactor * 0.45 + nightFactor * 1.0));
      fireflies.setVisibility(ffVis);
      butterflies.setVisibility(Math.max(0, 1.0 - nightFactor * 1.3));
      cranes.setVisibility(Math.max(0.25, 1.0 - nightFactor * 0.7));

      const choGlow = 0.65 + sunsetFactor * 0.9 + nightFactor * 1.7;
      for (const m of chochin.emissiveMats) m.emissiveIntensity = choGlow;
      for (const l of chochin.lights) {
        l.intensity = l.userData.baseIntensity * (0.2 + sunsetFactor * 0.85 + nightFactor * 1.65);
      }

      const toroVis = Math.max(0, Math.min(1, sunsetFactor * 0.72 + nightFactor * 1.0));
      waterLanterns.setNightMode(toroVis);

      if (cloudTint) clouds.setTint(cloudTint);
    },
    update(time, dt) {
      koi.update(time);
      petals.update(time, dt);
      chochin.update(time);
      waterLanterns.update(time);
      waterfall.update(time, dt);
      shishi.update(time);
      steam.update(time, dt);
      fireflies.update(time);
      butterflies.update(time);
      cranes.update(time);
      clouds.update(time, dt);
      ripples.update(time, dt);
    },
  };
}

// ============================================================
// 1. 14 Articulated Koi Fish Across Mirror Koi Lake
// ============================================================
function buildLakeKoi(parent) {
  const styles = [
    { head: 0xfff8f2, body: 0xdc3e2c, patch: 0xfff8f2, fin: 0xf67c5a }, // Kohaku
    { head: 0xf8c846, body: 0xefb22c, patch: 0xfee288, fin: 0xfad86c }, // Yamabuki Gold
    { head: 0xfffaf6, body: 0xfffaf6, patch: 0x25252b, fin: 0xdc3c2c }, // Sanke
    { head: 0xdc362a, body: 0xfff8f0, patch: 0xfff8f0, fin: 0xfff8f0 }, // Tancho
    { head: 0xee6c36, body: 0xf58e46, patch: 0xfff4ea, fin: 0xf9a864 }, // Orange Ogon
    { head: 0xf4f8fc, body: 0x82b4d8, patch: 0xe8563c, fin: 0xf4f8fc }, // Asagi
  ];

  const configs = [
    { cx: 110, cz: 146, rx: 14, rz: 9, y: 12.2, speed: 0.36, phase: 0.0, dir: 1, fig8: true },
    { cx: 118, cz: 162, rx: 16, rz: 10, y: 11.8, speed: 0.31, phase: 1.4, dir: -1, fig8: false },
    { cx: 102, cz: 170, rx: 12, rz: 9, y: 12.4, speed: 0.40, phase: 2.8, dir: 1, fig8: false },
    { cx: 132, cz: 184, rx: 18, rz: 10, y: 12.0, speed: 0.33, phase: 4.1, dir: -1, fig8: true },
    { cx: 108, cz: 120, rx: 7, rz: 16, y: 12.1, speed: 0.37, phase: 0.8, dir: 1, fig8: false }, // Swimming right under bridge!
    { cx: 114, cz: 102, rx: 9, rz: 14, y: 12.3, speed: 0.34, phase: 3.3, dir: -1, fig8: false },
    { cx: 110, cz: 78, rx: 11, rz: 10, y: 12.0, speed: 0.39, phase: 2.1, dir: 1, fig8: true },
    { cx: 110, cz: 58, rx: 10, rz: 7, y: 12.2, speed: 0.42, phase: 5.0, dir: -1, fig8: false },
    { cx: 148, cz: 192, rx: 14, rz: 8, y: 12.4, speed: 0.35, phase: 1.9, dir: 1, fig8: false },
    { cx: 124, cz: 136, rx: 10, rz: 7, y: 12.5, speed: 0.38, phase: 4.6, dir: -1, fig8: false },
    { cx: 98, cz: 152, rx: 8, rz: 8, y: 11.9, speed: 0.44, phase: 3.7, dir: 1, fig8: false },
    { cx: 164, cz: 196, rx: 12, rz: 8, y: 12.1, speed: 0.33, phase: 0.5, dir: -1, fig8: true },
    { cx: 114, cz: 184, rx: 14, rz: 7, y: 12.3, speed: 0.36, phase: 2.4, dir: 1, fig8: false },
    { cx: 104, cz: 90, rx: 8, rz: 10, y: 12.2, speed: 0.41, phase: 5.5, dir: -1, fig8: false },
  ];

  const v = VOXEL_SCALE * 1.45;
  const fishes = [];

  configs.forEach((cfg, idx) => {
    const colors = styles[idx % styles.length];
    const root = new THREE.Group();
    const makeMat = (hex) =>
      new THREE.MeshStandardMaterial({
        color: hex,
        roughness: 0.25,
        metalness: 0.08,
        emissive: new THREE.Color(hex),
        emissiveIntensity: 0.14,
      });

    const snout = new THREE.Mesh(new THREE.BoxGeometry(v * 0.55, v * 0.42, v * 0.45), makeMat(colors.head));
    snout.position.set(0, 0, v * 0.85);
    root.add(snout);

    const head = new THREE.Mesh(new THREE.BoxGeometry(v * 0.78, v * 0.58, v * 0.72), makeMat(colors.head));
    head.position.set(0, 0, v * 0.42);
    root.add(head);

    const body = new THREE.Mesh(new THREE.BoxGeometry(v * 0.86, v * 0.66, v * 0.96), makeMat(colors.body));
    body.position.set(0, 0, -v * 0.2);
    root.add(body);

    const patch = new THREE.Mesh(new THREE.BoxGeometry(v * 0.64, v * 0.2, v * 0.68), makeMat(colors.patch));
    patch.position.set(0, v * 0.34, -v * 0.12);
    root.add(patch);

    const finMat = makeMat(colors.fin);
    const finGeo = new THREE.BoxGeometry(v * 0.62, v * 0.09, v * 0.4);
    const lf = new THREE.Mesh(finGeo, finMat);
    lf.position.set(v * 0.55, -v * 0.12, v * 0.1);
    lf.rotation.y = -0.38;
    root.add(lf);

    const rf = new THREE.Mesh(finGeo, finMat);
    rf.position.set(-v * 0.55, -v * 0.12, v * 0.1);
    rf.rotation.y = 0.38;
    root.add(rf);

    const midPivot = new THREE.Group();
    midPivot.position.set(0, 0, -v * 0.66);
    root.add(midPivot);

    const rear = new THREE.Mesh(new THREE.BoxGeometry(v * 0.54, v * 0.46, v * 0.68), makeMat(colors.patch));
    rear.position.set(0, 0, -v * 0.32);
    midPivot.add(rear);

    const tailPivot = new THREE.Group();
    tailPivot.position.set(0, 0, -v * 0.64);
    midPivot.add(tailPivot);

    const tailFin = new THREE.Mesh(new THREE.BoxGeometry(v * 0.14, v * 0.58, v * 0.72), finMat);
    tailFin.position.set(0, 0, -v * 0.32);
    tailPivot.add(tailFin);

    parent.add(root);
    fishes.push({ root, midPivot, tailPivot, lf, rf, cfg });
  });

  return {
    update(time) {
      for (const f of fishes) {
        const { cfg, root, midPivot, tailPivot, lf, rf } = f;
        const t = time * cfg.speed * cfg.dir + cfg.phase;
        const pos = (a) => ({
          gx: cfg.cx + Math.cos(a) * cfg.rx,
          gz: cfg.fig8 ? cfg.cz + Math.sin(a * 2) * cfg.rz * 0.65 : cfg.cz + Math.sin(a) * cfg.rz,
        });
        const cur = pos(t);
        const nxt = pos(t + 0.04 * cfg.dir);
        root.position.copy(gridToWorld(cur.gx, cfg.y + Math.sin(time * 1.9 + cfg.phase) * 0.18, cur.gz));
        root.rotation.y = Math.atan2(nxt.gx - cur.gx, nxt.gz - cur.gz);

        const wag = Math.sin(time * 7.2 + cfg.phase * 3.0);
        midPivot.rotation.y = wag * 0.24;
        tailPivot.rotation.y = Math.sin(time * 7.2 + cfg.phase * 3.0 - 0.85) * 0.4;
        lf.rotation.z = wag * 0.18;
        rf.rotation.z = -wag * 0.18;
      }
    },
  };
}

// ============================================================
// 2. 1,100 Falling Sakura Petals + 220 Floating Lake Flower Rafts
// ============================================================
function buildValleyPetals(parent, sakuraBounds) {
  const FALL_COUNT = 1100;
  const FLOAT_COUNT = 220;

  const petalGeo = new THREE.BoxGeometry(VOXEL_SCALE * 0.55, VOXEL_SCALE * 0.11, VOXEL_SCALE * 0.4);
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
  fallingMesh.frustumCulled = false;
  parent.add(fallingMesh);

  const petals = [];
  const dummy = new THREE.Object3D();
  let gustStrength = 0;

  const pickSpawn = () => {
    if (sakuraBounds && sakuraBounds.length > 0 && Math.random() < 0.78) {
      const c = sakuraBounds[Math.floor(Math.random() * sakuraBounds.length)];
      return {
        x: c.cx + (Math.random() - 0.5) * c.rx * 2.1,
        y: c.cy + (Math.random() - 0.4) * c.ry * 1.4,
        z: c.cz + (Math.random() - 0.5) * c.rz * 2.1,
      };
    }
    return {
      x: 16 + Math.random() * 190,
      y: 44 + Math.random() * 44,
      z: 20 + Math.random() * 185,
    };
  };

  for (let i = 0; i < FALL_COUNT; i++) {
    const s = pickSpawn();
    petals.push({
      x: s.x,
      y: 16 + Math.random() * 72,
      z: s.z,
      vy: 2.2 + Math.random() * 2.4,
      vx: 1.5 + Math.random() * 1.8,
      vz: 1.2 + Math.random() * 1.6,
      rx: Math.random() * Math.PI * 2,
      ry: Math.random() * Math.PI * 2,
      rz: Math.random() * Math.PI * 2,
      spinX: (Math.random() - 0.5) * 3.0,
      spinY: (Math.random() - 0.5) * 2.5,
      spinZ: (Math.random() - 0.5) * 2.8,
      phase: Math.random() * Math.PI * 2,
      scale: 0.7 + Math.random() * 0.65,
    });
    fallingMesh.setColorAt(i, palette[i % palette.length]);
  }
  fallingMesh.instanceColor.needsUpdate = true;

  const floatMesh = new THREE.InstancedMesh(petalGeo, petalMat, FLOAT_COUNT);
  floatMesh.frustumCulled = false;
  parent.add(floatMesh);

  const floaters = [];
  for (let i = 0; i < FLOAT_COUNT; i++) {
    const inRiver = i < 70;
    const gx = inRiver ? (96 + Math.random() * 28) : (88 + Math.random() * 98);
    const gz = inRiver ? (46 + Math.random() * 96) : (144 + Math.random() * 72);
    floaters.push({
      bx: gx, bz: gz,
      phase: Math.random() * Math.PI * 2,
      r: 0.8 + Math.random() * 1.6,
      speed: 0.25 + Math.random() * 0.35,
      rot: Math.random() * Math.PI * 2,
      scale: 0.8 + Math.random() * 0.55,
    });
    floatMesh.setColorAt(i, palette[i % palette.length]);
  }
  floatMesh.instanceColor.needsUpdate = true;

  return {
    triggerGust() {
      gustStrength = 1.0;
    },
    update(time, dt) {
      const cdt = Math.min(dt, 0.05);
      gustStrength = Math.max(0, gustStrength - cdt * 0.34);
      const gm = 1.0 + gustStrength * 4.8;

      for (let i = 0; i < FALL_COUNT; i++) {
        const p = petals[i];
        const swirl = Math.sin(time * 0.8 + p.phase) * (2.0 + gustStrength * 7.0);
        p.y -= p.vy * (1.0 + gustStrength * 0.45) * cdt;
        p.x += (p.vx * gm + swirl) * cdt;
        p.z += (p.vz * gm + Math.cos(time * 0.65 + p.phase) * (1.5 + gustStrength * 5.0)) * cdt;
        p.rx += p.spinX * gm * cdt;
        p.ry += p.spinY * gm * cdt;
        p.rz += p.spinZ * gm * cdt;

        if (p.y < WATER_Y + 0.8 || p.x > WORLD_X + 10 || p.z > WORLD_Z + 10 || p.x < -10) {
          const s = pickSpawn();
          p.x = s.x; p.y = s.y; p.z = s.z;
        }
        dummy.position.copy(gridToWorld(p.x, p.y, p.z));
        dummy.rotation.set(p.rx, p.ry, p.rz);
        dummy.scale.setScalar(p.scale);
        dummy.updateMatrix();
        fallingMesh.setMatrixAt(i, dummy.matrix);
      }
      fallingMesh.instanceMatrix.needsUpdate = true;

      for (let i = 0; i < FLOAT_COUNT; i++) {
        const f = floaters[i];
        const gx = f.bx + Math.sin(time * f.speed + f.phase) * f.r;
        const gz = f.bz + Math.cos(time * f.speed * 0.8 + f.phase) * f.r;
        const gy = WATER_Y + 0.62 + Math.sin(time * 1.8 + f.phase) * 0.08;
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
// 3. Swaying Hanging Chochin Lanterns
// ============================================================
function buildHangingChochin(parent, anchors) {
  const lanterns = [], lights = [], emissiveMats = [];
  const v = VOXEL_SCALE;
  const capMat = new THREE.MeshStandardMaterial({ color: 0x222026, roughness: 0.35 });
  const cordMat = new THREE.MeshStandardMaterial({ color: 0x3b2d26, roughness: 0.8 });
  const tasselMat = new THREE.MeshStandardMaterial({ color: 0xc9353c, roughness: 0.65 });

  anchors.forEach((a, idx) => {
    const pivot = new THREE.Group();
    pivot.position.copy(gridToWorld(a.x, a.y, a.z));

    const cord = new THREE.Mesh(new THREE.BoxGeometry(v * 0.35, v * 1.4, v * 0.35), cordMat);
    cord.position.y = -v * 0.7;
    pivot.add(cord);

    const topCap = new THREE.Mesh(new THREE.BoxGeometry(v * 1.5, v * 0.4, v * 1.5), capMat);
    topCap.position.y = -v * 1.5;
    pivot.add(topCap);

    const isRed = idx < 2;
    const bodyMat = new THREE.MeshStandardMaterial({
      color: isRed ? 0xff7854 : 0xffe2a2,
      emissive: new THREE.Color(isRed ? 0xff5a36 : 0xffbe5e),
      emissiveIntensity: 0.85,
      roughness: 0.42,
      toneMapped: false,
    });
    emissiveMats.push(bodyMat);

    const globe = new THREE.Mesh(new THREE.BoxGeometry(v * 2.0, v * 2.4, v * 2.0), bodyMat);
    globe.position.y = -v * 2.9;
    pivot.add(globe);

    const botCap = new THREE.Mesh(new THREE.BoxGeometry(v * 1.4, v * 0.38, v * 1.4), capMat);
    botCap.position.y = -v * 4.3;
    pivot.add(botCap);

    const tassel = new THREE.Mesh(new THREE.BoxGeometry(v * 0.35, v * 1.15, v * 0.35), tasselMat);
    tassel.position.y = -v * 5.05;
    pivot.add(tassel);

    const light = new THREE.PointLight(isRed ? 0xff8244 : 0xffc068, 1.4, 9.5, 1.6);
    light.position.y = -v * 2.9;
    light.userData.baseIntensity = 1.6;
    pivot.add(light);
    lights.push(light);

    parent.add(pivot);
    lanterns.push({ pivot, phase: idx * 1.7 + 0.3 });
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
// 4. Floating Glowing Toro Nagashi Water Lanterns (8 across Mirror Lake!)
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
    const raft = new THREE.Mesh(new THREE.BoxGeometry(v * 2.6, v * 0.38, v * 2.6), woodMat);
    item.add(raft);

    const body = new THREE.Mesh(new THREE.BoxGeometry(v * 1.65, v * 2.0, v * 1.65), paperMat);
    body.position.y = v * 1.15;
    item.add(body);

    // Put point lights on alternating lanterns for lush golden glow at great framerate
    let light = null;
    if (idx % 2 === 0) {
      light = new THREE.PointLight(0xffb04a, 0.0, 8.5, 1.7);
      light.position.y = v * 1.5;
      item.add(light);
    }

    group.add(item);
    return { item, light, base: s, phase: idx * 2.1 + 0.4 };
  });

  let curVis = 0;

  return {
    setNightMode(vis) {
      curVis = vis;
      group.visible = vis > 0.05;
      paperMat.emissiveIntensity = 0.8 + vis * 1.75;
      for (const it of items) {
        if (it.light) it.light.intensity = vis * 1.85;
      }
    },
    update(time) {
      if (!group.visible) return;
      for (const it of items) {
        const gx = it.base.x + Math.sin(time * 0.24 + it.phase) * 3.0;
        const gz = it.base.z + Math.cos(time * 0.2 + it.phase) * 2.4;
        const gy = WATER_Y + 0.62 + Math.sin(time * 1.6 + it.phase) * 0.14;
        it.item.position.copy(gridToWorld(gx, gy, gz));
        it.item.rotation.y = time * 0.11 + it.phase;
        it.item.rotation.z = Math.sin(time * 1.35 + it.phase) * 0.04;
        it.item.scale.setScalar(0.65 + curVis * 0.35);
      }
    },
  };
}

// ============================================================
// 5. Twin Waterfall Spray & Mist
// ============================================================
function buildTwinWaterfallParticles(parent) {
  const COUNT = 120;
  const geo = new THREE.BoxGeometry(VOXEL_SCALE * 0.72, VOXEL_SCALE * 0.72, VOXEL_SCALE * 0.72);
  const mat = new THREE.MeshStandardMaterial({ color: 0xecfdff, roughness: 0.25, transparent: true, opacity: 0.8 });
  const mesh = new THREE.InstancedMesh(geo, mat, COUNT);
  mesh.frustumCulled = false;
  parent.add(mesh);

  const drops = Array.from({ length: COUNT }, (_, i) => ({
    isMist: i >= 75,
    side: i % 2 === 0 ? -1 : 1,
    t: Math.random(),
    lane: (Math.random() - 0.5) * 4.5,
    speed: i >= 75 ? (0.38 + Math.random() * 0.3) : (0.85 + Math.random() * 0.6),
    sx: (Math.random() - 0.5) * 14,
    sz: (Math.random() - 0.5) * 6,
  }));
  const dummy = new THREE.Object3D();

  return {
    update(time, dt) {
      const cdt = Math.min(dt, 0.05);
      for (let i = 0; i < COUNT; i++) {
        const d = drops[i];
        d.t = (d.t + cdt * d.speed) % 1.0;
        let gx, gy, gz, sc;
        if (!d.isMist) {
          gx = 110 + d.side * 4.2 + d.lane;
          if (d.t < 0.5) {
            const u = d.t * 2;
            gy = 38.5 - u * 13;
            gz = 25.2 + u * 2.2;
          } else {
            const u = (d.t - 0.5) * 2;
            gy = 25.5 - u * 11;
            gz = 34.0 + u * 3.0;
          }
          sc = 0.65 + Math.sin(d.t * Math.PI) * 0.6;
        } else {
          gx = 110 + d.sx + Math.sin(time * 1.3 + i) * 0.6;
          gy = WATER_Y + 0.8 + d.t * 7.5;
          gz = 37 + d.sz + d.t * 2.5;
          sc = Math.sin(d.t * Math.PI) * 1.35;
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
// 6. Rocking Shishi-Odoshi & Matcha Tea Steam
// ============================================================
function buildShishiOdoshi(parent, pos) {
  if (!pos) return { update() {} };
  const v = VOXEL_SCALE;
  const pivot = new THREE.Group();
  pivot.position.copy(gridToWorld(pos.x, pos.y, pos.z));
  const tube = new THREE.Mesh(new THREE.BoxGeometry(v * 0.9, v * 0.9, v * 4.6), new THREE.MeshStandardMaterial({ color: 0x73a454, roughness: 0.6 }));
  tube.position.z = v * 0.35;
  pivot.add(tube);
  parent.add(pivot);

  return {
    update(time) {
      const cycle = (time * 0.25) % 1.0;
      let a = -0.24;
      if (cycle < 0.72) a = -0.24 + (cycle / 0.72) * 0.16;
      else if (cycle < 0.84) a = -0.08 + Math.sin(((cycle - 0.72) / 0.12) * Math.PI * 0.5) * 0.58;
      else {
        const u = (cycle - 0.84) / 0.16;
        a = 0.5 - u * 0.74 + Math.sin(u * Math.PI * 2) * 0.04 * (1 - u);
      }
      pivot.rotation.x = a;
    },
  };
}

function buildTeaSteam(parent, pos) {
  if (!pos) return { update() {} };
  const COUNT = 18;
  const geo = new THREE.BoxGeometry(VOXEL_SCALE * 0.55, VOXEL_SCALE * 0.55, VOXEL_SCALE * 0.55);
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.32, roughness: 1, depthWrite: false });
  const mesh = new THREE.InstancedMesh(geo, mat, COUNT);
  parent.add(mesh);

  const wisps = Array.from({ length: COUNT }, (_, i) => ({ t: i / COUNT, speed: 0.26 + Math.random() * 0.1, phase: Math.random() * 6.28 }));
  const dummy = new THREE.Object3D();
  return {
    update(time, dt) {
      const cdt = Math.min(dt, 0.05);
      for (let i = 0; i < COUNT; i++) {
        const w = wisps[i];
        w.t = (w.t + cdt * w.speed) % 1.0;
        const gx = pos.x + Math.sin(time * 1.4 + w.phase + w.t * 4) * (0.4 + w.t * 0.7);
        const gy = pos.y + w.t * 6.5;
        const gz = pos.z + Math.cos(time * 1.1 + w.phase) * (0.3 + w.t * 0.6);
        dummy.position.copy(gridToWorld(gx, gy, gz));
        dummy.rotation.set(time * 0.5, time * 0.8 + i, 0);
        dummy.scale.setScalar(Math.max(0.01, Math.sin(w.t * Math.PI) * (0.5 + w.t * 0.8)));
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

// ============================================================
// 7. 120 Evening & Moonlit Fireflies Across the Valley
// ============================================================
function buildValleyFireflies(parent) {
  const COUNT = 120;
  const geo = new THREE.BoxGeometry(VOXEL_SCALE * 0.45, VOXEL_SCALE * 0.45, VOXEL_SCALE * 0.45);
  const mat = new THREE.MeshBasicMaterial({ color: 0xffe482, transparent: true, opacity: 0, toneMapped: false });
  const mesh = new THREE.InstancedMesh(geo, mat, COUNT);
  mesh.frustumCulled = false;
  parent.add(mesh);

  const flies = Array.from({ length: COUNT }, () => ({
    bx: 24 + Math.random() * 176,
    by: 17 + Math.random() * 34,
    bz: 32 + Math.random() * 165,
    rx: 3.5 + Math.random() * 7,
    ry: 1.8 + Math.random() * 4,
    rz: 3.5 + Math.random() * 7,
    speed: 0.4 + Math.random() * 0.5,
    phase: Math.random() * 6.28,
    blink: 1.6 + Math.random() * 2.4,
  }));
  const dummy = new THREE.Object3D();
  let vis = 0;

  return {
    setVisibility(v) {
      vis = v;
      mat.opacity = v * 0.96;
      mesh.visible = v > 0.02;
    },
    update(time) {
      if (!mesh.visible) return;
      for (let i = 0; i < COUNT; i++) {
        const f = flies[i];
        dummy.position.copy(gridToWorld(
          f.bx + Math.sin(time * f.speed + f.phase) * f.rx,
          f.by + Math.sin(time * f.speed * 1.3 + f.phase * 2) * f.ry,
          f.bz + Math.cos(time * f.speed * 0.9 + f.phase) * f.rz
        ));
        const pulse = 0.3 + 0.7 * Math.pow(0.5 + 0.5 * Math.sin(time * f.blink + f.phase), 2);
        dummy.scale.setScalar(pulse * (0.7 + vis * 0.5));
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

// ============================================================
// 8. 10 Fluttering Butterflies & 5 Soaring Japanese Cranes (Tsuru)
// ============================================================
function buildButterflies(parent) {
  const v = VOXEL_SCALE;
  const group = new THREE.Group();
  parent.add(group);
  const cols = [0xfff2c6, 0xffd2e2, 0xf7cf68, 0xdcf4ff];
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x2b2428, roughness: 0.7 });

  const bflies = Array.from({ length: 10 }, (_, idx) => {
    const root = new THREE.Group();
    const wMat = new THREE.MeshStandardMaterial({ color: cols[idx % cols.length], roughness: 0.5 });
    root.add(new THREE.Mesh(new THREE.BoxGeometry(v * 0.22, v * 0.22, v * 0.75), bodyMat));

    const wGeo = new THREE.BoxGeometry(v * 0.75, v * 0.09, v * 0.85);
    const lp = new THREE.Group();
    const lw = new THREE.Mesh(wGeo, wMat); lw.position.x = v * 0.42; lp.add(lw); root.add(lp);
    const rp = new THREE.Group();
    const rw = new THREE.Mesh(wGeo, wMat); rw.position.x = -v * 0.42; rp.add(rw); root.add(rp);
    group.add(root);

    return {
      root, lp, rp,
      cx: 45 + (idx * 17) % 130,
      cy: 20 + (idx * 7) % 14,
      cz: 70 + (idx * 23) % 115,
      rx: 8 + (idx % 4) * 4,
      rz: 8 + ((idx + 2) % 4) * 4,
      speed: 0.45 + (idx % 3) * 0.14,
      phase: idx * 1.15,
    };
  });

  return {
    setVisibility(vis) { group.visible = vis > 0.05; },
    update(time) {
      if (!group.visible) return;
      for (const b of bflies) {
        const t = time * b.speed + b.phase;
        const gx = b.cx + Math.sin(t) * b.rx;
        const gz = b.cz + Math.cos(t * 0.8) * b.rz;
        const gy = b.cy + Math.sin(t * 2.4) * 2.5;
        const nx = b.cx + Math.sin(t + 0.05) * b.rx;
        const nz = b.cz + Math.cos((t + 0.05) * 0.8) * b.rz;
        b.root.position.copy(gridToWorld(gx, gy, gz));
        b.root.rotation.y = Math.atan2(nx - gx, nz - gz);
        const flap = Math.sin(time * 15 + b.phase * 5) * 0.72;
        b.lp.rotation.z = flap;
        b.rp.rotation.z = -flap;
      }
    },
  };
}

function buildSoaringCranes(parent) {
  // Iconic Japanese Red-Crowned Cranes (Tancho-zuru) soaring high above the Pagoda & Sakura Valley!
  const group = new THREE.Group();
  parent.add(group);
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xfffaf6, roughness: 0.65 });
  const tipMat = new THREE.MeshStandardMaterial({ color: 0x26262c, roughness: 0.7 });
  const crownMat = new THREE.MeshStandardMaterial({ color: 0xc9353c, roughness: 0.6 });

  const cranes = Array.from({ length: 5 }, (_, idx) => {
    const root = new THREE.Group();
    // Slender gliding body + outstretched neck + trailing legs
    root.add(new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.2, 1.35), whiteMat));
    const crown = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.22), crownMat);
    crown.position.set(0, 0.12, 0.6);
    root.add(crown);

    const makeWing = (side) => {
      const p = new THREE.Group();
      const inner = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.08, 0.48), whiteMat);
      inner.position.x = side * 0.62;
      p.add(inner);
      const outer = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.07, 0.36), tipMat);
      outer.position.set(side * 1.42, 0, -0.06);
      p.add(outer);
      return p;
    };
    const lw = makeWing(1);
    const rw = makeWing(-1);
    root.add(lw, rw);
    group.add(root);

    return {
      root, lw, rw,
      cx: -4 + idx * 5,
      cz: -18 - idx * 6,
      r: 22 + idx * 5.5,
      y: 26 + idx * 3.2,
      speed: 0.14 + (idx % 3) * 0.025,
      phase: idx * 1.35,
    };
  });

  return {
    setVisibility(vis) { group.visible = vis > 0.1; },
    update(time) {
      if (!group.visible) return;
      for (const c of cranes) {
        const t = time * c.speed + c.phase;
        const x = c.cx + Math.cos(t) * c.r;
        const z = c.cz + Math.sin(t) * c.r * 0.78;
        const nx = c.cx + Math.cos(t + 0.04) * c.r;
        const nz = c.cz + Math.sin(t + 0.04) * c.r * 0.78;
        c.root.position.set(x, c.y + Math.sin(t * 2.0) * 1.2, z);
        c.root.rotation.y = Math.atan2(nx - x, nz - z);
        c.root.rotation.z = -0.14; // graceful banking angle!

        // Periodic slow majestic wingbeats interspersed with soaring glides
        const beatCycle = Math.sin(time * 0.9 + c.phase * 2.0);
        const flap = beatCycle > 0 ? Math.sin(time * 4.8 + c.phase) * 0.38 * beatCycle : 0.06;
        c.lw.rotation.z = flap;
        c.rw.rotation.z = -flap;
      }
    },
  };
}

// ============================================================
// 9. Stylized Drifting Voxel Clouds Framing Mt. Fuji & Horizon
// ============================================================
function buildVoxelClouds(parent) {
  const cloudMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.95,
    metalness: 0.0,
    transparent: true,
    opacity: 0.88,
  });

  const clouds = [];
  const placements = [
    [-46, 38, -95, 1.3], [22, 42, -110, 1.5], [68, 36, -78, 1.15],
    [-82, 34, -40, 1.2], [82, 40, -18, 1.1], [-24, 46, -130, 1.4],
    [10, 39, 86, 1.2], [-64, 38, 52, 1.1],
  ];

  for (const [cx, cy, cz, sc] of placements) {
    const g = new THREE.Group();
    const puffs = [
      [0, 0, 0, 10, 2.4, 5.5],
      [-5.5, -0.4, 0.8, 6.5, 1.8, 4.2],
      [5.5, -0.2, -0.6, 7.2, 2.0, 4.4],
      [1.2, 1.5, 0.2, 6.0, 1.8, 3.8],
    ];
    for (const [ox, oy, oz, sx, sy, sz] of puffs) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(sx * sc, sy * sc, sz * sc), cloudMat);
      m.position.set(ox * sc, oy * sc, oz * sc);
      g.add(m);
    }
    g.position.set(cx, cy, cz);
    parent.add(g);
    clouds.push({ g, speed: 0.35 + Math.random() * 0.28 });
  }

  return {
    setTint(col) {
      cloudMat.color.copy(col);
    },
    update(time, dt) {
      const cdt = Math.min(dt, 0.05);
      for (const c of clouds) {
        c.g.position.x += c.speed * cdt;
        if (c.g.position.x > 130) c.g.position.x = -130;
      }
    },
  };
}

// ============================================================
// 10. Expanding Concentric Lake Ripples
// ============================================================
function buildLakeRipples(parent) {
  const spots = [
    { gx: 106, gz: 38, period: 2.1, max: 3.0, phase: 0.0 },
    { gx: 114, gz: 38, period: 2.1, max: 3.0, phase: 1.05 },
    { gx: 110, gz: 146, period: 3.5, max: 2.2, phase: 0.5 },
    { gx: 126, gz: 162, period: 4.1, max: 2.0, phase: 2.0 },
  ];

  const makeRing = () => {
    const geo = new THREE.RingGeometry(0.2, 0.28, 28);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({ color: 0xe8fdff, transparent: true, opacity: 0.35, depthWrite: false });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.renderOrder = 3;
    parent.add(mesh);
    return { mesh, mat };
  };

  const ambient = spots.map((s) => {
    const r = makeRing();
    r.mesh.position.copy(gridToWorld(s.gx, WATER_Y + 0.65, s.gz));
    return { ...r, s };
  });

  const dyn = Array.from({ length: 8 }, () => {
    const r = makeRing();
    r.mesh.visible = false;
    return { ...r, active: false, age: 0, duration: 1.9 };
  });
  let dynIdx = 0;

  return {
    spawnDynamic(wx, wz) {
      const r = dyn[dynIdx];
      dynIdx = (dynIdx + 1) % dyn.length;
      r.active = true;
      r.age = 0;
      r.mesh.visible = true;
      r.mesh.position.set(wx, (WATER_Y + 0.65) * VOXEL_SCALE, wz);
    },
    update(time, dt) {
      for (const r of ambient) {
        const u = ((time + r.s.phase) % r.s.period) / r.s.period;
        r.mesh.scale.setScalar(0.4 + u * r.s.max);
        r.mat.opacity = (1.0 - u) * 0.34;
      }
      const cdt = Math.min(dt, 0.05);
      for (const r of dyn) {
        if (!r.active) continue;
        r.age += cdt;
        const u = r.age / r.duration;
        if (u >= 1.0) { r.active = false; r.mesh.visible = false; }
        else { r.mesh.scale.setScalar(0.4 + u * 3.2); r.mat.opacity = (1.0 - u) * 0.55; }
      }
    },
  };
}
