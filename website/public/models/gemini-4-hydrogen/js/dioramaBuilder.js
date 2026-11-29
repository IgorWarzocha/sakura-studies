import * as THREE from 'three';
import {
  VoxelGrid,
  MAT_AIR,
  MAT_OPAQUE,
  MAT_EMISSIVE,
  MAT_WATER,
  MAT_FOAM,
  hash3,
  pickPalette,
} from './voxelEngine.js';

export const GRID_X = 128;
export const GRID_Y = 104;
export const GRID_Z = 128;
const HALF_X = GRID_X * 0.5;
const HALF_Z = GRID_Z * 0.5;

// Curated Modern Voxel Color Palettes
const PAL_BASALT = [0x1c2029, 0x232834, 0x2a303f];
const PAL_STONE_STRATA = [0x393e4b, 0x454b5b, 0x505667];
const PAL_EARTH = [0x574032, 0x654b3a, 0x715542, 0x4c372b];
const PAL_GRASS = [0x569948, 0x62a651, 0x4c8a41, 0x6fb35a, 0x5ca04b];
const PAL_MOSS = [0x4a8945, 0x60a14c, 0x72b456];
const PAL_SAND_BED = [0x8b816e, 0x797162, 0x998e7a, 0x676359];
const PAL_ROCK = [0x6e7682, 0x7e8692, 0x5d6470, 0x8d95a1];
const PAL_ISHIGAKI = [0x636a76, 0x727a87, 0x565d68, 0x7e8693];
const PAL_BARK = [0x4f352b, 0x5f4135, 0x412b23, 0x6d4c3e];
const PAL_SAKURA_TOP = [0xffe3ec, 0xffc6d7, 0xffb3c8, 0xfff3f7, 0xffa6bf];
const PAL_SAKURA_MID = [0xffa4be, 0xff8eab, 0xffbfd1, 0xffcede];
const PAL_SAKURA_DEEP = [0xef6e93, 0xf77fa1, 0xe35c83, 0xff96b3];
const PAL_VERMILION = [0xd93829, 0xc72d20, 0xe34535];
const PAL_ROOF_SLATE = [0x2a3240, 0x333d4e, 0x222834, 0x3b4659];
const PAL_WOOD_DARK = [0x3d2820, 0x4b3228, 0x34211a];
const PAL_WOOD_WARM = [0x926543, 0xa1724e, 0x7e5538];
const PAL_BAMBOO = [0x5b9343, 0x6ca84e, 0x4e8039];
const PAL_BAMBOO_LEAF = [0x74b856, 0x87ca65, 0x61a347];

export function gridToWorld(gx, gy, gz) {
  return new THREE.Vector3(gx - HALF_X + 0.5, gy + 0.5, gz - HALF_Z + 0.5);
}

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function getTerrainHeight(x, z) {
  let h = 19.0;

  // Tea Pavilion plateau (back-left: x <= 46, z <= 46)
  const pavX = 1 - smoothstep(42, 54, x);
  const pavZ = 1 - smoothstep(42, 54, z);
  h += 5.0 * pavX * pavZ;

  // Sakura tree mound (center-back: 54, 48)
  const dSakura = Math.hypot(x - 54, z - 48);
  h += 6.2 * (1 - smoothstep(6, 22, dSakura));

  // Upper spring & pagoda terrace (back-right)
  const sprX = smoothstep(72, 88, x);
  const sprZ = 1 - smoothstep(42, 60, z);
  h += 6.0 * sprX * sprZ;

  // Gentle rolling hill contour
  h += 0.9 * Math.sin(x * 0.085) * Math.cos(z * 0.08);

  // Flatten front-left Torii & Karesansui Zen Garden plaza
  const plaza = 1 - smoothstep(18, 36, Math.hypot(x - 36, z - 94));
  h = h * (1 - plaza * 0.9) + 19.0 * (plaza * 0.9);

  return Math.round(h);
}

function getWaterChannelInfo(x, z) {
  // Upper spring pool around (95, 27)
  const dSpring = Math.hypot((x - 95) / 8.5, (z - 27) / 7.2);
  if (dSpring <= 1.0) {
    return { isWater: true, surfaceY: 23, floorY: 20 };
  }

  // Winding upper stream from z=32 to z=62
  if (z >= 32 && z <= 62) {
    const t = (z - 32) / 30;
    const centerX = 93.5 - 8.5 * Math.sin(t * Math.PI * 0.68);
    const halfW = 4.0 + 0.6 * Math.sin(z * 0.35);
    if (Math.abs(x - centerX) <= halfW) {
      if (z <= 41) return { isWater: true, surfaceY: 22, floorY: 19 };
      if (z <= 57) return { isWater: true, surfaceY: 20, floorY: 17 };
      return { isWater: true, surfaceY: 19, floorY: 16, isCascade: true };
    }
  }

  // Main Koi Pond (organic kidney shape x: 66..117, z: 61..106)
  const dUpper = Math.hypot((x - 86.5) / 18.5, (z - 68.0) / 9.8);
  const dWaist = Math.hypot((x - 80.0) / 10.2, (z - 78.0) / 7.2);
  const dLower = Math.hypot((x - 92.5) / 21.0, (z - 91.5) / 12.5);
  const dOutlet = x >= 100 && z >= 83 && z <= 95 ? 0.62 : 2.0;

  const minD = Math.min(dUpper, dWaist, dLower, dOutlet);
  if (minD <= 1.0) {
    const depth = minD < 0.58 ? 13 : minD < 0.8 ? 14 : 15;
    return { isWater: true, surfaceY: 18, floorY: depth };
  }

  return { isWater: false };
}

function drawBezierBranch(grid, pts, rStart, rEnd, palette, jitter = 0.05) {
  const [p0, p1, p2, p3] = pts;
  const steps = 64;
  let prev = p0;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const u = 1 - t;
    const x = u * u * u * p0.x + 3 * u * u * t * p1.x + 3 * u * t * t * p2.x + t * t * t * p3.x;
    const y = u * u * u * p0.y + 3 * u * u * t * p1.y + 3 * u * t * t * p2.y + t * t * t * p3.y;
    const z = u * u * u * p0.z + 3 * u * u * t * p1.z + 3 * u * t * t * p2.z + t * t * t * p3.z;
    const cur = { x, y, z };
    const r0 = rStart + (rEnd - rStart) * ((i - 1) / steps);
    const r1 = rStart + (rEnd - rStart) * t;
    grid.drawTaperedSegment(
      prev,
      cur,
      r0,
      r1,
      (vx, vy, vz) => pickPalette(palette, vx, vy, vz, 3),
      MAT_OPAQUE,
      jitter
    );
    prev = cur;
  }
}

