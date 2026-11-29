import * as THREE from 'three';

function createVoxelKoi(patternColors) {
  const koi = new THREE.Group();
  const s = 0.5;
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

  koi.add(makeCube(0, 0, 2.4, patternColors[0]));
  koi.add(makeCube(0, 0.15, 1.4, patternColors[1]));
  koi.add(makeCube(-0.5, 0, 1.3, patternColors[1]));
  koi.add(makeCube(0.5, 0, 1.3, patternColors[1]));
  koi.add(makeCube(0, 0.2, 0.4, patternColors[2]));
  koi.add(makeCube(0, 0, -0.5, patternColors[0]));
  koi.add(makeCube(-1.2, -0.25, 0.8, patternColors[3]));
  koi.add(makeCube(1.2, -0.25, 0.8, patternColors[3]));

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
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x241c19, roughness: 0.8 });
  const cord = new THREE.Mesh(new THREE.BoxGeometry(0.32, length, 0.32), darkMat);
  cord.position.y = -length * 0.5;
  root.add(cord);

  const lanternBody = new THREE.Group();
  lanternBody.position.y = -length;

  const capGeo = new THREE.BoxGeometry(1.5, 0.5, 1.5);
  const topCap = new THREE.Mesh(capGeo, darkMat);
  topCap.position.y = -0.22;
  lanternBody.add(topCap);

  const glowMat = new THREE.MeshStandardMaterial({
    color: 0xff7b54,
    emissive: 0xffa64d,
    emissiveIntensity: 1.8,
    roughness: 0.35,
  });
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.0, 2.5, 2.0), glowMat);
  body.position.y = -1.7;
  lanternBody.add(body);

  const botCap = new THREE.Mesh(capGeo, darkMat);
  botCap.position.y = -3.1;
  lanternBody.add(botCap);

  root.add(lanternBody);
  root.userData.glowMat = glowMat;
  return root;
}

function createToroNagashi() {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x5c3c2e, roughness: 0.75 });
  g.add(new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.45, 2.4), woodMat));

  const paperMat = new THREE.MeshStandardMaterial({
    color: 0xffe8ba,
    emissive: 0xffb347,
    emissiveIntensity: 2.0,
    roughness: 0.4,
  });
  const shade = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.8, 1.6), paperMat);
  shade.position.y = 1.1;
  g.add(shade);

  const cap = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.3, 1.8), woodMat);
  cap.position.y = 2.1;
  g.add(cap);

  g.userData.paperMat = paperMat;
  return g;
}

export class ValleyEffects {
  constructor(scene, animatedAnchors) {
    this.scene = scene;
    this.animatedAnchors = animatedAnchors;
    this.windMultiplier = 1.0;
    this.fireflyIntensity = 0.15;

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

    for (const c of this.chochins) {
      c.mesh.userData.glowMat.emissiveIntensity = emissiveVal * 1.15;
    }
    this.toroNagashi.userData.paperMat.emissiveIntensity = emissiveVal * 1.25;
  }

