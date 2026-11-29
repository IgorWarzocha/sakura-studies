import {
  VoxelWorldGrid,
  MAT_MATTE,
  MAT_LACQUER,
  MAT_EMISSIVE,
  MAT_WATER,
  voxelHash,
} from './voxelWorldEngine.js';

export const WORLD_X = 224;
export const WORLD_Y = 104;
export const WORLD_Z = 224;
export const VOXEL_SCALE = 0.25;
export const WATER_Y = 14;

const PAL = {
  basaltDeep: 0x363a44,
  basaltMid: 0x474c58,
  basaltLight: 0x595f6d,
  soilDark: 0x4e392d,
  soilMid: 0x624839,
  sandLight: 0xd4c09e,
  sandMid: 0xc2aa86,
  sandPebble: 0x8a8076,

  mossShadow: 0x3f6732,
  mossDeep: 0x4e7a3d,
  mossMid: 0x62904b,
  mossLight: 0x78a65a,
  mossBright: 0x8eb86a,

  bambooDark: 0x4b7939,
  bambooStalk: 0x649649,
  bambooNode: 0x8bb66a,
  bambooLeafA: 0x467637,
  bambooLeafB: 0x5e914a,
  bambooLeafC: 0x7bad5e,

  barkDeep: 0x31201f,
  barkDark: 0x432e2b,
  barkMid: 0x563c37,
  barkLight: 0x6e5049,
  sakuraShadow: 0xc85c80,
  sakuraDeep: 0xdb7294,
  sakuraRose: 0xeb8eab,
  sakuraPink: 0xf6aac3,
  sakuraBlush: 0xfcc8d8,
  sakuraCream: 0xffe3ed,
  sakuraWhite: 0xfff5f8,
  sproutGreen: 0x82b360,

  vermilionDark: 0x9c271f,
  vermilion: 0xc8372c,
  vermilionHi: 0xdf4c3f,
  blackLacquer: 0x222128,
  blackHi: 0x34333d,
  gold: 0xe3b850,
  goldBright: 0xf8da7e,
  woodDeep: 0x3a271d,
  woodDark: 0x4d3527,
  woodCedar: 0x76533b,
  woodDeck: 0x9c7454,
  woodLight: 0xc8a179,
  plaster: 0xf2ece0,
  plasterShade: 0xe2dace,
  roofDeep: 0x2a2f38,
  roofDark: 0x353b46,
  roofMid: 0x444b59,
  roofLight: 0x5a6373,
  roofCap: 0x778090,
  tatami: 0xbab77d,
  tatamiEdge: 0x2f483d,
  scrollPaper: 0xf4ead2,
  scrollInk: 0x2a282d,

  stoneDeep: 0x62656c,
  stoneDark: 0x767a82,
  stoneMid: 0x8e9299,
  stoneLight: 0xa6aaaf,
  stonePale: 0xbcc1c7,
  stoneMoss: 0x6c8560,
  zenSand: 0xe7e3db,
  zenGroove: 0xcac5bc,

  waterDeep: 0x287f89,
  waterMid: 0x3a9ca3,
  waterShallow: 0x52b8b9,
  waterFoam: 0xe6fafa,
  shojiGlow: 0xfff0c8,
  lanternFlame: 0xffa438,
  lanternWarm: 0xffd378,

  crimsonCloth: 0xc42d36,
  crimsonDark: 0x961f27,
  creamPaper: 0xf8f0e2,
  dangoPink: 0xf5a2bc,
  dangoWhite: 0xfff8f2,
  dangoGreen: 0x7bb058,
  ceramicTeapot: 0x2a2c33,
  celadonCup: 0xa4cbb8,
  shimenawa: 0xd5b56d,
  shimenawaDark: 0xb5944f,
  shideWhite: 0xfcf9f4,
  lotusOuter: 0xec7fa6,
  lotusInner: 0xfac3d6,
  lotusCore: 0xf6cf52,
  lilyPad: 0x4a8643,
  lilyPadLight: 0x639e56,
};

// ============================================================
// Organic Mirror Koi Lake Shape (opens out cleanly into South-East horizon!)
// ============================================================
export function lakeSignedDistance(x, z) {
  // 1. Winding river flowing south from northern waterfall plunge pool (z: 40..136)
  const riverCenter = 110 + Math.sin((z - 42) * 0.048) * 10;
  const riverHalfW = z < 56 ? 15 : z < 100 ? 18 : 20;
  const dRiver = 1.0 - Math.abs(x - riverCenter) / riverHalfW;
  const riverVal = (z >= 36 && z <= 148) ? dRiver : -1;

  // 2. Plunge pool basin below northern waterfalls
  const dPool = 1.0 - (Math.pow((x - 110) / 22, 2) + Math.pow((z - 52) / 16, 2));

  // 3. Broad central-southern Mirror Koi Lake expanding into the southern bay!
  const dLake = 1.0 - (Math.pow((x - 122) / 56, 2) + Math.pow((z - 186) / 52, 2));

  // 4. Open southern bay merging seamlessly into horizon lake (x: 84..216, z: 178..223)
  let bayVal = -1;
  if (z >= 164 && x >= 82) {
    const shoreZ = 172 + Math.sin(x * 0.05) * 6 - (x > 160 ? (x - 160) * 0.12 : 0);
    if (z >= shoreZ) bayVal = (z - shoreZ) * 0.06;
  }

  let val = Math.max(riverVal, dPool, dLake, bayVal);

  // Carve scenic mossy promontory for Yukimi-doro snow-viewing lantern at (142, 154)
  const dProm = Math.hypot((x - 144) / 11, (z - 154) / 10);
  if (dProm < 1.0) val = Math.min(val, dProm - 1.0);

  // Keep Tea Pavilion waterfront & Zen Courtyard solid dry ground (x >= 140 && z >= 88 && z <= 168)
  if (x >= 136 && z >= 86 && z <= 170) {
    const shoreX = 135 + Math.sin(z * 0.08) * 2.5;
    if (x >= shoreX) val = Math.min(val, -(x - shoreX) * 0.15);
  }

  // Keep Torii Avenue & Southwest Entry Meadow strictly dry ground (x <= 84)
  if (x <= 86 && z >= 120) {
    const westShore = 86 + Math.sin(z * 0.055) * 4.0;
    if (x <= westShore) val = Math.min(val, -(westShore - x) * 0.15);
  }

  return val;
}

export function isLake(x, z) {
  return lakeSignedDistance(x, z) > 0;
}

// Continuous rolling valley elevation heightfield (dry land >= 16)
export function getValleyGroundY(x, z) {
  let h = 16;

  // Gentle organic meadow undulation
  const meadowWave = Math.sin(x * 0.045) * Math.cos(z * 0.045) * 1.1;

  // 1. West Knoll for Millennium Ancient Sakura Tree & Hanami Terrace (centered 64, 78 -> y = 22)
  const dSakura = Math.hypot((x - 62) / 36, (z - 76) / 36);
  if (dSakura < 1.15) {
    const lift = Math.max(0, 1.0 - dSakura / 1.15);
    h = Math.max(h, 16 + Math.round(Math.pow(lift, 0.85) * 6.5));
  }
  if (dSakura < 0.58) h = Math.max(h, 22);

  // 2. North-West Bamboo Forest Rolling Slopes (x: 0..48, z: 0..108)
  if (x < 52 && z < 116) {
    const westRise = Math.max(0, (44 - x) / 44) * 5.0;
    const northRise = Math.max(0, (90 - z) / 90) * 5.0;
    h = Math.max(h, 16 + Math.round(westRise + northRise + meadowWave));
  }

  // 3. North-Center Towering Basalt Waterfall Cliffs (x: 78..142, z: 0..44)
  if (x >= 76 && x <= 146 && z <= 45) {
    const backSlope = Math.max(0, (45 - z) / 36);
    const centerRidge = 1.0 - Math.min(1, Math.abs(x - 110) / 36);
    const crag = Math.round(
      backSlope * 28 +
      centerRidge * 9 +
      Math.sin(x * 0.16) * 2.2 +
      voxelHash(Math.floor(x / 3), 0, Math.floor(z / 3), 5) * 3.0
    );
    h = Math.max(h, 17 + crag);
  }

  // 4. East Waterfront Tea Pavilion Terrace (x: 138..194, z: 88..140 -> flat y = 20)
  if (x >= 140 && x <= 192 && z >= 90 && z <= 138) {
    h = Math.max(h, 20);
  }
  // Zen Garden Terrace slightly lower (y = 18)
  if (x >= 150 && x <= 190 && z >= 140 && z <= 170) {
    h = Math.max(h, 18);
  }

  // 5. North-East Hilltop Summit for the 3-Tier Pagoda (centered 176, 48 -> flat summit plateau y = 36!)
  const dPagoda = Math.hypot((x - 176) / 34, (z - 48) / 32);
  if (dPagoda < 1.35) {
    const u = Math.max(0, 1.0 - dPagoda / 1.35);
    const hill = 16 + Math.round(Math.pow(u, 0.85) * 22);
    h = Math.max(h, Math.min(36, hill));
  }
  // Crisp flat summit courtyard around Pagoda (x: 158..196, z: 30..66)
  if (x >= 158 && x <= 196 && z >= 30 && z <= 66) {
    h = 36;
  }

  // Outer perimeter gentle foothills rise smoothly to merge with Ring A distant hills
  const edgeNorth = Math.max(0, (14 - z) / 14) * 9;
  const edgeWest = Math.max(0, (12 - x) / 12) * 7;
  const edgeEast = z < 165 ? Math.max(0, (x - 210) / 14) * 7 : 0;
  h = Math.max(h, 16 + Math.round(edgeNorth + edgeWest + edgeEast + Math.max(0, meadowWave)));

  // Keep Torii Avenue path flat & inviting (x: 42..72, z: 128..214 -> y = 16)
  if (x >= 40 && x <= 74 && z >= 126 && z <= 214) {
    h = 16;
  }

  return Math.min(54, h);
}

