import * as THREE from 'three';
import {
  LandscapeVoxelGrid,
  MAT_AIR,
  MAT_OPAQUE,
  MAT_EMISSIVE,
  MAT_WATER,
  MAT_FOAM,
  hash3,
  pickPalette,
} from './voxelEngine.js';

export const GRID_X = 240;
export const GRID_Y = 112;
export const GRID_Z = 240;
const HALF_X = GRID_X * 0.5;
const HALF_Z = GRID_Z * 0.5;

const PAL_ROCK = [0x68707c, 0x77808d, 0x59606c, 0x868f9c];
const PAL_CLIFF = [0x4c5360, 0x59616f, 0x3e4450, 0x656e7d];
const PAL_ISHIGAKI = [0x636a76, 0x727a87, 0x565d68, 0x7e8693];
const PAL_GRASS = [0x549846, 0x61a650, 0x4b8940, 0x6eb359, 0x5ba04a];
const PAL_MOSS = [0x4a8945, 0x60a14c, 0x72b456];
const PAL_SAND_BED = [0x8b816e, 0x797162, 0x998e7a, 0x676359];
const PAL_BARK = [0x4f352b, 0x5f4135, 0x412b23, 0x6d4c3e];
const PAL_PINE_BARK = [0x3d2a23, 0x4a342c, 0x32221c];
const PAL_PINE_LEAF = [0x2d5a36, 0x366940, 0x244c2d, 0x3f7849];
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

// =========================================================
// Continuous Valley Heightmap & River Basin
// =========================================================
function getRiverInfo(x, z) {
  // 1. Waterfall plunge pool (center 172, 64)
  const dPlunge = Math.hypot((x - 172) / 14, (z - 64) / 11);
  if (dPlunge <= 1.0) {
    const floorY = dPlunge < 0.6 ? 13 : dPlunge < 0.85 ? 15 : 16;
    return { isWater: true, surfaceY: 18, floorY };
  }

  // 2. Flowing stream connecting plunge pool (168, 74) -> pond (148, 118)
  if (z >= 70 && z <= 122) {
    const t = (z - 70) / 52;
    const cx = 168 - t * 18 + Math.sin(t * Math.PI * 1.4) * 7;
    const halfW = 7.5 + Math.sin(z * 0.15) * 1.2;
    const dist = Math.abs(x - cx) / halfW;
    if (dist <= 1.0) {
      const floorY = dist < 0.55 ? 14 : dist < 0.82 ? 15 : 16;
      return { isWater: true, surfaceY: 18, floorY };
    }
  }

  // 3. Main Tranquil Koi Pond (centered ~ 146, 138, bridged at z=133..143)
  const dUpperLobe = Math.hypot((x - 146) / 23, (z - 124) / 13);
  const dWaist = Math.hypot((x - 144) / 11, (z - 138) / 8);
  const dLowerLobe = Math.hypot((x - 150) / 26, (z - 152) / 14);
  const dPond = Math.min(dUpperLobe, dWaist, dLowerLobe);
  if (dPond <= 1.0) {
    const floorY = dPond < 0.58 ? 14 : dPond < 0.82 ? 15 : 16;
    return { isWater: true, surfaceY: 18, floorY };
  }

  // 4. Downstream river winding southeast out into canyon (z: 162..239)
  if (z >= 160) {
    const t = (z - 160) / 80;
    const cx = 158 + t * 22 + Math.sin(t * Math.PI) * 8;
    const halfW = 8.5 + 1.5 * Math.sin(z * 0.12);
    const dist = Math.abs(x - cx) / halfW;
    if (dist <= 1.0) {
      const floorY = dist < 0.6 ? 14 : 16;
      return { isWater: true, surfaceY: 18, floorY };
    }
  }

  return { isWater: false };
}

function getTerrainHeight(x, z) {
  let h = 19.0;

  // Surrounding Valley Mountains (r > 82 from center 116, 118)
  const dx = x - 116;
  const dz = z - 118;
  const dist = Math.hypot(dx, dz);

  // Open SW entrance gap (~ angle toward x=75, z=215) & SE river canyon
  const swOpen = 1 - smoothstep(14, 34, Math.hypot(x - 76, z - 205));
  const seRiver = 1 - smoothstep(10, 26, Math.abs(x - (158 + Math.max(0, z - 160) * 0.28)));

  if (dist > 78) {
    const rimT = smoothstep(78, 128, dist);
    const ridgeNoise =
      Math.sin(x * 0.045) * Math.cos(z * 0.042) * 8.0 +
      Math.sin(x * 0.11 + z * 0.09) * 3.5;
    const mtn = rimT * (26.0 + ridgeNoise) * (1 - swOpen * 0.82) * (1 - seRiver * 0.92);
    h += Math.max(0, mtn);
  }

  // North-East Waterfall Cliff Massif (x: 164..235, z: 10..56)
  const wfCliff = smoothstep(162, 184, x) * (1 - smoothstep(46, 62, z));
  h += wfCliff * (31.0 + Math.sin(x * 0.14) * 3.0);

  // Eastern Pagoda Lookout Terrace (186, 76 -> y = 36)
  const pgD = Math.hypot((x - 188) / 22, (z - 76) / 18);
  h = Math.max(h, 19.0 + (1 - smoothstep(0.58, 1.0, pgD)) * 17.0);

  // Pagoda approach ramp from (172, 108) -> (182, 88)
  const rampDx = Math.abs(x - (172 + smoothstep(108, 88, z) * 10));
  if (z >= 86 && z <= 112 && rampDx < 5.5) {
    const rampT = smoothstep(110, 88, z);
    const sideBlend = 1 - smoothstep(2.5, 5.5, rampDx);
    const rampH = 19.0 + rampT * 17.0;
    h = h * (1 - sideBlend) + Math.max(h, rampH) * sideBlend;
  }

  // Tea Pavilion elevated terrace (x: 34..78, z: 46..86 -> y = 26)
  const pavX = 1 - smoothstep(73, 84, x);
  const pavXMin = smoothstep(26, 36, x);
  const pavZ = 1 - smoothstep(82, 92, z);
  const pavZMin = smoothstep(38, 48, z);
  const pavMask = pavX * pavXMin * pavZ * pavZMin;
  h = Math.max(h, 19.0 + pavMask * 7.0);

  // Mother Sakura gentle hillock (cx=112, cz=108 -> y=25)
  const dSak = Math.hypot(x - 112, z - 108);
  h = Math.max(h, 19.0 + (1 - smoothstep(8, 28, dSak)) * 6.0);

  // Gentle organic meadow undulations
  h += 0.7 * Math.sin(x * 0.065) * Math.cos(z * 0.06);

  // Keep Torii & entrance avenue flat & smooth
  const aveMask = 1 - smoothstep(10, 22, Math.abs(x - (84 + Math.max(0, z - 140) * -0.08)));
  if (z >= 132 && z <= 228) {
    h = h * (1 - aveMask * 0.75) + 19.0 * (aveMask * 0.75);
  }

  return Math.round(h);
}

