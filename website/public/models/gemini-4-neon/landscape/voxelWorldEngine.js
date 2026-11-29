import * as THREE from 'three';

export const MAT_EMPTY = 0;
export const MAT_MATTE = 1;
export const MAT_LACQUER = 2;
export const MAT_EMISSIVE = 3;
export const MAT_WATER = 4;

export function voxelHash(x, y, z, seed = 0) {
  let n = (x * 374761393 + y * 668265263 + z * 2147483647 + seed * 1274126177) | 0;
  n = (n ^ (n >>> 13)) * 1274126177;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

export class VoxelWorldGrid {
  constructor(sizeX = 224, sizeY = 104, sizeZ = 224) {
    this.sizeX = sizeX;
    this.sizeY = sizeY;
    this.sizeZ = sizeZ;
    this.sliceStride = sizeX * sizeZ;
    this.total = sizeX * sizeY * sizeZ;
    this.data = new Uint32Array(this.total);
    this.jitter = new Uint8Array(this.total);
  }

  set(x, y, z, hexColor, mat = MAT_MATTE, jitterAmt = 0.03) {
    x = Math.round(x);
    y = Math.round(y);
    z = Math.round(z);
    if (x < 0 || x >= this.sizeX || y < 0 || y >= this.sizeY || z < 0 || z >= this.sizeZ) return;
    const idx = x + this.sizeX * z + this.sliceStride * y;
    if (mat === MAT_EMPTY) {
      this.data[idx] = 0;
      this.jitter[idx] = 0;
      return;
    }
    this.data[idx] = ((mat & 0xff) << 24) | (hexColor & 0xffffff);
    this.jitter[idx] = Math.min(255, Math.max(0, Math.round(jitterAmt * 1000)));
  }

  setIfEmpty(x, y, z, hexColor, mat = MAT_MATTE, jitterAmt = 0.03) {
    x = Math.round(x);
    y = Math.round(y);
    z = Math.round(z);
    if (x < 0 || x >= this.sizeX || y < 0 || y >= this.sizeY || z < 0 || z >= this.sizeZ) return;
    const idx = x + this.sizeX * z + this.sliceStride * y;
    if ((this.data[idx] >>> 24) !== MAT_EMPTY) return;
    this.data[idx] = ((mat & 0xff) << 24) | (hexColor & 0xffffff);
    this.jitter[idx] = Math.min(255, Math.max(0, Math.round(jitterAmt * 1000)));
  }

  clear(x, y, z) {
    x = Math.round(x);
    y = Math.round(y);
    z = Math.round(z);
    if (x < 0 || x >= this.sizeX || y < 0 || y >= this.sizeY || z < 0 || z >= this.sizeZ) return;
    const idx = x + this.sizeX * z + this.sliceStride * y;
    this.data[idx] = 0;
    this.jitter[idx] = 0;
  }

  getMat(x, y, z) {
    if (x < 0 || x >= this.sizeX || y < 0 || y >= this.sizeY || z < 0 || z >= this.sizeZ) return MAT_EMPTY;
    return this.data[x + this.sizeX * z + this.sliceStride * y] >>> 24;
  }

  isOpaque(x, y, z) {
    if (x < 0 || x >= this.sizeX || y < 0 || y >= this.sizeY || z < 0 || z >= this.sizeZ) return false;
    const m = this.data[x + this.sizeX * z + this.sliceStride * y] >>> 24;
    return m === MAT_MATTE || m === MAT_LACQUER || m === MAT_EMISSIVE;
  }

  fillBox(x0, y0, z0, x1, y1, z1, hexColor, mat = MAT_MATTE, jitterAmt = 0.03) {
    const minX = Math.max(0, Math.round(Math.min(x0, x1)));
    const maxX = Math.min(this.sizeX - 1, Math.round(Math.max(x0, x1)));
    const minY = Math.max(0, Math.round(Math.min(y0, y1)));
    const maxY = Math.min(this.sizeY - 1, Math.round(Math.max(y0, y1)));
    const minZ = Math.max(0, Math.round(Math.min(z0, z1)));
    const maxZ = Math.min(this.sizeZ - 1, Math.round(Math.max(z0, z1)));

    const isFn = typeof hexColor === 'function';
    for (let y = minY; y <= maxY; y++) {
      for (let z = minZ; z <= maxZ; z++) {
        for (let x = minX; x <= maxX; x++) {
          const color = isFn ? hexColor(x, y, z) : hexColor;
          if (color !== null && color !== undefined) {
            this.set(x, y, z, color, mat, jitterAmt);
          }
        }
      }
    }
  }

  fillEllipsoid(cx, cy, cz, rx, ry, rz, colorFn, mat = MAT_MATTE, jitterAmt = 0.04, onlyIfEmpty = false) {
    const minX = Math.max(0, Math.floor(cx - rx - 1));
    const maxX = Math.min(this.sizeX - 1, Math.ceil(cx + rx + 1));
    const minY = Math.max(0, Math.floor(cy - ry - 1));
    const maxY = Math.min(this.sizeY - 1, Math.ceil(cy + ry + 1));
    const minZ = Math.max(0, Math.floor(cz - rz - 1));
    const maxZ = Math.min(this.sizeZ - 1, Math.ceil(cz + rz + 1));

    const isFn = typeof colorFn === 'function';
    for (let y = minY; y <= maxY; y++) {
      const dy = (y - cy) / ry;
      const dy2 = dy * dy;
      if (dy2 > 1.0) continue;
      for (let z = minZ; z <= maxZ; z++) {
        const dz = (z - cz) / rz;
        const dyz2 = dy2 + dz * dz;
        if (dyz2 > 1.0) continue;
        for (let x = minX; x <= maxX; x++) {
          const dx = (x - cx) / rx;
          const distSq = dyz2 + dx * dx;
          if (distSq <= 1.0) {
            const color = isFn ? colorFn(x, y, z, distSq, dx, dy, dz) : colorFn;
            if (color !== null && color !== undefined) {
              if (onlyIfEmpty) this.setIfEmpty(x, y, z, color, mat, jitterAmt);
              else this.set(x, y, z, color, mat, jitterAmt);
            }
          }
        }
      }
    }
  }

  drawTaperedSegment(p0, p1, r0, r1, colorFn, mat = MAT_MATTE, jitterAmt = 0.04) {
    const dx = p1.x - p0.x;
    const dy = p1.y - p0.y;
    const dz = p1.z - p0.z;
    const length = Math.hypot(dx, dy, dz);
    const steps = Math.max(2, Math.ceil(length * 2.1));
    const isFn = typeof colorFn === 'function';

    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const cx = p0.x + dx * t;
      const cy = p0.y + dy * t;
      const cz = p0.z + dz * t;
      const r = r0 + (r1 - r0) * t;
      const r2 = r * r;
      const ir = Math.ceil(r + 0.5);

      for (let oy = -ir; oy <= ir; oy++) {
        const vy = Math.round(cy + oy);
        if (vy < 0 || vy >= this.sizeY) continue;
        const dvy = vy - cy;
        for (let oz = -ir; oz <= ir; oz++) {
          const vz = Math.round(cz + oz);
          if (vz < 0 || vz >= this.sizeZ) continue;
          const dvz = vz - cz;
          for (let ox = -ir; ox <= ir; ox++) {
            const vx = Math.round(cx + ox);
            if (vx < 0 || vx >= this.sizeX) continue;
            const dvx = vx - cx;
            if (dvx * dvx + dvy * dvy + dvz * dvz <= r2) {
              const c = isFn ? colorFn(vx, vy, vz, t) : colorFn;
              if (c !== null && c !== undefined) this.set(vx, vy, vz, c, mat, jitterAmt);
            }
          }
        }
      }
    }
  }

  drawCylinderY(cx, y0, y1, cz, r0, r1, colorFn, mat = MAT_MATTE, jitterAmt = 0.03) {
    const minY = Math.max(0, Math.round(Math.min(y0, y1)));
    const maxY = Math.min(this.sizeY - 1, Math.round(Math.max(y0, y1)));
    const span = Math.max(1, maxY - minY);
    const isFn = typeof colorFn === 'function';

    for (let y = minY; y <= maxY; y++) {
      const t = (y - minY) / span;
      const r = r0 + (r1 - r0) * t;
      const ir = Math.ceil(r + 0.5);
      for (let dz = -ir; dz <= ir; dz++) {
        for (let dx = -ir; dx <= ir; dx++) {
          if (dx * dx + dz * dz <= r * r + 0.15) {
            const vx = Math.round(cx + dx);
            const vz = Math.round(cz + dz);
            const col = isFn ? colorFn(vx, y, vz, t) : colorFn;
            if (col !== null && col !== undefined) this.set(vx, y, vz, col, mat, jitterAmt);
          }
        }
      }
    }
  }
}