export function buildSakuraValley() {
  const grid = new VoxelWorldGrid(WORLD_X, WORLD_Y, WORLD_Z);
  const metadata = {
    lanternLights: [],
    teapotPos: null,
    waterfallPos: { x: 110, y: 28, z: 36 },
    shishiOdoshiPos: null,
    sakuraBounds: [],
    hangingLanternAnchors: [],
    floatingLanternSpots: [
      { x: 102, z: 154 },
      { x: 122, z: 168 },
      { x: 96, z: 184 },
      { x: 138, z: 186 },
      { x: 116, z: 140 },
      { x: 156, z: 194 },
      { x: 112, z: 86 },
      { x: 106, z: 68 },
    ],
    zones: [
      { id: 'torii', jp: '千本鳥居', en: 'Torii Avenue', x: 56, z: 166, r: 34 },
      { id: 'sakura', jp: '千年桜', en: 'Millennium Sakura', x: 64, z: 78, r: 34 },
      { id: 'bridge', jp: '太鼓橋', en: 'Mirror Koi Bridge', x: 110, z: 119, r: 28 },
      { id: 'pavilion', jp: '水辺の茶室', en: 'Waterfront Tea House', x: 164, z: 118, r: 32 },
      { id: 'bamboo', jp: '竹林の小径', en: 'Bamboo Forest Trail', x: 28, z: 62, r: 30 },
      { id: 'pagoda', jp: '三重塔の丘', en: 'Pagoda Summit', x: 176, z: 50, r: 34 },
    ],
    // Curated walkable spawn & fast-travel spots [gx, gy, gz, yawRad, pitchRad] + aerial overview pos/target
    landmarks: {
      torii: {
        walk: { gx: 56, gy: 17, gz: 211, yaw: -0.06, pitch: 0.08 },
        aerial: { pos: [-22, 21, 46], target: [2, 8, -8] },
      },
      sakura: {
        walk: { gx: 45, gy: 21, gz: 112, yaw: -0.52, pitch: 0.15 },
        aerial: { pos: [-28, 20, 18], target: [-10, 12, -8] },
      },
      bridge: {
        walk: { gx: 92, gy: 20, gz: 119, yaw: -1.45, pitch: 0.04 },
        aerial: { pos: [-4, 13, 24], target: [2, 7, -2] },
      },
      pavilion: {
        walk: { gx: 147, gy: 21, gz: 119, yaw: -1.55, pitch: 0.04 },
        aerial: { pos: [28, 15, 18], target: [12, 8, -2] },
      },
      bamboo: {
        walk: { gx: 31, gy: 20, gz: 96, yaw: 0.06, pitch: 0.08 },
        aerial: { pos: [-30, 18, 12], target: [-18, 10, -14] },
      },
      pagoda: {
        walk: { gx: 162, gy: 37, gz: 63, yaw: 2.32, pitch: -0.18 },
        aerial: { pos: [36, 25, 10], target: [10, 13, -14] },
      },
    },
  };

  buildTerrainAndLake(grid);
  buildWaterfallsAndPondFlora(grid, metadata);
  buildPathsAndStairs(grid);
  buildSenbonToriiAvenue(grid, metadata);
  buildGrandBridge(grid);
  buildWaterfrontTeaPavilion(grid, metadata);
  buildZenCourtyard(grid);
  buildHilltopPagoda(grid, metadata);
  buildMillenniumSakuraAndGrove(grid, metadata);
  buildBambooForest(grid);
  buildCulturalSanctuaryDetails(grid, metadata);

  return { grid, metadata };
}

// ============================================================
// 1. Valley Terrain, Terraced Hills & Mirror Koi Lake
// ============================================================
function buildTerrainAndLake(grid) {
  const sx = grid.sizeX, sz = grid.sizeZ;

  for (let z = 0; z < sz; z++) {
    for (let x = 0; x < sx; x++) {
      const lakeDist = lakeSignedDistance(x, z);
      const inLake = lakeDist > 0;

      if (inLake) {
        const floorY = lakeDist > 0.3 ? 8 : lakeDist > 0.12 ? 9 : 10;
        for (let y = 0; y <= floorY; y++) {
          if (y <= 6) {
            grid.set(x, y, z, PAL.basaltDeep, MAT_MATTE, 0.03);
          } else {
            const h = voxelHash(x, y, z, 7);
            const c = h > 0.84 ? PAL.sandPebble : h > 0.45 ? PAL.sandLight : PAL.sandMid;
            grid.set(x, y, z, c, MAT_MATTE, 0.04);
          }
        }
        for (let y = floorY + 1; y <= WATER_Y; y++) {
          const wCol = y <= 10 ? PAL.waterDeep : y <= 12 ? PAL.waterMid : PAL.waterShallow;
          grid.set(x, y, z, wCol, MAT_WATER, 0.012);
        }
      } else {
        const topY = getValleyGroundY(x, z);
        const isPavilionWall =
          ((x === 140 || x === 141) && z >= 90 && z <= 138) ||
          ((z === 137 || z === 138) && x >= 140 && x <= 192);
        const isPagodaWall =
          ((x === 158 || x === 159) && z >= 30 && z <= 66) ||
          ((z === 65 || z === 66) && x >= 158 && x <= 196);

        // Only fill visible surface shell + subterranean thickness (down to y = 6) for ultra-fast builds!
        const minFillY = Math.max(0, Math.min(8, topY - 8));
        for (let y = minFillY; y <= topY; y++) {
          if (y < topY - 1) {
            if ((isPavilionWall && y >= 15) || (isPagodaWall && y >= 22)) {
              const bx = Math.floor((x + (Math.floor(y / 3) % 2) * 2) / 4);
              const by = Math.floor(y / 3);
              const bz = Math.floor((z + (by % 2) * 2) / 4);
              const bh = voxelHash(bx, by, bz, 19);
              const c = (y % 3 === 0 && bh > 0.55) ? PAL.stoneMoss : bh > 0.65 ? PAL.stoneLight : bh > 0.3 ? PAL.stoneMid : PAL.stoneDark;
              grid.set(x, y, z, c, MAT_MATTE, 0.035);
            } else if (topY >= 25 && z <= 46 && x >= 76 && x <= 146) {
              const h = voxelHash(x, y, z, 12);
              grid.set(x, y, z, h > 0.72 ? PAL.stoneMoss : h > 0.35 ? PAL.basaltMid : PAL.basaltDeep, MAT_MATTE, 0.045);
            } else {
              const h = voxelHash(x, y, z, 4);
              grid.set(x, y, z, h > 0.5 ? PAL.soilMid : PAL.soilDark, MAT_MATTE, 0.04);
            }
          } else if (y === topY - 1) {
            grid.set(x, y, z, PAL.soilDark, MAT_MATTE, 0.035);
          } else {
            const h = voxelHash(x, y, z, 15);
            const patch = Math.sin(x * 0.09) * Math.cos(z * 0.09);
            let c;
            if (topY >= 30 && z <= 46 && x >= 78 && x <= 144) {
              c = h > 0.45 ? PAL.mossDeep : PAL.basaltLight;
            } else {
              const v = h + patch * 0.18;
              c = v > 0.82 ? PAL.mossBright : v > 0.54 ? PAL.mossLight : v > 0.25 ? PAL.mossMid : PAL.mossDeep;
            }
            // Fallen sakura petal drifts carpeting the meadow beneath the Millennium Sakura & paths
            const dSak = Math.hypot(x - 68, z - 82);
            if (dSak < 42 && h > 0.86) {
              c = h > 0.94 ? PAL.sakuraCream : PAL.sakuraPink;
            }
            grid.set(x, y, z, c, MAT_MATTE, 0.035);
          }
        }
      }
    }
  }

  // Sculpted natural shoreline boulders bordering the lake
  const boulders = [
    [88, 16, 146, 5.0, 3.0, 4.5],
    [88, 16, 102, 4.8, 3.2, 4.2],
    [134, 16, 98, 4.5, 2.8, 4.2],
    [144, 16, 154, 7.5, 2.8, 6.8], // Yukimi-doro promontory!
    [136, 16, 140, 4.2, 2.6, 3.8],
    [94, 17, 66, 5.2, 3.8, 4.6],
    [126, 17, 62, 5.0, 3.4, 4.4],
  ];
  for (const [cx, cy, cz, rx, ry, rz] of boulders) {
    grid.fillEllipsoid(cx, cy, cz, rx, ry, rz, (x, y, z, d, dx, dy) => {
      const n = voxelHash(x, y, z, 22);
      if (dy > 0.4 && n > 0.32) return PAL.mossMid;
      return n > 0.5 ? PAL.stoneMid : PAL.stoneDark;
    }, MAT_MATTE, 0.04);
  }
}