// =========================================================
// Tree & Blossom Builders
// =========================================================
function drawBezierBranch(grid, pts, rStart, rEnd, palette, jitter = 0.05) {
  const [p0, p1, p2, p3] = pts;
  const distApprox =
    Math.hypot(p1.x - p0.x, p1.y - p0.y, p1.z - p0.z) +
    Math.hypot(p2.x - p1.x, p2.y - p1.y, p2.z - p1.z) +
    Math.hypot(p3.x - p2.x, p3.y - p2.y, p3.z - p2.z);
  const steps = Math.max(24, Math.ceil(distApprox * 1.4));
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
          if (d2 > 0.6 && hash3(x + seed * 3, y * 5, z * 7) > 0.56) continue;
          if (grid.getType(x, y, z) !== MAT_AIR) continue;

          const color =
            dy > 0.22
              ? pickPalette(PAL_SAKURA_TOP, x, y, z, seed)
              : dy < -0.25
              ? pickPalette(PAL_SAKURA_DEEP, x, y, z, seed)
              : pickPalette(PAL_SAKURA_MID, x, y, z, seed);
          grid.set(x, y, z, color, MAT_OPAQUE, 0.03);

          // Weeping sakura tendrils
          if (dy < -0.32 && d2 > 0.45 && hash3(x * 11, y, z * 13) > 0.9) {
            const drop = 2 + Math.floor(hash3(x, y * 7, z) * 4.5);
            for (let k = 1; k <= drop; k++) {
              if (grid.getType(x, y - k, z) === MAT_AIR) {
                grid.set(x, y - k, z, pickPalette(k === drop ? PAL_SAKURA_TOP : PAL_SAKURA_MID, x, y - k, z, seed), MAT_OPAQUE, 0.03);
              }
            }
          }
        }
      }
    }
  }
}

function addBlossomSpray(grid, cx, cy, cz, scale, seed) {
  const offsets = [
    [0, 0, 0, 5.4, 2.8, 5.2],
    [-3.8, -0.5, 2.2, 4.2, 2.3, 4.0],
    [4.0, -0.3, -1.8, 4.4, 2.4, 4.2],
    [1.8, 1.3, 3.4, 4.0, 2.2, 3.8],
    [-2.4, 1.1, -3.5, 4.0, 2.2, 3.8],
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

function buildSecondarySakura(grid, bx, bz, scale = 1.0, seed = 10) {
  const by = getTerrainHeight(bx, bz);
  const h = 15 * scale;
  drawBezierBranch(
    grid,
    [
      { x: bx, y: by, z: bz },
      { x: bx + 1.2 * scale, y: by + h * 0.4, z: bz - 0.8 * scale },
      { x: bx - 0.8 * scale, y: by + h * 0.75, z: bz + 1.2 * scale },
      { x: bx, y: by + h, z: bz },
    ],
    2.1 * scale,
    1.0 * scale,
    PAL_BARK,
    0.05
  );

  const tips = [
    [bx - 6 * scale, by + h + 6 * scale, bz + 4 * scale],
    [bx + 6 * scale, by + h + 5 * scale, bz - 4 * scale],
    [bx + 2 * scale, by + h + 9 * scale, bz + 5 * scale],
    [bx - 4 * scale, by + h + 8 * scale, bz - 5 * scale],
    [bx, by + h + 11 * scale, bz],
  ];
  for (let i = 0; i < tips.length; i++) {
    const [tx, ty, tz] = tips[i];
    drawBezierBranch(
      grid,
      [
        { x: bx, y: by + h * 0.85, z: bz },
        { x: (bx + tx) * 0.5, y: by + h + 2 * scale, z: (bz + tz) * 0.5 },
        { x: tx, y: ty - 1, z: tz },
        { x: tx, y: ty, z: tz },
      ],
      1.1 * scale,
      0.5 * scale,
      PAL_BARK,
      0.04
    );
    addBlossomSpray(grid, tx, ty + 1, tz, 0.82 * scale, seed + i * 7);
  }
}

function buildMountainPine(grid, px, pz, height = 28, seed = 1) {
  const py = getTerrainHeight(px, pz);
  grid.fillColumn(px, py, py + height, pz, (x, y, z) => pickPalette(PAL_PINE_BARK, x, y, z, seed), MAT_OPAQUE, 0.04);
  if (height > 20) {
    grid.fillColumn(px + 1, py, py + Math.floor(height * 0.45), pz, (x, y, z) => pickPalette(PAL_PINE_BARK, x, y, z, seed), MAT_OPAQUE, 0.04);
  }
  const layers = 4;
  for (let l = 0; l < layers; l++) {
    const t = l / (layers - 1);
    const ly = py + height * (0.42 + t * 0.56);
    const rad = (1.1 - t * 0.55) * (height * 0.25);
    grid.fillEllipsoid(
      px,
      ly,
      pz,
      rad,
      2.6,
      rad,
      (x, y, z) => pickPalette(PAL_PINE_LEAF, x, y, z, seed + l),
      MAT_OPAQUE,
      0.78,
      0.04,
      false
    );
  }
  grid.set(px, py + height + 3, pz, PAL_PINE_LEAF[1], MAT_OPAQUE);
}

// =========================================================
// Architectural Landmark Builders
// =========================================================
function buildStoneLantern(grid, cx, cz, tall = true) {
  const base = getTerrainHeight(cx, cz) + 1;
  grid.fillBox(cx - 2, base, cz - 2, cx + 2, base + 1, cz + 2, (x, y, z) => pickPalette(PAL_ROCK, x, y, z, 51), MAT_OPAQUE, 0.04);
  grid.fillBox(cx - 1, base + 2, cz - 1, cx + 1, base + 2, cz + 1, 0x848c99, MAT_OPAQUE);
  const postH = tall ? 7 : 3;
  grid.fillBox(cx, base + 3, cz, cx, base + 2 + postH, cz, 0x8d95a1, MAT_OPAQUE, 0.03);
  const boxY = base + 3 + postH;
  grid.fillBox(cx - 2, boxY, cz - 2, cx + 2, boxY, cz + 2, 0x767e8a, MAT_OPAQUE, 0.04);
  for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    grid.fillBox(cx + dx, boxY + 1, cz + dz, cx + dx, boxY + 3, cz + dz, 0x6e7682, MAT_OPAQUE);
  }
  grid.fillBox(cx, boxY + 1, cz, cx, boxY + 2, cz, 0xffb347, MAT_EMISSIVE);
  grid.fillBox(cx - 3, boxY + 4, cz - 3, cx + 3, boxY + 4, cz + 3, 0x767e8a, MAT_OPAQUE, 0.04);
  grid.fillBox(cx - 2, boxY + 5, cz - 2, cx + 2, boxY + 5, cz + 2, 0x848c99, MAT_OPAQUE, 0.04);
  grid.set(cx, boxY + 6, cz, 0xa2aab6, MAT_OPAQUE);
  grid.set(cx, boxY + 7, cz, 0xb0b8c4, MAT_OPAQUE);
  grid.set(cx - 2, boxY + 5, cz + 2, 0x5da14c, MAT_OPAQUE);
  return gridToWorld(cx, boxY + 2, cz);
}

function buildGrandTorii(grid, cx, cz) {
  const base = getTerrainHeight(cx, cz) + 1;
  // Stone kamebara bases (16 voxels clear span between inner faces)
  for (const px of [cx - 10, cx + 10]) {
    grid.fillBox(px - 2, base, cz - 2, px + 2, base + 2, cz + 2, 0x282d38, MAT_OPAQUE, 0.03);
    grid.fillBox(px - 1, base + 3, cz - 1, px + 1, base + 3, cz + 1, 0x343a47, MAT_OPAQUE);
    // 3x3 chamfered towering vermilion pillars (height 26)
    for (let y = base + 4; y <= base + 28; y++) {
      for (let dz = -1; dz <= 1; dz++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (Math.abs(dx) === 1 && Math.abs(dz) === 1) continue;
          grid.set(px + dx, y, cz + dz, pickPalette(PAL_VERMILION, px + dx, y, cz + dz), MAT_OPAQUE, 0.03);
        }
      }
    }
  }
  // Nuki tie-beam + dark kusabi wedges
  grid.fillBox(cx - 16, base + 21, cz - 1, cx + 16, base + 22, cz + 1, 0xd93829, MAT_OPAQUE, 0.03);
  grid.fillBox(cx - 12, base + 23, cz - 1, cx - 8, base + 23, cz + 1, 0x222630, MAT_OPAQUE);
  grid.fillBox(cx + 8, base + 23, cz - 1, cx + 12, base + 23, cz + 1, 0x222630, MAT_OPAQUE);
  // Gakuzuka center framed plaque
  grid.fillBox(cx - 2, base + 23, cz - 1, cx + 2, base + 27, cz + 1, 0x20242e, MAT_OPAQUE);
  grid.fillBox(cx - 1, base + 24, cz - 1, cx + 1, base + 26, cz + 1, 0xf5c542, MAT_OPAQUE);

  // Sweeping curved Shimaki & Kasagi lintel
  for (let x = cx - 19; x <= cx + 19; x++) {
    const dist = Math.abs(x - cx);
    const lift = dist > 16 ? 5 : dist > 13 ? 4 : dist > 10 ? 3 : dist > 7 ? 2 : dist > 4 ? 1 : 0;
    const ly = base + 27 + Math.floor(lift * 0.7);
    if (dist <= 17) {
      grid.fillBox(x, ly, cz - 1, x, ly + 1, cz + 1, 0xe03e2f, MAT_OPAQUE, 0.03);
    }
    grid.fillBox(x, ly + 2, cz - 2, x, ly + 3, cz + 2, 0x222733, MAT_OPAQUE, 0.03);
  }
}

