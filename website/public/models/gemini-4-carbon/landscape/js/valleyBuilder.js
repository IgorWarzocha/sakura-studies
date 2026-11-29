(function () {
  'use strict';

  window.SakuraLandscape = window.SakuraLandscape || {};

  const WATER_Y = 18;

  // Cohesive naturalistic Japanese landscape & temple palette
  const PAL = {
    bedrock: 0x353840,
    earthDark: 0x4e3f33,
    earthWarm: 0x665242,
    pebbleA: 0x9c9484,
    pebbleB: 0x837c6f,
    grassA: 0x5c8f43,
    grassB: 0x71a24d,
    grassShade: 0x457536,
    mossA: 0x487d39,
    mossB: 0x5d9243,
    petalFloorA: 0xf7bfd4,
    petalFloorB: 0xffdde9,
    petalFloorC: 0xe796b6,

    stoneA: 0x8c9097,
    stoneB: 0x7b7f87,
    stoneC: 0x9ba0a6,
    stoneDark: 0x585c65,
    cliffA: 0x565b64,
    cliffB: 0x444952,
    cliffWet: 0x2d333b,

    sandLight: 0xe5e1d8,
    sandGroove: 0xcfcac0,

    vermilion: 0xd63523,
    vermilionBright: 0xe34532,
    vermilionDeep: 0xb52618,
    lacquerBlack: 0x1e1e25,
    hinoki: 0xb98554,
    hinokiLight: 0xc99666,
    hinokiDark: 0x8c5e38,
    timberDark: 0x382820,
    timberDeep: 0x281c17,
    plaster: 0xf2ede2,
    plasterWarm: 0xd5c2a5,
    shoji: 0xf8f3e6,
    shojiGlow: 0xffe0a3,
    kawaraA: 0x252832,
    kawaraB: 0x303441,
    kawaraRidge: 0x676d79,
    gold: 0xebc452,
    goldDeep: 0xcfa336,
    ropeStraw: 0xd8be78,

    barkSakuraA: 0x3a252c,
    barkSakuraB: 0x4a3039,
    barkSakuraDark: 0x2a1a20,
    sakura: [
      0xfff3f8, // 0: sunlit snow-blush crest
      0xffdde9, // 1: pale petal pink
      0xffbfd7, // 2: classic Somei-Yoshino
      0xfca1c1, // 3: warm coral sakura
      0xee7ea8, // 4: rich rose blossom
      0xd15886  // 5: deep interior magenta-plum shade
    ],

    bambooCulmA: 0x4f8d43,
    bambooCulmB: 0x63a352,
    bambooNode: 0x8db86a,
    bambooLeafA: 0x498a3f,
    bambooLeafB: 0x62a450,

    pineLeafA: 0x255836,
    pineLeafB: 0x357046,
    cedarA: 0x285438,
    cedarB: 0x356945,
    mapleA: 0xc92928,
    mapleB: 0xe24a28,
    mapleC: 0xf07a2e,

    waterDeep: 0x18666a,
    waterMid: 0x278384,
    waterShallow: 0x3da29a,
    waterCascade: 0x74ced8,
    waterPaddy: 0x358d94,

    lilyPadA: 0x3e7e3e,
    lilyPadB: 0x4f9149,
    lotusPink: 0xffb6d0,
    lotusWhite: 0xfff2f7,
    irisDeep: 0x6b3fa0,
    irisLight: 0x8c5cd9,
    irisHighlight: 0xa47ae8,
    reedGreen: 0x3d8242,

    lanternGlow: 0xffb654,
    chochinGlow: 0xffad4e
  };

  function clamp(v, lo, hi) {
    return v < lo ? lo : (v > hi ? hi : v);
  }

  function smooth01(t) {
    const c = clamp(t, 0, 1);
    return c * c * (3 - 2 * c);
  }

  // Smooth piecewise cubic Hermite evaluator over sorted [z, val] knots
  function makeSpline1D(knots) {
    const n = knots.length;
    const zs = new Float64Array(n);
    const ys = new Float64Array(n);
    const ms = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      zs[i] = knots[i][0];
      ys[i] = knots[i][1];
    }
    for (let i = 0; i < n; i++) {
      if (i === 0) {
        ms[i] = (ys[1] - ys[0]) / (zs[1] - zs[0]);
      } else if (i === n - 1) {
        ms[i] = (ys[n - 1] - ys[n - 2]) / (zs[n - 1] - zs[n - 2]);
      } else {
        const s0 = (ys[i] - ys[i - 1]) / (zs[i] - zs[i - 1]);
        const s1 = (ys[i + 1] - ys[i]) / (zs[i + 1] - zs[i]);
        ms[i] = (s0 * s1 <= 0) ? 0 : (0.5 * (s0 + s1));
      }
    }
    return function evalSpline(z) {
      if (z <= zs[0]) return ys[0];
      if (z >= zs[n - 1]) return ys[n - 1];
      let lo = 0, hi = n - 1;
      while (hi - lo > 1) {
        const mid = (lo + hi) >> 1;
        if (z < zs[mid]) hi = mid;
        else lo = mid;
      }
      const h = zs[hi] - zs[lo];
      const t = (z - zs[lo]) / h;
      const t2 = t * t;
      const t3 = t2 * t;
      const h00 = 2 * t3 - 3 * t2 + 1;
      const h10 = t3 - 2 * t2 + t;
      const h01 = -2 * t3 + 3 * t2;
      const h11 = t3 - t2;
      return h00 * ys[lo] + h10 * h * ms[lo] + h01 * ys[hi] + h11 * h * ms[hi];
    };
  }

  // Distance squared + parameter t to a 2D segment (ax, az) -> (bx, bz)
  function distToSegment2D(px, pz, ax, az, bx, bz) {
    const vx = bx - ax, vz = bz - az;
    const wx = px - ax, wz = pz - az;
    const len2 = vx * vx + vz * vz;
    const t = len2 > 1e-6 ? clamp((wx * vx + wz * vz) / len2, 0, 1) : 0;
    const dx = px - (ax + vx * t);
    const dz = pz - (az + vz * t);
    return { d: Math.sqrt(dx * dx + dz * dz), t };
  }

  function minDistToPolyline(px, pz, poly) {
    let bestD = 1e9;
    let bestY = 21;
    for (let i = 0; i < poly.length - 1; i++) {
      const a = poly[i], b = poly[i + 1];
      const res = distToSegment2D(px, pz, a[0], a[1], b[0], b[1]);
      if (res.d < bestD) {
        bestD = res.d;
        bestY = a[2] + (b[2] - a[2]) * res.t;
      }
    }
    return { d: bestD, y: bestY };
  }

  // ===========================================================================
  // MAIN VALLEY BUILDER
  // ===========================================================================
  function buildValley(world) {
    const { MAT, SURF, noise } = window.SakuraLandscape;
    const { hash3, noise3, fbm2, shiftColor, lerpColor } = noise;

    const sizeX = world.sizeX; // 360
    const sizeZ = world.sizeZ; // 360
    const sizeY = world.sizeY; // 128
    const halfX = world.halfX; // 180
    const halfZ = world.halfZ; // 180
    const vs = world.voxelSize; // 0.22

    // -------------------------------------------------------------------------
    // 1. ANALYTICAL RIVER & TRAIL CURVES
    // -------------------------------------------------------------------------
    const riverCenterX = makeSpline1D([
      [-180, 108.0],
      [-138, 101.0],
      [-122,  96.0], // Waterfall top crest
      [-104,  88.0], // Mid waterfall pool
      [ -84,  78.0], // Lower plunge pool
      [ -64,  58.0], // Mountain gorge rapids
      [ -50,  46.0], // Vaulted stone bridge under Senbon Torii path
      [ -32,  26.0], // Enters valley basin east of Shrine stairs
      [ -18,  18.0], // East of Hero Shimboku knoll (-14, -18)
      [  -6,  14.0], // Wide Central Reflection Lake
      [  10,  13.0], // Narrows toward Taiko-bashi Bridge
      [  26,  12.0], // Under Grand Arched Vermilion Taiko-bashi Bridge
      [  46,  15.5], // South of bridge
      [  68,  17.5], // Feeds SE Lotus & Purple Iris Marsh (x: 42..105, z: 48..112)
      [  96,   2.0], // Curves SW
      [ 126, -30.0], // Passes SE of Tanada Rice Paddies
      [ 154, -64.0], // SW valley approach
      [ 179, -88.0]  // SW river outlet (~ -85..-92)
    ]);

    const riverHalfWidth = makeSpline1D([
      [-180,  4.8],
      [-138,  5.2],
      [-122,  5.5],
      [-104,  9.0],
      [ -84, 12.5],
      [ -64,  8.0],
      [ -50,  7.2],
      [ -32, 11.8],
      [ -18, 18.2],
      [  -6, 22.0],
      [  10, 17.2],
      [  26, 13.0],
      [  46, 13.4],
      [  68, 14.2],
      [  96, 13.5],
      [ 126, 13.5],
      [ 154, 14.5],
      [ 179, 15.5]
    ]);

    // Precompute river center & width lookup by gz (0..359) for ultra-fast terrain pass
    const rCenterLUT = new Float32Array(sizeZ);
    const rHalfWLUT = new Float32Array(sizeZ);
    for (let gz = 0; gz < sizeZ; gz++) {
      const z = gz - halfZ;
      rCenterLUT[gz] = riverCenterX(z);
      rHalfWLUT[gz] = riverHalfWidth(z);
    }

    // Senbon Torii path curve (z = 22 down to z = -72)
    function toriiTrailX(z) {
      const t = clamp((18 - z) / 86, 0, 1);
      return 55.0 - 13.0 * smooth01(t) + 2.2 * Math.sin(t * Math.PI);
    }
    function toriiTrailY(z) {
      if (z >= 18) return 21.0;
      if (z <= -68) return 38.0;
      const t = (18 - z) / 86;
      return 21.0 + 17.0 * t;
    }

    // Master stone footpath polylines [x, z, targetY]
    const mainPaths = [
      // South Vista & Spawn -> West & East Taiko Bridge approaches
      [[0, 92, 23], [2, 68, 21.5], [4, 52, 21], [-8, 38, 21], [-18, 26, 21]],
      [[4, 52, 21], [12, 42, 21], [28, 34, 21], [42, 26, 21]],
      // West promenade: Bridge -> Hanami Meadow -> Zen Garden -> Tea House -> Shimboku -> Shrine Stairs
      [[-18, 26, 21], [-32, 36, 21], [-46, 36, 21.5], [-46, 14, 21], [-44, -10, 21.5], [-44, -21, 21.5]],
      [[-18, 26, 21], [-14, 10, 21.5], [-10, -2, 21.5], [0, -24, 21.5], [8, -35, 21.5], [8, -42, 23]],
      // Tea House -> NW Arashiyama Bamboo Trail -> Hilltop Shrine West Entrance
      [[-62, -34, 22.5], [-78, -42, 23.5], [-96, -62, 26.5], [-114, -88, 30.5], [-102, -112, 34.5], [-68, -106, 36.5], [-38, -96, 38]],
      // East promenade: Bridge East -> Senbon Torii entrance & SE Yatsuhashi Marsh Loop
      [[42, 26, 21], [55, 20, 21]],
      [[42, 26, 21], [36, 40, 20.5], [36, 48, 20]],
      [[82, 102, 20], [98, 94, 21], [108, 72, 21.5], [102, 46, 21.5], [76, 28, 21.5], [55, 20, 21]],
      // Hanami Meadow -> Tanada Rice Paddies scenic path
      [[-46, 36, 21.5], [-64, 52, 22], [-72, 74, 22.5]]
    ];

    const yatsuhashiPts = [
      [36, 48, 20],
      [66, 64, 20],
      [54, 86, 20],
      [82, 102, 20]
    ];

    // Precompute AABBs for mainPaths to skip distant polyline checks in O(1)
    const mainPathBoxes = mainPaths.map((poly) => {
      let minX = 1e9, minZ = 1e9, maxX = -1e9, maxZ = -1e9;
      for (let i = 0; i < poly.length; i++) {
        if (poly[i][0] < minX) minX = poly[i][0];
        if (poly[i][0] > maxX) maxX = poly[i][0];
        if (poly[i][1] < minZ) minZ = poly[i][1];
        if (poly[i][1] > maxZ) maxZ = poly[i][1];
      }
      return [minX - 7, minZ - 7, maxX + 7, maxZ + 7];
    });

    // -------------------------------------------------------------------------
    // 2. PASS 1: CONTINUOUS TOPOGRAPHY HEIGHTFIELD & WATERTIGHT STRATA FILL
    // -------------------------------------------------------------------------
    const heightMap = new Int16Array(sizeX * sizeZ);
    const waterTopMap = new Int16Array(sizeX * sizeZ); // >0 when column has open water
    const surfKindMap = new Uint8Array(sizeX * sizeZ); // 0:grass, 1:stonePath, 2:sand, 3:rock/cliff, 4:riverbed, 5:paddy, 6:marsh

    for (let gz = 0; gz < sizeZ; gz++) {
      const z = gz - halfZ;
      const rowOff = gz * sizeX;
      const rCx = rCenterLUT[gz];
      const rHw = rHalfWLUT[gz];

      for (let gx = 0; gx < sizeX; gx++) {
        const x = gx - halfX;
        const colIdx = rowOff + gx;

        // Multi-scale organic valley FBM
        const nBroad = fbm2((x + 210) * 0.011, (z - 140) * 0.011, 3);
        const nMed = fbm2((x - 75) * 0.032, (z + 95) * 0.032, 2);
        let h = 20.2 + (nBroad - 0.45) * 7.2 + (nMed - 0.5) * 2.4;

        // Gentle central basin calm around lake, bridge, tea house & meadows
        const centerRadial = Math.hypot(x * 0.85, (z - 8) * 0.85);
        const basinCalm = 1.0 - smooth01((centerRadial - 55) / 65);
        h = h * (1.0 - 0.48 * basinCalm) + 21.0 * (0.48 * basinCalm);

        // Sacred Shimboku mossy knoll at (-14, -18)
        const dKnoll = Math.hypot(x - (-14), z - (-18));
        if (dKnoll < 20) {
          h += 2.7 * (1.0 - smooth01(dKnoll / 20));
        }

        // South Vista overlook gentle rise around (0, 84)
        const dVista = Math.hypot((x - 0) * 0.8, z - 86);
        if (dVista < 20) {
          h = Math.max(h, 21.2 + 2.0 * (1.0 - smooth01(dVista / 20)));
        }

        // Outer mountain bowl (|x| > 132 or |z| > 132) blending cleanly at outer perimeter
        const edgeDist = Math.max(Math.abs(x), Math.abs(z));
        if (edgeDist > 126) {
          const outerT = smooth01((edgeDist - 126) / 42);
          const ridgeWave = fbm2(x * 0.024 + 7.1, z * 0.024 + 3.3, 3);
          let hillRise = outerT * (14.0 + ridgeWave * 17.0);

          // Soften right at the extreme 4-voxel rim so outer boundary stays <= 39 (zero vertical cutaway!)
          if (edgeDist > 171) {
            const rimT = smooth01((edgeDist - 171) / 8);
            const targetRim = 35.0 + ridgeWave * 3.5;
            h = (h + hillRise) * (1.0 - rimT) + targetRim * rimT;
            hillRise = 0;
          }

          // Carve river outlet valley mouth in the Southwest around (-88, 179)
          if (z > 120) {
            const dOutlet = Math.abs(x - rCx);
            const outletMask = smooth01((dOutlet - (rHw + 4)) / 28);
            hillRise *= outletMask;
          }
          h += hillRise;
        }

        // Northwest Arashiyama Bamboo hillside slope
        if (x < -65 && z < -35) {
          const nwT = smooth01((-65 - x) / 58) * smooth01((-35 - z) / 68);
          h += nwT * (11.0 + nBroad * 8.0);
        }

        // Northeast Two-Tier Waterfall Mountain Gorge (x > 46, z < -62)
        if (x > 38 && z < -54) {
          const gTx = smooth01((x - 38) / 36);
          const gTz = smooth01((-54 - z) / 34);
          let gorgeMass = gTx * gTz * (28.0 + nBroad * 22.0);
          if (z < -118 && x > 68) {
            gorgeMass += smooth01((-118 - z) / 22) * smooth01((x - 68) / 22) * 18.0;
          }
          // Keep outer boundary voxel ring <= 39 so horizon culling stays seamless
          if (edgeDist > 172) {
            gorgeMass *= (1.0 - smooth01((edgeDist - 172) / 7));
          }
          h += gorgeMass;
        }

        // Northern Hilltop Shrine Precinct Plateau (x: -38..52, z: -142..-72, y = 38)
        let kind = 0;
        if (x >= -38 && x <= 52 && z >= -142 && z <= -72) {
          h = 38.0;
          kind = 1;
        } else if (x >= -46 && x <= 60 && z >= -156 && z <= -66) {
          // Battered ishigaki & forested backing behind shrine
          if (z < -142) {
            const backT = smooth01((-142 - z) / 20);
            h = Math.max(h, 38.0 + backT * (8.0 + nBroad * 8.0));
          }
        }

        // Senbon Torii climbing ramp (z = 18..-72, x around toriiTrailX(z))
        if (z <= 22 && z >= -73) {
          const tx = toriiTrailX(z);
          const ty = toriiTrailY(z);
          const dxT = Math.abs(x - tx);
          // Leave gorge opening under vaulted bridge at z = -55..-45
          const inBridgeSpan = (z >= -56 && z <= -44 && Math.abs(x - rCx) < rHw + 1.5);
          if (!inBridgeSpan && dxT < 13.0) {
            const rampBlend = 1.0 - smooth01((dxT - 4.8) / 8.2);
            h = h * (1.0 - rampBlend) + ty * rampBlend;
            if (dxT <= 4.2) kind = 1;
          }
        }

        // Tea Pavilion & Karesansui Zen Garden level terrace
        if (x >= -84 && x <= -43 && z >= -37 && z <= 20) {
          const bx = Math.min(x - (-84), (-43) - x);
          const bz = Math.min(z - (-37), 20 - z);
          const padBlend = smooth01(Math.min(bx, bz) / 5.0);
          h = h * (1.0 - padBlend) + 21.0 * padBlend;
          if (x >= -81 && x <= -50 && z >= -4 && z <= 17 && padBlend > 0.85) {
            kind = 2; // Zen raked gravel
          }
        }

        // Hanami Picnic Meadow gentle terrace (-68..-26, 22..52)
        if (x >= -68 && x <= -26 && z >= 22 && z <= 52) {
          const bx = Math.min(x - (-68), (-26) - x);
          const bz = Math.min(z - 22, 52 - z);
          const mBlend = smooth01(Math.min(bx, bz) / 6.0);
          h = h * (1.0 - mBlend) + 21.0 * mBlend;
        }

        // Southwest Terraced Tanada Rice Paddies (x: -142..-70, z: 58..136)
        let wTop = 0;
        if (x >= -142 && x <= -70 && z >= 58 && z <= 136) {
          const bx = Math.min(x - (-142), (-70) - x);
          const bz = Math.min(z - 58, 136 - z);
          if (bx > 1 && bz > 1) {
            // Organic contour metric descending NW -> SE toward the river
            const contour = (-x - 70) * 0.62 + (136 - z) * 0.46 + (nMed - 0.5) * 8.0;
            if (contour > 8 && contour < 66) {
              const stepIdx = clamp(Math.floor((contour - 8) / 14.0), 0, 3);
              const paddyWaterY = 21 + stepIdx * 3; // 21, 24, 27, 30
              const localPhase = ((contour - 8) % 14.0);
              const edgeRim = (bx < 3.2 || bz < 3.2 || localPhase < 2.4);
              const pBlend = smooth01(Math.min(bx, bz) / 4.0);
              if (pBlend > 0.65) {
                if (edgeRim) {
                  h = paddyWaterY + 1; // walkable emerald bund
                  kind = 0;
                } else {
                  h = paddyWaterY - 1; // clay paddy bed
                  wTop = paddyWaterY;  // 1-voxel mirror water
                  kind = 5;
                }
              } else {
                h = h * (1 - pBlend) + (paddyWaterY + 1) * pBlend;
              }
            }
          }
        }

        // Southeast Lotus & Purple Kakitsubata Iris Marsh (x: 39..106, z: 47..113)
        if (x >= 38 && x <= 106 && z >= 46 && z <= 113) {
          const mx = (x - 72) / 33.0;
          const mz = (z - 80) / 32.0;
          const mRad = mx * mx + mz * mz + (nMed - 0.5) * 0.28;
          // Also carve shallow feeder channel connecting river (x ~ 30) into marsh around z = 62..88
          const inFeeder = (x >= 26 && x <= 48 && z >= 58 && z <= 86 && Math.abs(z - 72) < 11);
          if (mRad < 1.0 || inFeeder) {
            const depthT = inFeeder ? 0.55 : clamp((1.0 - mRad) * 2.2, 0, 1);
            // Tiny mossy iris hummocks inside marsh
            const hummock = noise3(x * 0.14, 2.1, z * 0.14);
            if (depthT > 0.24 && hummock < 0.78) {
              h = depthT > 0.58 ? 16.0 : 17.0;
              wTop = WATER_Y;
              kind = 6;
            } else {
              h = 18.0 + (1.0 - depthT) * 2.0;
            }
          }
        }

        // Main Winding River, Two-Tier Waterfall Gorge & Central Reflection Lake
        const dRiver = Math.abs(x - rCx) + (nMed - 0.5) * 2.2;
        if (z < -122) {
          // High NE mountain feeder stream (y = 62) between steep gorge walls
          if (dRiver < rHw + 8.0) {
            if (dRiver <= rHw) {
              h = 60.0;
              wTop = 62;
              kind = 4;
            } else {
              const bankT = smooth01((dRiver - rHw) / 8.0);
              h = Math.max(63.0, h * bankT + 64.0 * (1.0 - bankT));
              kind = 3;
            }
          }
        } else if (z < -104) {
          // Tier 1 Waterfall chute (-122 -> -104) & Mid Pool around (88, -104)
          const dMid = Math.hypot(x - 88, z - (-104));
          if (dMid <= 9.5) {
            h = 35.0;
            wTop = 38;
            kind = 4;
          } else if (z <= -111 && dRiver <= 6.2) {
            const dropT = clamp((z - (-122)) / 11.0, 0, 1);
            const chuteY = Math.round(61.0 - dropT * 23.0);
            h = chuteY - 1;
            wTop = chuteY + 1;
            kind = 3;
          } else if (dRiver < rHw + 12.0) {
            const wallT = smooth01((dRiver - rHw) / 12.0);
            const targetRim = (z < -114) ? 63.0 : 44.0;
            h = h * wallT + targetRim * (1.0 - wallT);
            kind = 3;
          }
        } else if (z < -84) {
          // Mid Pool south rim (-104..-96) -> Tier 2 Waterfall (-96..-84) -> Plunge Pool (78, -84)
          const dMid = Math.hypot(x - 88, z - (-104));
          const dPlunge = Math.hypot(x - 78, z - (-84));
          if (dMid <= 9.2) {
            h = 35.0;
            wTop = 38;
            kind = 4;
          } else if (dPlunge <= 12.8) {
            h = 12.0;
            wTop = WATER_Y;
            kind = 4;
          } else if (z >= -97 && z <= -85 && dRiver <= 6.8) {
            const dropT = clamp((z - (-97)) / 12.0, 0, 1);
            const chuteY = Math.round(38.0 - dropT * 20.0);
            h = chuteY - 1;
            wTop = Math.max(WATER_Y, chuteY + 1);
            kind = 3;
          } else if (dRiver < rHw + 10.0) {
            kind = 3;
          }
        } else {
          // Main valley river & Central Reflection Lake (WATER_Y = 18)
          const bankSpan = (z > -28 && z < 20) ? 10.5 : 7.5;
          if (dRiver <= rHw) {
            const normR = dRiver / Math.max(1, rHw);
            const depth = 2.0 + (1.0 - normR * normR) * 4.5;
            h = Math.round(WATER_Y - depth);
            wTop = WATER_Y;
            kind = 4;
          } else if (dRiver < rHw + bankSpan && kind !== 1 && kind !== 5 && kind !== 6) {
            const bT = smooth01((dRiver - rHw) / bankSpan);
            const shoreY = 19.2;
            h = shoreY * (1.0 - bT) + Math.max(shoreY + 1.2, h) * bT;
          }
        }

        // Grade footpaths cleanly onto dry land
        if (wTop === 0 && kind !== 2) {
          for (let p = 0; p < mainPaths.length; p++) {
            const bb = mainPathBoxes[p];
            if (x < bb[0] || z < bb[1] || x > bb[2] || z > bb[3]) continue;
            const res = minDistToPolyline(x, z, mainPaths[p]);
            if (res.d < 6.5) {
              const pBlend = 1.0 - smooth01((res.d - 2.8) / 3.7);
              h = h * (1.0 - pBlend) + res.y * pBlend;
              if (res.d <= 2.9) kind = 1;
            }
          }
        }

        const topY = clamp(Math.round(h), 4, sizeY - 12);
        heightMap[colIdx] = topY;
        waterTopMap[colIdx] = wTop;
        surfKindMap[colIdx] = kind;
      }
    }

    // Precompute sakura tree centers early so fallen petal carpets bake right into the meadow grass!
    const companionSpecs = [
      { x:  28, z:   38, h: 42, spread: 13.5, seed: 11 }, // 1: SE of Taiko Bridge
      { x: -24, z:   34, h: 45, spread: 14.0, seed: 23 }, // 2: SW of Taiko Bridge / Hanami
      { x: -56, z:   42, h: 38, spread: 12.0, seed: 37 }, // 3: West Hanami Picnic Meadow
      { x: -46, z:  -44, h: 41, spread: 12.5, seed: 49 }, // 4: North of Tea Pavilion & Lake
      { x:  -9, z:  -46, h: 43, spread: 13.0, seed: 61 }, // 5: West of Central Shrine Stairs
      { x:  22, z:  -44, h: 41, spread: 12.5, seed: 73 }, // 6: East of Central Shrine Stairs
      { x:  60, z:    8, h: 45, spread: 13.5, seed: 89 }, // 7: Senbon Torii South Entrance
      { x:  63, z:  -26, h: 38, spread: 11.5, seed: 97 }, // 8: Senbon Torii Mid Slope
      { x: -30, z: -114, h: 43, spread: 13.0, seed: 109 }, // 9: Shrine Precinct West
      { x:  44, z: -122, h: 41, spread: 12.5, seed: 127 }, // 10: Shrine Precinct East
      { x:  92, z:   76, h: 39, spread: 12.0, seed: 139 }, // 11: East Iris Marsh Bank
      { x:  44, z:  114, h: 42, spread: 13.0, seed: 151 }, // 12: South River & Marsh Bend
      { x: -62, z:   96, h: 40, spread: 12.5, seed: 163 }, // 13: Overlooking Tanada Paddies
      { x: -116, z:  24, h: 36, spread: 11.5, seed: 181 }  // 14: West Hillside above Zen Garden
    ];

    // Fill watertight terrain columns & water bodies
    for (let gz = 0; gz < sizeZ; gz++) {
      const z = gz - halfZ;
      const rowOff = gz * sizeX;
      for (let gx = 0; gx < sizeX; gx++) {
        const x = gx - halfX;
        const colIdx = rowOff + gx;
        const topY = heightMap[colIdx];
        const wTop = waterTopMap[colIdx];
        const kind = surfKindMap[colIdx];

        // Minimum neighbor height guarantees 100% watertight cliff/step walls with zero holes
        let minNY = topY;
        if (gx > 0 && heightMap[colIdx - 1] < minNY) minNY = heightMap[colIdx - 1];
        if (gx + 1 < sizeX && heightMap[colIdx + 1] < minNY) minNY = heightMap[colIdx + 1];
        if (gz > 0 && heightMap[colIdx - sizeX] < minNY) minNY = heightMap[colIdx - sizeX];
        if (gz + 1 < sizeZ && heightMap[colIdx + sizeX] < minNY) minNY = heightMap[colIdx + sizeX];

        let startY = Math.max(0, Math.min(topY - 5, minNY - 2));
        const atRim = (gx === 0 || gx === sizeX - 1 || gz === 0 || gz === sizeZ - 1);
        if (atRim && topY >= 39) startY = Math.min(startY, 37);

        const hSeed = hash3(x, 7, z);
        const slope = topY - minNY;

        // Surface tag assignment
        if (wTop > topY) {
          world.setSurfaceTag(x, z, SURF.WATER);
        } else if (kind === 1 || kind === 3) {
          world.setSurfaceTag(x, z, SURF.STONE);
        } else if (kind === 2) {
          world.setSurfaceTag(x, z, SURF.SAND);
        } else {
          world.setSurfaceTag(x, z, SURF.GRASS);
        }

        for (let y = startY; y <= topY; y++) {
          let col = PAL.earthDark;
          let rough = 0.86;

          if (y < topY - 2) {
            col = (slope >= 3 || kind === 3)
              ? (hSeed > 0.5 ? PAL.cliffA : PAL.cliffB)
              : PAL.bedrock;
            rough = 0.88;
          } else if (y < topY) {
            if (slope >= 3 || kind === 3) {
              col = (wTop > 0 || z < -80 && x > 62) ? PAL.cliffWet : (hSeed > 0.5 ? PAL.cliffA : PAL.stoneDark);
              rough = (col === PAL.cliffWet) ? 0.35 : 0.84;
            } else {
              col = hSeed > 0.5 ? PAL.earthWarm : PAL.earthDark;
            }
          } else {
            // Top surface voxel
            if (kind === 4 || kind === 6 || kind === 5) {
              col = hSeed > 0.45 ? PAL.pebbleB : PAL.earthDark;
              rough = 0.75;
            } else if (kind === 2) {
              // Raked Karesansui Zen gravel waves along Z + concentric around Sanzen triad rocks
              const dR1 = Math.hypot(x - (-69), z - 4);
              const dR2 = Math.hypot(x - (-59), z - 9);
              const dR3 = Math.hypot(x - (-73), z - 12);
              const minDR = Math.min(dR1, dR2, dR3);
              let groove = false;
              if (minDR < 6.2) {
                groove = (Math.round(minDR * 1.6) & 1) === 0;
              } else {
                groove = ((x + 200) % 2) === 0;
              }
              col = groove ? PAL.sandGroove : PAL.sandLight;
              rough = 0.88;
            } else if (kind === 1) {
              // Flagstone masonry with subtle moss joints
              const blockHash = hash3((x >> 1) * 3, 19, (z >> 1) * 3);
              const seam = (((x + z * 2) & 3) === 0) && hSeed < 0.32;
              if (seam) col = PAL.mossA;
              else if (blockHash < 0.34) col = PAL.stoneA;
              else if (blockHash < 0.68) col = PAL.stoneB;
              else col = PAL.stoneC;
              rough = 0.78;
            } else if (kind === 3 || slope >= 4) {
              const nearSpray = (x > 64 && z < -78 && z > -126);
              if (nearSpray && hSeed < 0.6) {
                col = PAL.cliffWet;
                rough = 0.30;
              } else {
                col = hSeed < 0.25 ? PAL.mossA : (hSeed < 0.65 ? PAL.cliffA : PAL.cliffB);
                rough = 0.84;
              }
            } else if (topY <= WATER_Y + 1 && Math.abs(x - rCenterLUT[gz]) < rHalfWLUT[gz] + 3.8) {
              // Riverbank pebbles & wet moss
              col = hSeed < 0.35 ? PAL.mossA : (hSeed < 0.7 ? PAL.pebbleA : PAL.pebbleB);
              rough = 0.76;
            } else {
              // Natural meadow grass & mossy woodland floor
              const gPatch = fbm2(x * 0.075, z * 0.075, 2);
              col = lerpColor(PAL.grassShade, PAL.grassB, clamp(gPatch * 1.25 - 0.1, 0, 1));
              if (hSeed < 0.18) col = shiftColor(col, 0.03, -0.01, 0.02, -0.01);

              // Fallen pink sakura petal carpets beneath Hero Shimboku & companion cherry trees!
              let petalProb = 0;
              const dHero = Math.hypot(x - (-14), z - (-18));
              if (dHero < 28) {
                petalProb = Math.max(petalProb, (1.0 - dHero / 28) * 0.56);
              }
              for (let s = 0; s < companionSpecs.length; s++) {
                const sp = companionSpecs[s];
                const dxS = x - sp.x, dzS = z - sp.z;
                const d2 = dxS * dxS + dzS * dzS;
                const rMax = sp.spread + 3.5;
                if (d2 < rMax * rMax) {
                  const dS = Math.sqrt(d2);
                  petalProb = Math.max(petalProb, (1.0 - dS / rMax) * 0.42);
                }
              }
              if (petalProb > 0.04 && hash3(x * 3, 41, z * 3) < petalProb) {
                const pSel = hash3(x, 93, z);
                col = pSel < 0.4 ? PAL.petalFloorA : (pSel < 0.78 ? PAL.petalFloorB : PAL.petalFloorC);
              }
            }
          }

          world.set(x, y, z, col, MAT.OPAQUE, rough, 0);
        }

        // Fill water columns (river, central lake, plunge/mid pools, waterfalls, marsh, rice paddies)
        if (wTop > topY) {
          const depth = wTop - topY;
          for (let wy = topY + 1; wy <= wTop; wy++) {
            let wCol = PAL.waterMid;
            let foam = 0.03;

            if (kind === 5) {
              // Calm sky-mirror rice paddy
              wCol = PAL.waterPaddy;
              foam = 0.02;
            } else if (kind === 6) {
              // Shallow jade-aqua lotus & iris marsh
              wCol = PAL.waterShallow;
              foam = 0.04;
            } else if (z < -84 && x > 62) {
              // Waterfall cascades & mid/high gorge pools
              const isChute = (wTop !== 62 && wTop !== 38 && wTop !== WATER_Y);
              if (isChute) {
                wCol = PAL.waterCascade;
                foam = 0.88;
              } else {
                const dMidHit = Math.hypot(x - 90, z - (-109));
                wCol = depth >= 3 ? PAL.waterDeep : PAL.waterMid;
                foam = dMidHit < 5.5 ? clamp(1.0 - dMidHit / 5.5, 0.15, 0.92) : 0.12;
              }
            } else {
              // Main river & central reflection lake
              const dPlungeHit = Math.hypot(x - 80, z - (-86));
              if (depth >= 5) wCol = PAL.waterDeep;
              else if (depth >= 3) wCol = PAL.waterMid;
              else wCol = PAL.waterShallow;

              if (dPlungeHit < 9.5) {
                foam = clamp((1.0 - dPlungeHit / 9.5) * 0.95, 0.08, 0.95);
              } else if (depth <= 1 && hSeed > 0.62) {
                foam = 0.18;
              }
            }

            world.set(x, wy, z, wCol, MAT.WATER, 0.08, foam);
          }
        }
      }
    }

    // Helper to query terrain height quickly
    function groundAt(x, z) {
      const gx = clamp(Math.round(x) + halfX, 0, sizeX - 1);
      const gz = clamp(Math.round(z) + halfZ, 0, sizeZ - 1);
      return heightMap[gz * sizeX + gx];
    }

    // -------------------------------------------------------------------------
    // 3. PASS 2: ISHIGAKI SHRINE WALLS, CENTRAL STAIRCASE & WATERFALL GORGE
    // -------------------------------------------------------------------------

    // 3A. Battered Polygonal Ishigaki Dry-Stone Walls around Northern Shrine Plateau (x:-38..52, z:-142..-72, y=38)
    function setIshigakiVoxel(x, y, z) {
      const bh = hash3(Math.floor(x / 3), Math.floor(y / 2), Math.floor(z / 3));
      const moss = (y < 25 && hash3(x, y, z) < 0.36);
      const col = moss ? PAL.mossA : (bh < 0.3 ? PAL.stoneDark : (bh < 0.65 ? PAL.cliffA : PAL.stoneB));
      world.set(x, y, z, col, MAT.OPAQUE, 0.84, 0);
    }

    // South battered Ishigaki face (z around -72, leaving gaps for Central Stairs x=1..15 and Senbon Torii x=36..48)
    for (let x = -39; x <= 53; x++) {
      if ((x >= 2 && x <= 14) || (x >= 37 && x <= 47)) continue;
      const baseG = Math.min(20, groundAt(x, -68) - 2);
      for (let y = baseG; y <= 38; y++) {
        const batter = Math.floor((38 - y) * 0.24); // leans outward toward south at bottom
        for (let dz = -2; dz <= batter; dz++) {
          setIshigakiVoxel(x, y, -72 + dz);
        }
      }
      // Low stone parapet coping along south shrine terrace overlook (except openings)
      if (x >= -36 && x <= 50 && (x < 0 || x > 16) && (x < 35 || x > 49)) {
        world.set(x, 39, -72, PAL.stoneA, MAT.OPAQUE, 0.78, 0);
        if ((x % 6) === 0) world.set(x, 40, -72, PAL.stoneC, MAT.OPAQUE, 0.75, 0);
      }
    }

    // West (x = -38) & East (x = 52) battered Ishigaki walls
    for (let z = -142; z <= -72; z++) {
      // West wall (leave opening z = -100..-92 for Bamboo Trail entrance!)
      if (z < -100 || z > -92) {
        const wBase = Math.min(22, groundAt(-42, z) - 2);
        for (let y = wBase; y <= 38; y++) {
          const batter = Math.floor((38 - y) * 0.22);
          for (let dx = -batter; dx <= 1; dx++) {
            setIshigakiVoxel(-38 + dx, y, z);
          }
        }
      } else {
        // Gentle stone steps from Bamboo Trail (-43 -> -38) onto plateau y = 38
        for (let dx = -5; dx <= 0; dx++) {
          const sy = 38 + Math.floor(dx * 0.5);
          for (let y = sy - 4; y <= sy; y++) world.set(-38 + dx, y, z, PAL.stoneA, MAT.OPAQUE, 0.78, 0);
          world.setSurfaceTag(-38 + dx, z, SURF.STONE);
        }
      }

      // East wall
      const eBase = Math.min(24, groundAt(56, z) - 2);
      for (let y = eBase; y <= 38; y++) {
        const batter = Math.floor((38 - y) * 0.22);
        for (let dx = -1; dx <= batter; dx++) {
          setIshigakiVoxel(52 + dx, y, z);
        }
      }
    }

    // 3B. Grand Central Granite Staircase (x = 2..14, z = -42..-72, rising 1 voxel per 2 voxels of Z: y = 23 -> 38)
    // Plus gentle approach plaza & bottom steps z = -34..-42 (y = 21 -> 23)
    for (let z = -72; z <= -34; z++) {
      let stepY;
      if (z <= -42) {
        stepY = 38 - Math.floor((z - (-72)) / 2); // -72->38, -70->37, ..., -42->23
      } else {
        stepY = 23 - Math.floor((z - (-42)) / 4); // -42->23, -38->22, -34->21
      }
      for (let x = 0; x <= 16; x++) {
        const isCheek = (x <= 1 || x >= 15);
        const topV = isCheek ? stepY + 2 : stepY;
        const botV = Math.min(18, stepY - 6);
        for (let y = botV; y <= topV; y++) {
          const c = isCheek
            ? (y === topV ? PAL.stoneC : PAL.stoneDark)
            : (((x + z) & 1) ? PAL.stoneA : PAL.stoneC);
          world.set(x, y, z, c, MAT.OPAQUE, 0.76, 0);
        }
        world.clearBox(x, topV + 1, z, x, topV + 14, z);
        if (!isCheek) world.setSurfaceTag(x, z, SURF.STONE);
      }
    }

    // 3C. Vaulted Stone Gorge Arch Bridge carrying the Senbon Torii path over the waterfall stream (z = -57..-43)
    for (let z = -57; z <= -43; z++) {
      const tx = Math.round(toriiTrailX(z));
      const deckY = Math.round(toriiTrailY(z)); // ~ 33..36
      const u = (z - (-50)) / 7.0; // -1..1 across stream span
      const archSoffit = Math.round(deckY - 2 - (u * u) * 7.0); // vaulted arch opening above y=18 stream!

      for (let dx = -5; dx <= 5; dx++) {
        const x = tx + dx;
        const isParapet = Math.abs(dx) === 5;
        const yBot = (Math.abs(u) > 0.82) ? 16 : archSoffit;
        const yTop = isParapet ? deckY + 2 : deckY;
        for (let y = yBot; y <= yTop; y++) {
          const c = isParapet
            ? (y === yTop ? PAL.stoneC : PAL.stoneDark)
            : (((x + z) & 1) ? PAL.stoneA : PAL.stoneB);
          world.set(x, y, z, c, MAT.OPAQUE, 0.78, 0);
        }
        if (!isParapet) {
          world.setSurfaceTag(x, z, SURF.STONE);
          world.clearBox(x, deckY + 1, z, x, deckY + 15, z);
        }
      }
    }

    // 3D. Sculptural Two-Tier Gorge Waterfall Sheets & Mossy River Boulders
    function buildWaterfallVeil(x0, y0, z0, x1, y1, z1, halfW) {
      const steps = Math.max(Math.abs(y0 - y1), Math.abs(z1 - z0)) * 2;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const cx = x0 + (x1 - x0) * t;
        const cz = z0 + (z1 - z0) * t;
        // Parabolic gravity drop curve
        const cy = y0 + (y1 - y0) * (0.25 * t + 0.75 * t * t);
        for (let w = -halfW; w <= halfW; w++) {
          const wx = Math.round(cx + w);
          const wz = Math.round(cz + (Math.abs(w) * 0.18));
          const wy = Math.round(cy);
          // Wet dark basalt backing behind waterfall veil
          world.set(wx, wy - 1, wz - 1, PAL.cliffWet, MAT.OPAQUE, 0.25, 0);
          world.set(wx, wy - 2, wz - 1, PAL.cliffB, MAT.OPAQUE, 0.75, 0);
          // Cascading whitewater ribbon
          const edgeFoam = (Math.abs(w) >= halfW - 1 || t > 0.75 || t < 0.15) ? 0.96 : 0.78;
          world.set(wx, wy, wz, PAL.waterCascade, MAT.WATER, 0.06, edgeFoam);
          if (t > 0.2 && t < 0.92) {
            world.set(wx, wy + 1, wz, PAL.waterCascade, MAT.WATER, 0.06, 0.92);
          }
        }
      }
    }
    // Tier 1: Top (96, 62, -122) -> Mid Pool (88, 38, -104)
    buildWaterfallVeil(96, 62, -122, 89, 38, -107, 3);
    // Tier 2: Mid Pool lip (85, 38, -96) -> Plunge Pool (78, 18, -84)
    buildWaterfallVeil(85, 38, -96, 79, 18, -85, 4);

    // Framing gorge boulders around plunge & mid pools
    const gorgeBoulders = [
      [68, 21, -86, 4.5, 4.0, 4.5],
      [90, 21, -82, 5.0, 4.5, 4.5],
      [75, 39, -104, 4.2, 3.8, 4.2],
      [99, 40, -102, 4.8, 4.5, 4.5],
      [62, 20, -68, 3.6, 2.8, 3.6],
      [38, 19, -36, 3.2, 2.4, 3.2]
    ];
    for (const [bx, by, bz, rx, ry, rz] of gorgeBoulders) {
      world.fillEllipsoid(bx, by, bz, rx, ry, rz, (x, y, z) => {
        return (y > by + ry * 0.35) ? PAL.mossA : (hash3(x, y, z) > 0.5 ? PAL.cliffA : PAL.cliffB);
      }, MAT.OPAQUE, 0.82, 0, 0.24);
    }

    // Young green rice shoots in Tanada paddies
    for (let z = 62; z <= 132; z += 3) {
      for (let x = -138; x <= -74; x += 3) {
        const colIdx = (z + halfZ) * sizeX + (x + halfX);
        if (surfKindMap[colIdx] === 5 && waterTopMap[colIdx] > 0) {
          const wy = waterTopMap[colIdx];
          if (hash3(x, 11, z) < 0.72) {
            world.set(x, wy + 1, z, 0x7bc64d, MAT.FOLIAGE, 0.65, 0.45);
          }
        }
      }
    }

    // -------------------------------------------------------------------------
    // 4. PASS 3: GRAND TAIKO-BASHI BRIDGE, YATSUHASHI MARSH & SENBON TORII
    // -------------------------------------------------------------------------

    // 4A. Grand Arched Vermilion Taiko-bashi Bridge (x = -17..41, z = 22..30, center x = 12)
    // Max rise: 7 voxels over 29 voxels (1 voxel step every ~4 voxels — effortless walking!)
    const bridgeX0 = -17, bridgeX1 = 41, bridgeCx = 12;
    const bridgeHalfSpan = 29;
    function taikoDeckY(x) {
      const u = clamp((x - bridgeCx) / bridgeHalfSpan, -1, 1);
      return Math.round(21 + 7.0 * (1.0 - u * u));
    }

    for (let x = bridgeX0; x <= bridgeX1; x++) {
      const dy = taikoDeckY(x);
      // Clear any bank overhang above deck
      world.clearBox(x, dy + 1, 21, x, dy + 16, 31);

      // Curved vermilion structural arch ribs beneath deck
      for (const ribZ of [22, 26, 30]) {
        world.set(x, dy - 1, ribZ, PAL.vermilionDeep, MAT.OPAQUE, 0.42, 0);
        if (x > bridgeX0 + 2 && x < bridgeX1 - 2) {
          world.set(x, dy - 2, ribZ, PAL.vermilionDeep, MAT.OPAQUE, 0.42, 0);
        }
      }

      // Bridge piers down into riverbed at x = 1 and x = 23
      if (x === 1 || x === 23) {
        for (const pz of [23, 29]) {
          for (let py = 12; py < dy; py++) {
            world.set(x, py, pz, py <= WATER_Y + 1 ? PAL.stoneDark : PAL.timberDark, MAT.OPAQUE, 0.72, 0);
          }
        }
      }

      // Stone abutments at bridge ends
      if (x <= bridgeX0 + 2 || x >= bridgeX1 - 2) {
        for (let z = 22; z <= 30; z++) {
          for (let py = 17; py <= dy; py++) {
            world.set(x, py, z, PAL.stoneA, MAT.OPAQUE, 0.78, 0);
          }
        }
      }

      // Hinoki plank walkable deck (z = 23..29, 7 voxels clear width!)
      for (let z = 23; z <= 29; z++) {
        const plankCol = ((x & 1) === 0) ? PAL.hinoki : PAL.hinokiLight;
        world.set(x, dy, z, plankCol, MAT.OPAQUE, 0.62, 0);
        world.setSurfaceTag(x, z, SURF.WOOD);
      }

      // Vermilion Koran railings along z = 22 and z = 30
      const isPost = (x === bridgeX0 + 1 || x === bridgeX1 - 1 || ((x - bridgeCx) % 7 === 0));
      for (const rz of [22, 30]) {
        world.set(x, dy, rz, PAL.vermilion, MAT.OPAQUE, 0.36, 0);
        world.set(x, dy + 1, rz, PAL.vermilionDeep, MAT.OPAQUE, 0.38, 0);
        world.set(x, dy + 3, rz, PAL.vermilionBright, MAT.OPAQUE, 0.34, 0);
        if (isPost) {
          world.set(x, dy + 2, rz, PAL.vermilion, MAT.OPAQUE, 0.36, 0);
          world.set(x, dy + 4, rz, PAL.lacquerBlack, MAT.OPAQUE, 0.35, 0);
          // Gleaming brass Giboshi onion finials on primary posts
          if (x === bridgeX0 + 1 || x === bridgeX1 - 1 || Math.abs(x - bridgeCx) === 7 || x === bridgeCx) {
            world.set(x, dy + 5, rz, PAL.gold, MAT.OPAQUE, 0.20, 0.90);
          }
        }
      }
    }

    // 4B. Wooden Yatsuhashi (Eight-Plank Zigzag Bridge) across SE Lotus & Purple Iris Marsh
    // Segments: (36, 48) -> (66, 64) -> (54, 86) -> (82, 102) at y = 20
    const yatsuMask = new Uint8Array(sizeX * sizeZ);

    function buildYatsuSegment(ax, az, bx, bz) {
      const len = Math.hypot(bx - ax, bz - az);
      const steps = Math.ceil(len * 2.5);
      const nx = -(bz - az) / len;
      const nz = (bx - ax) / len;

      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const cx = ax + (bx - ax) * t;
        const cz = az + (bz - az) * t;
        const isPile = (i % 14 === 0 || i === 0 || i === steps);

        for (let w = -2.6; w <= 2.6; w += 0.45) {
          const px = Math.round(cx + nx * w);
          const pz = Math.round(cz + nz * w);
          const mIdx = (pz + halfZ) * sizeX + (px + halfX);
          yatsuMask[mIdx] = 1;

          const col = (((px + pz) & 1) === 0) ? PAL.hinoki : PAL.hinokiDark;
          world.set(px, 20, pz, col, MAT.OPAQUE, 0.68, 0);
          world.clearBox(px, 21, pz, px, 32, pz);
          world.setSurfaceTag(px, pz, SURF.WOOD);

          if (isPile && Math.abs(Math.abs(w) - 2.0) < 0.45) {
            for (let py = 15; py <= 19; py++) {
              world.set(px, py, pz, PAL.timberDark, MAT.OPAQUE, 0.80, 0);
            }
          }
        }
      }
    }

    for (let s = 0; s < yatsuhashiPts.length - 1; s++) {
      buildYatsuSegment(
        yatsuhashiPts[s][0], yatsuhashiPts[s][1],
        yatsuhashiPts[s + 1][0], yatsuhashiPts[s + 1][1]
      );
    }
    // Wide scenic wooden viewing turn-deck at (54, 86) for Iris Marsh landmark
    for (let dz = -4; dz <= 4; dz++) {
      for (let dx = -4; dx <= 4; dx++) {
        const px = 54 + dx, pz = 86 + dz;
        yatsuMask[(pz + halfZ) * sizeX + (px + halfX)] = 1;
        const isEdge = (Math.abs(dx) === 4 && Math.abs(dz) === 4);
        world.set(px, 20, pz, ((dx + dz) & 1) ? PAL.hinoki : PAL.hinokiLight, MAT.OPAQUE, 0.65, 0);
        world.clearBox(px, 21, pz, px, 32, pz);
        world.setSurfaceTag(px, pz, SURF.WOOD);
        if (isEdge) {
          for (let py = 15; py <= 19; py++) world.set(px, py, pz, PAL.timberDark, MAT.OPAQUE, 0.8, 0);
        }
      }
    }
    // Gentle connection ramps at (36, 48) and (82, 102)
    for (const [rx, rz] of [[36, 46], [84, 103]]) {
      for (let dz = -2; dz <= 2; dz++) {
        for (let dx = -2; dx <= 2; dx++) {
          world.set(rx + dx, 20, rz + dz, PAL.stoneA, MAT.OPAQUE, 0.78, 0);
          world.setSurfaceTag(rx + dx, rz + dz, SURF.STONE);
        }
      }
    }

    // Populate SE Marsh with Floating Lily Pads, Pink Lotuses & Purple Kakitsubata Iris Clusters!
    function clearOfYatsu(cx, cz, pad) {
      for (let dz = -pad; dz <= pad; dz++) {
        for (let dx = -pad; dx <= pad; dx++) {
          const gx = cx + dx + halfX, gz = cz + dz + halfZ;
          if (gx >= 0 && gx < sizeX && gz >= 0 && gz < sizeZ) {
            if (yatsuMask[gz * sizeX + gx]) return false;
          }
        }
      }
      return true;
    }

    for (let z = 49; z <= 110; z += 3) {
      for (let x = 41; x <= 103; x += 3) {
        const jx = x + Math.round((hash3(x, 3, z) - 0.5) * 2);
        const jz = z + Math.round((hash3(x, 5, z) - 0.5) * 2);
        const mIdx = (jz + halfZ) * sizeX + (jx + halfX);
        if (waterTopMap[mIdx] !== WATER_Y || !clearOfYatsu(jx, jz, 3)) continue;

        const r = hash3(jx, 17, jz);
        if (r < 0.30) {
          // Purple Kakitsubata Iris cluster (leaves + 0x6b3fa0 / 0x8c5cd9 blossoms!)
          for (let k = 0; k < 5; k++) {
            const ox = jx + ((k % 3) - 1);
            const oz = jz + (Math.floor(k / 3) - 1);
            if (!clearOfYatsu(ox, oz, 1)) continue;
            const stemH = 2 + (k & 1);
            for (let sy = 1; sy <= stemH; sy++) {
              world.set(ox, WATER_Y + sy, oz, PAL.reedGreen, MAT.FOLIAGE, 0.62, 0.55);
            }
            const irisCol = (k % 2 === 0) ? PAL.irisDeep : (k === 1 ? PAL.irisHighlight : PAL.irisLight);
            world.set(ox, WATER_Y + stemH + 1, oz, irisCol, MAT.FOLIAGE, 0.50, 0.72);
          }
        } else if (r < 0.54) {
          // Floating circular lily pad + blooming pink/white sacred lotus
          for (let dz = -1; dz <= 1; dz++) {
            for (let dx = -1; dx <= 1; dx++) {
              if (dx === 1 && dz === 1) continue; // classic notch in lily pad!
              if (!clearOfYatsu(jx + dx, jz + dz, 1)) continue;
              const padC = ((dx + dz) & 1) ? PAL.lilyPadA : PAL.lilyPadB;
              world.set(jx + dx, WATER_Y + 1, jz + dz, padC, MAT.FOLIAGE, 0.58, 0.14);
            }
          }
          if (hash3(jx, 29, jz) < 0.68) {
            const lCol = hash3(jx, 31, jz) < 0.72 ? PAL.lotusPink : PAL.lotusWhite;
            world.set(jx, WATER_Y + 2, jz, lCol, MAT.BLOSSOM, 0.48, 0.32);
          }
        }
      }
    }

    // 4C. Senbon Torii: 9 Ornate Vermilion Myojin Torii Gates climbing z = 16 -> -66
    function buildMyojinTorii(cx, baseY, cz, hasShimenawa) {
      // Clear generous walkthrough portal (11 voxels wide x 14 voxels high!)
      world.clearBox(cx - 5, baseY + 1, cz - 2, cx + 5, baseY + 14, cz + 2);

      // Left & right pillars at cx - 6 and cx + 6 (clear opening = cx-5..cx+5 = 11 voxels!)
      for (const side of [-1, 1]) {
        const px = cx + side * 6;
        // Ground foundation pad under pillar on sloped hillside
        for (let py = baseY - 4; py <= baseY; py++) {
          world.fillBox(px - 1, py, cz - 1, px + 1, py, cz + 1, PAL.stoneDark, MAT.OPAQUE, 0.82, 0);
        }
        // Black Nemaki protective base sleeves (baseY + 1 .. baseY + 3)
        world.fillBox(px, baseY + 1, cz - 1, px, baseY + 3, cz + 1, PAL.lacquerBlack, MAT.OPAQUE, 0.40, 0);
        world.fillBox(px - 1, baseY + 1, cz, px + 1, baseY + 3, cz, PAL.lacquerBlack, MAT.OPAQUE, 0.40, 0);

        // Vermilion cylindrical-cross Hashira pillars (baseY + 4 .. baseY + 17)
        for (let y = baseY + 4; y <= baseY + 17; y++) {
          world.set(px, y, cz, PAL.vermilion, MAT.OPAQUE, 0.35, 0);
          if (y <= baseY + 14) {
            world.set(px, y, cz - 1, PAL.vermilionDeep, MAT.OPAQUE, 0.38, 0);
            world.set(px, y, cz + 1, PAL.vermilionDeep, MAT.OPAQUE, 0.38, 0);
          }
        }
      }

      // Nuki lower vermilion crossbeam at baseY + 15 (14 voxels clear headroom underneath!)
      world.fillBox(cx - 8, baseY + 15, cz, cx + 8, baseY + 15, cz, PAL.vermilionBright, MAT.OPAQUE, 0.35, 0);
      world.set(cx - 8, baseY + 15, cz, PAL.lacquerBlack, MAT.OPAQUE, 0.38, 0);
      world.set(cx + 8, baseY + 15, cz, PAL.lacquerBlack, MAT.OPAQUE, 0.38, 0);

      // Gakuzuka center tablet & gilded shrine inscription plaque
      world.fillBox(cx, baseY + 15, cz - 1, cx, baseY + 17, cz + 1, PAL.lacquerBlack, MAT.OPAQUE, 0.36, 0);
      world.set(cx, baseY + 16, cz + 1, PAL.gold, MAT.OPAQUE, 0.22, 0.88);
      world.set(cx, baseY + 16, cz - 1, PAL.gold, MAT.OPAQUE, 0.22, 0.88);

      // Shimaki vermilion tie-beam & upturned charcoal-black Kasagi top lintel
      for (let dx = -10; dx <= 10; dx++) {
        const lift = Math.abs(dx) >= 9 ? 2 : (Math.abs(dx) >= 7 ? 1 : 0);
        if (Math.abs(dx) <= 9) {
          world.fillBox(cx + dx, baseY + 17 + Math.max(0, lift - 1), cz - 1, cx + dx, baseY + 17 + Math.max(0, lift - 1), cz + 1, PAL.vermilion, MAT.OPAQUE, 0.35, 0);
        }
        world.fillBox(cx + dx, baseY + 18 + lift, cz - 1, cx + dx, baseY + 18 + lift, cz + 1, PAL.lacquerBlack, MAT.OPAQUE, 0.36, 0);
      }

      // Braided Shimenawa sacred straw rope & white paper Shide on first & last gates (clear height >= 12!)
      if (hasShimenawa) {
        for (let dx = -5; dx <= 5; dx++) {
          const sag = Math.abs(dx) <= 2 ? 0 : 1;
          const ry = baseY + 13 + sag;
          world.set(cx + dx, ry, cz, PAL.ropeStraw, MAT.OPAQUE, 0.82, 0);
          if (dx === -3 || dx === 0 || dx === 3) {
            world.set(cx + dx, ry - 1, cz, 0xfaf7f2, MAT.OPAQUE, 0.72, 0); // white shide
          }
        }
      }
    }

    for (let k = 0; k < 9; k++) {
      const gz = Math.round(16 - k * 10.25); // 16, 6, -4, -15, -25, -35, -46, -56, -66
      const gx = Math.round(toriiTrailX(gz));
      const gy = Math.round(toriiTrailY(gz));
      // Ensure smooth stone tread pad across each Torii threshold
      for (let dz = -2; dz <= 2; dz++) {
        for (let dx = -5; dx <= 5; dx++) {
          const sy = Math.round(toriiTrailY(gz + dz));
          world.set(gx + dx, sy, gz + dz, ((dx + dz) & 1) ? PAL.stoneA : PAL.stoneC, MAT.OPAQUE, 0.76, 0);
          world.setSurfaceTag(gx + dx, gz + dz, SURF.STONE);
        }
      }
      buildMyojinTorii(gx, gy, gz, k === 0 || k === 8);
    }

    // -------------------------------------------------------------------------
    // 5. PASS 4: NORTHERN SHINTO SHRINE PRECINCT, TEA HOUSE, ZEN GARDEN & HANAMI
    // -------------------------------------------------------------------------
    const lanternLights = [];

    // Helper: Carved Kasuga Stone Lantern (Toro)
    function buildKasugaLantern(cx, baseY, cz, addPointLight = false, lightDist = 12) {
      // Solid stone plinth
      for (let y = baseY - 2; y <= baseY; y++) {
        world.fillBox(cx - 1, y, cz - 1, cx + 1, y, cz + 1, PAL.stoneDark, MAT.OPAQUE, 0.84, 0);
      }
      world.fillBox(cx - 1, baseY + 1, cz - 1, cx + 1, baseY + 1, cz + 1, PAL.stoneA, MAT.OPAQUE, 0.80, 0);
      world.set(cx, baseY + 2, cz, PAL.stoneB, MAT.OPAQUE, 0.80, 0);
      world.set(cx, baseY + 3, cz, PAL.stoneA, MAT.OPAQUE, 0.80, 0);
      world.fillBox(cx - 1, baseY + 4, cz - 1, cx + 1, baseY + 4, cz + 1, PAL.stoneC, MAT.OPAQUE, 0.78, 0);
      // Glowing Hibukuro firebox
      world.set(cx, baseY + 5, cz, PAL.lanternGlow, MAT.EMISSIVE, 0.35, 0.98);
      // Curved mossy Kasa stone roof & Hoju jewel finial
      for (let dz = -1; dz <= 1; dz++) {
        for (let dx = -1; dx <= 1; dx++) {
          const c = (Math.abs(dx) + Math.abs(dz) === 2) ? PAL.mossA : PAL.stoneDark;
          world.set(cx + dx, baseY + 6, cz + dz, c, MAT.OPAQUE, 0.82, 0);
        }
      }
      world.set(cx, baseY + 7, cz, PAL.stoneC, MAT.OPAQUE, 0.78, 0);

      if (addPointLight) {
        const wp = world.toWorld(cx + 0.5, baseY + 5.5, cz + 0.5);
        lanternLights.push({ pos: wp, color: 0xffaa4c, distance: lightDist });
      }
    }

    // 5A. Northern Shrine Precinct Flagstone Courtyard & Guardian Komainu
    // Paved stone court leading from Central Stairs (x=2..14, z=-72) & Senbon Torii (x=42, z=-70) to Haiden & Shoro
    for (let z = -103; z <= -72; z++) {
      for (let x = -28; x <= 46; x++) {
        const inMainAxis = (x >= -2 && x <= 18);
        const inCrossWalk = (z >= -96 && z <= -86);
        const inToriiWalk = (x >= 35 && x <= 45 && z >= -98);
        if (inMainAxis || inCrossWalk || inToriiWalk) {
          const c = (((x >> 1) + (z >> 1)) & 1) ? PAL.stoneA : PAL.stoneC;
          world.set(x, 38, z, c, MAT.OPAQUE, 0.76, 0);
          world.setSurfaceTag(x, z, SURF.STONE);
        }
      }
    }

    // Pair of carved granite Komainu guardian statues flanking the shrine approach at (-3, -78) & (19, -78)
    for (const kx of [-3, 19]) {
      world.fillBox(kx - 1, 39, -79, kx + 1, 40, -77, PAL.stoneDark, MAT.OPAQUE, 0.82, 0);
      world.fillBox(kx, 41, -78, kx, 42, -77, PAL.stoneC, MAT.OPAQUE, 0.76, 0);
      world.set(kx, 43, -77, PAL.stoneA, MAT.OPAQUE, 0.74, 0); // raised head facing South
      world.set(kx, 42, -79, PAL.stoneA, MAT.OPAQUE, 0.76, 0); // curled tail
    }

    // 5B. Grand Haiden Shrine Worship Hall (x: -16..32, z: -134..-102, center x = 8, plateau y = 38)
    // Raised stone podium (y = 39..40) & hinoki veranda (y = 41)
    world.fillBox(-16, 39, -134, 32, 40, -102, (x, y, z) => {
      return ((x + z + y) & 1) ? PAL.stoneDark : PAL.stoneB;
    }, MAT.OPAQUE, 0.80, 0);

    // Broad worship steps on South front (x = 2..14, z = -98..-102, rising 38 -> 41)
    for (let z = -102; z <= -98; z++) {
      const sy = 41 - Math.floor((z - (-102)) * 0.75);
      for (let x = 2; x <= 14; x++) {
        for (let y = 38; y <= sy; y++) {
          world.set(x, y, z, (x === 2 || x === 14) ? PAL.stoneDark : PAL.hinoki, MAT.OPAQUE, 0.68, 0);
        }
        world.setSurfaceTag(x, z, SURF.WOOD);
      }
    }

    // Polished Hinoki Engawa veranda & sanctuary floor at y = 41
    for (let z = -133; z <= -103; z++) {
      for (let x = -15; x <= 31; x++) {
        const insideSanctuary = (x >= -10 && x <= 26 && z >= -129 && z <= -109);
        const col = insideSanctuary
          ? (((x + z) & 1) ? 0x8d9b62 : 0x99a86d) // tatami sanctuary
          : ((x & 1) ? PAL.hinoki : PAL.hinokiLight);
        world.set(x, 41, z, col, MAT.OPAQUE, 0.62, 0);
        world.setSurfaceTag(x, z, SURF.WOOD);
      }
    }

    // Veranda vermilion Koran railings (y = 42..43, open at front steps x = 3..13)
    for (let x = -15; x <= 31; x++) {
      for (const rz of [-133, -103]) {
        if (rz === -103 && x >= 3 && x <= 13) continue;
        world.set(x, 42, rz, PAL.vermilionDeep, MAT.OPAQUE, 0.38, 0);
        world.set(x, 43, rz, PAL.vermilion, MAT.OPAQUE, 0.35, 0);
        if ((x - 8) % 6 === 0 || x === -15 || x === 31) {
          world.set(x, 44, rz, PAL.gold, MAT.OPAQUE, 0.22, 0.88);
        }
      }
    }
    for (let z = -133; z <= -103; z++) {
      for (const rx of [-15, 31]) {
        world.set(rx, 42, z, PAL.vermilionDeep, MAT.OPAQUE, 0.38, 0);
        world.set(rx, 43, z, PAL.vermilion, MAT.OPAQUE, 0.35, 0);
      }
    }

    // White shikku plaster & dark lattice sanctuary walls (x = -11..27, z = -130..-108, y = 42..53)
    // Leaving grand 9-voxel-wide x 12-voxel-high central front worship opening (x = 4..12, z = -108)!
    for (let y = 42; y <= 53; y++) {
      const isBeam = (y === 42 || y === 47 || y === 52 || y === 53);
      for (let x = -11; x <= 27; x++) {
        // Rear North wall (z = -130)
        const cNorth = isBeam ? PAL.timberDark : PAL.plaster;
        world.set(x, y, -130, cNorth, MAT.OPAQUE, 0.78, 0);

        // Front South wall (z = -108), open at x = 4..12 (y = 42..51)
        if (x < 4 || x > 12 || y >= 52) {
          let cFront = isBeam ? PAL.timberDark : PAL.plaster;
          if (!isBeam && y >= 45 && y <= 50 && ((x >= -7 && x <= -1) || (x >= 17 && x <= 23))) {
            cFront = (x & 1) ? PAL.timberDark : PAL.shojiGlow;
            const matT = (x & 1) ? MAT.OPAQUE : MAT.EMISSIVE;
            world.set(x, y, -108, cFront, matT, 0.45, matT === MAT.EMISSIVE ? 0.65 : 0);
            continue;
          }
          world.set(x, y, -108, cFront, MAT.OPAQUE, 0.76, 0);
        }
      }
      for (let z = -130; z <= -108; z++) {
        for (const wx of [-11, 27]) {
          const isLattice = (!isBeam && y >= 45 && y <= 50 && z >= -124 && z <= -114);
          if (isLattice && (z & 1) === 0) {
            world.set(wx, y, z, PAL.shojiGlow, MAT.EMISSIVE, 0.45, 0.60);
          } else {
            world.set(wx, y, z, (isBeam || isLattice) ? PAL.timberDark : PAL.plaster, MAT.OPAQUE, 0.78, 0);
          }
        }
      }
    }

    // Vermilion structural shrine columns (y = 42..53)
    const haidenColsX = [-14, -11, -3, 3, 13, 19, 27, 30];
    const haidenColsZ = [-132, -130, -119, -108, -104];
    for (const cx of haidenColsX) {
      for (const cz of haidenColsZ) {
        const onPerimeter = (cz === -104 || cz === -132 || cx === -14 || cx === 30 || cz === -108 || cz === -130);
        if (!onPerimeter) continue;
        for (let y = 42; y <= 53; y++) {
          world.set(cx, y, cz, y === 42 ? PAL.lacquerBlack : PAL.vermilion, MAT.OPAQUE, 0.35, 0);
        }
      }
    }

    // Sacred interior altar (x = 5..11, z = -126..-123), golden Kagami mirror & flanking Andon lanterns
    world.fillBox(5, 42, -126, 11, 44, -123, PAL.lacquerBlack, MAT.OPAQUE, 0.32, 0);
    world.fillBox(6, 45, -125, 10, 45, -124, PAL.vermilion, MAT.OPAQUE, 0.35, 0);
    // Golden sacred mirror (Kagami)
    world.fillBox(7, 46, -125, 9, 48, -125, PAL.gold, MAT.OPAQUE, 0.16, 0.94);
    // Warm interior Andon shrine lanterns flanking altar
    for (const ax of [1, 15]) {
      world.fillBox(ax, 42, -122, ax, 43, -122, PAL.timberDark, MAT.OPAQUE, 0.75, 0);
      world.fillBox(ax, 44, -122, ax, 45, -122, PAL.lanternGlow, MAT.EMISSIVE, 0.35, 0.95);
      world.set(ax, 46, -122, PAL.lacquerBlack, MAT.OPAQUE, 0.45, 0);
    }

    // Wooden Saisen-bako slatted offering box (x = 6..10, y = 42..43, z = -108..-107) & overhead Shimenawa + Suzu bell
    for (let x = 6; x <= 10; x++) {
      world.fillBox(x, 42, -108, x, 43, -107, (x & 1) ? PAL.hinokiDark : PAL.hinoki, MAT.OPAQUE, 0.65, 0);
    }
    // Overhead braided Shimenawa at y = 52..53, z = -107 (11 voxels above veranda floor y = 41!)
    for (let x = 3; x <= 13; x++) {
      const thick = (x >= 6 && x <= 10) ? 1 : 0;
      world.fillBox(x, 52, -107, x, 52 + thick, -107, PAL.ropeStraw, MAT.OPAQUE, 0.82, 0);
      if (x === 5 || x === 8 || x === 11) {
        world.set(x, 51, -107, 0xfaf7f2, MAT.OPAQUE, 0.72, 0);
      }
    }
    world.set(8, 51, -106, PAL.gold, MAT.OPAQUE, 0.20, 0.90); // brass suzu bell

    // Sweeping Irimoya Kawara Roof over Haiden (y = 54..68, x: -20..36, z: -138..-98)
    for (let ry = 0; ry <= 14; ry++) {
      const y = 54 + ry;
      const shrinkZ = Math.floor(ry * 1.15);
      const shrinkX = ry <= 6 ? Math.floor(ry * 1.05) : 6; // hip lower, gable upper (classic Irimoya!)
      const zMin = -138 + shrinkZ, zMax = -98 - shrinkZ;
      const xMin = -20 + shrinkX, xMax = 36 - shrinkX;
      if (zMin > zMax || xMin > xMax) break;

      for (let z = zMin; z <= zMax; z++) {
        for (let x = xMin; x <= xMax; x++) {
          const onShell = (z <= zMin + 1 || z >= zMax - 1 || x <= xMin + 1 || x >= xMax - 1 || ry >= 13);
          if (!onShell) {
            // White plaster & dark timber Irimoya gable triangles on East/West ends
            if (ry > 6 && (x === xMin + 2 || x === xMax - 2)) {
              world.set(x, y, z, PAL.plaster, MAT.OPAQUE, 0.80, 0);
            }
            continue;
          }
          // Upturned corner eaves
          const cornerDist = Math.max(0, 5 - Math.hypot(Math.min(x - xMin, xMax - x), Math.min(z - zMin, zMax - z)));
          const lift = ry <= 2 ? Math.floor(cornerDist * 0.45) : 0;
          const isRib = ((x & 1) === 0);
          const col = (ry >= 13) ? PAL.kawaraRidge : (isRib ? PAL.kawaraA : PAL.kawaraB);
          world.set(x, y + lift, z, col, MAT.OPAQUE, 0.42, 0.14);
        }
      }
    }
    // Main ridge beam (y = 68..69, x = -12..28, z = -118), 5 golden-capped Katsuogi logs & forked Chigi finials!
    world.fillBox(-13, 68, -119, 29, 69, -117, PAL.kawaraRidge, MAT.OPAQUE, 0.42, 0.16);
    for (const kx of [-6, 1, 8, 15, 22]) {
      world.fillBox(kx, 70, -120, kx, 70, -116, PAL.timberDark, MAT.OPAQUE, 0.50, 0.2);
      world.set(kx, 70, -120, PAL.gold, MAT.OPAQUE, 0.20, 0.90);
      world.set(kx, 70, -116, PAL.gold, MAT.OPAQUE, 0.20, 0.90);
    }
    // Forked golden Chigi horns at West (-12) and East (28) ridge ends
    for (const cx of [-12, 28]) {
      for (let s = 1; s <= 4; s++) {
        world.set(cx, 69 + s, -118 - s, PAL.gold, MAT.OPAQUE, 0.20, 0.90);
        world.set(cx, 69 + s, -118 + s, PAL.gold, MAT.OPAQUE, 0.20, 0.90);
      }
    }
    // Front entrance Chidori-hafuga gable over central steps (x = 2..14, z = -103..-99, y = 55..59)
    for (let gy = 0; gy <= 4; gy++) {
      for (let x = 2 + gy; x <= 14 - gy; x++) {
        const isEdge = (x === 2 + gy || x === 14 - gy || gy === 4);
        world.set(x, 55 + gy, -100, isEdge ? PAL.kawaraRidge : PAL.plaster, MAT.OPAQUE, 0.55, 0);
      }
    }
    world.set(8, 59, -99, PAL.gold, MAT.OPAQUE, 0.20, 0.90);

    // 5C. Chozuya Water Purification Pavilion at (-26, -86)
    world.fillBox(-31, 38, -91, -21, 38, -81, PAL.stoneB, MAT.OPAQUE, 0.78, 0);
    for (const px of [-30, -22]) {
      for (const pz of [-90, -82]) {
        world.fillBox(px, 39, pz, px, 49, pz, PAL.hinokiDark, MAT.OPAQUE, 0.68, 0);
      }
    }
    // Carved granite water basin (-28..-24, -88..-84)
    world.fillBox(-28, 39, -88, -24, 40, -84, PAL.stoneDark, MAT.OPAQUE, 0.80, 0);
    world.fillBox(-27, 40, -87, -25, 40, -85, PAL.waterShallow, MAT.WATER, 0.08, 0.35);
    world.fillBox(-26, 41, -88, -26, 42, -88, PAL.bambooNode, MAT.OPAQUE, 0.65, 0); // bamboo spout
    world.set(-26, 41, -87, PAL.waterCascade, MAT.WATER, 0.06, 0.85);
    // Hipped kawara roof (y = 50..54, 11 voxels clear headroom!)
    for (let ry = 0; ry <= 4; ry++) {
      world.fillBox(-32 + ry, 50 + ry, -92 + ry, -20 - ry, 50 + ry, -80 - ry, ry === 4 ? PAL.kawaraRidge : PAL.kawaraA, MAT.OPAQUE, 0.44, 0.12);
    }

    // 5D. Ema-kake Wooden Wishing Plaque Rack at (28, -84)
    for (const px of [23, 33]) {
      world.fillBox(px, 39, -84, px, 48, -84, PAL.timberDark, MAT.OPAQUE, 0.72, 0);
    }
    world.fillBox(22, 49, -85, 34, 49, -83, PAL.kawaraA, MAT.OPAQUE, 0.48, 0.1);
    world.fillBox(23, 50, -84, 33, 50, -84, PAL.kawaraRidge, MAT.OPAQUE, 0.48, 0.1);
    for (const ry of [42, 44, 46]) {
      world.fillBox(24, ry, -84, 32, ry, -84, PAL.hinokiDark, MAT.OPAQUE, 0.70, 0);
      for (let x = 24; x <= 32; x++) {
        if ((x + ry) % 2 === 0) {
          const emaC = ((x * 3 + ry) % 5 === 0) ? PAL.petalFloorA : 0xe9cb96;
          world.set(x, ry - 1, -84, emaC, MAT.OPAQUE, 0.68, 0);
        }
      }
    }

    // 5E. Interactive Shoro Bell Tower Pavilion (x: 32..44, z: -108..-96, center (38, -102))
    // Stone base y = 39; 4 corner posts y = 40..51; sweeping roof y = 52..59; OPEN AIR inside (38, 40..50, -102)!
    world.fillBox(32, 39, -108, 44, 39, -96, (x, y, z) => {
      return ((x + z) & 1) ? PAL.stoneA : PAL.stoneDark;
    }, MAT.OPAQUE, 0.78, 0);
    for (let z = -108; z <= -96; z++) {
      for (let x = 32; x <= 44; x++) world.setSurfaceTag(x, z, SURF.STONE);
    }
    for (const px of [33, 43]) {
      for (const pz of [-107, -97]) {
        for (let y = 40; y <= 51; y++) {
          world.set(px, y, pz, y === 40 ? PAL.lacquerBlack : PAL.vermilion, MAT.OPAQUE, 0.36, 0);
        }
      }
    }
    // Perimeter ring beams & central Bonsho suspension crossbeam at y = 51
    world.fillBox(33, 51, -107, 43, 51, -107, PAL.timberDark, MAT.OPAQUE, 0.68, 0);
    world.fillBox(33, 51, -97, 43, 51, -97, PAL.timberDark, MAT.OPAQUE, 0.68, 0);
    world.fillBox(33, 51, -107, 33, 51, -97, PAL.timberDark, MAT.OPAQUE, 0.68, 0);
    world.fillBox(43, 51, -107, 43, 51, -97, PAL.timberDark, MAT.OPAQUE, 0.68, 0);
    world.fillBox(33, 51, -102, 43, 51, -102, PAL.timberDark, MAT.OPAQUE, 0.68, 0);

    // Explicitly guarantee open air inside (34..42, 40..50, -106..-98) for animated Bonsho bell!
    world.clearBox(34, 40, -106, 42, 50, -98);

    // Sweeping Hogyo/Irimoya tiled roof above y = 52..59 (eaves stay north of triggerPos z = -95!)
    for (let ry = 0; ry <= 6; ry++) {
      const y = 52 + ry;
      const s = ry;
      const x0 = 31 + s, x1 = 45 - s;
      const z0 = -109 + s, z1 = -96 - s;
      if (x0 > x1 || z0 > z1) break;
      for (let z = z0; z <= z1; z++) {
        for (let x = x0; x <= x1; x++) {
          if (ry < 5 && x > x0 + 1 && x < x1 - 1 && z > z0 + 1 && z < z1 - 1) continue;
          const col = ry >= 5 ? PAL.kawaraRidge : (((x + z) & 1) ? PAL.kawaraA : PAL.kawaraB);
          world.set(x, y, z, col, MAT.OPAQUE, 0.42, 0.14);
        }
      }
    }
    world.set(38, 59, -102, PAL.gold, MAT.OPAQUE, 0.20, 0.90);

    // 5F. Open-Sided Chashitsu Tea Pavilion (x: -78..-48, z: -34..-8, floor y = 24)
    // Stilt foundation posts & dark stone footing
    for (let z = -34; z <= -8; z += 6) {
      for (let x = -78; x <= -48; x += 6) {
        for (let y = 19; y <= 23; y++) {
          world.set(x, y, z, y <= 21 ? PAL.stoneDark : PAL.timberDark, MAT.OPAQUE, 0.78, 0);
        }
      }
    }
    // Under-veranda dark lattice skirt
    for (let x = -78; x <= -48; x++) {
      for (let y = 21; y <= 23; y++) {
        world.set(x, y, -34, PAL.timberDeep, MAT.OPAQUE, 0.82, 0);
        world.set(x, y, -8, PAL.timberDeep, MAT.OPAQUE, 0.82, 0);
      }
    }
    for (let z = -34; z <= -8; z++) {
      for (let y = 21; y <= 23; y++) {
        world.set(-78, y, z, PAL.timberDeep, MAT.OPAQUE, 0.82, 0);
        world.set(-48, y, z, PAL.timberDeep, MAT.OPAQUE, 0.82, 0);
      }
    }

    // Walkable steps onto East Engawa (x = -47..-42, z = -24..-17) & South Engawa (x = -65..-58, z = -7..-2)
    for (let i = 0; i < 6; i++) {
      const sx = -47 + i;
      const sy = 24 - Math.floor((i + 1) / 2); // 23, 23, 22, 22, 21, 21
      for (let z = -24; z <= -17; z++) {
        for (let y = 20; y <= sy; y++) world.set(sx, y, z, PAL.stoneA, MAT.OPAQUE, 0.76, 0);
        world.clearBox(sx, sy + 1, z, sx, sy + 12, z);
        world.setSurfaceTag(sx, z, SURF.STONE);
      }
    }
    for (let i = 0; i < 6; i++) {
      const sz = -7 + i;
      const sy = 24 - Math.floor((i + 1) / 2);
      for (let x = -65; x <= -58; x++) {
        for (let y = 20; y <= sy; y++) world.set(x, y, sz, PAL.stoneA, MAT.OPAQUE, 0.76, 0);
        world.clearBox(x, sy + 1, sz, x, sy + 12, sz);
        world.setSurfaceTag(x, sz, SURF.STONE);
      }
    }

    // Tea Pavilion Floor: Engawa wood veranda + woven green Tatami mats at y = 24
    for (let z = -34; z <= -8; z++) {
      for (let x = -78; x <= -48; x++) {
        const isInterior = (x >= -75 && x <= -54 && z >= -31 && z <= -13);
        let col;
        if (isInterior) {
          const heri = ((x - (-75)) % 7 === 0 || (z - (-31)) % 6 === 0);
          col = heri ? 0x263025 : (((Math.floor((x + 75) / 7) + Math.floor((z + 31) / 6)) & 1) ? 0x9aa86c : 0x8d9c60);
        } else {
          col = (x & 1) ? PAL.hinoki : PAL.hinokiLight;
        }
        world.set(x, 24, z, col, MAT.OPAQUE, 0.64, 0);
        world.clearBox(x, 25, z, x, 35, z); // 11 voxels of clear headroom!
        world.setSurfaceTag(x, z, SURF.WOOD);
      }
    }

    // Tea Pavilion Walls, Tokonoma Alcove & Wide Open Shoji Bays (y = 25..35, 11 voxels tall!)
    for (let y = 25; y <= 35; y++) {
      const isLintel = (y >= 35);
      // West clay juraku wall (x = -76) with round Shoji marumado window!
      for (let z = -32; z <= -12; z++) {
        const dWin = Math.hypot(y - 30, z - (-22));
        if (dWin <= 3.0) {
          world.set(-76, y, z, (z & 1) ? PAL.timberDark : PAL.shojiGlow, (z & 1) ? MAT.OPAQUE : MAT.EMISSIVE, 0.45, 0.70);
        } else {
          world.set(-76, y, z, isLintel ? PAL.timberDark : PAL.plasterWarm, MAT.OPAQUE, 0.80, 0);
        }
      }
      // North wall (z = -32) with Tokonoma scroll alcove
      for (let x = -76; x <= -53; x++) {
        world.set(x, y, -32, isLintel ? PAL.timberDark : PAL.plasterWarm, MAT.OPAQUE, 0.80, 0);
      }
      // Sliding Shoji corner panels leaving wide 12-voxel open East & South bays!
      for (const z of [-31, -30, -29, -14, -13]) {
        const isFrame = (y === 25 || y === 30 || y === 35 || (z & 1) === 0);
        world.set(-53, y, z, isFrame ? PAL.timberDark : PAL.shoji, MAT.OPAQUE, 0.72, 0);
      }
      for (const x of [-75, -74, -73, -55, -54]) {
        const isFrame = (y === 25 || y === 30 || y === 35 || (x & 1) === 0);
        world.set(x, y, -12, isFrame ? PAL.timberDark : PAL.shoji, MAT.OPAQUE, 0.72, 0);
      }
    }
    // Engawa corner & bay cedar posts (y = 25..35)
    for (const [px, pz] of [[-78, -34], [-78, -8], [-48, -34], [-48, -26], [-48, -15], [-48, -8], [-67, -8], [-56, -8], [-53, -32], [-53, -12]]) {
      world.fillBox(px, 25, pz, px, 35, pz, PAL.hinokiDark, MAT.OPAQUE, 0.66, 0);
    }
    // Tokonoma hanging scroll & sakura ikebana at (-66..-62, -31)
    world.fillBox(-67, 25, -31, -61, 25, -30, PAL.timberDark, MAT.OPAQUE, 0.55, 0);
    world.fillBox(-65, 27, -31, -63, 33, -31, 0xf5f0e2, MAT.OPAQUE, 0.78, 0);
    world.set(-62, 26, -30, 0x5d9c8e, MAT.OPAQUE, 0.35, 0.2); // celadon vase
    world.set(-62, 27, -30, PAL.sakura[2], MAT.BLOSSOM, 0.55, 0.2);

    // Low rosewood Chabudai table (-65..-61, -23..-20, y = 25) + matcha bowl, iron kettle & wagashi
    world.fillBox(-65, 25, -23, -61, 25, -20, PAL.timberDeep, MAT.OPAQUE, 0.42, 0.1);
    world.set(-64, 26, -22, 0x4ca854, MAT.OPAQUE, 0.48, 0); // matcha chawan
    world.set(-62, 26, -21, 0x232429, MAT.OPAQUE, 0.35, 0.65); // tetsubin iron kettle
    world.set(-63, 26, -23, PAL.sakura[3], MAT.OPAQUE, 0.60, 0); // pink wagashi sweet

    // Hanging Chochin lantern high under ceiling at (-63, 35, -21) — 11 voxels above floor y = 24!
    world.set(-63, 36, -21, PAL.timberDark, MAT.OPAQUE, 0.7, 0);
    world.fillBox(-63, 34, -21, -63, 35, -21, PAL.chochinGlow, MAT.EMISSIVE, 0.35, 0.98);
    lanternLights.push({ pos: world.toWorld(-62.5, 34.5, -20.5), color: 0xffb258, distance: 12 });

    // Sleeping Calico Cat curled on crimson zabuton cushion on sunny SE Engawa (-51..-50, -11..-10)
    world.fillBox(-52, 25, -12, -50, 25, -10, PAL.vermilionDeep, MAT.OPAQUE, 0.80, 0);
    world.set(-51, 26, -11, 0xf6f0e6, MAT.OPAQUE, 0.75, 0); // creamy fur
    world.set(-50, 26, -11, 0xdc7e38, MAT.OPAQUE, 0.75, 0); // ginger patch
    world.set(-51, 26, -10, 0x362923, MAT.OPAQUE, 0.75, 0); // dark ear/spot

    // Tea Pavilion Rustic Kawara & Cedar Roof (y = 36..43, x: -80..-46, z: -36..-6)
    for (let ry = 0; ry <= 7; ry++) {
      const y = 36 + ry;
      const sx = Math.floor(ry * 1.25);
      const sz = Math.floor(ry * 1.25);
      const x0 = -80 + sx, x1 = -46 - sx;
      const z0 = -36 + sz, z1 = -6 - sz;
      if (x0 > x1 || z0 > z1) break;
      for (let z = z0; z <= z1; z++) {
        for (let x = x0; x <= x1; x++) {
          if (ry < 6 && x > x0 + 1 && x < x1 - 1 && z > z0 + 1 && z < z1 - 1) continue;
          const col = ry >= 6 ? PAL.kawaraRidge : ((x & 1) ? PAL.kawaraA : PAL.kawaraB);
          world.set(x, y, z, col, MAT.OPAQUE, 0.46, 0.10);
        }
      }
    }

    // Tsukubai Stone Water Basin & Bamboo Shishi-odoshi at (-45, -7)
    world.fillBox(-46, 21, -8, -44, 22, -6, PAL.stoneDark, MAT.OPAQUE, 0.82, 0);
    world.set(-45, 22, -7, PAL.waterShallow, MAT.WATER, 0.08, 0.45);
    world.set(-46, 22, -6, PAL.mossA, MAT.OPAQUE, 0.85, 0);
    world.fillBox(-45, 22, -8, -45, 24, -8, PAL.bambooCulmA, MAT.OPAQUE, 0.62, 0); // bamboo stand

    // 5G. Karesansui Zen Gravel Courtyard Sanzen Triad Rocks & Low Tsujibei Wall
    const zenRocks = [
      [-69, 22, 4, 2.8, 3.8, 2.5],  // Ten (Heaven)
      [-59, 22, 9, 2.6, 2.6, 2.4],  // Chi (Earth)
      [-73, 21, 12, 2.2, 2.0, 2.8]  // Jin (Human)
    ];
    for (const [rx, ry, rz, sx, sy, sz] of zenRocks) {
      // Velvet moss island skirt at y = 21
      world.fillEllipsoid(rx, 21, rz, sx + 1.1, 1.1, sz + 1.1, PAL.mossA, MAT.OPAQUE, 0.85, 0, 0.12);
      world.fillEllipsoid(rx, ry, rz, sx, sy, sz, (x, y, z) => {
        return hash3(x, y, z) > 0.45 ? PAL.stoneDark : PAL.cliffB;
      }, MAT.OPAQUE, 0.80, 0, 0.22);
    }
    // Low white-plaster & kawara-topped Tsujibei garden wall on West (x = -82) & South (z = 18, x = -82..-54)
    for (let z = -5; z <= 18; z++) {
      world.set(-82, 22, z, PAL.stoneDark, MAT.OPAQUE, 0.82, 0);
      world.fillBox(-82, 23, z, -82, 25, z, PAL.plaster, MAT.OPAQUE, 0.80, 0);
      world.fillBox(-83, 26, z, -81, 26, z, PAL.kawaraA, MAT.OPAQUE, 0.46, 0.1);
    }
    for (let x = -82; x <= -54; x++) {
      world.set(x, 22, 18, PAL.stoneDark, MAT.OPAQUE, 0.82, 0);
      world.fillBox(x, 23, 18, x, 25, 18, PAL.plaster, MAT.OPAQUE, 0.80, 0);
      world.fillBox(x, 26, 17, x, 26, 19, PAL.kawaraA, MAT.OPAQUE, 0.46, 0.1);
    }

    // 5H. Foreground Hanami Picnic Meadow (-48, 36): Crimson Mosen Benches, Wagasa Parasols, Bento/Dango & 3 Jizo Statues!
    function buildMosenBench(bx, bz) {
      const gy = groundAt(bx, bz);
      world.fillBox(bx - 3, gy + 1, bz - 1, bx + 3, gy + 1, bz + 1, PAL.timberDark, MAT.OPAQUE, 0.72, 0);
      // Crimson mosen felt cloth
      world.fillBox(bx - 3, gy + 2, bz - 1, bx + 3, gy + 2, bz + 1, PAL.vermilionDeep, MAT.OPAQUE, 0.84, 0);
      // Lacquered bento box & tri-color Hanami Dango
      world.set(bx - 1, gy + 3, bz, PAL.lacquerBlack, MAT.OPAQUE, 0.30, 0.2);
      world.set(bx + 1, gy + 3, bz, 0xf8a8c4, MAT.OPAQUE, 0.65, 0); // pink dango
      world.set(bx + 2, gy + 3, bz, 0x82b868, MAT.OPAQUE, 0.65, 0); // matcha dango
    }
    buildMosenBench(-53, 32);
    buildMosenBench(-42, 40);

    function buildWagasaParasol(px, pz) {
      const gy = groundAt(px, pz);
      // Slender black lacquered pole rising 13 voxels (y = gy+1 .. gy+13 -> full headroom underneath!)
      world.fillBox(px, gy + 1, pz, px, gy + 13, pz, PAL.lacquerBlack, MAT.OPAQUE, 0.40, 0);
      for (let dz = -4; dz <= 4; dz++) {
        for (let dx = -4; dx <= 4; dx++) {
          const r = Math.hypot(dx, dz);
          if (r > 4.3) continue;
          const domeY = gy + 13 + (r < 1.6 ? 2 : (r < 3.2 ? 1 : 0));
          const isSpoke = (dx === 0 || dz === 0 || Math.abs(dx) === Math.abs(dz));
          const isWhiteRing = (r > 1.8 && r < 2.6);
          const col = isWhiteRing ? 0xfaf2ea : (isSpoke ? PAL.vermilionDeep : PAL.vermilionBright);
          world.set(px + dx, domeY, pz + dz, col, MAT.OPAQUE, 0.52, 0);
        }
      }
      world.set(px, gy + 16, pz, PAL.gold, MAT.OPAQUE, 0.25, 0.85);
    }
    buildWagasaParasol(-53, 29);
    buildWagasaParasol(-40, 43);

    // 3 Cute Red-Bibbed Stone Jizo Statues along mossy meadow path edge near (-33, 44)
    for (let j = 0; j < 3; j++) {
      const jx = -35 + j * 3;
      const jz = 45 + (j === 1 ? 1 : 0);
      const gy = groundAt(jx, jz);
      world.fillBox(jx - 1, gy + 1, jz - 1, jx + 1, gy + 1, jz + 1, PAL.mossA, MAT.OPAQUE, 0.84, 0);
      world.set(jx, gy + 2, jz, PAL.stoneA, MAT.OPAQUE, 0.78, 0); // body
      world.set(jx, gy + 3, jz - 1, 0xd92626, MAT.OPAQUE, 0.75, 0); // cute crimson bib facing path!
      world.set(jx, gy + 3, jz, PAL.stoneA, MAT.OPAQUE, 0.78, 0);
      world.set(jx, gy + 4, jz, PAL.stoneC, MAT.OPAQUE, 0.74, 0); // serene rounded head
      if (j === 1) world.set(jx, gy + 5, jz, 0xd92626, MAT.OPAQUE, 0.82, 0); // tiny red knit cap!
    }

    // -------------------------------------------------------------------------
    // 6. PASS 5: HERO SHIMBOKU SAKURA, 14 COMPANION SAKURAS, BAMBOO & PINES
    // -------------------------------------------------------------------------
    const sakuraCanopies = [];

    // Fast 6-tone sakura blossom puff painter (skips exterior corners before sampling noise!)
    function paintBlossomCluster(cx, cy, cz, rx, ry, rz, sway = 0.78, shadeBias = 0) {
      const x0 = Math.floor(cx - rx - 1), x1 = Math.ceil(cx + rx + 1);
      const y0 = Math.max(2, Math.floor(cy - ry - 1)), y1 = Math.min(sizeY - 2, Math.ceil(cy + ry + 1));
      const z0 = Math.floor(cz - rz - 1), z1 = Math.ceil(cz + rz + 1);
      const invRx = 1 / rx, invRy = 1 / ry, invRz = 1 / rz;

      for (let y = y0; y <= y1; y++) {
        const dy = (y - cy) * invRy;
        const dy2 = dy * dy;
        for (let z = z0; z <= z1; z++) {
          const dz = (z - cz) * invRz;
          const dyz2 = dy2 + dz * dz;
          if (dyz2 > 1.32) continue;
          for (let x = x0; x <= x1; x++) {
            const dx = (x - cx) * invRx;
            let d2 = dyz2 + dx * dx;
            if (d2 > 1.32) continue;
            const n = noise3(x * 0.24, y * 0.24, z * 0.24);
            d2 += (n - 0.5) * 0.44;
            if (d2 <= 1.0) {
              // Airy outer filigree perforations so sky filters through canopy
              if (d2 > 0.82 && hash3(x, y, z) < 0.24) continue;
              // 6-tone top-lit sakura blossom color selection
              const sunTone = clamp(0.54 - dy * 0.42 - (1.0 - d2) * 0.18 + shadeBias + (hash3(x * 2, y, z * 2) - 0.5) * 0.26, 0, 0.999);
              const palIdx = Math.min(5, Math.floor(sunTone * 6));
              world.setIfEmpty(x, y, z, PAL.sakura[palIdx], MAT.BLOSSOM, 0.60, sway);
            }
          }
        }
      }
    }

    function barkSakuraFn(x, y, z) {
      const n = noise3(x * 0.35, y * 0.18, z * 0.35);
      if (y < 29 && n > 0.62) return PAL.mossA;
      return n < 0.35 ? PAL.barkSakuraDark : (n < 0.72 ? PAL.barkSakuraA : PAL.barkSakuraB);
    }

    // 6A. Colossal Sacred Shimboku Sakura Tree at (-14, -18), 86 voxels tall!
    const heroX = -14, heroZ = -18;
    const heroBaseY = groundAt(heroX, heroZ); // ~23

    // 7 Muscular mossy buttress roots radiating across the knoll
    for (let r = 0; r < 7; r++) {
      const ang = (r / 7) * Math.PI * 2 + 0.25;
      const ca = Math.cos(ang), sa = Math.sin(ang);
      const rLen = 10 + (r % 3) * 2.5;
      const rootPts = [
        [heroX + ca * 2.2, heroBaseY + 6.5, heroZ + sa * 2.2],
        [heroX + ca * (rLen * 0.55), groundAt(heroX + ca * (rLen * 0.55), heroZ + sa * (rLen * 0.55)) + 1.8, heroZ + sa * (rLen * 0.55)],
        [heroX + ca * rLen, groundAt(heroX + ca * rLen, heroZ + sa * rLen) + 0.4, heroZ + sa * rLen]
      ];
      world.strokeSpline(rootPts, 2.4, 0.85, (x, y, z) => {
        return (y >= groundAt(x, z) + 2) ? PAL.mossA : barkSakuraFn(x, y, z);
      }, MAT.OPAQUE, 0.86, 0, 0.16);
    }

    // Massive fluted dark-plum trunk rising from y = heroBaseY to y = heroBaseY + 26 (fork >= 18 voxels above knoll!)
    world.strokeSpline([
      [heroX, heroBaseY - 2, heroZ],
      [heroX + 0.6, heroBaseY + 9, heroZ - 0.5],
      [heroX - 0.8, heroBaseY + 18, heroZ + 0.7],
      [heroX + 0.4, heroBaseY + 26, heroZ - 0.3]
    ], 5.1, 3.5, barkSakuraFn, MAT.OPAQUE, 0.86, 0, 0.20);

    // Sacred braided Shimenawa rope wrapped around the colossal Shimboku trunk at heroBaseY + 8..9
    const shimeY = heroBaseY + 8;
    for (let a = 0; a < 48; a++) {
      const ang = (a / 48) * Math.PI * 2;
      for (let rr = 4.2; rr <= 5.4; rr += 0.5) {
        const sx = Math.round(heroX + 0.4 + Math.cos(ang) * rr);
        const sz = Math.round(heroZ - 0.3 + Math.sin(ang) * rr);
        if (world.getType(sx, shimeY, sz) === MAT.EMPTY && world.getType(sx, shimeY, sz) !== MAT.OPAQUE) {
          // Wrap tightly right on outer bark ring
          const inX = Math.round(heroX + 0.4 + Math.cos(ang) * (rr - 1.0));
          const inZ = Math.round(heroZ - 0.3 + Math.sin(ang) * (rr - 1.0));
          if (world.getType(inX, shimeY, inZ) === MAT.OPAQUE) {
            world.set(sx, shimeY, sz, PAL.ropeStraw, MAT.OPAQUE, 0.82, 0);
            world.set(sx, shimeY + 1, sz, PAL.ropeStraw, MAT.OPAQUE, 0.82, 0);
            if (a % 8 === 0) world.set(sx, shimeY - 1, sz, 0xfaf7f2, MAT.OPAQUE, 0.72, 0);
            break;
          }
        }
      }
    }

    // 8 Sweeping Primary Boughs + Secondary Crown Branches + 150+ Blossom Clusters + Shidare Garlands!
    // Every bough starts at heroBaseY + 20..25 (>= 20 voxels above knoll!) and stays >= heroBaseY + 18 everywhere!
    const boughSpecs = [
      { ang: 0.08,  reach: 31, midH: 34, endH: 38, forkAng:  0.38 }, // Overhanging Central Lake!
      { ang: 0.82,  reach: 28, midH: 32, endH: 35, forkAng: -0.34 }, // Toward Taiko Bridge vista
      { ang: 1.58,  reach: 27, midH: 35, endH: 41, forkAng:  0.35 }, // South crown
      { ang: 2.35,  reach: 29, midH: 33, endH: 37, forkAng: -0.36 }, // Toward Hanami & Zen Garden
      { ang: 3.12,  reach: 30, midH: 36, endH: 42, forkAng:  0.32 }, // Framing Tea Pavilion view
      { ang: 3.92,  reach: 27, midH: 38, endH: 45, forkAng: -0.35 }, // NW upper bough
      { ang: 4.72,  reach: 28, midH: 37, endH: 44, forkAng:  0.34 }, // North toward Shrine Stairs
      { ang: 5.50,  reach: 30, midH: 35, endH: 40, forkAng: -0.36 }  // NE over lake mirror
    ];

    for (let b = 0; b < boughSpecs.length; b++) {
      const bs = boughSpecs[b];
      const cA = Math.cos(bs.ang), sA = Math.sin(bs.ang);
      const startY = heroBaseY + 21 + (b % 3) * 2;
      const p1 = [heroX + cA * 2.5, startY, heroZ + sA * 2.5];
      const p2 = [heroX + cA * (bs.reach * 0.48), heroBaseY + bs.midH, heroZ + sA * (bs.reach * 0.48)];
      const p3 = [heroX + cA * bs.reach, heroBaseY + bs.endH, heroZ + sA * bs.reach];
      world.strokeSpline([p1, p2, p3], 2.5, 0.95, barkSakuraFn, MAT.OPAQUE, 0.86, 0, 0.16);

      // Secondary lateral fork from mid-bough
      const fAng = bs.ang + bs.forkAng;
      const fEnd = [
        p2[0] + Math.cos(fAng) * (bs.reach * 0.52),
        heroBaseY + bs.endH + 5,
        p2[2] + Math.sin(fAng) * (bs.reach * 0.52)
      ];
      world.strokeSpline([p2, fEnd], 1.5, 0.75, barkSakuraFn, MAT.OPAQUE, 0.86, 0, 0.14);

      // Rising upper cathedral spire branch toward y = heroBaseY + 86 (~ 109)
      const uAng = bs.ang + 0.22;
      const uMid = [heroX + Math.cos(uAng) * 9, heroBaseY + 48 + (b % 2) * 5, heroZ + Math.sin(uAng) * 9];
      const uTip = [heroX + Math.cos(uAng) * (15 + (b % 3) * 3), heroBaseY + 66 + (b % 3) * 5, heroZ + Math.sin(uAng) * (15 + (b % 3) * 3)];
      world.strokeSpline([[heroX, heroBaseY + 25, heroZ], uMid, uTip], 2.0, 0.80, barkSakuraFn, MAT.OPAQUE, 0.86, 0, 0.14);

      // Layered blossom clouds along primary, secondary & upper boughs (~19 clusters per bough = 152+ clusters!)
      const nodes = [
        [p2[0], p2[1] + 2.5, p2[2], 7.2, 3.8, 7.2, 0.08],
        [(p2[0] + p3[0]) * 0.5, (p2[1] + p3[1]) * 0.5 + 2.0, (p2[2] + p3[2]) * 0.5, 7.8, 4.0, 7.8, 0.02],
        [p3[0], p3[1] + 1.5, p3[2], 7.4, 3.6, 7.4, 0.0],
        [p3[0] + cA * 4.5, p3[1] - 0.5, p3[2] + sA * 4.5, 5.8, 3.0, 5.8, 0.06],
        [fEnd[0], fEnd[1] + 1.5, fEnd[2], 6.8, 3.5, 6.8, -0.04],
        [(p2[0] + fEnd[0]) * 0.5, (p2[1] + fEnd[1]) * 0.5 + 2.0, (p2[2] + fEnd[2]) * 0.5, 6.5, 3.4, 6.5, 0.0],
        [uMid[0], uMid[1] + 2.5, uMid[2], 7.6, 4.2, 7.6, -0.08],
        [(uMid[0] + uTip[0]) * 0.5, (uMid[1] + uTip[1]) * 0.5 + 2.0, (uMid[2] + uTip[2]) * 0.5, 7.4, 4.0, 7.4, -0.12],
        [uTip[0], uTip[1] + 1.5, uTip[2], 7.2, 3.8, 7.2, -0.16]
      ];
      for (let c = 0; c < nodes.length; c++) {
        const nd = nodes[c];
        paintBlossomCluster(nd[0], nd[1], nd[2], nd[3], nd[4], nd[5], 0.78, nd[6]);
        // Offset satellite puff for organic billowing silhouette
        const offA = bs.ang + (c * 1.9);
        paintBlossomCluster(
          nd[0] + Math.cos(offA) * 4.2,
          nd[1] + ((c & 1) ? 2.2 : -1.4),
          nd[2] + Math.sin(offA) * 4.2,
          nd[3] * 0.72,
          nd[4] * 0.75,
          nd[5] * 0.72,
          0.86,
          nd[6] + ((c & 1) ? -0.08 : 0.10)
        );
      }

      // Wind-curved Shidare weeping blossom garlands (MAT.BLOSSOM, non-blocking, >= 13 voxels above ground!)
      for (let g = 0; g < 3; g++) {
        const gt = 0.55 + g * 0.22;
        const gx = Math.round(p1[0] + (p3[0] - p1[0]) * gt + Math.sin(b + g) * 2.5);
        const gz = Math.round(p1[2] + (p3[2] - p1[2]) * gt + Math.cos(b + g) * 2.5);
        const topGy = Math.round(p1[1] + (p3[1] - p1[1]) * gt);
        const lenG = 6 + ((b + g) % 4);
        for (let d = 0; d < lenG; d++) {
          const wy = topGy - d;
          if (wy < heroBaseY + 13) break;
          // Gentle breeze drift toward SE (+x, +z)
          const driftX = gx + Math.floor(d * 0.28);
          const driftZ = gz + Math.floor(d * 0.22);
          const palC = PAL.sakura[clamp(2 + Math.floor((d / lenG) * 3), 1, 5)];
          world.setIfEmpty(driftX, wy, driftZ, palC, MAT.BLOSSOM, 0.58, 0.96);
        }
      }
    }

    // Crown apex dome reaching heroBaseY + 86 (~ y = 109!)
    world.strokeSpline([
      [heroX, heroBaseY + 26, heroZ],
      [heroX - 1.5, heroBaseY + 54, heroZ + 1.2],
      [heroX + 1.0, heroBaseY + 78, heroZ - 0.8]
    ], 2.4, 0.85, barkSakuraFn, MAT.OPAQUE, 0.86, 0, 0.14);

    const apexClouds = [
      [heroX, heroBaseY + 81, heroZ, 8.5, 5.0, 8.5, -0.22],
      [heroX - 6, heroBaseY + 76, heroZ + 5, 7.5, 4.2, 7.5, -0.18],
      [heroX + 6, heroBaseY + 75, heroZ - 5, 7.5, 4.2, 7.5, -0.18],
      [heroX + 5, heroBaseY + 77, heroZ + 6, 7.0, 4.0, 7.0, -0.18],
      [heroX - 5, heroBaseY + 74, heroZ - 6, 7.0, 4.0, 7.0, -0.16]
    ];
    for (const ac of apexClouds) {
      paintBlossomCluster(ac[0], ac[1], ac[2], ac[3], ac[4], ac[5], 0.88, ac[6]);
    }

    // Record Hero Shimboku in sakuraCanopies (#1 of 15)
    {
      const cWorld = world.toWorld(heroX, heroBaseY + 52, heroZ);
      sakuraCanopies.push([cWorld[0], cWorld[1], cWorld[2], 32 * vs]);
    }

    // 6B. 14 Companion Sakura Trees (36-46 voxels tall, boughs >= 13 voxels above ground!)
    function buildCompanionSakura(spec) {
      const tx = spec.x, tz = spec.z, th = spec.h, sp = spec.spread, sd = spec.seed;
      const gy = groundAt(tx, tz);
      const leanX = (hash3(sd, 1, 2) - 0.5) * 3.5;
      const leanZ = (hash3(sd, 3, 4) - 0.5) * 3.5;
      const forkY = gy + Math.max(14, Math.round(th * 0.36));

      world.strokeSpline([
        [tx, gy - 1, tz],
        [tx + leanX * 0.5, gy + 7, tz + leanZ * 0.5],
        [tx + leanX, forkY, tz + leanZ]
      ], 2.1, 1.35, barkSakuraFn, MAT.OPAQUE, 0.86, 0, 0.14);

      const branchCount = 5;
      for (let b = 0; b < branchCount; b++) {
        const ang = (b / branchCount) * Math.PI * 2 + (sd * 0.17);
        const reach = sp * (0.85 + 0.25 * hash3(sd, b, 9));
        const endX = tx + leanX + Math.cos(ang) * reach;
        const endZ = tz + leanZ + Math.sin(ang) * reach;
        const endY = gy + Math.round(th * (0.68 + 0.16 * (b % 2)));
        const midX = tx + leanX + Math.cos(ang) * (reach * 0.5);
        const midZ = tz + leanZ + Math.sin(ang) * (reach * 0.5);
        const midY = Math.max(forkY + 2, Math.round((forkY + endY) * 0.52));

        world.strokeSpline([
          [tx + leanX, forkY, tz + leanZ],
          [midX, midY, midZ],
          [endX, endY, endZ]
        ], 1.25, 0.65, barkSakuraFn, MAT.OPAQUE, 0.86, 0, 0.12);

        paintBlossomCluster(midX, midY + 2.2, midZ, 5.2, 2.8, 5.2, 0.78, 0.02);
        paintBlossomCluster(endX, endY + 1.6, endZ, 5.8, 3.1, 5.8, 0.84, -0.05);
      }

      // Upper crown dome
      const topX = tx + leanX * 1.1, topZ = tz + leanZ * 1.1, topY = gy + th - 4;
      world.strokeSpline([[tx + leanX, forkY, tz + leanZ], [topX, topY - 2, topZ]], 1.1, 0.6, barkSakuraFn, MAT.OPAQUE, 0.86, 0, 0.1);
      paintBlossomCluster(topX, topY, topZ, 6.8, 3.6, 6.8, 0.86, -0.16);

      const cw = world.toWorld(topX, gy + th * 0.68, topZ);
      sakuraCanopies.push([cw[0], cw[1], cw[2], (sp + 3.5) * vs]);
    }

    for (let i = 0; i < companionSpecs.length; i++) {
      buildCompanionSakura(companionSpecs[i]);
    }

    // 6C. Northwest Arashiyama Bamboo Forest Trail (x: -140..-75, z: -130..-50, 75+ tall segmented culms!)
    const bambooTrail = mainPaths[4];
    let bambooCount = 0;
    for (let z = -130; z <= -48; z += 6) {
      for (let x = -140; x <= -74; x += 6) {
        const jx = x + Math.round((hash3(x, 61, z) - 0.5) * 4);
        const jz = z + Math.round((hash3(x, 67, z) - 0.5) * 4);
        const pDist = minDistToPolyline(jx, jz, bambooTrail).d;
        // Keep a wide clear corridor around the winding stone footpath!
        if (pDist < 5.2) continue;
        // Skip inside Hilltop Shrine plateau
        if (jx >= -41 && jz >= -144 && jz <= -70) continue;
        if (hash3(jx, 71, jz) > 0.72) continue;

        const gy = groundAt(jx, jz);
        const culmH = 29 + Math.floor(hash3(jx, 73, jz) * 19); // 29..47 voxels tall!
        const swayLeanX = (hash3(jx, 79, jz) - 0.5) * 0.05;
        const swayLeanZ = (hash3(jx, 83, jz) - 0.5) * 0.05;

        for (let dy = 1; dy <= culmH; dy++) {
          const bx = Math.round(jx + swayLeanX * dy * (dy / culmH));
          const bz = Math.round(jz + swayLeanZ * dy * (dy / culmH));
          const isNode = (dy % 4 === 0);
          const col = isNode ? PAL.bambooNode : ((dy & 1) ? PAL.bambooCulmA : PAL.bambooCulmB);
          world.set(bx, gy + dy, bz, col, MAT.OPAQUE, 0.50, 0);

          // Airy emerald bamboo leaf tufts along upper third of culm (>= 19 voxels above ground!)
          if (dy > culmH * 0.65 && (dy % 3 === 0 || dy === culmH)) {
            const topBx = bx, topBz = bz, topBy = gy + dy;
            for (let lz = -2; lz <= 2; lz++) {
              for (let lx = -2; lx <= 2; lx++) {
                if (lx * lx + lz * lz > 5) continue;
                if (hash3(topBx + lx, topBy, topBz + lz) < 0.42) continue;
                const leafC = ((lx + lz + dy) & 1) ? PAL.bambooLeafA : PAL.bambooLeafB;
                world.setIfEmpty(topBx + lx, topBy + (dy === culmH ? 1 : 0), topBz + lz, leafC, MAT.FOLIAGE, 0.58, 0.80);
              }
            }
          }
        }
        bambooCount++;
      }
    }
    // Low woven Takegaki bamboo fence edging select stretches of the Arashiyama trail
    for (let i = 1; i < bambooTrail.length - 1; i++) {
      const a = bambooTrail[i - 1], b = bambooTrail[i];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const nx = -(b[1] - a[1]) / len, nz = (b[0] - a[0]) / len;
      const steps = Math.floor(len);
      for (let s = 2; s < steps - 2; s += 2) {
        const t = s / len;
        for (const side of [-4.2, 4.2]) {
          const fx = Math.round(a[0] + (b[0] - a[0]) * t + nx * side);
          const fz = Math.round(a[1] + (b[1] - a[1]) * t + nz * side);
          if (fx > -42 && fz < -70) continue;
          const fy = groundAt(fx, fz);
          world.set(fx, fy + 1, fz, PAL.bambooNode, MAT.OPAQUE, 0.62, 0);
          world.set(fx, fy + 2, fz, PAL.bambooCulmA, MAT.OPAQUE, 0.58, 0);
        }
      }
    }

    // 6D. Cliffside Bonsai Black Pine (Kuromatsu) & Crimson Momiji Maples near NE Waterfall!
    // Windswept Bonsai Pine perched on gorge crag at (68, -100) overhanging mid-waterfall pool
    {
      const px = 68, pz = -100;
      const py = groundAt(px, pz);
      world.strokeSpline([
        [px, py - 1, pz],
        [px + 3, py + 6, pz + 2],
        [px + 8, py + 9, pz + 4],
        [px + 12, py + 11, pz + 5]
      ], 2.0, 0.8, PAL.timberDark, MAT.OPAQUE, 0.86, 0, 0.18);
      world.strokeSpline([
        [px + 3, py + 6, pz + 2],
        [px + 1, py + 13, pz - 1],
        [px + 5, py + 17, pz + 1]
      ], 1.3, 0.65, PAL.timberDark, MAT.OPAQUE, 0.86, 0, 0.14);

      const pinePads = [
        [px + 8, py + 10.5, pz + 4, 5.2, 2.0, 4.8],
        [px + 13, py + 12.0, pz + 5, 4.8, 1.8, 4.5],
        [px + 5, py + 18.0, pz + 1, 5.5, 2.1, 5.2],
        [px + 1, py + 14.5, pz - 2, 4.2, 1.8, 4.2]
      ];
      for (const [cx, cy, cz, rx, ry, rz] of pinePads) {
        world.fillEllipsoid(cx, cy, cz, rx, ry, rz, (x, y, z) => {
          return (y > cy) ? PAL.pineLeafB : PAL.pineLeafA;
        }, MAT.FOLIAGE, 0.62, 0.52, 0.22, true);
      }
    }

    // Vibrant Crimson Momiji (Japanese Maples) framing the NE Waterfall Gorge!
    function buildMomijiMaple(mx, mz, mh) {
      const my = groundAt(mx, mz);
      world.strokeSpline([
        [mx, my - 1, mz],
        [mx - 2, my + Math.round(mh * 0.45), mz + 2],
        [mx - 5, my + Math.round(mh * 0.78), mz + 4]
      ], 1.6, 0.7, PAL.timberDark, MAT.OPAQUE, 0.84, 0, 0.14);
      world.strokeSpline([
        [mx - 2, my + Math.round(mh * 0.45), mz + 2],
        [mx + 3, my + Math.round(mh * 0.85), mz - 2]
      ], 1.1, 0.6, PAL.timberDark, MAT.OPAQUE, 0.84, 0, 0.12);

      const mapleClouds = [
        [mx - 5, my + mh * 0.80, mz + 4, 5.5, 2.6, 5.5],
        [mx - 1, my + mh * 0.68, mz + 2, 5.0, 2.4, 5.0],
        [mx + 3, my + mh * 0.90, mz - 2, 5.2, 2.5, 5.2]
      ];
      for (const [cx, cy, cz, rx, ry, rz] of mapleClouds) {
        world.fillEllipsoid(cx, cy, cz, rx, ry, rz, (x, y, z) => {
          const h = hash3(x, y, z);
          return (y > cy + 0.6) ? (h > 0.4 ? PAL.mapleC : PAL.mapleB) : (h > 0.35 ? PAL.mapleA : PAL.mapleB);
        }, MAT.FOLIAGE, 0.58, 0.72, 0.26, true);
      }
    }
    buildMomijiMaple(101, -92, 22);
    buildMomijiMaple(66, -74, 19);

    // 6E. Outer Forested Hillsides: Sugi Cedars & Mountain Pines framing the horizon amphitheater
    function buildSugiCedar(tx, tz, th) {
      const ty = groundAt(tx, tz);
      world.fillBox(tx, ty, tz, tx, ty + th - 3, tz, PAL.timberDark, MAT.OPAQUE, 0.85, 0);
      const tiers = 4;
      for (let t = 0; t < tiers; t++) {
        const frac = t / (tiers - 1);
        const cy = ty + Math.round(th * (0.34 + frac * 0.58));
        const rad = (1.0 - frac * 0.62) * (th * 0.23) + 1.6;
        world.fillEllipsoid(tx, cy, tz, rad, 2.2, rad, (x, y, z) => {
          return ((x + y + z) & 1) ? PAL.cedarB : PAL.cedarA;
        }, MAT.FOLIAGE, 0.64, 0.45, 0.20, true);
      }
      world.fillBox(tx, ty + th - 2, tz, tx, ty + th, tz, PAL.cedarB, MAT.FOLIAGE, 0.62, 0.55);
    }

    for (let a = 0; a < 56; a++) {
      const ang = (a / 56) * Math.PI * 2;
      const dist = 144 + (a % 4) * 7 + (hash3(a, 11, 29) - 0.5) * 6;
      const cx = Math.round(Math.cos(ang) * dist);
      const cz = Math.round(Math.sin(ang) * dist);
      if (Math.abs(cx) > 170 || Math.abs(cz) > 170) continue;
      // Leave clear river inlet in NE and river outlet in SW!
      if (Math.abs(cx - riverCenterX(cz)) < riverHalfWidth(cz) + 10) continue;
      const th = 26 + Math.floor(hash3(cx, 53, cz) * 16);
      buildSugiCedar(cx, cz, th);
    }
    // Extra backdrop cedars right behind Northern Shrine (-34..48, -162..-146)
    for (let x = -34; x <= 48; x += 12) {
      const cz = -152 - (Math.abs(x) % 9);
      buildSugiCedar(x, cz, 32 + (Math.abs(x) % 8));
    }

    // 6F. Strategic Kasuga Stone Lantern Placement (with 12 more point lights -> 13 total in meta.lanternLights!)
    const lanternSpots = [
      // [x, z, emitPointLight]
      [ -5,   34, true],  // 1: Taiko Bridge SW approach
      [ 29,   18, true],  // 2: Taiko Bridge NE promenade
      [ -6,   -3, true],  // 3: Sacred Shimboku viewing court
      [ 50,   18, true],  // 4: Senbon Torii entrance left
      [ 60,   18, false], //    Senbon Torii entrance right
      [ 43,  -20, false], //    Senbon Torii lower climb
      [ 41,  -46, true],  // 5: Senbon Torii vaulted stone gorge bridge
      [ 37,  -70, true],  // 6: Senbon Torii upper shrine arrival
      [ -1,  -40, true],  // 7: Central Shrine Staircase foot left
      [ 17,  -40, false], //    Central Shrine Staircase foot right
      [ 16,  -73, true],  // 8: Central Shrine Staircase top right
      [  0,  -73, false], //    Central Shrine Staircase top left
      [  1, -101, true],  // 9: Haiden Shrine Worship Hall front left
      [ 15, -101, false], //    Haiden Shrine Worship Hall front right
      [ 31,  -94, true],  // 10: Shoro Bell Tower & Ema court
      [-21,  -84, false], //    Chozuya pavilion
      [-93,  -66, true],  // 11: Arashiyama Bamboo Trail lower
      [-107, -96, false], //    Arashiyama Bamboo Trail upper
      [ 50,   82, true],  // 12: Yatsuhashi Iris Marsh viewing deck (on timber piling!)
      [-45,   15, false]  //    Zen Garden & Hanami path corner
    ];

    for (const [lx, lz, hasLight] of lanternSpots) {
      let baseY = groundAt(lx, lz);
      if (lx === 50 && lz === 82) baseY = 20; // standing on Yatsuhashi viewing deck corner!
      if (lz <= -72 && lz >= -105 && lx >= -30 && lx <= 48) baseY = 38;
      buildKasugaLantern(lx, baseY, lz, hasLight, 12);
    }

    // -------------------------------------------------------------------------
    // 7. PASS 6: HEADROOM GUARANTEE, LANDMARK SAFE-SPAWN CHECK & 120x120 MINIMAP
    // -------------------------------------------------------------------------

    // Enforce clear headroom along all main stone footpaths (never clears high Torii lintels >= +11!)
    for (let p = 0; p < mainPaths.length; p++) {
      const poly = mainPaths[p];
      for (let s = 0; s < poly.length - 1; s++) {
        const a = poly[s], b = poly[s + 1];
        const steps = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) * 1.5);
        for (let i = 0; i <= steps; i++) {
          const t = i / steps;
          const cx = Math.round(a[0] + (b[0] - a[0]) * t);
          const cz = Math.round(a[1] + (b[1] - a[1]) * t);
          for (let dz = -2; dz <= 2; dz++) {
            for (let dx = -2; dx <= 2; dx++) {
              const x = cx + dx, z = cz + dz;
              const gy = groundAt(x, z);
              for (let hy = gy + 1; hy <= gy + 10; hy++) {
                const mt = world.getType(x, hy, z);
                if (mt === MAT.BLOSSOM || mt === MAT.FOLIAGE) {
                  world.clear(x, hy, z);
                }
              }
            }
          }
        }
      }
    }

    // Helper: Verify & resolve guaranteed unblocked walkable world coordinates [wx, feetWy, wz]
    function verifiedWalkPos(gridX, gridZ) {
      for (let rad = 0; rad <= 5; rad++) {
        for (let dz = -rad; dz <= rad; dz++) {
          for (let dx = -rad; dx <= rad; dx++) {
            if (Math.max(Math.abs(dx), Math.abs(dz)) !== rad) continue;
            const gx = gridX + dx, gz = gridZ + dz;
            const wx = (gx + 0.5) * vs;
            const wz = (gz + 0.5) * vs;
            const feetWy = world.getTopSolidWorldY(wx, wz);
            if (feetWy <= WATER_Y * vs) continue;
            // Reject spots under an OPAQUE roof eave or tree bough where getTopSolidWorldY lands high above ground
            const expectedGroundWy = (groundAt(gx, gz) + 1) * vs;
            if (feetWy > expectedGroundWy + 1.8) continue;
            if (!world.isBlockedAtWorld(wx, feetWy, feetWy + 1.72, wz, 0.32)) {
              return [wx, feetWy, wz];
            }
          }
        }
      }
      const fallbackWx = (gridX + 0.5) * vs;
      const fallbackWz = (gridZ + 0.5) * vs;
      return [fallbackWx, world.getTopSolidWorldY(fallbackWx, fallbackWz), fallbackWz];
    }

    // Compute yaw looking from walkPos toward target grid (tx, tz) in standard Three.js (-Z = 0)
    function yawToward(walkP, targetGridX, targetGridZ) {
      const dx = targetGridX * vs - walkP[0];
      const dz = targetGridZ * vs - walkP[2];
      return Math.atan2(-dx, -dz);
    }

    const spawnPos = verifiedWalkPos(45, 26);
    const spawnYaw = yawToward(spawnPos, -14, 24);

    const overviewWalk   = verifiedWalkPos(0, 84);
    const sacredTreeWalk = verifiedWalkPos(-12, 8);
    const bridgeWalk     = verifiedWalkPos(45, 26);
    const toriiWalk      = verifiedWalkPos(55, 22);
    const shrineWalk     = verifiedWalkPos(12, -78);
    const bambooTeaWalk  = verifiedWalkPos(-62, 13);
    const irisMarshWalk  = verifiedWalkPos(54, 87);

    // 120 x 120 top-down RGB minimap sampled at 3-voxel intervals across -180..179
    const minimapSize = 120;
    const minimapColors = new Uint32Array(minimapSize * minimapSize);
    const sliceStride = sizeZ * sizeX;
    const rawTypes = world.types;
    const rawColors = world.colors;

    for (let mz = 0; mz < minimapSize; mz++) {
      const gz = mz * 3 + 1;
      const zOff = gz * sizeX;
      for (let mx = 0; mx < minimapSize; mx++) {
        const gx = mx * 3 + 1;
        const colBase = zOff + gx;
        let topColor = PAL.grassA;
        for (let gy = sizeY - 1; gy >= 0; gy--) {
          const i = gy * sliceStride + colBase;
          const t = rawTypes[i];
          if (t !== MAT.EMPTY) {
            topColor = rawColors[i];
            // Subtle elevation relief shading so terrain contours & roofs pop on the minimap
            const shade = clamp((gy - 22) * 0.0045, -0.08, 0.14);
            topColor = shiftColor(topColor, shade);
            break;
          }
        }
        minimapColors[mz * minimapSize + mx] = topColor;
      }
    }

    return {
      waterGridY: WATER_Y,
      waterWorldY: (WATER_Y + 1) * vs,
      riverCenterX,
      riverHalfWidth,
      spawn: {
        pos: spawnPos,
        yaw: spawnYaw
      },
      landmarks: {
        overview: {
          label: 'Valley Vista',
          walkPos: overviewWalk,
          walkYaw: yawToward(overviewWalk, 4, -10),
          aerialPos: [22.0, 19.2, 42.5],
          aerialTarget: [-6.5, 11.8, -24.0]
        },
        sacredTree: {
          label: 'Sacred Sakura',
          walkPos: sacredTreeWalk,
          walkYaw: yawToward(sacredTreeWalk, -14, -18),
          aerialPos: [12.5, 16.2, 9.8],
          aerialTarget: [-3.1, 11.2, -4.0]
        },
        bridge: {
          label: 'Taiko Bridge',
          walkPos: bridgeWalk,
          walkYaw: yawToward(bridgeWalk, -14, 24),
          aerialPos: [-9.2, 11.2, 16.2],
          aerialTarget: [2.6, 5.8, 5.7]
        },
        senbonTorii: {
          label: 'Senbon Torii',
          walkPos: toriiWalk,
          walkYaw: yawToward(toriiWalk, 52, -12),
          aerialPos: [20.5, 13.8, 10.5],
          aerialTarget: [10.6, 7.2, -6.5]
        },
        shrine: {
          label: 'Hilltop Shrine',
          walkPos: shrineWalk,
          walkYaw: yawToward(shrineWalk, 20, -108),
          aerialPos: [-8.2, 18.2, -11.8],
          aerialTarget: [1.8, 10.2, -24.8]
        },
        bambooTea: {
          label: 'Tea & Bamboo',
          walkPos: bambooTeaWalk,
          walkYaw: yawToward(bambooTeaWalk, -63, -24),
          aerialPos: [-7.8, 13.2, 8.2],
          aerialTarget: [-16.2, 6.6, -8.5]
        },
        irisMarsh: {
          label: 'Iris Zigzag Bridge',
          walkPos: irisMarshWalk,
          walkYaw: yawToward(irisMarshWalk, 62, 64),
          aerialPos: [6.8, 11.8, 26.2],
          aerialTarget: [13.8, 4.4, 16.5]
        }
      },
      lanternLights,
      sakuraCanopies,
      bellTower: {
        center: world.toWorld(38, 47, -102),
        triggerPos: world.toWorld(38, 39, -95)
      },
      tsukubai: {
        pivot: world.toWorld(-45, 24.1, -7.6),
        basin: world.toWorld(-45, 23.0, -7.0)
      },
      waterfall: {
        top: world.toWorld(96, 63, -122),
        mid: world.toWorld(88, 39, -104),
        base: world.toWorld(78, 19, -84)
      },
      minimap: {
        size: minimapSize,
        colors: minimapColors
      }
    };
  }

  window.SakuraLandscape.buildValley = buildValley;
})();