  _initPetals() {
    this.petalCount = 650;
    const geo = new THREE.BoxGeometry(0.45, 0.10, 0.32);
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
        x: (Math.random() - 0.5) * 150,
        y: 22 + Math.random() * 68,
        z: (Math.random() - 0.5) * 150,
        vx: 1.0 + Math.random() * 1.4,
        vy: -(1.4 + Math.random() * 1.6),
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
      // Lower pond lobe (gx~150, gz~152 -> world 30, 32)
      {
        colors: [0xffffff, 0xe8482c, 0xffffff, 0xffd6cc],
        cx: 30, cz: 32, rx: 12.0, rz: 7.5, y: 17.25, speed: 0.34, phase: 0.0, figure8: true,
      },
      {
        colors: [0xf7c548, 0xf2a922, 0xffffff, 0xffe699],
        cx: 28, cz: 33, rx: 9.0, rz: 6.0, y: 16.85, speed: -0.29, phase: 2.3, figure8: false,
      },
      {
        colors: [0xff7b54, 0xffffff, 0x22262e, 0xffd6c2],
        cx: 34, cz: 30, rx: 7.5, rz: 5.0, y: 17.05, speed: 0.38, phase: 4.1, figure8: false,
      },
      // Upper pond lobe (gx~146, gz~124 -> world 26, 4)
      {
        colors: [0xffffff, 0x22262e, 0xe8482c, 0xf3f4f6],
        cx: 26, cz: 4, rx: 11.0, rz: 5.8, y: 17.25, speed: 0.32, phase: 1.0, figure8: false,
      },
      {
        colors: [0xff8a65, 0xffffff, 0xff8a65, 0xffddd2],
        cx: 27, cz: 3.5, rx: 8.5, rz: 4.2, y: 16.85, speed: -0.37, phase: 3.7, figure8: true,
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
    this.dropCount = 150;
    const geo = new THREE.BoxGeometry(0.75, 0.95, 0.75);
    const mat = new THREE.MeshStandardMaterial({
      color: 0xeef9ff,
      roughness: 0.25,
      emissive: 0x8cd5ff,
      emissiveIntensity: 0.24,
    });
    this.dropMesh = new THREE.InstancedMesh(geo, mat, this.dropCount);
    this.dropMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

    this.drops = [];
    for (let i = 0; i < this.dropCount; i++) {
      this.drops.push({
        t: Math.random(),
        x: 50.5 + Math.random() * 10.0, // grid x: 170..180 -> world 50.5..60.5
        speed: 0.52 + Math.random() * 0.42,
        outOffset: Math.random() * 2.2,
      });
    }
    this.scene.add(this.dropMesh);
  }

  _initFireflies() {
    this.fireflyCount = 90;
    const geo = new THREE.BoxGeometry(0.36, 0.36, 0.36);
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
        baseX: (Math.random() - 0.5) * 160,
        baseY: 21 + Math.random() * 22,
        baseZ: (Math.random() - 0.5) * 160,
        phase: Math.random() * Math.PI * 2,
        speed: 0.55 + Math.random() * 0.75,
        ampX: 2.5 + Math.random() * 4.0,
        ampY: 1.2 + Math.random() * 2.4,
        ampZ: 2.5 + Math.random() * 4.0,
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
    const rocker = new THREE.Mesh(new THREE.BoxGeometry(6.0, 0.9, 0.9), bambooMat);
    rocker.position.x = 1.1;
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

    // 1. Drifting Sakura petals across valley
    const w = this.windMultiplier;
    for (let i = 0; i < this.petalCount; i++) {
      const p = this.petals[i];
      p.x += (p.vx * w + Math.sin(elapsed * 1.25 + p.phase) * 1.1) * dt;
      p.y += p.vy * (0.7 + 0.3 * w) * dt;
      p.z += (p.vz * w + Math.cos(elapsed * 1.05 + p.phase) * 0.95) * dt;
      p.rx += p.spinX * dt;
      p.ry += p.spinY * dt;

      if (p.y < 19.0 || p.x > 95 || p.z > 95) {
        p.x = -12 + (Math.random() - 0.5) * 130;
        p.y = 54 + Math.random() * 36;
        p.z = -12 + (Math.random() - 0.5) * 130;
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

    // 3. Waterfall droplets (grid z=55 -> world z=-64.5, y: 50.5 -> 18.5)
    for (let i = 0; i < this.dropCount; i++) {
      const d = this.drops[i];
      d.t += d.speed * dt;
      if (d.t >= 1) d.t -= 1;

      const y = 50.6 - d.t * d.t * 32.2;
      const z = -64.5 + d.t * (2.0 + d.outOffset);
      const s = d.t > 0.85 ? 1.55 : 1.0;
      dummy.position.set(d.x, y, z);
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

    // 5. Shishi-odoshi cycle
    const cycle = (elapsed % 5.0) / 5.0;
    let angle = 0.22;
    if (cycle < 0.72) angle = 0.24 - (cycle / 0.72) * 0.16;
    else if (cycle < 0.82) angle = 0.08 - Math.sin(((cycle - 0.72) / 0.10) * Math.PI * 0.5) * 0.55;
    else angle = -0.47 + ((cycle - 0.82) / 0.18) * 0.71;
    this.shishiPivot.rotation.z = angle;

    // 6. Floating Toro Nagashi
    this.toroNagashi.position.set(
      this.toroBase.x + Math.sin(elapsed * 0.26) * 2.0,
      this.toroBase.y + Math.sin(elapsed * 1.8) * 0.12,
      this.toroBase.z + Math.cos(elapsed * 0.22) * 1.8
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