function buildWalkInTeaPavilion(grid) {
  // Centered around (57, 67), plateau y = 26
  const x0 = 42, x1 = 72, z0 = 52, z1 = 82;
  const platY = 26;

  // Stone ishigaki plinth + wide 1-voxel-step granite stairs facing +Z
  grid.fillBox(x0, 20, z0, x1, platY, z1, (x, y, z) => pickPalette(PAL_ISHIGAKI, x, y, z, 30), MAT_OPAQUE, 0.04);
  for (let s = 0; s < 7; s++) {
    grid.fillBox(52, 20 + s, 89 - s, 62, 20 + s, 89 - s, 0x868e9b, MAT_OPAQUE, 0.03);
  }

  // Cedar engawa veranda deck (y = 27)
  grid.fillBox(x0 + 1, 27, z0 + 1, x1 - 1, 27, z1 - 1, (x, y, z) => pickPalette(PAL_WOOD_WARM, x, y, z, 31), MAT_OPAQUE, 0.04);

  // Woven Tatami Interior Floor (x: 47..67, z: 57..77) + crimson carpet runner
  for (let z = 57; z <= 77; z++) {
    for (let x = 47; x <= 67; x++) {
      const matEdge = (x - 47) % 5 === 0 || (z - 57) % 5 === 0;
      const col = matEdge ? 0x3b4d34 : (x + z) % 2 === 0 ? 0xc8c494 : 0xbdb988;
      grid.set(x, 27, z, col, MAT_OPAQUE, 0.015);
    }
  }
  grid.fillBox(55, 27, 62, 59, 27, 77, 0xb8332a, MAT_OPAQUE, 0.02);

  // Engawa veranda railing (open at stairs x: 52..62)
  for (let x = x0 + 1; x <= x1 - 1; x++) {
    if (x < 52 || x > 62) {
      grid.set(x, 29, z1 - 1, 0x7d5437, MAT_OPAQUE);
      if (x % 5 === 0) grid.fillBox(x, 28, z1 - 1, x, 30, z1 - 1, 0x4c3329, MAT_OPAQUE);
    }
    grid.set(x, 29, z0 + 1, 0x7d5437, MAT_OPAQUE);
  }
  for (let z = z0 + 1; z <= z1 - 1; z++) {
    grid.set(x0 + 1, 29, z, 0x7d5437, MAT_OPAQUE);
    grid.set(x1 - 1, 29, z, 0x7d5437, MAT_OPAQUE);
  }

  // Intricate Kumiko Shoji Walls (x: 46..68, z: 56..78, y: 28..38)
  const wx0 = 46, wx1 = 68, wz0 = 56, wz1 = 78;
  for (let y = 28; y <= 38; y++) {
    for (let z = wz0; z <= wz1; z++) {
      for (let x = wx0; x <= wx1; x++) {
        const onPerim = x === wx0 || x === wx1 || z === wz0 || z === wz1;
        if (!onPerim) continue;
        // Wide open doorway so player walks straight inside! (x: 54..60, y: 28..35)
        if (z === wz1 && x >= 54 && x <= 60 && y <= 35) continue;

        const isCorner = (x === wx0 || x === wx1) && (z === wz0 || z === wz1);
        const isMainPost = isCorner || y === 28 || y === 38 || x === 57 || z === 67;
        if (isMainPost) {
          grid.set(x, y, z, pickPalette(PAL_WOOD_DARK, x, y, z), MAT_OPAQUE, 0.03);
        } else {
          const isLattice =
            y === 31 || y === 35 ||
            ((x - wx0) % 3 === 0 && (z === wz0 || z === wz1)) ||
            ((z - wz0) % 3 === 0 && (x === wx0 || x === wx1));
          if (isLattice) {
            grid.set(x, y, z, 0x5c3e31, MAT_OPAQUE);
          } else {
            grid.set(x, y, z, 0xffe4ad, MAT_EMISSIVE);
          }
        }
      }
    }
  }

  // Interior Furnishings (walkable around!)
  // Low Chabudai tea table + teapot & matcha cups at (57, 28, 66)
  grid.fillBox(55, 28, 65, 59, 28, 68, 0x261a16, MAT_OPAQUE);
  grid.set(57, 29, 66, 0x4b5563, MAT_OPAQUE); // iron tetsubin teapot
  grid.set(56, 29, 67, 0x74b856, MAT_OPAQUE); // matcha cup
  grid.set(58, 29, 67, 0x74b856, MAT_OPAQUE); // matcha cup
  // Zabuton floor cushions
  grid.fillBox(52, 28, 66, 53, 28, 67, 0xc93428, MAT_OPAQUE);
  grid.fillBox(61, 28, 66, 62, 28, 67, 0xc93428, MAT_OPAQUE);

  // Back Tokonoma Alcove: hanging Kakemono scroll & glowing Andon lantern
  grid.fillBox(55, 30, 57, 59, 36, 57, 0xf3ead8, MAT_OPAQUE);
  grid.fillBox(56, 31, 57, 58, 35, 57, 0xd9a7b8, MAT_OPAQUE); // painted sakura scroll
  grid.fillBox(50, 28, 59, 51, 29, 60, 0x402a22, MAT_OPAQUE);
  grid.fillBox(50, 30, 59, 51, 32, 60, 0xffc366, MAT_EMISSIVE); // andon lamp
  grid.fillBox(63, 28, 59, 64, 29, 60, 0x402a22, MAT_OPAQUE);
  grid.fillBox(63, 30, 59, 64, 32, 60, 0xffc366, MAT_EMISSIVE); // andon lamp

  // Exposed wooden rafters (taruki) & ceiling
  for (let i = 39; i <= 75; i += 3) {
    grid.fillBox(i, 39, 49, i, 39, 85, 0x52372c, MAT_OPAQUE);
    grid.fillBox(39, 39, i, 75, 39, i, 0x52372c, MAT_OPAQUE);
  }
  grid.fillBox(46, 39, 56, 68, 39, 78, 0x422c23, MAT_OPAQUE);

  // Double-sloped Curved Irimoya Kawara Slate Roof (y: 40..54)
  for (let layer = 0; layer <= 13; layer++) {
    const ry = 40 + layer;
    const rx0 = 37 + Math.floor(layer * 1.45);
    const rx1 = 77 - Math.floor(layer * 1.45);
    const rz0 = 47 + Math.floor(layer * 0.8);
    const rz1 = 87 - Math.floor(layer * 0.8);
    if (rx0 > rx1) break;

    for (let z = rz0; z <= rz1; z++) {
      for (let x = rx0; x <= rx1; x++) {
        const isEdge = x === rx0 || x === rx1 || z === rz0 || z === rz1;
        const isRib = (x - rx0) % 2 === 0;
        if (layer === 0 || isEdge) {
          grid.set(x, ry, z, isRib ? pickPalette(PAL_ROOF_SLATE, x, ry, z, 33) : 0x222834, MAT_OPAQUE, 0.03);
        } else if ((z === rz0 + 1 || z === rz1 - 1) && layer >= 4) {
          grid.set(x, ry, z, 0xf0ebe1, MAT_OPAQUE, 0.02);
        } else {
          grid.set(x, ry, z, pickPalette(PAL_ROOF_SLATE, x, ry, z, 33), MAT_OPAQUE, 0.03);
        }
      }
    }
  }
  // Upturned eaves
  for (const [cx, cz] of [[37, 47], [77, 47], [37, 87], [77, 87]]) {
    const dx = cx < 57 ? -1 : 1;
    const dz = cz < 67 ? -1 : 1;
    grid.fillBox(cx, 41, cz, cx, 42, cz, 0x3b4659, MAT_OPAQUE);
    grid.set(cx + dx, 42, cz + dz, 0x465266, MAT_OPAQUE);
    grid.set(cx + dx, 43, cz + dz, 0x526075, MAT_OPAQUE);
  }
  // Top ridge beam & golden finials
  grid.fillBox(56, 52, 57, 58, 53, 77, 0x222834, MAT_OPAQUE);
  grid.fillBox(57, 54, 56, 57, 54, 78, 0x353f52, MAT_OPAQUE);
  grid.fillBox(57, 55, 56, 57, 56, 56, 0xf5c542, MAT_OPAQUE);
  grid.fillBox(57, 55, 78, 57, 56, 78, 0xf5c542, MAT_OPAQUE);
}