// ============================================================
// 2. Towering Twin Basalt Waterfalls, Tsukubai Spring & Lake Flora
// ============================================================
function buildWaterfallsAndPondFlora(grid, metadata) {
  // Upper spring cliff pool at y = 38 (x: 103..117, z: 14..24)
  for (let z = 14; z <= 24; z++) {
    for (let x = 103; x <= 117; x++) {
      for (let y = 38; y <= 56; y++) grid.clear(x, y, z);
      grid.set(x, 37, z, PAL.basaltDeep, MAT_MATTE, 0.04);
      grid.set(x, 38, z, PAL.waterShallow, MAT_WATER, 0.015);
    }
  }
  // Upper cascade chute dropping y = 38 -> 26 (z = 25..26)
  for (let x = 104; x <= 116; x++) {
    if (x === 110) continue; // Twin split around central mossy rock spire!
    for (let y = 26; y <= 38; y++) {
      grid.clear(x, y, 26);
      grid.clear(x, y, 27);
      const isEdge = x === 104 || x === 109 || x === 111 || x === 116;
      grid.set(x, y, 25, isEdge ? PAL.waterFoam : PAL.waterShallow, isEdge ? MAT_MATTE : MAT_WATER, 0.02);
    }
  }
  // Mid cascade ledge basin (z = 26..33, y = 25)
  for (let z = 26; z <= 33; z++) {
    for (let x = 101; x <= 119; x++) {
      for (let y = 26; y <= 52; y++) grid.clear(x, y, z);
      grid.set(x, 24, z, PAL.basaltDeep, MAT_MATTE, 0.04);
      const isFoam = z <= 28 && x >= 104 && x <= 116;
      grid.set(x, 25, z, isFoam ? PAL.waterFoam : PAL.waterShallow, isFoam ? MAT_MATTE : MAT_WATER, 0.02);
    }
  }
  // Lower dramatic twin plunge into Mirror Lake (z = 34..35, y = 14..25)
  for (let x = 102; x <= 118; x++) {
    if (x >= 109 && x <= 111) {
      for (let y = 14; y <= 27; y++) grid.set(x, y, 34, y === 27 ? PAL.mossMid : PAL.basaltMid, MAT_MATTE, 0.04);
      continue;
    }
    for (let y = 14; y <= 25; y++) {
      grid.set(x, y, 34, PAL.waterShallow, MAT_WATER, 0.02);
    }
    grid.set(x, WATER_Y, 35, PAL.waterFoam, MAT_MATTE, 0.02);
    grid.set(x, WATER_Y, 36, voxelHash(x, 14, 36, 31) > 0.35 ? PAL.waterFoam : PAL.waterShallow, MAT_MATTE, 0.02);
  }
  // Framing mossy cliff crags
  grid.fillEllipsoid(96, 32, 26, 7.5, 11.0, 7.0, (x, y, z, d, dx, dy) =>
    dy > 0.38 ? PAL.mossDeep : PAL.basaltMid, MAT_MATTE, 0.045);
  grid.fillEllipsoid(124, 31, 26, 7.5, 10.5, 7.0, (x, y, z, d, dx, dy) =>
    dy > 0.38 ? PAL.mossMid : PAL.basaltMid, MAT_MATTE, 0.045);

  // Carved Tsukubai Stone Water Basin + Animated Shishi-Odoshi on west waterfall bank (89, 17, 56)
  const tx = 89, ty = 17, tz = 56;
  for (let dz = -2; dz <= 2; dz++) {
    for (let dx = -2; dx <= 2; dx++) {
      if (dx * dx + dz * dz > 5) continue;
      const hollow = dx * dx + dz * dz <= 1;
      grid.set(tx + dx, ty, tz + dz, hollow ? PAL.waterShallow : PAL.stoneMid, hollow ? MAT_WATER : MAT_MATTE, 0.035);
      if (!hollow) grid.set(tx + dx, ty + 1, tz + dz, PAL.stoneLight, MAT_MATTE, 0.035);
    }
  }
  for (let y = ty; y <= ty + 6; y++) grid.set(tx - 2, y, tz - 3, y % 3 === 0 ? PAL.bambooNode : PAL.bambooStalk, MAT_MATTE, 0.03);
  grid.set(tx - 2, ty + 6, tz - 2, PAL.bambooStalk, MAT_MATTE, 0.03);
  metadata.shishiOdoshiPos = { x: tx - 2, y: ty + 2.8, z: tz - 1 };

  // Submerged mossy lake boulders
  const subRocks = [
    [104, 9.5, 146, 4.5, 2.4, 4.0],
    [126, 9.5, 162, 5.2, 2.6, 4.6],
    [100, 9.5, 174, 4.0, 2.2, 3.8],
    [148, 9.5, 178, 4.6, 2.4, 4.2],
    [112, 9.5, 92, 4.2, 2.4, 3.8],
  ];
  for (const [cx, cy, cz, rx, ry, rz] of subRocks) {
    grid.fillEllipsoid(cx, cy, cz, rx, ry, rz, (x, y, z, d, dx, dy) =>
      dy > 0.35 ? PAL.stoneMoss : PAL.stoneDark, MAT_MATTE, 0.04);
  }

  // Sculpted Floating Lily Pads & Multi-Layered Blooming Lotus Blossoms across Mirror Lake!
  const lilyPads = [
    { x: 104, z: 142, r: 3.8, notch: 0, hasLotus: true },
    { x: 112, z: 150, r: 2.6, notch: 2, hasLotus: false },
    { x: 126, z: 148, r: 3.6, notch: 1, hasLotus: true },
    { x: 96, z: 162, r: 3.5, notch: 3, hasLotus: true },
    { x: 104, z: 170, r: 2.5, notch: 0, hasLotus: false },
    { x: 132, z: 174, r: 3.8, notch: 2, hasLotus: true },
    { x: 152, z: 184, r: 3.4, notch: 1, hasLotus: true },
    { x: 102, z: 92, r: 3.2, notch: 0, hasLotus: true },
    { x: 118, z: 82, r: 2.8, notch: 3, hasLotus: false },
    { x: 116, z: 188, r: 3.5, notch: 2, hasLotus: true },
  ];
  for (const pad of lilyPads) {
    const ir = Math.ceil(pad.r);
    for (let dz = -ir; dz <= ir; dz++) {
      for (let dx = -ir; dx <= ir; dx++) {
        const dist = Math.hypot(dx, dz);
        if (dist > pad.r) continue;
        if (pad.notch === 0 && dx > 0 && Math.abs(dz) <= Math.floor(dx * 0.4)) continue;
        if (pad.notch === 1 && dz > 0 && Math.abs(dx) <= Math.floor(dz * 0.4)) continue;
        if (pad.notch === 2 && dx < 0 && Math.abs(dz) <= Math.floor(-dx * 0.4)) continue;
        if (pad.notch === 3 && dz < 0 && Math.abs(dx) <= Math.floor(-dz * 0.4)) continue;
        grid.set(pad.x + dx, WATER_Y, pad.z + dz, dist > pad.r - 1.0 ? PAL.lilyPadLight : PAL.lilyPad, MAT_MATTE, 0.03);
      }
    }
    for (let y = 9; y <= WATER_Y - 1; y++) grid.set(pad.x, y, pad.z, PAL.mossShadow, MAT_MATTE, 0.03);
    if (pad.hasLotus) {
      const lx = pad.x, lz = pad.z;
      for (const [ox, oz] of [[-2,0],[2,0],[0,-2],[0,2],[-1,-1],[1,-1],[-1,1],[1,1]]) {
        grid.set(lx + ox, WATER_Y + 1, lz + oz, PAL.lotusOuter, MAT_MATTE, 0.02);
      }
      for (const [ox, oz] of [[-1,0],[1,0],[0,-1],[0,1]]) {
        grid.set(lx + ox, WATER_Y + 1, lz + oz, PAL.lotusInner, MAT_MATTE, 0.02);
        grid.set(lx + ox, WATER_Y + 2, lz + oz, PAL.sakuraWhite, MAT_MATTE, 0.02);
      }
      grid.set(lx, WATER_Y + 1, lz, PAL.lotusCore, MAT_MATTE, 0.015);
      grid.set(lx, WATER_Y + 2, lz, PAL.lotusCore, MAT_MATTE, 0.015);
    }
  }

  // Shoreline water reeds
  const reeds = [
    [86, 152], [87, 162], [84, 174], [90, 140], [134, 144], [148, 166],
    [164, 176], [92, 92], [128, 86], [94, 74], [126, 72],
  ];
  for (const [rx, rz] of reeds) {
    for (let k = 0; k < 4; k++) {
      const ox = rx + (k % 2 === 0 ? 1 : -1) * Math.floor(k / 2);
      const oz = rz + (k % 2);
      const h = 5 + Math.floor(voxelHash(ox, k, oz, 41) * 6);
      for (let y = WATER_Y; y < WATER_Y + h; y++) {
        grid.setIfEmpty(ox, y, oz, y >= WATER_Y + h - 2 ? PAL.mossBright : PAL.mossDeep, MAT_MATTE, 0.035);
      }
    }
  }
}

// ============================================================
// 3. Interconnected Walkable Flagstone Trails & Carved Mountain Stairways
// ============================================================
function buildPathsAndStairs(grid) {
  const stampStone = (cx, cz, rx, rz) => {
    const cy = getValleyGroundY(Math.round(cx), Math.round(cz));
    for (let dz = -Math.ceil(rz); dz <= Math.ceil(rz); dz++) {
      for (let dx = -Math.ceil(rx); dx <= Math.ceil(rx); dx++) {
        const d = (dx * dx) / (rx * rx) + (dz * dz) / (rz * rz);
        if (d <= 1.0) {
          const vx = Math.round(cx + dx), vz = Math.round(cz + dz);
          if (isLake(vx, vz)) continue;
          const h = voxelHash(vx, cy, vz, 51);
          const col = d > 0.72 ? PAL.stoneDark : h > 0.5 ? PAL.stoneLight : PAL.stoneMid;
          grid.set(vx, cy, vz, col, MAT_MATTE, 0.03);
        }
      }
    }
  };

  // A. Main Flagstone Pilgrimage Trail through Senbon Torii Avenue (x = 56, z = 208 -> 124)
  for (let z = 206; z >= 124; z -= 6) {
    stampStone(56 + Math.sin(z * 0.08) * 1.2, z, 4.2, 2.8);
  }
  // Curve east from Torii Avenue onto Arched Bridge west landing (56, 124 -> 85, 119)
  for (let t = 0; t <= 6; t++) {
    const u = t / 6;
    stampStone(56 + u * 29, 124 - u * 5, 3.8, 3.0);
  }
  // Branch north-west from Torii Avenue up to Millennium Sakura & Hanami Terrace (56, 124 -> 56, 98)
  for (let z = 118; z >= 96; z -= 6) {
    stampStone(55 + Math.sin(z * 0.1) * 2.5, z, 3.5, 2.6);
  }
  // Branch west into the Bamboo Forest Trail (50, 102 -> 28, 72 -> 34, 42)
  const bambooWaypoints = [
    [46, 104], [38, 100], [32, 92], [28, 82], [26, 70], [28, 58], [32, 46], [42, 44], [52, 52],
  ];
  for (const [bx, bz] of bambooWaypoints) stampStone(bx, bz, 3.4, 2.6);

  // B. Broad Granite Steps from Bridge East Landing (134, 119) up to Tea Pavilion Terrace (y = 16 -> 20)
  for (let s = 0; s < 4; s++) {
    const stepY = 17 + s;
    const x0 = 135 + s * 2;
    const x1 = x0 + 1;
    for (let x = x0; x <= x1; x++) {
      for (let z = 114; z <= 124; z++) {
        const isCurb = z === 114 || z === 124;
        for (let y = 16; y <= stepY + (isCurb ? 1 : 0); y++) {
          const col = isCurb ? (y === stepY + 1 ? PAL.stoneMoss : PAL.stoneDark) : (y === stepY ? PAL.stoneLight : PAL.stoneMid);
          grid.set(x, y, z, col, MAT_MATTE, 0.03);
        }
      }
    }
  }

  // C. Lantern-Lit Carved Mountain Stairway ascending from Tea Pavilion Terrace (y = 20) to Pagoda Summit (y = 36)!
  // Smoothly climbs z = 96 -> 64 along x = 168..178 (16 steps, 2 voxels deep each -> super comfy walking!)
  for (let s = 0; s < 16; s++) {
    const stepY = 21 + s;
    const z1 = 96 - s * 2;
    const z0 = z1 - 1;
    for (let z = z0; z <= z1; z++) {
      for (let x = 168; x <= 178; x++) {
        const isCurb = x === 168 || x === 178;
        // Clear headroom above stairs so hillside never blocks walking!
        for (let cy = stepY + 1; cy <= stepY + 10; cy++) grid.clear(x, cy, z);
        for (let y = 16; y <= stepY + (isCurb ? 1 : 0); y++) {
          const col = isCurb
            ? (y === stepY + 1 ? PAL.stoneMoss : PAL.stoneDark)
            : (y === stepY ? (z === z1 ? PAL.stonePale : PAL.stoneLight) : PAL.stoneMid);
          grid.set(x, y, z, col, MAT_MATTE, 0.03);
        }
      }
    }
  }
}

