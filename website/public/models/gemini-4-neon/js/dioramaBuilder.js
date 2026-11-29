import {
  VoxelGrid,
  MAT_MATTE,
  MAT_LACQUER,
  MAT_EMISSIVE,
  MAT_WATER,
  voxelHash,
} from './voxelEngine.js';

export const GRID_X = 120;
export const GRID_Y = 96;
export const GRID_Z = 120;
export const VOXEL_SCALE = 0.135;

const PAL = {
  // Collector's plinth & geological strata
  plinthDark: 0x1d1b22,
  plinthMid: 0x2b2831,
  brassInlay: 0xc59d4a,
  basaltDeep: 0x363942,
  basaltMid: 0x454954,
  basaltLight: 0x565b68,
  soilDark: 0x4d382d,
  soilMid: 0x5f4638,
  soilLight: 0x715644,
  sandLight: 0xd2be9c,
  sandMid: 0xc0a884,
  sandPebble: 0x867c72,
  quartzFlecks: 0xc5bfb6,

  // Kyoto moss & garden foliage
  mossShadow: 0x416833,
  mossDeep: 0x507c3e,
  mossMid: 0x64924c,
  mossLight: 0x7aa85c,
  mossBright: 0x90ba6c,
  bambooDark: 0x4e7c3b,
  bambooStalk: 0x67984b,
  bambooNode: 0x8db86c,
  bambooLeafA: 0x477738,
  bambooLeafB: 0x60934b,
  bambooLeafC: 0x7db060,

  // Hero Sakura Tree
  barkDeep: 0x322120,
  barkDark: 0x422d2a,
  barkMid: 0x553b36,
  barkLight: 0x6c4e47,
  sakuraShadow: 0xc75a7e,
  sakuraDeep: 0xd97092,
  sakuraRose: 0xea8ca9,
  sakuraPink: 0xf6a9c2,
  sakuraBlush: 0xfcc7d7,
  sakuraCream: 0xffe2ec,
  sakuraWhite: 0xfff5f8,
  sproutGreen: 0x83b461,

  // Japanese Architecture
  vermilionDark: 0x9e2820,
  vermilion: 0xc8372c,
  vermilionHi: 0xdf4c3f,
  blackLacquer: 0x222128,
  blackHighlight: 0x34333d,
  gold: 0xe2b64e,
  goldBright: 0xf7d87c,
  woodDeep: 0x3a271d,
  woodDark: 0x4c3426,
  woodCedar: 0x75523b,
  woodDeck: 0x9c7454,
  woodLight: 0xc7a078,
  plaster: 0xf2ece0,
  plasterShade: 0xe2dace,
  roofDeep: 0x2a2f38,
  roofDark: 0x353b46,
  roofMid: 0x444b59,
  roofLight: 0x596272,
  roofCap: 0x767f8f,
  tatami: 0xbab77d,
  tatamiEdge: 0x2f483d,
  scrollPaper: 0xf4ead2,
  scrollInk: 0x2b292e,

  // Stone & Zen Gravel
  stoneDeep: 0x63666d,
  stoneDark: 0x767a82,
  stoneMid: 0x8e9299,
  stoneLight: 0xa6aaaf,
  stonePale: 0xbac0c6,
  stoneMoss: 0x6d8661,
  zenSand: 0xe7e3db,
  zenGroove: 0xcac5bc,

  // Water & Emissive
  waterDeep: 0x287f89,
  waterMid: 0x399ca2,
  waterShallow: 0x51b7b8,
  waterFoam: 0xe4f9fa,
  shojiGlow: 0xfff0c8,
  lanternFlame: 0xffa438,
  lanternWarm: 0xffd378,

  // Accents
  crimsonCloth: 0xc42d36,
  crimsonDark: 0x982028,
  creamPaper: 0xf8f0e2,
  dangoPink: 0xf5a2bc,
  dangoWhite: 0xfff8f2,
  dangoGreen: 0x7bb058,
  ceramicTeapot: 0x2a2c33,
  celadonCup: 0xa4cbb8,
  shimenawa: 0xd5b56d,
  shimenawaDark: 0xb69550,
  shideWhite: 0xfcf9f4,
  lotusOuter: 0xec7fa6,
  lotusInner: 0xfac3d6,
  lotusCore: 0xf6cf52,
  lilyPad: 0x4a8643,
  lilyPadLight: 0x639e56,
};

// Organic pond mask on 120x120 grid (>0 inside pond, <=0 land)
export function pondSignedDistance(x, z) {
  // 1. Wide front-right cutaway koi lagoon (opens cleanly to x=119 and z=119)
  const dx1 = (x - 88) / 46;
  const dz1 = (z - 106) / 23;
  const d1 = 1.0 - (dx1 * dx1 + dz1 * dz1);

  // 2. Center-front pond expansion south of bridge
  const dx2 = (x - 59) / 18;
  const dz2 = (z - 92) / 29;
  const d2 = 1.0 - (dx2 * dx2 + dz2 * dz2);

  // 3. Winding stream channel under bridge from waterfall plunge pool
  const streamCenter = 59.5 + Math.sin((z - 38) * 0.082) * 4.2;
  const halfWidth = z < 44 ? 8.6 : 10.6;
  const d3 = 1.0 - Math.abs(x - streamCenter) / halfWidth;
  const streamVal = (z >= 32 && z <= 90) ? d3 : -1;

  // 4. Clean front-right cutaway zone opening out to x=119 and z=119
  let cornerVal = -1;
  if (x >= 46 && z >= 88) {
    const shore = 89.0 + Math.sin(x * 0.075) * 2.8 - (x > 92 ? (x - 92) * 0.14 : 0);
    if (z >= shore) {
      cornerVal = (z - shore) * 0.12;
    }
  }

  // Mossy rock promontory jutting gracefully into pond for the Yukimi-doro snow-viewing lantern!
  const dProm = Math.hypot((x - 102) / 7.8, (z - 84) / 6.8);
  let val = Math.max(d1, d2, streamVal, cornerVal);
  if (dProm < 1.0) {
    val = Math.min(val, dProm - 1.0);
  }
  return val;
}

export function isPond(x, z) {
  return pondSignedDistance(x, z) > 0;
}

function getGroundHeight(x, z) {
  let h = 18;

  // Back-left Sakura Knoll (smooth terraced hill around (30, 34))
  const dKnoll = Math.hypot((x - 28) / 29, (z - 32) / 31);
  if (dKnoll < 1.15) {
    const lift = Math.max(0, 1.0 - dKnoll / 1.15);
    h = Math.max(h, 18 + Math.round(lift * 6.5));
  }
  if (x >= 12 && x <= 46 && z >= 16 && z <= 50 && dKnoll < 0.85) {
    h = Math.max(h, 24);
  }

  // Back-right Tea Pavilion raised ishigaki stone terrace (y = 24)
  if (x >= 74 && x <= 116 && z >= 6 && z <= 48) {
    h = 24;
  }

  // Zen gravel garden platform on right-mid side (y = 20)
  if (x >= 93 && x <= 116 && z >= 50 && z <= 76) {
    h = Math.max(h, 20);
  }

  // Back-center Waterfall rocky basalt crags (x: 48..74, z: 4..32)
  if (x >= 47 && x <= 74 && z <= 33) {
    const backSlope = Math.max(0, (33 - z) / 24);
    const centerFocus = 1.0 - Math.min(1, Math.abs(x - 60) / 16);
    const crag = Math.round(
      backSlope * 16.5 +
      centerFocus * 5.2 +
      Math.sin(x * 0.25) * 1.3 +
      voxelHash(Math.floor(x / 2), 0, Math.floor(z / 2), 5) * 2.2
    );
    h = Math.max(h, 19 + crag);
  }

  return Math.min(40, h);
}

export function buildSakuraDiorama() {
  const grid = new VoxelGrid(GRID_X, GRID_Y, GRID_Z);
  const metadata = {
    lanternLights: [],
    teapotPos: null,
    waterfallPos: null,
    shishiOdoshiPos: null,
    sakuraBounds: [],
    pondSurfaceY: 16.6,
    hangingLanternAnchors: [],
    floatingLanternSpots: [
      { x: 74, z: 103 },
      { x: 96, z: 109 },
      { x: 58, z: 97 },
    ],
  };

  buildBaseAndTerrain(grid);
  buildWaterfallAndPondDetails(grid, metadata);
  buildSteppingStonesAndSteps(grid);
  buildZenGarden(grid);
  buildToriiAndKitsune(grid, metadata);
  buildArchedBridge(grid);
  buildTeaPavilion(grid, metadata);
  buildStoneLanterns(grid, metadata);
  buildSakuraTree(grid, metadata);
  buildCulturalDetails(grid, metadata);

  return { grid, metadata };
}