// ============================================================
// Walkability Sampler (Handles walking UNDER Torii, Sakura & Tea House Roof!)
// ============================================================
export function sampleWalkableFloor(grid, worldX, worldZ, currentFootGridY, voxelScale) {
  const gx = Math.round(worldX / voxelScale + grid.sizeX * 0.5);
  const gz = Math.round(worldZ / voxelScale + grid.sizeZ * 0.5);

  if (gx < 4 || gx >= grid.sizeX - 4 || gz < 4 || gz >= grid.sizeZ - 4) {
    return { walkable: false, floorY: currentFootGridY, isWater: false };
  }

  const maxStepUp = 4; // Can smoothly climb up to 4 voxels (1.0m) in a single stride
  const headClearance = 6; // Needs 6 empty voxels (1.5m) of headroom
  const startY = Math.min(grid.sizeY - headClearance - 2, Math.floor(currentFootGridY + maxStepUp));

  for (let y = startY; y >= 4; y--) {
    if (!grid.isOpaque(gx, y, gz)) continue;

    // If the voxel directly above is water, block walking into deep lake
    if (grid.getMat(gx, y + 1, gz) === MAT_WATER) {
      return { walkable: false, floorY: y + 1, isWater: true };
    }

    // Check clear headroom above floor voxel y
    let clear = true;
    for (let h = 1; h <= headClearance; h++) {
      const m = grid.getMat(gx, y + h, gz);
      if (m !== MAT_EMPTY) {
        clear = false;
        break;
      }
    }
    if (clear) {
      return { walkable: true, floorY: y + 1, isWater: false };
    }
  }

  return { walkable: false, floorY: currentFootGridY, isWater: false };
}