// ============================================================
// 4. Senbon Torii (Avenue of 5 Curved Myojin Torii Gates) + Kitsune Guardians
// ============================================================
function buildSingleTorii(grid, cx, zc, baseY, grand = false) {
  const halfSpan = grand ? 10 : 8;
  const colH = grand ? 20 : 17;
  const nukiY = baseY + (grand ? 14 : 12);
  const topY = baseY + colH;

  // Twin octagonal dark kamebara footings + tapered vermilion columns
  for (const side of [-1, 1]) {
    const px = cx + side * halfSpan;
    grid.drawCylinderY(px, baseY, baseY + 3, zc, grand ? 2.1 : 1.7, grand ? 1.7 : 1.4, PAL.blackLacquer, MAT_LACQUER, 0.02);
    for (let y = baseY + 4; y <= topY; y++) {
      const t = (y - baseY - 4) / (colH - 4);
      const leanX = px - side * t * 0.55;
      const r = (grand ? 1.55 : 1.25) - t * 0.15;
      for (let dz = -2; dz <= 2; dz++) {
        for (let dx = -2; dx <= 2; dx++) {
          if (dx * dx + dz * dz <= r * r + 0.15) {
            grid.set(Math.round(leanX + dx), y, zc + dz, PAL.vermilion, MAT_LACQUER, 0.02);
          }
        }
      }
    }
  }

  // Lower horizontal nuki tie-beam + dark wedges
  grid.fillBox(cx - halfSpan - 4, nukiY, zc - 1, cx + halfSpan + 4, nukiY + 1, zc + 1, PAL.vermilion, MAT_LACQUER, 0.02);
  for (const side of [-1, 1]) {
    const px = cx + side * halfSpan;
    grid.fillBox(px - 1, nukiY - 1, zc - 2, px + 1, nukiY + 2, zc + 2, (x, y, z) =>
      (z === zc - 2 || z === zc + 2) ? PAL.blackLacquer : null, MAT_LACQUER, 0.01);
  }

  // Parabolic swooping shimaki + upturned black kasagi cap
  const wingHalf = halfSpan + (grand ? 7 : 5);
  for (let x = cx - wingHalf; x <= cx + wingHalf; x++) {
    const u = Math.abs(x - cx) / wingHalf;
    const sori = Math.pow(u, 2.3) * (grand ? 3.2 : 2.3);
    const by = Math.round(topY + sori);
    if (Math.abs(x - cx) <= wingHalf - 1) {
      grid.fillBox(x, by, zc - 1, x, by + 1, zc + 1, PAL.vermilionHi, MAT_LACQUER, 0.02);
    }
    grid.fillBox(x, by + 2, zc - 2, x, by + 2 + (grand ? 1 : 0), zc + 2, (vx, vy) =>
      vy === by + 3 ? PAL.blackHi : PAL.blackLacquer, MAT_LACQUER, 0.015);
  }

  // Central gold-framed gakuzuka crest plaque
  grid.fillBox(cx - 2, nukiY + 2, zc - 1, cx + 2, topY - 1, zc + 1, (x, y, z) => {
    if (x === cx - 2 || x === cx + 2 || y === nukiY + 2 || y === topY - 1) return PAL.gold;
    if ((x === cx || y === Math.round((nukiY + topY + 1) * 0.5)) && (z === zc + 1 || z === zc - 1)) return PAL.goldBright;
    return PAL.blackLacquer;
  }, MAT_LACQUER, 0.01);

  if (grand) {
    // Braided straw shimenawa rope + zig-zag white shide paper streamers on the grand entrance Torii!
    for (let x = cx - halfSpan + 2; x <= cx + halfSpan - 2; x++) {
      const u = (x - cx) / (halfSpan - 2);
      const sag = Math.round(nukiY - 2.6 + u * u * 2.0);
      grid.set(x, sag, zc + 1, x % 2 === 0 ? PAL.shimenawa : PAL.shimenawaDark, MAT_MATTE, 0.025);
      if (Math.abs(u) < 0.45) grid.set(x, sag + 1, zc + 1, PAL.shimenawa, MAT_MATTE, 0.025);
    }
    for (const dx of [-6, -3, 0, 3, 6]) {
      const sx = cx + dx;
      const u = dx / (halfSpan - 2);
      const ty = Math.round(nukiY - 3.6 + u * u * 2.0);
      grid.set(sx, ty, zc + 2, PAL.shideWhite, MAT_MATTE, 0.01);
      grid.set(sx + 1, ty - 1, zc + 2, PAL.shideWhite, MAT_MATTE, 0.01);
      grid.set(sx, ty - 2, zc + 2, PAL.shideWhite, MAT_MATTE, 0.01);
    }
  }
}

function buildSenbonToriiAvenue(grid, metadata) {
  // Grand Entrance Torii at z = 186, followed by 4 receding Senbon Torii gates along z = 172, 158, 144, 130!
  buildSingleTorii(grid, 56, 186, 16, true);
  buildSingleTorii(grid, 56, 172, 16, false);
  buildSingleTorii(grid, 56, 158, 16, false);
  buildSingleTorii(grid, 56, 144, 16, false);
  buildSingleTorii(grid, 56, 130, 16, false);

  // Hanging chochin lanterns flanking the grand entrance Torii
  metadata.hangingLanternAnchors.push({ x: 42.5, y: 30, z: 186 });
  metadata.hangingLanternAnchors.push({ x: 69.5, y: 30, z: 186 });

  // Twin Carved Stone Kitsune (Fox) Shrine Guardians at entrance (x = 42 and x = 70, z = 192)
  const buildKitsune = (kx, kz) => {
    grid.fillBox(kx - 2, 17, kz - 2, kx + 2, 18, kz + 2, PAL.stoneDark, MAT_MATTE, 0.04);
    grid.fillBox(kx - 1, 19, kz - 1, kx + 1, 19, kz + 1, PAL.stoneMid, MAT_MATTE, 0.035);
    grid.fillBox(kx - 1, 20, kz - 1, kx + 1, 22, kz + 1, PAL.stoneLight, MAT_MATTE, 0.03);
    grid.set(kx, 23, kz, PAL.stoneLight, MAT_MATTE, 0.03);
    grid.set(kx, 22, kz + 1, PAL.crimsonCloth, MAT_MATTE, 0.02);
    grid.set(kx, 21, kz + 1, PAL.crimsonCloth, MAT_MATTE, 0.02);
    grid.set(kx, 24, kz, PAL.stonePale, MAT_MATTE, 0.025);
    grid.set(kx, 24, kz + 1, PAL.stonePale, MAT_MATTE, 0.025);
    grid.set(kx, 24, kz + 2, PAL.stoneLight, MAT_MATTE, 0.025);
    grid.set(kx - 1, 25, kz, PAL.stoneLight, MAT_MATTE, 0.025);
    grid.set(kx + 1, 25, kz, PAL.stoneLight, MAT_MATTE, 0.025);
    grid.set(kx - 1, 26, kz, PAL.stonePale, MAT_MATTE, 0.02);
    grid.set(kx + 1, 26, kz, PAL.stonePale, MAT_MATTE, 0.02);
    // Upright bushy tail
    for (let dy = 0; dy <= 3; dy++) grid.set(kx, 20 + dy, kz - 2, dy >= 2 ? PAL.stonePale : PAL.stoneLight, MAT_MATTE, 0.03);
    grid.set(kx, 24, kz - 1, PAL.stoneLight, MAT_MATTE, 0.03);
  };
  buildKitsune(42, 192);
  buildKitsune(70, 192);
}

// ============================================================
// 5. Grand Walkable Vermilion Drum Bridge (Taikobashi) across Mirror Lake
// ============================================================
function buildGrandBridge(grid) {
  const xStart = 85;
  const xEnd = 135;
  const xMid = 110;
  const halfSpan = 25;

  const archY = (x) => {
    const t = (x - xMid) / halfSpan;
    return 16.2 + Math.cos(t * Math.PI * 0.5) * 8.4;
  };

  // Submerged pilings with stone footings
  for (const px of [96, 124]) {
    const topDeck = Math.floor(archY(px));
    for (const pz of [113, 125]) {
      grid.fillBox(px - 1, 9, pz - 1, px + 1, 11, pz + 1, PAL.stoneDark, MAT_MATTE, 0.04);
      for (let y = 12; y <= topDeck; y++) {
        grid.set(px, y, pz, PAL.woodDeep, MAT_MATTE, 0.03);
        grid.set(px + (px < xMid ? 1 : -1), y, pz, PAL.woodDark, MAT_MATTE, 0.03);
      }
    }
  }

  for (let x = xStart; x <= xEnd; x++) {
    const yDeck = Math.round(archY(x));
    const isSeam = x % 2 === 0;

    for (const bz of [113, 125]) {
      grid.set(x, yDeck - 2, bz, PAL.vermilionDark, MAT_LACQUER, 0.02);
      grid.set(x, yDeck - 1, bz, PAL.vermilion, MAT_LACQUER, 0.02);
      grid.set(x, yDeck, bz, PAL.vermilionHi, MAT_LACQUER, 0.02);
    }

    // Wide walkable cedar plank deck (z: 114..124 -> 2.75m wide!)
    for (let z = 114; z <= 124; z++) {
      grid.set(x, yDeck, z, isSeam ? PAL.woodDeck : PAL.woodCedar, MAT_MATTE, 0.025);
      grid.set(x, yDeck - 1, z, PAL.woodDeep, MAT_MATTE, 0.025);
    }

    const isMajorPost = x === xStart || x === xMid || x === xEnd;
    const isMidPost = x === 97 || x === 123;

    for (const rz of [113, 125]) {
      grid.set(x, yDeck + 2, rz, PAL.vermilionDark, MAT_LACQUER, 0.02);
      grid.set(x, yDeck + 4, rz, PAL.vermilionHi, MAT_LACQUER, 0.02);

      if (isMajorPost) {
        for (let dy = 1; dy <= 5; dy++) grid.set(x, yDeck + dy, rz, PAL.vermilion, MAT_LACQUER, 0.02);
        grid.set(x, yDeck + 5, rz, PAL.plaster, MAT_LACQUER, 0.01);
        grid.set(x, yDeck + 6, rz, PAL.gold, MAT_LACQUER, 0.01);
        grid.set(x, yDeck + 7, rz, PAL.goldBright, MAT_LACQUER, 0.01);
      } else if (isMidPost) {
        for (let dy = 1; dy <= 4; dy++) grid.set(x, yDeck + dy, rz, PAL.vermilion, MAT_LACQUER, 0.02);
        grid.set(x, yDeck + 5, rz, PAL.gold, MAT_LACQUER, 0.01);
      } else if (x % 3 === 0) {
        grid.set(x, yDeck + 1, rz, PAL.vermilion, MAT_LACQUER, 0.02);
        grid.set(x, yDeck + 3, rz, PAL.vermilion, MAT_LACQUER, 0.02);
      }
    }
  }
}

