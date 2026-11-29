(function () {
  'use strict';

  window.SakuraDiorama = window.SakuraDiorama || {};

  function buildDiorama(world) {
    const { MAT, noise } = window.SakuraDiorama;
    const { hash3, noise3, fbm3, shiftColor, lerpColor } = noise;

    // 240 x 196 x 240 ultra-fine micro-voxel grid (voxelSize = 0.058)
    const WATER_Y = 27;

    const PAL = {
      plinthDark: 0x1a1419,
      plinthMid: 0x2a2027,
      plinthTrim: 0x3b2d36,
      brass: 0xe6be62,
      brassDeep: 0xb88d38,

      slateDeep: 0x323846,
      slateMid: 0x444c5e,
      quartz: 0x9aa2ad,
      rockDark: 0x4c5362,
      rockMid: 0x677080,
      rockLight: 0x8791a0,
      ishigakiMortar: 0x3c414d,
      pebbleWarm: 0x7e7468,
      pebbleCool: 0x4f646e,

      soilDark: 0x472f25,
      soilWarm: 0x634334,
      soilLight: 0x7b5643,

      grassDeep: 0x2f5e2e,
      grassMid: 0x427539,
      grassBright: 0x588f44,
      mossDeep: 0x396b30,
      mossRich: 0x4f8639,
      mossBright: 0x6da349,

      azaleaBush: 0x356832,
      azaleaBloom1: 0xe63e6d,
      azaleaBloom2: 0xff6b8b,

      pineBark: 0x3c2a24,
      pineDeep: 0x1f4d2e,
      pineMid: 0x2d663c,
      pineLight: 0x417d4c,

      momijiDeep: 0x9e2128,
      momijiBright: 0xd4382c,
      momijiOrange: 0xe86435,

      zenSandA: 0xe8e3d8,
      zenSandB: 0xd0cabd,

      waterAbyss: 0x115366,
      waterDeep: 0x1b6f85,
      waterMid: 0x2e94a8,
      waterShallow: 0x56bcc9,
      waterFoam: 0xebfaff,

      lotusPad1: 0x3b7840,
      lotusPad2: 0x4e8f4d,
      lotusPink: 0xf78bb0,
      lotusWhite: 0xfff5f8,

      barkDeep: 0x26171c,
      barkMid: 0x39232b,
      barkLight: 0x4f333d,
      barkMoss: 0x4b7838,

      // Rich 6-tone Japanese Somei-Yoshino & Yaezakura blossom palette
      sakuraVelvet: 0xb02c5c,
      sakuraDeep: 0xd64879,
      sakuraRich: 0xf06e9b,
      sakuraMid: 0xff94b8,
      sakuraBlush: 0xffbcd4,
      sakuraPearl: 0xffe6f0,

      vermilion: 0xd63222,
      vermilionDeep: 0xa62115,
      lacquerBlack: 0x1e1b22,
      shimenawaStraw: 0xd6b46e,
      shideWhite: 0xfaf8f5,

      hinokiLight: 0xcca070,
      hinokiMid: 0xb38354,
      cedarDark: 0x4a3022,
      cedarDeep: 0x342016,
      plasterCream: 0xf2eadc,
      tatamiGreen: 0x9cab6b,
      tatamiBorder: 0x232825,

      kawaraDark: 0x262c3b,
      kawaraMid: 0x363e52,
      kawaraHighlight: 0x4e5870,

      washiWarm: 0xfff0c9,
      lanternGlow: 0xffbb54,

      stoneLantern: 0x8d939c,
      stoneLanternDark: 0x6b717b,

      bambooStalk: 0x52883d,
      bambooLight: 0x70a650,
      bambooNode: 0xa0c779,
      bambooLeaf1: 0x447a34,
      bambooLeaf2: 0x629c48,

      mosenRed: 0xbf1f2e
    };

    // Winding stream & central Koi Pond centerline
    function streamCenterX(z) {
      if (z < -36) {
        return 54 - (z + 58) * 0.76;
      }
      return 15.5 - z * 0.38 + Math.sin(z * 0.054) * 7.5;
    }

    function streamHalfWidth(z) {
      if (z < -38) return 7.2;
      const pondBell = Math.exp(-Math.pow((z + 2) / 26.0, 2)) * 14.2;
      const bridgePinch = Math.exp(-Math.pow((z - 25) / 9.0, 2)) * 3.8;
      return 9.8 + pondBell - bridgePinch + (z > 58 ? (z - 58) * 0.08 : 0);
    }

    // Rounded octagonal cutaway sanctuary footprint (-98..98)
    function insideIsland(x, z) {
      const ax = Math.abs(x);
      const az = Math.abs(z);
      if (ax > 98 || az > 98) return false;
      const cx = Math.max(0, ax - 78);
      const cz = Math.max(0, az - 78);
      return (cx * cx + cz * cz) <= 410;
    }

    const gridW = world.sizeX;
    const halfW = world.halfX;
    const surfaceY = new Int16Array(gridW * gridW);
    const sIdx = (x, z) => (z + halfW) * gridW + (x + halfW);
    const getTopY = (x, z) => {
      const rx = Math.max(-halfW, Math.min(halfW - 1, Math.round(x)));
      const rz = Math.max(-halfW, Math.min(halfW - 1, Math.round(z)));
      return surfaceY[sIdx(rx, rz)] || 30;
    };

    // =========================================================================
    // 1. STEPPED URUSHI GALLERY PLINTH, GEOLOGICAL CUTAWAY & TERRACED TERRAIN
    // =========================================================================
    for (let z = -100; z <= 100; z++) {
      for (let x = -100; x <= 100; x++) {
        if (!insideIsland(x, z)) continue;

        const ax = Math.abs(x), az = Math.abs(z);

        // Stepped kuro-urushi museum base plinth (y = 4..8)
        if (insideIsland(x * 1.03, z * 1.03)) {
          for (let py = 4; py <= 8; py++) {
            if (py <= 5 && !insideIsland(x * 1.05, z * 1.05)) continue;
            const isBrassTrim = (py === 8 && (!insideIsland((x + 1) * 1.03, z * 1.03) || !insideIsland((x - 1) * 1.03, z * 1.03) || !insideIsland(x * 1.03, (z + 1) * 1.03) || !insideIsland(x * 1.03, (z - 1) * 1.03)));
            const isFrontPlaque = (z >= 93 && Math.abs(x - 6) <= 13 && py >= 5 && py <= 7);
            let pCol = py === 8 ? PAL.plinthTrim : (py >= 6 ? PAL.plinthMid : PAL.plinthDark);
            let rough = 0.36, metal = 0.08;
            if (isBrassTrim || isFrontPlaque) {
              const innerPlaque = isFrontPlaque && Math.abs(x - 6) <= 11 && py === 6;
              pCol = innerPlaque ? ((x % 2 === 0) ? PAL.plinthDark : PAL.brass) : PAL.brass;
              rough = 0.24;
              metal = 0.85;
            }
            world.set(x, py, z, pCol, MAT.OPAQUE, rough, metal);
          }
        }

        // Base natural rolling garden elevation
        const n1 = fbm3(x * 0.022, 0, z * 0.022, 3);
        const n2 = noise3(x * 0.06, 3.1, z * 0.06);
        let h = 29.8 + (n1 - 0.5) * 5.0 + (n2 - 0.5) * 1.2;

        // Level 2: Slightly raised Shrine Approach Terrace on East/Front-Right (x > 34, z > 8)
        if (x > 30 && z > 4) {
          const sMask = Math.min(1, (x - 30) / 10) * Math.min(1, (z - 4) / 10);
          h += sMask * 3.4;
        }

        // Level 3: Crisp Ishigaki Castle-Stone Terrace in West / Back-Left (x <= -34, z <= 18)
        const inTeaTerrace = (x <= -34 && z <= 18);
        if (inTeaTerrace) {
          // Crisp plateau at y = 40..41
          h = Math.max(h, 40.4 + (n2 - 0.5) * 0.6);
        } else if (x <= -28 && z <= 24) {
          // Battered base slope hugging the ishigaki wall
          const dxWall = Math.max(0, x + 34);
          const dzWall = Math.max(0, z - 18);
          const dWall = Math.hypot(dxWall, dzWall);
          if (dWall < 5.0) {
            h = Math.max(h, 40.0 - dWall * 2.1);
          }
        }

        // Raised Central Sakura Sanctuary Knoll around (-6, -16)
        const dKnoll = Math.hypot(x + 6, z + 16);
        if (dKnoll < 34) {
          h += Math.pow(1 - dKnoll / 34, 1.55) * 7.5;
        }

        // Level 5: Towering Craggy Back-Right Mountain Cliff (x: 28..96, z: -96..-26)
        const cliffDist = Math.hypot((x - 66) * 0.80, (z + 66) * 0.80);
        if (cliffDist < 48) {
          const cf = Math.pow(1 - cliffDist / 48, 1.38);
          const crag = (fbm3(x * 0.075, 7.2, z * 0.075, 3) - 0.44) * 8.5 * cf;
          h += cf * 34.0 + crag;
        }

        // Upper mountain spring basin around (56, -59)
        const dSpring = Math.hypot(x - 56, z + 59);
        let isUpperSpring = false;
        if (dSpring < 11.0) {
          h = Math.min(h, 47.5 + Math.pow(dSpring / 11.0, 2) * 5.8);
          isUpperSpring = dSpring < 9.2;
        }

        // Middle waterfall plunge pool around (49, -45) at y = 39
        const dMidPool = Math.hypot(x - 49, z + 45);
        let isMidPool = false;
        if (dMidPool < 8.2) {
          h = Math.min(h, 36.2 + Math.pow(dMidPool / 8.2, 2) * 4.5);
          isMidPool = dMidPool < 6.8;
        }

        // Waterfall gorge chute from (55, -54) to (42, -30)
        if (z >= -55 && z <= -28) {
          const chuteX = 55 - (z + 55) * 0.50;
          const dChute = Math.abs(x - chuteX);
          if (dChute < 7.0) {
            const tChute = (z + 55) / 27;
            const targetY = 49 * (1 - tChute) + 22 * tChute;
            h = Math.min(h, targetY + Math.pow(dChute / 7.0, 2) * 7.5);
          }
        }

        // Carve Koi & Lotus Pond + Winding Stream
        let inStream = false;
        if (z >= -38) {
          const scx = streamCenterX(z);
          const shw = streamHalfWidth(z);
          const dStream = Math.abs(x - scx);
          if (dStream < shw + 6.5) {
            const bankT = Math.max(0, Math.min(1, dStream / (shw + 5.8)));
            const bedY = 17.5 + Math.pow(bankT, 1.85) * 13.5 + (n2 - 0.5) * 1.1;
            if (dStream < shw) {
              h = Math.min(h, bedY);
              inStream = h < WATER_Y;
            } else if (!inTeaTerrace) {
              h = h * bankT + Math.min(h, bedY) * (1 - bankT);
            }
          }
        }

        const topY = Math.max(14, Math.round(h));
        surfaceY[sIdx(x, z)] = topY;

        // Karesansui Raked Zen Gravel Courtyard zone (x: -88..-52, z: -12..14)
        const inZenGarden = (x >= -88 && x <= -52 && z >= -12 && z <= 14 && topY >= 39);

        // Ishigaki battered stone wall face check
        const onIshigakiFace = (!inTeaTerrace && x >= -38 && x <= -29 && z <= 22 && topY >= 31 && topY <= 40) ||
                               (!inTeaTerrace && z >= 15 && z <= 23 && x <= -30 && topY >= 31 && topY <= 40);

        // Fill geological strata & retaining walls from y = 9..topY
        for (let y = 9; y <= topY; y++) {
          let col;
          let rough = 0.88;
          const jitter = (hash3(x, y, z) - 0.5) * 0.045;

          if (y <= 17) {
            // Deep undulating basalt/slate cutaway bedrock + embedded pale quartz nodules
            const wave = Math.sin(x * 0.07 + z * 0.06) * 2.2;
            const qPick = hash3(x >> 1, y >> 1, z >> 1);
            if (qPick > 0.965 && y >= 11 && y <= 16) col = PAL.quartz;
            else col = (y + wave < 13.5) ? PAL.slateDeep : PAL.slateMid;
            rough = 0.80;
          } else if (onIshigakiFace && y >= 29) {
            // Fitted polygonal dry-stone Ishigaki castle wall blocks!
            const bx = Math.floor((x + (y % 3)) / 3);
            const by = Math.floor(y / 2);
            const bz = Math.floor((z + ((y + 1) % 3)) / 3);
            const isMortar = ((x + (by % 2)) % 3 === 0) || (y % 2 === 0 && hash3(bx, by, bz) > 0.35);
            if (isMortar && hash3(x, y, z) > 0.72) {
              col = PAL.mossDeep; // Crevice wall moss!
            } else if (isMortar) {
              col = PAL.ishigakiMortar;
            } else {
              const stonePick = hash3(bx * 7, by * 13, bz * 19);
              col = stonePick > 0.62 ? PAL.rockLight : (stonePick > 0.25 ? PAL.rockMid : PAL.rockDark);
            }
            rough = 0.82;
          } else if (y < topY - 3) {
            if (y > 35 || cliffDist < 43) {
              col = (hash3(x * 2, y, z * 2) > 0.45) ? PAL.rockMid : PAL.rockDark;
              rough = 0.85;
            } else {
              // Subterranean sakura root cross-sections peeking out at cutaway wall!
              const atCutaway = !insideIsland(x + 1, z) || !insideIsland(x - 1, z) || !insideIsland(x, z + 1) || !insideIsland(x, z - 1);
              if (atCutaway && y >= 22 && y <= 27 && hash3(x >> 1, y >> 1, z >> 1) > 0.90) {
                col = PAL.barkMid;
              } else {
                col = (y < 22) ? PAL.soilDark : PAL.soilWarm;
              }
              rough = 0.92;
            }
          } else if (y < topY) {
            col = (y > 37 && cliffDist < 42) ? PAL.rockMid : PAL.soilLight;
            rough = 0.90;
          } else {
            // Top surface material!
            if (inStream || topY < WATER_Y) {
              const pPick = hash3(x * 3, y, z * 3);
              col = pPick < 0.45 ? PAL.pebbleCool : (pPick < 0.8 ? PAL.pebbleWarm : PAL.rockDark);
              rough = 0.60;
            } else if (inZenGarden) {
              // Concentric Karesansui raked gravel rings around triad stones (-70, 1) & sinusoidal waves!
              const dTriad = Math.hypot(x + 70, z - 1);
              const pattern = dTriad < 13.5
                ? (Math.round(dTriad * 0.85) % 2 === 0)
                : (Math.round((z + Math.sin(x * 0.18) * 2.2) * 0.8) % 2 === 0);
              col = pattern ? PAL.zenSandA : PAL.zenSandB;
              rough = 0.90;
            } else if (topY >= 40 && cliffDist < 43 && !isUpperSpring && !isMidPool) {
              const mossChance = fbm3(x * 0.11, y * 0.11, z * 0.11, 2);
              col = mossChance > 0.48 ? PAL.mossRich : (mossChance > 0.34 ? PAL.rockLight : PAL.rockMid);
              rough = 0.84;
            } else {
              const mNoise = fbm3(x * 0.065, 2.5, z * 0.065, 3);
              if (mNoise < 0.32) col = PAL.grassDeep;
              else if (mNoise < 0.56) col = PAL.grassMid;
              else if (mNoise < 0.80) col = PAL.mossRich;
              else col = PAL.grassBright;
              rough = 0.86;
            }
          }

          world.set(x, y, z, shiftColor(col, jitter), MAT.OPAQUE, rough, 0);
        }

        // Fill Jade-Emerald Koi Pond & Stream Water up to WATER_Y = 27
        if (topY < WATER_Y && z >= -38) {
          for (let wy = topY + 1; wy <= WATER_Y; wy++) {
            const depthRatio = Math.min(1, (WATER_Y - topY) / 9.0);
            const wCol = depthRatio > 0.65
              ? lerpColor(PAL.waterDeep, PAL.waterAbyss, (depthRatio - 0.65) / 0.35)
              : lerpColor(PAL.waterShallow, PAL.waterDeep, depthRatio / 0.65);
            const atCutawayLip = !insideIsland(x, z + 1) || !insideIsland(x - 1, z) || !insideIsland(x + 1, z);
            const foam = atCutawayLip && wy === WATER_Y ? 0.78 : (depthRatio < 0.22 && wy === WATER_Y ? 0.24 : 0.0);
            world.set(x, wy, z, wCol, MAT.WATER, 0.10, foam);
          }

          // Front-left Cutaway Waterfall Spillway & Recessed Plinth Catch-Pool!
          if (!insideIsland(x, z + 1) && z > 88) {
            for (let wy = 9; wy <= WATER_Y; wy++) {
              const isFoam = wy <= 11 || wy === WATER_Y || hash3(x, wy, z) > 0.58;
              world.set(x, wy, z + 1, isFoam ? PAL.waterFoam : PAL.waterShallow, MAT.WATER, 0.12, isFoam ? 0.85 : 0.30);
            }
            // Recessed stone catch-basin at foot of cutaway waterfall (z + 1..z + 4, y = 8..10)
            for (let dz = 1; dz <= 4; dz++) {
              world.set(x, 8, z + dz, PAL.rockDark, MAT.OPAQUE, 0.75, 0);
              if (dz === 4) {
                world.set(x, 9, z + dz, PAL.rockMid, MAT.OPAQUE, 0.75, 0);
                world.set(x, 10, z + dz, PAL.rockLight, MAT.OPAQUE, 0.75, 0);
              } else {
                world.set(x, 9, z + dz, dz === 1 ? PAL.waterFoam : PAL.waterMid, MAT.WATER, 0.12, dz === 1 ? 0.85 : 0.25);
              }
            }
          }
        }

        if (isUpperSpring && topY < 51) {
          for (let wy = topY + 1; wy <= 51; wy++) {
            world.set(x, wy, z, PAL.waterMid, MAT.WATER, 0.10, 0.22);
          }
        }
        if (isMidPool && topY < 39) {
          for (let wy = topY + 1; wy <= 39; wy++) {
            world.set(x, wy, z, PAL.waterMid, MAT.WATER, 0.10, 0.35);
          }
        }
      }
    }

    // =========================================================================
    // 2. ISHIDAN STONE STAIRWAYS, ZEN WALL & KARESANSUI SANZEN STONES
    // =========================================================================
    // Broad Granite Stairway climbing the Ishigaki Wall up to Tea House Terrace (x: -37..-27, z: -22..-10)
    for (let step = 0; step <= 10; step++) {
      const sx = -27 - step;
      const sy = 30 + step;
      for (let sz = -21; sz <= -11; sz++) {
        world.fillBox(sx, 28, sz, sx, sy, sz, sz === -21 || sz === -11 ? PAL.rockDark : PAL.rockLight, MAT.OPAQUE, 0.76, 0);
      }
      // Stepped stone cheek-walls flanking the stairs
      for (const wallZ of [-22, -10]) {
        world.fillBox(sx, 28, wallZ, sx, sy + 2, wallZ, PAL.rockMid, MAT.OPAQUE, 0.80, 0);
      }
    }

    // Low Kawara-Coped Earthen Temple Wall (Tsukiji-bei) framing West edge of Zen Garden!
    for (let z = -14; z <= 15; z++) {
      const wx = -90;
      const gy = getTopY(wx, z);
      world.fillBox(wx, gy, z, wx + 1, gy + 5, z, (x, y) => y === gy + 1 ? PAL.rockDark : PAL.plasterCream, MAT.OPAQUE, 0.82, 0);
      // Mini kawara tile coping on top of garden wall
      world.fillBox(wx - 1, gy + 6, z, wx + 2, gy + 6, z, (z % 2 === 0) ? PAL.kawaraMid : PAL.kawaraDark, MAT.OPAQUE, 0.35, 0.15);
      world.set(wx, gy + 7, z, PAL.kawaraHighlight, MAT.OPAQUE, 0.34, 0.18);
    }
    // Timber & stone border curbing around Karesansui Zen sand
    for (let x = -89; x <= -51; x++) {
      for (const z of [-13, 15]) world.set(x, getTopY(x, z), z, PAL.rockDark, MAT.OPAQUE, 0.8, 0);
    }
    for (let z = -13; z <= 15; z++) {
      world.set(-51, getTopY(-51, z), z, PAL.rockDark, MAT.OPAQUE, 0.8, 0);
    }
    // Sanzen-seki (Buddhist Triad Zen Rocks) in raked gravel
    world.fillEllipsoid(-70, 43.5, 1, 4.2, 4.8, 3.6, (x, y, z) => y > 45 ? PAL.mossRich : (hash3(x, y, z) > 0.4 ? PAL.rockDark : PAL.rockMid), MAT.OPAQUE, 0.85, 0, 0.3);
    world.fillEllipsoid(-65, 42.0, 4, 2.8, 2.6, 2.5, PAL.rockMid, MAT.OPAQUE, 0.85, 0, 0.25);
    world.fillEllipsoid(-75, 41.8, -2, 2.6, 2.2, 2.8, PAL.rockDark, MAT.OPAQUE, 0.85, 0, 0.25);

    // =========================================================================
    // 3. TWO-STAGE WATERFALL, LOTUS PADS, KAMEJIMA TURTLE ISLAND & BOULDERS
    // =========================================================================
    // Upper cascade (55, 51, -55) -> Mid pool (49, 39, -45) -> Main Koi Pond (42, 27, -29)
    for (let step = 0; step <= 58; step++) {
      const t = step / 58;
      const wx = 55.0 - t * 12.5 + Math.sin(t * Math.PI * 2) * 0.9;
      const wz = -55.0 + t * 26.0;
      const dropCurve = t < 0.44
        ? 51.0 - Math.pow(t / 0.44, 1.65) * 12.0
        : 39.0 - Math.pow((t - 0.44) / 0.56, 1.55) * 12.0;
      const wy = Math.round(dropCurve);

      for (let dx = -3; dx <= 3; dx++) {
        for (let dz = -1; dz <= 1; dz++) {
          if (Math.abs(dx) === 3 && hash3(step, dx, dz) > 0.45) continue;
          const px = Math.round(wx + dx);
          const pz = Math.round(wz + dz);
          const foam = (Math.abs(dx) >= 2 || t > 0.86 || (t > 0.38 && t < 0.50)) ? 0.88 : 0.34;
          const c = foam > 0.62 ? PAL.waterFoam : PAL.waterShallow;
          world.set(px, wy, pz, c, MAT.WATER, 0.12, foam);
          if (t > 0.08 && t < 0.95) {
            world.set(px, wy - 1, pz, PAL.waterMid, MAT.WATER, 0.12, foam * 0.5);
          }
        }
      }
    }

    // Waterfall plunge foam ring
    for (let a = 0; a < 36; a++) {
      const ang = (a / 36) * Math.PI * 2;
      for (let r = 2.5; r <= 8.2; r += 1.1) {
        const fx = Math.round(42.5 + Math.cos(ang) * r);
        const fz = Math.round(-29.0 + Math.sin(ang) * r);
        if (world.getType(fx, WATER_Y, fz) === MAT.WATER) {
          world.set(fx, WATER_Y, fz, PAL.waterFoam, MAT.WATER, 0.16, r < 5.0 ? 0.92 : 0.48);
        }
      }
    }

    // Kamejima (Mossy Turtle Rock Island) at (-9, 27, 40) supporting Yukimi-dōrō!
    world.fillEllipsoid(-9, 28.2, 40, 7.2, 3.8, 7.2, (x, y, z) => {
      if (y >= 30) return shiftColor(PAL.mossRich, (hash3(x, y, z) - 0.5) * 0.06);
      return hash3(x, y, z) > 0.45 ? PAL.rockMid : PAL.rockDark;
    }, MAT.OPAQUE, 0.84, 0, 0.22);
    // Flat carved granite landing pad on top of Kamejima at y = 31
    world.fillEllipsoid(-9, 30.2, 40, 5.2, 1.6, 5.2, PAL.rockMid, MAT.OPAQUE, 0.80, 0, 0.06);

    // Scenic Mossy Boulders along gorge, banks & garden corners
    const boulders = [
      [44, 31, -38, 8.0, 6.8, 7.5, true],
      [60, 34, -36, 8.8, 7.5, 8.0, true],
      [35, 29, -22, 6.0, 4.5, 5.8, true],
      [2, 28, -9, 5.6, 3.8, 6.2, true],
      [33, 28, 7, 5.4, 3.6, 5.0, true],
      [74, 55, -70, 9.8, 9.2, 9.5, true],
      [46, 53, -72, 9.0, 8.0, 8.4, true],
      [-52, 32, 24, 6.2, 4.8, 5.6, true],
      [-44, 31, 19, 4.8, 3.8, 4.5, true]
    ];
    for (const [bx, by, bz, rx, ry, rz, mossy] of boulders) {
      world.fillEllipsoid(bx, by, bz, rx, ry, rz, (x, y, z) => {
        const isTop = y >= by + ry * 0.34;
        if (mossy && isTop && hash3(x, y, z) > 0.28) {
          return shiftColor(PAL.mossRich, (hash3(x, z, y) - 0.5) * 0.06);
        }
        const shade = hash3(x * 2, y * 2, z * 2);
        return shade > 0.6 ? PAL.rockLight : (shade > 0.25 ? PAL.rockMid : PAL.rockDark);
      }, MAT.OPAQUE, 0.84, 0, 0.30);
    }

    // Blooming Voxel Waterlily Pads (Hasu) floating in calm pond coves!
    const lilyPads = [
      [25, -8, 3.2, true], [29, -3, 2.6, false], [24, -14, 2.4, false],
      [4, 4, 3.0, true], [0, -1, 2.5, false], [21, 9, 2.8, true],
      [-2, 48, 2.9, true], [-7, 53, 2.4, false]
    ];
    for (const [lx, lz, lr, hasLotus] of lilyPads) {
      for (let dz = -Math.ceil(lr); dz <= Math.ceil(lr); dz++) {
        for (let dx = -Math.ceil(lr); dx <= Math.ceil(lr); dx++) {
          const d = Math.hypot(dx, dz);
          // Classic V-notch cutout in lily pad!
          const notch = (dx > 0 && Math.abs(dz) <= dx * 0.45);
          if (d <= lr && !notch && world.getType(lx + dx, WATER_Y, lz + dz) === MAT.WATER) {
            const pCol = d > lr - 0.8 ? PAL.lotusPad1 : PAL.lotusPad2;
            world.set(lx + dx, WATER_Y + 1, lz + dz, pCol, MAT.OPAQUE, 0.65, 0);
          }
        }
      }
      if (hasLotus && world.getType(lx, WATER_Y, lz) === MAT.WATER) {
        for (const [ox, oz] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
          world.set(lx + ox, WATER_Y + 2, lz + oz, PAL.lotusPink, MAT.BLOSSOM, 0.55, 0.1);
        }
        world.set(lx, WATER_Y + 2, lz, PAL.brass, MAT.OPAQUE, 0.5, 0);
        world.set(lx, WATER_Y + 3, lz, PAL.lotusWhite, MAT.BLOSSOM, 0.5, 0.15);
      }
    }

    // =========================================================================
    // 4. SANDŌ STONE PATHWAY, CLIPPED AZALEA TOPIARIES & EMA WISHING RACK
    // =========================================================================
    const steppingStones = [
      [62, 84, 4.4], [60, 75, 4.2], [58, 66, 4.4], [56, 56, 4.8],
      [53, 47, 4.4], [49, 39, 4.2], [43, 32, 4.2], [36, 26, 4.5],
      // West side of bridge (-8, 24) branching to Hanami Meadow & Ishidan Stairs
      [-9, 24, 4.5], [-17, 27, 4.0], [-25, 31, 4.2], [-33, 35, 4.2],
      // Branch toward Tea House Ishidan stone stairs (-26, -16)
      [-14, 16, 3.8], [-19, 8, 3.8], [-22, 0, 3.8], [-24, -8, 4.0], [-25, -16, 4.4]
    ];
    for (const [sx, sz, rad] of steppingStones) {
      for (let dz = -Math.ceil(rad); dz <= Math.ceil(rad); dz++) {
        for (let dx = -Math.ceil(rad); dx <= Math.ceil(rad); dx++) {
          const d = Math.hypot(dx * 0.94, dz * 1.06) + (noise3(sx + dx, 0, sz + dz) - 0.5) * 0.6;
          if (d <= rad) {
            const px = sx + dx, pz = sz + dz;
            if (!insideIsland(px, pz)) continue;
            const gy = getTopY(px, pz);
            if (gy >= WATER_Y) {
              const col = d > rad - 0.9 ? PAL.rockDark : PAL.rockLight;
              world.set(px, gy, pz, shiftColor(col, (hash3(px, gy, pz) - 0.5) * 0.04), MAT.OPAQUE, 0.68, 0);
            }
          }
        }
      }
    }

    // Clipped Japanese Satsuki Azalea Topiary Cushions (Karikomi) with spring blossoms!
    const azaleas = [
      [74, 66, 6.8, 4.2, 6.2, true], [79, 57, 5.4, 3.5, 5.2, false],
      [42, 72, 6.2, 3.8, 5.8, true], [76, 34, 6.5, 4.2, 6.0, true],
      [82, 24, 5.2, 3.4, 5.0, false], [-66, 48, 7.0, 4.4, 6.5, true],
      [-74, 39, 5.6, 3.6, 5.4, false], [-58, 72, 6.4, 4.0, 6.0, true],
      [-20, -28, 5.2, 3.4, 4.8, true], [26, -15, 5.0, 3.2, 4.8, false]
    ];
    for (const [ax, az, rx, ry, rz, blooming] of azaleas) {
      if (!insideIsland(ax, az)) continue;
      const ay = getTopY(ax, az) + ry * 0.6;
      world.fillEllipsoid(ax, ay, az, rx, ry, rz, (x, y, z) => {
        const hPick = hash3(x * 3, y * 5, z * 7);
        if (blooming && y >= ay && hPick > 0.84) {
          return hPick > 0.92 ? PAL.azaleaBloom2 : PAL.azaleaBloom1;
        }
        return shiftColor(PAL.azaleaBush, (hPick - 0.5) * 0.08);
      }, MAT.OPAQUE, 0.84, 0, 0.24);
    }

    // Traditional Wooden Ema-Kake (Shrine Wishing Plaque Board) beside Torii path (70, 46)
    (function buildEmaRack() {
      const ex = 70, ez = 46;
      const ey = getTopY(ex, ez) + 1;
      for (const dz of [-5, 5]) {
        world.fillBox(ex, ey, ez + dz, ex, ey + 11, ez + dz, PAL.cedarDark, MAT.OPAQUE, 0.72, 0);
      }
      // Small pitched shingle roof over Ema rack
      for (let dz = -7; dz <= 7; dz++) {
        for (let dx = -2; dx <= 2; dx++) {
          world.set(ex + dx, ey + 12 - Math.abs(dx), ez + dz, PAL.kawaraDark, MAT.OPAQUE, 0.36, 0.14);
        }
      }
      // 2 horizontal rails hung with tiny wooden Ema wishing plaques!
      for (const ry of [ey + 5, ey + 8]) {
        world.fillBox(ex, ry + 1, ez - 4, ex, ry + 1, ez + 4, PAL.cedarDark, MAT.OPAQUE, 0.7, 0);
        for (let pz = ez - 3; pz <= ez + 3; pz += 2) {
          world.fillBox(ex, ry - 1, pz, ex, ry, pz, PAL.hinokiLight, MAT.OPAQUE, 0.58, 0);
          world.set(ex - 1, ry, pz, (pz % 4 === 0) ? PAL.sakuraRich : PAL.vermilion, MAT.OPAQUE, 0.5, 0);
        }
      }
    })();

    // =========================================================================
    // 5. GRAND VERMILION MYŌJIN TORII WITH SACRED SHIMENAWA ROPE & SHIDE!
    // =========================================================================
    (function buildTorii() {
      const cx = 56, cz = 56;
      const baseY = getTopY(cx, cz);
      const leftX = cx - 12, rightX = cx + 12;
      const topPillarY = baseY + 38;

      for (const px of [leftX, rightX]) {
        // Carved octagonal granite lotus pedestal (Kamebara)
        world.fillBox(px - 3, baseY, cz - 3, px + 3, baseY + 2, cz + 3, (x, y, z) => {
          if (Math.abs(x - px) + Math.abs(z - cz) > 4) return null;
          return y === baseY + 2 ? PAL.rockMid : PAL.rockLight;
        }, MAT.OPAQUE, 0.76, 0);

        // Black Nemaki lower column sleeve (rounded 5x5 cross-section!)
        world.fillBox(px - 2, baseY + 3, cz - 2, px + 2, baseY + 10, cz + 2, (x, y, z) => {
          if (Math.abs(x - px) === 2 && Math.abs(z - cz) === 2) return null;
          return PAL.lacquerBlack;
        }, MAT.OPAQUE, 0.30, 0.12);

        // Sleek Vermilion Lacquer Hashira Pillar
        world.fillBox(px - 2, baseY + 11, cz - 2, px + 2, topPillarY, cz + 2, (x, y, z) => {
          if (Math.abs(x - px) === 2 && Math.abs(z - cz) === 2) return null;
          return shiftColor(PAL.vermilion, (hash3(x, y, z) - 0.5) * 0.02);
        }, MAT.OPAQUE, 0.24, 0.06);
      }

      // Nuki Lower Tie-Beam & Black Kusabi Joinery Wedges
      const nukiY = topPillarY - 8;
      world.fillBox(leftX - 8, nukiY, cz - 1, rightX + 8, nukiY + 2, cz + 1, PAL.vermilion, MAT.OPAQUE, 0.24, 0.06);
      for (const px of [leftX, rightX]) {
        world.fillBox(px - 3, nukiY + 1, cz - 1, px - 3, nukiY + 3, cz + 1, PAL.lacquerBlack, MAT.OPAQUE, 0.32, 0.1);
        world.fillBox(px + 3, nukiY + 1, cz - 1, px + 3, nukiY + 3, cz + 1, PAL.lacquerBlack, MAT.OPAQUE, 0.32, 0.1);
      }

      // Sacred Braided Shimenawa Straw Rope & White Zigzag Shide Paper Streamers!
      for (let x = leftX + 3; x <= rightX - 3; x++) {
        const sag = Math.round(Math.cos(((x - cx) / 10) * Math.PI * 0.5) * 1.6);
        const ropeY = nukiY - 2 - sag;
        const twist = (x % 2 === 0) ? PAL.shimenawaStraw : shiftColor(PAL.shimenawaStraw, -0.07);
        world.set(x, ropeY, cz + 1, twist, MAT.OPAQUE, 0.85, 0);
        world.set(x, ropeY + 1, cz + 1, twist, MAT.OPAQUE, 0.85, 0);
      }
      // 4 White Zigzag Shide Lightning Paper Streamers hanging from Shimenawa
      for (const sx of [cx - 6, cx - 2, cx + 2, cx + 6]) {
        const sy = nukiY - 4;
        world.set(sx, sy, cz + 1, PAL.shideWhite, MAT.OPAQUE, 0.65, 0);
        world.set(sx + 1, sy - 1, cz + 1, PAL.shideWhite, MAT.OPAQUE, 0.65, 0);
        world.set(sx, sy - 2, cz + 1, PAL.shideWhite, MAT.OPAQUE, 0.65, 0);
        world.set(sx + 1, sy - 3, cz + 1, PAL.shideWhite, MAT.OPAQUE, 0.65, 0);
      }

      // Framed Gakuzuka Shrine Calligraphy Plaque with Metallic Gold Seal
      world.fillBox(cx - 2, nukiY + 3, cz - 1, cx + 2, topPillarY, cz + 1, PAL.lacquerBlack, MAT.OPAQUE, 0.28, 0.14);
      for (let gy = nukiY + 4; gy <= topPillarY - 1; gy++) {
        world.set(cx, gy, cz + 2, (gy % 2 === 0) ? PAL.brass : PAL.brassDeep, MAT.OPAQUE, 0.20, 0.90);
        world.set(cx, gy, cz - 2, (gy % 2 === 0) ? PAL.brass : PAL.brassDeep, MAT.OPAQUE, 0.20, 0.90);
      }

      // Sweeping Upturned Shimagi & Kasagi Roof Lintel with Rafter Ends
      for (let x = leftX - 12; x <= rightX + 12; x++) {
        const normX = Math.abs(x - cx) / 24;
        const curveLift = Math.round(Math.pow(normX, 2.3) * 5.4);
        const sy = topPillarY + 1 + curveLift;

        if (Math.abs(x - cx) <= 22) {
          world.fillBox(x, sy, cz - 2, x, sy + 1, cz + 2, PAL.vermilionDeep, MAT.OPAQUE, 0.26, 0.06);
          if (x % 3 === 0) {
            world.set(x, sy, cz + 3, PAL.vermilion, MAT.OPAQUE, 0.26, 0.06);
            world.set(x, sy, cz - 3, PAL.vermilion, MAT.OPAQUE, 0.26, 0.06);
          }
        }
        world.fillBox(x, sy + 2, cz - 3, x, sy + 3, cz + 3, PAL.lacquerBlack, MAT.OPAQUE, 0.30, 0.14);
        world.fillBox(x, sy + 4, cz - 1, x, sy + 4, cz + 1, PAL.kawaraMid, MAT.OPAQUE, 0.32, 0.16);
      }
    })();

    // =========================================================================
    // 6. ARCHED VERMILION TAIKO-BASHI DRUM BRIDGE (Fine 44-Voxel Span!)
    // =========================================================================
    (function buildTaikoBridge() {
      // At z = 25, streamCenterX(25) = 13.3, streamHalfWidth(25) = 10.6 -> water spans x = 2.7..23.9
      const xStart = -6, xEnd = 33;
      const zMin = 20, zMax = 30;
      const span = xEnd - xStart;

      // Carved granite bridge abutments
      for (const ax of [xStart, xStart + 1, xEnd - 1, xEnd]) {
        for (let z = zMin - 1; z <= zMax + 1; z++) {
          const gy = getTopY(ax, z);
          world.fillBox(ax, gy, z, ax, 31, z, PAL.rockMid, MAT.OPAQUE, 0.80, 0);
        }
      }

      for (let x = xStart; x <= xEnd; x++) {
        const u = (x - xStart) / span;
        const archLift = Math.sin(u * Math.PI) * 10.5;
        const deckY = Math.round(30.6 + archLift);

        // Curved dark cedar structural arch ribs & crossbeams underneath
        for (const rz of [zMin + 1, (zMin + zMax) >> 1, zMax - 1]) {
          world.fillBox(x, deckY - 2, rz, x, deckY - 1, rz, PAL.cedarDark, MAT.OPAQUE, 0.74, 0);
        }

        // Cross-planked Hinoki cypress bridge deck with cleated treads
        for (let z = zMin + 1; z <= zMax - 1; z++) {
          const plankCol = (x % 3 === 0) ? PAL.hinokiMid : PAL.hinokiLight;
          world.set(x, deckY, z, shiftColor(plankCol, (hash3(x, deckY, z) - 0.5) * 0.03), MAT.OPAQUE, 0.58, 0);
        }

        // Multi-rail Vermilion Lacquer Kōran Balustrades
        const railY = deckY + 6;
        const midRailY = deckY + 3;
        for (const rz of [zMin, zMax]) {
          world.set(x, deckY, rz, PAL.vermilionDeep, MAT.OPAQUE, 0.28, 0.06);
          world.set(x, midRailY, rz, PAL.vermilion, MAT.OPAQUE, 0.26, 0.06);
          world.set(x, railY, rz, PAL.vermilion, MAT.OPAQUE, 0.24, 0.08);
          if (x % 3 === 0) {
            world.fillBox(x, deckY + 1, rz, x, railY - 1, rz, PAL.vermilionDeep, MAT.OPAQUE, 0.28, 0.06);
          }
        }

        // Sculpted Newel Posts + Gleaming Brass Gibōshi Onion Finials
        if (x === xStart + 1 || x === xStart + 10 || x === xStart + 19 || x === xStart + 29 || x === xEnd - 1) {
          for (const rz of [zMin, zMax]) {
            world.fillBox(x, deckY + 1, rz, x, railY + 1, rz, PAL.vermilion, MAT.OPAQUE, 0.24, 0.08);
            world.set(x, railY + 2, rz, PAL.brassDeep, MAT.OPAQUE, 0.22, 0.88);
            world.set(x, railY + 3, rz, PAL.brass, MAT.OPAQUE, 0.18, 0.92);
          }
        }
      }
    })();

    // =========================================================================
    // 7. INTRICATE CHASHITSU TEA PAVILION, KAKEMONO SCROLL & SLEEPING CALICO CAT!
    // =========================================================================
    (function buildTeaHouse() {
      const floorY = 45;
      const engawaY = 43;
      const rx0 = -84, rx1 = -46;
      const rz0 = -72, rz1 = -36;
      const ex0 = -88, ex1 = -38;
      const ez0 = -76, ez1 = -28;

      // Carved granite foundation plinth stones (Soseki) & cedar subfloor stilts
      for (let px = ex0 + 2; px <= ex1 - 2; px += 9) {
        for (let pz = ez0 + 2; pz <= ez1 - 2; pz += 9) {
          const gy = getTopY(px, pz);
          world.fillBox(px - 1, gy, pz - 1, px + 1, gy + 1, pz + 1, PAL.rockLight, MAT.OPAQUE, 0.78, 0);
          world.fillBox(px, gy + 2, pz, px, engawaY - 2, pz, PAL.cedarDeep, MAT.OPAQUE, 0.75, 0);
        }
      }

      // Cedar floor joists & polished Hinoki Engawa veranda planks
      for (let z = ez0; z <= ez1; z++) {
        for (let x = ex0; x <= ex1; x++) {
          world.set(x, engawaY - 1, z, PAL.cedarDeep, MAT.OPAQUE, 0.78, 0);
          const plank = (z % 2 === 0) ? PAL.hinokiLight : PAL.hinokiMid;
          world.set(x, engawaY, z, shiftColor(plank, (hash3(x, engawaY, z) - 0.5) * 0.03), MAT.OPAQUE, 0.52, 0);
        }
      }

      // Low wooden Kōran veranda balustrade along East & Front corners
      for (let z = ez0; z <= -52; z++) {
        world.set(ex1, engawaY + 3, z, PAL.cedarDark, MAT.OPAQUE, 0.62, 0);
        if (z % 4 === 0) world.fillBox(ex1, engawaY + 1, z, ex1, engawaY + 2, z, PAL.cedarDark, MAT.OPAQUE, 0.65, 0);
      }
      for (let x = ex0; x <= -68; x++) {
        world.set(x, engawaY + 3, ez1, PAL.cedarDark, MAT.OPAQUE, 0.62, 0);
        if (x % 4 === 0) world.fillBox(x, engawaY + 1, ez1, x, engawaY + 2, ez1, PAL.cedarDark, MAT.OPAQUE, 0.65, 0);
      }

      // Veranda wooden stairs & large flat Kutsu-nugi-ishi shoe stone
      for (let sx = -64; sx <= -53; sx++) {
        world.set(sx, engawaY - 1, ez1 + 1, PAL.hinokiMid, MAT.OPAQUE, 0.60, 0);
        world.set(sx, engawaY - 1, ez1 + 2, PAL.hinokiLight, MAT.OPAQUE, 0.60, 0);
        world.fillBox(sx, 41, ez1 + 3, sx, 41, ez1 + 5, PAL.rockLight, MAT.OPAQUE, 0.72, 0);
      }
      for (let sz = -48; sz <= -38; sz++) {
        world.set(ex1 + 1, engawaY - 1, sz, PAL.hinokiMid, MAT.OPAQUE, 0.60, 0);
        world.set(ex1 + 2, engawaY - 1, sz, PAL.hinokiLight, MAT.OPAQUE, 0.60, 0);
        world.fillBox(ex1 + 3, 41, sz, ex1 + 5, 41, sz, PAL.rockLight, MAT.OPAQUE, 0.72, 0);
      }

      // Cute Sleeping Calico Cat (Mike-neko) curled up on a crimson Zabuton on the sunlit veranda!
      const catX = -43, catZ = -32;
      world.fillBox(catX - 2, engawaY + 1, catZ - 2, catX + 2, engawaY + 1, catZ + 2, PAL.mosenRed, MAT.OPAQUE, 0.85, 0);
      world.fillBox(catX - 1, engawaY + 2, catZ - 1, catX + 1, engawaY + 2, catZ + 1, 0xfaf6f0, MAT.OPAQUE, 0.75, 0);
      world.set(catX - 1, engawaY + 2, catZ, 0xe07a38, MAT.OPAQUE, 0.75, 0); // Orange patch
      world.set(catX + 1, engawaY + 2, catZ - 1, 0x2a262b, MAT.OPAQUE, 0.75, 0); // Black patch
      world.set(catX + 1, engawaY + 3, catZ + 1, 0xfaf6f0, MAT.OPAQUE, 0.75, 0); // Tiny cat ear

      // Interior Woven Tatami Floor with Dark Brocade Heri Borders
      world.fillBox(rx0, floorY - 1, rz0, rx1, floorY - 1, rz1, PAL.cedarDeep, MAT.OPAQUE, 0.8, 0);
      for (let z = rz0; z <= rz1; z++) {
        for (let x = rx0; x <= rx1; x++) {
          const isBorder = ((x - rx0) % 12 === 0) || ((z - rz0) % 18 === 0);
          const tCol = isBorder ? PAL.tatamiBorder : shiftColor(PAL.tatamiGreen, ((x + z) % 2) * 0.02);
          world.set(x, floorY, z, tCol, MAT.OPAQUE, 0.82, 0);
        }
      }

      // Interior Chabudai Low Lacquer Table, Matcha Bowl, Iron Tetsubin Kettle & Hanami Dango!
      const tx = -62, tz = -52;
      world.fillBox(tx - 4, floorY + 3, tz - 4, tx + 4, floorY + 3, tz + 4, PAL.lacquerBlack, MAT.OPAQUE, 0.28, 0.12);
      for (const [lx, lz] of [[tx - 3, tz - 3], [tx + 3, tz - 3], [tx - 3, tz + 3], [tx + 3, tz + 3]]) {
        world.fillBox(lx, floorY + 1, lz, lx, floorY + 2, lz, PAL.lacquerBlack, MAT.OPAQUE, 0.35, 0.1);
      }
      // Crimson Zabuton floor cushions
      world.fillBox(tx - 2, floorY + 1, tz - 8, tx + 2, floorY + 1, tz - 6, PAL.mosenRed, MAT.OPAQUE, 0.85, 0);
      world.fillBox(tx - 8, floorY + 1, tz - 2, tx - 6, floorY + 1, tz + 2, PAL.mosenRed, MAT.OPAQUE, 0.85, 0);
      // Jade Matcha Chawan, Cast-Iron Kettle & Tri-color Dango Plate
      world.fillBox(tx - 2, floorY + 4, tz - 1, tx - 1, floorY + 4, tz, 0x458c6c, MAT.OPAQUE, 0.32, 0.1);
      world.fillBox(tx - 2, floorY + 4, tz + 2, tx - 1, floorY + 5, tz + 3, 0x2c2e36, MAT.OPAQUE, 0.45, 0.55);
      world.set(tx + 2, floorY + 4, tz - 1, PAL.sakuraRich, MAT.OPAQUE, 0.5, 0);
      world.set(tx + 2, floorY + 4, tz, 0xfaf7f2, MAT.OPAQUE, 0.5, 0);
      world.set(tx + 2, floorY + 4, tz + 1, 0x74b058, MAT.OPAQUE, 0.5, 0);

      // Warm Interior Washi Andon Lamp
      world.fillBox(rx0 + 4, floorY + 1, rz0 + 4, rx0 + 5, floorY + 1, rz0 + 5, PAL.cedarDark, MAT.OPAQUE, 0.6, 0);
      world.fillBox(rx0 + 4, floorY + 2, rz0 + 4, rx0 + 5, floorY + 6, rz0 + 5, PAL.lanternGlow, MAT.EMISSIVE, 0.38, 1.0);

      const wallTopY = floorY + 19;

      // Back & West Plaster Walls + Circular Marumado Window + Tokonoma Hanging Scroll (Kakemono)!
      for (let y = floorY + 1; y <= wallTopY; y++) {
        for (let x = rx0; x <= rx1; x++) {
          const dWin = Math.hypot(x + 56, y - (floorY + 10));
          if (dWin < 5.4) {
            const isLattice = (x === -56 || x === -54 || y === floorY + 10 || dWin > 4.6);
            world.set(x, y, rz0, isLattice ? PAL.cedarDark : PAL.washiWarm, isLattice ? MAT.OPAQUE : MAT.EMISSIVE, 0.48, isLattice ? 0 : 0.65);
          } else {
            world.set(x, y, rz0, PAL.plasterCream, MAT.OPAQUE, 0.85, 0);
          }
        }
        for (let z = rz0; z <= rz1; z++) {
          world.set(rx0, y, z, PAL.plasterCream, MAT.OPAQUE, 0.85, 0);
        }
      }

      // Tokonoma Hanging Scroll (Kakemono with ink Mount Fuji & sakura accent!) on back wall
      for (let sy = floorY + 5; sy <= floorY + 14; sy++) {
        for (let sx = -75; sx <= -71; sx++) {
          const isSilkMount = (sy === floorY + 5 || sy === floorY + 14);
          let sCol = 0xfaf6ee;
          if (isSilkMount) sCol = 0x3b4d5e;
          else if (sy === floorY + 8 && Math.abs(sx + 73) <= 1) sCol = 0x455870; // Mt Fuji ink peak
          else if (sy === floorY + 11 && sx === -72) sCol = PAL.sakuraRich;
          world.set(sx, sy, rz0 + 1, sCol, MAT.OPAQUE, 0.75, 0);
        }
      }

      // Front & East Glowing Washi Shōji Sliding Doors (wide open center bays!)
      for (let y = floorY + 1; y <= wallTopY - 1; y++) {
        if (y >= wallTopY - 3) {
          // Kumiko transom & plaster lintel
          for (let x = rx0; x <= rx1; x++) world.set(x, y, rz1, y === wallTopY - 3 ? PAL.cedarDark : PAL.plasterCream, MAT.OPAQUE, 0.8, 0);
          for (let z = rz0; z <= rz1; z++) world.set(rx1, y, z, y === wallTopY - 3 ? PAL.cedarDark : PAL.plasterCream, MAT.OPAQUE, 0.8, 0);
          continue;
        }
        for (let x = rx0 + 1; x <= rx1 - 1; x++) {
          if (x >= -67 && x <= -53) continue; // Wide open front doorway
          const isFrame = (y <= floorY + 2 || y === wallTopY - 4 || (x % 4 === 0) || (y % 4 === 0));
          world.set(x, y, rz1, isFrame ? PAL.hinokiMid : PAL.washiWarm, isFrame ? MAT.OPAQUE : MAT.EMISSIVE, 0.48, isFrame ? 0 : 0.72);
        }
        for (let z = rz0 + 1; z <= rz1 - 1; z++) {
          if (z >= -60 && z <= -45) continue; // Wide open East view toward Sakura Tree!
          const isFrame = (y <= floorY + 2 || y === wallTopY - 4 || (z % 4 === 0) || (y % 4 === 0));
          world.set(rx1, y, z, isFrame ? PAL.hinokiMid : PAL.washiWarm, isFrame ? MAT.OPAQUE : MAT.EMISSIVE, 0.48, isFrame ? 0 : 0.72);
        }
      }

      // Structural Cedar Pillars + Kumimono Eave Brackets
      const posts = [
        [rx0, rz0], [rx1, rz0], [rx0, rz1], [rx1, rz1],
        [-65, rz0], [-65, rz1], [rx0, -54], [rx1, -54],
        [ex1 - 1, ez0 + 1], [ex1 - 1, ez1 - 1], [ex0 + 1, ez1 - 1], [-58, ez1 - 1], [ex1 - 1, -52]
      ];
      for (const [px, pz] of posts) {
        world.fillBox(px, engawaY + 1, pz, px + 1, wallTopY, pz + 1, PAL.cedarDark, MAT.OPAQUE, 0.68, 0);
        // Stepped Kumimono wooden bracket capital at top of post
        world.fillBox(px - 1, wallTopY - 1, pz - 1, px + 2, wallTopY, pz + 2, PAL.cedarDeep, MAT.OPAQUE, 0.70, 0);
      }
      world.fillBox(ex0 + 1, wallTopY, ez1 - 1, ex1, wallTopY, ez1, PAL.cedarDark, MAT.OPAQUE, 0.68, 0);
      world.fillBox(ex1 - 1, wallTopY, ez0 + 1, ex1, wallTopY, ez1, PAL.cedarDark, MAT.OPAQUE, 0.68, 0);

      // Sweeping Irimoya Kawara Ceramic Roof (x: -94..-32, z: -82..-22)
      const roofX0 = -94, roofX1 = -32;
      const roofZ0 = -82, roofZ1 = -22;
      const rcx = (roofX0 + roofX1) * 0.5;
      const rcz = (roofZ0 + roofZ1) * 0.5;
      const halfSpanX = (roofX1 - roofX0) * 0.5;
      const halfSpanZ = (roofZ1 - roofZ0) * 0.5;

      for (let z = roofZ0; z <= roofZ1; z++) {
        for (let x = roofX0; x <= roofX1; x++) {
          const dx = Math.abs(x - rcx) / halfSpanX;
          const dz = Math.abs(z - rcz) / halfSpanZ;
          const slopeDist = Math.max(dx * 0.78, dz);
          const cornerFlare = Math.pow(dx * dz, 2.05) * 4.6;
          const heightCurve = Math.pow(1 - slopeDist, 1.30) * 18.5 + cornerFlare;
          const ry = Math.round(wallTopY + 1 + heightCurve);

          // Exposed cedar rafters underneath eaves
          world.set(x, ry - 1, z, ((x + z) % 3 === 0) ? PAL.cedarDark : PAL.cedarDeep, MAT.OPAQUE, 0.76, 0);

          // Ribbed Kawara ceramic roof tiles (丸瓦 & 平瓦 courses)
          const rib = ((x - roofX0) % 3 === 0);
          const tileCol = rib ? PAL.kawaraHighlight : (((x + z) % 2 === 0) ? PAL.kawaraMid : PAL.kawaraDark);
          world.set(x, ry, z, shiftColor(tileCol, (hash3(x, ry, z) - 0.5) * 0.02), MAT.OPAQUE, 0.28, 0.18);
          if (rib) {
            world.set(x, ry + 1, z, PAL.kawaraMid, MAT.OPAQUE, 0.28, 0.18);
          }

          // Crisp White Shikkui Gable Walls under upper ridge
          if (dz < 0.25 && dx < 0.58 && ry > wallTopY + 11) {
            for (let gy = wallTopY + 9; gy < ry - 1; gy++) {
              if (Math.abs(z - rcz) <= 3) {
                world.set(x, gy, z, PAL.plasterCream, MAT.OPAQUE, 0.82, 0);
              }
            }
          }
        }
      }

      // Ornamental Mune Roof Ridge & Onigawara Demon-Tile Finials
      const ridgeZ = Math.round(rcz);
      for (let x = Math.round(rcx - 18); x <= Math.round(rcx + 18); x++) {
        const isEnd = (Math.abs(x - rcx) >= 17);
        world.fillBox(x, wallTopY + 20, ridgeZ - 1, x, wallTopY + 21, ridgeZ + 1, PAL.kawaraHighlight, MAT.OPAQUE, 0.26, 0.22);
        if (isEnd) {
          world.fillBox(x, wallTopY + 22, ridgeZ - 1, x, wallTopY + 23, ridgeZ + 1, PAL.kawaraHighlight, MAT.OPAQUE, 0.24, 0.28);
          world.set(x, wallTopY + 23, ridgeZ, PAL.brass, MAT.OPAQUE, 0.22, 0.85);
        }
      }

      // Hanging Glowing Red-Trimmed Chōchin Paper Lantern on Front-East Eave Corner!
      const lx = ex1 - 1, lz = ez1 - 1;
      world.fillBox(lx, wallTopY - 3, lz, lx, wallTopY - 1, lz, PAL.cedarDeep, MAT.OPAQUE, 0.6, 0);
      world.fillBox(lx - 1, wallTopY - 4, lz - 1, lx + 1, wallTopY - 4, lz + 1, PAL.lacquerBlack, MAT.OPAQUE, 0.35, 0.12);
      world.fillBox(lx - 2, wallTopY - 9, lz - 2, lx + 2, wallTopY - 5, lz + 2, (x, y, z) => {
        if (Math.abs(x - lx) === 2 && Math.abs(z - lz) === 2) return null;
        return y === wallTopY - 7 ? 0xff944d : PAL.lanternGlow;
      }, MAT.EMISSIVE, 0.36, 1.0);
      world.fillBox(lx - 1, wallTopY - 10, lz - 1, lx + 1, wallTopY - 10, lz + 1, PAL.lacquerBlack, MAT.OPAQUE, 0.35, 0.12);
    })();

    // =========================================================================
    // 8. DETAILED STONE LANTERNS, 3 JIZŌ STATUES, TSUKUBAI & HANAMI PICNIC!
    // =========================================================================
    function buildYukimiLantern(cx, baseY, cz) {
      // 4 Curved Stone Legs
      for (const [dx, dz] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) {
        world.fillBox(cx + dx, baseY, cz + dz, cx + dx, baseY + 1, cz + dz, PAL.stoneLanternDark, MAT.OPAQUE, 0.84, 0);
        world.set(cx + Math.sign(dx), baseY + 2, cz + Math.sign(dz), PAL.stoneLantern, MAT.OPAQUE, 0.82, 0);
      }
      // Carved hexagonal Chūdai platform
      world.fillBox(cx - 2, baseY + 3, cz - 2, cx + 2, baseY + 3, cz + 2, (x, y, z) =>
        (Math.abs(x - cx) === 2 && Math.abs(z - cz) === 2) ? null : PAL.stoneLantern, MAT.OPAQUE, 0.8, 0);
      // Glowing Hibukuro firebox with carved lattice pillars
      world.fillBox(cx - 1, baseY + 4, cz - 1, cx + 1, baseY + 7, cz + 1, PAL.lanternGlow, MAT.EMISSIVE, 0.35, 1.0);
      for (const [dx, dz] of [[-2, -1], [2, -1], [-2, 1], [2, 1], [-1, -2], [1, -2], [-1, 2], [1, 2]]) {
        if (Math.abs(dx) + Math.abs(dz) === 3) {
          world.fillBox(cx + dx, baseY + 4, cz + dz, cx + dx, baseY + 7, cz + dz, PAL.stoneLanternDark, MAT.OPAQUE, 0.82, 0);
        }
      }
      // Wide Hexagonal Snow-Viewing Umbrella Roof (Kasa)
      for (let dz = -4; dz <= 4; dz++) {
        for (let dx = -4; dx <= 4; dx++) {
          const r = Math.hypot(dx, dz);
          if (r <= 4.3) {
            const roofLift = r < 2.2 ? 9 : 8;
            world.set(cx + dx, baseY + roofLift, cz + dz, r > 3.2 ? PAL.stoneLanternDark : PAL.stoneLantern, MAT.OPAQUE, 0.78, 0);
          }
        }
      }
      world.fillBox(cx - 1, baseY + 10, cz - 1, cx + 1, baseY + 10, cz + 1, PAL.stoneLantern, MAT.OPAQUE, 0.78, 0);
      world.fillBox(cx, baseY + 11, cz, cx, baseY + 12, cz, PAL.stoneLanternDark, MAT.OPAQUE, 0.78, 0);
      // Cushion of emerald moss on lantern roof
      world.set(cx - 2, baseY + 9, cz + 1, PAL.mossRich, MAT.OPAQUE, 0.88, 0);
      world.set(cx - 1, baseY + 10, cz + 1, PAL.mossBright, MAT.OPAQUE, 0.88, 0);
    }

    function buildKasugaLantern(cx, cz) {
      const by = getTopY(cx, cz) + 1;
      world.fillBox(cx - 2, by, cz - 2, cx + 2, by + 1, cz + 2, (x, y, z) =>
        (Math.abs(x - cx) === 2 && Math.abs(z - cz) === 2) ? null : PAL.stoneLanternDark, MAT.OPAQUE, 0.84, 0);
      // Cylindrical Sao shaft with middle nodal ring
      world.fillBox(cx - 1, by + 2, cz - 1, cx + 1, by + 9, cz + 1, (x, y, z) => {
        if (Math.abs(x - cx) === 1 && Math.abs(z - cz) === 1 && y !== by + 5) return null;
        return PAL.stoneLantern;
      }, MAT.OPAQUE, 0.82, 0);
      world.fillBox(cx - 2, by + 10, cz - 2, cx + 2, by + 10, cz + 2, PAL.stoneLantern, MAT.OPAQUE, 0.8, 0);
      // Glowing Hibukuro firebox
      world.fillBox(cx - 1, by + 11, cz - 1, cx + 1, by + 13, cz + 1, PAL.lanternGlow, MAT.EMISSIVE, 0.35, 1.0);
      for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        world.fillBox(cx + dx, by + 11, cz + dz, cx + dx, by + 13, cz + dz, PAL.stoneLanternDark, MAT.OPAQUE, 0.82, 0);
      }
      // Upturned Kasa roof & Hōju jewel finial
      for (let dz = -3; dz <= 3; dz++) {
        for (let dx = -3; dx <= 3; dx++) {
          const r = Math.hypot(dx, dz);
          if (r <= 3.2) {
            world.set(cx + dx, by + (r < 1.8 ? 15 : 14), cz + dz, PAL.stoneLanternDark, MAT.OPAQUE, 0.8, 0);
          }
        }
      }
      world.set(cx, by + 16, cz, PAL.stoneLantern, MAT.OPAQUE, 0.78, 0);
      world.set(cx, by + 17, cz, PAL.stoneLanternDark, MAT.OPAQUE, 0.78, 0);
    }

    buildYukimiLantern(-9, 32, 40);
    buildKasugaLantern(44, 42);
    buildKasugaLantern(67, 62);
    buildKasugaLantern(-29, -22);

    // Trio of Cute Carved Stone Jizō Bosatsu Statues in Red Knitted Bibs & Caps (-46, 28)
    for (let j = 0; j < 3; j++) {
      const jx = -48 + j * 5;
      const jz = 27 - j * 2;
      const jy = getTopY(jx, jz) + 1;
      const hExtra = j === 0 ? 1 : 0;
      world.fillBox(jx - 1, jy, jz - 1, jx + 1, jy, jz + 1, PAL.rockMid, MAT.OPAQUE, 0.84, 0);
      world.fillBox(jx - 1, jy + 1, jz, jx + 1, jy + 4 + hExtra, jz, PAL.stoneLantern, MAT.OPAQUE, 0.82, 0);
      world.fillBox(jx, jy + 1, jz - 1, jx, jy + 4 + hExtra, jz + 1, PAL.stoneLantern, MAT.OPAQUE, 0.82, 0);
      // Red knitted Yodarekake bib!
      world.fillBox(jx - 1, jy + 3 + hExtra, jz + 1, jx + 1, jy + 4 + hExtra, jz + 1, 0xd92634, MAT.OPAQUE, 0.88, 0);
      // Round stone head + cute red knitted cap on tallest Jizō!
      world.fillBox(jx - 1, jy + 5 + hExtra, jz - 1, jx + 1, jy + 7 + hExtra, jz + 1, (x, y, z) => {
        if (Math.abs(x - jx) === 1 && Math.abs(z - jz) === 1 && y === jy + 7 + hExtra) return null;
        return (y === jy + 7 + hExtra && j === 0) ? 0xd92634 : PAL.stoneLantern;
      }, MAT.OPAQUE, 0.78, 0);
    }

    // Tsukubai Stone Water Basin beside Tea House (-28, -36)
    (function buildTsukubai() {
      const tx = -28, tz = -36;
      const ty = getTopY(tx, tz) + 1;
      for (let dz = -3; dz <= 3; dz++) {
        for (let dx = -3; dx <= 3; dx++) {
          if (Math.hypot(dx, dz) <= 3.3) {
            world.set(tx + dx, ty, tz + dz, PAL.rockDark, MAT.OPAQUE, 0.82, 0);
            if (Math.hypot(dx, dz) >= 1.6) {
              world.fillBox(tx + dx, ty + 1, tz + dz, tx + dx, ty + 2, tz + dz, PAL.rockMid, MAT.OPAQUE, 0.8, 0);
            } else {
              world.fillBox(tx + dx, ty + 1, tz + dz, tx + dx, ty + 2, tz + dz, PAL.waterShallow, MAT.WATER, 0.10, 0.35);
            }
          }
        }
      }
      // Bamboo Kakei water pipe
      world.fillBox(tx, ty, tz - 5, tx, ty + 9, tz - 5, PAL.bambooStalk, MAT.OPAQUE, 0.52, 0);
      world.fillBox(tx, ty + 9, tz - 4, tx, ty + 9, tz - 2, PAL.bambooLight, MAT.OPAQUE, 0.52, 0);
    })();

    // Foreground Hanami Bench, Detailed 22-Voxel Wagasa Parasol & Woven Picnic Mat (-42, 48)
    (function buildHanamiArea() {
      const bx = -40, bz = 47;
      const by = getTopY(bx, bz) + 1;
      for (const lx of [bx - 6, bx + 6]) {
        for (const lz of [bz - 3, bz + 3]) {
          world.fillBox(lx, by, lz, lx, by + 2, lz, PAL.cedarDeep, MAT.OPAQUE, 0.75, 0);
        }
      }
      world.fillBox(bx - 7, by + 3, bz - 3, bx + 7, by + 3, bz + 3, PAL.mosenRed, MAT.OPAQUE, 0.86, 0);
      for (let x = bx - 7; x <= bx + 7; x++) {
        world.fillBox(x, by + 1, bz + 4, x, by + 2, bz + 4, PAL.mosenRed, MAT.OPAQUE, 0.86, 0);
      }
      // Lacquer Jūbako Bento Box, White Tokkuri Sake Flask, Cups & Hanami Dango
      world.fillBox(bx - 4, by + 4, bz - 1, bx - 2, by + 5, bz + 1, (x, y) => y === by + 5 ? PAL.vermilion : PAL.lacquerBlack, MAT.OPAQUE, 0.26, 0.12);
      world.fillBox(bx + 1, by + 4, bz, bx + 1, by + 6, bz, 0xfaf7f2, MAT.OPAQUE, 0.28, 0.06);
      world.set(bx + 3, by + 4, bz - 1, 0xfaf7f2, MAT.OPAQUE, 0.3, 0);
      world.set(bx + 4, by + 4, bz + 1, PAL.sakuraRich, MAT.OPAQUE, 0.5, 0);
      world.set(bx + 5, by + 4, bz + 1, 0xfaf7f2, MAT.OPAQUE, 0.5, 0);
      world.set(bx + 6, by + 4, bz + 1, 0x74b058, MAT.OPAQUE, 0.5, 0);

      // Detailed 22-Voxel Wide Traditional Spoked Wagasa Oiled-Paper Parasol!
      const ux = bx - 6, uz = bz - 5;
      world.fillBox(ux, by, uz, ux, by + 23, uz, PAL.bambooLight, MAT.OPAQUE, 0.50, 0);
      for (let dz = -11; dz <= 11; dz++) {
        for (let dx = -11; dx <= 11; dx++) {
          const r = Math.hypot(dx, dz);
          if (r <= 11.2) {
            const domeY = by + 23 - Math.round(Math.pow(r / 11.2, 1.15) * 5.2);
            const isWhiteBullseye = (r > 2.8 && r < 4.8);
            const isCenterCap = r < 1.6;
            const uCol = isCenterCap ? PAL.lacquerBlack : (isWhiteBullseye ? 0xfbf7f0 : PAL.vermilion);
            world.set(ux + dx, domeY, uz + dz, uCol, MAT.OPAQUE, 0.52, 0);
            // Delicate bamboo radial ribs underneath canopy!
            const ang = Math.atan2(dz, dx);
            if (r > 2.0 && r < 9.5 && Math.abs(Math.sin(ang * 8)) < 0.16) {
              world.set(ux + dx, domeY - 1, uz + dz, PAL.cedarDark, MAT.OPAQUE, 0.7, 0);
            }
          }
        }
      }
      world.fillBox(ux, by + 24, uz, ux, by + 25, uz, PAL.lacquerBlack, MAT.OPAQUE, 0.35, 0.1);
    })();

    // =========================================================================
    // 9. CLIFF BONSAI BLACK PINE (MATSU), CRIMSON MAPLE (MOMIJI) & BAMBOO GROVE
    // =========================================================================
    // Windswept Japanese Black Pine (Kuro-matsu) crowning the waterfall cliff (68, -66)
    (function buildCliffPine() {
      const px = 68, pz = -66;
      const py = getTopY(px, pz);
      world.strokeSpline([
        [px, py - 1, pz], [px - 4, py + 7, pz + 3], [px - 10, py + 13, pz + 8], [px - 17, py + 15, pz + 12]
      ], 3.4, 1.1, PAL.pineBark, MAT.OPAQUE, 0.88, 0, 0.22);
      world.strokeSpline([
        [px - 5, py + 8, pz + 4], [px + 2, py + 15, pz - 1], [px + 7, py + 19, pz - 4]
      ], 2.2, 0.9, PAL.pineBark, MAT.OPAQUE, 0.88, 0, 0.18);

      const pinePads = [
        [px - 17, py + 16, pz + 12, 8.5, 3.0, 8.0],
        [px - 10, py + 15, pz + 7, 7.5, 2.8, 7.2],
        [px + 7, py + 20, pz - 4, 8.2, 3.0, 7.8],
        [px - 1, py + 18, pz + 1, 7.8, 2.8, 7.5]
      ];
      for (const [cx, cy, cz, rx, ry, rz] of pinePads) {
        world.fillEllipsoid(cx, cy, cz, rx, ry, rz, (x, y, z) => {
          if (hash3(x, y, z) < 0.22) return null;
          return y > cy ? PAL.pineLight : (y === Math.round(cy) ? PAL.pineMid : PAL.pineDeep);
        }, MAT.FOLIAGE, 0.68, 0.45, 0.36, true);
      }
    })();

    // Accent Crimson Japanese Maple (Momiji) overhanging the mid waterfall pool (36, -42)
    (function buildCrimsonMaple() {
      const mx = 36, mz = -42;
      const my = getTopY(mx, mz);
      world.strokeSpline([
        [mx, my - 1, mz], [mx + 3, my + 6, mz + 3], [mx + 7, my + 11, mz + 6]
      ], 2.0, 0.75, PAL.barkMid, MAT.OPAQUE, 0.86, 0, 0.15);
      const maplePads = [
        [mx + 7, my + 12, mz + 6, 6.8, 3.2, 6.5],
        [mx + 3, my + 9, mz + 3, 5.8, 2.8, 5.6],
        [mx + 10, my + 10, mz + 9, 5.0, 2.5, 5.0]
      ];
      for (const [cx, cy, cz, rx, ry, rz] of maplePads) {
        world.fillEllipsoid(cx, cy, cz, rx, ry, rz, (x, y, z) => {
          if (hash3(x * 2, y, z * 2) < 0.28) return null;
          const h = hash3(x, y * 3, z);
          return h > 0.7 ? PAL.momijiOrange : (h > 0.35 ? PAL.momijiBright : PAL.momijiDeep);
        }, MAT.FOLIAGE, 0.64, 0.65, 0.42, true);
      }
    })();

    // Tall Segmented Mōsō Bamboo Groves framing Back-Right & Back-West corners
    const bambooStalks = [
      [76, -80, 52], [82, -74, 58], [86, -67, 54], [70, -73, 46],
      [89, -59, 52], [81, -53, 48], [75, -61, 62], [91, -76, 50],
      [84, -44, 45], [90, -49, 51],
      [-91, -70, 48], [-87, -61, 55], [-93, -52, 46], [-89, -42, 50], [-92, -32, 44]
    ];
    for (const [bx, bz, height] of bambooStalks) {
      if (!insideIsland(bx, bz)) continue;
      const by = getTopY(bx, bz) + 1;
      const leanX = (hash3(bx, 1, bz) - 0.5) * 4.5;
      const leanZ = (hash3(bx, 2, bz) - 0.5) * 4.5;

      for (let dy = 0; dy <= height; dy++) {
        const t = dy / height;
        const sx = Math.round(bx + leanX * t * t);
        const sz = Math.round(bz + leanZ * t * t);
        const sy = by + dy;
        const isNode = (dy % 7 === 0 && dy > 0);
        const col = isNode ? PAL.bambooNode : (dy % 2 === 0 ? PAL.bambooStalk : PAL.bambooLight);
        // 2x2 slender culm at base tapering to 1x1 at crown
        world.set(sx, sy, sz, col, MAT.OPAQUE, 0.48, 0);
        if (t < 0.55) world.set(sx + 1, sy, sz, col, MAT.OPAQUE, 0.48, 0);

        if (t > 0.52 && dy % 6 === 0) {
          const sway = Math.min(1, 0.35 + t * 0.65);
          world.fillEllipsoid(sx, sy + 1, sz, 6.2, 2.6, 6.2, (lx, ly, lz) => {
            if (hash3(lx, ly, lz) < 0.42) return null;
            return hash3(lx * 3, ly, lz * 2) > 0.45 ? PAL.bambooLeaf2 : PAL.bambooLeaf1;
          }, MAT.FOLIAGE, 0.62, sway, 0.48, true);
        }
      }
    }

    // =========================================================================
    // 10. THE CROWN JEWEL: ULTRA-FINE FRACTAL GNARLED SAKURA TREE!
    // =========================================================================
    (function buildSakuraMasterpiece() {
      const tx = -6, tz = -16;
      const baseY = getTopY(tx, tz);

      const barkColorFn = (x, y, z) => {
        const n = fbm3(x * 0.14, y * 0.09, z * 0.14, 2);
        if (y < baseY + 12 && n > 0.58 && hash3(x, y, z) > 0.30) {
          return PAL.barkMoss;
        }
        if (n < 0.35) return PAL.barkDeep;
        if (n < 0.68) return PAL.barkMid;
        return PAL.barkLight;
      };

      // 9 Muscular Fluted Surface Roots gripping the mossy boulders & reaching to the pond!
      const roots = [
        [[-6, baseY + 7, -16], [2, baseY + 2, -8], [10, 29, 0], [15, 27, 6]],
        [[-6, baseY + 7, -16], [-16, baseY + 3, -9], [-25, getTopY(-25, -2), -2]],
        [[-6, baseY + 7, -16], [-11, baseY + 2, -26], [-17, getTopY(-17, -36), -36]],
        [[-4, baseY + 7, -15], [6, baseY + 3, -23], [16, getTopY(16, -30), -30]],
        [[-7, baseY + 7, -14], [-5, baseY + 3, -3], [-2, getTopY(-2, 9), 9]],
        [[-8, baseY + 7, -18], [-19, baseY + 2, -19], [-28, getTopY(-28, -22), -22]],
        [[-3, baseY + 6, -14], [9, baseY + 2, -14], [19, 28, -13]],
        [[-8, baseY + 6, -15], [-14, baseY + 2, 2], [-19, getTopY(-19, 12), 12]],
        [[-5, baseY + 6, -18], [2, baseY + 2, -28], [6, getTopY(6, -37), -37]]
      ];
      for (const rPts of roots) {
        world.strokeSpline(rPts, 4.4, 1.3, barkColorFn, MAT.OPAQUE, 0.88, 0, 0.22);
      }

      // Dramatic Sweeping Bonsai-Scale S-Curved Trunk
      const mainTrunk = [
        [-6, baseY - 2, -16],
        [-2, baseY + 14, -13],
        [2, baseY + 29, -9],
        [-3, baseY + 44, -12],
        [-5, baseY + 57, -14]
      ];
      world.strokeSpline(mainTrunk, 9.4, 5.6, barkColorFn, MAT.OPAQUE, 0.88, 0, 0.22);

      // Fractal Boughs + Secondary Forks + Cloudlet Generation
      const cloudlets = [];

      function addBranchWithCloudlets(pts, r0, r1, tierScale = 1.0) {
        world.strokeSpline(pts, r0, r1, barkColorFn, MAT.OPAQUE, 0.88, 0, 0.16);

        // Spawn 2-3 forked secondary/tertiary twigs near the outer 60% of each bough
        for (let k = 1; k < pts.length; k++) {
          const p = pts[k];
          const prev = pts[k - 1];
          const dirX = p[0] - prev[0];
          const dirZ = p[2] - prev[2];
          const forkSign = (k % 2 === 0) ? 1 : -1;

          if (k >= pts.length - 2) {
            const twigEnd = [
              p[0] + dirX * 0.45 - dirZ * 0.35 * forkSign,
              p[1] + 3.5 * tierScale,
              p[2] + dirZ * 0.45 + dirX * 0.35 * forkSign
            ];
            world.strokeSpline([p, twigEnd], r1 * 1.15, 0.85, barkColorFn, MAT.OPAQUE, 0.88, 0, 0.1);

            // Cluster of 4-6 organic layered cloudlets around branch node & twig tip!
            const anchors = [p, twigEnd, [(p[0] + twigEnd[0]) * 0.5, p[1] + 4.2 * tierScale, (p[2] + twigEnd[2]) * 0.5]];
            for (let a = 0; a < anchors.length; a++) {
              const anc = anchors[a];
              const subCount = 3;
              for (let s = 0; s < subCount; s++) {
                const ang = hash3(anc[0] | 0, anc[1] | 0, s * 19 + k) * Math.PI * 2;
                const dist = (3.5 + hash3(s, k, a) * 6.5) * tierScale;
                const cx = anc[0] + Math.cos(ang) * dist;
                const cz = anc[2] + Math.sin(ang) * dist;
                const cy = anc[1] + (s === 0 ? 3.5 : (hash3(k, s, 9) - 0.35) * 4.5) * tierScale;
                const rx = (8.5 + hash3(s * 3, k, 1) * 6.5) * tierScale;
                const ry = (4.2 + hash3(s * 5, k, 2) * 3.0) * tierScale;
                const rz = (8.5 + hash3(s * 7, k, 3) * 6.5) * tierScale;
                cloudlets.push([cx, cy, cz, rx, ry, rz]);
              }
            }
          }
        }
      }

      // 8 Master Sculptural Boughs (arranged for dramatic 360° silhouette & clear Tea House sightline!)
      addBranchWithCloudlets([[1, baseY + 33, -10], [14, baseY + 41, -2], [28, baseY + 46, 8], [40, baseY + 47, 17]], 5.0, 1.5, 1.05);
      addBranchWithCloudlets([[2, baseY + 28, -9], [16, baseY + 33, -15], [29, baseY + 35, -18], [39, baseY + 34, -14]], 3.8, 1.3, 0.90);
      addBranchWithCloudlets([[-5, baseY + 54, -14], [-2, baseY + 70, -11], [2, baseY + 83, -8], [6, baseY + 92, -6]], 5.4, 1.7, 1.22);
      addBranchWithCloudlets([[-3, baseY + 47, -12], [-18, baseY + 59, -21], [-33, baseY + 69, -29], [-45, baseY + 74, -35]], 4.5, 1.4, 1.05);
      addBranchWithCloudlets([[-3, baseY + 40, -11], [-16, baseY + 50, 1], [-28, baseY + 57, 13], [-37, baseY + 60, 21]], 4.2, 1.4, 0.96);
      addBranchWithCloudlets([[-3, baseY + 49, -14], [9, baseY + 60, -26], [21, baseY + 70, -38], [31, baseY + 74, -46]], 4.2, 1.4, 1.02);
      addBranchWithCloudlets([[-1, baseY + 52, -13], [14, baseY + 63, -11], [28, baseY + 71, -7], [40, baseY + 73, -2]], 4.1, 1.4, 1.02);
      addBranchWithCloudlets([[-5, baseY + 56, -15], [-16, baseY + 70, -8], [-25, baseY + 80, -2], [-31, baseY + 84, 3]], 3.9, 1.3, 1.00);

      // Sculpt Billowing Filigree Sakura Blossom Canopy from 140+ Layered Cloudlets!
      for (let cIdx = 0; cIdx < cloudlets.length; cIdx++) {
        const [cx, cy, cz, rx, ry, rz] = cloudlets[cIdx];
        const x0 = Math.floor(cx - rx - 2), x1 = Math.ceil(cx + rx + 2);
        const y0 = Math.floor(cy - ry - 2), y1 = Math.ceil(cy + ry + 2);
        const z0 = Math.floor(cz - rz - 2), z1 = Math.ceil(cz + rz + 2);

        for (let y = y0; y <= y1; y++) {
          for (let z = z0; z <= z1; z++) {
            for (let x = x0; x <= x1; x++) {
              const dx = (x - cx) / rx;
              const dy = (y - cy) / ry;
              const dz = (z - cz) / rz;
              const asymDy = dy < 0 ? dy * 1.22 : dy * 0.92;
              const n = fbm3(x * 0.11, y * 0.13, z * 0.11, 3);
              const d = dx * dx + asymDy * asymDy + dz * dz + (n - 0.5) * 0.62;

              if (d <= 1.0) {
                const edgeDist = 1.0 - d;
                // Airy botanical lacework at cluster fringes!
                if (edgeDist < 0.22 && hash3(x * 3, y * 5, z * 7) < 0.52) continue;

                // 6-tone velvety pink shading (sun from +X, +Y, +Z)
                const globalH = (y - (baseY + 30)) / 70;
                const sunGrad = (dy * 0.48 + globalH * 0.26 + dx * 0.14 + dz * 0.12)
                              + (n - 0.5) * 0.30 + (hash3(x, y, z) - 0.5) * 0.16;

                let col;
                if (sunGrad < -0.22) col = PAL.sakuraVelvet;
                else if (sunGrad < -0.02) col = PAL.sakuraDeep;
                else if (sunGrad < 0.18) col = PAL.sakuraRich;
                else if (sunGrad < 0.38) col = PAL.sakuraMid;
                else if (sunGrad < 0.58) col = PAL.sakuraBlush;
                else col = PAL.sakuraPearl;

                const swayWeight = Math.min(1.0, Math.max(0.22, 0.34 + (1.0 - edgeDist) * 0.58));
                world.setIfEmpty(x, y, z, col, MAT.BLOSSOM, 0.60, swayWeight);
              }
            }
          }
        }

        // Delicate Wind-Curved Shidare Blossom Sprays (organic curved garlands, NEVER rigid rods!)
        if (cIdx % 2 === 0) {
          const sprays = 2;
          for (let s = 0; s < sprays; s++) {
            const ang = hash3(cIdx, s * 13, 7) * Math.PI * 2;
            const rad = 0.35 + hash3(cIdx, s * 29, 11) * 0.45;
            const startX = cx + Math.cos(ang) * rx * rad;
            const startZ = cz + Math.sin(ang) * rz * rad;
            const startY = Math.round(cy - ry * 0.65);
            const len = 5 + Math.floor(hash3(startX | 0, startZ | 0, s) * 8);

            for (let k = 0; k < len; k++) {
              // Airy petal spacing along weeping spray + gentle breeze curve (+X, +Z)
              if (k > 2 && hash3(cIdx, k * 7, s) < 0.30) continue;
              const bend = Math.pow(k / len, 1.5) * 2.2;
              const px = Math.round(startX + bend * 0.85);
              const pz = Math.round(startZ + bend * 0.45);
              const py = startY - k;
              const pCol = k >= len - 2 ? PAL.sakuraPearl : (k % 2 === 0 ? PAL.sakuraBlush : PAL.sakuraMid);
              world.setIfEmpty(px, py, pz, pCol, MAT.BLOSSOM, 0.58, Math.min(1, 0.78 + (k / len) * 0.22));
            }
          }
        }
      }
    })();

    // =========================================================================
    // 11. ORGANIC MOSS CUSHIONS, FALLEN PETAL DRIFTS & HANAIKADA FLOWER RAFTS
    // =========================================================================
    const mossPads = [
      [-22, 12, 5.2], [-14, 31, 4.6], [39, 15, 5.0], [48, 52, 5.2],
      [-46, 54, 5.6], [26, -15, 4.6], [-31, -8, 4.2], [51, 68, 5.0],
      [18, 44, 4.8], [-62, 28, 5.0]
    ];
    for (const [mx, mz, mr] of mossPads) {
      for (let dz = -Math.ceil(mr); dz <= Math.ceil(mr); dz++) {
        for (let dx = -Math.ceil(mr); dx <= Math.ceil(mr); dx++) {
          const d = Math.hypot(dx, dz) + (noise3(mx + dx, 0, mz + dz) - 0.5) * 1.4;
          if (d <= mr) {
            const px = mx + dx, pz = mz + dz;
            if (!insideIsland(px, pz)) continue;
            const gy = getTopY(px, pz);
            if (gy >= WATER_Y && world.getType(px, gy + 1, pz) === MAT.EMPTY) {
              world.set(px, gy + 1, pz, d < mr * 0.48 ? PAL.mossBright : PAL.mossRich, MAT.OPAQUE, 0.88, 0);
            }
          }
        }
      }
    }

    // Swirls of Floating Hanaikada ("Flower Rafts") & Fallen Petal Carpets
    for (let z = -94; z <= 94; z++) {
      for (let x = -94; x <= 94; x++) {
        if (!insideIsland(x, z)) continue;
        const gy = getTopY(x, z);
        const topT = world.getType(x, gy, z);
        const aboveT = world.getType(x, gy + 1, z);

        if (gy < WATER_Y && world.getType(x, WATER_Y, z) === MAT.WATER && world.getType(x, WATER_Y + 1, z) === MAT.EMPTY) {
          const swirl = fbm3(x * 0.085, 9.4, z * 0.085, 2);
          const nearBank = world.getType(x - 1, WATER_Y, z) === MAT.OPAQUE || world.getType(x + 1, WATER_Y, z) === MAT.OPAQUE;
          if ((swirl > 0.66 && hash3(x * 5, 14, z * 5) > 0.48) || (nearBank && hash3(x, 15, z) > 0.78)) {
            const pCol = hash3(x, 99, z) > 0.45 ? PAL.sakuraBlush : PAL.sakuraMid;
            world.set(x, WATER_Y, z, pCol, MAT.BLOSSOM, 0.52, 0.15);
          }
          continue;
        }

        if (topT !== MAT.OPAQUE || aboveT !== MAT.EMPTY || gy < WATER_Y) continue;
        if (x >= -90 && x <= -36 && z >= -78 && z <= -26) continue;
        if (x >= -89 && x <= -51 && z >= -13 && z <= 15) continue;

        const distTree = Math.hypot(x - 3, z + 8);
        const driftWave = fbm3(x * 0.09, 4.2, z * 0.09, 2);
        if (distTree < 64 && driftWave > 0.52) {
          const petalChance = (1 - distTree / 64) * 0.46;
          if (hash3(x * 7, gy, z * 11) < petalChance) {
            const pCol = hash3(x, z, gy) > 0.5 ? PAL.sakuraBlush : (hash3(z, x, gy) > 0.35 ? PAL.sakuraMid : PAL.sakuraPearl);
            world.set(x, gy + 1, z, pCol, MAT.BLOSSOM, 0.64, 0.05);
          }
        }
      }
    }

    // Scatter delicate pink sakura petals across the dark Kawara roof tiles of the Tea House!
    for (let i = 0; i < 140; i++) {
      const rx = -91 + Math.floor(hash3(i, 1, 7) * 56);
      const rz = -79 + Math.floor(hash3(i, 2, 13) * 54);
      for (let ry = 90; ry >= 62; ry--) {
        if (world.getType(rx, ry, rz) === MAT.OPAQUE && world.getType(rx, ry + 1, rz) === MAT.EMPTY) {
          world.set(rx, ry + 1, rz, i % 2 === 0 ? PAL.sakuraBlush : PAL.sakuraMid, MAT.BLOSSOM, 0.62, 0.05);
          break;
        }
      }
    }

    return {
      waterGridY: WATER_Y,
      waterWorldY: (WATER_Y + 1) * world.voxelSize,
      streamCenterX,
      streamHalfWidth,
      landmarks: {
        sakuraCenter: world.toWorld(2, 86, -8),
        sakuraTrunkBase: world.toWorld(-5, 44, -15),
        sakuraCanopyGlow: world.toWorld(5, 84, -6),
        yukimiLantern: world.toWorld(-9, 38, 40),
        kasugaLanternMain: world.toWorld(44, 44, 42),
        kasugaLanternTorii: world.toWorld(67, 46, 62),
        teaHouseChochin: world.toWorld(-39, 58, -29),
        teaHouseInterior: world.toWorld(-64, 51, -52),
        tsukubaiPivot: world.toWorld(-28, getTopY(-28, -36) + 5.2, -39),
        tsukubaiBasin: world.toWorld(-28, getTopY(-28, -36) + 2.0, -36),
        waterfallBase: world.toWorld(42.5, WATER_Y + 1, -29),
        waterfallMid: world.toWorld(49, 40, -45),
        bridgeCenter: world.toWorld(13.5, 43, 25),
        toriiCenter: world.toWorld(56, 50, 56)
      }
    };
  }

  window.SakuraDiorama.buildDiorama = buildDiorama;
})();