// Face definitions
const FACES = [
  {
    dir: [1, 0, 0], uAxis: [0, 0, -1], vAxis: [0, 1, 0],
    corners: [[1,0,1,-1,-1,0,0],[1,0,0,1,-1,1,0],[1,1,0,1,1,1,1],[1,1,1,-1,1,0,1]],
  },
  {
    dir: [-1, 0, 0], uAxis: [0, 0, 1], vAxis: [0, 1, 0],
    corners: [[0,0,0,-1,-1,0,0],[0,0,1,1,-1,1,0],[0,1,1,1,1,1,1],[0,1,0,-1,1,0,1]],
  },
  {
    dir: [0, 1, 0], uAxis: [1, 0, 0], vAxis: [0, 0, -1],
    corners: [[0,1,1,-1,-1,0,0],[1,1,1,1,-1,1,0],[1,1,0,1,1,1,1],[0,1,0,-1,1,0,1]],
  },
  {
    dir: [0, -1, 0], uAxis: [1, 0, 0], vAxis: [0, 0, 1],
    corners: [[0,0,0,-1,-1,0,0],[1,0,0,1,-1,1,0],[1,0,1,1,1,1,1],[0,0,1,-1,1,0,1]],
  },
  {
    dir: [0, 0, 1], uAxis: [1, 0, 0], vAxis: [0, 1, 0],
    corners: [[0,0,1,-1,-1,0,0],[1,0,1,1,-1,1,0],[1,1,1,1,1,1,1],[0,1,1,-1,1,0,1]],
  },
  {
    dir: [0, 0, -1], uAxis: [-1, 0, 0], vAxis: [0, 1, 0],
    corners: [[1,0,0,-1,-1,0,0],[0,0,0,1,-1,1,0],[0,1,0,1,1,1,1],[1,1,0,-1,1,0,1]],
  },
];

const AO_CURVE = [0.50, 0.70, 0.86, 1.0];
const FACE_SHADE = [0.97, 0.94, 1.03, 0.76, 0.99, 0.92];

function createBucket() {
  return { positions: [], normals: [], colors: [], faceUvs: [], indices: [], vertexCount: 0 };
}

function finalizeGeometry(bucket) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(bucket.positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(bucket.normals, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(bucket.colors, 3));
  geo.setAttribute('aFaceUv', new THREE.Float32BufferAttribute(bucket.faceUvs, 2));
  geo.setIndex(bucket.indices);
  geo.computeBoundingSphere();
  return geo;
}

function computeSkyHeightMap(grid) {
  const sx = grid.sizeX, sy = grid.sizeY, sz = grid.sizeZ;
  const maxYMap = new Int16Array(sx * sz);
  maxYMap.fill(-1);
  const data = grid.data;
  const slice = grid.sliceStride;
  for (let z = 0; z < sz; z++) {
    const rowOff = z * sx;
    for (let x = 0; x < sx; x++) {
      for (let y = sy - 1; y >= 0; y--) {
        const m = data[x + rowOff + y * slice] >>> 24;
        if (m === MAT_MATTE || m === MAT_LACQUER || m === MAT_EMISSIVE) {
          maxYMap[x + rowOff] = y;
          break;
        }
      }
    }
  }
  return maxYMap;
}

