import * as THREE from 'three';

function createVoxelKoi(patternColors) {
  const koi = new THREE.Group();
  const s = 0.42;
  const unitGeo = new THREE.BoxGeometry(s, s, s);

  const makeCube = (lx, ly, lz, hex) => {
    const mat = new THREE.MeshStandardMaterial({
      color: hex,
      roughness: 0.28,
      metalness: 0.05,
    });
    const m = new THREE.Mesh(unitGeo, mat);
    m.position.set(lx * s, ly * s, lz * s);
    return m;
  };

  // Head & torso (+Z forward)
  koi.add(makeCube(0, 0, 2.4, patternColors[0]));
  koi.add(makeCube(0, 0.15, 1.4, patternColors[1]));
  koi.add(makeCube(-0.5, 0, 1.3, patternColors[1]));
  koi.add(makeCube(0.5, 0, 1.3, patternColors[1]));
  koi.add(makeCube(0, 0.2, 0.4, patternColors[2]));
  koi.add(makeCube(0, 0, -0.5, patternColors[0]));
  // Pectoral fins
  koi.add(makeCube(-1.2, -0.25, 0.8, patternColors[3]));
  koi.add(makeCube(1.2, -0.25, 0.8, patternColors[3]));

  // Articulated mid-tail & fin
  const tail = new THREE.Group();
  tail.position.set(0, 0, -1.0 * s);
  tail.add(makeCube(0, 0, -0.6, patternColors[1]));
  tail.add(makeCube(0, 0.1, -1.5, patternColors[2]));
  tail.add(makeCube(-0.55, 0.25, -2.3, patternColors[3]));
  tail.add(makeCube(0.55, -0.1, -2.3, patternColors[3]));
  koi.add(tail);
  koi.userData.tail = tail;

  return koi;
}

function createChochinLantern(length) {
  const root = new THREE.Group();
  const cordGeo = new THREE.BoxGeometry(0.28, length, 0.28);
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x241c19, roughness: 0.8 });
  const cord = new THREE.Mesh(cordGeo, darkMat);
  cord.position.y = -length * 0.5;
  root.add(cord);

  const lanternBody = new THREE.Group();
  lanternBody.position.y = -length;

  const capGeo = new THREE.BoxGeometry(1.3, 0.45, 1.3);
  const topCap = new THREE.Mesh(capGeo, darkMat);
  topCap.position.y = -0.2;
  lanternBody.add(topCap);

  const glowMat = new THREE.MeshStandardMaterial({
    color: 0xff7b54,
    emissive: 0xffa64d,
    emissiveIntensity: 1.8,
    roughness: 0.35,
  });
  const bodyGeo = new THREE.BoxGeometry(1.75, 2.2, 1.75);
  const body = new THREE.Mesh(bodyGeo, glowMat);
  body.position.y = -1.5;
  lanternBody.add(body);

  const botCap = new THREE.Mesh(capGeo, darkMat);
  botCap.position.y = -2.8;
  lanternBody.add(botCap);

  root.add(lanternBody);
  root.userData.glowMat = glowMat;
  return root;
}

function createToroNagashi() {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x5c3c2e, roughness: 0.75 });
  const base = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.4, 2.2), woodMat);
  g.add(base);

  const paperMat = new THREE.MeshStandardMaterial({
    color: 0xffe8ba,
    emissive: 0xffb347,
    emissiveIntensity: 2.0,
    roughness: 0.4,
  });
  const shade = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.6, 1.4), paperMat);
  shade.position.y = 1.0;
  g.add(shade);

  const cap = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.25, 1.6), woodMat);
  cap.position.y = 1.9;
  g.add(cap);

  g.userData.paperMat = paperMat;
  return g;
}

export class DioramaEffects {
  constructor(scene, animatedAnchors) {
    this.scene = scene;
    this.animatedAnchors = animatedAnchors;
    this.windMultiplier = 1.0;
    this.fireflyIntensity = 0.15;
    this.emissiveIntensity = 1.4;

    this._initPetals();
    this._initKoiFish();
    this._initWaterfallDrops();
    this._initFireflies();
    this._initChochins();
    this._initShishiOdoshi();
    this._initToroNagashi();
  }