// ============================================================
// 1. Museum Collector's Plinth, Geological Cutaway & Mossy Terrain
// ============================================================
function buildBaseAndTerrain(grid) {
  const sx = grid.sizeX;
  const sz = grid.sizeZ;

  // Sleek recessed dark walnut / charred cedar plinth with antique-brass inlay stripe
  for (let z = 0; z < sz; z++) {
    for (let x = 0; x < sx; x++) {
      // y = 0 recessed shadow reveal
      if (x >= 2 && x <= sx - 3 && z >= 2 && z <= sz - 3) {
        grid.set(x, 0, z, PAL.plinthDark, MAT_MATTE, 0.012);
      }
      // y = 1 chamfered outer frame
      if (x >= 1 && x <= sx - 2 && z >= 1 && z <= sz - 2) {
        grid.set(x, 1, z, PAL.plinthDark, MAT_MATTE, 0.015);
      }
      // y = 2 gallery rim with crisp brushed antique brass inlay line around perimeter
      const isOuter = x === 0 || x === sx - 1 || z === 0 || z === sz - 1;
      grid.set(
        x, 2, z,
        isOuter ? PAL.brassInlay : PAL.plinthMid,
        isOuter ? MAT_LACQUER : MAT_MATTE,
        0.015
      );
    }
  }

  // Stratified earth, volcanic rock, cutaway pond, and lush mossy surface
  for (let z = 0; z < sz; z++) {
    for (let x = 0; x < sx; x++) {
      const pondDist = pondSignedDistance(x, z);
      const pond = pondDist > 0;
      const strataWave = Math.sin(x * 0.09 + z * 0.07) * 1.4;

      if (pond) {
        // Sandy pebbled riverbed (deeper in middle of lagoon, shallower toward shore)
        const floorY = pondDist > 0.32 ? 8 : pondDist > 0.14 ? 9 : 10;
        for (let y = 3; y <= floorY; y++) {
          if (y <= 6) {
            const h = voxelHash(x, y, z, 2);
            const c = h > 0.65 ? PAL.basaltLight : h > 0.3 ? PAL.basaltMid : PAL.basaltDeep;
            grid.set(x, y, z, c, MAT_MATTE, 0.04);
          } else {
            const h = voxelHash(x, y, z, 7);
            let c = h > 0.82 ? PAL.sandPebble : h > 0.45 ? PAL.sandLight : PAL.sandMid;
            if (h > 0.94) c = PAL.stoneDark;
            grid.set(x, y, z, c, MAT_MATTE, 0.04);
          }
        }
        // Crystal-clear depth-graded turquoise pond water (y = floorY+1 .. 16)
        for (let y = floorY + 1; y <= 16; y++) {
          const wCol = y <= 11 ? PAL.waterDeep : y <= 14 ? PAL.waterMid : PAL.waterShallow;
          grid.set(x, y, z, wCol, MAT_WATER, 0.012);
        }
      } else {
        const topY = getGroundHeight(x, z);
        const isIshigakiWall =
          ((x === 74 || x === 75) && z >= 6 && z <= 48) ||
          ((z === 47 || z === 48) && x >= 74 && x <= 116);

        for (let y = 3; y <= topY; y++) {
          if (y <= 8 + strataWave) {
            // Deep volcanic basalt stratum with subtle quartz veins
            const h = voxelHash(x, y, z, 3);
            let c = h > 0.7 ? PAL.basaltLight : h > 0.3 ? PAL.basaltMid : PAL.basaltDeep;
            if (h > 0.975) c = PAL.quartzFlecks;
            grid.set(x, y, z, c, MAT_MATTE, 0.04);
          } else if (y < topY - 1) {
            if (isIshigakiWall && y >= 18) {
              // Authentic interlocking Japanese castle-style granite masonry blocks!
              const bx = Math.floor((x + (Math.floor(y / 3) % 2) * 2) / 4);
              const by = Math.floor(y / 3);
              const bz = Math.floor((z + (by % 2) * 2) / 4);
              const bh = voxelHash(bx, by, bz, 19);
              const isMortar = y % 3 === 0 && bh > 0.55;
              const c = isMortar ? PAL.stoneMoss : bh > 0.65 ? PAL.stoneLight : bh > 0.3 ? PAL.stoneMid : PAL.stoneDark;
              grid.set(x, y, z, c, MAT_MATTE, 0.035);
            } else if (topY >= 26 && z <= 33 && x >= 47 && x <= 74) {
              // Basalt waterfall cliff crags
              const h = voxelHash(x, y, z, 12);
              const c = h > 0.74 ? PAL.stoneMoss : h > 0.35 ? PAL.basaltMid : PAL.basaltDeep;
              grid.set(x, y, z, c, MAT_MATTE, 0.045);
            } else {
              // Rich volcanic loam earth stratum
              const h = voxelHash(x, y, z, 4);
              const c = h > 0.65 ? PAL.soilLight : h > 0.3 ? PAL.soilMid : PAL.soilDark;
              grid.set(x, y, z, c, MAT_MATTE, 0.04);
            }
          } else if (y === topY - 1) {
            // Sub-moss rich topsoil or mossy overhang on cutaway edge
            const isCutaway = x === 0 || x === sx - 1 || z === 0 || z === sz - 1;
            const overhang = isCutaway && voxelHash(x, y, z, 21) > 0.35;
            grid.set(x, y, z, overhang ? PAL.mossShadow : PAL.soilDark, MAT_MATTE, 0.04);
          } else {
            // Velvet Kyoto moss surface dusted with fallen sakura petals
            const h = voxelHash(x, y, z, 15);
            const patch = Math.sin(x * 0.14) * Math.cos(z * 0.14);
            let c;
            if (topY >= 29 && z <= 33 && x >= 48 && x <= 73) {
              c = h > 0.45 ? PAL.mossDeep : PAL.basaltLight;
            } else {
              const v = h + patch * 0.18;
              c = v > 0.82 ? PAL.mossBright : v > 0.54 ? PAL.mossLight : v > 0.25 ? PAL.mossMid : PAL.mossDeep;
            }
            // Delicate drifts of fallen pink sakura petals beneath the canopy
            const dSakura = Math.hypot(x - 38, z - 44);
            if (dSakura < 34 && !(x >= 74 && z <= 48) && !(x >= 93 && z >= 50 && z <= 76)) {
              const density = 0.94 - Math.max(0, (34 - dSakura) / 34) * 0.13;
              if (h > density) {
                c = h > 0.96 ? PAL.sakuraCream : h > 0.92 ? PAL.sakuraBlush : PAL.sakuraPink;
              }
            }
            grid.set(x, y, z, c, MAT_MATTE, 0.035);
          }
        }

        // Hanging mossy drapes along cutaway edge (y = topY - 2)
        const isCutaway = x === 0 || x === sx - 1 || z === 0 || z === sz - 1;
        if (isCutaway && topY <= 24 && voxelHash(x, topY, z, 29) > 0.62) {
          grid.set(x, topY - 2, z, PAL.mossDeep, MAT_MATTE, 0.04);
        }
      }
    }
  }

  // Exposed snaking subterranean sakura roots visible on the cutaway earth walls (x = 0 and z = 0)!
  const cutawayRoots = [
    [{ x: 0, y: 18, z: 32 }, { x: 0, y: 14, z: 40 }, 1.1, 0.7],
    [{ x: 0, y: 14, z: 40 }, { x: 0, y: 11, z: 48 }, 0.7, 0.4],
    [{ x: 0, y: 19, z: 24 }, { x: 0, y: 13, z: 16 }, 1.0, 0.5],
    [{ x: 24, y: 19, z: 0 }, { x: 34, y: 14, z: 0 }, 1.1, 0.6],
    [{ x: 34, y: 14, z: 0 }, { x: 42, y: 11, z: 0 }, 0.6, 0.35],
  ];
  for (const [p0, p1, r0, r1] of cutawayRoots) {
    grid.drawTaperedSegment(p0, p1, r0, r1, PAL.barkDark, MAT_MATTE, 0.04);
  }

  // Sculpted natural mossy shoreline boulders framing the pond & stream
  const shoreRocks = [
    [43, 18, 88, 3.8, 2.3, 3.4],
    [47, 18, 63, 4.0, 2.6, 3.6],
    [73, 18, 64, 3.5, 2.2, 3.4],
    [79, 18, 85, 4.2, 2.4, 3.5],
    [102, 18, 84, 6.2, 2.6, 5.4], // Yukimi-doro snow-viewing promontory rock!
    [110, 18, 81, 3.8, 2.6, 3.6],
    [48, 19, 49, 4.4, 3.2, 3.8],
    [70, 19, 47, 4.0, 2.8, 3.6],
  ];
  for (const [cx, cy, cz, rx, ry, rz] of shoreRocks) {
    grid.fillEllipsoid(cx, cy, cz, rx, ry, rz, (x, y, z, d, dx, dy) => {
      const n = voxelHash(x, y, z, 22);
      if (dy > 0.38 && n > 0.32) return n > 0.68 ? PAL.mossLight : PAL.mossMid;
      return n > 0.55 ? PAL.stoneMid : PAL.stoneDark;
    }, MAT_MATTE, 0.04);
  }
}