function sampleSoftSkyFactor(maxYMap, sx, sz, x, y, z) {
  let occluded = 0;
  const offsets = [[0,0],[4,0],[-4,0],[0,4],[0,-4],[3,3],[-3,-3]];
  for (let i = 0; i < offsets.length; i++) {
    const cx = x + offsets[i][0];
    const cz = z + offsets[i][1];
    if (cx < 0 || cx >= sx || cz < 0 || cz >= sz) continue;
    const topY = maxYMap[cx + cz * sx];
    if (topY > y + 2) {
      occluded += (topY - y) < 16 ? 1.0 : 0.65;
    }
  }
  return 1.0 - (occluded / offsets.length) * 0.25;
}

function applyVoxelLandscapeShader(material, options = {}) {
  const { bevelStrength = 0.07, enableCaustics = false, waterUniforms = null, waterLevelWorldY = 3.6 } = options;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uBevelStrength = { value: bevelStrength };
    if (enableCaustics && waterUniforms) {
      shader.uniforms.uTime = waterUniforms.uTime;
      shader.uniforms.uWaterY = { value: waterLevelWorldY };
      shader.uniforms.uCausticStrength = waterUniforms.uCausticStrength;
    }
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute vec2 aFaceUv;
        varying vec2 vFaceUv;
        varying vec3 vWorldPos;
        varying vec3 vWorldNorm;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vFaceUv = aFaceUv;
        vWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vWorldNorm = normalize(mat3(modelMatrix) * objectNormal);`
      );

    const causticDecl = enableCaustics
      ? `uniform float uTime; uniform float uWaterY; uniform float uCausticStrength;`
      : '';
    const causticSnippet = enableCaustics
      ? `
        if (vWorldPos.y < uWaterY - 0.1 && vWorldPos.y > 0.5 && vWorldNorm.y > 0.25) {
          float w1 = sin(vWorldPos.x * 2.4 + uTime * 1.65) * cos(vWorldPos.z * 2.3 - uTime * 1.35);
          float w2 = sin((vWorldPos.x - vWorldPos.z) * 2.9 - uTime * 1.9);
          float net = pow(max(0.0, 1.0 - abs(w1 + w2 * 0.6)), 3.2);
          diffuseColor.rgb += vec3(0.2, 0.33, 0.35) * net * uCausticStrength;
        }`
      : '';

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uBevelStrength;
        ${causticDecl}
        varying vec2 vFaceUv;
        varying vec3 vWorldPos;
        varying vec3 vWorldNorm;`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        {
          vec2 edgeDist = min(vFaceUv, 1.0 - vFaceUv);
          float minEdge = min(edgeDist.x, edgeDist.y);
          float bevelShade = mix(1.0 - uBevelStrength, 1.0, smoothstep(0.0, 0.08, minEdge));
          float lip = smoothstep(0.03, 0.08, minEdge) * (1.0 - smoothstep(0.08, 0.16, minEdge));
          diffuseColor.rgb *= bevelShade + lip * (uBevelStrength * 0.28);
          ${causticSnippet}
        }`
      );
  };
  material.customProgramCacheKey = () => `landscape-voxel-${bevelStrength}-${enableCaustics ? 'c' : 'n'}`;
  return material;
}

function createLakeWaterMaterial(waterUniforms) {
  const mat = new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.66,
    roughness: 0.16,
    metalness: 0.04,
    clearcoat: 0.35,
    clearcoatRoughness: 0.18,
    reflectivity: 0.5,
    depthWrite: false,
    side: THREE.FrontSide,
  });

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = waterUniforms.uTime;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        varying vec3 vWorldPos;
        varying float vIsTop;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vIsTop = step(0.5, normal.y);
        if (vIsTop > 0.5) {
          float w = sin(position.x * 0.9 + uTime * 1.7) * cos(position.z * 0.85 - uTime * 1.35) * 0.05;
          float w2 = sin((position.x + position.z) * 1.5 - uTime * 2.2) * 0.028;
          transformed.y += w + w2 - 0.1;
        }
        vWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        varying vec3 vWorldPos;
        varying float vIsTop;`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        if (vIsTop > 0.5) {
          float c1 = sin(vWorldPos.x * 1.85 + uTime * 1.5) * sin(vWorldPos.z * 1.75 - uTime * 1.25);
          float shimmer = smoothstep(0.6, 0.98, c1) * 0.15;
          diffuseColor.rgb += vec3(shimmer * 0.78, shimmer * 0.95, shimmer);
        }`
      );
  };
  mat.customProgramCacheKey = () => 'landscape-water-v1';
  return mat;
}

// ============================================================
// Chunked World Mesher (4x4 spatial chunks for smooth frustum culling!)
// ============================================================
export function buildChunkedWorldMeshes(grid, voxelScale = 0.25, waterGridY = 14) {
  const sx = grid.sizeX, sy = grid.sizeY, sz = grid.sizeZ;
  const maxYMap = computeSkyHeightMap(grid);
  const tempColor = new THREE.Color();
  const offsetX = sx * 0.5;
  const offsetZ = sz * 0.5;
  const data = grid.data;
  const jitterArr = grid.jitter;
  const slice = grid.sliceStride;

  const CHUNKS_X = 4;
  const CHUNKS_Z = 4;
  const chunkW = Math.ceil(sx / CHUNKS_X);
  const chunkD = Math.ceil(sz / CHUNKS_Z);

  const waterUniforms = {
    uTime: { value: 0 },
    uCausticStrength: { value: 1.1 },
  };

  const matteMaterial = applyVoxelLandscapeShader(
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.87, metalness: 0.02 }),
    { bevelStrength: 0.072, enableCaustics: true, waterUniforms, waterLevelWorldY: (waterGridY + 1) * voxelScale }
  );

  const lacquerMaterial = applyVoxelLandscapeShader(
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.12 }),
    { bevelStrength: 0.055, enableCaustics: false }
  );

  const emissiveMaterial = new THREE.MeshStandardMaterial({
    vertexColors: true,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 1.15,
    roughness: 0.3,
    metalness: 0.0,
    toneMapped: false,
  });
  emissiveMaterial.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
      totalEmissiveRadiance *= diffuseColor.rgb;`
    );
  };
  emissiveMaterial.customProgramCacheKey = () => 'landscape-emissive-v1';

  const waterMaterial = createLakeWaterMaterial(waterUniforms);

  const group = new THREE.Group();
  group.name = 'voxel-world';

  const globalEmissive = createBucket();
  const globalWater = createBucket();
  let totalMatteVerts = 0;
  let totalLacquerVerts = 0;

  for (let cz = 0; cz < CHUNKS_Z; cz++) {
    const z0 = cz * chunkD;
    const z1 = Math.min(sz, z0 + chunkD);
    for (let cx = 0; cx < CHUNKS_X; cx++) {
      const x0 = cx * chunkW;
      const x1 = Math.min(sx, x0 + chunkW);

      const matteBucket = createBucket();
      const lacquerBucket = createBucket();

      for (let y = 0; y < sy; y++) {
        const yOff = y * slice;
        for (let z = z0; z < z1; z++) {
          const yzOff = yOff + z * sx;
          for (let x = x0; x < x1; x++) {
            const idx = x + yzOff;
            const raw = data[idx];
            if (raw === 0) continue;

            const mat = raw >>> 24;
            const bucket =
              mat === MAT_MATTE ? matteBucket :
              mat === MAT_LACQUER ? lacquerBucket :
              mat === MAT_EMISSIVE ? globalEmissive :
              mat === MAT_WATER ? globalWater : null;
            if (!bucket) continue;

            const hex = raw & 0xffffff;
            const jitterVal = jitterArr[idx] / 1000;
            let baseR = 0, baseG = 0, baseB = 0;
            let colorReady = false;
            let skyFactor = 1.0;

            for (let f = 0; f < 6; f++) {
              const face = FACES[f];
              const nx = x + face.dir[0];
              const ny = y + face.dir[1];
              const nz = z + face.dir[2];

              // Cull unseen bottom faces and outer subterranean world-border skirt faces!
              if (f === 3 && y === 0) continue;
              if (nx < 0 || nx >= sx || nz < 0 || nz >= sz) {
                if (mat === MAT_WATER) continue; // Seamless merge into horizon lake
                if (y <= waterGridY + 4) continue; // Hidden seamlessly inside surrounding foothills
              }

              const neighborMat = grid.getMat(nx, ny, nz);
              if (mat === MAT_WATER) {
                if (neighborMat !== MAT_EMPTY) continue;
                if (f === 3) continue;
              } else {
                if (neighborMat === MAT_MATTE || neighborMat === MAT_LACQUER || neighborMat === MAT_EMISSIVE) {
                  continue;
                }
              }

              if (!colorReady) {
                tempColor.setHex(hex);
                if (jitterVal > 0 && mat !== MAT_EMISSIVE) {
                  const h = (voxelHash(x, y, z, 11) - 0.5) * 2.0 * jitterVal;
                  const hWarm = (voxelHash(x, y, z, 37) - 0.5) * jitterVal * 0.45;
                  tempColor.r = Math.min(1, Math.max(0, tempColor.r * (1 + h + hWarm)));
                  tempColor.g = Math.min(1, Math.max(0, tempColor.g * (1 + h)));
                  tempColor.b = Math.min(1, Math.max(0, tempColor.b * (1 + h - hWarm)));
                }
                baseR = tempColor.r;
                baseG = tempColor.g;
                baseB = tempColor.b;
                if (mat !== MAT_EMISSIVE && mat !== MAT_WATER) {
                  skyFactor = sampleSoftSkyFactor(maxYMap, sx, sz, x, y, z);
                }
                colorReady = true;
              }

              const vBase = bucket.vertexCount;
              const aoValues = [3, 3, 3, 3];
              const faceMul = (mat === MAT_EMISSIVE || mat === MAT_WATER) ? 1.0 : FACE_SHADE[f];

              for (let c = 0; c < 4; c++) {
                const corner = face.corners[c];
                bucket.positions.push(
                  (x + corner[0] - offsetX) * voxelScale,
                  (y + corner[1]) * voxelScale,
                  (z + corner[2] - offsetZ) * voxelScale
                );
                bucket.normals.push(face.dir[0], face.dir[1], face.dir[2]);
                bucket.faceUvs.push(corner[5], corner[6]);

                let aoFactor = 1.0;
                if (mat !== MAT_EMISSIVE && mat !== MAT_WATER) {
                  const su = corner[3], sv = corner[4];
                  const s1 = grid.isOpaque(nx + face.uAxis[0] * su, ny + face.uAxis[1] * su, nz + face.uAxis[2] * su) ? 1 : 0;
                  const s2 = grid.isOpaque(nx + face.vAxis[0] * sv, ny + face.vAxis[1] * sv, nz + face.vAxis[2] * sv) ? 1 : 0;
                  const cr = grid.isOpaque(
                    nx + face.uAxis[0] * su + face.vAxis[0] * sv,
                    ny + face.uAxis[1] * su + face.vAxis[1] * sv,
                    nz + face.uAxis[2] * su + face.vAxis[2] * sv
                  ) ? 1 : 0;
                  const ao = (s1 && s2) ? 0 : (3 - (s1 + s2 + cr));
                  aoValues[c] = ao;
                  aoFactor = AO_CURVE[ao] * skyFactor;
                }
                const shade = aoFactor * faceMul;
                bucket.colors.push(baseR * shade, baseG * shade, baseB * shade);
              }

              if (aoValues[0] + aoValues[2] > aoValues[1] + aoValues[3]) {
                bucket.indices.push(vBase, vBase + 1, vBase + 2, vBase, vBase + 2, vBase + 3);
              } else {
                bucket.indices.push(vBase + 1, vBase + 2, vBase + 3, vBase + 1, vBase + 3, vBase);
              }
              bucket.vertexCount += 4;
            }
          }
        }
      }

      if (matteBucket.vertexCount > 0) {
        const m = new THREE.Mesh(finalizeGeometry(matteBucket), matteMaterial);
        m.castShadow = true;
        m.receiveShadow = true;
        m.name = `chunk-matte-${cx}-${cz}`;
        group.add(m);
        totalMatteVerts += matteBucket.vertexCount;
      }
      if (lacquerBucket.vertexCount > 0) {
        const m = new THREE.Mesh(finalizeGeometry(lacquerBucket), lacquerMaterial);
        m.castShadow = true;
        m.receiveShadow = true;
        m.name = `chunk-lacquer-${cx}-${cz}`;
        group.add(m);
        totalLacquerVerts += lacquerBucket.vertexCount;
      }
    }
  }

  const emissiveMesh = new THREE.Mesh(finalizeGeometry(globalEmissive), emissiveMaterial);
  emissiveMesh.name = 'world-emissive';
  group.add(emissiveMesh);

  const waterMesh = new THREE.Mesh(finalizeGeometry(globalWater), waterMaterial);
  waterMesh.receiveShadow = true;
  waterMesh.renderOrder = 2;
  waterMesh.name = 'world-water';
  group.add(waterMesh);

  return {
    group,
    waterMesh,
    materials: { matte: matteMaterial, lacquer: lacquerMaterial, emissive: emissiveMaterial, water: waterMaterial },
    waterUniforms,
    stats: {
      matteVerts: totalMatteVerts,
      lacquerVerts: totalLacquerVerts,
      emissiveVerts: globalEmissive.vertexCount,
      waterVerts: globalWater.vertexCount,
    },
  };
}