function buildTaikoBridge(grid) {
  // Spans x: 126..162 across the Koi Pond (walkway z: 133..143)
  for (let bx = 126; bx <= 162; bx++) {
    const norm = (bx - 144) / 18;
    const archY = Math.round(19 + 8.5 * (1 - norm * norm));
    const plankPal = bx % 2 === 0 ? PAL_WOOD_WARM : [0x7d5437, 0x875c3d];
    grid.fillBox(bx, archY, 134, bx, archY, 142, (x, y, z) => pickPalette(plankPal, x, y, z, 21), MAT_OPAQUE, 0.03);
    // Vermilion side stringers & handrails
    grid.fillBox(bx, archY - 1, 133, bx, archY + 1, 133, 0xc92e21, MAT_OPAQUE, 0.03);
    grid.fillBox(bx, archY - 1, 143, bx, archY + 1, 143, 0xc92e21, MAT_OPAQUE, 0.03);
    grid.set(bx, archY + 4, 133, 0xe03e2f, MAT_OPAQUE, 0.03);
    grid.set(bx, archY + 4, 143, 0xe03e2f, MAT_OPAQUE, 0.03);

    if ((bx - 126) % 9 === 0) {
      for (const bz of [133, 143]) {
        grid.fillBox(bx, archY + 1, bz, bx, archY + 4, bz, 0xd93829, MAT_OPAQUE);
        grid.set(bx, archY + 5, bz, 0xf5c542, MAT_OPAQUE);
        grid.set(bx, archY + 6, bz, 0xffe07d, MAT_OPAQUE);
      }
    } else if ((bx - 126) % 3 === 0) {
      grid.fillBox(bx, archY + 2, 133, bx, archY + 3, 133, 0xc72d20, MAT_OPAQUE);
      grid.fillBox(bx, archY + 2, 143, bx, archY + 3, 143, 0xc72d20, MAT_OPAQUE);
    }

    if (bx === 130 || bx === 158) {
      grid.fillBox(bx, 14, 134, bx, archY - 1, 134, 0x4c3329, MAT_OPAQUE);
      grid.fillBox(bx, 14, 142, bx, archY - 1, 142, 0x4c3329, MAT_OPAQUE);
    }
  }
}

function buildFootBridge(grid) {
  // Rustic cedar plank footbridge upstream (x: 150..174, z: 88..94)
  for (let bx = 150; bx <= 174; bx++) {
    const norm = (bx - 162) / 12;
    const archY = Math.round(19 + 2.5 * (1 - norm * norm));
    grid.fillBox(bx, archY, 89, bx, archY, 93, (x, y, z) => pickPalette(PAL_WOOD_WARM, x, y, z, 28), MAT_OPAQUE, 0.04);
    if ((bx - 150) % 6 === 0) {
      grid.fillBox(bx, archY + 1, 88, bx, archY + 3, 88, 0x4c3329, MAT_OPAQUE);
      grid.fillBox(bx, archY + 1, 94, bx, archY + 3, 94, 0x4c3329, MAT_OPAQUE);
    }
    grid.set(bx, archY + 3, 88, 0x6b4b3d, MAT_OPAQUE);
    grid.set(bx, archY + 3, 94, 0x6b4b3d, MAT_OPAQUE);
  }
}

function buildPagoda(grid, cx, cz) {
  const base = getTerrainHeight(cx, cz) + 1;
  grid.fillBox(cx - 4, base, cz - 4, cx + 4, base + 1, cz + 4, 0x6e7682, MAT_OPAQUE, 0.04);
  grid.fillBox(cx - 3, base + 2, cz - 3, cx + 3, base + 2, cz + 3, 0x7e8692, MAT_OPAQUE);

  const tiers = [
    { y: base + 3, bodyR: 2, roofR: 4, h: 5 },
    { y: base + 10, bodyR: 2, roofR: 4, h: 4 },
    { y: base + 16, bodyR: 1, roofR: 3, h: 4, emissive: true },
  ];
  for (const t of tiers) {
    if (t.emissive) {
      for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        grid.fillBox(cx + dx, t.y, cz + dz, cx + dx, t.y + t.h - 1, cz + dz, 0x848c99, MAT_OPAQUE);
      }
      grid.fillBox(cx, t.y, cz, cx, t.y + t.h - 2, cz, 0xffb347, MAT_EMISSIVE);
    } else {
      grid.fillBox(cx - t.bodyR, t.y, cz - t.bodyR, cx + t.bodyR, t.y + t.h - 1, cz + t.bodyR, 0x848c99, MAT_OPAQUE, 0.03);
    }
    grid.fillBox(cx - t.roofR, t.y + t.h, cz - t.roofR, cx + t.roofR, t.y + t.h, cz + t.roofR, 0x747c88, MAT_OPAQUE, 0.04);
    grid.fillBox(cx - t.roofR + 1, t.y + t.h + 1, cz - t.roofR + 1, cx + t.roofR - 1, t.y + t.h + 1, cz + t.roofR - 1, 0x848c99, MAT_OPAQUE);
  }
  for (let sy = 22; sy <= 28; sy++) {
    grid.set(cx, base + sy, cz, sy % 2 === 0 ? 0xf5c542 : 0xc99c3c, MAT_OPAQUE);
  }
  grid.set(cx - 4, base + 8, cz + 4, 0x5da14c, MAT_OPAQUE);
  grid.set(cx + 4, base + 14, cz - 4, 0x5da14c, MAT_OPAQUE);
  return gridToWorld(cx, base + 17, cz);
}