// ============================================================
// 2. Multi-Tier Waterfall, Shishi-Odoshi, Lotus Blossoms & Riverbed
// ============================================================
function buildWaterfallAndPondDetails(grid, metadata) {
  // Carve upper mountain spring pool at y = 32 (x: 56..64, z: 14..22)
  for (let z = 14; z <= 22; z++) {
    for (let x = 56; x <= 64; x++) {
      for (let y = 32; y <= 42; y++) grid.clear(x, y, z);
      grid.set(x, 31, z, PAL.basaltDeep, MAT_MATTE, 0.04);
      grid.set(x, 32, z, PAL.waterShallow, MAT_WATER, 0.015);
    }
  }
  // Upper cascade chute (z = 23..25, y = 24..32)
  for (let x = 57; x <= 63; x++) {
    for (let y = 24; y <= 32; y++) {
      grid.clear(x, y, 24);
      grid.clear(x, y, 25);
      grid.set(x, y, 23, (x === 57 || x === 63) ? PAL.waterFoam : PAL.waterShallow,
        (x === 57 || x === 63) ? MAT_MATTE : MAT_WATER, 0.02);
    }
  }
  // Mid mossy splash basin (z = 24..30, y = 22..23)
  for (let z = 24; z <= 30; z++) {
    for (let x = 55; x <= 65; x++) {
      for (let y = 24; y <= 40; y++) grid.clear(x, y, z);
      grid.set(x, 21, z, PAL.basaltDeep, MAT_MATTE, 0.04);
      const isFoam = z <= 25 && x >= 57 && x <= 63;
      grid.set(x, 22, z, PAL.waterMid, MAT_WATER, 0.015);
      grid.set(x, 23, z, isFoam ? PAL.waterFoam : PAL.waterShallow, isFoam ? MAT_MATTE : MAT_WATER, 0.02);
    }
  }
  // Lower twin cascade pouring into main pond (z = 31..32, y = 16..23)
  for (let x = 56; x <= 64; x++) {
    // Split cascade around a mossy rock pillar at x=60!
    if (x === 60) {
      for (let y = 16; y <= 24; y++) {
        grid.set(x, y, 31, y === 24 ? PAL.mossMid : PAL.basaltMid, MAT_MATTE, 0.04);
      }
      continue;
    }
    for (let y = 16; y <= 23; y++) {
      grid.set(x, y, 31, PAL.waterShallow, MAT_WATER, 0.02);
    }
    // Frothy white plunge foam on water surface
    if (x >= 57 && x <= 63) {
      grid.set(x, 16, 32, PAL.waterFoam, MAT_MATTE, 0.02);
      if (voxelHash(x, 16, 33, 31) > 0.4) {
        grid.set(x, 16, 33, PAL.waterFoam, MAT_MATTE, 0.02);
      }
    }
  }
  metadata.waterfallPos = { x: 60, y: 24, z: 28 };

  // Dramatic mossy cliff crags framing the waterfall
  grid.fillEllipsoid(52, 29, 23, 5.2, 6.8, 5.0, (x, y, z, d, dx, dy) =>
    dy > 0.35 ? PAL.mossDeep : PAL.basaltMid, MAT_MATTE, 0.045);
  grid.fillEllipsoid(68, 28, 23, 5.4, 6.2, 4.8, (x, y, z, d, dx, dy) =>
    dy > 0.35 ? PAL.mossMid : PAL.basaltMid, MAT_MATTE, 0.045);

  // Carved Tsukubai Stone Water Basin + Bamboo Shishi-Odoshi at (48, 20, 42)
  const tx = 48, ty = 20, tz = 42;
  for (let dz = -2; dz <= 2; dz++) {
    for (let dx = -2; dx <= 2; dx++) {
      if (dx * dx + dz * dz > 5) continue;
      const isHollow = dx * dx + dz * dz <= 1;
      grid.set(tx + dx, ty - 1, tz + dz, PAL.stoneDark, MAT_MATTE, 0.04);
      grid.set(tx + dx, ty, tz + dz, isHollow ? PAL.waterShallow : PAL.stoneMid, isHollow ? MAT_WATER : MAT_MATTE, 0.035);
      if (!isHollow) {
        grid.set(tx + dx, ty + 1, tz + dz, PAL.stoneLight, MAT_MATTE, 0.035);
      }
    }
  }
  // Tiny wooden hishaku water ladle resting across basin rim
  for (let dx = -2; dx <= 2; dx++) {
    grid.set(tx + dx, ty + 2, tz - 1, PAL.woodLight, MAT_MATTE, 0.02);
  }
  grid.set(tx + 2, ty + 2, tz, PAL.woodLight, MAT_MATTE, 0.02);

  // Vertical bamboo water spout feeding the Shishi-odoshi
  for (let y = ty; y <= ty + 7; y++) {
    grid.set(tx - 2, y, tz - 3, y % 3 === 0 ? PAL.bambooNode : PAL.bambooStalk, MAT_MATTE, 0.03);
  }
  grid.set(tx - 2, ty + 7, tz - 2, PAL.bambooStalk, MAT_MATTE, 0.03);
  grid.set(tx - 2, ty + 6, tz - 1, PAL.waterFoam, MAT_MATTE, 0.02);
  // Forked bamboo pivot posts for rocking clapper arm
  for (let y = ty; y <= ty + 3; y++) {
    grid.set(tx - 3, y, tz - 1, PAL.bambooDark, MAT_MATTE, 0.025);
    grid.set(tx - 1, y, tz - 1, PAL.bambooDark, MAT_MATTE, 0.025);
  }
  metadata.shishiOdoshiPos = { x: tx - 2, y: ty + 3.2, z: tz - 1 };

  // Submerged mossy river boulders visible through crystal-clear cutaway pond!
  const underwaterRocks = [
    [70, 9.5, 98, 4.4, 2.4, 3.8],
    [92, 9.5, 103, 5.0, 2.8, 4.4],
    [108, 9.5, 96, 3.8, 2.5, 3.6],
    [54, 9.5, 95, 3.5, 2.2, 3.2],
    [82, 9.0, 111, 3.4, 1.8, 2.8],
  ];
  for (const [cx, cy, cz, rx, ry, rz] of underwaterRocks) {
    grid.fillEllipsoid(cx, cy, cz, rx, ry, rz, (x, y, z, d, dx, dy) =>
      dy > 0.35 ? PAL.stoneMoss : PAL.stoneDark, MAT_MATTE, 0.04);
  }

  // Sculpted Floating Lily Pads & Multi-Layered Blooming Lotus Flowers (Hasu)!
  const lilyPads = [
    { x: 84, z: 98, r: 4.2, notch: 0, hasLotus: true },
    { x: 92, z: 108, r: 2.8, notch: 2, hasLotus: false },
    { x: 68, z: 104, r: 3.9, notch: 1, hasLotus: true },
    { x: 62, z: 110, r: 2.6, notch: 3, hasLotus: false },
    { x: 106, z: 104, r: 4.0, notch: 2, hasLotus: true },
    { x: 100, z: 111, r: 2.5, notch: 0, hasLotus: false },
    { x: 56, z: 54, r: 2.8, notch: 1, hasLotus: true },
    { x: 64, z: 62, r: 2.4, notch: 3, hasLotus: false },
  ];
  for (const pad of lilyPads) {
    const ir = Math.ceil(pad.r);
    for (let dz = -ir; dz <= ir; dz++) {
      for (let dx = -ir; dx <= ir; dx++) {
        const dist = Math.hypot(dx, dz);
        if (dist > pad.r) continue;
        // Authentic V-shaped lily pad notch!
        if (pad.notch === 0 && dx > 0 && Math.abs(dz) <= Math.floor(dx * 0.4)) continue;
        if (pad.notch === 1 && dz > 0 && Math.abs(dx) <= Math.floor(dz * 0.4)) continue;
        if (pad.notch === 2 && dx < 0 && Math.abs(dz) <= Math.floor(-dx * 0.4)) continue;
        if (pad.notch === 3 && dz < 0 && Math.abs(dx) <= Math.floor(-dz * 0.4)) continue;

        const isRim = dist > pad.r - 1.0;
        grid.set(pad.x + dx, 16, pad.z + dz, isRim ? PAL.lilyPadLight : PAL.lilyPad, MAT_MATTE, 0.035);
      }
    }
    // Delicate curving underwater lotus stem reaching down to riverbed
    for (let y = 9; y <= 15; y++) {
      const sway = Math.round(Math.sin(y * 0.4) * 0.6);
      grid.set(pad.x + sway, y, pad.z, PAL.mossShadow, MAT_MATTE, 0.03);
    }
    if (pad.hasLotus) {
      // Multi-layered lotus flower: outer rose petals, raised inner blush petals, golden stamen center!
      const lx = pad.x, lz = pad.z;
      const outerPetals = [
        [-2, 0], [2, 0], [0, -2], [0, 2], [-1, -1], [1, -1], [-1, 1], [1, 1],
      ];
      for (const [ox, oz] of outerPetals) {
        grid.set(lx + ox, 17, lz + oz, PAL.lotusOuter, MAT_MATTE, 0.025);
      }
      const innerPetals = [[-1, 0], [1, 0], [0, -1], [0, 1]];
      for (const [ox, oz] of innerPetals) {
        grid.set(lx + ox, 17, lz + oz, PAL.lotusInner, MAT_MATTE, 0.02);
        grid.set(lx + ox, 18, lz + oz, PAL.sakuraWhite, MAT_MATTE, 0.02);
      }
      grid.set(lx, 17, lz, PAL.lotusCore, MAT_MATTE, 0.015);
      grid.set(lx, 18, lz, PAL.lotusCore, MAT_MATTE, 0.015);
    }
  }

  // Slender pond-edge water reeds & sweet flag (shobu iris leaves)
  const reedClusters = [
    [45, 102], [46, 106], [47, 96], [44, 111],
    [80, 90], [112, 89], [114, 93], [115, 87],
    [50, 58], [69, 55], [49, 66],
  ];
  for (const [rx, rz] of reedClusters) {
    for (let k = 0; k < 3; k++) {
      const ox = rx + (k === 1 ? 1 : k === 2 ? -1 : 0);
      const oz = rz + (k === 2 ? 1 : 0);
      const h = 5 + Math.floor(voxelHash(ox, k, oz, 41) * 6);
      for (let y = 16; y < 16 + h; y++) {
        const lean = y > 16 + h - 3 ? 1 : 0;
        const col = y >= 16 + h - 2 ? PAL.mossBright : PAL.mossDeep;
        grid.setIfEmpty(ox + lean, y, oz, col, MAT_MATTE, 0.035);
      }
    }
  }
}

// ============================================================
// 3. Organic Tobi-ishi Stepping Stones & Carved Granite Stairs
// ============================================================
function buildSteppingStonesAndSteps(grid) {
  const stones = [
    [25, 18, 112, 3.2, 2.5],
    [25, 18, 104, 3.4, 2.6],
    [25, 18, 95, 3.8, 2.8],
    [25, 18, 86, 3.3, 2.6],
    [30, 18, 81, 3.2, 2.6],
    [36, 18, 77, 3.2, 2.7],
    // East of bridge leading to Tea Pavilion staircase
    [82, 18, 77, 3.4, 2.7],
    [87, 18, 71, 3.2, 2.6],
    [88, 18, 65, 3.4, 2.6],
    // Garden branch path to Hanami bench
    [24, 19, 73, 2.8, 2.3],
    [23, 20, 66, 2.8, 2.3],
  ];
  for (const [cx, cy, cz, rx, rz] of stones) {
    for (let dz = -4; dz <= 4; dz++) {
      for (let dx = -4; dx <= 4; dx++) {
        const d = (dx * dx) / (rx * rx) + (dz * dz) / (rz * rz);
        if (d <= 1.0) {
          const isRim = d > 0.72;
          const h = voxelHash(cx + dx, cy, cz + dz, 51);
          const col = isRim ? PAL.stoneDark : h > 0.5 ? PAL.stoneLight : PAL.stoneMid;
          grid.set(cx + dx, cy, cz + dz, col, MAT_MATTE, 0.03);
        }
      }
    }
  }

  // Carved granite staircase rising smoothly from y = 18 to y = 24 (x: 84..93, z: 60..49)
  for (let s = 0; s < 6; s++) {
    const stepY = 19 + s;
    const z1 = 60 - s * 2;
    const z0 = z1 - 1;
    for (let z = z0; z <= z1; z++) {
      for (let x = 84; x <= 93; x++) {
        const isCurb = x === 84 || x === 93;
        for (let y = 18; y <= stepY + (isCurb ? 1 : 0); y++) {
          let col = PAL.stoneMid;
          if (isCurb) col = y === stepY + 1 ? PAL.stoneMoss : PAL.stoneDark;
          else if (y === stepY) col = (z === z1) ? PAL.stonePale : PAL.stoneLight;
          grid.set(x, y, z, col, MAT_MATTE, 0.03);
        }
      }
    }
  }
}

// ============================================================
// 4. Sculpted Karesansui Zen Raked Sand Garden
// ============================================================
function buildZenGarden(grid) {
  // Framed Zen gravel sanctuary (x: 94..115, z: 52..74, y = 20)
  for (let z = 52; z <= 74; z++) {
    for (let x = 94; x <= 115; x++) {
      const isBorder = x === 94 || x === 115 || z === 52 || z === 74;
      if (isBorder) {
        grid.set(x, 20, z, PAL.stoneDeep, MAT_MATTE, 0.03);
        grid.set(x, 21, z, voxelHash(x, 21, z, 57) > 0.72 ? PAL.stoneMoss : PAL.stoneDark, MAT_MATTE, 0.03);
      } else {
        // Flowing concentric raked ripples (samon) around Sanzon-seki stone triad at (105, 63)
        const dMain = Math.hypot(x - 105, z - 63);
        const dSub = Math.hypot(x - 100, z - 67);
        const dMin = Math.min(dMain, dSub * 1.15);
        const ridge = dMin < 8.5 ? (Math.round(dMin) % 2 === 0) : ((x + Math.round(Math.sin(z * 0.28) * 1.2)) % 2 === 0);
        grid.set(x, 20, z, ridge ? PAL.zenSand : PAL.zenGroove, MAT_MATTE, 0.012);
      }
    }
  }
  // Sculptural Sanzon-seki (Buddhist triad) scholar's rocks with velvet moss collars
  grid.fillEllipsoid(105, 22.8, 63, 2.6, 3.8, 2.3, (x, y, z, d, dx, dy) =>
    dy > 0.55 ? PAL.mossMid : dy < -0.5 ? PAL.mossDeep : PAL.stoneDeep, MAT_MATTE, 0.04);
  grid.fillEllipsoid(101, 21.8, 66, 1.8, 2.2, 1.7, (x, y, z, d, dx, dy) =>
    dy > 0.5 ? PAL.mossLight : PAL.stoneDark, MAT_MATTE, 0.04);
  grid.fillEllipsoid(109, 21.4, 60, 1.6, 1.7, 1.5, (x, y, z, d, dx, dy) =>
    dy > 0.5 ? PAL.mossMid : PAL.stoneMid, MAT_MATTE, 0.04);
}