// ============================================================
// 6. Walkable Waterfront Tea Pavilion (Chashitsu) with Open Shoji & Interior!
// ============================================================
function buildWaterfrontTeaPavilion(grid, metadata) {
  // Sits on East Waterfront Terrace (y = 20), facing West (-X) straight toward the Arched Bridge & Millennium Sakura!
  // Engawa Veranda Deck: x = 144..180, z = 102..136, deck y = 21 (flush step up from terrace y = 20!)
  // Interior Tea Room: x = 152..178, z = 104..134, walls y = 22..37

  // 1. Stone foundation pads & raised cedar veranda deck (y = 21)
  for (let z = 102; z <= 136; z++) {
    for (let x = 144; x <= 180; x++) {
      const isInterior = x >= 153 && x <= 177 && z >= 105 && z <= 133;
      if (isInterior) {
        const isHeri = x === 153 || x === 177 || z === 105 || z === 133 || x === 165 || z === 119;
        grid.set(x, 21, z, isHeri ? PAL.tatamiEdge : PAL.tatami, MAT_MATTE, 0.02);
      } else {
        const isTrim = x === 144 || x === 180 || z === 102 || z === 136;
        grid.set(x, 21, z, isTrim ? PAL.woodCedar : (x % 2 === 0 ? PAL.woodDeck : PAL.woodLight), MAT_LACQUER, 0.02);
      }
    }
  }

  // Veranda wooden corner railings (leave wide entrance opening facing bridge at z = 113..125!)
  for (let z = 102; z <= 112; z++) {
    grid.set(144, 24, z, PAL.woodDark, MAT_MATTE, 0.02);
    if (z === 102 || z === 107 || z === 112) {
      for (let y = 22; y <= 24; y++) grid.set(144, y, z, PAL.woodDeep, MAT_MATTE, 0.02);
    }
  }
  for (let z = 126; z <= 136; z++) {
    grid.set(144, 24, z, PAL.woodDark, MAT_MATTE, 0.02);
    if (z === 126 || z === 131 || z === 136) {
      for (let y = 22; y <= 24; y++) grid.set(144, y, z, PAL.woodDeep, MAT_MATTE, 0.02);
    }
  }
  // Porch roof pillars on west veranda corners
  for (const pz of [102, 136]) {
    for (let y = 22; y <= 37; y++) {
      grid.set(144, y, pz, PAL.woodDeep, MAT_MATTE, 0.025);
      grid.set(145, y, pz, PAL.woodDark, MAT_MATTE, 0.025);
    }
  }

  // 2. Pavilion Walls (y = 22..37) with Open Lake-Facing Shoji Doorway so players can walk right inside!
  for (let y = 22; y <= 37; y++) {
    for (let z = 104; z <= 134; z++) {
      for (let x = 152; x <= 178; x++) {
        const isWest = x === 152;
        const isEast = x === 178;
        const isNorth = z === 104;
        const isSouth = z === 134;
        if (!isWest && !isEast && !isNorth && !isSouth) continue;

        const isCorner = (isWest || isEast) && (isNorth || isSouth);
        const isPost = ((isWest || isEast) && (z === 112 || z === 126)) || ((isNorth || isSouth) && x === 165);

        if (isCorner || isPost || y >= 36) {
          grid.set(x, y, z, PAL.woodDeep, MAT_MATTE, 0.025);
        } else if (isWest && z >= 113 && z <= 125 && y <= 34) {
          // WIDE OPEN Shoji Sliding Doors inviting you inside onto the tatami mats!
          if (y === 34) grid.set(x, y, z, PAL.woodCedar, MAT_MATTE, 0.02);
        } else if (isWest && z >= 105 && z <= 133 && y <= 34) {
          const isBottom = y <= 24;
          const isLattice = y === 28 || y === 31 || y === 34 || z === 108 || z === 130;
          grid.set(x, y, z, isBottom ? PAL.woodDeck : isLattice ? PAL.woodCedar : PAL.shojiGlow,
            (isBottom || isLattice) ? MAT_MATTE : MAT_EMISSIVE, 0.01);
        } else if ((isNorth || isSouth) && x >= 155 && x <= 175 && y >= 25 && y <= 33) {
          const isLattice = y === 28 || y === 31 || x === 160 || x === 170;
          grid.set(x, y, z, isLattice ? PAL.woodCedar : PAL.shojiGlow, isLattice ? MAT_MATTE : MAT_EMISSIVE, 0.01);
        } else {
          grid.set(x, y, z, y >= 35 ? PAL.plasterShade : PAL.plaster, MAT_MATTE, 0.02);
        }
      }
    }
  }

  // 3. Walkable Interior Details: Tokonoma Calligraphy Scroll, Glowing Andon Lamp & Matcha Tea Ceremony!
  // Rear Tokonoma Hanging Scroll (kakejiku) on East interior wall (x = 177, z: 116..122, y: 25..34)
  for (let y = 25; y <= 34; y++) {
    for (let z = 116; z <= 122; z++) {
      const isBorder = z === 116 || z === 122 || y === 25 || y === 34;
      const isInk = !isBorder && ((z === 119 && y >= 27 && y <= 32) || (y === 30 && z === 118) || (y === 28 && z === 120));
      grid.set(177, y, z, isBorder ? PAL.woodCedar : isInk ? PAL.scrollInk : PAL.scrollPaper, MAT_MATTE, 0.015);
    }
  }
  // Glowing Andon paper floor lantern inside north-east corner (172, 22..27, 109)
  grid.fillBox(171, 22, 108, 173, 22, 110, PAL.woodDeep, MAT_MATTE, 0.02);
  grid.fillBox(171, 23, 108, 173, 27, 110, (x, y, z) =>
    ((x === 171 || x === 173) && (z === 108 || z === 110)) ? PAL.woodDark : PAL.lanternWarm, MAT_EMISSIVE, 0.0);
  // Warm interior ceiling strip
  grid.fillBox(162, 36, 116, 168, 36, 122, PAL.shojiGlow, MAT_EMISSIVE, 0.0);

  // Low Lacquered Chabudai Tea Table + Crimson Zabuton + Steaming Tetsubin Teapot on interior tatami!
  grid.fillBox(162, 23, 116, 167, 23, 122, PAL.woodDeep, MAT_LACQUER, 0.015);
  for (const lx of [162, 167]) for (const lz of [116, 122]) grid.set(lx, 22, lz, PAL.woodDeep, MAT_MATTE, 0.015);
  grid.fillBox(163, 22, 112, 166, 22, 114, PAL.crimsonCloth, MAT_MATTE, 0.02);
  grid.fillBox(163, 22, 124, 166, 22, 126, PAL.crimsonCloth, MAT_MATTE, 0.02);
  grid.fillBox(164, 24, 118, 165, 25, 120, PAL.ceramicTeapot, MAT_LACQUER, 0.01);
  grid.set(164, 26, 119, PAL.gold, MAT_LACQUER, 0.01);
  grid.set(163, 24, 117, PAL.celadonCup, MAT_LACQUER, 0.01);
  grid.set(166, 24, 121, PAL.celadonCup, MAT_LACQUER, 0.01);
  metadata.teapotPos = { x: 164.5, y: 26.8, z: 119 };

  metadata.lanternLights.push({ x: 163, y: 30, z: 119, intensity: 3.0, color: 0xffd082, distance: 18 });
  metadata.hangingLanternAnchors.push({ x: 144.2, y: 36, z: 103.5 });
  metadata.hangingLanternAnchors.push({ x: 144.2, y: 36, z: 134.5 });

  // 4. Sweeping Curved Kawara Irimoya Roof (y = 37..55, ridge running North-South along x = 162)
  for (let tier = 0; tier <= 15; tier++) {
    const yBase = 37 + tier;
    const xHalf = 21 - tier * 1.25;
    if (xHalf < 0.6) break;
    const zInset = tier <= 5 ? tier * 1.15 : 5.75 + (tier - 5) * 0.4;
    const xMin = Math.round(161 - xHalf);
    const xMax = Math.round(161 + xHalf);
    const zMin = Math.round(97 + zInset);
    const zMax = Math.round(141 - zInset);

    for (let z = zMin; z <= zMax; z++) {
      for (let x = xMin; x <= xMax; x++) {
        const isEdgeX = x === xMin || x === xMax;
        const isEdgeZ = z === zMin || z === zMax;
        if (tier >= 4 && !isEdgeX && !isEdgeZ) {
          if (z === zMin + 1 || z === zMax - 1) {
            const isTimber = x === 161 || tier === 4;
            grid.set(x, yBase, z, isTimber ? PAL.woodDeep : PAL.plaster, MAT_MATTE, 0.015);
          }
          continue;
        }
        if (tier < 14 && !isEdgeX && !isEdgeZ) continue;

        const nx = (x - 161) / 21;
        const nz = (z - 119) / 22;
        const cornerDist = Math.max(0, Math.hypot(nx, nz) - 0.88);
        const sori = tier <= 3 ? Math.round(Math.pow(cornerDist, 1.55) * 8.0 * (1 - tier * 0.2)) : 0;

        const isRib = z % 2 === 0;
        let col = isRib ? PAL.roofDark : PAL.roofMid;
        if (tier === 0 && isEdgeX && isRib) col = PAL.roofCap;
        else if (isEdgeX || isEdgeZ) col = PAL.roofLight;

        grid.set(x, yBase + sori, z, col, MAT_MATTE, 0.02);
        if (sori > 0) {
          for (let ly = 0; ly < sori; ly++) grid.set(x, yBase + ly, z, PAL.woodDark, MAT_MATTE, 0.02);
        }
      }
    }
  }
  // Roof ridge & gold shachihoko finials
  for (let z = 105; z <= 133; z++) {
    grid.set(161, 52, z, PAL.roofLight, MAT_MATTE, 0.02);
    grid.set(161, 53, z, PAL.roofCap, MAT_MATTE, 0.02);
  }
  for (const fz of [105, 133]) {
    const outDir = fz < 119 ? -1 : 1;
    grid.fillBox(160, 53, fz, 162, 55, fz, PAL.gold, MAT_LACQUER, 0.01);
    grid.fillBox(160, 55, fz + outDir, 162, 56, fz + outDir, PAL.goldBright, MAT_LACQUER, 0.01);
  }
}

// ============================================================
// 7. Karesansui Zen Raked Sand Courtyard beside Tea Pavilion
// ============================================================
function buildZenCourtyard(grid) {
  for (let z = 142; z <= 168; z++) {
    for (let x = 152; x <= 186; x++) {
      const isBorder = x === 152 || x === 186 || z === 142 || z === 168;
      if (isBorder) {
        grid.set(x, 18, z, PAL.stoneDeep, MAT_MATTE, 0.03);
        grid.set(x, 19, z, voxelHash(x, 19, z, 57) > 0.7 ? PAL.stoneMoss : PAL.stoneDark, MAT_MATTE, 0.03);
      } else {
        const dMain = Math.hypot(x - 169, z - 155);
        const dSub = Math.hypot(x - 162, z - 160);
        const dMin = Math.min(dMain, dSub * 1.15);
        const ridge = dMin < 9.5 ? (Math.round(dMin) % 2 === 0) : ((z + Math.round(Math.sin(x * 0.25) * 1.2)) % 2 === 0);
        grid.set(x, 18, z, ridge ? PAL.zenSand : PAL.zenGroove, MAT_MATTE, 0.012);
      }
    }
  }
  // Sanzon-seki mossy scholar's stone triad
  grid.fillEllipsoid(169, 21, 155, 3.0, 4.2, 2.6, (x, y, z, d, dx, dy) =>
    dy > 0.55 ? PAL.mossMid : PAL.stoneDeep, MAT_MATTE, 0.04);
  grid.fillEllipsoid(163, 20, 160, 2.0, 2.5, 1.9, (x, y, z, d, dx, dy) =>
    dy > 0.5 ? PAL.mossLight : PAL.stoneDark, MAT_MATTE, 0.04);
  grid.fillEllipsoid(175, 19.8, 151, 1.9, 2.0, 1.8, (x, y, z, d, dx, dy) =>
    dy > 0.5 ? PAL.mossMid : PAL.stoneMid, MAT_MATTE, 0.04);

  // Bamboo fence framing east side of Tea House & Zen Courtyard
  for (let z = 92; z <= 168; z++) {
    const isPost = z % 8 === 0;
    const base = z <= 138 ? 21 : 19;
    for (let y = base; y <= base + (isPost ? 7 : 5); y++) {
      grid.setIfEmpty(190, y, z, isPost ? PAL.woodDeep : (y === base + 4 ? PAL.bambooNode : PAL.bambooStalk), MAT_MATTE, 0.025);
    }
  }
}