function buildKitsune(grid, cx, cz) {
  const y = getTerrainHeight(cx, cz) + 1;
  grid.fillBox(cx - 2, y, cz - 2, cx + 2, y + 1, cz + 2, 0x6e7682, MAT_OPAQUE, 0.04);
  grid.fillBox(cx - 1, y + 2, cz - 1, cx + 1, y + 2, cz + 1, 0x7e8692, MAT_OPAQUE);
  grid.fillBox(cx - 1, y + 3, cz - 1, cx + 1, y + 6, cz + 1, 0xe8eaef, MAT_OPAQUE, 0.02);
  grid.set(cx - 1, y + 3, cz + 2, 0xf2f4f8, MAT_OPAQUE);
  grid.set(cx + 1, y + 3, cz + 2, 0xf2f4f8, MAT_OPAQUE);
  grid.fillBox(cx - 1, y + 5, cz + 1, cx + 1, y + 6, cz + 1, 0xd93829, MAT_OPAQUE);
  grid.fillBox(cx - 1, y + 7, cz - 1, cx + 1, y + 8, cz + 1, 0xf4f6fa, MAT_OPAQUE);
  grid.set(cx, y + 7, cz + 2, 0xf4f6fa, MAT_OPAQUE);
  grid.set(cx, y + 7, cz + 3, 0x222630, MAT_OPAQUE);
  grid.set(cx - 1, y + 8, cz + 1, 0x222630, MAT_OPAQUE);
  grid.set(cx + 1, y + 8, cz + 1, 0x222630, MAT_OPAQUE);
  grid.fillBox(cx - 1, y + 9, cz - 1, cx - 1, y + 10, cz - 1, 0xe8eaef, MAT_OPAQUE);
  grid.fillBox(cx + 1, y + 9, cz - 1, cx + 1, y + 10, cz - 1, 0xe8eaef, MAT_OPAQUE);
  grid.fillBox(cx, y + 4, cz - 2, cx, y + 7, cz - 2, 0xf4f6fa, MAT_OPAQUE);
  grid.set(cx, y + 8, cz - 2, 0xffffff, MAT_OPAQUE);
}

// =========================================================
// Distant Horizon Mountains & Snow-Capped Mt. Fuji
// =========================================================
function buildDistantHorizon() {
  const group = new THREE.Group();

  // Outer Misty Mountain Ring
  const ringCount = 28;
  for (let i = 0; i < ringCount; i++) {
    const ang = (i / ringCount) * Math.PI * 2;
    const dist = 240 + (i % 3) * 38;
    const h = 55 + Math.sin(i * 1.7) * 28 + (i % 2) * 18;
    const w = 68 + (i % 4) * 18;
    const geo = new THREE.ConeGeometry(w, h, 5);
    const mat = new THREE.MeshStandardMaterial({
      color: i % 2 === 0 ? 0x3b4963 : 0x485673,
      roughness: 0.95,
      flatShading: true,
    });
    const m = new THREE.Mesh(geo, mat);
    m.position.set(Math.cos(ang) * dist, h * 0.42 - 6, Math.sin(ang) * dist);
    m.rotation.y = i * 0.7;
    group.add(m);
  }

  // Iconic Snow-Capped Mt. Fuji on the North-West Horizon
  const fujiGroup = new THREE.Group();
  fujiGroup.position.set(-195, -5, -245);
  const baseGeo = new THREE.ConeGeometry(135, 118, 12);
  const baseMat = new THREE.MeshStandardMaterial({
    color: 0x384563,
    roughness: 0.92,
    flatShading: true,
  });
  const baseMesh = new THREE.Mesh(baseGeo, baseMat);
  baseMesh.position.y = 59;
  fujiGroup.add(baseMesh);

  const capGeo = new THREE.ConeGeometry(46, 40, 12);
  const capMat = new THREE.MeshStandardMaterial({
    color: 0xf4f7fc,
    roughness: 0.85,
    flatShading: true,
  });
  const capMesh = new THREE.Mesh(capGeo, capMat);
  capMesh.position.y = 99;
  fujiGroup.add(capMesh);

  group.add(fujiGroup);
  return group;
}

