(function () {
  'use strict';

  window.SakuraDiorama = window.SakuraDiorama || {};

  function createLivingWorld(THREE, world, meta, sharedUniforms, onBambooKnock) {
    const group = new THREE.Group();
    group.name = 'LivingVoxelEntities';

    const vs = world.voxelSize;
    const waterY = meta.waterWorldY;
    const dummy = new THREE.Object3D();
    const colorTmp = new THREE.Color();

    // =========================================================================
    // 1. 700 TUMBLING 3D MICRO-VOXEL SAKURA PETALS
    // =========================================================================
    const MAX_PETALS = 700;
    const petalGeom = new THREE.BoxGeometry(vs * 0.95, vs * 0.24, vs * 0.72);
    const petalMat = new THREE.MeshStandardMaterial({
      roughness: 0.50,
      metalness: 0.0
    });

    const petalMesh = new THREE.InstancedMesh(petalGeom, petalMat, MAX_PETALS);
    petalMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

    const petalPalette = [0xffe0ec, 0xffb3cd, 0xf582ab, 0xe35688, 0xffcadc];
    const petals = [];

    function resetPetal(p, initial = false) {
      const angle = Math.random() * Math.PI * 2;
      const radius = Math.pow(Math.random(), 0.62) * 56 * vs;
      p.x = (2 * vs) + Math.cos(angle) * radius;
      p.z = (-8 * vs) + Math.sin(angle) * radius;
      p.y = initial
        ? (32 + Math.random() * 96) * vs
        : (72 + Math.random() * 54) * vs;

      p.vy = 0.34 + Math.random() * 0.36;
      p.driftPhase = Math.random() * Math.PI * 2;
      p.spinX = (Math.random() - 0.5) * 3.8;
      p.spinY = (Math.random() - 0.5) * 3.0;
      p.spinZ = (Math.random() - 0.5) * 3.5;
      p.rx = Math.random() * Math.PI * 2;
      p.ry = Math.random() * Math.PI * 2;
      p.rz = Math.random() * Math.PI * 2;
      p.scale = 0.72 + Math.random() * 0.58;
    }

    for (let i = 0; i < MAX_PETALS; i++) {
      const p = {};
      resetPetal(p, true);
      petals.push(p);
      colorTmp.setHex(petalPalette[i % petalPalette.length], THREE.SRGBColorSpace);
      petalMesh.setColorAt(i, colorTmp);
    }
    petalMesh.instanceColor.needsUpdate = true;
    group.add(petalMesh);

    // =========================================================================
    // 2. 7 ARTICULATED MULTI-VOXEL KOI FISH SWIMMING IN THE POND
    // =========================================================================
    const koiProfiles = [
      // Kohaku (Snow White & Vermilion)
      { head: 0xde3524, body1: 0xfbf9f5, body2: 0xde3524, tail: 0xfbf9f5, fin: 0xfbf9f5, zCenter: -6, zAmp: 15.0, xOff: -2.2, speed: 0.38, phase: 0.0 },
      // Yamabuki Ogon (Gleaming Gold)
      { head: 0xf5be38, body1: 0xffd65e, body2: 0xe8a828, tail: 0xffe285, fin: 0xffd65e, zCenter: 8, zAmp: 17.5, xOff: 2.6, speed: 0.33, phase: 2.1 },
      // Taisho Sanke (Tricolor White, Vermilion, Sumi Black)
      { head: 0xfbf9f5, body1: 0xd93424, body2: 0x222028, tail: 0xfbf9f5, fin: 0xfbf9f5, zCenter: 22, zAmp: 14.0, xOff: 0.4, speed: 0.36, phase: 4.2 },
      // Platinum Ogon (Pearlescent Silver)
      { head: 0xf59ab5, body1: 0xf2f6fa, body2: 0xe2eaf2, tail: 0xf8fbff, fin: 0xf2f6fa, zCenter: -14, zAmp: 11.0, xOff: 3.2, speed: 0.43, phase: 1.1 },
      // Hi Utsuri (Scarlet & Sumi Black)
      { head: 0x242229, body1: 0xe34529, body2: 0x242229, tail: 0xe34529, fin: 0xe34529, zCenter: 32, zAmp: 12.5, xOff: -2.0, speed: 0.31, phase: 3.4 },
      // Asagi (Indigo-Blue Dorsal & Coral Belly)
      { head: 0xdbe6f2, body1: 0x4b749f, body2: 0x3b5f87, tail: 0xe85d4a, fin: 0xe85d4a, zCenter: 2, zAmp: 13.0, xOff: -3.5, speed: 0.40, phase: 5.1 },
      // Showa Sanshoku
      { head: 0xd93424, body1: 0x242229, body2: 0xfbf9f5, tail: 0xd93424, fin: 0xfbf9f5, zCenter: 58, zAmp: 11.0, xOff: 0.8, speed: 0.35, phase: 2.8 }
    ];

    const koiUnit = vs * 0.78;
    const koiAgents = [];

    function makeVoxelBlock(w, h, d, hex, rough = 0.28, metal = 0.08) {
      const c = new THREE.Color().setHex(hex, THREE.SRGBColorSpace);
      return new THREE.Mesh(
        new THREE.BoxGeometry(w * koiUnit, h * koiUnit, d * koiUnit),
        new THREE.MeshStandardMaterial({ color: c, roughness: rough, metalness: metal })
      );
    }

    for (const cfg of koiProfiles) {
      const root = new THREE.Group();
      const head = makeVoxelBlock(1.45, 1.25, 1.55, cfg.head, 0.28);
      head.position.set(0, 0, 1.4 * koiUnit);
      root.add(head);

      const torso = makeVoxelBlock(1.85, 1.55, 2.05, cfg.body1, 0.28);
      torso.position.set(0, 0.05 * koiUnit, -0.1 * koiUnit);
      root.add(torso);

      const finL = makeVoxelBlock(0.95, 0.22, 1.05, cfg.fin, 0.36);
      finL.position.set(1.25 * koiUnit, -0.35 * koiUnit, 0.3 * koiUnit);
      finL.rotation.y = -0.38;
      root.add(finL);

      const finR = makeVoxelBlock(0.95, 0.22, 1.05, cfg.fin, 0.36);
      finR.position.set(-1.25 * koiUnit, -0.35 * koiUnit, 0.3 * koiUnit);
      finR.rotation.y = 0.38;
      root.add(finR);

      const midPivot = new THREE.Group();
      midPivot.position.set(0, 0, -1.05 * koiUnit);
      const midBody = makeVoxelBlock(1.3, 1.25, 1.6, cfg.body2, 0.28);
      midBody.position.set(0, 0, -0.7 * koiUnit);
      midPivot.add(midBody);

      const tailPivot = new THREE.Group();
      tailPivot.position.set(0, 0, -1.4 * koiUnit);
      const tailFin = makeVoxelBlock(0.42, 1.38, 1.55, cfg.tail, 0.32);
      tailFin.position.set(0, 0.1 * koiUnit, -0.75 * koiUnit);
      tailPivot.add(tailFin);

      midPivot.add(tailPivot);
      root.add(midPivot);

      group.add(root);
      koiAgents.push({ cfg, root, midPivot, tailPivot });
    }

    // =========================================================================
    // 3. ANIMATED SHISHI-ODOSHI (BAMBOO DEER-SCARER BESIDE TSUKUBAI)
    // =========================================================================
    const shishiGroup = new THREE.Group();
    const [spx, spy, spz] = meta.landmarks.tsukubaiPivot;
    shishiGroup.position.set(spx, spy, spz);

    const bambooMat = new THREE.MeshStandardMaterial({ color: new THREE.Color().setHex(0x70a850, THREE.SRGBColorSpace), roughness: 0.45 });
    const bambooNodeMat = new THREE.MeshStandardMaterial({ color: new THREE.Color().setHex(0xa4ca7c, THREE.SRGBColorSpace), roughness: 0.45 });
    const postMat = new THREE.MeshStandardMaterial({ color: new THREE.Color().setHex(0x4e8039, THREE.SRGBColorSpace), roughness: 0.55 });

    for (const sideX of [-1.4 * vs, 1.4 * vs]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.7 * vs, 4.4 * vs, 0.7 * vs), postMat);
      post.position.set(sideX, -1.4 * vs, 0);
      post.castShadow = true;
      shishiGroup.add(post);
    }
    const axle = new THREE.Mesh(new THREE.BoxGeometry(3.4 * vs, 0.35 * vs, 0.35 * vs), bambooNodeMat);
    shishiGroup.add(axle);

    const bambooTubePivot = new THREE.Group();
    const tubeMain = new THREE.Mesh(new THREE.BoxGeometry(1.15 * vs, 1.15 * vs, 6.2 * vs), bambooMat);
    tubeMain.position.set(0, 0.35 * vs, 0.9 * vs);
    tubeMain.castShadow = true;
    bambooTubePivot.add(tubeMain);

    const tubeNode = new THREE.Mesh(new THREE.BoxGeometry(1.3 * vs, 1.3 * vs, 0.5 * vs), bambooNodeMat);
    tubeNode.position.set(0, 0.35 * vs, -0.4 * vs);
    bambooTubePivot.add(tubeNode);

    shishiGroup.add(bambooTubePivot);
    group.add(shishiGroup);

    let lastShishiCycle = -1;

    // =========================================================================
    // 4. THREE FLOATING TŌRŌ NAGASHI (GLOWING RIVER PAPER LANTERNS)
    // =========================================================================
    const riverLanternSpecs = [
      { z: 12, xBias: -2.2, phase: 0.0 },
      { z: 48, xBias: 1.6, phase: 2.1 },
      { z: 72, xBias: -0.8, phase: 4.3 }
    ];
    const riverLanterns = [];

    const rlWoodMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color().setHex(0x452c1e, THREE.SRGBColorSpace),
      roughness: 0.68
    });
    const rlFrameMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color().setHex(0x261a16, THREE.SRGBColorSpace),
      roughness: 0.5
    });

    for (const spec of riverLanternSpecs) {
      const rl = new THREE.Group();
      const base = new THREE.Mesh(new THREE.BoxGeometry(2.6 * vs, 0.5 * vs, 2.6 * vs), rlWoodMat);
      const paperMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color().setHex(0xfff1cf, THREE.SRGBColorSpace),
        emissive: new THREE.Color().setHex(0xffa63b, THREE.SRGBColorSpace),
        emissiveIntensity: 1.2,
        roughness: 0.38
      });
      const paper = new THREE.Mesh(new THREE.BoxGeometry(1.85 * vs, 2.3 * vs, 1.85 * vs), paperMat);
      paper.position.y = 1.35 * vs;
      const cap = new THREE.Mesh(new THREE.BoxGeometry(2.1 * vs, 0.3 * vs, 2.1 * vs), rlFrameMat);
      cap.position.y = 2.6 * vs;
      rl.add(base, paper, cap);

      const bx = (meta.streamCenterX(spec.z) + spec.xBias) * vs;
      const bz = spec.z * vs;
      rl.position.set(bx, waterY + 0.015, bz);
      group.add(rl);
      riverLanterns.push({ group: rl, paperMat, bx, bz, phase: spec.phase });
    }

    // =========================================================================
    // 5. RISING 3D VOXEL WATERFALL MIST & SPRAY PARTICLES
    // =========================================================================
    const MIST_COUNT = 68;
    const mistGeom = new THREE.BoxGeometry(vs * 1.35, vs * 1.35, vs * 1.35);
    const mistMat = new THREE.MeshBasicMaterial({
      color: 0xf2fbff,
      transparent: true,
      opacity: 0.24,
      depthWrite: false
    });
    const mistMesh = new THREE.InstancedMesh(mistGeom, mistMat, MIST_COUNT);
    mistMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mistMesh.renderOrder = 4;
    group.add(mistMesh);

    const [wfx, wfy, wfz] = meta.landmarks.waterfallBase;
    const [wmx, wmy, wmz] = meta.landmarks.waterfallMid;
    const mistPuffs = [];
    for (let i = 0; i < MIST_COUNT; i++) {
      const upper = i < 24;
      mistPuffs.push({
        ox: (upper ? wmx : wfx) + (Math.random() - 0.5) * 0.65,
        oy: (upper ? wmy : wfy) - 0.05,
        oz: (upper ? wmz : wfz) + (Math.random() - 0.5) * 0.55,
        age: Math.random() * 2.2,
        life: 1.6 + Math.random() * 1.2,
        vx: (Math.random() - 0.5) * 0.16,
        vy: 0.22 + Math.random() * 0.24,
        vz: (Math.random() - 0.3) * 0.18
      });
    }

    // =========================================================================
    // 6. VOLUMETRIC SUNBEAM / GOD-RAY SHAFTS FILTERING THROUGH CANOPY!
    // =========================================================================
    const sunbeamGroup = new THREE.Group();
    const sunbeamUniforms = {
      uTime: sharedUniforms.uTime,
      uBeamColor: { value: new THREE.Color(0xfff0dc) },
      uBeamOpacity: { value: 0.085 }
    };

    const sunbeamMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: sunbeamUniforms,
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vViewNormal;
        varying vec3 vViewDir;
        void main() {
          vUv = uv;
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vViewNormal = normalize(normalMatrix * normal);
          vViewDir = normalize(-mvPos.xyz);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        varying vec2 vUv;
        varying vec3 vViewNormal;
        varying vec3 vViewDir;
        uniform float uTime;
        uniform vec3 uBeamColor;
        uniform float uBeamOpacity;

        void main() {
          // Soft cross-fade across width & vertical shaft length
          float across = sin(vUv.x * 3.14159265);
          across = pow(max(across, 0.0), 1.8);
          float along = smoothstep(0.0, 0.28, vUv.y) * smoothstep(1.0, 0.22, vUv.y);
          float fresnel = pow(abs(dot(vViewNormal, vViewDir)), 1.4);
          float shimmer = 0.85 + 0.15 * sin(uTime * 0.9 + vUv.x * 5.0 + vUv.y * 3.0);
          float alpha = across * along * fresnel * shimmer * uBeamOpacity;
          gl_FragColor = vec4(uBeamColor, alpha);
        }
      `
    });

    const beamAnchors = [
      { pos: [0.9, 3.8, 0.6], w: 1.5, h: 6.8, rotY: 0.35 },
      { pos: [1.8, 3.6, 1.3], w: 1.2, h: 6.2, rotY: -0.45 },
      { pos: [-0.8, 4.0, 0.9], w: 1.4, h: 6.6, rotY: 0.85 },
      { pos: [-2.1, 4.1, -1.2], w: 1.3, h: 6.0, rotY: -0.25 }
    ];
    const beamMeshes = [];
    const planeGeom = new THREE.PlaneGeometry(1, 1);
    for (const b of beamAnchors) {
      const holder = new THREE.Group();
      holder.position.set(b.pos[0], b.pos[1], b.pos[2]);
      // Crossed planes so shaft reads volumetrically from any orbit azimuth
      const p1 = new THREE.Mesh(planeGeom, sunbeamMat);
      p1.scale.set(b.w, b.h, 1);
      p1.rotation.y = b.rotY;
      const p2 = new THREE.Mesh(planeGeom, sunbeamMat);
      p2.scale.set(b.w, b.h, 1);
      p2.rotation.y = b.rotY + Math.PI * 0.5;
      holder.add(p1, p2);
      sunbeamGroup.add(holder);
      beamMeshes.push(holder);
    }
    group.add(sunbeamGroup);

    // =========================================================================
    // 7. EXPANDING VOXEL WATER RIPPLES & 85 GOLDEN YOZAKURA FIREFLIES
    // =========================================================================
    const MAX_RIPPLES = 12;
    const SEGMENTS_PER_RIPPLE = 18;
    const rippleBoxGeom = new THREE.BoxGeometry(vs * 0.85, vs * 0.18, vs * 0.85);
    const rippleMat = new THREE.MeshBasicMaterial({
      color: 0xebfcff,
      transparent: true,
      opacity: 0.72,
      depthWrite: false
    });
    const rippleMesh = new THREE.InstancedMesh(rippleBoxGeom, rippleMat, MAX_RIPPLES * SEGMENTS_PER_RIPPLE);
    rippleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    rippleMesh.renderOrder = 3;
    group.add(rippleMesh);

    const ripples = [];
    for (let i = 0; i < MAX_RIPPLES; i++) {
      ripples.push({ active: false, x: 0, z: 0, age: 0, maxAge: 1.8, maxRadius: 8.5 * vs });
    }
    let nextRippleIdx = 0;

    function spawnRipple(wx, wz, maxRadiusScale = 1.0) {
      const r = ripples[nextRippleIdx];
      nextRippleIdx = (nextRippleIdx + 1) % MAX_RIPPLES;
      r.active = true;
      r.x = wx;
      r.z = wz;
      r.age = 0;
      r.maxAge = 1.55 + Math.random() * 0.6;
      r.maxRadius = (6.2 + Math.random() * 4.2) * vs * maxRadiusScale;
    }

    const FIREFLY_COUNT = 85;
    const fireflyGeom = new THREE.BoxGeometry(vs * 0.58, vs * 0.58, vs * 0.58);
    const fireflyMat = new THREE.MeshBasicMaterial({
      color: 0xffeb7a,
      transparent: true,
      opacity: 0.0
    });
    const fireflyMesh = new THREE.InstancedMesh(fireflyGeom, fireflyMat, FIREFLY_COUNT);
    fireflyMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

    const fireflies = [];
    for (let i = 0; i < FIREFLY_COUNT; i++) {
      const ang = Math.random() * Math.PI * 2;
      const dist = (12 + Math.random() * 72) * vs;
      fireflies.push({
        bx: Math.cos(ang) * dist,
        by: (30 + Math.random() * 44) * vs,
        bz: Math.sin(ang) * dist,
        phase: Math.random() * Math.PI * 2,
        speed: 0.42 + Math.random() * 0.58
      });
    }
    group.add(fireflyMesh);

    let ambientRippleTimer = 0;
    const upAxis = new THREE.Vector3(0, 1, 0);
    const sunQuat = new THREE.Quaternion();

    // =========================================================================
    // FRAME UPDATE
    // =========================================================================
    function update(dt, elapsed, state) {
      const fubuki = state.sakuraFubuki ? 1.0 : 0.0;
      const activePetals = state.sakuraFubuki ? MAX_PETALS : 290;
      const windMult = state.sakuraFubuki ? 2.4 : 1.0;

      // 1. Tumbling 3D Voxel Sakura Petals
      for (let i = 0; i < MAX_PETALS; i++) {
        if (i >= activePetals) {
          dummy.position.set(0, -999, 0);
          dummy.scale.setScalar(0.001);
          dummy.updateMatrix();
          petalMesh.setMatrixAt(i, dummy.matrix);
          continue;
        }

        const p = petals[i];
        const swirlX = Math.sin(elapsed * 1.45 + p.driftPhase + p.y * 1.7) * 0.42 + 0.30 * windMult;
        const swirlZ = Math.cos(elapsed * 1.18 + p.driftPhase * 1.3 + p.x * 1.5) * 0.38 + 0.16 * windMult;

        p.x += swirlX * dt * (1 + fubuki * 0.9);
        p.z += swirlZ * dt * (1 + fubuki * 0.9);
        p.y -= p.vy * dt * (1 + fubuki * 0.45);

        p.rx += p.spinX * dt;
        p.ry += p.spinY * dt;
        p.rz += p.spinZ * dt;

        if (p.y < 27.2 * vs || Math.abs(p.x) > 102 * vs || Math.abs(p.z) > 102 * vs) {
          const gx = p.x / vs, gz = p.z / vs;
          if (gz > -34 && gz < 88 && Math.abs(gx - meta.streamCenterX(gz)) < meta.streamHalfWidth(gz) - 2.0) {
            if (Math.random() < 0.06) spawnRipple(p.x, p.z, 0.55);
          }
          resetPetal(p, false);
        }

        dummy.position.set(p.x, p.y, p.z);
        dummy.rotation.set(p.rx, p.ry, p.rz);
        dummy.scale.setScalar(p.scale);
        dummy.updateMatrix();
        petalMesh.setMatrixAt(i, dummy.matrix);
      }
      petalMesh.instanceMatrix.needsUpdate = true;

      // 2. Articulated Voxel Koi Fish
      const koiY = (meta.waterGridY - 1.2) * vs;
      for (const koi of koiAgents) {
        const { cfg, root, midPivot, tailPivot } = koi;
        const t = elapsed * cfg.speed + cfg.phase;
        const gz = cfg.zCenter + Math.sin(t) * cfg.zAmp;
        const gx = meta.streamCenterX(gz) + Math.cos(t * 2.0) * 3.0 + cfg.xOff;

        const tNext = t + 0.06;
        const gzNext = cfg.zCenter + Math.sin(tNext) * cfg.zAmp;
        const gxNext = meta.streamCenterX(gzNext) + Math.cos(tNext * 2.0) * 3.0 + cfg.xOff;

        const wx = gx * vs, wz = gz * vs;
        const wxNext = gxNext * vs, wzNext = gzNext * vs;

        root.position.set(wx, koiY + Math.sin(t * 3.0) * 0.01, wz);
        root.rotation.set(0, Math.atan2(wxNext - wx, wzNext - wz), 0);

        const swimWave = Math.sin(elapsed * (6.2 + cfg.speed * 4) + cfg.phase);
        midPivot.rotation.y = swimWave * 0.25;
        tailPivot.rotation.y = Math.sin(elapsed * (6.2 + cfg.speed * 4) + cfg.phase - 0.9) * 0.38;
      }

      // 3. Shishi-odoshi Bamboo Fountain Cycle
      const cycleDuration = 7.5;
      const cycleIndex = Math.floor(elapsed / cycleDuration);
      const uCycle = (elapsed % cycleDuration) / cycleDuration;

      let tiltAngle = -0.22;
      if (uCycle < 0.74) {
        tiltAngle = -0.24 + (uCycle / 0.74) * 0.18;
      } else if (uCycle < 0.82) {
        const k = (uCycle - 0.74) / 0.08;
        tiltAngle = -0.06 + Math.pow(k, 1.8) * 0.62;
      } else if (uCycle < 0.90) {
        const k = (uCycle - 0.82) / 0.08;
        tiltAngle = 0.56 - Math.pow(k, 1.4) * 0.80;
        if (cycleIndex !== lastShishiCycle && k > 0.85) {
          lastShishiCycle = cycleIndex;
          const [tbx, , tbz] = meta.landmarks.tsukubaiBasin;
          spawnRipple(tbx, tbz, 0.45);
          if (typeof onBambooKnock === 'function') onBambooKnock();
        }
      } else {
        const k = (uCycle - 0.90) / 0.10;
        tiltAngle = -0.24 + Math.sin(k * Math.PI * 2) * 0.04 * (1 - k);
      }
      bambooTubePivot.rotation.x = tiltAngle;

      // 4. Floating River Lanterns
      for (const rl of riverLanterns) {
        const t = elapsed + rl.phase;
        rl.group.position.y = waterY + 0.012 + Math.sin(t * 2.1) * 0.01;
        rl.group.position.x = rl.bx + Math.sin(t * 0.55) * 0.09;
        rl.group.rotation.z = Math.sin(t * 1.6) * 0.05;
        rl.group.rotation.y = t * 0.16;
        rl.paperMat.emissiveIntensity = 0.85 + state.lanternBoost * 1.35;
      }

      // 5. Rising Waterfall Mist Voxels
      mistMat.opacity = 0.22 * (1.0 - state.nightFactor * 0.45);
      for (let i = 0; i < MIST_COUNT; i++) {
        const m = mistPuffs[i];
        m.age += dt;
        if (m.age >= m.life) m.age = 0;
        const u = m.age / m.life;
        const scale = Math.sin(u * Math.PI) * (0.7 + u * 0.85);
        dummy.position.set(
          m.ox + m.vx * m.age + Math.sin(elapsed * 1.8 + i) * 0.04,
          m.oy + m.vy * m.age,
          m.oz + m.vz * m.age
        );
        dummy.rotation.set(elapsed * 0.4 + i, elapsed * 0.5, 0);
        dummy.scale.setScalar(Math.max(0.01, scale));
        dummy.updateMatrix();
        mistMesh.setMatrixAt(i, dummy.matrix);
      }
      mistMesh.instanceMatrix.needsUpdate = true;

      // 6. Align Volumetric Sunbeam Shafts with Sun Direction
      sunbeamUniforms.uBeamOpacity.value = state.sunbeamOpacity;
      sunbeamUniforms.uBeamColor.value.copy(state.sunbeamColor);
      sunbeamGroup.visible = state.sunbeamOpacity > 0.004;
      if (sunbeamGroup.visible) {
        sunQuat.setFromUnitVectors(upAxis, sharedUniforms.uSunDir.value);
        for (const holder of beamMeshes) {
          holder.quaternion.copy(sunQuat);
        }
      }

      // 7. Ambient & Interactive Water Ripples
      ambientRippleTimer += dt;
      if (ambientRippleTimer > 0.78) {
        ambientRippleTimer = 0;
        spawnRipple(wfx + (Math.random() - 0.5) * 0.42, wfz + (Math.random() - 0.5) * 0.42, 0.9);
      }

      let instIdx = 0;
      for (let r = 0; r < MAX_RIPPLES; r++) {
        const rip = ripples[r];
        if (rip.active) {
          rip.age += dt;
          if (rip.age >= rip.maxAge) rip.active = false;
        }
        const progress = rip.active ? (rip.age / rip.maxAge) : 1.0;
        const rad = progress * rip.maxRadius;
        const scale = rip.active ? Math.sin(progress * Math.PI) * 0.95 : 0.0;

        for (let s = 0; s < SEGMENTS_PER_RIPPLE; s++) {
          if (!rip.active || scale <= 0.02) {
            dummy.position.set(0, -999, 0);
            dummy.scale.setScalar(0.001);
          } else {
            const ang = (s / SEGMENTS_PER_RIPPLE) * Math.PI * 2 + r * 0.2;
            const qStep = vs * 0.5;
            const rx = Math.round((rip.x + Math.cos(ang) * rad) / qStep) * qStep;
            const rz = Math.round((rip.z + Math.sin(ang) * rad) / qStep) * qStep;
            dummy.position.set(rx, waterY + 0.01, rz);
            dummy.rotation.set(0, 0, 0);
            dummy.scale.set(scale, 1, scale);
          }
          dummy.updateMatrix();
          rippleMesh.setMatrixAt(instIdx++, dummy.matrix);
        }
      }
      rippleMesh.instanceMatrix.needsUpdate = true;

      // 8. Golden Evening / Yozakura Fireflies
      const fireflyVis = Math.max(0, state.fireflyAmount);
      fireflyMat.opacity = fireflyVis * 0.95;
      fireflyMesh.visible = fireflyVis > 0.02;

      if (fireflyMesh.visible) {
        for (let i = 0; i < FIREFLY_COUNT; i++) {
          const f = fireflies[i];
          const t = elapsed * f.speed + f.phase;
          const fx = f.bx + Math.sin(t * 1.3) * 0.48;
          const fy = f.by + Math.sin(t * 2.1 + 1.0) * 0.30;
          const fz = f.bz + Math.cos(t * 1.1) * 0.48;
          const pulse = (0.42 + 0.58 * Math.max(0, Math.sin(elapsed * 3.5 + f.phase * 2.3))) * fireflyVis;

          dummy.position.set(fx, fy, fz);
          dummy.rotation.set(0, elapsed, 0);
          dummy.scale.setScalar(Math.max(0.01, pulse));
          dummy.updateMatrix();
          fireflyMesh.setMatrixAt(i, dummy.matrix);
        }
        fireflyMesh.instanceMatrix.needsUpdate = true;
      }
    }

    return {
      group,
      riverLanterns,
      spawnRipple,
      update
    };
  }

  window.SakuraDiorama.createLivingWorld = createLivingWorld;
})();