// ============================================================
// 8. Majestic Hilltop 3-Tier Pagoda (Sanju-no-to) overlooking the Valley!
// ============================================================
function buildHilltopPagoda(grid, metadata) {
  // Centered at (176, 48) on summit stone terrace y = 36 -> soaring up to y = 94!
  const cx = 176, cz = 48;

  // Carved stone summit podium (y = 37..38) with granite perimeter balustrade on overlook side!
  grid.fillBox(cx - 11, 37, cz - 11, cx + 11, 38, cz + 11, PAL.stoneMid, MAT_MATTE, 0.035);
  grid.fillBox(cx - 10, 38, cz - 10, cx + 10, 38, cz + 10, PAL.stoneLight, MAT_MATTE, 0.03);
  // Scenic summit overlook railing along west & south cliff edge (x = 160, z = 34..64)
  for (let z = 34; z <= 64; z++) {
    grid.set(160, 39, z, PAL.woodDark, MAT_MATTE, 0.02);
    if (z % 6 === 0) {
      grid.set(160, 37, z, PAL.woodDeep, MAT_MATTE, 0.02);
      grid.set(160, 38, z, PAL.woodDeep, MAT_MATTE, 0.02);
      grid.set(160, 40, z, PAL.gold, MAT_LACQUER, 0.01);
    }
  }

  // Build 3 graceful tapering Pagoda tiers!
  const tiers = [
    { y0: 39, bodyHalf: 8, bodyH: 9, roofHalf: 14, roofH: 6 },
    { y0: 54, bodyHalf: 6, bodyH: 8, roofHalf: 11, roofH: 5 },
    { y0: 67, bodyHalf: 5, bodyH: 7, roofHalf: 9, roofH: 5 },
  ];

  for (let tIdx = 0; tIdx < tiers.length; tIdx++) {
    const t = tiers[tIdx];
    const yTopBody = t.y0 + t.bodyH;

    // Vermilion gallery balcony & railing wrapping around tier
    const balcHalf = t.bodyHalf + 2;
    for (let dz = -balcHalf; dz <= balcHalf; dz++) {
      for (let dx = -balcHalf; dx <= balcHalf; dx++) {
        const isEdge = Math.abs(dx) === balcHalf || Math.abs(dz) === balcHalf;
        if (isEdge) {
          grid.set(cx + dx, t.y0, cz + dz, PAL.vermilionDark, MAT_LACQUER, 0.02);
          grid.set(cx + dx, t.y0 + 2, cz + dz, PAL.vermilionHi, MAT_LACQUER, 0.02);
          if (Math.abs(dx) === balcHalf && Math.abs(dz) === balcHalf) {
            grid.set(cx + dx, t.y0 + 1, cz + dz, PAL.vermilion, MAT_LACQUER, 0.02);
            grid.set(cx + dx, t.y0 + 3, cz + dz, PAL.goldBright, MAT_LACQUER, 0.01);
          }
        }
      }
    }

    // Tier walls: vermilion timber pillars, white plaster panels & warm glowing Shoji windows!
    for (let y = t.y0; y <= yTopBody; y++) {
      for (let dz = -t.bodyHalf; dz <= t.bodyHalf; dz++) {
        for (let dx = -t.bodyHalf; dx <= t.bodyHalf; dx++) {
          const onX = Math.abs(dx) === t.bodyHalf;
          const onZ = Math.abs(dz) === t.bodyHalf;
          if (!onX && !onZ) continue;

          const isCorner = onX && onZ;
          const isTop = y === yTopBody;
          const isWin = y >= t.y0 + 2 && y <= yTopBody - 2 && (Math.abs(dx) <= 2 || Math.abs(dz) <= 2);

          if (isCorner || isTop) {
            grid.set(cx + dx, y, cz + dz, PAL.vermilion, MAT_LACQUER, 0.02);
          } else if (isWin) {
            const isBar = (dx === 0 && onZ) || (dz === 0 && onX) || y === t.y0 + 4;
            grid.set(cx + dx, y, cz + dz, isBar ? PAL.woodDark : PAL.shojiGlow, isBar ? MAT_MATTE : MAT_EMISSIVE, 0.01);
          } else {
            grid.set(cx + dx, y, cz + dz, PAL.plaster, MAT_MATTE, 0.02);
          }
        }
      }
    }

    // Curved upturned Pagoda Roof Tier with parabolic sori corners!
    for (let rt = 0; rt <= t.roofH; rt++) {
      const ry = yTopBody + 1 + rt;
      const rHalf = Math.max(tIdx === 2 ? 1 : t.bodyHalf - 1, Math.round(t.roofHalf - rt * ((t.roofHalf - (t.bodyHalf - 1)) / t.roofH)));

      for (let dz = -rHalf; dz <= rHalf; dz++) {
        for (let dx = -rHalf; dx <= rHalf; dx++) {
          const isEdge = Math.abs(dx) === rHalf || Math.abs(dz) === rHalf;
          if (rt < t.roofH && !isEdge) continue;

          const nx = dx / t.roofHalf;
          const nz = dz / t.roofHalf;
          const cornerDist = Math.max(0, Math.hypot(nx, nz) - 0.85);
          const sori = rt <= 2 ? Math.round(Math.pow(cornerDist, 1.45) * 6.0 * (1 - rt * 0.25)) : 0;

          const rib = ((dx + dz) % 2 === 0) ? PAL.roofDark : PAL.roofMid;
          const col = (rt === 0 && isEdge) ? PAL.roofCap : isEdge ? PAL.roofLight : rib;
          grid.set(cx + dx, ry + sori, cz + dz, col, MAT_MATTE, 0.02);
          if (sori > 0) {
            for (let ly = 0; ly < sori; ly++) grid.set(cx + dx, ry + ly, cz + dz, PAL.vermilionDark, MAT_LACQUER, 0.02);
          }
        }
      }
    }
  }

  // Gleaming Gold Sorin Pagoda Spire soaring from y = 80..95!
  grid.fillBox(cx - 1, 80, cz - 1, cx + 1, 81, cz + 1, PAL.gold, MAT_LACQUER, 0.01);
  for (let y = 82; y <= 94; y++) {
    grid.set(cx, y, cz, y >= 92 ? PAL.goldBright : PAL.gold, MAT_LACQUER, 0.01);
    if (y === 84 || y === 87 || y === 90) {
      grid.set(cx - 1, y, cz, PAL.goldBright, MAT_LACQUER, 0.01);
      grid.set(cx + 1, y, cz, PAL.goldBright, MAT_LACQUER, 0.01);
      grid.set(cx, y, cz - 1, PAL.goldBright, MAT_LACQUER, 0.01);
      grid.set(cx, y, cz + 1, PAL.goldBright, MAT_LACQUER, 0.01);
    }
  }

  metadata.lanternLights.push({ x: cx, y: 45, z: cz, intensity: 2.8, color: 0xffc668, distance: 20 });
  metadata.lanternLights.push({ x: cx, y: 60, z: cz, intensity: 2.0, color: 0xffc668, distance: 16 });
}

// ============================================================
// 9. Millennium Ancient Sakura Tree + 7 Companion Blooming Sakura Trees!
// ============================================================
function stampSakuraCloud(grid, metadata, c) {
  metadata.sakuraBounds.push(c);
  grid.fillEllipsoid(
    c.cx, c.cy, c.cz, c.rx, c.ry, c.rz,
    (x, y, z, distSq, dx, dy, dz) => {
      const nFine = voxelHash(x, y, z, 83);
      const nClump = voxelHash(Math.floor(x / 2), Math.floor(y / 2), Math.floor(z / 2), 91);
      const cutoff = 0.62 + nClump * 0.26;
      if (distSq > cutoff && nFine > 0.35) return null;
      if (dy < -0.35 && distSq > 0.45 && nClump > 0.68) return null;
      if (distSq < 0.3 && dy < -0.1 && nFine > 0.92) return PAL.sproutGreen;

      const sun = dy * 0.56 + (dx * 0.16 + dz * 0.16) + (nFine - 0.5) * 0.28 + (nClump - 0.5) * 0.18;
      if (sun > 0.48) return PAL.sakuraWhite;
      if (sun > 0.28) return PAL.sakuraCream;
      if (sun > 0.08) return PAL.sakuraBlush;
      if (sun > -0.12) return PAL.sakuraPink;
      if (sun > -0.32) return PAL.sakuraRose;
      if (sun > -0.5) return PAL.sakuraDeep;
      return PAL.sakuraShadow;
    },
    MAT_MATTE,
    0.025,
    true
  );

  // Delicate weeping blossom tendrils hanging beneath outer cloud rims
  for (let i = 0; i < 8; i++) {
    const ang = voxelHash(Math.round(c.cx), i, Math.round(c.cz), 101) * Math.PI * 2;
    const rad = 0.58 + voxelHash(i, Math.round(c.cy), 3, 102) * 0.34;
    const tx = Math.round(c.cx + Math.cos(ang) * c.rx * rad);
    const tz = Math.round(c.cz + Math.sin(ang) * c.rz * rad);
    const sy = Math.round(c.cy - c.ry * 0.62);
    if (grid.getMat(tx, sy + 1, tz) !== MAT_MATTE) continue;
    const len = 2 + Math.floor(voxelHash(tx, sy, tz, 105) * 4);
    for (let k = 0; k < len; k++) {
      grid.setIfEmpty(tx, sy - k, tz, k === len - 1 ? PAL.sakuraCream : PAL.sakuraPink, MAT_MATTE, 0.025);
    }
  }
}