function addSakuraPuff(grid, cx, cy, cz, rx, ry, rz, seed) {
  const x0 = Math.floor(cx - rx - 1);
  const x1 = Math.ceil(cx + rx + 1);
  const y0 = Math.floor(cy - ry - 1);
  const y1 = Math.ceil(cy + ry + 1);
  const z0 = Math.floor(cz - rz - 1);
  const z1 = Math.ceil(cz + rz + 1);

  for (let y = y0; y <= y1; y++) {
    for (let z = z0; z <= z1; z++) {
      for (let x = x0; x <= x1; x++) {
        const dx = (x - cx) / rx;
        const dy = (y - cy) / ry;
        const dz = (z - cz) / rz;
        const d2 = dx * dx + dy * dy + dz * dz;
        if (d2 <= 1.0) {
          if (d2 > 0.62 && hash3(x + seed * 3, y * 5, z * 7) > 0.56) continue;
          if (grid.getType(x, y, z) !== MAT_AIR) continue;

          let color;
          if (dy > 0.22) {
            color = pickPalette(PAL_SAKURA_TOP, x, y, z, seed);
          } else if (dy < -0.25) {
            color = pickPalette(PAL_SAKURA_DEEP, x, y, z, seed);
          } else {
            color = pickPalette(PAL_SAKURA_MID, x, y, z, seed);
          }
          grid.set(x, y, z, color, MAT_OPAQUE, 0.03);

          // Delicate weeping sakura (shidarezakura) hanging petal strands
          if (dy < -0.3 && d2 > 0.48 && hash3(x * 11, y, z * 13) > 0.90) {
            const drop = 2 + Math.floor(hash3(x, y * 7, z) * 4.5);
            for (let k = 1; k <= drop; k++) {
              if (grid.getType(x, y - k, z) === MAT_AIR) {
                const pal = k === drop ? PAL_SAKURA_TOP : PAL_SAKURA_MID;
                grid.set(x, y - k, z, pickPalette(pal, x, y - k, z, seed), MAT_OPAQUE, 0.03);
              }
            }
          }
        }
      }
    }
  }
}

// Lacy multi-puff blossom spray so the tree looks feathery and organic
function addBlossomSpray(grid, cx, cy, cz, scale, seed) {
  const offsets = [
    [0, 0, 0, 5.2, 2.7, 5.0],
    [-3.6, -0.5, 2.2, 4.0, 2.2, 3.8],
    [3.8, -0.3, -1.8, 4.2, 2.3, 4.0],
    [1.8, 1.2, 3.2, 3.8, 2.1, 3.6],
    [-2.2, 1.0, -3.4, 3.8, 2.1, 3.6],
  ];
  offsets.forEach(([ox, oy, oz, rx, ry, rz], idx) => {
    addSakuraPuff(
      grid,
      cx + ox * scale,
      cy + oy * scale,
      cz + oz * scale,
      rx * scale,
      ry * scale,
      rz * scale,
      seed * 10 + idx
    );
  });
}

function buildStoneLanternKasuga(grid, cx, cz) {
  const base = getTerrainHeight(cx, cz) + 1;
  // Stepped pedestal
  grid.fillBox(cx - 2, base, cz - 2, cx + 2, base + 1, cz + 2, (x, y, z) => pickPalette(PAL_ROCK, x, y, z, 51), MAT_OPAQUE, 0.04);
  grid.fillBox(cx - 1, base + 2, cz - 1, cx + 1, base + 2, cz + 1, 0x848c99, MAT_OPAQUE, 0.03);
  // Post
  grid.fillBox(cx, base + 3, cz, cx, base + 7, cz, 0x8d95a1, MAT_OPAQUE, 0.03);
  // Support platform
  grid.fillBox(cx - 2, base + 8, cz - 2, cx + 2, base + 8, cz + 2, 0x767e8a, MAT_OPAQUE, 0.04);
  // Carved Firebox (hibukuro) with corner stone pillars & glowing inner flame
  for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    grid.fillBox(cx + dx, base + 9, cz + dz, cx + dx, base + 11, cz + dz, 0x6e7682, MAT_OPAQUE);
  }
  grid.fillBox(cx, base + 9, cz, cx, base + 10, cz, 0xffb347, MAT_EMISSIVE);
  // Wide curved roof (kasa)
  grid.fillBox(cx - 3, base + 12, cz - 3, cx + 3, base + 12, cz + 3, 0x767e8a, MAT_OPAQUE, 0.04);
  grid.fillBox(cx - 2, base + 13, cz - 2, cx + 2, base + 13, cz + 2, 0x848c99, MAT_OPAQUE, 0.04);
  grid.fillBox(cx - 1, base + 14, cz - 1, cx + 1, base + 14, cz + 1, 0x9199a6, MAT_OPAQUE);
  // Lotus finial (hoju) & moss touches
  grid.set(cx, base + 15, cz, 0xa2aab6, MAT_OPAQUE);
  grid.set(cx, base + 16, cz, 0xb0b8c4, MAT_OPAQUE);
  grid.set(cx - 2, base + 13, cz + 2, 0x5da14c, MAT_OPAQUE);
  grid.set(cx + 3, base + 12, cz - 2, 0x5da14c, MAT_OPAQUE);
  return base + 10;
}

function buildStoneLanternYukimi(grid, cx, cz) {
  const base = getTerrainHeight(cx, cz) + 1;
  // 4 arched legs
  for (const [dx, dz] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) {
    grid.fillBox(cx + dx, base, cz + dz, cx + dx, base + 1, cz + dz, 0x6e7682, MAT_OPAQUE, 0.03);
  }
  grid.fillBox(cx - 2, base + 2, cz - 2, cx + 2, base + 2, cz + 2, 0x7e8692, MAT_OPAQUE, 0.04);
  // Glowing firebox
  for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    grid.fillBox(cx + dx, base + 3, cz + dz, cx + dx, base + 4, cz + dz, 0x6e7682, MAT_OPAQUE);
  }
  grid.fillBox(cx, base + 3, cz, cx, base + 4, cz, 0xffb347, MAT_EMISSIVE);
  // Broad snow-viewing umbrella cap
  grid.fillBox(cx - 3, base + 5, cz - 3, cx + 3, base + 5, cz + 3, 0x767e8a, MAT_OPAQUE, 0.04);
  grid.fillBox(cx - 2, base + 6, cz - 2, cx + 2, base + 6, cz + 2, 0x848c99, MAT_OPAQUE, 0.04);
  grid.set(cx, base + 7, cz, 0x9aa2ae, MAT_OPAQUE);
  grid.set(cx - 2, base + 6, cz + 1, 0xffb3c6, MAT_OPAQUE);
  grid.set(cx + 2, base + 5, cz - 3, 0x5da14c, MAT_OPAQUE);
  return base + 4;
}