// ============================================================
// 5. Grand Curved Myojin Torii Gate & Twin Stone Kitsune Guardians
// ============================================================
function buildToriiAndKitsune(grid, metadata) {
  // Centered at x = 25, z = 94 (spanning x = 13..37, height y = 18..49)
  const zc = 94;

  // 1. Chamfered octagonal dark granite pillar bases (kamebara) & subtle inward-leaning vermilion columns
  for (const baseX of [16, 34]) {
    const leanDir = baseX < 25 ? 1 : -1;
    // Granite kamebara footing (y = 18..22)
    grid.drawCylinderY(baseX, 18, 22, zc, 2.3, 1.9, (x, y, z) =>
      y === 22 ? PAL.blackHighlight : PAL.blackLacquer, MAT_LACQUER, 0.02);

    // Tall tapered vermilion columns leaning very gently inward toward top (y = 23..44)
    for (let y = 23; y <= 44; y++) {
      const t = (y - 23) / 21;
      const cx = baseX + leanDir * t * 0.7;
      const r = 1.65 - t * 0.18;
      for (let dz = -2; dz <= 2; dz++) {
        for (let dx = -2; dx <= 2; dx++) {
          if (dx * dx + dz * dz <= r * r + 0.15) {
            grid.set(Math.round(cx + dx), y, zc + dz, PAL.vermilion, MAT_LACQUER, 0.02);
          }
        }
      }
    }
  }

  // 2. Lower horizontal tie beam (nuki) at y = 37..38 with projecting ends & dark wedges (kusabi)
  grid.fillBox(10, 37, zc - 1, 40, 38, zc + 1, PAL.vermilion, MAT_LACQUER, 0.02);
  // Decorative dark lacquer wedges clamping the nuki at each pillar
  for (const px of [16, 34]) {
    grid.fillBox(px - 1, 36, zc - 2, px + 1, 39, zc + 2, (x, y, z) =>
      (z === zc - 2 || z === zc + 2) ? PAL.blackLacquer : null, MAT_LACQUER, 0.01);
  }

  // 3. Parabolically swooping upper lintel (shimaki) + upturned black lacquer cap (kasagi)
  for (let x = 7; x <= 43; x++) {
    const u = Math.abs(x - 25) / 18; // 0 at center .. 1 at wingtips
    const soriLift = Math.pow(u, 2.4) * 3.4;
    const baseY = Math.round(44 + soriLift);

    // Lower vermilion shimaki beam
    if (x >= 9 && x <= 41) {
      grid.fillBox(x, baseY, zc - 1, x, baseY + 1, zc + 1, PAL.vermilionHi, MAT_LACQUER, 0.02);
    }
    // Wide overhanging black lacquer kasagi cap curving skyward at ends!
    grid.fillBox(x, baseY + 2, zc - 2, x, baseY + 3, zc + 2, (vx, vy, vz) =>
      vy === baseY + 3 ? PAL.blackHighlight : PAL.blackLacquer, MAT_LACQUER, 0.015);
  }

  // 4. Ornate gold-framed central nameplate (gakuzuka) with golden sanctuary crest
  grid.fillBox(23, 39, zc - 1, 27, 43, zc + 1, (x, y, z) => {
    const isOuterFrame = (x === 23 || x === 27) || (y === 39 || y === 43);
    if (isOuterFrame) return PAL.gold;
    // Center golden sanctuary kanji crest on dark lacquer ground
    if (x === 25 && y === 41) return PAL.goldBright;
    if ((x === 25 && (y === 40 || y === 42)) || (y === 41 && (x === 24 || x === 26))) {
      return (z === zc + 1 || z === zc - 1) ? PAL.goldBright : PAL.blackLacquer;
    }
    return PAL.blackLacquer;
  }, MAT_LACQUER, 0.01);

  // 5. Twisted golden-straw Shimenawa rope draped gracefully with 5 crisp white zig-zag Shide streamers
  for (let x = 18; x <= 32; x++) {
    const u = (x - 25) / 7;
    const sagY = Math.round(34.2 + u * u * 2.2);
    const thick = Math.abs(u) < 0.45 ? 1 : 0;
    const col = (x % 2 === 0) ? PAL.shimenawa : PAL.shimenawaDark;
    grid.set(x, sagY, zc + 1, col, MAT_MATTE, 0.025);
    if (thick) grid.set(x, sagY + 1, zc + 1, PAL.shimenawa, MAT_MATTE, 0.025);
  }
  // 5 zig-zagging Shide lightning-bolt white paper streamers
  for (const sx of [19, 22, 25, 28, 31]) {
    const u = (sx - 25) / 7;
    const topY = Math.round(33.2 + u * u * 2.2);
    grid.set(sx, topY, zc + 2, PAL.shideWhite, MAT_MATTE, 0.01);
    grid.set(sx + 1, topY - 1, zc + 2, PAL.shideWhite, MAT_MATTE, 0.01);
    grid.set(sx, topY - 2, zc + 2, PAL.shideWhite, MAT_MATTE, 0.01);
    grid.set(sx + 1, topY - 3, zc + 2, PAL.shideWhite, MAT_MATTE, 0.01);
  }

  // Hanging red paper chochin anchor on the Torii beam!
  metadata.hangingLanternAnchors.push({ x: 39.2, y: 37, z: zc });

  // 6. Twin Carved Stone Kitsune (Fox) Shrine Guardians flanking the Torii gate!
  const buildKitsune = (kx, kz, faceZ = 1) => {
    // Mossy tiered stone pedestal (y = 19..22)
    grid.fillBox(kx - 2, 19, kz - 2, kx + 2, 20, kz + 2, PAL.stoneDark, MAT_MATTE, 0.04);
    grid.fillBox(kx - 1, 21, kz - 1, kx + 1, 21, kz + 1, PAL.stoneMid, MAT_MATTE, 0.035);
    // Seated slender fox haunches & chest (y = 22..26)
    grid.fillBox(kx - 1, 22, kz - 1, kx + 1, 24, kz + 1, PAL.stoneLight, MAT_MATTE, 0.03);
    grid.set(kx, 25, kz, PAL.stoneLight, MAT_MATTE, 0.03);
    // Iconic crimson cloth bib (yodarekake) draped across chest!
    grid.set(kx, 24, kz + faceZ, PAL.crimsonCloth, MAT_MATTE, 0.02);
    grid.set(kx, 23, kz + faceZ, PAL.crimsonCloth, MAT_MATTE, 0.02);
    // Pointed fox snout & alert tall fox ears!
    grid.set(kx, 26, kz, PAL.stonePale, MAT_MATTE, 0.025);
    grid.set(kx, 26, kz + faceZ, PAL.stonePale, MAT_MATTE, 0.025);
    grid.set(kx, 26, kz + faceZ * 2, PAL.stoneLight, MAT_MATTE, 0.025); // slender muzzle
    grid.set(kx - 1, 27, kz, PAL.stoneLight, MAT_MATTE, 0.025); // left pointed ear
    grid.set(kx + 1, 27, kz, PAL.stoneLight, MAT_MATTE, 0.025); // right pointed ear
    grid.set(kx - 1, 28, kz, PAL.stonePale, MAT_MATTE, 0.02);
    grid.set(kx + 1, 28, kz, PAL.stonePale, MAT_MATTE, 0.02);
    // Sweeping upright bushy Kitsune tail behind back!
    grid.set(kx, 22, kz - faceZ * 2, PAL.stoneMid, MAT_MATTE, 0.03);
    grid.set(kx, 23, kz - faceZ * 2, PAL.stoneLight, MAT_MATTE, 0.03);
    grid.set(kx, 24, kz - faceZ * 2, PAL.stonePale, MAT_MATTE, 0.03);
    grid.set(kx, 25, kz - faceZ * 2, PAL.stonePale, MAT_MATTE, 0.03);
    grid.set(kx, 26, kz - faceZ, PAL.stoneLight, MAT_MATTE, 0.03);
  };
  buildKitsune(11, 100, 1);
  buildKitsune(39, 100, 1);
}

// ============================================================
// 6. Sculpted Parabolic Vermilion Drum Bridge (Taikobashi)
// ============================================================
function buildArchedBridge(grid) {
  const xStart = 40;
  const xEnd = 78;
  const xMid = 59;
  const halfSpan = 19;

  const archY = (x) => {
    const t = (x - xMid) / halfSpan;
    return 18.2 + Math.cos(t * Math.PI * 0.5) * 7.6;
  };

  // Submerged wooden pilings with granite water-line footings
  for (const px of [48, 70]) {
    const topDeck = Math.floor(archY(px));
    for (const pz of [71, 83]) {
      grid.fillBox(px - 1, 9, pz - 1, px + 1, 11, pz + 1, PAL.stoneDark, MAT_MATTE, 0.04);
      for (let y = 12; y <= topDeck; y++) {
        grid.set(px, y, pz, PAL.woodDeep, MAT_MATTE, 0.03);
        grid.set(px + (px < xMid ? 1 : -1), y, pz, PAL.woodDark, MAT_MATTE, 0.03);
      }
    }
  }

  for (let x = xStart; x <= xEnd; x++) {
    const yDeck = Math.round(archY(x));
    const isPlankSeam = x % 2 === 0;

    // Sculpted curved under-arch stringers & side facia beams (z = 71 and z = 83)
    for (const bz of [71, 83]) {
      grid.set(x, yDeck - 2, bz, PAL.vermilionDark, MAT_LACQUER, 0.02);
      grid.set(x, yDeck - 1, bz, PAL.vermilion, MAT_LACQUER, 0.02);
      grid.set(x, yDeck, bz, PAL.vermilionHi, MAT_LACQUER, 0.02);
    }

    // Warm hinoki timber stepped deck planks (z = 72..82)
    for (let z = 72; z <= 82; z++) {
      const col = isPlankSeam ? PAL.woodDeck : PAL.woodCedar;
      grid.set(x, yDeck, z, col, MAT_MATTE, 0.025);
      // Dark underside timber backing so the arch looks solid from low pond angles
      grid.set(x, yDeck - 1, z, PAL.woodDeep, MAT_MATTE, 0.025);
    }

    // Double-rail curved vermilion balustrades & sculpted gold giboshi finials
    const isMajorPost = x === xStart || x === xMid || x === xEnd;
    const isMidPost = x === 49 || x === 69;

    for (const rz of [71, 83]) {
      // Delicate middle tie-rail & top handrail
      grid.set(x, yDeck + 2, rz, PAL.vermilionDark, MAT_LACQUER, 0.02);
      grid.set(x, yDeck + 4, rz, PAL.vermilionHi, MAT_LACQUER, 0.02);

      if (isMajorPost) {
        for (let dy = 1; dy <= 5; dy++) {
          grid.set(x, yDeck + dy, rz, PAL.vermilion, MAT_LACQUER, 0.02);
        }
        // Sculpted onion-dome brass giboshi finial (white collar + gold bulb + tip)!
        grid.set(x, yDeck + 5, rz, PAL.plaster, MAT_LACQUER, 0.01);
        grid.set(x, yDeck + 6, rz, PAL.gold, MAT_LACQUER, 0.01);
        grid.set(x, yDeck + 7, rz, PAL.goldBright, MAT_LACQUER, 0.01);
      } else if (isMidPost) {
        for (let dy = 1; dy <= 4; dy++) {
          grid.set(x, yDeck + dy, rz, PAL.vermilion, MAT_LACQUER, 0.02);
        }
        grid.set(x, yDeck + 5, rz, PAL.gold, MAT_LACQUER, 0.01);
      } else if (x % 3 === 0) {
        grid.set(x, yDeck + 1, rz, PAL.vermilion, MAT_LACQUER, 0.02);
        grid.set(x, yDeck + 3, rz, PAL.vermilion, MAT_LACQUER, 0.02);
      }
    }
  }
}