  setWindPreset(preset) {
    if (preset === 'calm') this.windMultiplier = 0.45;
    else if (preset === 'flurry') this.windMultiplier = 2.15;
    else this.windMultiplier = 1.0;
  }

  setAtmosphere(firefliesVal, emissiveVal) {
    this.fireflyIntensity = firefliesVal;
    this.fireflyMat.opacity = Math.max(0, Math.min(1, firefliesVal));
    this.fireflyMesh.visible = firefliesVal > 0.02;
    this.emissiveIntensity = emissiveVal;

    for (const c of this.chochins) {
      c.mesh.userData.glowMat.emissiveIntensity = emissiveVal * 1.15;
    }
    this.toroNagashi.userData.paperMat.emissiveIntensity = emissiveVal * 1.25;
  }

  _initPetals() {
    this.petalCount = 380;
    const geo = new THREE.BoxGeometry(0.42, 0.10, 0.30);
    const mat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.6,
      metalness: 0.02,
      emissive: 0xffa4be,
      emissiveIntensity: 0.18,
    });
    this.petalMesh = new THREE.InstancedMesh(geo, mat, this.petalCount);
    this.petalMesh.castShadow = true;
    this.petalMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

    const palette = [0xffb7c5, 0xffd1dc, 0xff9eb5, 0xffe6ee, 0xff8fab];
    const tmpCol = new THREE.Color();
    this.petals = [];

    for (let i = 0; i < this.petalCount; i++) {
      tmpCol.setHex(palette[i % palette.length]);
      this.petalMesh.setColorAt(i, tmpCol);
      this.petals.push({
        x: -8 + (Math.random() - 0.5) * 76,
        y: 20 + Math.random() * 64,
        z: -12 + (Math.random() - 0.5) * 76,
        vx: 1.0 + Math.random() * 1.3,
        vy: -(1.5 + Math.random() * 1.6),
        vz: 0.4 + Math.random() * 0.9,
        rx: Math.random() * Math.PI * 2,
        ry: Math.random() * Math.PI * 2,
        rz: Math.random() * Math.PI * 2,
        spinX: (Math.random() - 0.5) * 2.5,
        spinY: (Math.random() - 0.5) * 2.3,
        phase: Math.random() * Math.PI * 2,
      });
    }
    this.petalMesh.instanceColor.needsUpdate = true;
    this.scene.add(this.petalMesh);
  }

  _initKoiFish() {
    this.koiGroup = new THREE.Group();
    const configs = [
      // Lower pond lobe (world ~ 28.5, 27.5)
      {
        colors: [0xffffff, 0xe8482c, 0xffffff, 0xffd6cc],
        cx: 28.5, cz: 27.5, rx: 9.2, rz: 6.2, y: 17.25, speed: 0.36, phase: 0.0, figure8: true,
      },
      {
        colors: [0xf7c548, 0xf2a922, 0xffffff, 0xffe699],
        cx: 26.5, cz: 28.5, rx: 7.4, rz: 5.0, y: 16.85, speed: -0.31, phase: 2.3, figure8: false,
      },
      {
        colors: [0xff7b54, 0xffffff, 0x22262e, 0xffd6c2],
        cx: 31.0, cz: 26.0, rx: 6.0, rz: 4.4, y: 17.05, speed: 0.42, phase: 4.1, figure8: false,
      },
      // Upper pond lobe (world ~ 22.5, 4.0)
      {
        colors: [0xffffff, 0x22262e, 0xe8482c, 0xf3f4f6],
        cx: 22.5, cz: 4.0, rx: 8.6, rz: 4.2, y: 17.25, speed: 0.35, phase: 1.0, figure8: false,
      },
      {
        colors: [0xff8a65, 0xffffff, 0xff8a65, 0xffddd2],
        cx: 23.0, cz: 3.5, rx: 6.4, rz: 3.2, y: 16.85, speed: -0.40, phase: 3.7, figure8: true,
      },
    ];

    this.koiList = configs.map((cfg) => {
      const mesh = createVoxelKoi(cfg.colors);
      this.koiGroup.add(mesh);
      return { mesh, ...cfg };
    });
    this.scene.add(this.koiGroup);
  }

  _initWaterfallDrops() {
    this.dropCount = 95;
    const geo = new THREE.BoxGeometry(0.55, 0.65, 0.55);
    const mat = new THREE.MeshStandardMaterial({
      color: 0xeef9ff,
      roughness: 0.25,
      emissive: 0x8cd5ff,
      emissiveIntensity: 0.22,
    });
    this.dropMesh = new THREE.InstancedMesh(geo, mat, this.dropCount);
    this.dropMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

    this.drops = [];
    for (let i = 0; i < this.dropCount; i++) {
      this.drops.push({
        t: Math.random(),
        z: 19.2 + Math.random() * 11.4, // grid z=83..94 -> world 19.5..30.5
        speed: 0.58 + Math.random() * 0.45,
        outOffset: Math.random() * 1.4,
      });
    }
    this.scene.add(this.dropMesh);
  }

  _initFireflies() {
    this.fireflyCount = 56;
    const geo = new THREE.BoxGeometry(0.32, 0.32, 0.32);
    this.fireflyMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(2.4, 1.95, 0.7),
      transparent: true,
      opacity: 0.2,
    });
    this.fireflyMesh = new THREE.InstancedMesh(geo, this.fireflyMat, this.fireflyCount);
    this.fireflyMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

    this.fireflies = [];
    for (let i = 0; i < this.fireflyCount; i++) {
      this.fireflies.push({
        baseX: (Math.random() - 0.5) * 90,
        baseY: 20 + Math.random() * 22,
        baseZ: (Math.random() - 0.5) * 90,
        phase: Math.random() * Math.PI * 2,
        speed: 0.55 + Math.random() * 0.75,
        ampX: 2.2 + Math.random() * 3.5,
        ampY: 1.2 + Math.random() * 2.2,
        ampZ: 2.2 + Math.random() * 3.5,
      });
    }
    this.scene.add(this.fireflyMesh);
  }

  _initChochins() {
    this.chochins = this.animatedAnchors.chochins.map((cfg) => {
      const mesh = createChochinLantern(cfg.length);
      mesh.position.copy(cfg.pos);
      this.scene.add(mesh);
      return { mesh, phase: cfg.phase };
    });
  }

  _initShishiOdoshi() {
    const pivot = new THREE.Group();
    pivot.position.copy(this.animatedAnchors.shishiOdoshi);

    const bambooMat = new THREE.MeshStandardMaterial({ color: 0x6ca84e, roughness: 0.65 });
    const rocker = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.85, 0.85), bambooMat);
    rocker.position.x = 0.9;
    pivot.add(rocker);

    this.shishiPivot = pivot;
    this.scene.add(pivot);
  }

  _initToroNagashi() {
    this.toroNagashi = createToroNagashi();
    this.toroBase = this.animatedAnchors.floatingLantern.clone();
    this.toroNagashi.position.copy(this.toroBase);
    this.scene.add(this.toroNagashi);
  }

  update(dt, elapsed) {
    const dummy = this._dummy || (this._dummy = new THREE.Object3D());

    // 1. Drifting Sakura petals
    const w = this.windMultiplier;
    for (let i = 0; i < this.petalCount; i++) {
      const p = this.petals[i];
      p.x += (p.vx * w + Math.sin(elapsed * 1.25 + p.phase) * 1.05) * dt;
      p.y += p.vy * (0.7 + 0.3 * w) * dt;
      p.z += (p.vz * w + Math.cos(elapsed * 1.05 + p.phase) * 0.9) * dt;
      p.rx += p.spinX * dt;
      p.ry += p.spinY * dt;

      if (p.y < 18.0 || p.x > 54 || p.z > 54) {
        p.x = -10 + (Math.random() - 0.5) * 56;
        p.y = 52 + Math.random() * 32;
        p.z = -14 + (Math.random() - 0.5) * 52;
      }

      dummy.position.set(p.x, p.y, p.z);
      dummy.rotation.set(p.rx, p.ry, p.rz);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      this.petalMesh.setMatrixAt(i, dummy.matrix);
    }
    this.petalMesh.instanceMatrix.needsUpdate = true;

    // 2. Koi fish swimming
    for (const k of this.koiList) {
      const t = elapsed * k.speed + k.phase;
      const dtAhead = 0.05 * Math.sign(k.speed);
      const posAt = (ang) =>
        k.figure8
          ? [k.cx + Math.sin(ang) * k.rx, k.cz + Math.sin(ang * 2) * (k.rz * 0.65)]
          : [k.cx + Math.cos(ang) * k.rx, k.cz + Math.sin(ang) * k.rz];

      const [x0, z0] = posAt(t);
      const [x1, z1] = posAt(t + dtAhead);
      k.mesh.position.set(x0, k.y + Math.sin(elapsed * 2.2 + k.phase) * 0.1, z0);
      k.mesh.rotation.y = Math.atan2(x1 - x0, z1 - z0);
      k.mesh.userData.tail.rotation.y = Math.sin(elapsed * 8.5 + k.phase) * 0.36;
    }

    // 3. Waterfall droplets (cliff x ~ 54.6, y: 18.5 -> 2.2)
    for (let i = 0; i < this.dropCount; i++) {
      const d = this.drops[i];
      d.t += d.speed * dt;
      if (d.t >= 1) d.t -= 1;

      const y = 18.6 - d.t * d.t * 16.4;
      const x = 54.2 + d.t * (1.5 + d.outOffset);
      const s = d.t > 0.85 ? 1.45 : 0.95;
      dummy.position.set(x, y, d.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      this.dropMesh.setMatrixAt(i, dummy.matrix);
    }
    this.dropMesh.instanceMatrix.needsUpdate = true;

    // 4. Swaying Chochin Lanterns
    for (const c of this.chochins) {
      const swayAmp = 0.045 * Math.min(1.6, 0.7 + 0.4 * w);
      c.mesh.rotation.z = Math.sin(elapsed * 1.7 + c.phase) * swayAmp;
      c.mesh.rotation.x = Math.cos(elapsed * 1.3 + c.phase) * swayAmp * 0.7;
    }

    // 5. Animated Shishi-odoshi cycle (every 5 seconds: slow fill -> crisp tip -> bounce back)
    const cycle = (elapsed % 5.0) / 5.0;
    let angle = 0.22;
    if (cycle < 0.72) {
      angle = 0.24 - (cycle / 0.72) * 0.16;
    } else if (cycle < 0.82) {
      const p = (cycle - 0.72) / 0.10;
      angle = 0.08 - Math.sin(p * Math.PI * 0.5) * 0.55;
    } else {
      const p = (cycle - 0.82) / 0.18;
      angle = -0.47 + p * 0.71;
    }
    this.shishiPivot.rotation.z = angle;

    // 6. Floating Toro Nagashi lantern gently drifting & bobbing
    this.toroNagashi.position.set(
      this.toroBase.x + Math.sin(elapsed * 0.28) * 1.4,
      this.toroBase.y + Math.sin(elapsed * 1.8) * 0.12,
      this.toroBase.z + Math.cos(elapsed * 0.24) * 1.2
    );
    this.toroNagashi.rotation.y = elapsed * 0.12;
    this.toroNagashi.rotation.z = Math.sin(elapsed * 1.5) * 0.035;

    // 7. Fireflies
    if (this.fireflyMesh.visible) {
      for (let i = 0; i < this.fireflyCount; i++) {
        const f = this.fireflies[i];
        const t = elapsed * f.speed + f.phase;
        const x = f.baseX + Math.sin(t) * f.ampX;
        const y = f.baseY + Math.sin(t * 1.4 + 1.0) * f.ampY;
        const z = f.baseZ + Math.cos(t * 0.9) * f.ampZ;
        const pulse = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(elapsed * 3.1 + f.phase * 2));
        dummy.position.set(x, y, z);
        dummy.rotation.set(0, elapsed + f.phase, 0);
        dummy.scale.setScalar(pulse * (0.65 + 0.55 * this.fireflyIntensity));
        dummy.updateMatrix();
        this.fireflyMesh.setMatrixAt(i, dummy.matrix);
      }
      this.fireflyMesh.instanceMatrix.needsUpdate = true;
    }
  }
}
