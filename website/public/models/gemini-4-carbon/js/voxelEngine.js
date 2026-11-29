(function () {
  'use strict';

  window.SakuraDiorama = window.SakuraDiorama || {};

  const MAT = {
    EMPTY: 0,
    OPAQUE: 1,     // Stone, soil, bark, wood, lacquer, ceramic tiles, moss
    BLOSSOM: 2,    // Sakura petals & fractal blossom clusters (subsurface glow + sway)
    FOLIAGE: 3,    // Pine needles, maple leaves, bamboo foliage (soft translucency + sway)
    EMISSIVE: 4,   // Warm washi paper lanterns, shoji screens, glowing lamps
    WATER: 5       // Translucent jade-emerald pond & cascading waterfall voxels
  };

  // Exact sRGB [0..1] -> Linear-sRGB conversion for Three.js ColorManagement!
  // Without this, vertex colors in Three.js r152+ are gamma-boosted twice and look chalky/washed out.
  function srgbChannelToLinear(c) {
    if (c <= 0.04045) return c / 12.92;
    return Math.pow((c + 0.055) / 1.055, 2.4);
  }

  // Fast deterministic 3D hash [0..1]
  function hash3(x, y, z) {
    let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(z | 0, 2147483647)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
  }

  function smoothstep(t) {
    return t * t * (3 - 2 * t);
  }

  function noise3(x, y, z) {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const zi = Math.floor(z);
    const xf = smoothstep(x - xi);
    const yf = smoothstep(y - yi);
    const zf = smoothstep(z - zi);

    const c000 = hash3(xi, yi, zi);
    const c100 = hash3(xi + 1, yi, zi);
    const c010 = hash3(xi, yi + 1, zi);
    const c110 = hash3(xi + 1, yi + 1, zi);
    const c001 = hash3(xi, yi, zi + 1);
    const c101 = hash3(xi + 1, yi, zi + 1);
    const c011 = hash3(xi, yi + 1, zi + 1);
    const c111 = hash3(xi + 1, yi + 1, zi + 1);

    const x00 = c000 + (c100 - c000) * xf;
    const x10 = c010 + (c110 - c010) * xf;
    const x01 = c001 + (c101 - c001) * xf;
    const x11 = c011 + (c111 - c011) * xf;

    const y0 = x00 + (x10 - x00) * yf;
    const y1 = x01 + (x11 - x01) * yf;

    return y0 + (y1 - y0) * zf;
  }

  function fbm3(x, y, z, octaves = 3) {
    let val = 0;
    let amp = 0.5;
    let freq = 1.0;
    let norm = 0;
    for (let i = 0; i < octaves; i++) {
      val += amp * noise3(x * freq, y * freq, z * freq);
      norm += amp;
      amp *= 0.5;
      freq *= 2.03;
    }
    return val / norm;
  }

  function shiftColor(hex, lumDelta, rBias = 0, gBias = 0, bBias = 0) {
    let r = ((hex >> 16) & 255) + lumDelta * 255 + rBias * 255;
    let g = ((hex >> 8) & 255) + lumDelta * 255 + gBias * 255;
    let b = (hex & 255) + lumDelta * 255 + bBias * 255;
    r = Math.max(0, Math.min(255, Math.round(r)));
    g = Math.max(0, Math.min(255, Math.round(g)));
    b = Math.max(0, Math.min(255, Math.round(b)));
    return (r << 16) | (g << 8) | b;
  }

  function lerpColor(hexA, hexB, t) {
    const tc = Math.max(0, Math.min(1, t));
    const ar = (hexA >> 16) & 255, ag = (hexA >> 8) & 255, ab = hexA & 255;
    const br = (hexB >> 16) & 255, bg = (hexB >> 8) & 255, bb = hexB & 255;
    const r = Math.round(ar + (br - ar) * tc);
    const g = Math.round(ag + (bg - ag) * tc);
    const b = Math.round(ab + (bb - ab) * tc);
    return (r << 16) | (g << 8) | b;
  }

  // Growable TypedArray buffer to avoid millions of JS Array.push() allocations
  class GrowBuffer {
    constructor(TypeCtor, initialCapacity) {
      this.TypeCtor = TypeCtor;
      this.data = new TypeCtor(initialCapacity);
      this.length = 0;
    }
    ensure(extra) {
      if (this.length + extra > this.data.length) {
        let nextCap = this.data.length * 2;
        while (nextCap < this.length + extra) nextCap *= 2;
        const next = new this.TypeCtor(nextCap);
        next.set(this.data.subarray(0, this.length));
        this.data = next;
      }
    }
    push2(a, b) {
      this.ensure(2);
      const d = this.data;
      let o = this.length;
      d[o] = a; d[o + 1] = b;
      this.length = o + 2;
    }
    push3(a, b, c) {
      this.ensure(3);
      const d = this.data;
      let o = this.length;
      d[o] = a; d[o + 1] = b; d[o + 2] = c;
      this.length = o + 3;
    }
    push4(a, b, c, e) {
      this.ensure(4);
      const d = this.data;
      let o = this.length;
      d[o] = a; d[o + 1] = b; d[o + 2] = c; d[o + 3] = e;
      this.length = o + 4;
    }
    push6(a, b, c, e, f, g) {
      this.ensure(6);
      const d = this.data;
      let o = this.length;
      d[o] = a; d[o + 1] = b; d[o + 2] = c;
      d[o + 3] = e; d[o + 4] = f; d[o + 5] = g;
      this.length = o + 6;
    }
    trimmed() {
      return this.data.subarray(0, this.length);
    }
  }

  // 6 right-handed orthonormal faces: U x V = N and N x U = V
  const FACES = [
    { n: [0, 1, 0],  u: [1, 0, 0],  v: [0, 0, -1], o: [0, 1, 1] }, // +Y
    { n: [0, -1, 0], u: [1, 0, 0],  v: [0, 0, 1],  o: [0, 0, 0] }, // -Y
    { n: [0, 0, 1],  u: [1, 0, 0],  v: [0, 1, 0],  o: [0, 0, 1] }, // +Z
    { n: [0, 0, -1], u: [-1, 0, 0], v: [0, 1, 0],  o: [1, 0, 0] }, // -Z
    { n: [1, 0, 0],  u: [0, 0, -1], v: [0, 1, 0],  o: [1, 0, 1] }, // +X
    { n: [-1, 0, 0], u: [0, 0, 1],  v: [0, 1, 0],  o: [0, 0, 0] }  // -X
  ];

  const CORNERS = [
    { uv: [0, 0], su: -1, sv: -1, du: 0, dv: 0 },
    { uv: [1, 0], su:  1, sv: -1, du: 1, dv: 0 },
    { uv: [1, 1], su:  1, sv:  1, du: 1, dv: 1 },
    { uv: [0, 1], su: -1, sv:  1, du: 0, dv: 1 }
  ];

  // 5-ray hemisphere sky & sakura-radiosity probe offsets
  const GI_RAYS = [
    [0, 1, 0],
    [1, 2, 0],
    [-1, 2, 0],
    [0, 2, 1],
    [0, 2, -1]
  ];

  class VoxelWorld {
    constructor(sizeX = 240, sizeY = 196, sizeZ = 240, voxelSize = 0.058) {
      this.sizeX = sizeX;
      this.sizeY = sizeY;
      this.sizeZ = sizeZ;
      this.halfX = sizeX >> 1;
      this.halfZ = sizeZ >> 1;
      this.voxelSize = voxelSize;

      const total = sizeX * sizeY * sizeZ;
      this.types = new Uint8Array(total);
      this.colors = new Uint32Array(total);
      this.roughness = new Uint8Array(total);
      this.extra = new Uint8Array(total);
    }

    idx(x, y, z) {
      const gx = (x | 0) + this.halfX;
      const gy = y | 0;
      const gz = (z | 0) + this.halfZ;
      if (gx < 0 || gx >= this.sizeX || gy < 0 || gy >= this.sizeY || gz < 0 || gz >= this.sizeZ) {
        return -1;
      }
      return (gy * this.sizeZ + gz) * this.sizeX + gx;
    }

    inBounds(x, y, z) {
      return (
        x >= -this.halfX && x < this.sizeX - this.halfX &&
        y >= 0 && y < this.sizeY &&
        z >= -this.halfZ && z < this.sizeZ - this.halfZ
      );
    }

    set(x, y, z, colorHex, type = MAT.OPAQUE, rough = 0.8, extraVal = 0) {
      const i = this.idx(Math.round(x), Math.round(y), Math.round(z));
      if (i < 0) return;
      this.types[i] = type;
      this.colors[i] = colorHex;
      this.roughness[i] = Math.max(0, Math.min(255, (rough * 255) | 0));
      this.extra[i] = Math.max(0, Math.min(255, (extraVal * 255) | 0));
    }

    setIfEmpty(x, y, z, colorHex, type = MAT.OPAQUE, rough = 0.8, extraVal = 0) {
      const i = this.idx(Math.round(x), Math.round(y), Math.round(z));
      if (i < 0 || this.types[i] !== MAT.EMPTY) return false;
      this.types[i] = type;
      this.colors[i] = colorHex;
      this.roughness[i] = Math.max(0, Math.min(255, (rough * 255) | 0));
      this.extra[i] = Math.max(0, Math.min(255, (extraVal * 255) | 0));
      return true;
    }

    clear(x, y, z) {
      const i = this.idx(Math.round(x), Math.round(y), Math.round(z));
      if (i >= 0) this.types[i] = MAT.EMPTY;
    }

    getType(x, y, z) {
      const i = this.idx(Math.round(x), Math.round(y), Math.round(z));
      return i < 0 ? MAT.EMPTY : this.types[i];
    }

    toWorld(x, y, z) {
      const s = this.voxelSize;
      return [x * s, y * s, z * s];
    }

    fillBox(x0, y0, z0, x1, y1, z1, colorOrFn, type = MAT.OPAQUE, rough = 0.8, extraVal = 0) {
      const xa = Math.round(Math.min(x0, x1)), xb = Math.round(Math.max(x0, x1));
      const ya = Math.round(Math.min(y0, y1)), yb = Math.round(Math.max(y0, y1));
      const za = Math.round(Math.min(z0, z1)), zb = Math.round(Math.max(z0, z1));
      const isFn = typeof colorOrFn === 'function';
      for (let y = ya; y <= yb; y++) {
        for (let z = za; z <= zb; z++) {
          for (let x = xa; x <= xb; x++) {
            const c = isFn ? colorOrFn(x, y, z) : colorOrFn;
            if (c !== null && c !== undefined) {
              this.set(x, y, z, c, type, rough, extraVal);
            }
          }
        }
      }
    }

    fillEllipsoid(cx, cy, cz, rx, ry, rz, colorOrFn, type = MAT.OPAQUE, rough = 0.8, extraVal = 0, noiseAmp = 0, onlyEmpty = false) {
      const x0 = Math.floor(cx - rx - 2), x1 = Math.ceil(cx + rx + 2);
      const y0 = Math.floor(cy - ry - 2), y1 = Math.ceil(cy + ry + 2);
      const z0 = Math.floor(cz - rz - 2), z1 = Math.ceil(cz + rz + 2);
      const isFn = typeof colorOrFn === 'function';

      for (let y = y0; y <= y1; y++) {
        for (let z = z0; z <= z1; z++) {
          for (let x = x0; x <= x1; x++) {
            const dx = (x - cx) / rx;
            const dy = (y - cy) / ry;
            const dz = (z - cz) / rz;
            let dist = dx * dx + dy * dy + dz * dz;
            if (noiseAmp > 0) {
              dist += (fbm3(x * 0.16, y * 0.16, z * 0.16, 2) - 0.5) * noiseAmp;
            }
            if (dist <= 1.0) {
              const c = isFn ? colorOrFn(x, y, z, dist) : colorOrFn;
              if (c !== null && c !== undefined) {
                if (onlyEmpty) this.setIfEmpty(x, y, z, c, type, rough, extraVal);
                else this.set(x, y, z, c, type, rough, extraVal);
              }
            }
          }
        }
      }
    }

    // 3D Catmull-Rom spline tube with organic bark fluting & branch forks
    strokeSpline(points, rStart, rEnd, colorOrFn, type = MAT.OPAQUE, rough = 0.86, extraVal = 0, gnarl = 0.14) {
      if (points.length < 2) return;
      const pts = [points[0], ...points, points[points.length - 1]];
      const isFn = typeof colorOrFn === 'function';

      const evalAxis = (p0, p1, p2, p3, t) => {
        const t2 = t * t;
        const t3 = t2 * t;
        return 0.5 * (
          (2 * p1) +
          (-p0 + p2) * t +
          (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
          (-p0 + 3 * p1 - 3 * p2 + p3) * t3
        );
      };

      const segCount = points.length - 1;
      for (let s = 0; s < segCount; s++) {
        const p0 = pts[s], p1 = pts[s + 1], p2 = pts[s + 2], p3 = pts[s + 3];
        const chord = Math.hypot(p2[0] - p1[0], p2[1] - p1[1], p2[2] - p1[2]);
        const steps = Math.max(10, Math.ceil(chord * 2.8));

        for (let i = 0; i <= steps; i++) {
          const localT = i / steps;
          const globalT = (s + localT) / segCount;
          const cx = evalAxis(p0[0], p1[0], p2[0], p3[0], localT);
          const cy = evalAxis(p0[1], p1[1], p2[1], p3[1], localT);
          const cz = evalAxis(p0[2], p1[2], p2[2], p3[2], localT);

          const radius = rStart + (rEnd - rStart) * Math.pow(globalT, 0.80);
          const pad = Math.ceil(radius + 1.4);

          for (let y = Math.floor(cy - pad); y <= Math.ceil(cy + pad); y++) {
            for (let z = Math.floor(cz - pad); z <= Math.ceil(cz + pad); z++) {
              for (let x = Math.floor(cx - pad); x <= Math.ceil(cx + pad); x++) {
                const dx = x - cx;
                const dy = y - cy;
                const dz = z - cz;
                let d = Math.sqrt(dx * dx + dy * dy + dz * dz);
                if (gnarl > 0 && radius > 1.0) {
                  // Twisted longitudinal bark ridges
                  const twistAng = Math.atan2(dz, dx) + y * 0.08;
                  const flute = Math.sin(twistAng * 4.0) * 0.08 * radius;
                  d += flute + (noise3(x * 0.24, y * 0.20, z * 0.24) - 0.5) * gnarl * radius;
                }
                if (d <= radius) {
                  const c = isFn ? colorOrFn(x, y, z, globalT) : colorOrFn;
                  if (c !== null && c !== undefined) {
                    this.set(x, y, z, c, type, rough, extraVal);
                  }
                }
              }
            }
          }
        }
      }
    }

    aoWeightAt(gx, gy, gz, selfType) {
      if (gx < 0 || gx >= this.sizeX || gy < 0 || gy >= this.sizeY || gz < 0 || gz >= this.sizeZ) {
        return 0;
      }
      const t = this.types[(gy * this.sizeZ + gz) * this.sizeX + gx];
      if (t === MAT.EMPTY || t === MAT.WATER) return 0;
      if (t === MAT.EMISSIVE) return 0.12;
      if (t === MAT.BLOSSOM || t === MAT.FOLIAGE) {
        return (selfType === MAT.BLOSSOM || selfType === MAT.FOLIAGE) ? 0.30 : 0.44;
      }
      return 1.0;
    }

    isFaceOccluded(selfType, neighborType) {
      if (neighborType === MAT.EMPTY) return false;
      if (selfType === MAT.WATER) {
        return neighborType === MAT.WATER || neighborType === MAT.OPAQUE;
      }
      if (neighborType === MAT.WATER) return false;
      return true;
    }

    buildMeshes(THREE, sharedUniforms) {
      const makeBucket = (initVerts) => ({
        positions: new GrowBuffer(Float32Array, initVerts * 3),
        normals: new GrowBuffer(Float32Array, initVerts * 3),
        colors: new GrowBuffer(Float32Array, initVerts * 3),
        faceUVs: new GrowBuffer(Float32Array, initVerts * 2),
        tangentUs: new GrowBuffer(Float32Array, initVerts * 3),
        edgeBevels: new GrowBuffer(Float32Array, initVerts * 4),
        matProps: new GrowBuffer(Float32Array, initVerts * 4), // [ao, roughness, extra, pinkBounce]
        indices: new GrowBuffer(Uint32Array, (initVerts >> 1) * 3),
        vertCount: 0,
        faceCount: 0
      });

      const buckets = {
        [MAT.OPAQUE]: makeBucket(450000),
        [MAT.BLOSSOM]: makeBucket(260000),
        [MAT.FOLIAGE]: makeBucket(90000),
        [MAT.EMISSIVE]: makeBucket(16000),
        [MAT.WATER]: makeBucket(60000)
      };

      const { sizeX, sizeY, sizeZ, halfX, halfZ, voxelSize, types, colors, roughness, extra } = this;
      const sliceStride = sizeZ * sizeX;
      let activeVoxelCount = 0;
      let surfaceVoxelCount = 0;

      const typeAtGrid = (gx, gy, gz) => {
        if (gx < 0 || gx >= sizeX || gy < 0 || gy >= sizeY || gz < 0 || gz >= sizeZ) return MAT.EMPTY;
        return types[gy * sliceStride + gz * sizeX + gx];
      };

      for (let gy = 0; gy < sizeY; gy++) {
        const wy = gy;
        const yOff = gy * sliceStride;
        for (let gz = 0; gz < sizeZ; gz++) {
          const wz = gz - halfZ;
          const rowOff = yOff + gz * sizeX;
          for (let gx = 0; gx < sizeX; gx++) {
            const i = rowOff + gx;
            const t = types[i];
            if (t === MAT.EMPTY) continue;
            activeVoxelCount++;

            // Quick 6-neighbor interior cull before computing color / GI!
            const n0 = gy + 1 < sizeY ? types[i + sliceStride] : MAT.EMPTY;
            const n1 = gy > 0 ? types[i - sliceStride] : MAT.EMPTY;
            const n2 = gz + 1 < sizeZ ? types[i + sizeX] : MAT.EMPTY;
            const n3 = gz > 0 ? types[i - sizeX] : MAT.EMPTY;
            const n4 = gx + 1 < sizeX ? types[i + 1] : MAT.EMPTY;
            const n5 = gx > 0 ? types[i - 1] : MAT.EMPTY;

            if (
              this.isFaceOccluded(t, n0) &&
              this.isFaceOccluded(t, n1) &&
              this.isFaceOccluded(t, n2) &&
              this.isFaceOccluded(t, n3) &&
              this.isFaceOccluded(t, n4) &&
              this.isFaceOccluded(t, n5)
            ) {
              continue;
            }

            surfaceVoxelCount++;
            const wx = gx - halfX;
            const bucket = buckets[t];
            const hex = colors[i];

            // Subtle artisanal micro-tonal richness per voxel + EXACT sRGB->Linear conversion!
            const seed = hash3(wx, wy, wz);
            const microVar = (seed - 0.5) * (t === MAT.BLOSSOM ? 0.036 : 0.025);
            const sr = Math.max(0, Math.min(1, ((hex >> 16) & 255) / 255 + microVar));
            const sg = Math.max(0, Math.min(1, ((hex >> 8) & 255) / 255 + microVar));
            const sb = Math.max(0, Math.min(1, (hex & 255) / 255 + microVar));

            const rLin = srgbChannelToLinear(sr);
            const gLin = srgbChannelToLinear(sg);
            const bLin = srgbChannelToLinear(sb);

            const roughVal = roughness[i] / 255;
            const extraVal = extra[i] / 255;

            // Hemispherical Sky Occlusion + Sakura Canopy Pink Radiosity Bounce!
            let skyShade = 0;
            let sakuraRadiosity = 0;
            if (t !== MAT.EMISSIVE) {
              for (let r = 0; r < 5; r++) {
                const ray = GI_RAYS[r];
                for (let step = 3; step <= 11; step += 4) {
                  const upT = typeAtGrid(gx + ray[0] * (step >> 1), gy + ray[1] * (step >> 1), gz + ray[2] * (step >> 1));
                  if (upT === MAT.OPAQUE) {
                    skyShade += 0.038;
                    break;
                  } else if (upT === MAT.BLOSSOM) {
                    skyShade += 0.016;
                    sakuraRadiosity += 0.085;
                    break;
                  } else if (upT === MAT.FOLIAGE) {
                    skyShade += 0.022;
                    break;
                  }
                }
              }
              skyShade = Math.min(0.24, skyShade);
              sakuraRadiosity = Math.min(0.45, sakuraRadiosity);
            }

            const faceNeighbors = [n0, n1, n2, n3, n4, n5];

            for (let f = 0; f < 6; f++) {
              if (this.isFaceOccluded(t, faceNeighbors[f])) continue;

              const face = FACES[f];
              const nx = face.n[0], ny = face.n[1], nz = face.n[2];
              const ngx = gx + nx, ngy = gy + ny, ngz = gz + nz;

              const ux = face.u[0], uy = face.u[1], uz = face.u[2];
              const vx = face.v[0], vy = face.v[1], vz = face.v[2];
              const ox = face.o[0], oy = face.o[1], oz = face.o[2];

              const sameNegU = typeAtGrid(gx - ux, gy - uy, gz - uz) === t && !this.isFaceOccluded(t, typeAtGrid(ngx - ux, ngy - uy, ngz - uz));
              const samePosU = typeAtGrid(gx + ux, gy + uy, gz + uz) === t && !this.isFaceOccluded(t, typeAtGrid(ngx + ux, ngy + uy, ngz + uz));
              const sameNegV = typeAtGrid(gx - vx, gy - vy, gz - vz) === t && !this.isFaceOccluded(t, typeAtGrid(ngx - vx, ngy - vy, ngz - vz));
              const samePosV = typeAtGrid(gx + vx, gy + vy, gz + vz) === t && !this.isFaceOccluded(t, typeAtGrid(ngx + vx, ngy + vy, ngz + vz));

              const innerSeam = t === MAT.WATER ? 0.06 : 0.28;
              const bNegU = sameNegU ? innerSeam : 1.0;
              const bPosU = samePosU ? innerSeam : 1.0;
              const bNegV = sameNegV ? innerSeam : 1.0;
              const bPosV = samePosV ? innerSeam : 1.0;

              const baseVert = bucket.vertCount;
              let ao0 = 1, ao1 = 1, ao2 = 1, ao3 = 1;

              for (let c = 0; c < 4; c++) {
                const corner = CORNERS[c];
                const px = (wx + ox + corner.du * ux + corner.dv * vx) * voxelSize;
                const py = (wy + oy + corner.du * uy + corner.dv * vy) * voxelSize;
                const pz = (wz + oz + corner.du * uz + corner.dv * vz) * voxelSize;

                const su = corner.su, sv = corner.sv;
                const sU = this.aoWeightAt(ngx + su * ux, ngy + su * uy, ngz + su * uz, t);
                const sV = this.aoWeightAt(ngx + sv * vx, ngy + sv * vy, ngz + sv * vz, t);
                const sD = this.aoWeightAt(ngx + su * ux + sv * vx, ngy + su * uy + sv * vy, ngz + su * uz + sv * vz, t);

                let occ = (sU + sV + sD * 0.80) / 2.80;
                if (sU > 0.72 && sV > 0.72) occ = Math.min(1.0, occ + 0.20);
                const aoStrength = t === MAT.BLOSSOM ? 0.46 : (t === MAT.EMISSIVE ? 0.16 : 0.66);
                const skyMult = ny > 0 ? 1.0 : (ny < 0 ? 0.55 : 0.8);
                const ao = Math.max(0.20, 1.0 - occ * aoStrength - (t === MAT.BLOSSOM ? skyShade * 0.35 : skyShade * skyMult));

                if (c === 0) ao0 = ao;
                else if (c === 1) ao1 = ao;
                else if (c === 2) ao2 = ao;
                else ao3 = ao;

                bucket.positions.push3(px, py, pz);
                bucket.normals.push3(nx, ny, nz);
                bucket.colors.push3(rLin, gLin, bLin);
                bucket.faceUVs.push2(corner.uv[0], corner.uv[1]);
                bucket.tangentUs.push3(ux, uy, uz);
                bucket.edgeBevels.push4(bNegU, bPosU, bNegV, bPosV);
                bucket.matProps.push4(ao, roughVal, extraVal, sakuraRadiosity);
              }

              if (ao0 + ao2 >= ao1 + ao3) {
                bucket.indices.push6(
                  baseVert, baseVert + 1, baseVert + 2,
                  baseVert, baseVert + 2, baseVert + 3
                );
              } else {
                bucket.indices.push6(
                  baseVert + 1, baseVert + 2, baseVert + 3,
                  baseVert + 1, baseVert + 3, baseVert
                );
              }

              bucket.vertCount += 4;
              bucket.faceCount += 1;
            }
          }
        }
      }

      const group = new THREE.Group();
      group.name = 'VoxelDioramaGroup';

      const makeGeometry = (b) => {
        if (b.vertCount === 0) return null;
        const geom = new THREE.BufferGeometry();
        geom.setAttribute('position', new THREE.BufferAttribute(b.positions.trimmed(), 3));
        geom.setAttribute('normal', new THREE.BufferAttribute(b.normals.trimmed(), 3));
        geom.setAttribute('color', new THREE.BufferAttribute(b.colors.trimmed(), 3));
        geom.setAttribute('aFaceUV', new THREE.BufferAttribute(b.faceUVs.trimmed(), 2));
        geom.setAttribute('aTangentU', new THREE.BufferAttribute(b.tangentUs.trimmed(), 3));
        geom.setAttribute('aEdgeBevel', new THREE.BufferAttribute(b.edgeBevels.trimmed(), 4));
        geom.setAttribute('aMatProps', new THREE.BufferAttribute(b.matProps.trimmed(), 4));
        geom.setIndex(new THREE.BufferAttribute(b.indices.trimmed(), 1));
        geom.computeBoundingSphere();
        return geom;
      };

      const enhanceVoxelMaterial = (material, mode) => {
        material.onBeforeCompile = (shader) => {
          shader.uniforms.uTime = sharedUniforms.uTime;
          shader.uniforms.uWindStrength = sharedUniforms.uWindStrength;
          shader.uniforms.uSunDir = sharedUniforms.uSunDir;
          shader.uniforms.uSubsurfaceColor = sharedUniforms.uSubsurfaceColor;
          shader.uniforms.uNightFactor = sharedUniforms.uNightFactor;
          shader.uniforms.uLanternBoost = sharedUniforms.uLanternBoost;

          shader.vertexShader = `
            attribute vec2 aFaceUV;
            attribute vec3 aTangentU;
            attribute vec4 aEdgeBevel;
            attribute vec4 aMatProps;

            varying vec2 vFaceUV;
            varying vec3 vTangentViewU;
            varying vec3 vTangentViewV;
            varying vec4 vEdgeBevel;
            varying vec4 vMatProps;
            varying vec3 vWorldPos;

            uniform float uTime;
            uniform float uWindStrength;
          ` + shader.vertexShader;

          shader.vertexShader = shader.vertexShader.replace(
            '#include <begin_vertex>',
            `
            #include <begin_vertex>
            vFaceUV = aFaceUV;
            vEdgeBevel = aEdgeBevel;
            vMatProps = aMatProps;

            vec3 worldOriginPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
            ${mode === 'sway' ? `
              float swayWeight = aMatProps.z;
              if (swayWeight > 0.01) {
                float phase = worldOriginPos.x * 1.15 + worldOriginPos.z * 0.95 + worldOriginPos.y * 0.65;
                float gust = sin(uTime * 1.7 + phase) * 0.65 + sin(uTime * 3.2 + phase * 1.6) * 0.35;
                transformed.x += gust * 0.036 * swayWeight * uWindStrength;
                transformed.z += cos(uTime * 1.4 + phase * 0.85) * 0.028 * swayWeight * uWindStrength;
                transformed.y += sin(uTime * 2.4 + phase * 1.2) * 0.012 * swayWeight * uWindStrength;
              }
            ` : ''}
            ${mode === 'water' ? `
              if (abs(normal.y) > 0.5) {
                float ripple = sin(uTime * 2.5 + worldOriginPos.x * 4.5 + worldOriginPos.z * 3.8) * 0.006
                             + cos(uTime * 2.0 - worldOriginPos.x * 3.2 + worldOriginPos.z * 5.1) * 0.005;
                transformed.y += ripple;
              }
            ` : ''}
            vWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
            vec3 worldN = normalize(mat3(modelMatrix) * objectNormal);
            vec3 worldU = normalize(mat3(modelMatrix) * aTangentU);
            vec3 worldV = cross(worldN, worldU);
            vTangentViewU = normalize((viewMatrix * vec4(worldU, 0.0)).xyz);
            vTangentViewV = normalize((viewMatrix * vec4(worldV, 0.0)).xyz);
            `
          );

          shader.fragmentShader = `
            varying vec2 vFaceUV;
            varying vec3 vTangentViewU;
            varying vec3 vTangentViewV;
            varying vec4 vEdgeBevel;
            varying vec4 vMatProps;
            varying vec3 vWorldPos;

            uniform float uTime;
            uniform vec3 uSunDir;
            uniform vec3 uSubsurfaceColor;
            uniform float uNightFactor;
            uniform float uLanternBoost;
          ` + shader.fragmentShader;

          shader.fragmentShader = shader.fragmentShader.replace(
            '#include <roughnessmap_fragment>',
            `
            #include <roughnessmap_fragment>
            roughnessFactor = clamp(vMatProps.y, 0.08, 0.98);
            `
          );

          if (mode === 'opaque') {
            shader.fragmentShader = shader.fragmentShader.replace(
              '#include <metalnessmap_fragment>',
              `
              #include <metalnessmap_fragment>
              metalnessFactor = clamp(vMatProps.z, 0.0, 0.94);
              `
            );
          }

          shader.fragmentShader = shader.fragmentShader.replace(
            '#include <normal_fragment_maps>',
            `
            #include <normal_fragment_maps>
            float bevelWidth = ${mode === 'water' ? '0.06' : '0.11'};
            float tiltNegU = smoothstep(bevelWidth, 0.0, vFaceUV.x) * vEdgeBevel.x;
            float tiltPosU = smoothstep(1.0 - bevelWidth, 1.0, vFaceUV.x) * vEdgeBevel.y;
            float tiltNegV = smoothstep(bevelWidth, 0.0, vFaceUV.y) * vEdgeBevel.z;
            float tiltPosV = smoothstep(1.0 - bevelWidth, 1.0, vFaceUV.y) * vEdgeBevel.w;

            float chamferAmt = ${mode === 'water' ? '0.10' : '0.30'};
            vec3 bevelOffset = vTangentViewU * (tiltPosU - tiltNegU) * chamferAmt
                             + vTangentViewV * (tiltPosV - tiltNegV) * chamferAmt;
            normal = normalize(normal + bevelOffset);
            `
          );

          shader.fragmentShader = shader.fragmentShader.replace(
            '#include <dithering_fragment>',
            `
            float bakedAO = vMatProps.x;
            float pinkBounce = vMatProps.w;
            ${mode === 'sway' ? `
              // Rich rose-tinted bounce AO inside blossom clusters (never muddy grey!)
              vec3 warmRoseAO = mix(vec3(0.42, 0.14, 0.24), vec3(1.0), bakedAO);
              gl_FragColor.rgb *= mix(vec3(bakedAO), warmRoseAO, 0.72);

              vec3 viewSun = normalize((viewMatrix * vec4(uSunDir, 0.0)).xyz);
              float backLight = pow(clamp(dot(normalize(-vViewPosition), -viewSun) * 0.5 + 0.5, 0.0, 1.0), 2.0);
              float skyRim = clamp(normal.y * 0.5 + 0.5, 0.0, 1.0);
              gl_FragColor.rgb += diffuseColor.rgb * uSubsurfaceColor * (backLight * 0.34 + skyRim * 0.10) * bakedAO;
            ` : mode === 'emissive' ? `
              float flicker = 0.94 + 0.06 * sin(uTime * 5.4 + vWorldPos.x * 3.1 + vWorldPos.z * 2.7);
              float glowStrength = (0.75 + uLanternBoost * 1.45) * vMatProps.z * flicker;
              gl_FragColor.rgb = gl_FragColor.rgb * bakedAO + diffuseColor.rgb * glowStrength;
            ` : mode === 'water' ? `
              float foamWeight = vMatProps.z;
              float waveA = sin(uTime * 2.6 + vWorldPos.x * 7.5 - vWorldPos.z * 6.2);
              float waveB = cos(uTime * 2.1 - vWorldPos.x * 5.4 + vWorldPos.z * 8.1);
              float shimmer = clamp((waveA + waveB) * 0.25 + 0.5, 0.0, 1.0);
              float caustic = pow(shimmer, 3.5) * 0.16 * (1.0 - uNightFactor * 0.5);
              gl_FragColor.rgb = gl_FragColor.rgb * mix(0.68, 1.0, bakedAO) + vec3(0.35, 0.85, 0.95) * caustic;
              gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.92, 0.98, 1.0), foamWeight * (0.62 + 0.22 * shimmer));
            ` : `
              // Cool sky-indigo crevice shadow + warm sakura canopy radiosity bounce!
              vec3 coolCrevice = mix(vec3(0.11, 0.12, 0.20), vec3(1.0), bakedAO);
              gl_FragColor.rgb *= mix(vec3(bakedAO), coolCrevice, 0.36);
              gl_FragColor.rgb += diffuseColor.rgb * vec3(0.85, 0.32, 0.52) * pinkBounce * (1.0 - uNightFactor * 0.65) * 0.38;
            `}
            #include <dithering_fragment>
            `
          );
        };
        return material;
      };

      const opaqueGeom = makeGeometry(buckets[MAT.OPAQUE]);
      if (opaqueGeom) {
        const mat = enhanceVoxelMaterial(new THREE.MeshStandardMaterial({
          vertexColors: true,
          roughness: 0.8,
          metalness: 0.05
        }), 'opaque');
        const mesh = new THREE.Mesh(opaqueGeom, mat);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.name = 'OpaqueVoxels';
        group.add(mesh);
      }

      const blossomGeom = makeGeometry(buckets[MAT.BLOSSOM]);
      if (blossomGeom) {
        const mat = enhanceVoxelMaterial(new THREE.MeshStandardMaterial({
          vertexColors: true,
          roughness: 0.62,
          metalness: 0.0
        }), 'sway');
        const mesh = new THREE.Mesh(blossomGeom, mat);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.name = 'BlossomVoxels';
        group.add(mesh);
      }

      const foliageGeom = makeGeometry(buckets[MAT.FOLIAGE]);
      if (foliageGeom) {
        const mat = enhanceVoxelMaterial(new THREE.MeshStandardMaterial({
          vertexColors: true,
          roughness: 0.62,
          metalness: 0.0
        }), 'sway');
        const mesh = new THREE.Mesh(foliageGeom, mat);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.name = 'FoliageVoxels';
        group.add(mesh);
      }

      const emissiveGeom = makeGeometry(buckets[MAT.EMISSIVE]);
      if (emissiveGeom) {
        const mat = enhanceVoxelMaterial(new THREE.MeshStandardMaterial({
          vertexColors: true,
          roughness: 0.42,
          metalness: 0.0
        }), 'emissive');
        const mesh = new THREE.Mesh(emissiveGeom, mat);
        mesh.castShadow = false;
        mesh.receiveShadow = false;
        mesh.name = 'EmissiveVoxels';
        group.add(mesh);
      }

      const waterGeom = makeGeometry(buckets[MAT.WATER]);
      let waterMesh = null;
      if (waterGeom) {
        const mat = enhanceVoxelMaterial(new THREE.MeshPhysicalMaterial({
          vertexColors: true,
          transparent: true,
          opacity: 0.82,
          roughness: 0.10,
          metalness: 0.04,
          ior: 1.333,
          reflectivity: 0.8,
          depthWrite: false
        }), 'water');
        waterMesh = new THREE.Mesh(waterGeom, mat);
        waterMesh.castShadow = false;
        waterMesh.receiveShadow = true;
        waterMesh.renderOrder = 2;
        waterMesh.name = 'WaterVoxels';
        group.add(waterMesh);
      }

      const totalFaces = Object.values(buckets).reduce((acc, b) => acc + b.faceCount, 0);

      return {
        group,
        waterMesh,
        srgbChannelToLinear,
        stats: {
          activeVoxels: activeVoxelCount,
          surfaceVoxels: surfaceVoxelCount,
          exposedFaces: totalFaces
        }
      };
    }
  }

  window.SakuraDiorama.MAT = MAT;
  window.SakuraDiorama.VoxelWorld = VoxelWorld;
  window.SakuraDiorama.srgbChannelToLinear = srgbChannelToLinear;
  window.SakuraDiorama.noise = { hash3, noise3, fbm3, shiftColor, lerpColor };
})();