function buildCompanionSakura(grid, metadata, bx, bz, scale = 1.0) {
  const by = getValleyGroundY(bx, bz);
  const barkCol = (x, y, z) => (voxelHash(x, y, z, 72) > 0.5 ? PAL.barkMid : PAL.barkDark);

  const trunkH = Math.round(14 * scale);
  const leanX = (voxelHash(bx, 1, bz, 73) - 0.5) * 6 * scale;
  const leanZ = (voxelHash(bx, 2, bz, 74) - 0.5) * 6 * scale;

  const p0 = { x: bx, y: by, z: bz };
  const pMid = { x: bx + leanX * 0.45, y: by + trunkH * 0.55, z: bz + leanZ * 0.45 };
  const pTop = { x: bx + leanX, y: by + trunkH, z: bz + leanZ };
  grid.drawTaperedSegment(p0, pMid, 2.2 * scale, 1.7 * scale, barkCol, MAT_MATTE, 0.04);
  grid.drawTaperedSegment(pMid, pTop, 1.7 * scale, 1.2 * scale, barkCol, MAT_MATTE, 0.04);

  const boughOffsets = [
    [7, 5, 5], [-7, 5, 4], [5, 7, -6], [-6, 6, -5], [0, 9, 0],
  ];
  for (const [ox, oy, oz] of boughOffsets) {
    const tip = { x: pTop.x + ox * scale, y: pTop.y + oy * scale, z: pTop.z + oz * scale };
    grid.drawTaperedSegment(pTop, tip, 1.0 * scale, 0.55 * scale, barkCol, MAT_MATTE, 0.04);
    stampSakuraCloud(grid, metadata, {
      cx: tip.x, cy: tip.y + 2 * scale, cz: tip.z,
      rx: 6.5 * scale, ry: 3.8 * scale, rz: 6.2 * scale,
    });
  }
}

function buildMillenniumSakuraAndGrove(grid, metadata) {
  // Colossal Millennium Ancient Sakura Tree on West Knoll (base at 68, 22, 74)
  const barkCol = (x, y, z) => {
    const h = voxelHash(x, y, z, 71);
    if (y <= 27 && h > 0.65) return PAL.mossDeep;
    if (h > 0.72) return PAL.barkLight;
    if (h > 0.38) return PAL.barkMid;
    return PAL.barkDark;
  };

  // Massive flared roots gripping the knoll
  const roots = [
    [{ x: 68, y: 24, z: 74 }, { x: 56, y: 22, z: 81 }, 3.8, 1.3],
    [{ x: 68, y: 24, z: 74 }, { x: 80, y: 21, z: 80 }, 3.7, 1.3],
    [{ x: 68, y: 24, z: 74 }, { x: 59, y: 22, z: 62 }, 3.4, 1.2],
    [{ x: 68, y: 24, z: 74 }, { x: 78, y: 21, z: 64 }, 3.2, 1.1],
    [{ x: 68, y: 24, z: 74 }, { x: 68, y: 22, z: 86 }, 2.8, 1.0],
  ];
  for (const [p0, p1, r0, r1] of roots) grid.drawTaperedSegment(p0, p1, r0, r1, barkCol, MAT_MATTE, 0.045);

  // Twisting majestic trunk rising from y = 22 -> 56
  const trunkPts = [
    { x: 68, y: 22, z: 74, r: 5.2 },
    { x: 70, y: 31, z: 76, r: 4.4 },
    { x: 73, y: 40, z: 78, r: 3.8 },
    { x: 75, y: 49, z: 79, r: 3.2 },
    { x: 76, y: 56, z: 79, r: 2.7 },
  ];
  for (let i = 0; i < trunkPts.length - 1; i++) {
    grid.drawTaperedSegment(trunkPts[i], trunkPts[i + 1], trunkPts[i].r, trunkPts[i + 1].r, barkCol, MAT_MATTE, 0.045);
  }

  // Sweeping boughs reaching dramatically out over Mirror Lake, Arched Bridge & Hanami Meadow!
  const branches = [
    // Hero sweeping lake bough
    [{ x: 75, y: 50, z: 79 }, { x: 88, y: 57, z: 90 }, 2.6, 1.9],
    [{ x: 88, y: 57, z: 90 }, { x: 100, y: 59, z: 100 }, 1.9, 1.3],
    [{ x: 88, y: 57, z: 90 }, { x: 96, y: 66, z: 86 }, 1.5, 0.9],
    // Sweeping southwest bough over Hanami meadow & Wagasa parasol
    [{ x: 73, y: 47, z: 78 }, { x: 60, y: 54, z: 88 }, 2.5, 1.7],
    [{ x: 60, y: 54, z: 88 }, { x: 48, y: 57, z: 96 }, 1.7, 1.1],
    [{ x: 60, y: 54, z: 88 }, { x: 64, y: 64, z: 98 }, 1.5, 0.9],
    // Towering central crown (up to y = 92)
    [{ x: 76, y: 56, z: 79 }, { x: 73, y: 69, z: 76 }, 2.5, 1.7],
    [{ x: 73, y: 69, z: 76 }, { x: 66, y: 80, z: 72 }, 1.7, 1.1],
    [{ x: 73, y: 69, z: 76 }, { x: 82, y: 79, z: 82 }, 1.6, 1.0],
    // North-east bough framing waterfall
    [{ x: 76, y: 55, z: 78 }, { x: 88, y: 63, z: 67 }, 2.2, 1.4],
    [{ x: 88, y: 63, z: 67 }, { x: 96, y: 67, z: 60 }, 1.4, 0.9],
    // Back-west bough
    [{ x: 72, y: 51, z: 76 }, { x: 58, y: 60, z: 64 }, 2.2, 1.4],
    [{ x: 58, y: 60, z: 64 }, { x: 49, y: 65, z: 58 }, 1.4, 0.9],
  ];
  for (const [p0, p1, r0, r1] of branches) grid.drawTaperedSegment(p0, p1, r0, r1, barkCol, MAT_MATTE, 0.04);

  // Gossamer multi-tiered blossom canopy clouds for Millennium Sakura
  const heroClouds = [
    { cx: 100, cy: 61, cz: 100, rx: 10, ry: 5.5, rz: 9.5 },
    { cx: 90, cy: 65, cz: 92, rx: 11.5, ry: 6.0, rz: 11 },
    { cx: 96, cy: 69, cz: 84, rx: 9.5, ry: 5.2, rz: 9 },
    { cx: 48, cy: 60, cz: 96, rx: 10, ry: 5.5, rz: 9.5 },
    { cx: 59, cy: 64, cz: 92, rx: 11, ry: 6.0, rz: 10.5 },
    { cx: 66, cy: 68, cz: 98, rx: 9.5, ry: 5.2, rz: 9.2 },
    { cx: 74, cy: 76, cz: 77, rx: 14, ry: 7.2, rz: 13 },
    { cx: 65, cy: 82, cz: 72, rx: 11, ry: 6.0, rz: 10.5 },
    { cx: 83, cy: 81, cz: 82, rx: 11, ry: 6.0, rz: 10.5 },
    { cx: 74, cy: 88, cz: 77, rx: 9.5, ry: 5.0, rz: 9.0 },
    { cx: 89, cy: 69, cz: 66, rx: 10.5, ry: 5.8, rz: 10 },
    { cx: 97, cy: 71, cz: 59, rx: 8.8, ry: 5.0, rz: 8.5 },
    { cx: 57, cy: 67, cz: 64, rx: 10.5, ry: 5.8, rz: 10 },
    { cx: 48, cy: 70, cz: 58, rx: 9.0, ry: 5.0, rz: 8.8 },
    { cx: 64, cy: 75, cz: 64, rx: 9.5, ry: 5.4, rz: 9.2 },
  ];
  for (const c of heroClouds) stampSakuraCloud(grid, metadata, c);

  // 7 Companion Blooming Sakura Trees framing the entire valley!
  buildCompanionSakura(grid, metadata, 26, 174, 0.95);  // Framing West side of Torii Avenue
  buildCompanionSakura(grid, metadata, 80, 178, 0.85);  // Lakeside near Torii
  buildCompanionSakura(grid, metadata, 198, 128, 0.92); // Behind Tea Pavilion
  buildCompanionSakura(grid, metadata, 196, 86, 0.88);  // Along Pagoda hillside stairs
  buildCompanionSakura(grid, metadata, 146, 48, 0.95);  // West of Pagoda Summit overlooking waterfall!
  buildCompanionSakura(grid, metadata, 200, 34, 0.9);   // Behind Pagoda
  buildCompanionSakura(grid, metadata, 134, 28, 0.85);  // Above Waterfall cliffs!
}

// ============================================================
// 10. Towering Takebayashi Bamboo Forest (North-West Trail)
// ============================================================
function buildBambooForest(grid) {
  const stalks = [
    [12, 26, 56], [18, 22, 62], [24, 26, 54], [30, 22, 58], [38, 24, 52],
    [10, 38, 60], [16, 40, 52], [22, 36, 58], [34, 38, 50], [42, 34, 54],
    [12, 52, 56], [18, 54, 62], [22, 48, 52], [38, 52, 48], [44, 48, 52],
    [10, 66, 58], [16, 68, 54], [20, 62, 50], [36, 66, 46], [42, 64, 50],
    [12, 80, 56], [18, 82, 52], [22, 76, 48], [38, 80, 48], [44, 78, 44],
    [10, 94, 52], [16, 96, 48], [22, 92, 54], [14, 108, 48], [20, 106, 44],
    [28, 112, 42], [10, 120, 46], [16, 126, 44], [24, 128, 40],
  ];

  for (const [bx, bz, h] of stalks) {
    const baseY = getValleyGroundY(bx, bz) + 1;
    const topY = Math.min(WORLD_Y - 5, baseY + h);
    let cx = bx, cz = bz;
    for (let y = baseY; y <= topY; y++) {
      if (y > baseY + h * 0.65 && (y - baseY) % 8 === 0) {
        cx += voxelHash(bx, y, bz, 111) > 0.45 ? 1 : 0;
      }
      const isNode = (y - baseY) % 6 === 0;
      grid.setIfEmpty(cx, y, cz, isNode ? PAL.bambooNode : PAL.bambooStalk, MAT_MATTE, 0.025);

      if (y >= topY - 18 && (y - baseY) % 4 === 0) {
        for (const [dx, dz] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,1],[1,-1]]) {
          if (voxelHash(cx + dx, y, cz + dz, 113) > 0.5) {
            const len = 2 + Math.floor(voxelHash(cx, y, cz + dx, 115) * 4);
            for (let k = 1; k <= len; k++) {
              const droop = k >= 3 ? -1 : 0;
              grid.setIfEmpty(cx + dx * k, y + droop, cz + dz * k,
                k === len ? PAL.bambooLeafC : k === 1 ? PAL.bambooLeafA : PAL.bambooLeafB, MAT_MATTE, 0.03);
            }
          }
        }
      }
    }
  }
}