// ============================================================
// 7. Grand Chashitsu Tea Pavilion with Open Shoji, Furnished Interior & Curved Irimoya Roof
// ============================================================
function buildTeaPavilion(grid, metadata) {
  // Elevated stone terrace at y = 24
  // Engawa veranda deck: x = 76..110, z = 18..46, top deck y = 28
  // Main room interior: x = 80..106, z = 18..38, walls y = 29..45

  // 1. Stone foundation pads & raised dark cedar foundation stilts (y = 25..27)
  const stiltXs = [76, 82, 88, 94, 100, 106, 110];
  const stiltZs = [18, 25, 32, 39, 46];
  for (const sx of stiltXs) {
    for (const sz of stiltZs) {
      grid.fillBox(sx, 25, sz, sx + 1, 25, sz + 1, PAL.stoneDark, MAT_MATTE, 0.03);
      grid.fillBox(sx, 26, sz, sx, 27, sz, PAL.woodDeep, MAT_MATTE, 0.025);
    }
  }

  // Recessed under-veranda timber lattice skirting (y = 26..27)
  for (let x = 76; x <= 110; x++) {
    grid.set(x, 27, 46, PAL.woodDark, MAT_MATTE, 0.025);
    grid.set(x, 27, 18, PAL.woodDark, MAT_MATTE, 0.025);
    if (x % 2 === 0) grid.set(x, 26, 45, PAL.woodDeep, MAT_MATTE, 0.025);
  }
  for (let z = 18; z <= 46; z++) {
    grid.set(76, 27, z, PAL.woodDark, MAT_MATTE, 0.025);
    grid.set(110, 27, z, PAL.woodDark, MAT_MATTE, 0.025);
    if (z % 2 === 0) grid.set(77, 26, z, PAL.woodDeep, MAT_MATTE, 0.025);
  }

  // 2. Warm Hinoki Cedar Engawa Veranda Deck (y = 28) & Granite Kutsunugi-ishi Entrance Stone
  for (let z = 18; z <= 46; z++) {
    for (let x = 76; x <= 110; x++) {
      const isBorder = x === 76 || x === 110 || z === 18 || z === 46;
      const isInterior = x >= 81 && x <= 105 && z >= 19 && z <= 37;
      if (isInterior) {
        // Woven Tatami mats with dark green brocade borders (heri)!
        const isHeri = x === 81 || x === 105 || z === 19 || z === 37 || x === 93 || z === 28;
        grid.set(x, 28, z, isHeri ? PAL.tatamiEdge : PAL.tatami, MAT_MATTE, 0.02);
      } else {
        const col = isBorder ? PAL.woodCedar : (z % 2 === 0 ? PAL.woodDeck : PAL.woodLight);
        grid.set(x, 28, z, col, MAT_LACQUER, 0.02);
      }
    }
  }
  // Wide carved granite shoe-removal stone (kutsunugi-ishi) at front entrance
  grid.fillBox(85, 25, 47, 92, 26, 48, PAL.stoneLight, MAT_MATTE, 0.03);

  // Engawa veranda wooden handrails on sides & right front
  for (let x = 97; x <= 110; x++) {
    grid.set(x, 32, 46, PAL.woodDark, MAT_MATTE, 0.02);
    grid.set(x, 30, 46, PAL.woodCedar, MAT_MATTE, 0.02);
    if (x === 97 || x === 104 || x === 110) {
      for (let y = 29; y <= 32; y++) grid.set(x, y, 46, PAL.woodDeep, MAT_MATTE, 0.02);
    }
  }
  for (let x = 76; x <= 82; x++) {
    grid.set(x, 32, 46, PAL.woodDark, MAT_MATTE, 0.02);
    grid.set(x, 30, 46, PAL.woodCedar, MAT_MATTE, 0.02);
    if (x === 76 || x === 82) {
      for (let y = 29; y <= 32; y++) grid.set(x, y, 46, PAL.woodDeep, MAT_MATTE, 0.02);
    }
  }
  for (let z = 38; z <= 46; z++) {
    for (const rx of [76, 110]) {
      grid.set(rx, 32, z, PAL.woodDark, MAT_MATTE, 0.02);
      grid.set(rx, 30, z, PAL.woodCedar, MAT_MATTE, 0.02);
    }
  }

  // Front veranda corner pillars rising up to roof eave beams
  for (const px of [76, 110]) {
    for (let y = 29; y <= 45; y++) {
      grid.set(px, y, 46, PAL.woodDeep, MAT_MATTE, 0.025);
      grid.set(px + (px === 76 ? 1 : -1), y, 46, PAL.woodDark, MAT_MATTE, 0.025);
    }
  }

  // 3. Pavilion Walls with Ultra-Fine 1-Voxel Kumiko Shoji Lattice & Partially Open Sliding Doors!
  for (let y = 29; y <= 45; y++) {
    for (let z = 18; z <= 38; z++) {
      for (let x = 80; x <= 106; x++) {
        const isFront = z === 38;
        const isBack = z === 18;
        const isLeft = x === 80;
        const isRight = x === 106;
        if (!isFront && !isBack && !isLeft && !isRight) continue;

        const isCorner = (isLeft || isRight) && (isFront || isBack);
        const isMajorPost =
          ((isFront || isBack) && (x === 88 || x === 98)) ||
          ((isLeft || isRight) && z === 28);

        if (isCorner || isMajorPost || y === 45 || y === 44) {
          grid.set(x, y, z, PAL.woodDeep, MAT_MATTE, 0.025);
        } else if (y === 29) {
          grid.set(x, y, z, PAL.woodCedar, MAT_MATTE, 0.025);
        } else if (isFront && x >= 89 && x <= 97 && y >= 30 && y <= 42) {
          // Center Shoji doors slid OPEN revealing the warm furnished tea room interior!
          if (y === 42) grid.set(x, y, z, PAL.woodCedar, MAT_MATTE, 0.02);
        } else if (isFront && x >= 81 && x <= 105 && y >= 30 && y <= 42) {
          // Delicate 1-voxel dark cedar kumiko grid over glowing warm Shoji paper!
          const isBottomPanel = y <= 32;
          const isLattice = y === 36 || y === 39 || y === 42 || x === 84 || x === 102;
          if (isBottomPanel) {
            grid.set(x, y, z, PAL.woodDeck, MAT_MATTE, 0.02);
          } else if (isLattice) {
            grid.set(x, y, z, PAL.woodCedar, MAT_MATTE, 0.02);
          } else {
            grid.set(x, y, z, PAL.shojiGlow, MAT_EMISSIVE, 0.0);
          }
        } else if ((isLeft || isRight) && z >= 21 && z <= 35 && y >= 32 && y <= 41) {
          // Side glowing Shoji windows with authentic fine kumiko lattice
          const isLattice = y === 35 || y === 38 || y === 41 || z === 24 || z === 32;
          if (isLattice) {
            grid.set(x, y, z, PAL.woodCedar, MAT_MATTE, 0.02);
          } else {
            grid.set(x, y, z, PAL.shojiGlow, MAT_EMISSIVE, 0.0);
          }
        } else {
          // Traditional warm ivory Shikkui plaster walls
          grid.set(x, y, z, y >= 43 ? PAL.plasterShade : PAL.plaster, MAT_MATTE, 0.02);
        }
      }
    }
  }

  // 4. Furnished Interior (Tokonoma Scroll Alcove + Glowing Andon Lamp) & Engawa Matcha Tea Ceremony!
  // Rear Tokonoma calligraphy scroll (kakejiku) visible right through the open shoji doorway!
  for (let y = 32; y <= 41; y++) {
    for (let x = 91; x <= 95; x++) {
      const isBorder = x === 91 || x === 95 || y === 32 || y === 41;
      const isInk = !isBorder && ((x === 93 && y >= 34 && y <= 39) || (y === 37 && x === 92) || (y === 35 && x === 94));
      grid.set(x, y, 19, isBorder ? PAL.woodCedar : isInk ? PAL.scrollInk : PAL.scrollPaper, MAT_MATTE, 0.015);
    }
  }
  // Glowing traditional Japanese Andon paper floor lamp inside tea room (x=86, z=24)
  grid.fillBox(85, 29, 24, 87, 29, 26, PAL.woodDeep, MAT_MATTE, 0.02);
  grid.fillBox(85, 30, 24, 87, 34, 26, (x, y, z) =>
    ((x === 85 || x === 87) && (z === 24 || z === 26)) ? PAL.woodDark : PAL.lanternWarm,
    MAT_EMISSIVE, 0.0);
  // Subtle interior ceiling glow strip so interior reads warm & inviting
  grid.fillBox(91, 43, 25, 95, 43, 30, PAL.shojiGlow, MAT_EMISSIVE, 0.0);

  // Engawa Front Veranda Matcha Tea Ceremony Setup (x: 86..100, z: 40..44)
  // Low lacquered dark wood chabudai tea table
  grid.fillBox(90, 30, 40, 96, 30, 44, PAL.woodDeep, MAT_LACQUER, 0.015);
  for (const lx of [90, 96]) {
    for (const lz of [40, 44]) grid.set(lx, 29, lz, PAL.woodDeep, MAT_MATTE, 0.015);
  }
  // Plush crimson silk zabuton floor cushions flanking the table
  grid.fillBox(85, 29, 40, 88, 29, 44, PAL.crimsonCloth, MAT_MATTE, 0.02);
  grid.fillBox(98, 29, 40, 101, 29, 44, PAL.crimsonCloth, MAT_MATTE, 0.02);
  // Sculpted cast-iron Tetsubin teapot (with lid knob & spout!) + two celadon matcha bowls
  grid.fillBox(92, 31, 41, 94, 32, 43, PAL.ceramicTeapot, MAT_LACQUER, 0.01);
  grid.set(93, 33, 42, PAL.gold, MAT_LACQUER, 0.01); // tiny brass lid knob
  grid.set(95, 32, 42, PAL.ceramicTeapot, MAT_LACQUER, 0.01); // spout
  // Celadon matcha bowls with green frothy tea inside!
  grid.set(91, 31, 43, PAL.celadonCup, MAT_LACQUER, 0.01);
  grid.set(95, 31, 41, PAL.celadonCup, MAT_LACQUER, 0.01);
  metadata.teapotPos = { x: 93.5, y: 33.8, z: 42 };

  // Warm interior glow point light
  metadata.lanternLights.push({ x: 93, y: 36, z: 37, intensity: 2.2, color: 0xffd082, distance: 10.5 });

  // Hanging chochin lanterns under front veranda eaves
  metadata.hangingLanternAnchors.push({ x: 77.2, y: 43.8, z: 46.5 });
  metadata.hangingLanternAnchors.push({ x: 108.8, y: 43.8, z: 46.5 });

  // 5. Masterwork Swept Parabolic Kawara Charcoal-Tile Irimoya Roof (y = 44..64)!
  // Exposed pale cedar diagonal eave rafters (taruki)
  for (let z = 14; z <= 49; z++) {
    for (let x = 73; x <= 113; x++) {
      const isPerimeter = x <= 76 || x >= 110 || z <= 17 || z >= 46;
      if (isPerimeter && ((x % 2 === 0 && (z <= 17 || z >= 46)) || (z % 2 === 0 && (x <= 76 || x >= 110)))) {
        grid.set(x, 44, z, PAL.woodLight, MAT_MATTE, 0.02);
      }
    }
  }

  // Sweeping multi-tier hip-and-gable roof with true parabolic upturned Sori corners!
  // Roof center: xMid = 93, zMid = 31.5
  const totalTiers = 15;
  for (let tier = 0; tier <= totalTiers; tier++) {
    const yBase = 45 + tier;
    const zHalf = 19 - tier * 1.18;
    if (zHalf < 0.5) break;

    // Lower 5 tiers hip smoothly inward on X; upper 10 tiers form crisp majestic gable
    const xInset = tier <= 5 ? tier * 1.15 : 5.75 + (tier - 5) * 0.42;
    const xMin = Math.round(71 + xInset);
    const xMax = Math.round(115 - xInset);
    const zMin = Math.round(31.5 - zHalf);
    const zMax = Math.round(31.5 + zHalf);

    for (let z = zMin; z <= zMax; z++) {
      for (let x = xMin; x <= xMax; x++) {
        const isEdgeZ = z === zMin || z === zMax;
        const isEdgeX = x === xMin || x === xMax;

        // Fill crisp white shikkui plaster gable triangles inside upper tiers
        if (tier >= 4 && !isEdgeZ && !isEdgeX) {
          if (x === xMin + 1 || x === xMax - 1) {
            const isTimberTruss = (z === 31 || z === 32) || tier === 4;
            grid.set(x, yBase, z, isTimberTruss ? PAL.woodDeep : PAL.plaster, MAT_MATTE, 0.015);
          }
          continue;
        }
        if (tier < totalTiers - 1 && !isEdgeZ && !isEdgeX) continue;

        // Parabolic corner sweep (sori) lifting outer eaves gracefully upward!
        const nx = (x - 93) / 22;
        const nz = (z - 31.5) / 19;
        const cornerDist = Math.max(0, Math.hypot(nx, nz) - 0.88);
        const soriLift = tier <= 3 ? Math.round(Math.pow(cornerDist, 1.55) * 8.5 * (1 - tier * 0.2)) : 0;

        // Alternating ribbed Kawara barrel roof tiles + round pale eave end-caps!
        const isRib = x % 2 === 0;
        let col = isRib ? PAL.roofDark : PAL.roofMid;
        if (tier === 0 && isEdgeZ && isRib) col = PAL.roofCap; // circular nokimarugawara end caps!
        else if (isEdgeX || isEdgeZ) col = PAL.roofLight;

        grid.set(x, yBase + soriLift, z, col, MAT_MATTE, 0.02);
        // Fill vertical gap beneath upturned sori corner so roof edge stays solid
        if (soriLift > 0) {
          for (let ly = 0; ly < soriLift; ly++) {
            grid.set(x, yBase + ly, z, PAL.woodDark, MAT_MATTE, 0.02);
          }
        }
      }
    }
  }

  // Prominent main horizontal roof ridge (omune) at y = 60..61, z = 31..32
  for (let x = 79; x <= 107; x++) {
    grid.set(x, 60, 31, PAL.roofLight, MAT_MATTE, 0.02);
    grid.set(x, 60, 32, PAL.roofLight, MAT_MATTE, 0.02);
    grid.set(x, 61, 31, PAL.roofCap, MAT_MATTE, 0.02);
    grid.set(x, 61, 32, PAL.roofCap, MAT_MATTE, 0.02);
  }
  // Ornate gleaming golden upturned Shachihoko / Onigawara end finials!
  for (const fx of [79, 107]) {
    const outDir = fx < 93 ? -1 : 1;
    grid.fillBox(fx, 61, 31, fx, 63, 32, PAL.gold, MAT_LACQUER, 0.01);
    grid.set(fx + outDir, 63, 31, PAL.goldBright, MAT_LACQUER, 0.01);
    grid.set(fx + outDir, 64, 31, PAL.goldBright, MAT_LACQUER, 0.01);
    grid.set(fx + outDir, 63, 32, PAL.goldBright, MAT_LACQUER, 0.01);
    grid.set(fx + outDir, 64, 32, PAL.goldBright, MAT_LACQUER, 0.01);
  }
}

