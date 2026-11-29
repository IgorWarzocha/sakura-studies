(function () {
  'use strict';

  window.SakuraLandscape = window.SakuraLandscape || {};

  // ============================================================================
  // SHARED UTILITIES & SRGB COLOR HELPERS
  // ============================================================================
  function fallbackSrgbToLinear(c) {
    if (c <= 0.04045) return c / 12.92;
    return Math.pow((c + 0.055) / 1.055, 2.4);
  }

  function setColorHexSRGB(THREE, colorObj, hex) {
    if (THREE.SRGBColorSpace !== undefined) {
      return colorObj.setHex(hex, THREE.SRGBColorSpace);
    }
    const toLin = window.SakuraLandscape.srgbChannelToLinear || fallbackSrgbToLinear;
    const r = toLin(((hex >> 16) & 255) / 255);
    const g = toLin(((hex >> 8) & 255) / 255);
    const b = toLin((hex & 255) / 255);
    return colorObj.setRGB(r, g, b);
  }

  function clamp(v, lo, hi) {
    return v < lo ? lo : (v > hi ? hi : v);
  }

  function smoothstep01(t) {
    const c = clamp(t, 0, 1);
    return c * c * (3 - 2 * c);
  }

  function hash1(n) {
    let h = Math.imul(n | 0, 747796405) + 2891336453;
    h = Math.imul(((h >>> ((h >>> 28) + 4)) ^ h) | 0, 277803737);
    return (((h >>> 22) ^ h) >>> 0) / 4294967295;
  }

  function addColoredBox(THREE, targetArrays, cx, cy, cz, sx, sy, sz, hex) {
    const x0 = cx - sx * 0.5, x1 = cx + sx * 0.5;
    const y0 = cy - sy * 0.5, y1 = cy + sy * 0.5;
    const z0 = cz - sz * 0.5, z1 = cz + sz * 0.5;

    const c = setColorHexSRGB(THREE, new THREE.Color(), hex);
    const faces = [
      // +Y
      { n: [0, 1, 0], s: 1.00, v: [[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]] },
      // -Y
      { n: [0, -1, 0], s: 0.72, v: [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]] },
      // +Z
      { n: [0, 0, 1], s: 0.94, v: [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]] },
      // -Z
      { n: [0, 0, -1], s: 0.94, v: [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]] },
      // +X
      { n: [1, 0, 0], s: 0.88, v: [[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]] },
      // -X
      { n: [-1, 0, 0], s: 0.88, v: [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]] }
    ];

    for (let f = 0; f < 6; f++) {
      const face = faces[f];
      const base = targetArrays.pos.length / 3;
      for (let k = 0; k < 4; k++) {
        targetArrays.pos.push(face.v[k][0], face.v[k][1], face.v[k][2]);
        targetArrays.nor.push(face.n[0], face.n[1], face.n[2]);
        targetArrays.col.push(c.r * face.s, c.g * face.s, c.b * face.s);
      }
      targetArrays.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  }

  function buildMergedBoxGeometry(THREE, targetArrays) {
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute(targetArrays.pos, 3));
    geom.setAttribute('normal', new THREE.Float32BufferAttribute(targetArrays.nor, 3));
    geom.setAttribute('color', new THREE.Float32BufferAttribute(targetArrays.col, 3));
    geom.setIndex(targetArrays.idx);
    geom.computeBoundingSphere();
    return geom;
  }

  // ============================================================================
  // 1. 1,400 TUMBLING 3D VOXEL SAKURA PETALS (InstancedMesh)
  // ============================================================================
  function createSakuraPetalsSystem(THREE, world, meta, spawnRippleFn) {
    const PETAL_COUNT = 1400;
    const NORMAL_BREEZE_COUNT = 650;
    const vs = (world && world.voxelSize) || 0.22;
    const waterY = (meta && meta.waterWorldY) || 4.18;

    // Build a charming notched 2-lobe 3D voxel sakura petal geometry
    const petalArrays = { pos: [], nor: [], col: [], idx: [] };
    addColoredBox(THREE, petalArrays, -0.017, 0, 0.004, 0.044, 0.014, 0.072, 0xffffff);
    addColoredBox(THREE, petalArrays, 0.017, 0.002, 0.004, 0.044, 0.014, 0.072, 0xffffff);
    addColoredBox(THREE, petalArrays, 0.0, -0.001, -0.024, 0.038, 0.015, 0.042, 0xfff5f8);
    const petalGeo = buildMergedBoxGeometry(THREE, petalArrays);

    const petalMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.52,
      metalness: 0.0
    });
    setColorHexSRGB(THREE, petalMat.emissive, 0xffaec9);
    petalMat.emissiveIntensity = 0.18;

    const instMesh = new THREE.InstancedMesh(petalGeo, petalMat, PETAL_COUNT);
    instMesh.name = 'TumblingVoxelSakuraPetals';
    instMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    instMesh.castShadow = false;
    instMesh.receiveShadow = false;
    instMesh.frustumCulled = false;

    // Gather all 15 sakura canopies; weight Sacred Sakura ~40% and 14 companions ~60%
    const rawCanopies = (meta && Array.isArray(meta.sakuraCanopies) && meta.sakuraCanopies.length > 0)
      ? meta.sakuraCanopies
      : [[0, 15.5, 0, 9.5]];

    let sacredIdx = 0;
    let maxR = -1;
    for (let i = 0; i < rawCanopies.length; i++) {
      const r = rawCanopies[i][3] || 4.0;
      if (r > maxR) {
        maxR = r;
        sacredIdx = i;
      }
    }

    const companionIndices = [];
    let companionWeightSum = 0;
    for (let i = 0; i < rawCanopies.length; i++) {
      if (i !== sacredIdx) {
        const w = Math.pow(Math.max(2.0, rawCanopies[i][3] || 3.5), 1.15);
        companionIndices.push({ idx: i, weight: w });
        companionWeightSum += w;
      }
    }

    function pickCompanionCanopy(seedVal) {
      if (companionIndices.length === 0) return sacredIdx;
      let target = seedVal * companionWeightSum;
      for (let i = 0; i < companionIndices.length; i++) {
        target -= companionIndices[i].weight;
        if (target <= 0) return companionIndices[i].idx;
      }
      return companionIndices[companionIndices.length - 1].idx;
    }

    const petalPalette = [
      0xffe6ef, 0xffd6e6, 0xfbc2d8, 0xf7acc8, 0xf294b8, 0xffcde0
    ];

    const px = new Float32Array(PETAL_COUNT);
    const py = new Float32Array(PETAL_COUNT);
    const pz = new Float32Array(PETAL_COUNT);
    const rx = new Float32Array(PETAL_COUNT);
    const ry = new Float32Array(PETAL_COUNT);
    const rz = new Float32Array(PETAL_COUNT);
    const spinX = new Float32Array(PETAL_COUNT);
    const spinY = new Float32Array(PETAL_COUNT);
    const spinZ = new Float32Array(PETAL_COUNT);
    const fallSpeed = new Float32Array(PETAL_COUNT);
    const phase = new Float32Array(PETAL_COUNT);
    const baseScale = new Float32Array(PETAL_COUNT);
    const visScale = new Float32Array(PETAL_COUNT);
    const floatTimer = new Float32Array(PETAL_COUNT);
    const homeCanopy = new Uint16Array(PETAL_COUNT);

    function respawnPetal(i, scatterFullHeight) {
      const c = rawCanopies[homeCanopy[i]];
      const cx = c[0], cy = c[1], cz = c[2], cr = c[3] || 4.5;
      const a = hash1(i * 17 + (( floatTimer[i] * 100 ) | 0) + 3) * Math.PI * 2;
      const rad = Math.sqrt(hash1(i * 31 + 11)) * cr * 0.94;
      px[i] = cx + Math.cos(a) * rad;
      pz[i] = cz + Math.sin(a) * rad;
      if (scatterFullHeight) {
        const minH = waterY + 0.3;
        const maxH = cy + cr * 0.45;
        py[i] = minH + hash1(i * 53 + 7) * Math.max(2.0, maxH - minH);
      } else {
        py[i] = cy + (hash1(i * 43 + 19) - 0.38) * cr * 0.65;
      }
      floatTimer[i] = 0;
    }

    const tmpCol = new THREE.Color();
    const dummy = new THREE.Object3D();

    for (let i = 0; i < PETAL_COUNT; i++) {
      // Interleaved 40% Sacred Sakura / 60% 14 companion trees across BOTH 0..649 and 650..1399!
      const slot = i % 10;
      const useSacred = (slot === 0 || slot === 3 || slot === 5 || slot === 8) || companionIndices.length === 0;
      homeCanopy[i] = useSacred ? sacredIdx : pickCompanionCanopy(((i * 0.6180339887) % 1 + 1) % 1);

      phase[i] = hash1(i * 13 + 1) * Math.PI * 2;
      fallSpeed[i] = 0.52 + hash1(i * 19 + 5) * 0.56;
      spinX[i] = (hash1(i * 23 + 2) - 0.5) * 4.2;
      spinY[i] = (hash1(i * 29 + 3) - 0.5) * 3.6;
      spinZ[i] = (hash1(i * 37 + 4) - 0.5) * 4.2;
      rx[i] = hash1(i * 41) * 6.28;
      ry[i] = hash1(i * 47) * 6.28;
      rz[i] = hash1(i * 59) * 6.28;
      baseScale[i] = 0.78 + hash1(i * 67) * 0.62;
      visScale[i] = i < NORMAL_BREEZE_COUNT ? 1.0 : 0.0;

      respawnPetal(i, true);

      setColorHexSRGB(THREE, tmpCol, petalPalette[i % petalPalette.length]);
      instMesh.setColorAt(i, tmpCol);

      dummy.position.set(px[i], py[i], pz[i]);
      dummy.rotation.set(rx[i], ry[i], rz[i]);
      const sc = baseScale[i] * visScale[i];
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      instMesh.setMatrixAt(i, dummy.matrix);
    }
    if (instMesh.instanceColor) instMesh.instanceColor.needsUpdate = true;

    let rippleAccum = 0;

    function update(dt, elapsed, windStrength, fubukiActive, bellBoostFactor, lanternBoost) {
      const unleashAll = fubukiActive || bellBoostFactor > 0.02;
      const targetCount = unleashAll ? PETAL_COUNT : NORMAL_BREEZE_COUNT;
      const surge = Math.max(fubukiActive ? 1.0 : 0.0, bellBoostFactor);
      const wind = clamp(windStrength, 0.35, 3.2) * (1.0 + surge * 1.45);

      petalMat.emissiveIntensity = 0.16 + lanternBoost * 0.28 + surge * 0.08;
      rippleAccum += dt;

      const sacredC = rawCanopies[sacredIdx];
      const vortexCx = sacredC[0];
      const vortexCz = sacredC[2];

      for (let i = 0; i < PETAL_COUNT; i++) {
        const wantActive = i < targetCount;
        if (!wantActive && visScale[i] <= 0.001) {
          continue;
        }

        if (wantActive && visScale[i] < 1.0) {
          visScale[i] = Math.min(1.0, visScale[i] + dt * 1.85);
        } else if (!wantActive) {
          visScale[i] = Math.max(0.0, visScale[i] - dt * 0.95);
          if (visScale[i] <= 0.001) {
            dummy.scale.set(0, 0, 0);
            dummy.updateMatrix();
            instMesh.setMatrixAt(i, dummy.matrix);
            continue;
          }
        }

        const ph = phase[i];
        if (floatTimer[i] > 0) {
          // Floating gently downstream on the translucent river surface
          floatTimer[i] -= dt;
          pz[i] += dt * (0.52 + wind * 0.12);
          px[i] += Math.sin(elapsed * 1.8 + ph) * dt * 0.14;
          py[i] = waterY + 0.022;
          ry[i] += dt * 0.55;
          if (floatTimer[i] <= 0 || pz[i] > 38.5) {
            respawnPetal(i, false);
          }
        } else {
          // 3D tumbling breeze + cross-valley swirl vortex during Sakura Fubuki / Bell resonance
          const gustX = Math.sin(elapsed * 1.15 + ph + py[i] * 0.22) * 0.75 + 0.38 * wind;
          const gustZ = Math.cos(elapsed * 0.92 + ph * 1.3 + px[i] * 0.18) * 0.62 + 0.28 * wind;

          let swirlX = 0, swirlZ = 0;
          if (surge > 0.01) {
            const dx = px[i] - vortexCx;
            const dz = pz[i] - vortexCz;
            const dist = Math.max(3.5, Math.hypot(dx, dz));
            const tang = (2.4 * surge) / Math.sqrt(dist * 0.22);
            swirlX = (-dz / dist) * tang;
            swirlZ = (dx / dist) * tang;
          }

          px[i] += (gustX * wind + swirlX) * dt;
          pz[i] += (gustZ * wind + swirlZ) * dt;

          const updraft = Math.sin(elapsed * 2.1 + ph * 2.0) * (0.18 + surge * 0.38);
          py[i] -= Math.max(0.14, fallSpeed[i] * (1.0 - surge * 0.18) - updraft) * dt;

          const spinMul = 1.0 + surge * 1.35;
          rx[i] += spinX[i] * spinMul * dt;
          ry[i] += spinY[i] * spinMul * dt;
          rz[i] += spinZ[i] * spinMul * dt;

          // Check river landing vs valley floor recycle
          if (py[i] <= waterY + 0.03) {
            let landedOnRiver = false;
            if (meta && typeof meta.riverCenterX === 'function' && typeof meta.riverHalfWidth === 'function') {
              const gz = pz[i] / vs;
              if (gz > -175 && gz < 175) {
                const rCx = meta.riverCenterX(gz) * vs;
                const rHw = meta.riverHalfWidth(gz) * vs;
                if (Math.abs(px[i] - rCx) < rHw * 0.88) {
                  landedOnRiver = true;
                }
              }
            }
            if (landedOnRiver && (i % 3 === 0)) {
              py[i] = waterY + 0.022;
              rx[i] = 0.06;
              rz[i] = -0.05;
              floatTimer[i] = 1.1 + (i % 5) * 0.28;
              if (rippleAccum > 0.32 && spawnRippleFn) {
                rippleAccum = 0;
                spawnRippleFn(px[i], pz[i], 0.32);
              }
            } else if (py[i] <= waterY - 0.65 || Math.abs(px[i]) > 39.2 || Math.abs(pz[i]) > 39.2) {
              respawnPetal(i, false);
            }
          } else if (Math.abs(px[i]) > 39.4 || Math.abs(pz[i]) > 39.4) {
            respawnPetal(i, false);
          }
        }

        dummy.position.set(px[i], py[i], pz[i]);
        dummy.rotation.set(rx[i], ry[i], rz[i]);
        const sc = baseScale[i] * visScale[i];
        dummy.scale.set(sc, sc, sc);
        dummy.updateMatrix();
        instMesh.setMatrixAt(i, dummy.matrix);
      }

      instMesh.instanceMatrix.needsUpdate = true;
    }

    return { mesh: instMesh, update };
  }

  // ============================================================================
  // 2. 14 ARTICULATED MULTI-VOXEL KOI FISH (7 Classic Nishikigoi Varieties)
  // ============================================================================
  function createKoiFishSystem(THREE, world, meta, spawnRippleFn) {
    const KOI_COUNT = 14;
    const vs = (world && world.voxelSize) || 0.22;
    const waterY = (meta && meta.waterWorldY) || 4.18;
    const koiGroup = new THREE.Group();
    koiGroup.name = 'ArticulatedRiverKoiGroup';

    // 7 Authentic Nishikigoi color patterns
    const varieties = [
      { name: 'Kohaku',       base: 0xf9f5ef, patA: 0xd93829, patB: 0xd93829, fin: 0xfbf8f4, metal: 0.05 },
      { name: 'YamabukiOgon', base: 0xf0bd33, patA: 0xffd459, patB: 0xe0a622, fin: 0xffe07d, metal: 0.32 },
      { name: 'TaishoSanke',  base: 0xf8f4ee, patA: 0xd93829, patB: 0x1e2028, fin: 0xf5f2ec, metal: 0.05 },
      { name: 'PlatinumOgon', base: 0xf2f6fb, patA: 0xffffff, patB: 0xdce5f0, fin: 0xf8fbff, metal: 0.36 },
      { name: 'Asagi',        base: 0x52729c, patA: 0x3d5980, patB: 0xe34c34, fin: 0xe65339, metal: 0.08 },
      { name: 'Showa',        base: 0x1e2028, patA: 0xd83728, patB: 0xf5f2ec, fin: 0x262932, metal: 0.06 },
      { name: 'HiUtsuri',     base: 0x1b1d24, patA: 0xe64825, patB: 0x1b1d24, fin: 0xe64825, metal: 0.06 }
    ];

    function buildPartMesh(boxes, metalness) {
      const arr = { pos: [], nor: [], col: [], idx: [] };
      for (let i = 0; i < boxes.length; i++) {
        const b = boxes[i];
        addColoredBox(THREE, arr, b[0], b[1], b[2], b[3], b[4], b[5], b[6]);
      }
      const mat = new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.32,
        metalness: metalness || 0.06
      });
      return new THREE.Mesh(buildMergedBoxGeometry(THREE, arr), mat);
    }

    const GZ_MIN = -75.0;
    const GZ_MAX = 145.0;
    const TURN_MARGIN = 7.0; // Smooth U-turn arc inside [-75..-68] and [138..145]
    const STRAIGHT_LEN = (GZ_MAX - TURN_MARGIN) - (GZ_MIN + TURN_MARGIN); // 206 grid units
    const ARC_EQUIV = 16.0;
    const LOOP_LEN = STRAIGHT_LEN * 2 + ARC_EQUIV * 2;

    function evalRiverChannelPos(loopDist, weaveOffset, seed) {
      let u = ((loopDist % LOOP_LEN) + LOOP_LEN) % LOOP_LEN;
      const baseLane = 0.42 + (seed % 3) * 0.11;
      let gz, lane;

      if (u < STRAIGHT_LEN) {
        // Downstream cruise (-68 -> +138) on +lane side
        const t = u / STRAIGHT_LEN;
        gz = (GZ_MIN + TURN_MARGIN) + t * STRAIGHT_LEN;
        lane = baseLane + weaveOffset;
      } else if (u < STRAIGHT_LEN + ARC_EQUIV) {
        // Smooth semicircular U-turn at downstream end (138 -> 144.2 -> 138)
        const a = ((u - STRAIGHT_LEN) / ARC_EQUIV) * Math.PI;
        gz = (GZ_MAX - TURN_MARGIN) + Math.sin(a) * (TURN_MARGIN - 0.8);
        lane = Math.cos(a) * (baseLane + weaveOffset * 0.35);
      } else if (u < STRAIGHT_LEN * 2 + ARC_EQUIV) {
        // Upstream cruise (+138 -> -68) on -lane side
        const t = (u - STRAIGHT_LEN - ARC_EQUIV) / STRAIGHT_LEN;
        gz = (GZ_MAX - TURN_MARGIN) - t * STRAIGHT_LEN;
        lane = -baseLane + weaveOffset;
      } else {
        // Smooth semicircular U-turn at upstream end (-68 -> -74.2 -> -68)
        const a = ((u - STRAIGHT_LEN * 2 - ARC_EQUIV) / ARC_EQUIV) * Math.PI;
        gz = (GZ_MIN + TURN_MARGIN) - Math.sin(a) * (TURN_MARGIN - 0.8);
        lane = -Math.cos(a) * (baseLane + weaveOffset * 0.35);
      }

      gz = clamp(gz, GZ_MIN + 0.4, GZ_MAX - 0.4);
      const rCenter = (meta && typeof meta.riverCenterX === 'function') ? meta.riverCenterX(gz) : 0;
      const rawHalfW = (meta && typeof meta.riverHalfWidth === 'function') ? meta.riverHalfWidth(gz) : 14;
      const safeHalfGrid = Math.max(1.2, rawHalfW - 2.5);
      const clampedLane = clamp(lane, -0.82, 0.82);

      const wx = (rCenter + clampedLane * safeHalfGrid) * vs;
      const wz = gz * vs;
      return { wx, wz };
    }

    const koiList = [];

    for (let i = 0; i < KOI_COUNT; i++) {
      const v = varieties[i % varieties.length];
      const root = new THREE.Group();
      const koiScale = 0.88 + hash1(i * 71 + 9) * 0.44;
      root.scale.set(koiScale, koiScale, koiScale);

      // Head + Anterior Shoulder (+Z forward in local space)
      const headGroup = new THREE.Group();
      const headMesh = buildPartMesh([
        // Snout & head crown (with iconic Kohaku/pattern head spot)
        [0, 0.0, 0.155, 0.095, 0.075, 0.085, v.base],
        [0, 0.026, 0.145, 0.068, 0.032, 0.065, v.patA],
        // Anterior gill/shoulder torso
        [0, 0.0, 0.055, 0.132, 0.102, 0.130, v.base],
        [0.014, 0.036, 0.050, 0.092, 0.038, 0.105, v.patA],
        // Eyes
        [0.058, 0.018, 0.145, 0.020, 0.022, 0.022, 0x111318],
        [-0.058, 0.018, 0.145, 0.020, 0.022, 0.022, 0x111318]
      ], v.metal);
      headGroup.add(headMesh);

      // Left & Right Pectoral Fins
      const pecL = new THREE.Group();
      pecL.position.set(0.062, -0.025, 0.065);
      pecL.add(buildPartMesh([[0.052, 0, -0.015, 0.105, 0.014, 0.078, v.fin]], v.metal));
      const pecR = new THREE.Group();
      pecR.position.set(-0.062, -0.025, 0.065);
      pecR.add(buildPartMesh([[-0.052, 0, -0.015, 0.105, 0.014, 0.078, v.fin]], v.metal));
      headGroup.add(pecL, pecR);

      // Mid-Body Pivot (attached behind anterior shoulder)
      const midPivot = new THREE.Group();
      midPivot.position.set(0, 0, -0.01);
      midPivot.add(buildPartMesh([
        [0, 0.0, -0.068, 0.118, 0.095, 0.135, v.base],
        [-0.012, 0.032, -0.065, 0.088, 0.038, 0.105, v.patB],
        // Dorsal fin
        [0, 0.072, -0.070, 0.020, 0.062, 0.105, v.fin]
      ], v.metal));
      headGroup.add(midPivot);

      // Rear Peduncle Pivot
      const rearPivot = new THREE.Group();
      rearPivot.position.set(0, 0, -0.132);
      rearPivot.add(buildPartMesh([
        [0, 0.0, -0.052, 0.076, 0.070, 0.108, v.base],
        [0.008, 0.022, -0.048, 0.056, 0.030, 0.078, v.patA]
      ], v.metal));
      midPivot.add(rearPivot);

      // Forked Caudal Tail Fin Pivot
      const tailPivot = new THREE.Group();
      tailPivot.position.set(0, 0, -0.102);
      tailPivot.add(buildPartMesh([
        [0, 0.028, -0.058, 0.022, 0.068, 0.108, v.fin],
        [0, -0.026, -0.052, 0.020, 0.058, 0.096, v.fin]
      ], v.metal));
      rearPivot.add(tailPivot);

      root.add(headGroup);
      koiGroup.add(root);

      koiList.push({
        root,
        headGroup,
        midPivot,
        rearPivot,
        tailPivot,
        pecL,
        pecR,
        loopDist: (i / KOI_COUNT) * LOOP_LEN + hash1(i * 37) * 14.0,
        speedGrid: 3.1 + hash1(i * 43 + 2) * 1.9, // ~0.7 .. 1.1 m/s in grid units
        swimPhase: hash1(i * 59) * 6.28,
        depthBase: 0.15 + hash1(i * 83) * 0.11,
        surfaceCooldown: 3.0 + i * 1.1,
        seed: i
      });
    }

    function update(dt, elapsed) {
      for (let i = 0; i < koiList.length; i++) {
        const k = koiList[i];
        const speedMod = 0.85 + 0.25 * Math.sin(elapsed * 0.65 + k.seed * 1.9);
        const stepGrid = k.speedGrid * speedMod * dt;
        k.loopDist = (k.loopDist + stepGrid) % LOOP_LEN;

        const weaveNow = Math.sin(elapsed * 0.48 + k.seed * 2.1) * 0.22;
        const weaveAhead = Math.sin((elapsed + 0.08) * 0.48 + k.seed * 2.1) * 0.22;
        const pNow = evalRiverChannelPos(k.loopDist, weaveNow, k.seed);
        const pAhead = evalRiverChannelPos(k.loopDist + 0.9, weaveAhead, k.seed);

        // Occasional gentle rise toward water surface with delicate ring ripple
        k.surfaceCooldown -= dt;
        let riseOffset = 0;
        if (k.surfaceCooldown <= 0) {
          if (k.surfaceCooldown > -1.2) {
            const u = -k.surfaceCooldown / 1.2;
            riseOffset = Math.sin(u * Math.PI) * 0.09;
            if (Math.abs(u - 0.5) < dt && spawnRippleFn) {
              spawnRippleFn(pNow.wx, pNow.wz, 0.42);
            }
          } else {
            k.surfaceCooldown = 9.0 + hash1(k.seed * 97 + ((elapsed * 10) | 0)) * 9.0;
          }
        }

        const wy = waterY - k.depthBase + riseOffset + Math.sin(elapsed * 1.4 + k.seed) * 0.015;
        k.root.position.set(pNow.wx, wy, pNow.wz);

        const dx = pAhead.wx - pNow.wx;
        const dz = pAhead.wz - pNow.wz;
        if (dx * dx + dz * dz > 1e-6) {
          k.root.rotation.y = Math.atan2(dx, dz);
        }

        // Smooth S-wave body & caudal fin undulation
        k.swimPhase += dt * (6.2 + speedMod * 3.4);
        const sp = k.swimPhase;
        k.headGroup.rotation.y = Math.sin(sp) * 0.085;
        k.midPivot.rotation.y = Math.sin(sp - 0.85) * 0.18;
        k.rearPivot.rotation.y = Math.sin(sp - 1.70) * 0.27;
        k.tailPivot.rotation.y = Math.sin(sp - 2.55) * 0.40;
        k.pecL.rotation.y = -0.22 + Math.sin(sp * 0.5) * 0.18;
        k.pecR.rotation.y = 0.22 - Math.sin(sp * 0.5) * 0.18;
      }
    }

    return { group: koiGroup, update };
  }

  // ============================================================================
  // 3. INTERACTIVE SHRINE BRONZE BONSHŌ TEMPLE BELL & SWINGING SHUMOKU BEAM
  // ============================================================================
  function createBonshoBellSystem(THREE, world, meta, callbacks) {
    const center = (meta && meta.bellTower && meta.bellTower.center) || [14.0, 7.5, -18.0];
    const triggerPos = (meta && meta.bellTower && meta.bellTower.triggerPos) || [center[0] + 2.2, center[1] - 1.2, center[2]];
    const vs = (world && world.voxelSize) || 0.22;
    const MAT_OPAQUE = (window.SakuraLandscape.MAT && window.SakuraLandscape.MAT.OPAQUE) || 1;

    // Inspect world column at bellTower.center so suspension link connects cleanly to ceiling & clears floor
    let pivotY = center[1];
    let chainLen = 0.24;
    if (world && typeof world.getType === 'function') {
      const gx = Math.round(center[0] / vs);
      const gz = Math.round(center[2] / vs);
      const baseGy = Math.round(center[1] / vs);

      let ceilGy = -1;
      for (let gy = baseGy; gy <= baseGy + 12; gy++) {
        if (world.getType(gx, gy, gz) === MAT_OPAQUE) {
          ceilGy = gy;
          break;
        }
      }
      let floorGy = -1;
      for (let gy = baseGy; gy >= Math.max(0, baseGy - 14); gy--) {
        if (world.getType(gx, gy, gz) === MAT_OPAQUE) {
          floorGy = gy;
          break;
        }
      }

      if (ceilGy > 0) {
        const ceilWorldY = ceilGy * vs;
        const floorWorldY = floorGy >= 0 ? (floorGy + 1) * vs : (ceilWorldY - 2.3);
        const chamberH = ceilWorldY - floorWorldY;
        pivotY = ceilWorldY - 0.02;
        // Center the 0.95m bell gracefully in the upper-middle belfry bay
        chainLen = clamp(chamberH - 1.55, 0.16, 0.62);
      }
    }

    // Choose open cardinal archway toward triggerPos so shumoku striker never intersects corner posts
    const tx = triggerPos[0] - center[0];
    const tz = triggerPos[2] - center[2];
    const strikerYaw = Math.abs(tx) >= Math.abs(tz)
      ? (tx >= 0 ? Math.PI * 0.5 : -Math.PI * 0.5)
      : (tz >= 0 ? 0 : Math.PI);

    const belfryGroup = new THREE.Group();
    belfryGroup.name = 'BonshoBellAndShumokuGroup';
    belfryGroup.position.set(center[0], pivotY, center[2]);
    belfryGroup.rotation.y = strikerYaw; // +Z in local belfryGroup points outward toward the shumoku striker!

    // --- A. Sculpted Multi-Voxel Oxidized Verdigris-Bronze Bonshō (~0.95m tall, 0.65m wide) ---
    const bellPivot = new THREE.Group();
    bellPivot.name = 'BonshoBellPendulum';

    const bronzeArr = { pos: [], nor: [], col: [], idx: [] };
    const brassArr = { pos: [], nor: [], col: [], idx: [] };

    // Iron/bronze suspension chain & Ryūzu twin-dragon hanger loop
    addColoredBox(THREE, bronzeArr, 0, -chainLen * 0.5, 0, 0.075, chainLen, 0.075, 0x2a3532);
    const bellTopY = -chainLen;
    addColoredBox(THREE, bronzeArr, 0, bellTopY - 0.07, 0, 0.18, 0.14, 0.12, 0x35524a);
    addColoredBox(THREE, brassArr, 0, bellTopY - 0.05, 0, 0.22, 0.05, 0.07, 0xd9b359);

    // Domed Crown (Kasa-gata)
    addColoredBox(THREE, bronzeArr, 0, bellTopY - 0.17, 0, 0.44, 0.09, 0.44, 0x466b60);
    addColoredBox(THREE, bronzeArr, 0, bellTopY - 0.26, 0, 0.56, 0.10, 0.56, 0x35524a);

    // Main Cylindrical Bronze Body & Kesa-dasuki raised straps (~0.95m total bell height)
    addColoredBox(THREE, bronzeArr, 0, bellTopY - 0.56, 0, 0.60, 0.52, 0.60, 0x35524a);
    // Horizontal & vertical verdigris relief bands (0x466b60)
    addColoredBox(THREE, bronzeArr, 0, bellTopY - 0.36, 0, 0.625, 0.045, 0.625, 0x466b60);
    addColoredBox(THREE, bronzeArr, 0, bellTopY - 0.62, 0, 0.625, 0.050, 0.625, 0x466b60);
    addColoredBox(THREE, bronzeArr, 0, bellTopY - 0.56, 0, 0.622, 0.50, 0.065, 0x466b60);
    addColoredBox(THREE, bronzeArr, 0, bellTopY - 0.56, 0, 0.065, 0.50, 0.622, 0x466b60);

    // Flared Heavy Lower Rim (Koma-no-tsume, 0.65m wide) + dark hollow interior cavity
    addColoredBox(THREE, bronzeArr, 0, bellTopY - 0.87, 0, 0.65, 0.13, 0.65, 0x466b60);
    addColoredBox(THREE, bronzeArr, 0, bellTopY - 0.95, 0, 0.63, 0.06, 0.63, 0x35524a);
    addColoredBox(THREE, bronzeArr, 0, bellTopY - 0.91, 0, 0.48, 0.14, 0.48, 0x162420);

    // 36 Golden-Brass Chichi (3x3 bosses in 4 upper panels, 0xd9b359)
    const chichiY = [bellTopY - 0.43, bellTopY - 0.49, bellTopY - 0.55];
    const chichiOff = [-0.18, -0.12, -0.06, 0.06, 0.12, 0.18];
    for (let yi = 0; yi < chichiY.length; yi++) {
      for (let oi = 0; oi < chichiOff.length; oi++) {
        const u = chichiOff[oi];
        addColoredBox(THREE, brassArr, u, chichiY[yi], 0.312, 0.032, 0.032, 0.030, 0xd9b359);
        addColoredBox(THREE, brassArr, u, chichiY[yi], -0.312, 0.032, 0.032, 0.030, 0xd9b359);
        addColoredBox(THREE, brassArr, 0.312, chichiY[yi], u, 0.030, 0.032, 0.032, 0xd9b359);
        addColoredBox(THREE, brassArr, -0.312, chichiY[yi], u, 0.030, 0.032, 0.032, 0xd9b359);
      }
    }

    // Lotus Medallion Strike Boss (Tsuki-za) on +Z side facing the shumoku beam & -Z opposite side
    const strikeLocalY = bellTopY - 0.73;
    addColoredBox(THREE, brassArr, 0, strikeLocalY, 0.318, 0.13, 0.13, 0.032, 0xd9b359);
    addColoredBox(THREE, brassArr, 0, strikeLocalY, 0.332, 0.075, 0.075, 0.025, 0xf0cc75);
    addColoredBox(THREE, brassArr, 0, strikeLocalY, -0.318, 0.13, 0.13, 0.032, 0xd9b359);

    const bronzeMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.48,
      metalness: 0.52
    });
    const brassMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.28,
      metalness: 0.76
    });
    setColorHexSRGB(THREE, brassMat.emissive, 0xffbe55);
    brassMat.emissiveIntensity = 0.0;

    const bellBronzeMesh = new THREE.Mesh(buildMergedBoxGeometry(THREE, bronzeArr), bronzeMat);
    const bellBrassMesh = new THREE.Mesh(buildMergedBoxGeometry(THREE, brassArr), brassMat);
    bellBronzeMesh.castShadow = true;
    bellPivot.add(bellBronzeMesh, bellBrassMesh);
    belfryGroup.add(bellPivot);

    // --- B. Horizontal Suspended Wooden Shumoku Striker Beam (0x6e4730) ---
    const shumokuRestZ = 0.86;
    const ropeLen = Math.abs(strikeLocalY);
    const shumokuPivot = new THREE.Group();
    shumokuPivot.name = 'ShumokuStrikerPendulum';
    shumokuPivot.position.set(0, 0, shumokuRestZ);

    const logArr = { pos: [], nor: [], col: [], idx: [] };
    // Two braided hemp suspension ropes down from ceiling beam to the horizontal striker log
    addColoredBox(THREE, logArr, 0, -ropeLen * 0.5, -0.22, 0.032, ropeLen, 0.032, 0xc7af80);
    addColoredBox(THREE, logArr, 0, -ropeLen * 0.5, 0.22, 0.032, ropeLen, 0.032, 0xc7af80);
    // Seasoned wooden shumoku striker log (0x6e4730) + iron rings + brass striking face
    addColoredBox(THREE, logArr, 0, -ropeLen, 0, 0.165, 0.165, 0.88, 0x6e4730);
    addColoredBox(THREE, logArr, 0, -ropeLen, -0.22, 0.182, 0.182, 0.045, 0x2b2f36);
    addColoredBox(THREE, logArr, 0, -ropeLen, 0.22, 0.182, 0.182, 0.045, 0x2b2f36);
    addColoredBox(THREE, logArr, 0, -ropeLen, -0.45, 0.145, 0.145, 0.04, 0xd9b359);
    // Hanging pull-rope with crimson/white shrine cord tassel
    addColoredBox(THREE, logArr, 0, -ropeLen - 0.28, 0.05, 0.036, 0.48, 0.036, 0xd8c39a);
    addColoredBox(THREE, logArr, 0, -ropeLen - 0.50, 0.05, 0.065, 0.09, 0.065, 0xc4372b);

    const logMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.78,
      metalness: 0.08
    });
    const shumokuMesh = new THREE.Mesh(buildMergedBoxGeometry(THREE, logArr), logMat);
    shumokuMesh.castShadow = true;
    shumokuPivot.add(shumokuMesh);
    belfryGroup.add(shumokuPivot);

    // --- C. Expanding Luminous Golden-Sakura Acoustic Ring Waves (Pool of 3) ---
    const waveGroup = new THREE.Group();
    waveGroup.name = 'BonshoAcousticWavePool';
    waveGroup.position.set(center[0], pivotY + strikeLocalY, center[2]);

    const waveShaderBase = {
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uProgress;
        uniform vec3 uGoldColor;
        uniform vec3 uSakuraColor;
        varying vec2 vUv;

        void main() {
          vec2 p = vUv * 2.0 - 1.0;
          float r = length(p);
          if (r > 1.0 || r < 0.55) discard;

          // Double concentric luminous resonance rings (outer gold + inner sakura harmonic)
          float outerRing = exp(-pow((r - 0.91) * 22.0, 2.0));
          float innerRing = exp(-pow((r - 0.74) * 18.0, 2.0)) * 0.75;
          float fade = pow(1.0 - clamp(uProgress, 0.0, 1.0), 1.65);

          vec3 col = uGoldColor * outerRing + uSakuraColor * innerRing;
          float alpha = (outerRing + innerRing) * fade * 0.85;
          gl_FragColor = vec4(col * alpha, alpha);
        }
      `
    };

    const waves = [];
    const wavePlaneGeo = new THREE.PlaneGeometry(2, 2);
    wavePlaneGeo.rotateX(-Math.PI * 0.5);

    for (let i = 0; i < 3; i++) {
      const mat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        uniforms: {
          uProgress: { value: 1.0 },
          uGoldColor: { value: setColorHexSRGB(THREE, new THREE.Color(), 0xffd678) },
          uSakuraColor: { value: setColorHexSRGB(THREE, new THREE.Color(), 0xff94be) }
        },
        vertexShader: waveShaderBase.vertexShader,
        fragmentShader: waveShaderBase.fragmentShader
      });
      const mesh = new THREE.Mesh(wavePlaneGeo, mat);
      mesh.visible = false;
      mesh.renderOrder = 6;
      waveGroup.add(mesh);
      waves.push({ mesh, mat, active: false, age: 0, duration: 3.6 });
    }

    let strikePhase = 'idle'; // 'idle' | 'pullback'
    let pullbackTimer = 0;
    let bellSwingTimer = 0;
    let bellSwingElapsed = 0;
    let recoilTimer = 0;
    let bellBoostTimer = 0;
    let nextWaveIdx = 0;

    function spawnAcousticWave() {
      const w = waves[nextWaveIdx];
      nextWaveIdx = (nextWaveIdx + 1) % waves.length;
      w.active = true;
      w.age = 0;
      w.mesh.visible = true;
      w.mesh.scale.set(0.6, 1, 0.6);
      w.mat.uniforms.uProgress.value = 0;
    }

    function ringBell() {
      strikePhase = 'pullback';
      pullbackTimer = 0;
    }

    function update(dt, elapsed) {
      // 1. Shumoku 0.28s pullback & forward strike into the bronze bell
      if (strikePhase === 'pullback') {
        pullbackTimer += dt;
        if (pullbackTimer < 0.21) {
          // Smooth pullback away from bell (+Z / positive X-axis pitch)
          const u = smoothstep01(pullbackTimer / 0.21);
          shumokuPivot.rotation.x = u * 0.44;
        } else if (pullbackTimer < 0.28) {
          // Crisp forward snap into the Tsuki-za brass lotus boss (-Z)
          const u = (pullbackTimer - 0.21) / 0.07;
          const strikeTargetAngle = -Math.asin(clamp((shumokuRestZ - 0.77) / Math.max(0.45, ropeLen), 0.05, 0.48));
          shumokuPivot.rotation.x = 0.44 + (strikeTargetAngle - 0.44) * (u * u);
        } else {
          // IMPACT! Bell resonates (4.5s), petal wind boosts (6.0s), acoustic wave expands!
          strikePhase = 'idle';
          bellSwingTimer = 4.5;
          bellSwingElapsed = 0;
          recoilTimer = 2.4;
          bellBoostTimer = 6.0;
          brassMat.emissiveIntensity = 1.35;
          spawnAcousticWave();
          if (callbacks && typeof callbacks.onBellStruck === 'function') {
            callbacks.onBellStruck();
          }
        }
      } else if (recoilTimer > 0) {
        recoilTimer = Math.max(0, recoilTimer - dt);
        const rt = 2.4 - recoilTimer;
        shumokuPivot.rotation.x = Math.exp(-rt * 2.4) * Math.sin(rt * 6.5 + 0.5) * 0.22;
      } else {
        // Gentle idle breeze sway on suspended striker beam
        shumokuPivot.rotation.x = Math.sin(elapsed * 1.1) * 0.012;
      }

      // 2. Bronze Bonshō 4.5s damped pendulum swing & metallic micro-resonance
      if (bellSwingTimer > 0) {
        bellSwingTimer = Math.max(0, bellSwingTimer - dt);
        bellSwingElapsed += dt;
        const t = bellSwingElapsed;
        const env = Math.exp(-t * 0.78) * smoothstep01(bellSwingTimer / 0.45);
        // Swing away in -Z direction (-rotation.x) on impact + subtle acoustic shimmer
        const swing = -Math.sin(t * 4.8) * 0.165 * env;
        const vib = Math.sin(t * 58.0) * 0.006 * Math.exp(-t * 3.5);
        bellPivot.rotation.x = swing + vib;
        brassMat.emissiveIntensity = Math.max(0, Math.exp(-t * 2.2) * 1.25);
      } else {
        bellPivot.rotation.x = Math.sin(elapsed * 0.85) * 0.004;
        brassMat.emissiveIntensity = 0;
      }

      if (bellBoostTimer > 0) {
        bellBoostTimer = Math.max(0, bellBoostTimer - dt);
      }

      // 3. Advance expanding golden-sakura acoustic ring waves
      for (let i = 0; i < waves.length; i++) {
        const w = waves[i];
        if (!w.active) continue;
        w.age += dt;
        const p = w.age / w.duration;
        if (p >= 1.0) {
          w.active = false;
          w.mesh.visible = false;
        } else {
          const radius = 0.65 + Math.pow(p, 0.78) * 66.0;
          w.mesh.scale.set(radius, 1, radius);
          w.mat.uniforms.uProgress.value = p;
        }
      }

      return bellBoostTimer > 0 ? smoothstep01(Math.min(1.0, bellBoostTimer / 1.5)) : 0.0;
    }

    return {
      belfryGroup,
      waveGroup,
      ringBell,
      update
    };
  }

  // ============================================================================
  // 4. FLOATING TŌRŌ NAGASHI RIVER PAPER LANTERNS (7 Ambient + 3 Wish Pool)
  // ============================================================================
  function createToroNagashiSystem(THREE, world, meta, spawnRippleFn) {
    const TOTAL_LANTERNS = 10;
    const AMBIENT_COUNT = 7;
    const vs = (world && world.voxelSize) || 0.22;
    const waterY = (meta && meta.waterWorldY) || 4.18;
    const GZ_START = -65.0;
    const GZ_END = 165.0;

    const lanternRoot = new THREE.Group();
    lanternRoot.name = 'ToroNagashiRiverLanterns';

    // Shared voxel wooden frame geometry (floating cedar base + 4 corner posts + top rim)
    const woodArr = { pos: [], nor: [], col: [], idx: [] };
    addColoredBox(THREE, woodArr, 0, 0.020, 0, 0.34, 0.040, 0.34, 0x6b442b);
    addColoredBox(THREE, woodArr, 0, 0.048, 0, 0.28, 0.024, 0.28, 0x4d2e1c);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        addColoredBox(THREE, woodArr, sx * 0.115, 0.20, sz * 0.115, 0.026, 0.28, 0.026, 0x3b2215);
      }
    }
    addColoredBox(THREE, woodArr, 0, 0.345, 0, 0.27, 0.026, 0.27, 0x3b2215);
    const woodGeo = buildMergedBoxGeometry(THREE, woodArr);
    const woodMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.80,
      metalness: 0.04
    });

    // Shared washi paper lantern shade geometry
    const shadeGeo = new THREE.BoxGeometry(0.215, 0.265, 0.215);
    shadeGeo.translate(0, 0.195, 0);

    // Soft additive water-reflection glow disc beneath each lantern
    const glowPlaneGeo = new THREE.PlaneGeometry(1.15, 1.15);
    glowPlaneGeo.rotateX(-Math.PI * 0.5);

    const glowShader = {
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        uniform float uIntensity;
        varying vec2 vUv;
        void main() {
          vec2 p = vUv * 2.0 - 1.0;
          float d2 = dot(p, p);
          if (d2 >= 1.0) discard;
          float falloff = pow(1.0 - d2, 2.4) * uIntensity;
          gl_FragColor = vec4(uColor * falloff, falloff);
        }
      `
    };

    const riverLanterns = [];
    let nextWishSlot = AMBIENT_COUNT;

    function computeRiverWorldX(gz, laneFrac) {
      const rCx = (meta && typeof meta.riverCenterX === 'function') ? meta.riverCenterX(gz) : 0;
      const rHw = (meta && typeof meta.riverHalfWidth === 'function') ? meta.riverHalfWidth(gz) : 14;
      const safeHw = Math.max(1.0, rHw - 2.2);
      return (rCx + clamp(laneFrac, -0.82, 0.82) * safeHw) * vs;
    }

    for (let i = 0; i < TOTAL_LANTERNS; i++) {
      const isWish = i >= AMBIENT_COUNT;
      const itemGroup = new THREE.Group();

      const woodMesh = new THREE.Mesh(woodGeo, woodMat);
      const paperMat = new THREE.MeshStandardMaterial({
        roughness: 0.38,
        metalness: 0.0
      });
      setColorHexSRGB(THREE, paperMat.color, isWish ? 0xffeef3 : 0xfff3dc);
      setColorHexSRGB(THREE, paperMat.emissive, isWish ? 0xff85ad : 0xff9d3b);
      paperMat.emissiveIntensity = isWish ? 1.55 : 1.05;

      const paperMesh = new THREE.Mesh(shadeGeo, paperMat);

      const haloMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uColor: { value: setColorHexSRGB(THREE, new THREE.Color(), isWish ? 0xff9ec0 : 0xffaa4c) },
          uIntensity: { value: 0.35 }
        },
        vertexShader: glowShader.vertexShader,
        fragmentShader: glowShader.fragmentShader
      });
      const haloMesh = new THREE.Mesh(glowPlaneGeo, haloMat);
      haloMesh.position.y = 0.012;
      haloMesh.renderOrder = 4;

      itemGroup.add(woodMesh, paperMesh, haloMesh);
      lanternRoot.add(itemGroup);

      const initGz = isWish
        ? 0
        : GZ_START + ((i + 0.4) / AMBIENT_COUNT) * (GZ_END - GZ_START);
      const initLane = (hash1(i * 61 + 7) - 0.5) * 1.15;
      const initWx = computeRiverWorldX(initGz, initLane);
      const initWz = initGz * vs;

      itemGroup.position.set(initWx, waterY, initWz);
      itemGroup.visible = !isWish;

      riverLanterns.push({
        group: itemGroup,
        mesh: itemGroup,
        paperMesh,
        paperMat,
        haloMat,
        position: itemGroup.position,
        x: initWx,
        y: waterY,
        z: initWz,
        gz: initGz,
        laneBase: initLane,
        speedGrid: 2.55 + hash1(i * 29 + 13) * 0.95,
        phase: hash1(i * 47 + 3) * 6.28,
        bloomAge: isWish ? 0 : 10.0,
        active: !isWish,
        isWish
      });
    }

    function releaseWishLantern(wx, wz) {
      const slot = nextWishSlot;
      nextWishSlot = AMBIENT_COUNT + ((nextWishSlot - AMBIENT_COUNT + 1) % (TOTAL_LANTERNS - AMBIENT_COUNT));

      const rawGz = (wz !== undefined && wz !== null) ? (wz / vs) : 0;
      const gz = clamp(rawGz, GZ_START + 2.0, GZ_END - 6.0);
      const rCx = ((meta && typeof meta.riverCenterX === 'function') ? meta.riverCenterX(gz) : 0) * vs;
      const rHw = Math.max(1.0, (((meta && typeof meta.riverHalfWidth === 'function') ? meta.riverHalfWidth(gz) : 14) - 2.2)) * vs;

      const targetWx = (wx !== undefined && wx !== null) ? clamp(wx, rCx - rHw, rCx + rHw) : rCx;
      const laneFrac = rHw > 0.01 ? clamp((targetWx - rCx) / rHw, -0.82, 0.82) : 0;
      const targetWz = gz * vs;

      const entry = riverLanterns[slot];
      entry.active = true;
      entry.gz = gz;
      entry.laneBase = laneFrac;
      entry.bloomAge = 0.0;
      entry.x = targetWx;
      entry.y = waterY;
      entry.z = targetWz;
      entry.group.position.set(targetWx, waterY, targetWz);
      entry.group.scale.set(0.05, 0.05, 0.05);
      entry.group.visible = true;

      if (spawnRippleFn) {
        spawnRippleFn(targetWx, targetWz, 1.15);
      }
      return entry;
    }

    function update(dt, elapsed, lanternBoost) {
      for (let i = 0; i < riverLanterns.length; i++) {
        const l = riverLanterns[i];
        if (!l.active) continue;

        l.gz += l.speedGrid * dt;
        if (l.gz > GZ_END) {
          l.gz = GZ_START + (l.gz - GZ_END);
          l.laneBase = (hash1(i * 89 + ((elapsed * 10) | 0)) - 0.5) * 1.15;
        }

        l.bloomAge += dt;
        const spawnScale = smoothstep01(l.bloomAge / 0.45);
        // Seamless scale fade at upstream entry (-65..-60) and downstream exit (160..165)
        const edgeFade = smoothstep01((l.gz - GZ_START) / 5.0) * smoothstep01((GZ_END - l.gz) / 5.0);
        const sc = Math.max(0.001, spawnScale * edgeFade * (l.isWish ? 1.12 : 1.0));

        const weave = l.laneBase + Math.sin(elapsed * 0.42 + l.phase) * 0.16;
        const wx = computeRiverWorldX(l.gz, weave);
        const wz = l.gz * vs;
        const bobY = waterY + Math.sin(elapsed * 2.1 + l.phase) * 0.016;

        l.x = wx;
        l.y = bobY;
        l.z = wz;
        l.group.position.set(wx, bobY, wz);
        l.group.scale.set(sc, sc, sc);
        l.group.rotation.y = elapsed * 0.18 + l.phase;
        l.group.rotation.z = Math.sin(elapsed * 1.9 + l.phase) * 0.045;
        l.group.rotation.x = Math.cos(elapsed * 1.6 + l.phase) * 0.040;

        const flicker = 0.93 + 0.07 * Math.sin(elapsed * 5.8 + l.phase * 2.3);
        const baseGlow = l.isWish ? 1.35 : 0.85;
        l.paperMat.emissiveIntensity = (baseGlow + lanternBoost * 1.85) * flicker;
        l.haloMat.uniforms.uIntensity.value = (0.22 + lanternBoost * 0.48) * flicker * edgeFade;
      }
    }

    return {
      group: lanternRoot,
      riverLanterns,
      releaseWishLantern,
      update
    };
  }

  // ============================================================================
  // 5. ANIMATED SHISHI-ODOSHI BAMBOO FOUNTAIN AT meta.tsukubai.pivot
  // ============================================================================
  function createShishiOdoshiSystem(THREE, world, meta, callbacks) {
    const pivotPos = (meta && meta.tsukubai && meta.tsukubai.pivot) || [-12.0, 5.4, 8.0];
    const basinPos = (meta && meta.tsukubai && meta.tsukubai.basin) || [pivotPos[0] + 0.42, pivotPos[1] - 0.35, pivotPos[2]];

    const root = new THREE.Group();
    root.name = 'ShishiOdoshiBambooFountain';
    root.position.set(pivotPos[0], pivotPos[1], pivotPos[2]);

    const dx = basinPos[0] - pivotPos[0];
    const dz = basinPos[2] - pivotPos[2];
    root.rotation.y = (dx * dx + dz * dz > 1e-5) ? Math.atan2(dx, dz) : 0; // +Z faces stone basin!

    // Determine ground drop beneath pivot so bamboo stand posts plant cleanly onto earth/stone
    let groundDrop = 0.46;
    if (world && typeof world.getTopSolidWorldY === 'function') {
      const gy = world.getTopSolidWorldY(pivotPos[0], pivotPos[2]);
      if (gy > 0.1 && pivotPos[1] - gy > 0.12 && pivotPos[1] - gy < 1.3) {
        groundDrop = pivotPos[1] - gy;
      }
    }

    // Static frame: bamboo support posts, twine lashing, knock stone, and upper feeder spout
    const standArr = { pos: [], nor: [], col: [], idx: [] };
    addColoredBox(THREE, standArr, -0.095, -groundDrop * 0.5 + 0.03, 0, 0.052, groundDrop + 0.08, 0.052, 0x5c7d41);
    addColoredBox(THREE, standArr, 0.095, -groundDrop * 0.5 + 0.03, 0, 0.052, groundDrop + 0.08, 0.052, 0x5c7d41);
    // Black hemp lashing + wooden fulcrum axle
    addColoredBox(THREE, standArr, -0.095, 0, 0, 0.062, 0.032, 0.062, 0x202226);
    addColoredBox(THREE, standArr, 0.095, 0, 0, 0.062, 0.032, 0.062, 0x202226);
    addColoredBox(THREE, standArr, 0, 0, 0, 0.24, 0.024, 0.024, 0x786240);
    // Dark river knock stone under rear tail (-Z)
    addColoredBox(THREE, standArr, 0, -groundDrop + 0.07, -0.24, 0.16, 0.14, 0.16, 0x525862);
    // Upper fixed bamboo water-feed spout (kakei) pouring into the front bevelled tip
    addColoredBox(THREE, standArr, -0.14, 0.12, 0.16, 0.055, groundDrop + 0.30, 0.055, 0x55753b);
    addColoredBox(THREE, standArr, -0.06, 0.28, 0.22, 0.22, 0.048, 0.048, 0x678a49);

    const bambooMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.64,
      metalness: 0.02
    });
    root.add(new THREE.Mesh(buildMergedBoxGeometry(THREE, standArr), bambooMat));

    // Rocking hollow bamboo arm (soe-take) pivoted at local (0, 0, 0)
    const armPivot = new THREE.Group();
    const armArr = { pos: [], nor: [], col: [], idx: [] };
    // Rear counterweighted bamboo section (-0.28 .. +0.16)
    addColoredBox(THREE, armArr, 0, 0, -0.06, 0.088, 0.088, 0.44, 0x6c914c);
    // Darker bamboo growth nodes
    addColoredBox(THREE, armArr, 0, 0, -0.18, 0.096, 0.096, 0.026, 0x4d6b34);
    addColoredBox(THREE, armArr, 0, 0, 0.06, 0.096, 0.096, 0.026, 0x4d6b34);
    // Beveled open front mouth facing +Z (lower lip extends further than upper lip!)
    addColoredBox(THREE, armArr, 0, -0.022, 0.24, 0.086, 0.042, 0.18, 0x6c914c);
    addColoredBox(THREE, armArr, -0.032, 0.012, 0.21, 0.022, 0.044, 0.11, 0x6c914c);
    addColoredBox(THREE, armArr, 0.032, 0.012, 0.21, 0.022, 0.044, 0.11, 0x6c914c);
    addColoredBox(THREE, armArr, 0, -0.002, 0.23, 0.048, 0.022, 0.13, 0xc8dca8);

    armPivot.add(new THREE.Mesh(buildMergedBoxGeometry(THREE, armArr), bambooMat));
    root.add(armPivot);

    // Continuous sparkling trickle stream from feeder spout + splash droplets into stone basin
    const waterMat = new THREE.MeshStandardMaterial({
      transparent: true,
      opacity: 0.76,
      roughness: 0.15,
      metalness: 0.05
    });
    setColorHexSRGB(THREE, waterMat.color, 0xbef4ff);

    const trickleMesh = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.24, 0.024), waterMat);
    trickleMesh.position.set(0.01, 0.15, 0.22);
    root.add(trickleMesh);

    const pourDropMesh = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.26, 0.042), waterMat);
    pourDropMesh.visible = false;
    root.add(pourDropMesh);

    const CYCLE_DURATION = 7.2;
    let cycleTimer = 1.8;
    let knockedThisCycle = false;

    function update(dt, elapsed) {
      cycleTimer += dt;
      if (cycleTimer >= CYCLE_DURATION) {
        cycleTimer -= CYCLE_DURATION;
        knockedThisCycle = false;
      }

      const t = cycleTimer;
      let pitch;
      // Note: around local X axis, positive rotation.x tips +Z DOWN toward the basin; negative tilts +Z UP!
      if (t < 5.15) {
        // Phase 1: Filling with trickle water; slowly creeping toward balance point
        const fillFrac = t / 5.15;
        pitch = -0.36 + Math.pow(fillFrac, 2.8) * 0.26;
        pourDropMesh.visible = false;
      } else if (t < 5.95) {
        // Phase 2: Tipping forward & pouring water into the stone tsukubai basin
        const u = smoothstep01((t - 5.15) / 0.80);
        pitch = -0.10 + u * 0.62;
        pourDropMesh.visible = u > 0.25;
        const dropFall = (u - 0.25) / 0.75;
        pourDropMesh.position.set(0, -0.06 - dropFall * 0.28, 0.33 + dropFall * 0.08);
        pourDropMesh.scale.set(1, 0.6 + Math.sin(dropFall * Math.PI) * 0.8, 1);
      } else if (t < 6.28) {
        // Phase 3: Brisk snap-back toward the rear knock stone
        pourDropMesh.visible = false;
        const u = (t - 5.95) / 0.33;
        pitch = 0.52 + (-0.36 - 0.52) * (u * u);
      } else {
        // Phase 4: Stone knock at t = 6.28s + crisp damped rebound!
        pourDropMesh.visible = false;
        if (!knockedThisCycle) {
          knockedThisCycle = true;
          if (callbacks && typeof callbacks.onBambooKnock === 'function') {
            callbacks.onBambooKnock();
          }
        }
        const bt = t - 6.28;
        pitch = -0.36 + Math.abs(Math.sin(bt * 16.0)) * Math.exp(-bt * 5.5) * 0.085;
      }

      armPivot.rotation.x = pitch;
      const tricklePulse = 0.85 + 0.15 * Math.sin(elapsed * 14.0);
      trickleMesh.scale.set(tricklePulse, 1.0, tricklePulse);
    }

    return { group: root, update };
  }

  // ============================================================================
  // 6. RISING 3D WATERFALL MIST VOXELS (90 Puffs at waterfall.base & waterfall.mid)
  // ============================================================================
  function createWaterfallMistSystem(THREE, meta, spawnRippleFn) {
    const PUFF_COUNT = 90;
    const basePos = (meta && meta.waterfall && meta.waterfall.base) || [20.0, 4.3, -28.0];
    const midPos = (meta && meta.waterfall && meta.waterfall.mid) || [20.5, 8.8, -30.5];

    const puffGeo = new THREE.BoxGeometry(1, 1, 1);
    const puffMat = new THREE.MeshStandardMaterial({
      roughness: 0.92,
      metalness: 0.0,
      transparent: true,
      opacity: 0.34,
      depthWrite: false
    });
    setColorHexSRGB(THREE, puffMat.color, 0xeef9ff);
    setColorHexSRGB(THREE, puffMat.emissive, 0xcbeeff);
    puffMat.emissiveIntensity = 0.14;

    const inst = new THREE.InstancedMesh(puffGeo, puffMat, PUFF_COUNT);
    inst.name = 'WaterfallMistVoxels';
    inst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    inst.castShadow = false;
    inst.receiveShadow = false;
    inst.renderOrder = 3;

    const puffs = [];
    const dummy = new THREE.Object3D();

    for (let i = 0; i < PUFF_COUNT; i++) {
      const isMid = i >= 62; // 62 puffs at plunge base + 28 puffs at cascade mid-ledge
      const src = isMid ? midPos : basePos;
      const spread = isMid ? 2.1 : 3.2;
      puffs.push({
        isMid,
        ox: src[0] + (hash1(i * 19 + 3) - 0.5) * spread,
        oy: src[1] + (hash1(i * 23 + 7) - 0.3) * 0.6,
        oz: src[2] + (hash1(i * 31 + 11) - 0.5) * spread,
        vx: (hash1(i * 37 + 5) - 0.5) * 0.55,
        vy: (isMid ? 0.75 : 0.95) + hash1(i * 41 + 9) * 0.75,
        vz: 0.25 + hash1(i * 43 + 13) * 0.65,
        age: hash1(i * 53),
        life: 1.8 + hash1(i * 59) * 1.6,
        maxScale: (isMid ? 0.42 : 0.58) + hash1(i * 67) * 0.52,
        rotSpd: (hash1(i * 71) - 0.5) * 1.4,
        seed: i * 0.73
      });
    }

    let plungeRippleTimer = 0;

    function update(dt, elapsed, nightFactor) {
      puffMat.opacity = 0.34 * (1.0 - nightFactor * 0.38);

      plungeRippleTimer -= dt;
      if (plungeRippleTimer <= 0 && spawnRippleFn) {
        plungeRippleTimer = 0.45 + (Math.sin(elapsed * 3.7) * 0.5 + 0.5) * 0.35;
        const rx = basePos[0] + Math.sin(elapsed * 4.3) * 1.6;
        const rz = basePos[2] + 0.8 + Math.cos(elapsed * 3.1) * 1.4;
        spawnRippleFn(rx, rz, 0.85);
      }

      for (let i = 0; i < PUFF_COUNT; i++) {
        const p = puffs[i];
        p.age += dt / p.life;
        if (p.age >= 1.0) {
          p.age -= 1.0;
        }
        const u = p.age;
        const env = Math.sin(u * Math.PI);
        const sc = Math.max(0.001, p.maxScale * (0.35 + u * 0.95) * env);

        const x = p.ox + p.vx * (u * p.life) + Math.sin(elapsed * 1.5 + p.seed) * 0.22;
        const y = p.oy + p.vy * (u * p.life);
        const z = p.oz + p.vz * (u * p.life);

        dummy.position.set(x, y, z);
        const ang = elapsed * p.rotSpd + p.seed;
        dummy.rotation.set(ang * 0.6, ang, ang * 0.4);
        dummy.scale.set(sc, sc * 0.86, sc);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
      }
      inst.instanceMatrix.needsUpdate = true;
    }

    return { mesh: inst, update };
  }

  // ============================================================================
  // 7. 8 VOLUMETRIC SUNBEAM GOD-RAY SHAFTS (AdditiveBlending Fresnel Shader)
  // ============================================================================
  function createSunbeamsSystem(THREE, meta, sharedUniforms) {
    const SHAFT_COUNT = 8;
    const sunGroup = new THREE.Group();
    sunGroup.name = 'VolumetricSunbeamShafts';

    const waterY = (meta && meta.waterWorldY) || 4.18;
    const bellCenter = (meta && meta.bellTower && meta.bellTower.center) || [14, 7, -18];
    const wfBase = (meta && meta.waterfall && meta.waterfall.base) || [20, 5, -26];
    const tsuPos = (meta && meta.tsukubai && meta.tsukubai.basin) || [-12, 5, 8];

    // 8 scenic clearings across the Sakura Valley
    const anchors = [
      { x: 2.5,  y: waterY + 0.5, z: 2.0,   rTop: 2.4, rBot: 4.6, len: 34.0 },
      { x: -3.5, y: waterY + 0.8, z: 12.5,  rTop: 1.9, rBot: 3.8, len: 32.0 },
      { x: bellCenter[0] - 2.5, y: waterY + 1.5, z: bellCenter[2] + 3.0, rTop: 1.8, rBot: 3.5, len: 30.0 },
      { x: wfBase[0] - 3.0, y: waterY + 1.0, z: wfBase[2] + 4.5, rTop: 2.1, rBot: 4.2, len: 34.0 },
      { x: tsuPos[0] + 2.0, y: waterY + 0.8, z: tsuPos[2] - 1.5, rTop: 1.7, rBot: 3.3, len: 29.0 },
      { x: -11.0, y: waterY + 0.4, z: 23.0, rTop: 2.2, rBot: 4.3, len: 33.0 },
      { x: -18.0, y: waterY + 1.2, z: -10.0, rTop: 2.0, rBot: 3.9, len: 31.0 },
      { x: 16.5,  y: waterY + 1.0, z: 11.0, rTop: 1.9, rBot: 3.7, len: 31.0 }
    ];

    const uColorObj = setColorHexSRGB(THREE, new THREE.Color(), 0xffe4ad);
    const uOpacityUniform = { value: 0.24 };
    const uColorUniform = { value: uColorObj };

    const baseShader = {
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vWorldPos;
        varying vec3 vWorldNormal;
        varying float vAzimuth;

        void main() {
          vUv = uv;
          vAzimuth = atan(position.x, position.z);
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vWorldNormal = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uOpacity;
        uniform vec3 uColor;
        uniform float uPhase;

        varying vec2 vUv;
        varying vec3 vWorldPos;
        varying vec3 vWorldNormal;
        varying float vAzimuth;

        void main() {
          vec3 viewDir = normalize(cameraPosition - vWorldPos);
          // Smooth Fresnel rim attenuation so cylinder edges vanish seamlessly
          float fresnel = pow(abs(dot(normalize(vWorldNormal), viewDir)), 2.25);

          // Soft fade at both sky origin (vUv.y -> 1) and valley floor touchpoint (vUv.y -> 0)
          float endFade = smoothstep(0.0, 0.26, vUv.y) * smoothstep(1.0, 0.42, vUv.y);

          // Prevent camera clipping harshness when walking straight through a god-ray
          float camDist = length(cameraPosition - vWorldPos);
          float nearFade = smoothstep(1.2, 5.8, camDist);

          // Delicate overhead sakura-branch dapple streaks
          float dapple = 0.76 + 0.24 * sin(vAzimuth * 5.0 + uTime * 0.28 + uPhase);

          float alpha = fresnel * endFade * nearFade * dapple * uOpacity;
          gl_FragColor = vec4(uColor * alpha, alpha);
        }
      `
    };

    const shafts = [];
    for (let i = 0; i < SHAFT_COUNT; i++) {
      const a = anchors[i];
      // Open-ended frustum anchored near bottom so local y=0 sits near ground clearing and +Y points to sun!
      const geom = new THREE.CylinderGeometry(a.rTop, a.rBot, a.len, 20, 1, true);
      geom.translate(0, a.len * 0.42, 0);

      const mat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        uniforms: {
          uTime: (sharedUniforms && sharedUniforms.uTime) || { value: 0 },
          uOpacity: uOpacityUniform,
          uColor: uColorUniform,
          uPhase: { value: i * 1.37 }
        },
        vertexShader: baseShader.vertexShader,
        fragmentShader: baseShader.fragmentShader
      });

      const mesh = new THREE.Mesh(geom, mat);
      mesh.position.set(a.x, a.y, a.z);
      mesh.renderOrder = 5;
      mesh.frustumCulled = false;
      sunGroup.add(mesh);
      shafts.push(mesh);
    }

    const upVec = new THREE.Vector3(0, 1, 0);
    const sunVec = new THREE.Vector3(0.45, 0.75, 0.35).normalize();
    const targetQuat = new THREE.Quaternion();

    function update(state) {
      const st = state || {};
      const reqOpacity = st.sunbeamOpacity !== undefined ? st.sunbeamOpacity : 0.24;

      if (st.sunbeamColor !== undefined && st.sunbeamColor !== null) {
        if (st.sunbeamColor.isColor) {
          uColorObj.copy(st.sunbeamColor);
        } else if (typeof st.sunbeamColor === 'number') {
          setColorHexSRGB(THREE, uColorObj, st.sunbeamColor);
        } else if (Array.isArray(st.sunbeamColor)) {
          uColorObj.setRGB(st.sunbeamColor[0], st.sunbeamColor[1], st.sunbeamColor[2]);
        } else if (typeof st.sunbeamColor === 'string') {
          uColorObj.set(st.sunbeamColor);
        }
      }

      let sunHorizonFade = 1.0;
      if (sharedUniforms && sharedUniforms.uSunDir && sharedUniforms.uSunDir.value) {
        sunVec.copy(sharedUniforms.uSunDir.value);
        sunHorizonFade = smoothstep01((sunVec.y - 0.03) / 0.16);
        // Clamp minimum elevation angle so shafts never flip upside-down below horizon
        if (sunVec.y < 0.12) sunVec.y = 0.12;
        sunVec.normalize();
      }

      const finalOpacity = clamp(reqOpacity * sunHorizonFade, 0, 1);
      if (finalOpacity <= 0.002) {
        sunGroup.visible = false;
        return;
      }

      sunGroup.visible = true;
      uOpacityUniform.value = finalOpacity * 0.42;
      targetQuat.setFromUnitVectors(upVec, sunVec);
      for (let i = 0; i < shafts.length; i++) {
        shafts[i].quaternion.copy(targetQuat);
      }
    }

    return { group: sunGroup, update };
  }

  // ============================================================================
  // 8. INTERACTIVE VOXEL WATER RIPPLES (spawnRipple(wx, wz, scale))
  // ============================================================================
  function createWaterRipplesSystem(THREE, meta, sharedUniforms) {
    const MAX_RIPPLES = 36;
    const waterY = (meta && meta.waterWorldY) || 4.18;

    const planeGeo = new THREE.PlaneGeometry(1.6, 1.6);
    planeGeo.rotateX(-Math.PI * 0.5);

    const progressAttr = new THREE.InstancedBufferAttribute(new Float32Array(MAX_RIPPLES), 1);
    progressAttr.setUsage(THREE.DynamicDrawUsage);
    planeGeo.setAttribute('aProgress', progressAttr);

    const rippleMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uNightFactor: (sharedUniforms && sharedUniforms.uNightFactor) || { value: 0 },
        uDayColor: { value: setColorHexSRGB(THREE, new THREE.Color(), 0xdff9ff) },
        uNightColor: { value: setColorHexSRGB(THREE, new THREE.Color(), 0x9ad4ff) }
      },
      vertexShader: `
        attribute float aProgress;
        varying vec2 vUv;
        varying float vProg;
        void main() {
          vUv = uv;
          vProg = aProgress;
          vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uNightFactor;
        uniform vec3 uDayColor;
        uniform vec3 uNightColor;
        varying vec2 vUv;
        varying float vProg;

        void main() {
          if (vProg >= 0.999) discard;
          // Crisp voxel-quantized pixel coordinates for authentic voxel water rings!
          vec2 qUv = (floor(vUv * 22.0) + 0.5) / 22.0;
          vec2 p = qUv * 2.0 - 1.0;
          float r = length(p);
          if (r > 1.0) discard;

          float rOuter = 0.20 + vProg * 0.76;
          float rInner = max(0.05, rOuter - 0.24);
          float ring1 = smoothstep(0.11, 0.02, abs(r - rOuter));
          float ring2 = smoothstep(0.09, 0.02, abs(r - rInner)) * 0.55;

          float fade = pow(1.0 - vProg, 1.35);
          float alpha = (ring1 + ring2) * fade * 0.62;
          if (alpha < 0.01) discard;

          vec3 col = mix(uDayColor, uNightColor, clamp(uNightFactor, 0.0, 1.0));
          gl_FragColor = vec4(col, alpha);
        }
      `
    });

    const inst = new THREE.InstancedMesh(planeGeo, rippleMat, MAX_RIPPLES);
    inst.name = 'InteractiveVoxelWaterRipples';
    inst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    inst.frustumCulled = false;
    inst.renderOrder = 3;

    const slots = [];
    const dummy = new THREE.Object3D();
    for (let i = 0; i < MAX_RIPPLES; i++) {
      progressAttr.array[i] = 1.0;
      dummy.position.set(0, -50, 0);
      dummy.scale.set(0.001, 1, 0.001);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
      slots.push({ active: false, x: 0, z: 0, scale: 1.0, age: 1.0, duration: 1.5 });
    }

    let cursor = 0;

    function spawnRipple(wx, wz, scale) {
      const s = slots[cursor];
      const idx = cursor;
      cursor = (cursor + 1) % MAX_RIPPLES;

      s.active = true;
      s.x = wx || 0;
      s.z = wz || 0;
      s.scale = clamp(scale !== undefined ? scale : 1.0, 0.25, 3.5);
      s.age = 0.0;
      s.duration = 1.25 + s.scale * 0.45;

      progressAttr.array[idx] = 0.0;
      dummy.position.set(s.x, waterY + 0.018, s.z);
      dummy.scale.set(s.scale, 1.0, s.scale);
      dummy.updateMatrix();
      inst.setMatrixAt(idx, dummy.matrix);
      inst.instanceMatrix.needsUpdate = true;
      progressAttr.needsUpdate = true;
    }

    function update(dt) {
      let dirty = false;
      for (let i = 0; i < MAX_RIPPLES; i++) {
        const s = slots[i];
        if (!s.active) continue;
        dirty = true;
        s.age += dt / s.duration;
        if (s.age >= 1.0) {
          s.active = false;
          progressAttr.array[i] = 1.0;
          dummy.position.set(0, -50, 0);
          dummy.scale.set(0.001, 1, 0.001);
          dummy.updateMatrix();
          inst.setMatrixAt(i, dummy.matrix);
        } else {
          progressAttr.array[i] = s.age;
          const curScale = s.scale * (0.55 + s.age * 0.95);
          dummy.position.set(s.x, waterY + 0.018, s.z);
          dummy.scale.set(curScale, 1.0, curScale);
          dummy.updateMatrix();
          inst.setMatrixAt(i, dummy.matrix);
        }
      }
      if (dirty) {
        inst.instanceMatrix.needsUpdate = true;
        progressAttr.needsUpdate = true;
      }
    }

    return { mesh: inst, spawnRipple, update };
  }

  // ============================================================================
  // 9. 180 EVENING / YOZAKURA GOLDEN HOTARU FIREFLIES (state.fireflyAmount)
  // ============================================================================
  function createHotaruFirefliesSystem(THREE, world, meta) {
    const FIREFLY_COUNT = 180;
    const vs = (world && world.voxelSize) || 0.22;
    const waterY = (meta && meta.waterWorldY) || 4.18;

    // 2-tier glowing voxel geometry: bright tiny core + softer outer bioluminescent aura cube
    const ffArr = { pos: [], nor: [], col: [], idx: [] };
    addColoredBox(THREE, ffArr, 0, 0, 0, 0.042, 0.042, 0.042, 0xffffd4);
    addColoredBox(THREE, ffArr, 0, 0, 0, 0.115, 0.115, 0.115, 0x7ca62e);
    const ffGeo = buildMergedBoxGeometry(THREE, ffArr);

    const ffMat = new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const inst = new THREE.InstancedMesh(ffGeo, ffMat, FIREFLY_COUNT);
    inst.name = 'GoldenHotaruFireflies';
    inst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    inst.frustumCulled = false;
    inst.visible = false;
    inst.renderOrder = 5;

    const canopies = (meta && Array.isArray(meta.sakuraCanopies) && meta.sakuraCanopies.length > 0)
      ? meta.sakuraCanopies
      : [[0, 14, 0, 8]];
    const tsuBasin = (meta && meta.tsukubai && meta.tsukubai.basin) || [-12, waterY + 0.8, 8];

    const homeX = new Float32Array(FIREFLY_COUNT);
    const homeY = new Float32Array(FIREFLY_COUNT);
    const homeZ = new Float32Array(FIREFLY_COUNT);
    const phase = new Float32Array(FIREFLY_COUNT);
    const pulseSpd = new Float32Array(FIREFLY_COUNT);
    const wanderR = new Float32Array(FIREFLY_COUNT);

    const hotaruColors = [0xdfff6b, 0xffe469, 0xc8ff63, 0xfff08a];
    const tmpCol = new THREE.Color();

    for (let i = 0; i < FIREFLY_COUNT; i++) {
      let hx, hy, hz;
      if (i < 115 && meta && typeof meta.riverCenterX === 'function') {
        // Clustered along mossy riverbanks, reeds & bridges
        const gz = -145 + (i / 115) * 295 + (hash1(i * 17) - 0.5) * 8;
        const rCx = meta.riverCenterX(gz) * vs;
        const rHw = ((typeof meta.riverHalfWidth === 'function') ? meta.riverHalfWidth(gz) : 14) * vs;
        const bankSide = (i % 2 === 0) ? 1 : -1;
        hx = rCx + bankSide * (rHw * (0.68 + hash1(i * 23) * 0.65));
        hz = gz * vs;
        hy = waterY + 0.35 + hash1(i * 29) * 1.85;
      } else if (i < 135) {
        // Around the tsukubai bamboo garden
        const a = hash1(i * 31) * Math.PI * 2;
        const r = 0.8 + hash1(i * 37) * 4.5;
        hx = tsuBasin[0] + Math.cos(a) * r;
        hz = tsuBasin[2] + Math.sin(a) * r;
        hy = tsuBasin[1] + 0.25 + hash1(i * 41) * 1.6;
      } else {
        // Beneath sakura grove canopies across the valley
        const c = canopies[i % canopies.length];
        const a = hash1(i * 43) * Math.PI * 2;
        const r = Math.sqrt(hash1(i * 47)) * (c[3] || 4.5) * 1.05;
        hx = c[0] + Math.cos(a) * r;
        hz = c[2] + Math.sin(a) * r;
        hy = waterY + 0.75 + hash1(i * 53) * 2.4;
      }

      homeX[i] = clamp(hx, -37.5, 37.5);
      homeY[i] = hy;
      homeZ[i] = clamp(hz, -37.5, 37.5);
      phase[i] = hash1(i * 61 + 7) * Math.PI * 2;
      pulseSpd[i] = 1.25 + hash1(i * 67) * 1.15;
      wanderR[i] = 0.55 + hash1(i * 73) * 0.95;

      setColorHexSRGB(THREE, tmpCol, hotaruColors[i % hotaruColors.length]);
      inst.setColorAt(i, tmpCol);
    }
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;

    const dummy = new THREE.Object3D();

    function update(elapsed, fireflyAmount) {
      const amt = clamp(fireflyAmount, 0, 1);
      if (amt <= 0.005) {
        inst.visible = false;
        return;
      }

      inst.visible = true;
      ffMat.opacity = 0.95 * smoothstep01(amt * 1.25);

      for (let i = 0; i < FIREFLY_COUNT; i++) {
        // Stagger awakening as fireflyAmount increases from dusk into night
        const threshold = (i / FIREFLY_COUNT) * 0.55;
        const localVis = clamp((amt - threshold) / 0.35, 0, 1);
        if (localVis <= 0.001) {
          dummy.scale.set(0, 0, 0);
          dummy.updateMatrix();
          inst.setMatrixAt(i, dummy.matrix);
          continue;
        }

        const ph = phase[i];
        const wr = wanderR[i];
        const x = homeX[i] + Math.sin(elapsed * 0.58 + ph) * wr + Math.cos(elapsed * 1.15 + ph * 1.7) * 0.18;
        const y = homeY[i] + Math.sin(elapsed * 0.84 + ph * 1.3) * 0.38;
        const z = homeZ[i] + Math.cos(elapsed * 0.52 + ph * 0.9) * wr + Math.sin(elapsed * 1.05 + ph * 2.1) * 0.18;

        // Synchronous Genji-botaru slow rhythmic bioluminescent pulse
        const breath = 0.18 + 0.82 * Math.pow(0.5 + 0.5 * Math.sin(elapsed * pulseSpd[i] + ph), 2.8);
        const sc = localVis * (0.45 + breath * 0.95);

        dummy.position.set(x, y, z);
        dummy.rotation.set(elapsed * 0.7 + ph, elapsed * 0.9, 0);
        dummy.scale.set(sc, sc, sc);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
      }

      inst.instanceMatrix.needsUpdate = true;
    }

    return { mesh: inst, update };
  }

  // ============================================================================
  // MAIN FACTORY: createValleyLife
  // ============================================================================
  function createValleyLife(THREE, world, meta, sharedUniforms, callbacks) {
    const group = new THREE.Group();
    group.name = 'ValleyLifeEcosystemGroup';

    // Interactive Voxel Water Ripples (created first so Koi, Petals, Waterfall & Lanterns can trigger ripples!)
    const ripples = createWaterRipplesSystem(THREE, meta, sharedUniforms);
    group.add(ripples.mesh);

    // 1. 1,400 Tumbling 3D Voxel Sakura Petals
    const petals = createSakuraPetalsSystem(THREE, world, meta, ripples.spawnRipple);
    group.add(petals.mesh);

    // 2. 14 Articulated Multi-Voxel Koi Fish
    const koi = createKoiFishSystem(THREE, world, meta, ripples.spawnRipple);
    group.add(koi.group);

    // 3. Interactive Shrine Bronze Bonshō Temple Bell & Swinging Shumoku Beam
    const bonsho = createBonshoBellSystem(THREE, world, meta, callbacks);
    group.add(bonsho.belfryGroup, bonsho.waveGroup);

    // 4. Floating Tōrō Nagashi River Paper Lanterns (7 ambient + 3 wish pool)
    const lanterns = createToroNagashiSystem(THREE, world, meta, ripples.spawnRipple);
    group.add(lanterns.group);

    // 5. Animated Shishi-odoshi Bamboo Fountain
    const shishiOdoshi = createShishiOdoshiSystem(THREE, world, meta, callbacks);
    group.add(shishiOdoshi.group);

    // 6. Rising 3D Waterfall Mist Voxels (90 puffs)
    const waterfallMist = createWaterfallMistSystem(THREE, meta, ripples.spawnRipple);
    group.add(waterfallMist.mesh);

    // 7. 8 Volumetric Sunbeam God-Ray Shafts
    const sunbeams = createSunbeamsSystem(THREE, meta, sharedUniforms);
    group.add(sunbeams.group);

    // 8. 180 Evening / Yozakura Golden Hotaru Fireflies
    const fireflies = createHotaruFirefliesSystem(THREE, world, meta);
    group.add(fireflies.mesh);

    function update(dt, elapsed, state) {
      const stepDt = clamp(dt !== undefined ? dt : 0.016, 0.0, 0.1);
      const t = elapsed || 0;
      const st = state || {};

      const windStrength = st.windStrength !== undefined
        ? st.windStrength
        : ((sharedUniforms && sharedUniforms.uWindStrength && sharedUniforms.uWindStrength.value) || 1.0);
      const nightFactor = st.nightFactor !== undefined
        ? st.nightFactor
        : ((sharedUniforms && sharedUniforms.uNightFactor && sharedUniforms.uNightFactor.value) || 0.0);
      const lanternBoost = st.lanternBoost !== undefined
        ? st.lanternBoost
        : ((sharedUniforms && sharedUniforms.uLanternBoost && sharedUniforms.uLanternBoost.value) || 0.0);
      const fubukiActive = typeof st.sakuraFubuki === 'number'
        ? st.sakuraFubuki > 0.05
        : Boolean(st.sakuraFubuki);
      const fireflyAmount = st.fireflyAmount !== undefined
        ? st.fireflyAmount
        : nightFactor;

      const bellBoostFactor = bonsho.update(stepDt, t);
      petals.update(stepDt, t, windStrength, fubukiActive, bellBoostFactor, lanternBoost);
      koi.update(stepDt, t);
      lanterns.update(stepDt, t, lanternBoost);
      shishiOdoshi.update(stepDt, t);
      waterfallMist.update(stepDt, t, nightFactor);
      sunbeams.update(st);
      ripples.update(stepDt);
      fireflies.update(t, fireflyAmount);
    }

    return {
      group,
      ringBell: bonsho.ringBell,
      releaseWishLantern: lanterns.releaseWishLantern,
      spawnRipple: ripples.spawnRipple,
      riverLanterns: lanterns.riverLanterns,
      update
    };
  }

  window.SakuraLandscape.createValleyLife = createValleyLife;
})();