// =========================================================
// Main Landscape Assembly
// =========================================================
export function buildLandscape() {
  const grid = new LandscapeVoxelGrid(GRID_X, GRID_Y, GRID_Z);

  // 1. Valley Terrain, Cliff Massif & River/Pond Water
  for (let z = 0; z < GRID_Z; z++) {
    for (let x = 0; x < GRID_X; x++) {
      const river = getRiverInfo(x, z);
      const rawH = getTerrainHeight(x, z);
      const topH = river.isWater ? Math.min(rawH, river.floorY) : rawH;

      // Solid terrain down to y=12 so sloped hills never have hollow undersides
      const skirtMin = Math.min(12, topH);
      for (let y = skirtMin; y <= topH; y++) {
        let color;
        if (y < topH) {
          color = pickPalette(PAL_CLIFF, x, y, z, 2);
        } else if (river.isWater) {
          color = pickPalette(PAL_SAND_BED, x, y, z, 7);
        } else if (topH >= 38) {
          // Rocky cliffs vs mossy mountain tops
          color = hash3(x, y, z) > 0.4 ? pickPalette(PAL_CLIFF, x, y, z, 8) : pickPalette(PAL_GRASS, x, y, z, 6);
        } else {
          const nearWater =
            getRiverInfo(x + 1, z).isWater ||
            getRiverInfo(x - 1, z).isWater ||
            getRiverInfo(x, z + 1).isWater ||
            getRiverInfo(x, z - 1).isWater;
          color = nearWater && hash3(x, y, z) > 0.3 ? pickPalette(PAL_ROCK, x, y, z, 8) : pickPalette(PAL_GRASS, x, y, z, 6);
        }
        grid.set(x, y, z, color, MAT_OPAQUE, 0.04);
      }
      // Solid floor bedrock at y=0..skirtMin for vertical cliff integrity
      if (topH > 22) {
        const minNeighbor = Math.min(
          getTerrainHeight(Math.max(0, x - 1), z),
          getTerrainHeight(Math.min(GRID_X - 1, x + 1), z),
          getTerrainHeight(x, Math.max(0, z - 1)),
          getTerrainHeight(x, Math.min(GRID_Z - 1, z + 1))
        );
        if (topH - minNeighbor > 1) {
          grid.fillColumn(x, Math.max(0, minNeighbor - 2), skirtMin, z, (vx, vy, vz) => pickPalette(PAL_CLIFF, vx, vy, vz, 3), MAT_OPAQUE, 0.04);
        }
      }

      if (river.isWater) {
        for (let y = topH + 1; y <= river.surfaceY; y++) {
          const waterCol = y === river.surfaceY ? 0x42afd1 : 0x26799c;
          grid.set(x, y, z, waterCol, MAT_WATER, 0.02);
        }
      }
    }
  }

  // 2. Roaring North-East Mountain Waterfall (x: 170..180, z: 48..54, y: 18..50)
  for (let x = 170; x <= 180; x++) {
    for (let z = 49; z <= 54; z++) {
      // River channel on top of cliff
      for (let y = 47; y <= 50; y++) {
        grid.set(x, y, z, y === 50 ? 0xf0faff : 0x52bce0, y === 50 ? MAT_FOAM : MAT_WATER);
      }
    }
    // Cascade down cliff face at z=54..56
    for (let y = 18; y <= 50; y++) {
      const foam = hash3(x, y, 55) < (y < 24 ? 0.85 : y > 46 ? 0.72 : 0.52);
      grid.set(x, y, 55, foam ? pickPalette([0xf0faff, 0xd8f1ff, 0xc0e8ff], x, y, 55) : 0x58bfe3, foam ? MAT_FOAM : MAT_WATER, 0.02);
      if (y <= 22 && hash3(x, y, 56) > 0.35) {
        grid.set(x, y, 56, 0xeef9ff, MAT_FOAM, 0.02);
      }
    }
    grid.fillEllipsoid(x, 19, 57, 2.2, 2.0, 2.2, 0xedf9ff, MAT_FOAM, 0.85, 0.02);
  }
  // Upper cliff spring pool feeding waterfall (z: 26..49)
  for (let z = 26; z <= 49; z++) {
    for (let x = 169; x <= 181; x++) {
      grid.fillColumn(x, 45, 48, z, (vx, vy, vz) => pickPalette(PAL_SAND_BED, vx, vy, vz, 7), MAT_OPAQUE, 0.04);
      grid.set(x, 49, z, 0x26799c, MAT_WATER);
      grid.set(x, 50, z, 0x42afd1, MAT_WATER);
    }
  }

  // 3. Flagstone Pathways Connecting All Landmarks
  const pathRoutes = [
    // Main Entrance Avenue: Spawn (76, 206) -> Torii (84, 160) -> Sakura Plaza (106, 128)
    [
      [76, 206], [78, 196], [80, 184], [82, 172], [84, 160],
      [87, 150], [92, 141], [98, 134], [105, 127],
    ],
    // Plaza -> Taiko Bridge (125, 138)
    [
      [105, 127], [112, 132], [119, 136], [125, 138],
    ],
    // Plaza -> Tea Pavilion Granite Stairs (57, 90)
    [
      [96, 130], [88, 122], [80, 114], [72, 105], [64, 97], [57, 90],
    ],
    // Bamboo Grove Trail -> Pavilion Side & Zen Garden
    [
      [78, 150], [66, 144], [54, 136], [42, 126], [36, 116], [42, 106], [52, 98],
    ],
    // Bridge Far Bank -> Footbridge -> Pagoda Climb
    [
      [163, 138], [168, 130], [171, 120], [172, 110],
      [172, 100], [175, 92], [180, 84], [184, 78],
    ],
  ];
  for (const route of pathRoutes) {
    for (let i = 0; i < route.length - 1; i++) {
      const [x0, z0] = route[i];
      const [x1, z1] = route[i + 1];
      const steps = Math.ceil(Math.hypot(x1 - x0, z1 - z0));
      for (let s = 0; s <= steps; s++) {
        const px = Math.round(x0 + ((x1 - x0) * s) / steps);
        const pz = Math.round(z0 + ((z1 - z0) * s) / steps);
        const py = getTerrainHeight(px, pz);
        for (let dz = -2; dz <= 2; dz++) {
          for (let dx = -2; dx <= 2; dx++) {
            if (dx * dx + dz * dz <= 4 && !getRiverInfo(px + dx, pz + dz).isWater) {
              const sy = getTerrainHeight(px + dx, pz + dz);
              if (Math.abs(sy - py) <= 1) {
                grid.set(px + dx, sy, pz + dz, pickPalette([0x838b97, 0x747c88, 0x9199a6], px + dx, sy, pz + dz), MAT_OPAQUE, 0.04);
              }
            }
          }
        }
      }
    }
  }

  // 4. Grand Torii, Walk-In Pavilion, Bridges, Pagoda, Zen Garden & Shrine Details
  buildGrandTorii(grid, 84, 160);
  buildWalkInTeaPavilion(grid);
  buildTaikoBridge(grid);
  buildFootBridge(grid);
  const pagodaLightPos = buildPagoda(grid, 186, 76);

  // Karesansui Zen Rock Garden (x: 24..42, z: 90..108)
  const zenY = 19;
  for (let z = 90; z <= 108; z++) {
    for (let x = 24; x <= 42; x++) {
      if (x === 24 || x === 42 || z === 90 || z === 108) {
        grid.set(x, zenY + 1, z, 0x4d342a, MAT_OPAQUE, 0.03);
      } else {
        const ring = Math.min(Math.hypot(x - 31, z - 98), Math.hypot(x - 37, z - 103));
        grid.set(x, zenY, z, Math.round(ring) % 2 === 0 ? 0xebe4d8 : 0xd6cdbe, MAT_OPAQUE, 0.015);
      }
    }
  }
  grid.fillEllipsoid(31, zenY + 2, 98, 2.2, 2.5, 2.0, (x, y, z) => pickPalette(PAL_ROCK, x, y, z, 60), MAT_OPAQUE, 1.0, 0.04);
  grid.fillEllipsoid(37, zenY + 1, 103, 1.8, 1.6, 1.8, (x, y, z) => pickPalette(PAL_ROCK, x, y, z, 61), MAT_OPAQUE, 1.0, 0.04);

  // Stone Lantern Avenue (6 lanterns)
  const lanternCoords = [
    [73, 186, true], [91, 184, true],
    [72, 146, true], [96, 148, true],
    [122, 128, false], [164, 128, false],
  ];
  const lanternLightAnchors = lanternCoords.map(([lx, lz, tall]) => buildStoneLantern(grid, lx, lz, tall));

  // Twin Inari Kitsune Guardians flanking mini shrine niche near entrance (64, 168)
  buildKitsune(grid, 64, 166);
  buildKitsune(grid, 64, 174);

  // Ema Prayer Plaque Stand near Torii (99, 164)
  const emaY = getTerrainHeight(99, 164) + 1;
  grid.fillBox(97, emaY, 164, 97, emaY + 6, 164, 0x5c3e31, MAT_OPAQUE);
  grid.fillBox(102, emaY, 164, 102, emaY + 6, 164, 0x5c3e31, MAT_OPAQUE);
  grid.fillBox(96, emaY + 7, 163, 103, emaY + 7, 165, 0x36231c, MAT_OPAQUE);
  grid.fillBox(98, emaY + 5, 164, 101, emaY + 5, 164, 0x7d5437, MAT_OPAQUE);
  grid.fillBox(98, emaY + 3, 164, 101, emaY + 3, 164, 0x7d5437, MAT_OPAQUE);
  const emaCols = [0xe8c888, 0xffb3c6, 0xf4c95d, 0x93c5fd, 0xf4a261];
  for (let ex = 98; ex <= 101; ex++) {
    grid.set(ex, emaY + 4, 164, emaCols[ex % emaCols.length], MAT_OPAQUE);
    grid.set(ex, emaY + 2, 164, emaCols[(ex + 2) % emaCols.length], MAT_OPAQUE);
  }

  // Hanami Viewing Bench & Red Mosen Blanket under the Mother Sakura (102, 114)
  const hanamiY = getTerrainHeight(102, 114) + 1;
  grid.fillBox(99, hanamiY, 112, 105, hanamiY, 116, 0xb8332a, MAT_OPAQUE, 0.02);
  grid.fillBox(101, hanamiY + 1, 113, 103, hanamiY + 1, 115, 0x3d2820, MAT_OPAQUE);
  grid.set(102, hanamiY + 2, 114, 0xffb3c6, MAT_OPAQUE); // hanami dango/tea tray

  // Pond boulders, lily pads & lotus blossoms
  const pondBoulders = [
    [132, 18, 116, 3.4], [156, 18, 115, 3.2], [170, 18, 130, 3.5],
    [168, 18, 152, 3.4], [134, 18, 156, 3.2], [162, 18, 60, 4.0],
    [182, 18, 62, 3.8],
  ];
  for (const [rx, ry, rz, rad] of pondBoulders) {
    grid.fillEllipsoid(rx, ry, rz, rad, rad * 0.72, rad, (x, y, z) => pickPalette(PAL_ROCK, x, y, z, 12), MAT_OPAQUE, 1.0, 0.05);
    grid.fillEllipsoid(rx, ry + rad * 0.55, rz, rad * 0.6, 0.9, rad * 0.6, (x, y, z) => pickPalette(PAL_MOSS, x, y, z, 14), MAT_OPAQUE, 0.75, 0.04);
  }
  for (const [lx, lz] of [[146, 120], [152, 122], [138, 150], [156, 154], [164, 148]]) {
    for (let dz = -2; dz <= 2; dz++) {
      for (let dx = -2; dx <= 2; dx++) {
        if (dx * dx + dz * dz <= 4) {
          grid.set(lx + dx, 18, lz + dz, pickPalette([0x4da852, 0x5eb85d], lx + dx, 18, lz + dz), MAT_OPAQUE, 0.03);
        }
      }
    }
    grid.set(lx, 19, lz, 0xff8fab, MAT_OPAQUE);
  }

  // 5. Bamboo Grove & Tsukubai Water Basin
  const bambooPositions = [
    [28, 116, 38], [32, 122, 42], [26, 128, 34], [35, 132, 44],
    [30, 138, 36], [42, 134, 40], [46, 140, 35], [50, 126, 38],
    [54, 132, 41], [48, 148, 32], [38, 146, 37], [31, 148, 30],
    [24, 138, 35], [58, 144, 34], [62, 136, 39], [28, 156, 32],
    [36, 158, 36], [44, 158, 33], [52, 154, 37], [58, 118, 35],
  ];
  for (const [bx, bz, height] of bambooPositions) {
    const by = getTerrainHeight(bx, bz) + 1;
    for (let k = 0; k < height; k++) {
      const col = k % 5 === 0 ? 0x38642d : pickPalette(PAL_BAMBOO, bx, by + k, bz);
      grid.set(bx, by + k, bz, col, MAT_OPAQUE, 0.03);
      if (k > height * 0.56 && k % 4 === 2) {
        for (let dz = -2; dz <= 2; dz++) {
          for (let dx = -2; dx <= 2; dx++) {
            const d = Math.abs(dx) + Math.abs(dz);
            if (d > 0 && d <= 2 && hash3(bx + dx, by + k, bz + dz) > 0.45) {
              grid.set(bx + dx, by + k, bz + dz, pickPalette(PAL_BAMBOO_LEAF, bx + dx, by + k, bz + dz), MAT_OPAQUE, 0.03);
            }
          }
        }
      }
    }
  }

  const tsBase = getTerrainHeight(52, 110) + 1;
  grid.fillBox(50, tsBase, 108, 54, tsBase + 2, 112, 0x6e7682, MAT_OPAQUE, 0.04);
  grid.fillBox(51, tsBase + 2, 109, 53, tsBase + 2, 111, 0x4fb9db, MAT_WATER);
  grid.fillBox(49, tsBase, 109, 49, tsBase + 4, 109, 0x5b9343, MAT_OPAQUE);
  grid.fillBox(49, tsBase, 111, 49, tsBase + 4, 111, 0x5b9343, MAT_OPAQUE);

  // 6. Monumental Mother Sakura (O-zakura at 112, 108)
  const sakBase = getTerrainHeight(112, 108);
  const rootTargets = [
    [101, 115], [122, 117], [102, 99], [124, 100],
    [112, 120], [110, 96], [100, 107], [124, 108],
  ];
  for (const [rx, rz] of rootTargets) {
    const ry = getTerrainHeight(rx, rz);
    drawBezierBranch(
      grid,
      [
        { x: 112, y: sakBase + 5, z: 108 },
        { x: (112 + rx) * 0.5, y: sakBase + 3, z: (108 + rz) * 0.5 },
        { x: rx + (112 - rx) * 0.25, y: ry + 1, z: rz + (108 - rz) * 0.25 },
        { x: rx, y: ry - 1, z: rz },
      ],
      2.6,
      0.9,
      PAL_BARK,
      0.05
    );
  }

  drawBezierBranch(
    grid,
    [
      { x: 112, y: sakBase, z: 108 },
      { x: 109, y: sakBase + 10, z: 111 },
      { x: 115, y: sakBase + 20, z: 113 },
      { x: 113, y: sakBase + 28, z: 110 },
    ],
    5.4,
    3.1,
    PAL_BARK,
    0.05
  );

  // Shimenawa sacred rope & white Shide paper
  const shimeY = sakBase + 11;
  for (let a = 0; a < 36; a++) {
    const ang = (a / 36) * Math.PI * 2;
    const sx = Math.round(111 + Math.cos(ang) * 5.0);
    const sz = Math.round(110.5 + Math.sin(ang) * 5.0);
    grid.fillBox(sx, shimeY, sz, sx, shimeY + 1, sz, a % 2 === 0 ? 0xd9b978 : 0xb89352, MAT_OPAQUE);
    if (a % 7 === 0) {
      grid.fillBox(sx, shimeY - 3, sz, sx, shimeY - 1, sz, 0xf8fafc, MAT_OPAQUE);
    }
  }

  const motherBoughs = [
    // 1. Towering Crown
    [
      { x: 113, y: sakBase + 27, z: 110 },
      { x: 110, y: sakBase + 39, z: 107 },
      { x: 115, y: sakBase + 50, z: 109 },
      { x: 117, y: sakBase + 59, z: 111 },
    ],
    // 2. Hero Sweeping Bough over Koi Pond & Taiko Bridge
    [
      { x: 114, y: sakBase + 24, z: 111 },
      { x: 127, y: sakBase + 30, z: 119 },
      { x: 138, y: sakBase + 36, z: 128 },
      { x: 147, y: sakBase + 40, z: 135 },
    ],
    // 3. Bough reaching over Torii Avenue
    [
      { x: 112, y: sakBase + 23, z: 110 },
      { x: 103, y: sakBase + 29, z: 120 },
      { x: 96, y: sakBase + 34, z: 130 },
      { x: 90, y: sakBase + 38, z: 138 },
    ],
    // 4. Bough reaching toward Tea Pavilion
    [
      { x: 112, y: sakBase + 25, z: 108 },
      { x: 102, y: sakBase + 32, z: 98 },
      { x: 94, y: sakBase + 38, z: 91 },
      { x: 87, y: sakBase + 42, z: 85 },
    ],
    // 5. East Bough toward River & Pagoda
    [
      { x: 114, y: sakBase + 25, z: 109 },
      { x: 125, y: sakBase + 32, z: 100 },
      { x: 135, y: sakBase + 38, z: 92 },
      { x: 143, y: sakBase + 41, z: 87 },
    ],
    // 6. Upper Left Crown
    [
      { x: 112, y: sakBase + 40, z: 108 },
      { x: 103, y: sakBase + 48, z: 110 },
      { x: 97, y: sakBase + 53, z: 114 },
      { x: 92, y: sakBase + 56, z: 117 },
    ],
    // 7. Upper Right Crown
    [
      { x: 115, y: sakBase + 41, z: 109 },
      { x: 124, y: sakBase + 48, z: 108 },
      { x: 132, y: sakBase + 52, z: 110 },
      { x: 138, y: sakBase + 55, z: 113 },
    ],
  ];
  for (const pts of motherBoughs) {
    drawBezierBranch(grid, pts, 2.7, 1.0, PAL_BARK, 0.05);
  }

  const motherSprays = [
    [117, 86, 111, 1.65, 1],
    [108, 89, 106, 1.45, 2],
    [126, 84, 113, 1.40, 3],
    [92, 82, 117, 1.35, 4],
    [138, 80, 113, 1.35, 5],
    [115, 76, 118, 1.40, 6],
    [110, 76, 101, 1.35, 7],
    [136, 65, 126, 1.40, 8],
    [147, 66, 135, 1.45, 9],
    [154, 62, 140, 1.15, 10],
    [99, 63, 125, 1.30, 11],
    [90, 64, 138, 1.35, 12],
    [98, 67, 94, 1.25, 13],
    [87, 68, 85, 1.30, 14],
    [132, 67, 94, 1.30, 15],
    [143, 67, 87, 1.25, 16],
  ];
  for (const [cx, cy, cz, sc, seed] of motherSprays) {
    addBlossomSpray(grid, cx, cy, cz, sc, seed);
  }

  // 7. Secondary Sakura Grove & Evergreen Mountain Pines
  const smallSakuras = [
    [54, 182, 0.95, 21],
    [114, 168, 0.92, 22],
    [26, 72, 1.05, 23],
    [88, 52, 1.02, 24],
    [146, 56, 0.98, 25],
    [196, 104, 1.05, 26],
    [186, 148, 0.96, 27],
  ];
  for (const [sx, sz, sc, seed] of smallSakuras) {
    buildSecondarySakura(grid, sx, sz, sc, seed);
  }

  // Mountain pines & cedars along outer ridge (strictly on surrounding slopes, never inside buildings)
  for (let i = 0; i < 75; i++) {
    const ang = (i / 75) * Math.PI * 2 + hash3(i, 1, 2) * 0.08;
    const rad = 92 + hash3(i, 3, 4) * 26;
    const px = Math.round(116 + Math.cos(ang) * rad);
    const pz = Math.round(118 + Math.sin(ang) * rad);
    if (px < 12 || px >= GRID_X - 12 || pz < 12 || pz >= GRID_Z - 12) continue;
    if (getRiverInfo(px, pz).isWater) continue;
    // Keep SW entrance view corridor, Tea Pavilion, Zen Garden & Pagoda clear
    if (Math.hypot(px - 76, pz - 205) < 28) continue;
    if (px >= 20 && px <= 82 && pz >= 42 && pz <= 114) continue;
    if (Math.hypot(px - 186, pz - 76) < 18) continue;
    if (px >= 165 && px <= 185 && pz >= 22 && pz <= 62) continue;
    if (getTerrainHeight(px, pz) < 25) continue;
    const h = 24 + Math.floor(hash3(px, pz, i) * 20);
    buildMountainPine(grid, px, pz, h, i + 100);
  }

  // Azalea shrubs & fallen sakura petals across the valley
  for (let i = 0; i < 42; i++) {
    const sx = 24 + Math.floor(hash3(i, 7, 11) * 190);
    const sz = 24 + Math.floor(hash3(i, 13, 17) * 190);
    if (getRiverInfo(sx, sz).isWater) continue;
    if (sx >= 40 && sx <= 74 && sz >= 50 && sz <= 84) continue;
    if (sx >= 22 && sx <= 44 && sz >= 88 && sz <= 110) continue;
    const sy = getTerrainHeight(sx, sz) + 1;
    if (sy > 32) continue;
    const r = 2.2 + hash3(sx, sz, i) * 1.4;
    grid.fillEllipsoid(sx, sy, sz, r, r * 0.72, r, (x, y, z) => pickPalette([0x3b7844, 0x498c4d, 0x569e57], x, y, z, 40), MAT_OPAQUE, 0.85, 0.04, false);
    grid.set(sx, sy + 1, sz, 0xff9eb5, MAT_OPAQUE);
  }

  for (let z = 14; z < GRID_Z - 14; z++) {
    for (let x = 14; x < GRID_X - 14; x++) {
      if (hash3(x * 17, 99, z * 23) > 0.976) {
        const w = getRiverInfo(x, z);
        if (w.isWater) {
          if (grid.getType(x, w.surfaceY + 1, z) === MAT_AIR) {
            grid.set(x, w.surfaceY + 1, z, pickPalette(PAL_SAKURA_TOP, x, w.surfaceY + 1, z), MAT_OPAQUE);
          }
        } else if (!(x >= 46 && x <= 68 && z >= 56 && z <= 78)) {
          const topY = getTerrainHeight(x, z);
          if (topY < 32 && grid.getType(x, topY + 1, z) === MAT_AIR) {
            grid.set(x, topY + 1, z, pickPalette(PAL_SAKURA_TOP, x, topY + 1, z), MAT_OPAQUE);
          }
        }
      }
    }
  }

  const built = grid.buildChunkedMeshes(60);
  const horizonGroup = buildDistantHorizon();

  const lightAnchors = {
    lanterns: lanternLightAnchors,
    pavilionInside: gridToWorld(57, 32, 67),
    branchChochin: gridToWorld(132, 52, 123),
    pagoda: pagodaLightPos,
    floatingLantern: gridToWorld(146, 19, 150),
  };

  const animatedAnchors = {
    chochins: [
      { pos: gridToWorld(52, 37, 79), length: 4.2, phase: 0.4 },
      { pos: gridToWorld(62, 37, 79), length: 4.2, phase: 1.9 },
      { pos: gridToWorld(132, 57, 123), length: 5.5, phase: 3.1 },
    ],
    shishiOdoshi: gridToWorld(49, tsBase + 4, 110),
    floatingLantern: gridToWorld(146, 18.6, 150),
  };

  // Walkable Fast-Travel Waypoints & Landmarks
  const waypoints = [
    {
      id: 'torii',
      label: 'Torii Approach',
      jp: '鳥居の参道',
      desc: 'The stone lantern avenue leading beneath the monumental Vermilion Torii Gate into the Sakura Valley.',
      pos: gridToWorld(78, getTerrainHeight(78, 196) + 1, 196),
      yaw: -0.15,
      pitch: 0.08,
    },
    {
      id: 'sakura',
      label: 'Mother Sakura',
      jp: '大桜 · 神木',
      desc: 'Stand beneath the cathedral-like canopy of the ancient Ō-zakura wrapped in its sacred shimenawa rope.',
      pos: gridToWorld(100, getTerrainHeight(100, 124) + 1, 124),
      yaw: -0.55,
      pitch: 0.22,
    },
    {
      id: 'pavilion',
      label: 'Tea Pavilion',
      jp: '茶室 · 社',
      desc: 'Walk up the granite stairs onto the cedar veranda and step inside the glowing kumiko shoji sanctuary.',
      pos: gridToWorld(57, 27, 83),
      yaw: 0.0,
      pitch: 0.04,
    },
    {
      id: 'bridge',
      label: 'Taiko Bridge',
      jp: '太鼓橋',
      desc: 'Cross the arched crimson drum bridge suspended above swimming Nishikigoi koi and lotus blossoms.',
      pos: gridToWorld(144, 28, 138),
      yaw: 0.35,
      pitch: -0.08,
    },
    {
      id: 'pagoda',
      label: 'Pagoda Lookout',
      jp: '三重石塔 · 滝',
      desc: 'A high mountain ridge beside the three-tier stone pagoda overlooking the roaring waterfall and distant Mt. Fuji.',
      pos: gridToWorld(183, getTerrainHeight(183, 92) + 1, 92),
      yaw: 0.25,
      pitch: 0.16,
    },
  ];

  return {
    grid,
    ...built,
    horizonGroup,
    lightAnchors,
    animatedAnchors,
    waypoints,
  };
}