// ============================================================
// 8. Sculpted Yukimi-doro (Snow-Viewing) & Kasuga-doro Stone Lanterns
// ============================================================
function buildStoneLanterns(grid, metadata) {
  // 1. Masterwork Yukimi-doro (wide snow-viewing lantern) on mossy pond promontory (102, 20, 84)
  const yx = 102, yy = 20, yz = 84;
  // Gracefully arched 3-legged granite tripod base (y = 20..22)
  const legs = [[-2, -2], [2, -2], [0, 2]];
  for (const [lx, lz] of legs) {
    grid.set(yx + lx, yy, yz + lz, PAL.stoneDeep, MAT_MATTE, 0.04);
    grid.set(yx + Math.sign(lx), yy + 1, yz + Math.sign(lz), PAL.stoneDark, MAT_MATTE, 0.035);
  }
  // Hexagonal fire platform (chudai)
  grid.drawCylinderY(yx, yy + 2, yy + 2, yz, 2.3, 2.3, PAL.stoneMid, MAT_MATTE, 0.035);
  // Open carved fire-box chamber (hibukuro) with radiant warm amber candle core!
  grid.fillBox(yx - 1, yy + 3, yz - 1, yx + 1, yy + 5, yz + 1, (x, y, z) => {
    const isCorner = Math.abs(x - yx) === 1 && Math.abs(z - yz) === 1;
    if (isCorner) return PAL.stoneLight;
    if (x === yx && z === yz) return PAL.lanternFlame;
    return null;
  }, MAT_MATTE, 0.02);
  // Re-stamp emissive glowing flame core inside open firebox
  grid.fillBox(yx, yy + 3, yz, yx, yy + 5, yz, PAL.lanternFlame, MAT_EMISSIVE, 0.0);

  // Wide gracefully domed hexagonal snow-catching umbrella roof (kasa) with upturned tips!
  for (let dz = -4; dz <= 4; dz++) {
    for (let dx = -4; dx <= 4; dx++) {
      const dist = Math.hypot(dx, dz);
      if (dist > 4.4) continue;
      const roofY = dist < 1.5 ? yy + 8 : dist < 2.9 ? yy + 7 : yy + 6;
      const mossy = voxelHash(yx + dx, roofY, yz + dz, 61) > 0.62;
      grid.set(yx + dx, roofY, yz + dz, mossy ? PAL.stoneMoss : PAL.stoneLight, MAT_MATTE, 0.035);
    }
  }
  // Carved lotus jewel finial (hoju)
  grid.set(yx, yy + 9, yz, PAL.stonePale, MAT_MATTE, 0.025);
  grid.set(yx, yy + 10, yz, PAL.stoneLight, MAT_MATTE, 0.025);
  metadata.lanternLights.push({ x: yx, y: yy + 4.5, z: yz, intensity: 1.9, color: 0xffa63e, distance: 9.0 });

  // 2. Tall Pedestal Kasuga-doro Stone Lanterns
  const tallLanterns = [
    { x: 76, y: 20, z: 62 }, // Flanking pavilion stone staircase
    { x: 10, y: 19, z: 80 }, // Beside Torii entrance path
  ];
  for (const tl of tallLanterns) {
    const { x, y, z } = tl;
    // Tiered granite base
    grid.drawCylinderY(x, y, y + 1, z, 2.2, 1.8, PAL.stoneDark, MAT_MATTE, 0.035);
    // Slender stone shaft
    grid.drawCylinderY(x, y + 2, y + 7, z, 1.0, 0.9, PAL.stoneMid, MAT_MATTE, 0.035);
    // Mid platform (chudai)
    grid.drawCylinderY(x, y + 8, y + 9, z, 1.8, 2.2, PAL.stoneLight, MAT_MATTE, 0.035);
    // Firebox corner struts & warm glowing flame
    for (const dx of [-1, 1]) {
      for (const dz of [-1, 1]) {
        grid.set(x + dx, y + 10, z + dz, PAL.stoneLight, MAT_MATTE, 0.03);
        grid.set(x + dx, y + 11, z + dz, PAL.stoneLight, MAT_MATTE, 0.03);
      }
    }
    grid.set(x, y + 10, z, PAL.lanternFlame, MAT_EMISSIVE, 0.0);
    grid.set(x, y + 11, z, PAL.lanternWarm, MAT_EMISSIVE, 0.0);
    // Swept pagoda-style lantern roof with upturned eaves & moss patina
    for (let dz = -3; dz <= 3; dz++) {
      for (let dx = -3; dx <= 3; dx++) {
        const dist = Math.max(Math.abs(dx), Math.abs(dz));
        if (dist === 3 && Math.abs(dx) === 3 && Math.abs(dz) === 3) {
          grid.set(x + dx, y + 13, z + dz, PAL.stonePale, MAT_MATTE, 0.03); // upturned corner horn!
          continue;
        }
        const ry = dist <= 1 ? y + 14 : dist === 2 ? y + 13 : y + 12;
        const mossy = voxelHash(x + dx, ry, z + dz, 63) > 0.65;
        grid.set(x + dx, ry, z + dz, mossy ? PAL.stoneMoss : PAL.stoneLight, MAT_MATTE, 0.035);
      }
    }
    grid.set(x, y + 15, z, PAL.stonePale, MAT_MATTE, 0.02);
    grid.set(x, y + 16, z, PAL.stoneLight, MAT_MATTE, 0.02);
    metadata.lanternLights.push({ x, y: y + 10.6, z, intensity: 1.75, color: 0xffa63e, distance: 8.5 });
  }
}

