import * as THREE from 'three';

export const MAT_EMPTY = 0;
export const MAT_MATTE = 1;
export const MAT_LACQUER = 2;
export const MAT_EMISSIVE = 3;
export const MAT_WATER = 4;

// Deterministic hash for natural per-voxel organic color variation
export function voxelHash(x, y, z, seed = 0) {
  let n = (x * 374761393 + y * 668265263 + z * 2147483647 + seed * 1274126177) | 0;
  n = (n ^ (n >>> 13)) * 1274126177;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

export class VoxelGrid {
  constructor(sizeX = 120, sizeY = 96, sizeZ = 120) {
    this.sizeX = sizeX;
    this.sizeY = sizeY;
    this.sizeZ = sizeZ;
    this.sliceStride = sizeX * sizeZ;
    this.total = sizeX * sizeY * sizeZ;
    // Lower 24 bits: 0xRRGGBB (sRGB); Upper 8 bits: material ID (0..4)
    this.data = new Uint32Array(this.total);
    // Optional subtle jitter amount (0..255 => 0..0.255)
    this.jitter = new Uint8Array(this.total);
  }

  inBounds(x, y, z) {
    return (
      x >= 0 && x < this.sizeX &&
      y >= 0 && y < this.sizeY &&
      z >= 0 && z < this.sizeZ
    );
  }

  index(x, y, z) {
    return x + this.sizeX * z + this.sliceStride * y;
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
              if (onlyIfEmpty) {
                this.setIfEmpty(x, y, z, color, mat, jitterAmt);
              } else {
                this.set(x, y, z, color, mat, jitterAmt);
              }
            }
          }
        }
      }
    }
  }

  drawTaperedSegment(p0, p1, r0, r1, colorFn, mat = MAT_MATTE, jitterAmt = 0.04, onlyIfEmpty = false) {
    const dx = p1.x - p0.x;
    const dy = p1.y - p0.y;
    const dz = p1.z - p0.z;
    const length = Math.hypot(dx, dy, dz);
    const steps = Math.max(2, Math.ceil(length * 2.2));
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
              if (c !== null && c !== undefined) {
                if (onlyIfEmpty) {
                  this.setIfEmpty(vx, vy, vz, c, mat, jitterAmt);
                } else {
                  this.set(vx, vy, vz, c, mat, jitterAmt);
                }
              }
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
            if (col !== null && col !== undefined) {
              this.set(vx, y, vz, col, mat, jitterAmt);
            }
          }
        }
      }
    }
  }
}

// 6 face definitions: normal, tangent axes, and 4 CCW corners [ox, oy, oz, su, sv, u, v]
const FACES = [
  {
    dir: [1, 0, 0],
    uAxis: [0, 0, -1],
    vAxis: [0, 1, 0],
    corners: [
      [1, 0, 1, -1, -1, 0, 0],
      [1, 0, 0,  1, -1, 1, 0],
      [1, 1, 0,  1,  1, 1, 1],
      [1, 1, 1, -1,  1, 0, 1],
    ],
  },
  {
    dir: [-1, 0, 0],
    uAxis: [0, 0, 1],
    vAxis: [0, 1, 0],
    corners: [
      [0, 0, 0, -1, -1, 0, 0],
      [0, 0, 1,  1, -1, 1, 0],
      [0, 1, 1,  1,  1, 1, 1],
      [0, 1, 0, -1,  1, 0, 1],
    ],
  },
  {
    dir: [0, 1, 0],
    uAxis: [1, 0, 0],
    vAxis: [0, 0, -1],
    corners: [
      [0, 1, 1, -1, -1, 0, 0],
      [1, 1, 1,  1, -1, 1, 0],
      [1, 1, 0,  1,  1, 1, 1],
      [0, 1, 0, -1,  1, 0, 1],
    ],
  },
  {
    dir: [0, -1, 0],
    uAxis: [1, 0, 0],
    vAxis: [0, 0, 1],
    corners: [
      [0, 0, 0, -1, -1, 0, 0],
      [1, 0, 0,  1, -1, 1, 0],
      [1, 0, 1,  1,  1, 1, 1],
      [0, 0, 1, -1,  1, 0, 1],
    ],
  },
  {
    dir: [0, 0, 1],
    uAxis: [1, 0, 0],
    vAxis: [0, 1, 0],
    corners: [
      [0, 0, 1, -1, -1, 0, 0],
      [1, 0, 1,  1, -1, 1, 0],
      [1, 1, 1,  1,  1, 1, 1],
      [0, 1, 1, -1,  1, 0, 1],
    ],
  },
  {
    dir: [0, 0, -1],
    uAxis: [-1, 0, 0],
    vAxis: [0, 1, 0],
    corners: [
      [1, 0, 0, -1, -1, 0, 0],
      [0, 0, 0,  1, -1, 1, 0],
      [0, 1, 0,  1,  1, 1, 1],
      [1, 1, 0, -1,  1, 0, 1],
    ],
  },
];