// ============================================================
// 11. Stone Lanterns, Hanami Terrace + Wagasa Parasol, Jizo Shrine & Ema Rack
// ============================================================
function buildTallLantern(grid, metadata, x, z) {
  const y = getValleyGroundY(x, z) + 1;
  grid.drawCylinderY(x, y, y + 1, z, 2.0, 1.6, PAL.stoneDark, MAT_MATTE, 0.035);
  grid.drawCylinderY(x, y + 2, y + 6, z, 0.9, 0.85, PAL.stoneMid, MAT_MATTE, 0.035);
  grid.drawCylinderY(x, y + 7, y + 8, z, 1.7, 2.0, PAL.stoneLight, MAT_MATTE, 0.035);
  for (const dx of [-1, 1]) for (const dz of [-1, 1]) {
    grid.set(x + dx, y + 9, z + dz, PAL.stoneLight, MAT_MATTE, 0.03);
    grid.set(x + dx, y + 10, z + dz, PAL.stoneLight, MAT_MATTE, 0.03);
  }
  grid.set(x, y + 9, z, PAL.lanternFlame, MAT_EMISSIVE, 0.0);
  grid.set(x, y + 10, z, PAL.lanternWarm, MAT_EMISSIVE, 0.0);
  for (let dz = -3; dz <= 3; dz++) {
    for (let dx = -3; dx <= 3; dx++) {
      const dist = Math.max(Math.abs(dx), Math.abs(dz));
      if (dist === 3 && Math.abs(dx) === 3 && Math.abs(dz) === 3) {
        grid.set(x + dx, y + 12, z + dz, PAL.stonePale, MAT_MATTE, 0.03);
        continue;
      }
      const ry = dist <= 1 ? y + 13 : dist === 2 ? y + 12 : y + 11;
      grid.set(x + dx, ry, z + dz, voxelHash(x + dx, ry, z + dz, 63) > 0.65 ? PAL.stoneMoss : PAL.stoneLight, MAT_MATTE, 0.035);
    }
  }
  grid.set(x, y + 14, z, PAL.stonePale, MAT_MATTE, 0.02);
  metadata.lanternLights.push({ x, y: y + 9.6, z, intensity: 1.85, color: 0xffa63e, distance: 12 });
}

function buildCulturalSanctuaryDetails(grid, metadata) {
  // 1. Yukimi-doro Snow-Viewing Lantern on Lakeside Rock Promontory (144, 154)
  const yx = 144, yy = 19, yz = 154;
  for (const [lx, lz] of [[-2, -2], [2, -2], [0, 2]]) {
    grid.set(yx + lx, yy, yz + lz, PAL.stoneDeep, MAT_MATTE, 0.04);
    grid.set(yx + Math.sign(lx), yy + 1, yz + Math.sign(lz), PAL.stoneDark, MAT_MATTE, 0.035);
  }
  grid.drawCylinderY(yx, yy + 2, yy + 2, yz, 2.3, 2.3, PAL.stoneMid, MAT_MATTE, 0.035);
  for (const dx of [-1, 1]) for (const dz of [-1, 1]) {
    for (let dy = 3; dy <= 5; dy++) grid.set(yx + dx, yy + dy, yz + dz, PAL.stoneLight, MAT_MATTE, 0.03);
  }
  grid.fillBox(yx, yy + 3, yz, yx, yy + 5, yz, PAL.lanternFlame, MAT_EMISSIVE, 0.0);
  for (let dz = -4; dz <= 4; dz++) {
    for (let dx = -4; dx <= 4; dx++) {
      const d = Math.hypot(dx, dz);
      if (d > 4.4) continue;
      const ry = d < 1.5 ? yy + 8 : d < 2.9 ? yy + 7 : yy + 6;
      grid.set(yx + dx, ry, yz + dz, voxelHash(yx + dx, ry, yz + dz, 61) > 0.62 ? PAL.stoneMoss : PAL.stoneLight, MAT_MATTE, 0.035);
    }
  }
  grid.set(yx, yy + 9, yz, PAL.stonePale, MAT_MATTE, 0.025);
  metadata.lanternLights.push({ x: yx, y: yy + 4.4, z: yz, intensity: 2.3, color: 0xffa63e, distance: 14 });

  // 2. Kasuga-doro Stone Lanterns illuminating trails, stairs, bamboo clearing & Pagoda Summit!
  const lanternCoords = [
    [41, 176], [71, 176],   // Torii Avenue
    [41, 148], [71, 148],   // Mid Torii Avenue
    [80, 128], [136, 108],  // Flanking Arched Bridge & Tea House stairs
    [164, 92], [182, 82],   // Pagoda mountain staircase
    [164, 72], [161, 40],   // Pagoda Summit Overlook!
    [35, 76],               // Bamboo Forest clearing
    [52, 88],               // Hanami Sakura Terrace
  ];
  for (const [lx, lz] of lanternCoords) buildTallLantern(grid, metadata, lx, lz);

  // 3. Hanami Flower-Viewing Terrace beneath the Millennium Sakura (x: 56..70, z: 90..98, base y = 22)
  const hy = 22;
  grid.fillBox(54, 20, 88, 72, 21, 100, PAL.mossMid, MAT_MATTE, 0.035);
  // Crimson Mosen-draped bench
  for (const lx of [58, 69]) for (const lz of [92, 96]) grid.fillBox(lx, hy, lz, lx, hy + 1, lz, PAL.woodDeep, MAT_MATTE, 0.02);
  grid.fillBox(57, hy + 2, 91, 70, hy + 2, 97, PAL.crimsonCloth, MAT_MATTE, 0.02);
  for (let x = 57; x <= 70; x++) {
    grid.set(x, hy + 1, 97, PAL.crimsonDark, MAT_MATTE, 0.02);
    grid.set(x, hy + 1, 91, PAL.crimsonDark, MAT_MATTE, 0.02);
  }
  // Lacquer tray with stacked Jubako bento, sake tokkuri & 3-color Hanami Dango!
  grid.fillBox(61, hy + 3, 92, 67, hy + 3, 96, PAL.blackLacquer, MAT_LACQUER, 0.01);
  grid.fillBox(65, hy + 4, 93, 66, hy + 5, 94, PAL.vermilion, MAT_LACQUER, 0.015);
  grid.set(65, hy + 6, 93, PAL.gold, MAT_LACQUER, 0.01);
  grid.set(62, hy + 4, 93, PAL.creamPaper, MAT_LACQUER, 0.01);
  grid.set(62, hy + 5, 93, PAL.creamPaper, MAT_LACQUER, 0.01);
  grid.set(62, hy + 4, 95, PAL.dangoPink, MAT_LACQUER, 0.01);
  grid.set(63, hy + 4, 95, PAL.dangoWhite, MAT_LACQUER, 0.01);
  grid.set(64, hy + 4, 95, PAL.dangoGreen, MAT_LACQUER, 0.01);

  // Open Sculpted Red & Cream Wagasa Paper Parasol at (56, 22..41, 90)
  const ux = 56, uz = 90;
  for (let y = 22; y <= 39; y++) grid.set(ux, y, uz, PAL.woodDeep, MAT_MATTE, 0.02);
  for (let dz = -7; dz <= 7; dz++) {
    for (let dx = -7; dx <= 7; dx++) {
      const dist = Math.hypot(dx, dz);
      if (dist > 6.8) continue;
      const domeY = Math.round(40.5 - Math.pow(dist / 6.8, 1.55) * 4.2);
      const isCream = dist >= 3.2 && dist <= 4.35;
      const col = dist < 1.3 ? PAL.woodDeep : isCream ? PAL.creamPaper : dist > 6.0 ? PAL.crimsonDark : PAL.crimsonCloth;
      grid.set(ux + dx, domeY, uz + dz, col, MAT_LACQUER, 0.018);
      if ((dx === 0 || dz === 0 || Math.abs(dx) === Math.abs(dz)) && dist >= 1.5 && dist <= 5.5) {
        grid.setIfEmpty(ux + dx, domeY - 1, uz + dz, PAL.woodLight, MAT_MATTE, 0.02);
      }
    }
  }
  grid.set(ux, 41, uz, PAL.woodDeep, MAT_MATTE, 0.01);

  // 4. Roofed Mossy Jizo Wayside Shrine (Hokora) nestled by Sakura roots (80, 21, 84)
  const jx = 80, jy = 21, jz = 84;
  grid.fillBox(jx - 2, jy, jz - 2, jx + 2, jy, jz + 2, PAL.stoneDark, MAT_MATTE, 0.04);
  for (const px of [jx - 2, jx + 2]) for (const pz of [jz - 2, jz + 1]) {
    for (let y = jy + 1; y <= jy + 6; y++) grid.set(px, y, pz, PAL.woodDark, MAT_MATTE, 0.025);
  }
  for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) {
    const ry = jy + 8 - Math.floor(Math.abs(dx) * 0.7);
    grid.set(jx + dx, ry, jz + dz, voxelHash(jx + dx, ry, jz + dz, 127) > 0.7 ? PAL.stoneMoss : PAL.roofMid, MAT_MATTE, 0.03);
  }
  grid.fillBox(jx - 1, jy + 1, jz - 1, jx + 1, jy + 3, jz, PAL.stoneMid, MAT_MATTE, 0.03);
  grid.set(jx, jy + 3, jz + 1, PAL.crimsonCloth, MAT_MATTE, 0.02);
  grid.set(jx, jy + 2, jz + 1, PAL.crimsonCloth, MAT_MATTE, 0.02);
  grid.fillBox(jx, jy + 4, jz - 1, jx, jy + 5, jz, PAL.stonePale, MAT_MATTE, 0.025);

  // 5. Ema Wish Plaque Rack near Torii Entrance (x = 34, z = 182..194)
  for (const ez of [183, 193]) for (let y = 17; y <= 26; y++) grid.set(34, y, ez, PAL.woodDeep, MAT_MATTE, 0.025);
  for (let z = 184; z <= 192; z++) {
    grid.set(34, 25, z, PAL.woodDark, MAT_MATTE, 0.02);
    grid.set(34, 22, z, PAL.woodDark, MAT_MATTE, 0.02);
    if (z % 2 === 0) {
      const cols = [PAL.woodLight, PAL.sakuraBlush, PAL.creamPaper, PAL.gold];
      grid.set(34, 24, z, PAL.crimsonCloth, MAT_MATTE, 0.01);
      grid.set(34, 23, z, cols[z % 4], MAT_MATTE, 0.02);
      grid.set(34, 21, z, PAL.crimsonCloth, MAT_MATTE, 0.01);
      grid.set(34, 20, z, cols[(z + 2) % 4], MAT_MATTE, 0.02);
    }
  }
  for (let z = 181; z <= 195; z++) for (let dx = -2; dx <= 2; dx++) {
    grid.set(34 + dx, 28 - Math.abs(dx), z, dx === 0 ? PAL.roofLight : PAL.roofDark, MAT_MATTE, 0.025);
  }

  // 6. Clipped Karikomi Azalea Bushes dotting the garden trails
  const shrubs = [
    [40, 198, 4.2], [72, 198, 4.0], [74, 158, 3.8], [38, 160, 4.2],
    [146, 138, 3.6], [186, 136, 4.0], [160, 102, 3.4], [156, 62, 3.8],
    [46, 86, 4.4], [74, 110, 3.6],
  ];
  for (const [sx, sz, r] of shrubs) {
    const sy = getValleyGroundY(sx, sz) + 1;
    grid.fillEllipsoid(sx, sy + 1, sz, r, r * 0.65, r, (x, y, z, d, dx, dy) => {
      const h = voxelHash(x, y, z, 131);
      if (dy > 0.1 && h > 0.8) return h > 0.91 ? PAL.sakuraWhite : PAL.sakuraRose;
      return dy > 0.2 ? PAL.mossLight : PAL.mossDeep;
    }, MAT_MATTE, 0.035, true);
  }
}