// ============================================================
// 9. Hero Ancient Gnarled Sakura Tree (Bonsai-Sculpted Trunk & Gossamer Canopy!)
// ============================================================
function buildSakuraTree(grid, metadata) {
  const barkColor = (x, y, z) => {
    const h = voxelHash(x, y, z, 71);
    const groove = Math.sin(x * 0.6 + z * 0.5 + y * 0.12);
    if (y <= 28 && h > 0.66) return PAL.mossDeep; // Velvet moss creeping up ancient roots!
    if (groove > 0.55 && h > 0.4) return PAL.barkLight;
    if (h > 0.45) return PAL.barkMid;
    if (h > 0.18) return PAL.barkDark;
    return PAL.barkDeep;
  };

  // 1. Six gnarled flared surface roots gripping the mossy knoll boulders
  const roots = [
    [{ x: 33, y: 25, z: 37 }, { x: 24, y: 23, z: 43 }, 3.1, 1.3],
    [{ x: 24, y: 23, z: 43 }, { x: 18, y: 22, z: 47 }, 1.3, 0.6],
    [{ x: 33, y: 25, z: 37 }, { x: 42, y: 22, z: 42 }, 3.0, 1.2],
    [{ x: 42, y: 22, z: 42 }, { x: 48, y: 20, z: 46 }, 1.2, 0.6],
    [{ x: 33, y: 25, z: 37 }, { x: 26, y: 23, z: 28 }, 2.9, 1.1],
    [{ x: 33, y: 25, z: 37 }, { x: 41, y: 23, z: 30 }, 2.7, 1.1],
    [{ x: 33, y: 25, z: 37 }, { x: 34, y: 22, z: 47 }, 2.3, 0.9],
    [{ x: 33, y: 25, z: 37 }, { x: 22, y: 24, z: 35 }, 2.2, 0.9],
  ];
  for (const [p0, p1, r0, r1] of roots) {
    grid.drawTaperedSegment(p0, p1, r0, r1, barkColor, MAT_MATTE, 0.045);
  }

  // 2. Sculpted twisting ancient cherry-bark primary trunk leaning poetically toward the pond
  const trunkPts = [
    { x: 33, y: 23, z: 37, r: 4.7 },
    { x: 34.5, y: 31, z: 38.5, r: 4.0 },
    { x: 37.5, y: 39, z: 40.5, r: 3.4 },
    { x: 40, y: 47, z: 41.5, r: 2.9 },
    { x: 41, y: 53, z: 41, r: 2.5 },
  ];
  for (let i = 0; i < trunkPts.length - 1; i++) {
    grid.drawTaperedSegment(
      trunkPts[i], trunkPts[i + 1], trunkPts[i].r, trunkPts[i + 1].r, barkColor, MAT_MATTE, 0.045
    );
  }

  // 3. Seven dramatic sweeping asymmetric primary boughs + fine secondary twigs
  const branches = [
    // Bough 1: Grand weeping arch sweeping gracefully out over the turquoise stream & bridge!
    [{ x: 40, y: 48, z: 41 }, { x: 50, y: 54, z: 49 }, 2.4, 1.8],
    [{ x: 50, y: 54, z: 49 }, { x: 60, y: 57, z: 58 }, 1.8, 1.3],
    [{ x: 60, y: 57, z: 58 }, { x: 69, y: 55, z: 65 }, 1.3, 0.85],
    [{ x: 54, y: 55, z: 53 }, { x: 58, y: 64, z: 62 }, 1.35, 0.8],
    [{ x: 60, y: 57, z: 58 }, { x: 66, y: 61, z: 54 }, 1.1, 0.7],

    // Bough 2: Sweeping left-forward over the Hanami bench & Red Wagasa Parasol!
    [{ x: 38, y: 46, z: 40 }, { x: 28, y: 51, z: 48 }, 2.3, 1.65],
    [{ x: 28, y: 51, z: 48 }, { x: 18, y: 54, z: 56 }, 1.65, 1.05],
    [{ x: 28, y: 51, z: 48 }, { x: 32, y: 60, z: 58 }, 1.3, 0.8],
    [{ x: 22, y: 53, z: 52 }, { x: 16, y: 58, z: 48 }, 1.1, 0.7],

    // Bough 3: Majestic tall central crown reaching toward the clouds (up to y = 86)
    [{ x: 41, y: 53, z: 41 }, { x: 38, y: 64, z: 39 }, 2.25, 1.6],
    [{ x: 38, y: 64, z: 39 }, { x: 33, y: 74, z: 36 }, 1.6, 1.0],
    [{ x: 38, y: 64, z: 39 }, { x: 47, y: 73, z: 45 }, 1.55, 0.95],
    [{ x: 41, y: 68, z: 41 }, { x: 40, y: 79, z: 40 }, 1.25, 0.75],

    // Bough 4: Back-right bough framing the waterfall (kept cleanly clear of Tea Pavilion roof at x >= 71)
    [{ x: 41, y: 52, z: 40 }, { x: 51, y: 59, z: 33 }, 2.0, 1.4],
    [{ x: 51, y: 59, z: 33 }, { x: 60, y: 64, z: 29 }, 1.4, 0.9],
    [{ x: 51, y: 59, z: 33 }, { x: 54, y: 69, z: 36 }, 1.2, 0.75],

    // Bough 5: Back-left bough balancing the silhouette near the bamboo grove
    [{ x: 37, y: 49, z: 38 }, { x: 26, y: 57, z: 29 }, 2.0, 1.35],
    [{ x: 26, y: 57, z: 29 }, { x: 18, y: 63, z: 24 }, 1.35, 0.85],
    [{ x: 26, y: 57, z: 29 }, { x: 29, y: 68, z: 27 }, 1.2, 0.75],
  ];
  for (const [p0, p1, r0, r1] of branches) {
    grid.drawTaperedSegment(p0, p1, r0, r1, barkColor, MAT_MATTE, 0.04);
  }

  // 4. Gossamer Multi-Tiered Sakura Blossom Canopy (~38 delicately layered sculpted flower clouds!)
  const blossomClouds = [
    // Sweeping hero bough over stream & bridge
    { cx: 70, cy: 58, cz: 66, rx: 8.5, ry: 4.8, rz: 8.0 },
    { cx: 63, cy: 61, cz: 61, rx: 9.8, ry: 5.2, rz: 9.2 },
    { cx: 56, cy: 66, cz: 63, rx: 8.2, ry: 4.6, rz: 8.0 },
    { cx: 66, cy: 63, cz: 54, rx: 7.4, ry: 4.4, rz: 7.2 },
    { cx: 51, cy: 59, cz: 51, rx: 8.0, ry: 4.6, rz: 7.8 },
    { cx: 58, cy: 69, cz: 55, rx: 7.5, ry: 4.5, rz: 7.2 },

    // Forward-left bough over Hanami viewing sanctuary & Wagasa parasol
    { cx: 18, cy: 57, cz: 56, rx: 8.6, ry: 4.8, rz: 8.2 },
    { cx: 26, cy: 60, cz: 54, rx: 9.4, ry: 5.2, rz: 8.8 },
    { cx: 33, cy: 63, cz: 59, rx: 8.4, ry: 4.8, rz: 8.0 },
    { cx: 16, cy: 61, cz: 47, rx: 7.6, ry: 4.4, rz: 7.4 },
    { cx: 24, cy: 66, cz: 50, rx: 8.2, ry: 4.8, rz: 7.8 },

    // High majestic billowing central crown tiers (reaching y = 87!)
    { cx: 39, cy: 73, cz: 40, rx: 12.0, ry: 6.2, rz: 11.2 },
    { cx: 32, cy: 77, cz: 36, rx: 9.6, ry: 5.4, rz: 9.2 },
    { cx: 47, cy: 76, cz: 45, rx: 9.4, ry: 5.2, rz: 9.0 },
    { cx: 40, cy: 82, cz: 40, rx: 8.4, ry: 4.6, rz: 8.0 },
    { cx: 35, cy: 85, cz: 38, rx: 5.8, ry: 3.4, rz: 5.6 },
    { cx: 44, cy: 81, cz: 37, rx: 6.4, ry: 3.8, rz: 6.2 },
    { cx: 28, cy: 72, cz: 44, rx: 8.6, ry: 4.8, rz: 8.2 },
    { cx: 48, cy: 72, cz: 38, rx: 8.2, ry: 4.8, rz: 8.0 },

    // Back-right bough framing waterfall
    { cx: 52, cy: 66, cz: 33, rx: 8.8, ry: 5.0, rz: 8.2 },
    { cx: 60, cy: 67, cz: 29, rx: 7.8, ry: 4.6, rz: 7.6 },
    { cx: 54, cy: 73, cz: 35, rx: 8.0, ry: 4.8, rz: 7.8 },
    { cx: 62, cy: 71, cz: 34, rx: 6.6, ry: 4.0, rz: 6.4 },

    // Back-left fullness balancing silhouette
    { cx: 25, cy: 64, cz: 29, rx: 8.8, ry: 5.0, rz: 8.4 },
    { cx: 18, cy: 67, cz: 24, rx: 7.8, ry: 4.6, rz: 7.6 },
    { cx: 29, cy: 71, cz: 27, rx: 8.4, ry: 4.8, rz: 8.0 },
    { cx: 21, cy: 71, cz: 31, rx: 7.2, ry: 4.4, rz: 7.0 },
  ];

  for (const c of blossomClouds) {
    metadata.sakuraBounds.push(c);
    grid.fillEllipsoid(
      c.cx, c.cy, c.cz, c.rx, c.ry, c.rz,
      (x, y, z, distSq, dx, dy, dz) => {
        // Multi-scale lacy feathery edge breakup for delicate airy petal clusters!
        const nFine = voxelHash(x, y, z, 83);
        const nClump = voxelHash(Math.floor(x / 2), Math.floor(y / 2), Math.floor(z / 2), 91);
        const nMacro = voxelHash(Math.floor(x / 3), Math.floor(y / 3), Math.floor(z / 3), 97);

        // Keep tea pavilion roof strictly clear!
        if (x >= 70 && z <= 49) return null;

        // Airy outer lacy petals
        const cutoff = 0.62 + nClump * 0.24 + nMacro * 0.14;
        if (distSq > cutoff && nFine > 0.34) return null;
        // Subtle tiny interior sky-peepholes near undersides
        if (dy < -0.35 && distSq > 0.45 && nClump > 0.68) return null;

        // Tiny spring-green sprout leaf accents nestled near inner twigs
        if (distSq < 0.32 && dy < -0.1 && nFine > 0.92) return PAL.sproutGreen;

        // Rich 7-shade sunlit painterly sakura gradient
        const sunScore = dy * 0.56 + (dx * 0.16 + dz * 0.16) + (nFine - 0.5) * 0.28 + (nClump - 0.5) * 0.18;
        if (sunScore > 0.48) return PAL.sakuraWhite;
        if (sunScore > 0.28) return PAL.sakuraCream;
        if (sunScore > 0.08) return PAL.sakuraBlush;
        if (sunScore > -0.12) return PAL.sakuraPink;
        if (sunScore > -0.32) return PAL.sakuraRose;
        if (sunScore > -0.50) return PAL.sakuraDeep;
        return PAL.sakuraShadow;
      },
      MAT_MATTE,
      0.025,
      true
    );
  }

  // Delicate weeping sakura blossom tendrils (shidare-zakura drapes!) hanging softly below outer boughs
  for (const c of blossomClouds) {
    for (let i = 0; i < 10; i++) {
      const ang = voxelHash(Math.round(c.cx), i, Math.round(c.cz), 101) * Math.PI * 2;
      const rad = 0.58 + voxelHash(i, Math.round(c.cy), 3, 102) * 0.34;
      const tx = Math.round(c.cx + Math.cos(ang) * c.rx * rad);
      const tz = Math.round(c.cz + Math.sin(ang) * c.rz * rad);
      const startY = Math.round(c.cy - c.ry * 0.62);
      if (tx >= 70 && tz <= 49) continue;
      if (grid.getMat(tx, startY + 1, tz) !== MAT_MATTE) continue;
      const len = 2 + Math.floor(voxelHash(tx, startY, tz, 105) * 4);
      for (let k = 0; k < len; k++) {
        const col = k === len - 1 ? PAL.sakuraCream : k === 0 ? PAL.sakuraRose : PAL.sakuraPink;
        grid.setIfEmpty(tx, startY - k, tz, col, MAT_MATTE, 0.025);
      }
    }
  }
}