// Velvety MagicaVoxel-style studio AO curve
const AO_CURVE = [0.50, 0.70, 0.86, 1.0];
const FACE_SHADE = [0.97, 0.94, 1.03, 0.76, 0.99, 0.92];

function createBucket() {
  return {
    positions: [],
    normals: [],
    colors: [],
    faceUvs: [],
    indices: [],
    vertexCount: 0,
  };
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

// Compute fast soft sky-height map (max opaque Y per column) to bake dreamy GI sky occlusion
function computeSkyHeightMap(grid) {
  const sx = grid.sizeX;
  const sy = grid.sizeY;
  const sz = grid.sizeZ;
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

// Sample soft sky visibility at (x, y, z) using a 5-point canopy check (fast studio GI feel!)
function sampleSoftSkyFactor(maxYMap, sx, sz, x, y, z) {
  let occluded = 0;
  const offsets = [
    [0, 0], [3, 0], [-3, 0], [0, 3], [0, -3], [2, 2], [-2, -2], [2, -2], [-2, 2],
  ];
  for (let i = 0; i < offsets.length; i++) {
    const cx = x + offsets[i][0];
    const cz = z + offsets[i][1];
    if (cx < 0 || cx >= sx || cz < 0 || cz >= sz) continue;
    const topY = maxYMap[cx + cz * sx];
    if (topY > y + 2) {
      // Closer overhead occluders cast slightly deeper soft bounce shadow
      const gap = topY - y;
      occluded += gap < 14 ? 1.0 : 0.65;
    }
  }
  const frac = occluded / offsets.length;
  return 1.0 - frac * 0.24; // Soft velvety canopy & under-eave GI shadow!
}

// Enhance MeshStandardMaterial with analytical micro-bevel seams + animated underwater pond caustics!
export function applyVoxelStudioShader(material, options = {}) {
  const {
    bevelStrength = 0.08,
    enableCaustics = false,
    waterUniforms = null,
    waterLevelWorldY = 2.16,
  } = options;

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
      ? `uniform float uTime;
         uniform float uWaterY;
         uniform float uCausticStrength;`
      : '';

    const causticSnippet = enableCaustics
      ? `
        // Shimmering sunlight caustics on submerged riverbed pebbles & rocks inside pond zone
        if (vWorldPos.y < uWaterY - 0.08 && vWorldPos.y > 0.65 && vWorldNorm.y > 0.25 && vWorldPos.z > -3.5) {
          float w1 = sin(vWorldPos.x * 3.8 + uTime * 1.65) * cos(vWorldPos.z * 3.6 - uTime * 1.35);
          float w2 = sin((vWorldPos.x - vWorldPos.z) * 4.4 - uTime * 1.9);
          float net = pow(max(0.0, 1.0 - abs(w1 + w2 * 0.6)), 3.2);
          float depthFade = smoothstep(0.65, 1.35, vWorldPos.y);
          diffuseColor.rgb += vec3(0.22, 0.34, 0.36) * net * depthFade * uCausticStrength;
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
          float bevelShade = mix(1.0 - uBevelStrength, 1.0, smoothstep(0.0, 0.085, minEdge));
          float lip = smoothstep(0.03, 0.08, minEdge) * (1.0 - smoothstep(0.08, 0.16, minEdge));
          diffuseColor.rgb *= bevelShade + lip * (uBevelStrength * 0.3);
          ${causticSnippet}
        }`
      );
  };
  material.customProgramCacheKey = () => `voxel-studio-${bevelStrength}-${enableCaustics ? 'c' : 'n'}`;
  return material;
}

// Build animated crystal-clear translucent water material with meniscus edge & gentle shimmer
export function createWaterMaterial(waterUniforms) {
  const mat = new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.62,
    roughness: 0.18,
    metalness: 0.03,
    clearcoat: 0.32,
    clearcoatRoughness: 0.2,
    reflectivity: 0.45,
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
        attribute vec2 aFaceUv;
        varying vec2 vFaceUv;
        varying vec3 vWorldPos;
        varying float vIsTop;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vFaceUv = aFaceUv;
        vIsTop = step(0.5, normal.y);
        if (vIsTop > 0.5) {
          float wave = sin(position.x * 1.45 + uTime * 1.85) * cos(position.z * 1.35 - uTime * 1.45) * 0.038;
          float wave2 = sin((position.x + position.z) * 2.3 - uTime * 2.5) * 0.02;
          transformed.y += wave + wave2 - 0.08;
        }
        vWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        varying vec2 vFaceUv;
        varying vec3 vWorldPos;
        varying float vIsTop;`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        if (vIsTop > 0.5) {
          float c1 = sin(vWorldPos.x * 3.1 + uTime * 1.6) * sin(vWorldPos.z * 2.9 - uTime * 1.4);
          float shimmer = smoothstep(0.62, 0.99, c1) * 0.14;
          diffuseColor.rgb += vec3(shimmer * 0.8, shimmer * 0.96, shimmer);
        } else {
          // Crisp glass-resin cutaway refraction tint + subtle top meniscus highlight
          float topLip = smoothstep(0.84, 1.0, vFaceUv.y);
          vec2 e = min(vFaceUv, 1.0 - vFaceUv);
          float rim = 1.0 - smoothstep(0.0, 0.07, min(e.x, e.y));
          diffuseColor.rgb += vec3(0.06, 0.13, 0.14) * (rim * 0.55 + topLip * 0.35);
        }`
      );
  };
  mat.customProgramCacheKey = () => 'voxel-water-animated-v2';
  return mat;
}