export function buildDiorama() {
  const grid = new VoxelGrid(GRID_X, GRID_Y, GRID_Z);
  const MIN_X = 10, MAX_X = 117;
  const MIN_Z = 10, MAX_Z = 117;

  // =========================================================
  // 1. CUTAWAY FLOATING ISLAND TERRAIN & STRATA + WATER BASIN
  // =========================================================
  for (let z = MIN_Z; z <= MAX_Z; z++) {
    for (let x = MIN_X; x <= MAX_X; x++) {
      const dxEdge = Math.min(x - MIN_X, MAX_X - x);
      const dzEdge = Math.min(z - MIN_Z, MAX_Z - z);
      if (dxEdge + dzEdge < 5) continue;

      const waterInfo = getWaterChannelInfo(x, z);
      const topH = waterInfo.isWater ? waterInfo.floorY : getTerrainHeight(x, z);

      // Sculpted rocky tapering underbelly
      const distCenter = Math.hypot((x - 63.5) / 52, (z - 63.5) / 52);
      const jag = Math.round(Math.sin(x * 0.35) * Math.cos(z * 0.35) * 1.4);
      const baseBottom = Math.max(2, Math.round(3 + distCenter * 5.5 + jag));

      for (let y = baseBottom; y <= topH; y++) {
        let color;
        if (y <= 6) {
          color = pickPalette(PAL_BASALT, x, y, z, 1);
        } else if (y <= 11) {
          color = pickPalette(PAL_STONE_STRATA, x, y, z, 2);
        } else if (y < topH) {
          const strataWave = Math.sin(x * 0.18 + z * 0.14) * 1.1;
          if (y + strataWave < 14.5) {
            color = pickPalette(PAL_STONE_STRATA, x, y, z, 5);
          } else {
            color = pickPalette(PAL_EARTH, x, y, z, 4);
          }
        } else {
          if (waterInfo.isWater) {
            color = pickPalette(PAL_SAND_BED, x, y, z, 7);
          } else {
            const nearWater =
              getWaterChannelInfo(x + 1, z).isWater ||
              getWaterChannelInfo(x - 1, z).isWater ||
              getWaterChannelInfo(x, z + 1).isWater ||
              getWaterChannelInfo(x, z - 1).isWater;
            if (nearWater && hash3(x, y, z) > 0.32) {
              color = pickPalette(PAL_ROCK, x, y, z, 8);
            } else {
              color = pickPalette(PAL_GRASS, x, y, z, 6);
            }
          }
        }
        grid.set(x, y, z, color, MAT_OPAQUE, 0.04);
      }

      // Fill translucent water column
      if (waterInfo.isWater) {
        for (let y = waterInfo.floorY + 1; y <= waterInfo.surfaceY; y++) {
          const isTop = y === waterInfo.surfaceY;
          if (waterInfo.isCascade && isTop) {
            grid.set(x, y, z, 0xe8f7ff, MAT_FOAM, 0.02);
          } else {
            const waterCol = isTop ? 0x42afd1 : 0x26799c;
            grid.set(x, y, z, waterCol, MAT_WATER, 0.02);
          }
        }
      }

      // Moss & root curtains draped down the cutaway cliff edges
      const onRim = x === MIN_X || x === MAX_X || z === MIN_Z || z === MAX_Z;
      if (onRim && !waterInfo.isWater && hash3(x * 13, 0, z * 19) > 0.72) {
        const hangLen = 1 + Math.floor(hash3(x, 7, z) * 4.5);
        for (let k = 1; k <= hangLen; k++) {
          grid.set(x, topH - k, z, pickPalette(PAL_MOSS, x, topH - k, z, 9), MAT_OPAQUE, 0.04);
        }
      }
    }
  }

  // =========================================================
  // 2. CUTAWAY CLIFF WATERFALL (x=117..119, z=83..94)
  // =========================================================
  for (let z = 83; z <= 94; z++) {
    grid.set(117, 18, z, 0x52bce0, MAT_WATER);
    if (z === 83 || z === 94 || hash3(117, 18, z) > 0.48) {
      grid.set(117, 18, z, 0xf0faff, MAT_FOAM, 0.02);
    }
    for (let y = 2; y <= 18; y++) {
      const foamChance = y <= 5 ? 0.85 : y >= 16 ? 0.65 : 0.45;
      if (hash3(118, y, z) < foamChance) {
        grid.set(118, y, z, pickPalette([0xf0faff, 0xd8f1ff, 0xc0e8ff], 118, y, z), MAT_FOAM, 0.02);
      } else {
        grid.set(118, y, z, 0x58bfe3, MAT_WATER);
      }
      if (y <= 4 && hash3(119, y, z) > 0.35) {
        grid.set(119, y, z, 0xe8f8ff, MAT_FOAM, 0.02);
      }
    }
    // Frothy base mist cloud
    if (z >= 82 && z <= 95) {
      grid.fillEllipsoid(120, 3, z, 1.8, 1.5, 1.4, 0xedf9ff, MAT_FOAM, 0.85, 0.02);
    }
  }

  // =========================================================
  // 3. POND BOULDERS, LILY PADS & SCULPTED LOTUS BLOSSOMS
  // =========================================================
  const pondRocks = [
    [68, 18, 63, 3.2], [74, 18, 60, 2.5], [99, 19, 60, 3.4],
    [106, 19, 72, 3.0], [108, 18, 80, 2.4], [69, 18, 88, 3.1],
    [77, 18, 100, 3.4], [93, 24, 24, 3.0], [102, 24, 29, 3.5],
    [87, 24, 26, 2.8], [80, 21, 53, 2.5], [90, 21, 53, 2.3],
  ];
  for (const [rx, ry, rz, rad] of pondRocks) {
    grid.fillEllipsoid(rx, ry, rz, rad, rad * 0.72, rad, (x, y, z) => pickPalette(PAL_ROCK, x, y, z, 12), MAT_OPAQUE, 1.0, 0.05);
    grid.fillEllipsoid(rx, ry + rad * 0.55, rz, rad * 0.6, 0.9, rad * 0.6, (x, y, z) => pickPalette(PAL_MOSS, x, y, z, 14), MAT_OPAQUE, 0.75, 0.04);
  }

  const lilyPads = [
    [90, 66], [94, 65], [75, 88], [79, 92], [101, 82], [104, 86], [86, 98],
  ];
  for (const [lx, lz] of lilyPads) {
    for (let dz = -2; dz <= 2; dz++) {
      for (let dx = -2; dx <= 2; dx++) {
        if (dx * dx + dz * dz <= 4 && !(dx === 2 && dz === 0)) {
          grid.set(lx + dx, 18, lz + dz, pickPalette([0x4da852, 0x5eb85d, 0x6ac768], lx + dx, 18, lz + dz), MAT_OPAQUE, 0.03);
        }
      }
    }
  }
  // Sculpted 3D voxel lotus flowers
  for (const [fx, fz] of [[94, 65], [79, 92], [101, 82]]) {
    grid.set(fx, 19, fz, 0xff7aa2, MAT_OPAQUE);
    grid.set(fx + 1, 19, fz, 0xffb3c6, MAT_OPAQUE);
    grid.set(fx - 1, 19, fz, 0xffb3c6, MAT_OPAQUE);
    grid.set(fx, 19, fz + 1, 0xffb3c6, MAT_OPAQUE);
    grid.set(fx, 19, fz - 1, 0xffb3c6, MAT_OPAQUE);
    grid.set(fx, 20, fz, 0xffe0ea, MAT_OPAQUE);
  }

  // =========================================================
  // 4. ISHIGAKI RETAINING WALL & STEPPING-STONE PATHWAY
  // =========================================================
  // Dry-stone retaining edge along Pavilion plateau
  for (let x = 14; x <= 46; x++) {
    for (let y = 20; y <= 24; y++) {
      if (x < 25 || x > 33) {
        grid.set(x, y, 45, pickPalette(PAL_ISHIGAKI, x, y, 45, 19), MAT_OPAQUE, 0.04);
      }
    }
  }
  for (let z = 14; z <= 45; z++) {
    for (let y = 20; y <= 24; y++) {
      grid.set(46, y, z, pickPalette(PAL_ISHIGAKI, 46, y, z, 19), MAT_OPAQUE, 0.04);
    }
  }

  const pathPoints = [
    [22, 102], [28, 98], [34, 94], [39, 90], [40, 86], // Approach & under Torii
    [44, 82], [50, 79], [56, 77], [62, 77], // Toward Taiko Bridge
    // Far bank of bridge
    [97, 78], [103, 75], [107, 70], [108, 63],
    // Branch toward Tea Pavilion stairs
    [45, 74], [41, 68], [37, 61], [34, 54], [30, 48],
  ];
  for (const [px, pz] of pathPoints) {
    const py = getTerrainHeight(px, pz);
    for (let dz = -2; dz <= 2; dz++) {
      for (let dx = -2; dx <= 2; dx++) {
        if (dx * dx + dz * dz <= 3) {
          grid.set(px + dx, py, pz + dz, pickPalette([0x838b97, 0x747c88, 0x9199a6], px + dx, py, pz + dz), MAT_OPAQUE, 0.04);
        }
      }
    }
  }

  // =========================================================
  // 5. KARESANSUI ZEN ROCK GARDEN (x: 13..31, z: 95..113)
  // =========================================================
  const zenY = 19;
  for (let z = 95; z <= 113; z++) {
    for (let x = 13; x <= 31; x++) {
      const onBorder = x === 13 || x === 31 || z === 95 || z === 113;
      if (onBorder) {
        grid.set(x, zenY + 1, z, 0x4d342a, MAT_OPAQUE, 0.03);
      } else {
        // Raked concentric gravel ripple pattern around center (22, 104)
        const d1 = Math.hypot(x - 20, z - 102);
        const d2 = Math.hypot(x - 26, z - 107);
        const ring = Math.min(d1, d2);
        const ridge = Math.round(ring) % 2 === 0;
        const sandCol = ridge ? 0xebe4d8 : 0xd6cdbe;
        grid.set(x, zenY, z, sandCol, MAT_OPAQUE, 0.015);
      }
    }
  }
  // Sculpted Zen Rocks ringed with moss
  grid.fillEllipsoid(20, zenY + 2, 102, 2.2, 2.6, 2.0, (x, y, z) => pickPalette(PAL_ROCK, x, y, z, 60), MAT_OPAQUE, 1.0, 0.04);
  grid.fillEllipsoid(26, zenY + 1, 107, 1.8, 1.6, 1.8, (x, y, z) => pickPalette(PAL_ROCK, x, y, z, 61), MAT_OPAQUE, 1.0, 0.04);
  grid.set(18, zenY + 1, 103, 0x5ca14c, MAT_OPAQUE);
  grid.set(22, zenY + 1, 101, 0x5ca14c, MAT_OPAQUE);
  grid.set(25, zenY + 1, 108, 0x5ca14c, MAT_OPAQUE);

  // =========================================================
  // 6. MAJESTIC VERMILION TORII GATE (x: 24..56, z: 86..89)
  // =========================================================
  const toriiY = 20;
  // Sculpted kamebara stone bases (5x5 octagonal plinths)
  for (const cx of [32, 48]) {
    grid.fillBox(cx - 2, toriiY, 85, cx + 2, toriiY + 1, 89, 0x2a2f3a, MAT_OPAQUE, 0.03);
    grid.fillBox(cx - 1, toriiY + 2, 86, cx + 1, toriiY + 2, 88, 0x353b48, MAT_OPAQUE, 0.03);
    // Chamfered 3x3 cylindrical vermilion pillars
    for (let y = toriiY + 3; y <= toriiY + 25; y++) {
      for (let dz = -1; dz <= 1; dz++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (Math.abs(dx) === 1 && Math.abs(dz) === 1) continue;
          grid.set(cx + dx, y, 87 + dz, pickPalette(PAL_VERMILION, cx + dx, y, 87 + dz), MAT_OPAQUE, 0.03);
        }
      }
    }
  }
  // Nuki lower tie-beam + dark kusabi wedges
  grid.fillBox(26, toriiY + 20, 86, 54, toriiY + 21, 88, 0xd93829, MAT_OPAQUE, 0.03);
  grid.fillBox(30, toriiY + 22, 86, 34, toriiY + 22, 88, 0x242833, MAT_OPAQUE);
  grid.fillBox(46, toriiY + 22, 86, 50, toriiY + 22, 88, 0x242833, MAT_OPAQUE);

  // Gakuzuka framed black-and-gold tablet
  grid.fillBox(38, toriiY + 22, 86, 42, toriiY + 25, 88, 0x212530, MAT_OPAQUE, 0.02);
  grid.fillBox(39, toriiY + 23, 86, 41, toriiY + 24, 88, 0xf5c542, MAT_OPAQUE);

  // Curved Shimaki & Kasagi sweeping top lintel (5-step grace curve)
  for (let x = 23; x <= 57; x++) {
    const dist = Math.abs(x - 40);
    const lift = dist > 14 ? 4 : dist > 11 ? 3 : dist > 8 ? 2 : dist > 4 ? 1 : 0;
    const baseLintelY = toriiY + 25 + Math.floor(lift * 0.65);
    if (x >= 25 && x <= 55) {
      grid.fillBox(x, baseLintelY, 86, x, baseLintelY + 1, 88, 0xe03e2f, MAT_OPAQUE, 0.03);
    }
    grid.fillBox(x, baseLintelY + 2, 85, x, baseLintelY + 3, 89, 0x222733, MAT_OPAQUE, 0.03);
  }

  // =========================================================
  // 7. ARCHED TAIKO-BASHI BRIDGE (x: 66..94, z: 74..82)
  // =========================================================
  for (let bx = 66; bx <= 94; bx++) {
    const norm = (bx - 80) / 14;
    const archY = Math.round(19 + 7.5 * (1 - norm * norm));
    // Cedar deck planks & tread cleats
    const plankPalette = bx % 2 === 0 ? PAL_WOOD_WARM : [0x7d5437, 0x875c3d];
    grid.fillBox(bx, archY, 75, bx, archY, 81, (x, y, z) => pickPalette(plankPalette, x, y, z, 21), MAT_OPAQUE, 0.03);
    // Vermilion structural arch ribs
    grid.fillBox(bx, archY - 1, 74, bx, archY + 1, 74, 0xc92e21, MAT_OPAQUE, 0.03);
    grid.fillBox(bx, archY - 1, 82, bx, archY + 1, 82, 0xc92e21, MAT_OPAQUE, 0.03);
    // Curved handrail
    grid.set(bx, archY + 4, 74, 0xe03e2f, MAT_OPAQUE, 0.03);
    grid.set(bx, archY + 4, 82, 0xe03e2f, MAT_OPAQUE, 0.03);

    // Baluster posts & golden giboshi onion finials
    if ((bx - 66) % 7 === 0) {
      for (const bz of [74, 82]) {
        grid.fillBox(bx, archY + 1, bz, bx, archY + 4, bz, 0xd93829, MAT_OPAQUE);
        grid.set(bx, archY + 5, bz, 0xf5c542, MAT_OPAQUE);
        grid.set(bx, archY + 6, bz, 0xffe07d, MAT_OPAQUE);
      }
    } else if ((bx - 66) % 3 === 0) {
      grid.fillBox(bx, archY + 2, 74, bx, archY + 3, 74, 0xc72d20, MAT_OPAQUE);
      grid.fillBox(bx, archY + 2, 82, bx, archY + 3, 82, 0xc72d20, MAT_OPAQUE);
    }

    if (bx === 68 || bx === 92) {
      grid.fillBox(bx, 14, 75, bx, archY - 1, 75, 0x4c3329, MAT_OPAQUE, 0.04);
      grid.fillBox(bx, 14, 81, bx, archY - 1, 81, 0x4c3329, MAT_OPAQUE, 0.04);
    }
  }

  // =========================================================
  // 8. TEA PAVILION / SHRINE (x: 16..42, z: 16..42, plateau y=24)
  // =========================================================
  // Stone plinth & wide granite entrance stairs
  grid.fillBox(17, 22, 17, 41, 24, 41, (x, y, z) => pickPalette(PAL_ISHIGAKI, x, y, z, 30), MAT_OPAQUE, 0.04);
  for (let s = 0; s < 5; s++) {
    grid.fillBox(25, 20 + s, 46 - s, 33, 20 + s, 46 - s, 0x868e9b, MAT_OPAQUE, 0.03);
  }
  // Wooden engawa veranda deck
  grid.fillBox(18, 25, 18, 40, 25, 40, (x, y, z) => pickPalette(PAL_WOOD_WARM, x, y, z, 31), MAT_OPAQUE, 0.04);
  // Crimson tatami carpet inside
  grid.fillBox(22, 25, 22, 36, 25, 36, 0xb8332a, MAT_OPAQUE, 0.03);
  // Veranda railings
  for (const [rx, rz] of [
    [18, 40], [24, 40], [34, 40], [40, 40],
    [18, 29], [18, 18], [40, 29], [40, 18],
  ]) {
    grid.fillBox(rx, 26, rz, rx, 27, rz, 0x4c3329, MAT_OPAQUE);
    grid.set(rx, 28, rz, 0xd93829, MAT_OPAQUE);
  }
  grid.fillBox(18, 28, 40, 24, 28, 40, 0x7d5437, MAT_OPAQUE);
  grid.fillBox(34, 28, 40, 40, 28, 40, 0x7d5437, MAT_OPAQUE);

  // Intricate Kumiko Shoji Screen Walls (x: 21..37, z: 21..37, y: 26..34)
  const wX0 = 21, wX1 = 37, wZ0 = 21, wZ1 = 37;
  for (let y = 26; y <= 34; y++) {
    for (let z = wZ0; z <= wZ1; z++) {
      for (let x = wX0; x <= wX1; x++) {
        const onPerim = x === wX0 || x === wX1 || z === wZ0 || z === wZ1;
        if (!onPerim) continue;
        // Open welcoming front doorway (z=37, x=27..31, y<=32)
        if (z === wZ1 && x >= 27 && x <= 31 && y <= 32) continue;

        const isCorner = (x === wX0 || x === wX1) && (z === wZ0 || z === wZ1);
        const isMainTimber = isCorner || y === 26 || y === 34 || x === 29 || z === 29;
        if (isMainTimber) {
          grid.set(x, y, z, pickPalette(PAL_WOOD_DARK, x, y, z), MAT_OPAQUE, 0.03);
        } else {
          // Fine kumiko lattice bars over warm glowing shoji washi paper
          const isKumiko = y === 29 || y === 32 || (x - wX0) % 3 === 0 && (z === wZ0 || z === wZ1) || (z - wZ0) % 3 === 0 && (x === wX0 || x === wX1);
          if (isKumiko) {
            grid.set(x, y, z, 0x5c3e31, MAT_OPAQUE);
          } else {
            grid.set(x, y, z, 0xffe4ad, MAT_EMISSIVE);
          }
        }
      }
    }
  }
  // Low tea table, matcha cup & glowing kamidana altar inside pavilion
  grid.fillBox(28, 26, 28, 30, 26, 30, 0x261a16, MAT_OPAQUE);
  grid.set(29, 27, 29, 0x6ca84e, MAT_OPAQUE); // matcha bowl
  grid.fillBox(28, 26, 24, 30, 27, 25, 0x402a22, MAT_OPAQUE);
  grid.fillBox(29, 28, 24, 29, 29, 24, 0xffbd59, MAT_EMISSIVE);

  // Projecting wooden rafters (taruki) under roof eaves
  for (let i = 16; i <= 42; i += 3) {
    grid.fillBox(i, 35, 16, i, 35, 42, 0x52372c, MAT_OPAQUE);
    grid.fillBox(16, 35, i, 42, 35, i, 0x52372c, MAT_OPAQUE);
  }

  // Curved Irimoya Kawara Slate Roof (y=36..47)
  for (let layer = 0; layer <= 10; layer++) {
    const ry = 36 + layer;
    const rx0 = 14 + Math.floor(layer * 1.35);
    const rx1 = 44 - Math.floor(layer * 1.35);
    const rz0 = 15 + Math.floor(layer * 0.72);
    const rz1 = 43 - Math.floor(layer * 0.72);
    if (rx0 > rx1) break;

    for (let z = rz0; z <= rz1; z++) {
      for (let x = rx0; x <= rx1; x++) {
        const isEdge = x === rx0 || x === rx1 || z === rz0 || z === rz1;
        const isRidgeTile = (x - rx0) % 2 === 0;
        if (layer === 0 || isEdge) {
          const col = isRidgeTile ? pickPalette(PAL_ROOF_SLATE, x, ry, z, 33) : 0x242b38;
          grid.set(x, ry, z, col, MAT_OPAQUE, 0.03);
        } else if ((z === rz0 + 1 || z === rz1 - 1) && layer >= 3) {
          grid.set(x, ry, z, 0xf0ebe1, MAT_OPAQUE, 0.02); // white plaster gable
        } else {
          grid.set(x, ry, z, pickPalette(PAL_ROOF_SLATE, x, ry, z, 33), MAT_OPAQUE, 0.03);
        }
      }
    }
  }
  // Upturned corner eaves
  for (const [cx, cz] of [[14, 15], [44, 15], [14, 43], [44, 43]]) {
    grid.fillBox(cx, 37, cz, cx, 38, cz, 0x3b4659, MAT_OPAQUE);
    const dx = cx < 29 ? -1 : 1;
    const dz = cz < 29 ? -1 : 1;
    grid.set(cx + dx, 38, cz + dz, 0x465266, MAT_OPAQUE);
    grid.set(cx + dx, 39, cz + dz, 0x526075, MAT_OPAQUE);
  }
  // Top ridge beam & golden onigawara ornaments
  grid.fillBox(28, 46, 21, 30, 47, 37, 0x222834, MAT_OPAQUE);
  grid.fillBox(29, 48, 20, 29, 48, 38, 0x353f52, MAT_OPAQUE);
  grid.fillBox(29, 49, 20, 29, 50, 20, 0xf5c542, MAT_OPAQUE);
  grid.fillBox(29, 49, 38, 29, 50, 38, 0xf5c542, MAT_OPAQUE);

  // =========================================================
  // 9. STONE LANTERNS, PAGODA, KITSUNE, EMA STAND & BAMBOO
  // =========================================================
  const kasugaFlameY = buildStoneLanternKasuga(grid, 56, 78);
  const yukimiFlameY = buildStoneLanternYukimi(grid, 96, 60);

  // 3-Tier Stone Pagoda (Sanju-no-to) at (102, 42)
  const pgBase = getTerrainHeight(102, 42) + 1;
  grid.fillBox(99, pgBase, 39, 105, pgBase + 1, 45, 0x6e7682, MAT_OPAQUE, 0.04);
  grid.fillBox(100, pgBase + 2, 40, 104, pgBase + 2, 44, 0x7e8692, MAT_OPAQUE, 0.03);
  // Tier 1
  grid.fillBox(100, pgBase + 3, 40, 104, pgBase + 6, 44, 0x848c99, MAT_OPAQUE, 0.03);
  grid.fillBox(99, pgBase + 7, 39, 105, pgBase + 7, 45, 0x747c88, MAT_OPAQUE, 0.04);
  grid.fillBox(100, pgBase + 8, 40, 104, pgBase + 8, 44, 0x848c99, MAT_OPAQUE, 0.03);
  // Tier 2
  grid.fillBox(101, pgBase + 9, 41, 103, pgBase + 11, 43, 0x848c99, MAT_OPAQUE, 0.03);
  grid.fillBox(99, pgBase + 12, 39, 105, pgBase + 12, 45, 0x747c88, MAT_OPAQUE, 0.04);
  grid.fillBox(100, pgBase + 13, 40, 104, pgBase + 13, 44, 0x848c99, MAT_OPAQUE, 0.03);
  // Tier 3 (open lantern chamber with glowing flame)
  for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    grid.fillBox(102 + dx, pgBase + 14, 42 + dz, 102 + dx, pgBase + 15, 42 + dz, 0x848c99, MAT_OPAQUE);
  }
  grid.fillBox(102, pgBase + 14, 42, 102, pgBase + 15, 42, 0xffb347, MAT_EMISSIVE);
  grid.fillBox(100, pgBase + 16, 40, 104, pgBase + 16, 44, 0x747c88, MAT_OPAQUE, 0.04);
  grid.fillBox(101, pgBase + 17, 41, 103, pgBase + 17, 43, 0x8d95a1, MAT_OPAQUE);
  // Bronze/gold Sorin ringed spire
  for (let sy = 18; sy <= 23; sy++) {
    grid.set(102, pgBase + sy, 42, sy % 2 === 0 ? 0xf5c542 : 0xc99c3c, MAT_OPAQUE);
  }
  grid.set(99, pgBase + 7, 45, 0x5da14c, MAT_OPAQUE);
  grid.set(105, pgBase + 12, 39, 0x5da14c, MAT_OPAQUE);

  // Sculpted Inari Kitsune Guardian Fox Statue (x=21, z=81)
  const foxY = getTerrainHeight(21, 81) + 1;
  grid.fillBox(19, foxY, 79, 23, foxY + 1, 83, 0x6e7682, MAT_OPAQUE, 0.04);
  grid.fillBox(20, foxY + 2, 80, 22, foxY + 2, 82, 0x7e8692, MAT_OPAQUE);
  // Seated body & front paws
  grid.fillBox(20, foxY + 3, 80, 22, foxY + 6, 82, 0xe8eaef, MAT_OPAQUE, 0.02);
  grid.set(20, foxY + 3, 83, 0xf2f4f8, MAT_OPAQUE);
  grid.set(22, foxY + 3, 83, 0xf2f4f8, MAT_OPAQUE);
  // Red yodarekake bib
  grid.fillBox(20, foxY + 5, 82, 22, foxY + 6, 82, 0xd93829, MAT_OPAQUE);
  grid.set(21, foxY + 4, 82, 0xd93829, MAT_OPAQUE);
  // Head, snout, dark eyes & pointed ears
  grid.fillBox(20, foxY + 7, 80, 22, foxY + 8, 82, 0xf4f6fa, MAT_OPAQUE);
  grid.set(21, foxY + 7, 83, 0xf4f6fa, MAT_OPAQUE);
  grid.set(21, foxY + 7, 84, 0x222630, MAT_OPAQUE); // nose tip
  grid.set(20, foxY + 8, 82, 0x222630, MAT_OPAQUE); // eye
  grid.set(22, foxY + 8, 82, 0x222630, MAT_OPAQUE); // eye
  grid.fillBox(20, foxY + 9, 80, 20, foxY + 10, 80, 0xe8eaef, MAT_OPAQUE); // ear
  grid.fillBox(22, foxY + 9, 80, 22, foxY + 10, 80, 0xe8eaef, MAT_OPAQUE); // ear
  // Fluffy upturned tail
  grid.fillBox(21, foxY + 4, 79, 21, foxY + 7, 79, 0xf4f6fa, MAT_OPAQUE);
  grid.set(21, foxY + 8, 79, 0xffffff, MAT_OPAQUE);

  // Ema Prayer Plaque Stand (x: 52..57, z: 95)
  const emaY = getTerrainHeight(54, 95) + 1;
  grid.fillBox(52, emaY, 95, 52, emaY + 6, 95, 0x5c3e31, MAT_OPAQUE);
  grid.fillBox(57, emaY, 95, 57, emaY + 6, 95, 0x5c3e31, MAT_OPAQUE);
  grid.fillBox(51, emaY + 7, 94, 58, emaY + 7, 96, 0x36231c, MAT_OPAQUE);
  grid.fillBox(52, emaY + 8, 95, 57, emaY + 8, 95, 0x4c3329, MAT_OPAQUE);
  grid.fillBox(53, emaY + 5, 95, 56, emaY + 5, 95, 0x7d5437, MAT_OPAQUE);
  grid.fillBox(53, emaY + 3, 95, 56, emaY + 3, 95, 0x7d5437, MAT_OPAQUE);
  const emaCols = [0xe8c888, 0xffb3c6, 0xf4c95d, 0x93c5fd, 0xf4a261, 0xffe4ec];
  for (let ex = 53; ex <= 56; ex++) {
    grid.set(ex, emaY + 4, 95, emaCols[(ex * 3) % emaCols.length], MAT_OPAQUE);
    grid.set(ex, emaY + 2, 95, emaCols[(ex * 5 + 1) % emaCols.length], MAT_OPAQUE);
  }

  // Slender Bamboo Grove (x: 13..24, z: 50..74)
  const bambooStalks = [
    [13, 52, 34], [17, 54, 40], [15, 58, 30], [19, 60, 38],
    [14, 63, 32], [18, 66, 28], [22, 56, 35], [22, 64, 26],
    [15, 70, 29], [20, 72, 31], [13, 66, 25], [24, 61, 33],
  ];
  for (const [bx, bz, height] of bambooStalks) {
    const by = getTerrainHeight(bx, bz) + 1;
    for (let k = 0; k < height; k++) {
      const col = k % 5 === 0 ? 0x38642d : pickPalette(PAL_BAMBOO, bx, by + k, bz);
      grid.set(bx, by + k, bz, col, MAT_OPAQUE, 0.03);
      if (k > height * 0.58 && k % 4 === 2) {
        for (let dz = -2; dz <= 2; dz++) {
          for (let dx = -2; dx <= 2; dx++) {
            const d = Math.abs(dx) + Math.abs(dz);
            if (d > 0 && d <= 2 && hash3(bx + dx, by + k, bz + dz) > 0.48) {
              grid.set(bx + dx, by + k, bz + dz, pickPalette(PAL_BAMBOO_LEAF, bx + dx, by + k, bz + dz), MAT_OPAQUE, 0.03);
            }
          }
        }
      }
    }
  }

  // Tsukubai Stone Water Basin (x=31, z=65) + base for animated Shishi-odoshi
  const tsBase = getTerrainHeight(31, 65) + 1;
  grid.fillBox(29, tsBase, 63, 33, tsBase + 2, 67, 0x6e7682, MAT_OPAQUE, 0.04);
  grid.fillBox(30, tsBase + 2, 64, 32, tsBase + 2, 66, 0x4fb9db, MAT_WATER);
  // Bamboo support posts for rocker
  grid.fillBox(28, tsBase, 64, 28, tsBase + 4, 64, 0x5b9343, MAT_OPAQUE);
  grid.fillBox(28, tsBase, 66, 28, tsBase + 4, 66, 0x5b9343, MAT_OPAQUE);

  // =========================================================
  // 10. HERO ANCIENT SAKURA TREE (base at 54, 48)
  // =========================================================
  const trunkBaseY = getTerrainHeight(54, 48);

  // 6 Sinuous Buttress Roots gripping the mossy hillock
  const rootTargets = [
    [45, 54], [62, 55], [46, 40], [63, 41], [54, 58], [52, 38],
  ];
  for (const [rx, rz] of rootTargets) {
    const ry = getTerrainHeight(rx, rz);
    drawBezierBranch(
      grid,
      [
        { x: 54, y: trunkBaseY + 4, z: 48 },
        { x: (54 + rx) * 0.5, y: trunkBaseY + 2, z: (48 + rz) * 0.5 },
        { x: rx + (54 - rx) * 0.25, y: ry + 1, z: rz + (48 - rz) * 0.25 },
        { x: rx, y: ry - 1, z: rz },
      ],
      2.2,
      0.8,
      PAL_BARK,
      0.05
    );
  }

  // Main gnarled trunk
  drawBezierBranch(
    grid,
    [
      { x: 54, y: trunkBaseY, z: 48 },
      { x: 51.5, y: trunkBaseY + 8, z: 50.5 },
      { x: 56.5, y: trunkBaseY + 16, z: 52 },
      { x: 55, y: trunkBaseY + 22, z: 49.5 },
    ],
    4.3,
    2.5,
    PAL_BARK,
    0.05
  );

  // Sacred Shimenawa braided rope & crisp white zig-zag Shide paper
  const shimeY = trunkBaseY + 9;
  for (let a = 0; a < 28; a++) {
    const ang = (a / 28) * Math.PI * 2;
    const sx = Math.round(53.2 + Math.cos(ang) * 4.0);
    const sz = Math.round(50.2 + Math.sin(ang) * 4.0);
    grid.fillBox(sx, shimeY, sz, sx, shimeY + 1, sz, a % 2 === 0 ? 0xd9b978 : 0xb89352, MAT_OPAQUE);
    if (a % 6 === 0) {
      grid.set(sx, shimeY - 1, sz, 0xf8fafc, MAT_OPAQUE);
      grid.set(sx, shimeY - 2, sz, 0xe2e8f0, MAT_OPAQUE);
      grid.set(sx, shimeY - 3, sz, 0xf8fafc, MAT_OPAQUE);
    }
  }

  // 7 Sweeping Boughs + Sub-branches
  const boughs = [
    // 1. High Central Crown
    [
      { x: 55, y: trunkBaseY + 21, z: 49.5 },
      { x: 52, y: trunkBaseY + 31, z: 47 },
      { x: 56, y: trunkBaseY + 41, z: 49 },
      { x: 58, y: trunkBaseY + 49, z: 51 },
    ],
    // 2. Hero Overhang over Koi Pond & Taiko Bridge
    [
      { x: 55.5, y: trunkBaseY + 19, z: 51 },
      { x: 67, y: trunkBaseY + 24, z: 58 },
      { x: 78, y: trunkBaseY + 29, z: 66 },
      { x: 88, y: trunkBaseY + 32, z: 73 },
    ],
    // 3. Branch arching toward Torii Gate
    [
      { x: 54, y: trunkBaseY + 18, z: 50 },
      { x: 46, y: trunkBaseY + 23, z: 59 },
      { x: 39, y: trunkBaseY + 28, z: 67 },
      { x: 34, y: trunkBaseY + 31, z: 74 },
    ],
    // 4. Branch sheltering Tea Pavilion
    [
      { x: 54, y: trunkBaseY + 20, z: 48 },
      { x: 46, y: trunkBaseY + 27, z: 40 },
      { x: 40, y: trunkBaseY + 33, z: 35 },
      { x: 35, y: trunkBaseY + 36, z: 31 },
    ],
    // 5. Back-Right balance bough toward Pagoda
    [
      { x: 55.5, y: trunkBaseY + 20, z: 48.5 },
      { x: 65, y: trunkBaseY + 26, z: 41 },
      { x: 74, y: trunkBaseY + 32, z: 34 },
      { x: 80, y: trunkBaseY + 35, z: 30 },
    ],
    // 6. Mid-Crown Left Sub-bough
    [
      { x: 54, y: trunkBaseY + 33, z: 48 },
      { x: 47, y: trunkBaseY + 40, z: 50 },
      { x: 42, y: trunkBaseY + 45, z: 53 },
      { x: 38, y: trunkBaseY + 48, z: 55 },
    ],
    // 7. Mid-Crown Right Sub-bough
    [
      { x: 56, y: trunkBaseY + 34, z: 49 },
      { x: 63, y: trunkBaseY + 40, z: 48 },
      { x: 70, y: trunkBaseY + 44, z: 49 },
      { x: 75, y: trunkBaseY + 46, z: 52 },
    ],
  ];
  for (const pts of boughs) {
    drawBezierBranch(grid, pts, 2.2, 0.85, PAL_BARK, 0.05);
  }

  // Lacy Multi-Spray Blossom Canopy
  const sprays = [
    [58, 76, 51, 1.35, 1],
    [51, 79, 47, 1.20, 2],
    [65, 74, 53, 1.15, 3],
    [40, 73, 55, 1.15, 4],
    [74, 71, 52, 1.12, 5],
    [56, 68, 56, 1.15, 6],
    [52, 68, 43, 1.12, 7],
    // Pond overhang sprays
    [76, 57, 65, 1.15, 8],
    [87, 58, 73, 1.25, 9],
    [94, 55, 77, 0.95, 10],
    // Torii overhang sprays
    [43, 56, 63, 1.10, 11],
    [34, 57, 73, 1.15, 12],
    // Pavilion overhang sprays
    [44, 60, 38, 1.05, 13],
    [35, 61, 31, 1.10, 14],
    // Pagoda-side sprays
    [71, 60, 36, 1.10, 15],
    [80, 61, 30, 1.05, 16],
  ];
  for (const [cx, cy, cz, sc, seed] of sprays) {
    addBlossomSpray(grid, cx, cy, cz, sc, seed);
  }

  // =========================================================
  // 11. SHRUBS, AZALEAS & FALLEN PETALS
  // =========================================================
  const shrubs = [
    [25, 90, 3.2], [60, 90, 3.0], [104, 55, 3.4], [102, 47, 3.0],
    [49, 34, 3.0], [72, 34, 3.2], [22, 47, 2.8],
  ];
  for (const [sx, sz, rad] of shrubs) {
    const sy = getTerrainHeight(sx, sz) + 1;
    grid.fillEllipsoid(sx, sy, sz, rad, rad * 0.72, rad, (x, y, z) => pickPalette([0x3b7844, 0x498c4d, 0x569e57], x, y, z, 40), MAT_OPAQUE, 0.86, 0.04, false);
    grid.set(sx, sy + 2, sz, 0xff9eb5, MAT_OPAQUE);
    grid.set(sx + 1, sy + 1, sz - 1, 0xffc2d4, MAT_OPAQUE);
  }

  for (let z = MIN_Z + 3; z <= MAX_Z - 3; z++) {
    for (let x = MIN_X + 3; x <= MAX_X - 3; x++) {
      if (hash3(x * 17, 99, z * 23) > 0.968) {
        const w = getWaterChannelInfo(x, z);
        if (w.isWater) {
          if (grid.getType(x, w.surfaceY + 1, z) === MAT_AIR) {
            grid.set(x, w.surfaceY + 1, z, pickPalette(PAL_SAKURA_TOP, x, w.surfaceY + 1, z), MAT_OPAQUE);
          }
        } else {
          const topY = getTerrainHeight(x, z);
          if (grid.getType(x, topY + 1, z) === MAT_AIR) {
            grid.set(x, topY + 1, z, pickPalette(PAL_SAKURA_TOP, x, topY + 1, z), MAT_OPAQUE);
          }
        }
      }
    }
  }

  const built = grid.buildMeshes();

  const lightAnchors = {
    kasugaLantern: gridToWorld(56, kasugaFlameY, 78),
    yukimiLantern: gridToWorld(96, yukimiFlameY, 60),
    pavilionInterior: gridToWorld(29, 29, 29),
    branchChochin: gridToWorld(76, 47, 64),
    pagodaLantern: gridToWorld(102, pgBase + 15, 42),
    floatingLantern: gridToWorld(88, 19, 92),
  };

  // Animated prop anchors (Swaying lanterns & Shishi-odoshi)
  const animatedAnchors = {
    chochins: [
      { pos: gridToWorld(23, 35, 40), length: 4.5, phase: 0.4 },
      { pos: gridToWorld(35, 35, 40), length: 4.5, phase: 1.9 },
      { pos: gridToWorld(76, 51, 64), length: 5.5, phase: 3.1 },
    ],
    shishiOdoshi: gridToWorld(28, tsBase + 4, 65),
    floatingLantern: gridToWorld(88, 18.6, 92),
  };

  const landmarks = [
    {
      id: 'sakura',
      jp: '桜 · 神木',
      title: 'Ancient Sakura (Shinboku)',
      desc: 'Wrapped in a sacred shimenawa rope and white shide paper, this weeping cherry tree embodies mono no aware — the bittersweet beauty of spring’s fleeting bloom.',
      center: gridToWorld(55, 58, 50),
      radius: 22,
    },
    {
      id: 'torii',
      jp: '鳥居',
      title: 'Vermilion Torii Gate',
      desc: 'A sweeping Myōjin-style Shinto gateway marking the passage from the everyday world into sacred ground, topped with a curved slate kasagi and gold plaque.',
      center: gridToWorld(40, 34, 87),
      radius: 15,
    },
    {
      id: 'bridge',
      jp: '太鼓橋',
      title: 'Taiko-bashi Drum Bridge',
      desc: 'A steep arched crimson wooden bridge with golden giboshi finials spanning the koi pond, symbolizing purification as one crosses calm waters.',
      center: gridToWorld(80, 26, 78),
      radius: 14,
    },
    {
      id: 'pavilion',
      jp: '茶室 · 社',
      title: 'Tea Pavilion & Shrine',
      desc: 'An elevated cedar sanctuary with intricate kumiko shoji screens, exposed taruki rafters, an engawa veranda, and upturned kawara slate roof tiles.',
      center: gridToWorld(29, 32, 29),
      radius: 16,
    },
    {
      id: 'karesansui',
      jp: '枯山水',
      title: 'Karesansui Zen Garden',
      desc: 'A dry landscape garden of raked white gravel ripples encircling moss-touched granite stones — inviting stillness and contemplation.',
      center: gridToWorld(22, 20, 104),
      radius: 11,
    },
    {
      id: 'pagoda',
      jp: '三重石塔',
      title: 'Three-Tier Stone Pagoda',
      desc: 'A moss-flecked granite Sanjū-no-tō overlooking the spring headwaters, housing a warm lantern chamber beneath its golden sōrin spire.',
      center: gridToWorld(102, pgBase + 10, 42),
      radius: 10,
    },
    {
      id: 'toro',
      jp: '石灯籠',
      title: 'Tōrō Stone Lanterns',
      desc: 'Hand-carved granite Kasuga and snow-viewing Yukimi lanterns lighting the stepping-stone approach and pond shore.',
      center: gridToWorld(56, 28, 78),
      radius: 9,
    },
    {
      id: 'pond',
      jp: '錦鯉の池',
      title: 'Koi Pond & Cliff Waterfall',
      desc: 'A spring-fed sanctuary pond alive with Nishikigoi carp, lotus blossoms, a floating tōrō nagashi lantern, and a cascading cutaway waterfall.',
      center: gridToWorld(93, 18, 91),
      radius: 16,
    },
    {
      id: 'kitsune',
      jp: '稲荷狐',
      title: 'Inari Kitsune & Tsukubai',
      desc: 'A stone fox messenger of Inari wearing a crimson yodarekake bib beside the bamboo grove and rocking shishi-odoshi water basin.',
      center: gridToWorld(21, 24, 81),
      radius: 9,
    },
  ];

  return {
    ...built,
    lightAnchors,
    animatedAnchors,
    landmarks,
  };
}