// ============================================================
// 10. Cultural Details: Bamboo Grove, Hanami Bench + Wagasa, Jizo Hokora, Ema Rack & Karikomi Shrubs
// ============================================================
function buildCulturalDetails(grid, metadata) {
  // 1. Lush Layered Takebayashi Bamboo Grove in back-left corner (x: 4..20, z: 5..26)
  const bambooStalks = [
    { x: 6, z: 8, h: 42 }, { x: 10, z: 6, h: 48 }, { x: 14, z: 8, h: 38 },
    { x: 18, z: 7, h: 44 }, { x: 5, z: 14, h: 46 }, { x: 9, z: 14, h: 39 },
    { x: 13, z: 15, h: 45 }, { x: 17, z: 13, h: 36 }, { x: 6, z: 20, h: 41 },
    { x: 11, z: 21, h: 35 }, { x: 15, z: 22, h: 33 }, { x: 7, z: 26, h: 37 },
    { x: 12, z: 11, h: 50 }, { x: 20, z: 10, h: 40 },
  ];
  for (const b of bambooStalks) {
    const baseY = getGroundHeight(b.x, b.z) + 1;
    const topY = Math.min(GRID_Y - 6, baseY + b.h);
    let curX = b.x;
    let curZ = b.z;
    for (let y = baseY; y <= topY; y++) {
      if (y > baseY + b.h * 0.65 && (y - baseY) % 8 === 0) {
        curX += voxelHash(b.x, y, b.z, 111) > 0.45 ? 1 : 0;
      }
      const isNode = (y - baseY) % 6 === 0;
      grid.setIfEmpty(curX, y, curZ, isNode ? PAL.bambooNode : PAL.bambooStalk, MAT_MATTE, 0.025);

      // Feathery arched bamboo leaf fronds in upper 40%
      if (y >= topY - 16 && (y - baseY) % 4 === 0) {
        const frondDirs = [
          [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1],
        ];
        for (const [dx, dz] of frondDirs) {
          if (voxelHash(curX + dx, y, curZ + dz, 113) > 0.5) {
            const len = 2 + Math.floor(voxelHash(curX, y, curZ + dx, 115) * 3);
            for (let k = 1; k <= len; k++) {
              const droop = k >= 3 ? -1 : 0;
              const col = k === len ? PAL.bambooLeafC : k === 1 ? PAL.bambooLeafA : PAL.bambooLeafB;
              grid.setIfEmpty(curX + dx * k, y + droop, curZ + dz * k, col, MAT_MATTE, 0.03);
            }
          }
        }
      }
    }
  }

  // 2. Sculpted Hanami Viewing Bench (Koshikake), Bento Jubako, Dango, Sake & Open Red Wagasa Parasol!
  // Positioned under the sweeping left sakura bough (x: 16..31, z: 54..61, base y = 23)
  grid.fillBox(14, 21, 52, 33, 22, 63, (x, y, z) =>
    voxelHash(x, y, z, 121) > 0.5 ? PAL.mossMid : PAL.mossLight, MAT_MATTE, 0.035);
  const by = 23;
  // Wooden bench legs & frame
  for (const lx of [18, 29]) {
    for (const lz of [55, 59]) {
      grid.fillBox(lx, by, lz, lx, by + 1, lz, PAL.woodDeep, MAT_MATTE, 0.02);
    }
  }
  // Bench seat draped in rich crimson Mosen felt carpet with overhanging front & side skirts!
  grid.fillBox(17, by + 2, 54, 30, by + 2, 60, PAL.crimsonCloth, MAT_MATTE, 0.02);
  for (let x = 17; x <= 30; x++) {
    grid.set(x, by + 1, 60, PAL.crimsonDark, MAT_MATTE, 0.02);
    grid.set(x, by + 1, 54, PAL.crimsonDark, MAT_MATTE, 0.02);
  }
  for (let z = 55; z <= 59; z++) {
    grid.set(17, by + 1, z, PAL.crimsonDark, MAT_MATTE, 0.02);
    grid.set(30, by + 1, z, PAL.crimsonDark, MAT_MATTE, 0.02);
  }

  // Lacquered Hanami Tray with Stacked Bento Box (Jubako), Sake Flask (Tokkuri) & 3-Color Hanami Dango!
  grid.fillBox(22, by + 3, 55, 28, by + 3, 59, PAL.blackLacquer, MAT_LACQUER, 0.01);
  // Stacked vermilion-and-gold Jubako bento box
  grid.fillBox(26, by + 4, 56, 27, by + 5, 57, PAL.vermilion, MAT_LACQUER, 0.015);
  grid.set(26, by + 6, 56, PAL.gold, MAT_LACQUER, 0.01);
  grid.set(27, by + 6, 57, PAL.gold, MAT_LACQUER, 0.01);
  // Ceramic sake flask (tokkuri) & tiny white cup
  grid.set(23, by + 4, 56, PAL.creamPaper, MAT_LACQUER, 0.01);
  grid.set(23, by + 5, 56, PAL.creamPaper, MAT_LACQUER, 0.01);
  grid.set(24, by + 4, 56, PAL.celadonCup, MAT_LACQUER, 0.01);
  // Iconic pink-white-green Hanami Dango skewers!
  grid.set(23, by + 4, 58, PAL.dangoPink, MAT_LACQUER, 0.01);
  grid.set(24, by + 4, 58, PAL.dangoWhite, MAT_LACQUER, 0.01);
  grid.set(25, by + 4, 58, PAL.dangoGreen, MAT_LACQUER, 0.01);

  // Masterwork Open Red & Cream Japanese Wagasa Paper Parasol at (16, 23..42, 53)!
  const ux = 16, uz = 53;
  // Slender dark bamboo pole
  for (let y = 23; y <= 40; y++) {
    grid.set(ux, y, uz, PAL.woodDeep, MAT_MATTE, 0.02);
  }
  // Smoothly domed pleated crimson-and-cream Wagasa canopy (radius 6.6!) with bamboo ribs underneath!
  for (let dz = -7; dz <= 7; dz++) {
    for (let dx = -7; dx <= 7; dx++) {
      const dist = Math.hypot(dx, dz);
      if (dist > 6.8) continue;
      // Graceful curved dome profile
      const domeY = Math.round(41.5 - Math.pow(dist / 6.8, 1.55) * 4.2);
      const isCreamRing = dist >= 3.2 && dist <= 4.35;
      const isRim = dist > 6.0;
      const isSpoke = (dx === 0 || dz === 0 || Math.abs(dx) === Math.abs(dz));
      let col = isCreamRing ? PAL.creamPaper : isRim ? PAL.crimsonDark : PAL.crimsonCloth;
      if (dist < 1.3) col = PAL.woodDeep; // dark center oil-paper cap
      grid.set(ux + dx, domeY, uz + dz, col, MAT_LACQUER, 0.018);

      // Visible pale bamboo underside radial ribs!
      if (isSpoke && dist >= 1.5 && dist <= 5.5) {
        grid.setIfEmpty(ux + dx, domeY - 1, uz + dz, PAL.woodLight, MAT_MATTE, 0.02);
      }
    }
  }
  grid.set(ux, 42, uz, PAL.woodDeep, MAT_MATTE, 0.01);

  // 3. Miniature Carved Jizo Wayside Shrine (Hokora) tucked lovingly among the sakura roots (x=44, z=48)
  const jx = 44, jy = 22, jz = 48;
  // Stone platform
  grid.fillBox(jx - 2, jy, jz - 2, jx + 2, jy, jz + 2, PAL.stoneDark, MAT_MATTE, 0.04);
  // Miniature dark cedar shrine posts & shingled gable mini-roof
  for (const px of [jx - 2, jx + 2]) {
    for (const pz of [jz - 2, jz + 1]) {
      for (let y = jy + 1; y <= jy + 6; y++) grid.set(px, y, pz, PAL.woodDark, MAT_MATTE, 0.025);
    }
  }
  for (let dz = -3; dz <= 3; dz++) {
    for (let dx = -3; dx <= 3; dx++) {
      const roofY = jy + 8 - Math.floor(Math.abs(dx) * 0.7);
      const mossy = voxelHash(jx + dx, roofY, jz + dz, 127) > 0.72;
      grid.set(jx + dx, roofY, jz + dz, mossy ? PAL.stoneMoss : PAL.roofMid, MAT_MATTE, 0.03);
    }
  }
  // Serene carved stone Jizo Bodhisattva statue inside wearing a bright crimson bib!
  grid.fillBox(jx - 1, jy + 1, jz - 1, jx + 1, jy + 3, jz, PAL.stoneMid, MAT_MATTE, 0.03);
  grid.set(jx, jy + 3, jz + 1, PAL.crimsonCloth, MAT_MATTE, 0.02); // crimson yodarekake bib!
  grid.set(jx, jy + 2, jz + 1, PAL.crimsonCloth, MAT_MATTE, 0.02);
  grid.fillBox(jx, jy + 4, jz - 1, jx, jy + 5, jz, PAL.stonePale, MAT_MATTE, 0.025); // serene rounded head
  grid.set(jx, jy + 6, jz, PAL.stoneLight, MAT_MATTE, 0.025);

  // 4. Detailed Ema Wooden Wish Plaque Stand (Emakake) near front-left entrance (x: 6..10, z: 94..108)
  for (const ez of [95, 107]) {
    for (let y = 19; y <= 29; y++) {
      grid.set(8, y, ez, PAL.woodDeep, MAT_MATTE, 0.025);
    }
  }
  // Horizontal display bars & rows of colorful hanging Ema wooden wish plaques!
  for (let z = 96; z <= 106; z++) {
    grid.set(8, 28, z, PAL.woodDark, MAT_MATTE, 0.02);
    grid.set(8, 25, z, PAL.woodDark, MAT_MATTE, 0.02);
    grid.set(8, 22, z, PAL.woodCedar, MAT_MATTE, 0.02);
    if (z % 2 === 0) {
      const cols = [PAL.woodLight, PAL.sakuraBlush, PAL.creamPaper, PAL.gold];
      grid.set(8, 27, z, PAL.crimsonCloth, MAT_MATTE, 0.01); // tiny red cord
      grid.set(8, 26, z, cols[z % 4], MAT_MATTE, 0.02);
      grid.set(8, 24, z, PAL.crimsonCloth, MAT_MATTE, 0.01);
      grid.set(8, 23, z, cols[(z + 2) % 4], MAT_MATTE, 0.02);
    }
  }
  // Swept pitched cedar shingle mini-roof over Ema stand
  for (let z = 93; z <= 109; z++) {
    for (let dx = -2; dx <= 2; dx++) {
      const ry = 31 - Math.abs(dx);
      grid.set(8 + dx, ry, z, Math.abs(dx) === 0 ? PAL.roofLight : PAL.roofDark, MAT_MATTE, 0.025);
    }
  }

  // 5. Traditional Bamboo Garden Fence (Takegaki) framing rear tea terrace & Zen garden edge
  for (let x = 75; x <= 115; x++) {
    const isPost = x % 8 === 0;
    for (let y = 25; y <= (isPost ? 32 : 30); y++) {
      const isTieBar = y === 26 || y === 29;
      grid.setIfEmpty(x, y, 7, isPost ? PAL.woodDeep : isTieBar ? PAL.bambooNode : PAL.bambooStalk, MAT_MATTE, 0.025);
    }
  }
  for (let z = 8; z <= 47; z++) {
    const isPost = z % 8 === 0;
    for (let y = 25; y <= (isPost ? 32 : 30); y++) {
      const isTieBar = y === 26 || y === 29;
      grid.setIfEmpty(115, y, z, isPost ? PAL.woodDeep : isTieBar ? PAL.bambooNode : PAL.bambooStalk, MAT_MATTE, 0.025);
    }
  }

  // 6. Sculpted Karikomi Clipped Japanese Azalea & Moss Bushes (with delicate spring blossoms!)
  const shrubs = [
    { cx: 10, cy: 20.5, cz: 68, rx: 4.5, ry: 3.0, rz: 4.4, flowers: true },
    { cx: 36, cy: 20.0, cz: 108, rx: 4.2, ry: 2.6, rz: 3.8, flowers: true },
    { cx: 80, cy: 20.8, cz: 54, rx: 3.5, ry: 2.6, rz: 3.5, flowers: false },
    { cx: 112, cy: 25.8, cz: 42, rx: 3.6, ry: 2.8, rz: 3.5, flowers: true },
    { cx: 12, cy: 25.0, cz: 38, rx: 4.6, ry: 3.2, rz: 4.2, flowers: false },
    { cx: 17, cy: 19.6, cz: 109, rx: 3.2, ry: 2.2, rz: 3.0, flowers: true },
  ];
  for (const s of shrubs) {
    grid.fillEllipsoid(s.cx, s.cy, s.cz, s.rx, s.ry, s.rz, (x, y, z, d, dx, dy) => {
      const h = voxelHash(x, y, z, 131);
      if (s.flowers && dy > 0.12 && h > 0.8) {
        return h > 0.91 ? PAL.sakuraWhite : PAL.sakuraRose;
      }
      return dy > 0.25 ? PAL.mossLight : dy > -0.15 ? PAL.mossMid : PAL.mossDeep;
    }, MAT_MATTE, 0.035, true);
  }
}