export function buildVoxelMeshes(grid, voxelScale = 0.135) {
  const buckets = {
    [MAT_MATTE]: createBucket(),
    [MAT_LACQUER]: createBucket(),
    [MAT_EMISSIVE]: createBucket(),
    [MAT_WATER]: createBucket(),
  };

  const maxYMap = computeSkyHeightMap(grid);
  const tempColor = new THREE.Color();
  const offsetX = grid.sizeX * 0.5;
  const offsetZ = grid.sizeZ * 0.5;
  const sx = grid.sizeX;
  const sy = grid.sizeY;
  const sz = grid.sizeZ;
  const data = grid.data;
  const jitterArr = grid.jitter;
  const slice = grid.sliceStride;

  for (let y = 0; y < sy; y++) {
    const yOff = y * slice;
    for (let z = 0; z < sz; z++) {
      const yzOff = yOff + z * sx;
      for (let x = 0; x < sx; x++) {
        const idx = x + yzOff;
        const raw = data[idx];
        if (raw === 0) continue;

        const mat = raw >>> 24;
        const bucket = buckets[mat];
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
            const px = (x + corner[0] - offsetX) * voxelScale;
            const py = (y + corner[1]) * voxelScale;
            const pz = (z + corner[2] - offsetZ) * voxelScale;

            bucket.positions.push(px, py, pz);
            bucket.normals.push(face.dir[0], face.dir[1], face.dir[2]);
            bucket.faceUvs.push(corner[5], corner[6]);

            let aoFactor = 1.0;
            if (mat !== MAT_EMISSIVE && mat !== MAT_WATER) {
              const su = corner[3];
              const sv = corner[4];
              const s1 = grid.isOpaque(
                nx + face.uAxis[0] * su,
                ny + face.uAxis[1] * su,
                nz + face.uAxis[2] * su
              ) ? 1 : 0;
              const s2 = grid.isOpaque(
                nx + face.vAxis[0] * sv,
                ny + face.vAxis[1] * sv,
                nz + face.vAxis[2] * sv
              ) ? 1 : 0;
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

  const waterUniforms = {
    uTime: { value: 0 },
    uCausticStrength: { value: 1.0 },
  };

  const matteMaterial = applyVoxelStudioShader(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.86,
      metalness: 0.02,
    }),
    {
      bevelStrength: 0.075,
      enableCaustics: true,
      waterUniforms,
      waterLevelWorldY: 16.5 * voxelScale,
    }
  );

  const lacquerMaterial = applyVoxelStudioShader(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.28,
      metalness: 0.14,
    }),
    {
      bevelStrength: 0.06,
      enableCaustics: false,
    }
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
  emissiveMaterial.customProgramCacheKey = () => 'voxel-emissive-vcolor-v2';

  const waterMaterial = createWaterMaterial(waterUniforms);

  const group = new THREE.Group();

  const matteMesh = new THREE.Mesh(finalizeGeometry(buckets[MAT_MATTE]), matteMaterial);
  matteMesh.castShadow = true;
  matteMesh.receiveShadow = true;
  matteMesh.name = 'voxel-matte';
  group.add(matteMesh);

  const lacquerMesh = new THREE.Mesh(finalizeGeometry(buckets[MAT_LACQUER]), lacquerMaterial);
  lacquerMesh.castShadow = true;
  lacquerMesh.receiveShadow = true;
  lacquerMesh.name = 'voxel-lacquer';
  group.add(lacquerMesh);

  const emissiveMesh = new THREE.Mesh(finalizeGeometry(buckets[MAT_EMISSIVE]), emissiveMaterial);
  emissiveMesh.castShadow = false;
  emissiveMesh.receiveShadow = false;
  emissiveMesh.name = 'voxel-emissive';
  group.add(emissiveMesh);

  const waterMesh = new THREE.Mesh(finalizeGeometry(buckets[MAT_WATER]), waterMaterial);
  waterMesh.castShadow = false;
  waterMesh.receiveShadow = true;
  waterMesh.renderOrder = 2;
  waterMesh.name = 'voxel-water';
  group.add(waterMesh);

  return {
    group,
    materials: {
      matte: matteMaterial,
      lacquer: lacquerMaterial,
      emissive: emissiveMaterial,
      water: waterMaterial,
    },
    waterUniforms,
    stats: {
      matteVerts: buckets[MAT_MATTE].vertexCount,
      lacquerVerts: buckets[MAT_LACQUER].vertexCount,
      emissiveVerts: buckets[MAT_EMISSIVE].vertexCount,
      waterVerts: buckets[MAT_WATER].vertexCount,
    },
  };
}