// ============================================================
// Seamless Distant Voxel Foothills, Endless Mirror Lake & Snow-Capped Mt. Fuji!
// ============================================================
export function buildHorizonEnvironment(scene, halfPlayableWorld = 28.0, waterWorldY = 3.65) {
  const horizonGroup = new THREE.Group();
  horizonGroup.name = 'horizon-environment';
  scene.add(horizonGroup);

  // 1. Seamless Distant Mirror Lake & Valley Floor Plane extending to horizon (r = 280m)
  const lakeGeo = new THREE.RingGeometry(0.1, 290, 64);
  lakeGeo.rotateX(-Math.PI / 2);
  const outerWaterMat = new THREE.MeshPhysicalMaterial({
    color: 0x4aa8ad,
    roughness: 0.22,
    metalness: 0.05,
    clearcoat: 0.3,
    clearcoatRoughness: 0.22,
    transparent: true,
    opacity: 0.92,
  });
  const outerLake = new THREE.Mesh(lakeGeo, outerWaterMat);
  outerLake.position.y = waterWorldY - 0.12;
  outerLake.receiveShadow = true;
  horizonGroup.add(outerLake);

  // Solid deep lakebed beneath outer lake so fog blends seamlessly from every angle
  const bedGeo = new THREE.CircleGeometry(295, 48);
  bedGeo.rotateX(-Math.PI / 2);
  const bedMat = new THREE.MeshStandardMaterial({ color: 0x355c56, roughness: 0.95 });
  const lakeBed = new THREE.Mesh(bedGeo, bedMat);
  lakeBed.position.y = waterWorldY - 2.2;
  horizonGroup.add(lakeBed);

  // 2. Terraced Stepped-Voxel Foothills, Distant Pine Ridges, Distant Sakura Groves & Iconic Mt. Fuji!
  const cols = [];
  const tempCol = new THREE.Color();

  // Helper to push a stepped voxel terrain column
  const pushCol = (wx, wz, topY, width, hex) => {
    cols.push({ wx, wz, topY, width, hex });
  };

  // Ring A: Immediate lush grassy foothills seamlessly hugging the 56x56m playable valley!
  // Leave the south-southeast bay open so the Mirror Lake flows gracefully to the distant horizon!
  const stepA = 3.2;
  for (let wz = -68; wz <= 68; wz += stepA) {
    for (let wx = -68; wx <= 68; wx += stepA) {
      // Skip inside the playable 56x56m square (leave small overlap on land edges for zero seams)
      if (Math.abs(wx) < halfPlayableWorld - 1.2 && Math.abs(wz) < halfPlayableWorld - 1.2) continue;

      const dist = Math.hypot(wx, wz);
      if (dist > 68) continue;

      // Keep the southern lake outlet open (wz > 20 && wx > -6 && wx < 28)
      const isSouthLakeBay = wz > 20 && wx > -8 && wx < 34;
      if (isSouthLakeBay) continue;

      const edgeDist = Math.max(Math.abs(wx) - halfPlayableWorld, Math.abs(wz) - halfPlayableWorld);
      const wave = Math.sin(wx * 0.08) * Math.cos(wz * 0.07) * 2.5 + Math.sin((wx + wz) * 0.05) * 2.2;

      // Northern mountains rise more dramatically behind the waterfall & pagoda
      const northBoost = wz < -18 ? Math.max(0, (-18 - wz) * 0.34) : 0;
      const westBoost = wx < -22 ? Math.max(0, (-22 - wx) * 0.22) : 0;
      const eastBoost = wx > 22 && wz < 16 ? Math.max(0, (wx - 22) * 0.26) : 0;

      const h = Math.max(
        waterWorldY + 0.8,
        4.3 + Math.max(0, edgeDist) * 0.22 + northBoost + westBoost + eastBoost + wave
      );
      const quantizedH = Math.round(h * 1.25) / 1.25;

      const rnd = voxelHash(Math.round(wx), Math.round(quantizedH), Math.round(wz), 201);
      let hex = rnd > 0.65 ? 0x5c8b49 : rnd > 0.3 ? 0x4c793e : 0x3e6835;
      // Distant pastel sakura tree clusters dotting the surrounding hills!
      if (rnd > 0.90 && edgeDist > 3 && quantizedH < 18) {
        hex = rnd > 0.95 ? 0xf7b9cc : 0xeb9ab4;
      } else if (quantizedH > 16) {
        hex = rnd > 0.5 ? 0x4b635a : 0x3f544e;
      }

      pushCol(wx, wz, quantizedH, stepA + 0.08, hex);
    }
  }

  // Ring B: Majestic Distant Layered Voxel Mountain Range (r = 70m .. 168m)
  const stepB = 8.5;
  for (let wz = -165; wz <= 145; wz += stepB) {
    for (let wx = -165; wx <= 165; wx += stepB) {
      const dist = Math.hypot(wx, wz);
      if (dist < 66 || dist > 172) continue;

      // Leave southern misty bay horizon lower so sunlight streams across the lake
      if (wz > 55 && wx > -35 && wx < 55) continue;

      // Multi-ridge Japanese Alps mountain profile
      const ridge1 = Math.sin(wx * 0.035 + wz * 0.02) * 0.5 + 0.5;
      const ridge2 = Math.cos(wx * 0.055 - wz * 0.045) * 0.5 + 0.5;
      const radialRise = Math.min(1, (dist - 66) / 65);
      const northScale = wz < 0 ? 1.35 : 0.72;
      const peakH = (8 + radialRise * 32 * ridge1 * (0.55 + 0.65 * ridge2)) * northScale;
      const quantizedH = Math.round(peakH / 2.0) * 2.0;

      if (quantizedH < 5) continue;

      const rnd = voxelHash(Math.round(wx), 1, Math.round(wz), 305);
      let hex;
      if (quantizedH > 32) hex = 0xe8ecf4; // Snow-dusted high alpine crests!
      else if (quantizedH > 24) hex = 0x5d6d82; // Cool slate blue-grey granite
      else if (quantizedH > 15) hex = 0x45605c; // Misty pine forest
      else hex = rnd > 0.92 ? 0xe7a7bc : 0x476c4c;

      pushCol(wx, wz, quantizedH, stepB + 0.15, hex);
    }
  }

  // Hero Landmark on the Northern Horizon: Snow-Capped Voxel Mt. Fuji (Fuji-san)!
  // Positioned majestically behind the Sakura & Pagoda gap so it frames the valley vista!
  const fujiX = 6;
  const fujiZ = -132;
  const fujiR = 58;
  const fujiH = 82;
  const fujiStep = 4.5;
  for (let dz = -fujiR; dz <= fujiR; dz += fujiStep) {
    for (let dx = -fujiR; dx <= fujiR; dx += fujiStep) {
      const r = Math.hypot(dx, dz);
      if (r > fujiR) continue;
      // Authentic concave sweeping Fuji volcanic silhouette with flat summit caldera!
      const u = r / fujiR;
      let h = fujiH * Math.pow(Math.max(0, 1.0 - u), 1.48);
      h = Math.min(h, fujiH * 0.92); // Iconic flat volcanic summit crown!
      const qh = Math.round(h / 2.2) * 2.2;
      if (qh < 8) continue;

      // Scalloped iconic snow cap descending along radial gullies!
      const ang = Math.atan2(dz, dx);
      const snowLine = fujiH * 0.56 + Math.sin(ang * 9) * 3.8 + Math.cos(ang * 5) * 2.4;
      let hex;
      if (qh >= snowLine) {
        hex = qh > snowLine + 5 ? 0xf7f9ff : 0xe4ebf7; // Crisp sunlit snow cap
      } else if (qh > snowLine - 8) {
        hex = 0x627292; // Blue-violet volcanic slope
      } else {
        hex = 0x4a5e78; // Atmospheric indigo mountain base
      }
      pushCol(fujiX + dx, fujiZ + dz, qh, fujiStep + 0.12, hex);
    }
  }

  // Build single ultra-fast InstancedMesh for ALL horizon terrain & Mt. Fuji!
  const boxGeo = new THREE.BoxGeometry(1, 1, 1);
  const mountainMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.92,
    metalness: 0.0,
  });
  const instMesh = new THREE.InstancedMesh(boxGeo, mountainMat, cols.length);
  instMesh.receiveShadow = false;
  instMesh.castShadow = false;

  const dummy = new THREE.Object3D();
  for (let i = 0; i < cols.length; i++) {
    const c = cols[i];
    const baseY = waterWorldY - 3.0;
    const height = Math.max(1.0, c.topY - baseY);
    dummy.position.set(c.wx, baseY + height * 0.5, c.wz);
    dummy.scale.set(c.width, height, c.width);
    dummy.updateMatrix();
    instMesh.setMatrixAt(i, dummy.matrix);
    tempCol.setHex(c.hex);
    instMesh.setColorAt(i, tempCol);
  }
  instMesh.instanceMatrix.needsUpdate = true;
  instMesh.instanceColor.needsUpdate = true;
  horizonGroup.add(instMesh);

  return { group: horizonGroup, outerWaterMat };
}
