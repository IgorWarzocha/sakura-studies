(function () {
  'use strict';

  window.SakuraLandscape = window.SakuraLandscape || {};

  // ============================================================================
  // COLOR, NOISE & GEOMETRY HELPERS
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

  function smoothRange(e0, e1, x) {
    if (e1 === e0) return x >= e1 ? 1 : 0;
    return smoothstep01((x - e0) / (e1 - e0));
  }

  function hash2(x, z) {
    let h = (Math.imul(x | 0, 374761393) + Math.imul(z | 0, 668265263) + 1442695041) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
  }

  function valueNoise2(x, z) {
    const xi = Math.floor(x);
    const zi = Math.floor(z);
    const xf = smoothstep01(x - xi);
    const zf = smoothstep01(z - zi);
    const c00 = hash2(xi, zi);
    const c10 = hash2(xi + 1, zi);
    const c01 = hash2(xi, zi + 1);
    const c11 = hash2(xi + 1, zi + 1);
    const x0 = c00 + (c10 - c00) * xf;
    const x1 = c01 + (c11 - c01) * xf;
    return x0 + (x1 - x0) * zf;
  }

  function fbm2Local(x, z, octaves) {
    let val = 0;
    let amp = 0.5;
    let freq = 1.0;
    let norm = 0;
    for (let i = 0; i < octaves; i++) {
      val += amp * valueNoise2(x * freq + i * 17.3, z * freq - i * 11.7);
      norm += amp;
      amp *= 0.5;
      freq *= 2.03;
    }
    return val / norm;
  }

  function ridgedFbm2(x, z, octaves) {
    let val = 0;
    let amp = 0.5;
    let freq = 1.0;
    let norm = 0;
    for (let i = 0; i < octaves; i++) {
      const n = valueNoise2(x * freq + i * 23.1, z * freq + i * 31.7);
      const ridge = 1.0 - Math.abs(n * 2.0 - 1.0);
      val += amp * ridge * ridge;
      norm += amp;
      amp *= 0.5;
      freq *= 2.07;
    }
    return val / norm;
  }

  function lerpHex(hexA, hexB, t) {
    const tc = clamp(t, 0, 1);
    const ar = (hexA >> 16) & 255, ag = (hexA >> 8) & 255, ab = hexA & 255;
    const br = (hexB >> 16) & 255, bg = (hexB >> 8) & 255, bb = hexB & 255;
    return (Math.round(ar + (br - ar) * tc) << 16) |
           (Math.round(ag + (bg - ag) * tc) << 8) |
            Math.round(ab + (bb - ab) * tc);
  }

  function shiftHex(hex, delta) {
    const d = Math.round(delta * 255);
    const r = clamp(((hex >> 16) & 255) + d, 0, 255);
    const g = clamp(((hex >> 8) & 255) + d, 0, 255);
    const b = clamp((hex & 255) + d, 0, 255);
    return (r << 16) | (g << 8) | b;
  }

  class MeshBuilder {
    constructor(THREE, initialQuads) {
      this.THREE = THREE;
      const vCap = Math.max(256, initialQuads * 4);
      const iCap = Math.max(384, initialQuads * 6);
      this.pos = new Float32Array(vCap * 3);
      this.nor = new Float32Array(vCap * 3);
      this.col = new Float32Array(vCap * 3);
      this.idx = new Uint32Array(iCap);
      this.vLen = 0;
      this.iLen = 0;
      this._tmpColor = new THREE.Color();
    }

    _ensure(addVerts, addIndices) {
      if ((this.vLen + addVerts) * 3 > this.pos.length) {
        let nextVerts = (this.pos.length / 3) * 2;
        while (nextVerts < this.vLen + addVerts) nextVerts *= 2;
        const p2 = new Float32Array(nextVerts * 3);
        const n2 = new Float32Array(nextVerts * 3);
        const c2 = new Float32Array(nextVerts * 3);
        p2.set(this.pos.subarray(0, this.vLen * 3));
        n2.set(this.nor.subarray(0, this.vLen * 3));
        c2.set(this.col.subarray(0, this.vLen * 3));
        this.pos = p2;
        this.nor = n2;
        this.col = c2;
      }
      if (this.iLen + addIndices > this.idx.length) {
        let nextIdx = this.idx.length * 2;
        while (nextIdx < this.iLen + addIndices) nextIdx *= 2;
        const i2 = new Uint32Array(nextIdx);
        i2.set(this.idx.subarray(0, this.iLen));
        this.idx = i2;
      }
    }

    pushQuad(
      x0, y0, z0,
      x1, y1, z1,
      x2, y2, z2,
      x3, y3, z3,
      nx, ny, nz,
      hexColor,
      ao0, ao1, ao2, ao3
    ) {
      this._ensure(4, 6);
      setColorHexSRGB(this.THREE, this._tmpColor, hexColor);
      const cr = this._tmpColor.r;
      const cg = this._tmpColor.g;
      const cb = this._tmpColor.b;

      const base = this.vLen;
      let o = base * 3;
      const p = this.pos;
      const n = this.nor;
      const c = this.col;

      p[o] = x0; p[o + 1] = y0; p[o + 2] = z0;
      n[o] = nx; n[o + 1] = ny; n[o + 2] = nz;
      c[o] = cr * ao0; c[o + 1] = cg * ao0; c[o + 2] = cb * ao0;
      o += 3;

      p[o] = x1; p[o + 1] = y1; p[o + 2] = z1;
      n[o] = nx; n[o + 1] = ny; n[o + 2] = nz;
      c[o] = cr * ao1; c[o + 1] = cg * ao1; c[o + 2] = cb * ao1;
      o += 3;

      p[o] = x2; p[o + 1] = y2; p[o + 2] = z2;
      n[o] = nx; n[o + 1] = ny; n[o + 2] = nz;
      c[o] = cr * ao2; c[o + 1] = cg * ao2; c[o + 2] = cb * ao2;
      o += 3;

      p[o] = x3; p[o + 1] = y3; p[o + 2] = z3;
      n[o] = nx; n[o + 1] = ny; n[o + 2] = nz;
      c[o] = cr * ao3; c[o + 1] = cg * ao3; c[o + 2] = cb * ao3;

      const idx = this.idx;
      const io = this.iLen;
      idx[io] = base;
      idx[io + 1] = base + 1;
      idx[io + 2] = base + 2;
      idx[io + 3] = base;
      idx[io + 4] = base + 2;
      idx[io + 5] = base + 3;

      this.vLen += 4;
      this.iLen += 6;
    }

    pushBox(cx, yMin, cz, sx, sy, sz, hexTop, hexSide, aoBottom, omitBottom) {
      const x0 = cx - sx * 0.5, x1 = cx + sx * 0.5;
      const y0 = yMin, y1 = yMin + sy;
      const z0 = cz - sz * 0.5, z1 = cz + sz * 0.5;
      const sideCol = hexSide !== undefined ? hexSide : shiftHex(hexTop, -0.04);
      const botAO = aoBottom !== undefined ? aoBottom : 0.72;

      // +Y top
      this.pushQuad(x0, y1, z1, x1, y1, z1, x1, y1, z0, x0, y1, z0, 0, 1, 0, hexTop, 1, 1, 1, 1);
      // -Y bottom (optional for overhangs/eaves)
      if (!omitBottom) {
        this.pushQuad(x0, y0, z0, x1, y0, z0, x1, y0, z1, x0, y0, z1, 0, -1, 0, shiftHex(sideCol, -0.08), botAO, botAO, botAO, botAO);
      }
      // +Z
      this.pushQuad(x0, y0, z1, x1, y0, z1, x1, y1, z1, x0, y1, z1, 0, 0, 1, sideCol, botAO, botAO, 0.98, 0.98);
      // -Z
      this.pushQuad(x1, y0, z0, x0, y0, z0, x0, y1, z0, x1, y1, z0, 0, 0, -1, sideCol, botAO, botAO, 0.98, 0.98);
      // +X
      this.pushQuad(x1, y0, z1, x1, y0, z0, x1, y1, z0, x1, y1, z1, 1, 0, 0, sideCol, botAO, botAO, 0.96, 0.96);
      // -X
      this.pushQuad(x0, y0, z0, x0, y0, z1, x0, y1, z1, x0, y1, z0, -1, 0, 0, sideCol, botAO, botAO, 0.96, 0.96);
    }

    buildGeometry() {
      const THREE = this.THREE;
      const geom = new THREE.BufferGeometry();
      geom.setAttribute('position', new THREE.BufferAttribute(this.pos.subarray(0, this.vLen * 3), 3));
      geom.setAttribute('normal', new THREE.BufferAttribute(this.nor.subarray(0, this.vLen * 3), 3));
      geom.setAttribute('color', new THREE.BufferAttribute(this.col.subarray(0, this.vLen * 3), 3));
      geom.setIndex(new THREE.BufferAttribute(this.idx.subarray(0, this.iLen), 1));
      geom.computeBoundingSphere();
      return geom;
    }
  }

  // ============================================================================
  // INNER VALLEY PERIMETER SAMPLER (EXACT SEAM MATCH AT ±39.60m)
  // ============================================================================
  function sampleWorldPerimeter(world, meta) {
    const vs = (world && world.voxelSize) || 0.22;
    const sizeX = (world && world.sizeX) || 360;
    const sizeY = (world && world.sizeY) || 128;
    const sizeZ = (world && world.sizeZ) || 360;
    const halfX = sizeX >> 1;
    const halfZ = sizeZ >> 1;
    const halfWorld = halfX * vs; // 39.60m
    const waterWorldY = (meta && meta.waterWorldY) || 4.18;

    const MAT_OPAQUE = (window.SakuraLandscape.MAT && window.SakuraLandscape.MAT.OPAQUE) || 1;
    const MAT_WATER = (window.SakuraLandscape.MAT && window.SakuraLandscape.MAT.WATER) || 5;

    const westH = new Float32Array(sizeZ);
    const eastH = new Float32Array(sizeZ);
    const northH = new Float32Array(sizeX);
    const southH = new Float32Array(sizeX);

    const westCol = new Uint32Array(sizeZ);
    const eastCol = new Uint32Array(sizeZ);
    const northCol = new Uint32Array(sizeX);
    const southCol = new Uint32Array(sizeX);

    const westWater = new Uint8Array(sizeZ);
    const eastWater = new Uint8Array(sizeZ);
    const northWater = new Uint8Array(sizeX);
    const southWater = new Uint8Array(sizeX);

    const hasWorldArrays = Boolean(world && world.types && world.colors);
    const sliceStride = sizeZ * sizeX;

    function fallbackRimHeight(wx, wz) {
      let y = 6.2 + fbm2Local(wx * 0.035, wz * 0.035, 3) * 4.2;
      // Dip around SW river outlet (-19, +39.6) and NE gorge (21, -39.6)
      const dSW = Math.hypot(wx - (-19.0), wz - halfWorld);
      if (dSW < 13.0) {
        y = y + (2.75 - y) * (1.0 - smoothRange(3.2, 13.0, dSW));
      }
      const dNE = Math.hypot(wx - 21.0, wz - (-halfWorld));
      if (dNE < 14.0) {
        y = y + (3.15 - y) * (1.0 - smoothRange(3.5, 14.0, dNE));
      }
      return y;
    }

    function scanBorderCell(gx, gz, inGx, inGz) {
      if (!hasWorldArrays) {
        const wx = (gx - halfX + 0.5) * vs;
        const wz = (gz - halfZ + 0.5) * vs;
        const fh = fallbackRimHeight(wx, wz);
        const isW = fh < waterWorldY - 0.12 ? 1 : 0;
        return { h: fh, col: isW ? 0x4d5a58 : 0x4b7a3f, water: isW };
      }

      const types = world.types;
      const colors = world.colors;
      const maxGy = Math.min(sizeY - 1, 96);
      const colOff = gz * sizeX + gx;
      const inColOff = inGz * sizeX + inGx;

      let waterFound = 0;
      for (let gy = maxGy; gy >= 1; gy--) {
        const t = types[gy * sliceStride + colOff];
        const tIn = types[gy * sliceStride + inColOff];
        if (t === MAT_WATER || tIn === MAT_WATER) {
          waterFound = 1;
          break;
        }
      }

      let foundGy = -1;
      for (let gy = maxGy; gy >= 0; gy--) {
        const t = types[gy * sliceStride + colOff];
        if (t === MAT_OPAQUE) {
          // Confirm true ground column rather than an overhanging tree branch
          let solidBelow = 0;
          const checkDepth = Math.min(gy, 6);
          for (let d = 1; d <= checkDepth; d++) {
            if (types[(gy - d) * sliceStride + colOff] === MAT_OPAQUE) {
              solidBelow++;
            }
          }
          if (gy <= 3 || solidBelow >= Math.min(4, checkDepth)) {
            foundGy = gy;
            break;
          }
        }
      }

      if (foundGy < 0) {
        const wx = (gx - halfX + 0.5) * vs;
        const wz = (gz - halfZ + 0.5) * vs;
        return { h: fallbackRimHeight(wx, wz), col: 0x4b7a3f, water: waterFound };
      }

      const h = (foundGy + 1) * vs;
      let col = colors[foundGy * sliceStride + colOff] || 0x4b7a3f;
      // Avoid inheriting bridge plank crimson or bright shrine paint onto outer grass skirt
      const r = (col >> 16) & 255, g = (col >> 8) & 255;
      if (r > g + 45 && h > 4.5) {
        col = 0x4c7840;
      }
      return { h, col, water: waterFound };
    }

    for (let gz = 0; gz < sizeZ; gz++) {
      const w = scanBorderCell(0, gz, 1, gz);
      westH[gz] = w.h; westCol[gz] = w.col; westWater[gz] = w.water;

      const e = scanBorderCell(sizeX - 1, gz, sizeX - 2, gz);
      eastH[gz] = e.h; eastCol[gz] = e.col; eastWater[gz] = e.water;
    }

    for (let gx = 0; gx < sizeX; gx++) {
      const n = scanBorderCell(gx, 0, gx, 1);
      northH[gx] = n.h; northCol[gx] = n.col; northWater[gx] = n.water;

      const s = scanBorderCell(gx, sizeZ - 1, gx, sizeZ - 2);
      southH[gx] = s.h; southCol[gx] = s.col; southWater[gx] = s.water;
    }

    // Detect exact SW river outlet center & width along south edge (z = +39.6m)
    let swWaterSumX = 0, swWaterCount = 0;
    for (let gx = 0; gx < sizeX; gx++) {
      if (southWater[gx]) {
        swWaterSumX += (gx - halfX + 0.5) * vs;
        swWaterCount++;
      }
    }
    let swStartX = -19.0;
    let swHalfWidth = 4.2;
    if (swWaterCount >= 3) {
      swStartX = swWaterSumX / swWaterCount;
      swHalfWidth = clamp(swWaterCount * vs * 0.52, 3.0, 8.5);
    } else if (meta && typeof meta.riverCenterX === 'function') {
      swStartX = meta.riverCenterX(halfZ - 1) * vs;
      if (typeof meta.riverHalfWidth === 'function') {
        swHalfWidth = clamp(meta.riverHalfWidth(halfZ - 1) * vs, 3.0, 8.5);
      }
    }

    // Detect NE gorge water or low saddle along north edge (z = -39.6m)
    let neWaterSumX = 0, neWaterCount = 0;
    for (let gx = halfX - 20; gx < sizeX; gx++) {
      if (northWater[gx]) {
        neWaterSumX += (gx - halfX + 0.5) * vs;
        neWaterCount++;
      }
    }
    let neStartX = 21.0;
    let neHalfWidth = 3.8;
    let neWaterStartY = waterWorldY;
    if (neWaterCount >= 2) {
      neStartX = neWaterSumX / neWaterCount;
      neHalfWidth = clamp(neWaterCount * vs * 0.52, 2.8, 7.5);
    } else if (meta && meta.waterfall && Array.isArray(meta.waterfall.top)) {
      neStartX = clamp(meta.waterfall.top[0], 10.0, 32.0);
      // Sample perimeter ground right behind NE waterfall/gorge so river stays gently nestled in the canyon
      const neGx = clamp(Math.floor(neStartX / vs) + halfX, 4, sizeX - 5);
      let minRim = northH[neGx];
      for (let k = -4; k <= 4; k++) minRim = Math.min(minRim, northH[neGx + k]);
      neWaterStartY = Math.max(waterWorldY, Math.min(meta.waterfall.top[1] - 0.15, minRim - 0.35));
    }

    function queryNearestBoundary(wx, wz) {
      // Project (wx, wz) onto [-halfWorld, +halfWorld]^2 boundary
      const ax = Math.abs(wx);
      const az = Math.abs(wz);
      if (ax >= az) {
        const gz = clamp(Math.floor(wz / vs) + halfZ, 0, sizeZ - 1);
        const gz0 = Math.max(0, gz - 1);
        const gz1 = Math.min(sizeZ - 1, gz + 1);
        if (wx < 0) {
          const isW = westWater[gz] || westWater[gz0] || westWater[gz1];
          const h = isW
            ? Math.min(westH[gz0], westH[gz], westH[gz1])
            : Math.max(westH[gz0], westH[gz], westH[gz1]);
          return { h, col: westCol[gz], water: isW };
        } else {
          const isW = eastWater[gz] || eastWater[gz0] || eastWater[gz1];
          const h = isW
            ? Math.min(eastH[gz0], eastH[gz], eastH[gz1])
            : Math.max(eastH[gz0], eastH[gz], eastH[gz1]);
          return { h, col: eastCol[gz], water: isW };
        }
      } else {
        const gx = clamp(Math.floor(wx / vs) + halfX, 0, sizeX - 1);
        const gx0 = Math.max(0, gx - 1);
        const gx1 = Math.min(sizeX - 1, gx + 1);
        if (wz < 0) {
          const isW = northWater[gx] || northWater[gx0] || northWater[gx1];
          const h = isW
            ? Math.min(northH[gx0], northH[gx], northH[gx1])
            : Math.max(northH[gx0], northH[gx], northH[gx1]);
          return { h, col: northCol[gx], water: isW };
        } else {
          const isW = southWater[gx] || southWater[gx0] || southWater[gx1];
          const h = isW
            ? Math.min(southH[gx0], southH[gx], southH[gx1])
            : Math.max(southH[gx0], southH[gx], southH[gx1]);
          return { h, col: southCol[gx], water: isW };
        }
      }
    }

    return {
      vs,
      halfWorld,
      waterWorldY,
      swStartX,
      swHalfWidth,
      neStartX,
      neHalfWidth,
      neWaterStartY,
      neDirectOpen: neWaterCount >= 2,
      queryNearestBoundary
    };
  }

  // ============================================================================
  // OUTER RIVER & KYOTO MOUNTAIN LANDSCAPE FIELD
  // ============================================================================
  function createHorizonField(perim) {
    const halfWorld = perim.halfWorld; // 39.60m
    const waterWorldY = perim.waterWorldY;

    // Pagoda plateau target on Eastern wooded ridge
    const PAGODA_POS = { x: 98.0, y: 16.0, z: -45.0 };
    // Mount Fuji center on NNW distant horizon
    const FUJI_POS = { x: -55.0, y: -2.0, z: -310.0 };
    const fujiDirLen = Math.hypot(FUJI_POS.x, FUJI_POS.z);
    const fujiDirX = FUJI_POS.x / fujiDirLen;
    const fujiDirZ = FUJI_POS.z / fujiDirLen;

    function evalSWRiver(wz) {
      const dz = Math.max(0, wz - halfWorld);
      const ease = smoothRange(0, 26.0, dz);
      const centerX = perim.swStartX
        - dz * 0.24 * ease
        + Math.sin(dz * 0.031) * 12.5 * ease
        + Math.sin(dz * 0.074 + 0.9) * 3.8 * ease;
      const halfW = perim.swHalfWidth + smoothRange(4.0, 210.0, dz) * 5.6;
      const waterY = waterWorldY - smoothRange(30.0, 250.0, dz) * 0.45;
      return { centerX, halfW, waterY };
    }

    function evalNERiver(wz) {
      const dz = Math.max(0, -halfWorld - wz);
      const ease = smoothRange(0, 24.0, dz);
      const centerX = perim.neStartX
        + dz * 0.21 * ease
        + Math.sin(dz * 0.036) * 10.5 * ease
        - Math.sin(dz * 0.082 + 0.6) * 3.2 * ease;
      const halfW = perim.neHalfWidth + smoothRange(8.0, 190.0, dz) * 3.8;
      // Gentle mountain gorge gradient rising softly into the NE headwaters
      const waterY = perim.neWaterStartY + smoothRange(10.0, 210.0, dz) * 3.6;
      return { centerX, halfW, waterY };
    }

    function evaluateColumn(wx, wz, hQuantum) {
      const boxDist = Math.max(Math.abs(wx), Math.abs(wz));
      const dOut = Math.max(0, boxDist - halfWorld);
      const radialDist = Math.hypot(wx, wz);

      // 1. Base valley skirt & concentric Kyoto mountain ridges (65m .. 480m)
      const rim = perim.queryNearestBoundary(wx, wz);

      const rollingMeadow = 5.4
        + fbm2Local(wx * 0.022 + 3.1, wz * 0.022 - 1.7, 3) * 5.8
        + (valueNoise2(wx * 0.055, wz * 0.055) - 0.5) * 2.2;

      // Ridge Layer 1 (65m .. 125m): Kyoto Arashiyama-style cedar & yamazakura hills
      const r1Mask = smoothRange(56.0, 92.0, radialDist) * (1.0 - smoothRange(135.0, 185.0, radialDist) * 0.35);
      const r1Shape = ridgedFbm2(wx * 0.014 + 5.2, wz * 0.014 + 2.4, 3);
      const ridge1 = r1Mask * (8.5 + r1Shape * 22.0);

      // Ridge Layer 2 (115m .. 220m): Deeper emerald sugi mountain range
      const r2Mask = smoothRange(104.0, 156.0, radialDist);
      const r2Shape = ridgedFbm2(wx * 0.0085 - 9.4, wz * 0.0085 + 7.1, 4);
      const ridge2 = r2Mask * (14.0 + r2Shape * 40.0);

      // Ridge Layer 3 (195m .. 490m): High outer Kyoto amphitheater & horizon rim
      const r3Mask = smoothRange(185.0, 265.0, radialDist);
      const r3Shape = ridgedFbm2(wx * 0.0052 + 14.0, wz * 0.0052 - 12.0, 4);
      const ridge3 = r3Mask * (16.0 + r3Shape * 42.0);

      let naturalY = rollingMeadow + ridge1 + ridge2 + ridge3;

      // Sightline pass toward Mount Fuji (-55, -310) so Fuji towers clearly over a scenic saddle
      if (wz < -45.0) {
        const proj = wx * fujiDirX + wz * fujiDirZ;
        if (proj > 48.0) {
          const perp = Math.abs(wx * (-fujiDirZ) + wz * fujiDirX);
          const corridorWidth = 26.0 + proj * 0.16;
          const fujiPass = (1.0 - smoothRange(corridorWidth * 0.42, corridorWidth, perp))
                         * smoothRange(58.0, 105.0, proj);
          const maxSaddleY = 12.5 + fbm2Local(wx * 0.018, wz * 0.018, 2) * 10.5;
          naturalY = naturalY + (Math.min(naturalY, maxSaddleY) - naturalY) * (fujiPass * 0.86);
        }
      }

      // Sculpted Eastern Wooded Spur & Plateau at [98, 16, -45] for the 5-Story Pagoda
      const dPagoda = Math.hypot(wx - PAGODA_POS.x, wz - PAGODA_POS.z);
      if (dPagoda < 42.0) {
        const spurBoost = (1.0 - smoothRange(10.0, 40.0, dPagoda)) * 7.5;
        naturalY = Math.max(naturalY * 0.65 + 7.0, naturalY + spurBoost * 0.35);
        const flatBlend = 1.0 - smoothRange(6.8, 18.5, dPagoda);
        naturalY = naturalY + (PAGODA_POS.y - naturalY) * flatBlend;
      }

      // Carve SW Outer River Valley & Channel (z > +39.6m)
      let inRiverBed = false;
      let riverBankFactor = 0;
      if (wz > halfWorld - 1.0) {
        const sw = evalSWRiver(wz);
        const dx = Math.abs(wx - sw.centerX);
        const valleyHalfW = sw.halfW + 14.0 + smoothRange(0, 160.0, wz - halfWorld) * 24.0;
        if (dx < valleyHalfW) {
          const valleyCarve = 1.0 - smoothRange(sw.halfW + 1.5, valleyHalfW, dx);
          const bankFloor = sw.waterY + 0.95 + fbm2Local(wx * 0.06, wz * 0.06, 2) * 1.4;
          naturalY = naturalY + (bankFloor - naturalY) * valleyCarve * 0.94;
          riverBankFactor = Math.max(riverBankFactor, (1.0 - smoothRange(sw.halfW, sw.halfW + 4.2, dx)));
        }
        if (dx < sw.halfW + 0.8 && wz < halfWorld + 235.0) {
          const bedBlend = 1.0 - smoothRange(sw.halfW * 0.65, sw.halfW + 0.8, dx);
          const bedY = sw.waterY - 1.35;
          naturalY = naturalY + (bedY - naturalY) * bedBlend;
          if (dx < sw.halfW + 0.15) inRiverBed = true;
        }
      }

      // Carve NE Gorge River Continuation (z < -39.6m)
      if (wz < -halfWorld + 1.0) {
        const ne = evalNERiver(wz);
        const dx = Math.abs(wx - ne.centerX);
        const gorgeHalfW = ne.halfW + 11.0 + smoothRange(0, 150.0, -halfWorld - wz) * 18.0;
        if (dx < gorgeHalfW) {
          const gorgeCarve = 1.0 - smoothRange(ne.halfW + 1.2, gorgeHalfW, dx);
          const canyonShelf = ne.waterY + 1.6 + ridgedFbm2(wx * 0.08, wz * 0.08, 2) * 3.8;
          naturalY = naturalY + (canyonShelf - naturalY) * gorgeCarve * 0.88;
          riverBankFactor = Math.max(riverBankFactor, (1.0 - smoothRange(ne.halfW, ne.halfW + 3.8, dx)));
        }
        const startOffset = perim.neDirectOpen ? 0.0 : 2.2;
        if (dx < ne.halfW + 0.7 && (-halfWorld - wz) >= startOffset && wz > -halfWorld - 210.0) {
          const bedBlend = 1.0 - smoothRange(ne.halfW * 0.6, ne.halfW + 0.7, dx);
          const bedY = ne.waterY - 1.25;
          naturalY = naturalY + (bedY - naturalY) * bedBlend;
          if (dx < ne.halfW + 0.1) inRiverBed = true;
        }
      }

      // Seamlessly weld to the exact inner valley perimeter at dOut = 0 .. 15m
      const seamBlend = smoothRange(0.55, 15.5, dOut);
      let finalY = rim.h + (naturalY - rim.h) * seamBlend;

      // Quantize into stepped voxel terraces (tighter steps right at the seam, bolder mountain steps afar)
      if (dPagoda < 7.2) {
        finalY = PAGODA_POS.y;
      } else if (dOut < 0.75) {
        // First 0.66m collar cell matches inner valley rim height closely
        finalY = Math.round(finalY / 0.22) * 0.22;
      } else {
        const q = hQuantum || 0.55;
        finalY = Math.round(finalY / q) * q;
      }

      // Determine authentic sRGB hex palette for this column
      const patchN = fbm2Local(wx * 0.048 - 4.2, wz * 0.048 + 8.6, 3);
      const blossomPatch = fbm2Local(wx * 0.062 + 19.4, wz * 0.062 - 13.1, 3);
      const micro = (hash2(Math.floor(wx * 0.9), Math.floor(wz * 0.9)) - 0.5) * 0.055;

      let hex;
      if (inRiverBed) {
        hex = lerpHex(0x2d484d, 0x4b5c5e, patchN);
      } else if (dPagoda < 7.6) {
        hex = lerpHex(0x5b6469, 0x456b3c, smoothRange(5.2, 7.6, dPagoda));
      } else if (riverBankFactor > 0.38 && dOut > 1.2) {
        hex = lerpHex(0x5e6768, 0x48733d, 1.0 - riverBankFactor * 0.65);
      } else if (radialDist > 265.0) {
        // Distant misty Kyoto indigo-cedar mountain range
        hex = lerpHex(0x274740, 0x384d66, smoothRange(265.0, 430.0, radialDist));
        if (finalY > 52.0 && patchN > 0.56) {
          hex = lerpHex(hex, 0x4d5b73, 0.55);
        }
      } else {
        // Outer meadows -> Dark emerald Japanese sugi cedar slopes (0x264e33, 0x34663f)
        const meadowCol = lerpHex(0x46763b, 0x598946, patchN);
        const cedarCol = lerpHex(0x264e33, 0x34663f, clamp(patchN * 1.25 - 0.1, 0, 1));
        const forestMix = smoothRange(45.0, 76.0, radialDist);
        hex = lerpHex(meadowCol, cedarCol, forestMix);

        // Wild yamazakura mountain cherry blossom patches (0xe86b97, 0xf79ec0) across ridges!
        const inSakuraBand = radialDist > 52.0 && radialDist < 245.0 && finalY > 9.5 && finalY < 56.0;
        const nearPagodaSakura = dPagoda > 8.5 && dPagoda < 28.0 && blossomPatch > 0.50;
        if ((inSakuraBand && blossomPatch > 0.635) || nearPagodaSakura) {
          const sakuraTone = lerpHex(0xe86b97, 0xf79ec0, clamp((blossomPatch - 0.50) * 3.2, 0, 1));
          hex = sakuraTone;
        } else if (finalY > 28.0 && patchN < 0.33) {
          // Craggy Kyoto slate-granite cliff outcrops on high ridges
          hex = lerpHex(0x4e5765, 0x646e7d, patchN * 3.0);
        }
      }

      // Blend smoothly with sampled inner valley rim color right along the ±39.6m boundary
      if (dOut < 6.5 && !inRiverBed) {
        hex = lerpHex(rim.col, hex, smoothRange(0.35, 6.5, dOut));
      }

      hex = shiftHex(hex, micro);
      return { y: finalY, hex, inRiverBed };
    }

    return {
      PAGODA_POS,
      FUJI_POS,
      evalSWRiver,
      evalNERiver,
      evaluateColumn
    };
  }

  // ============================================================================
  // MULTI-RING STEPPED VOXEL TERRAIN BUILDER (39.60m .. 498.96m, ZERO SEAMS)
  // ============================================================================
  function buildSteppedHorizonRings(THREE, field) {
    // Exact 3:1 nested voxel rings aligned to 39.60m (= 60 * 0.66m):
    // Ring A: 39.60m .. 59.40m   (cell = 0.66m, hStep = 0.33m)
    // Ring B: 59.40m .. 142.56m  (cell = 1.98m, hStep = 0.66m)
    // Ring C: 142.56m .. 285.12m (cell = 5.94m, hStep = 1.45m)
    // Ring D: 285.12m .. 498.96m (cell = 17.82m, hStep = 3.00m)
    const rings = [
      { halfCells: 90, holeCells: 60, cell: 0.66, hStep: 0.33 },
      { halfCells: 72, holeCells: 30, cell: 1.98, hStep: 0.66 },
      { halfCells: 48, holeCells: 24, cell: 5.94, hStep: 1.45 },
      { halfCells: 28, holeCells: 16, cell: 17.82, hStep: 3.00 }
    ];

    const builder = new MeshBuilder(THREE, 98000);
    const SKIRT_FLOOR_Y = -9.5;

    for (let rIdx = 0; rIdx < rings.length; rIdx++) {
      const { halfCells, holeCells, cell, hStep } = rings[rIdx];
      const span = halfCells * 2;
      const heights = new Float32Array(span * span);
      const colors = new Uint32Array(span * span);
      const valid = new Uint8Array(span * span);

      for (let gz = 0; gz < span; gz++) {
        const iz = gz - halfCells;
        const inHoleZ = iz >= -holeCells && iz < holeCells;
        const wz = (iz + 0.5) * cell;

        for (let gx = 0; gx < span; gx++) {
          const ix = gx - halfCells;
          if (inHoleZ && ix >= -holeCells && ix < holeCells) continue;

          const idx = gz * span + gx;
          const wx = (ix + 0.5) * cell;
          const sample = field.evaluateColumn(wx, wz, hStep);
          valid[idx] = 1;
          heights[idx] = sample.y;
          colors[idx] = sample.hex;
        }
      }

      for (let gz = 0; gz < span; gz++) {
        const iz = gz - halfCells;
        const z0 = iz * cell;
        const z1 = z0 + cell;

        for (let gx = 0; gx < span; gx++) {
          const idx = gz * span + gx;
          if (!valid[idx]) continue;

          const ix = gx - halfCells;
          const x0 = ix * cell;
          const x1 = x0 + cell;
          const h = heights[idx];
          const topHex = colors[idx];

          // Neighbor heights for baked step AO & exposed cliff riser faces
          const nxp = (gx + 1 < span && valid[idx + 1]) ? heights[idx + 1] : SKIRT_FLOOR_Y;
          const nxn = (gx - 1 >= 0 && valid[idx - 1]) ? heights[idx - 1] : SKIRT_FLOOR_Y;
          const nzp = (gz + 1 < span && valid[idx + span]) ? heights[idx + span] : SKIRT_FLOOR_Y;
          const nzn = (gz - 1 >= 0 && valid[idx - span]) ? heights[idx - span] : SKIRT_FLOOR_Y;

          // Subtle corner AO when adjacent neighbors tower above this terrace
          const occXp = (gx + 1 < span && valid[idx + 1] && nxp > h + 0.15) ? clamp((nxp - h) * 0.08, 0, 0.24) : 0;
          const occXn = (gx - 1 >= 0 && valid[idx - 1] && nxn > h + 0.15) ? clamp((nxn - h) * 0.08, 0, 0.24) : 0;
          const occZp = (gz + 1 < span && valid[idx + span] && nzp > h + 0.15) ? clamp((nzp - h) * 0.08, 0, 0.24) : 0;
          const occZn = (gz - 1 >= 0 && valid[idx - span] && nzn > h + 0.15) ? clamp((nzn - h) * 0.08, 0, 0.24) : 0;

          const ao0 = 1.0 - Math.max(occXn, occZp); // (x0, z1)
          const ao1 = 1.0 - Math.max(occXp, occZp); // (x1, z1)
          const ao2 = 1.0 - Math.max(occXp, occZn); // (x1, z0)
          const ao3 = 1.0 - Math.max(occXn, occZn); // (x0, z0)

          // Top terrace face (+Y)
          builder.pushQuad(
            x0, h, z1,
            x1, h, z1,
            x1, h, z0,
            x0, h, z0,
            0, 1, 0,
            topHex,
            ao0, ao1, ao2, ao3
          );

          // Cliff / Riser color: tall vertical drops expose mossy slate/earth rock strata
          const emitRiser = (dropToY, xA, zA, xB, zB, nx, nz) => {
            const drop = h - dropToY;
            if (drop <= 0.005) return;
            const isDeepApron = dropToY <= SKIRT_FLOOR_Y + 0.01;
            const rockMix = isDeepApron ? 0.35 : smoothRange(1.4, 5.5, drop);
            const riserHex = lerpHex(shiftHex(topHex, -0.05), 0x4b535f, rockMix);
            const botAO = isDeepApron ? 0.62 : clamp(0.84 - drop * 0.04, 0.58, 0.84);
            builder.pushQuad(
              xA, dropToY, zA,
              xB, dropToY, zB,
              xB, h, zB,
              xA, h, zA,
              nx, 0, nz,
              riserHex,
              botAO, botAO, 0.97, 0.97
            );
          };

          // +Z face
          emitRiser(nzp, x0, z1, x1, z1, 0, 1);
          // -Z face
          emitRiser(nzn, x1, z0, x0, z0, 0, -1);
          // +X face
          emitRiser(nxp, x1, z1, x1, z0, 1, 0);
          // -X face
          emitRiser(nxn, x0, z0, x0, z1, -1, 0);
        }
      }
    }

    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.86,
      metalness: 0.03
    });
    const mesh = new THREE.Mesh(builder.buildGeometry(), mat);
    mesh.name = 'OuterKyotoValleyTerrain';
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    return mesh;
  }

  // ============================================================================
  // FOOTHILL SUGI CEDAR SPIRES & YAMAZAKURA CANOPY BLOSSOM CLUSTERS (InstancedMesh)
  // ============================================================================
  function buildFoothillCanopyInstances(THREE, field) {
    const matrices = [];
    const hexColors = [];
    const dummy = new THREE.Object3D();

    const cedarPalette = [0x1f432b, 0x264e33, 0x2d5b3b, 0x34663f];
    const sakuraPalette = [0xe86b97, 0xf084ac, 0xf79ec0, 0xffb8d2];

    const pushInstance = (x, y, z, sx, sy, sz, rotY, hex) => {
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, rotY, 0);
      dummy.scale.set(sx, sy, sz);
      dummy.updateMatrix();
      matrices.push(dummy.matrix.clone());
      hexColors.push(hex);
    };

    // Scatter sculpted 3D cedar spires and yamazakura puffs across ridges (44m .. 195m)
    const totalCandidates = 920;
    for (let i = 0; i < totalCandidates; i++) {
      // Stratified golden-angle spiral in annulus 44m .. 192m
      const t = (i + 0.5) / totalCandidates;
      const radius = 44.0 + Math.pow(t, 0.78) * 148.0;
      const angle = i * 2.39996323;
      const wx = Math.cos(angle) * radius + (hash2(i, 11) - 0.5) * 5.0;
      const wz = Math.sin(angle) * radius + (hash2(i, 29) - 0.5) * 5.0;

      if (Math.abs(wx) < 42.2 && Math.abs(wz) < 42.2) continue;

      const dPagoda = Math.hypot(wx - field.PAGODA_POS.x, wz - field.PAGODA_POS.z);
      if (dPagoda < 9.2) continue; // Keep pagoda stone courtyard clear

      const sample = field.evaluateColumn(wx, wz, 0.66);
      if (sample.inRiverBed || sample.y < 5.2 || sample.y > 58.0) continue;

      // Avoid blocking the low SW river mouth or NE river bed
      if (wz > 39.0) {
        const sw = field.evalSWRiver(wz);
        if (Math.abs(wx - sw.centerX) < sw.halfW + 3.5) continue;
      }
      if (wz < -39.0) {
        const ne = field.evalNERiver(wz);
        if (Math.abs(wx - ne.centerX) < ne.halfW + 3.0) continue;
      }

      const blossomSignal = fbm2Local(wx * 0.062 + 19.4, wz * 0.062 - 13.1, 3);
      const isSakura = (blossomSignal > 0.60 && sample.y < 48.0) || (dPagoda < 26.0 && (i % 3 === 0));
      const scaleMul = 1.0 + smoothRange(50.0, 175.0, radius) * 0.85;
      const rot = hash2(i, 73) * Math.PI * 0.5;

      if (isSakura) {
        // Rounded 2-tier voxel yamazakura canopy puff
        const w = (3.0 + hash2(i, 41) * 2.2) * scaleMul;
        const h = (1.8 + hash2(i, 53) * 1.1) * scaleMul;
        const c1 = sakuraPalette[i % sakuraPalette.length];
        const c2 = sakuraPalette[(i + 2) % sakuraPalette.length];
        pushInstance(wx, sample.y + h * 0.55, wz, w, h, w * 0.92, rot, c1);
        pushInstance(wx + 0.35 * scaleMul, sample.y + h * 1.18, wz - 0.25 * scaleMul, w * 0.64, h * 0.72, w * 0.64, rot + 0.4, c2);
      } else {
        // Classic 3-tier tapered Japanese sugi cedar spire
        const baseW = (2.2 + hash2(i, 61) * 1.4) * scaleMul;
        const tierH = (2.1 + hash2(i, 83) * 1.2) * scaleMul;
        const cDark = cedarPalette[i % 2];
        const cMid = cedarPalette[1 + (i % 2)];
        const cTop = cedarPalette[2 + (i % 2)];
        pushInstance(wx, sample.y + tierH * 0.5, wz, baseW, tierH, baseW, rot, cDark);
        pushInstance(wx, sample.y + tierH * 1.22, wz, baseW * 0.72, tierH * 0.92, baseW * 0.72, rot + 0.25, cMid);
        pushInstance(wx, sample.y + tierH * 1.88, wz, baseW * 0.42, tierH * 0.85, baseW * 0.42, rot + 0.5, cTop);
      }
    }

    const boxGeo = new THREE.BoxGeometry(1, 1, 1);
    const mat = new THREE.MeshStandardMaterial({
      roughness: 0.78,
      metalness: 0.02
    });
    const inst = new THREE.InstancedMesh(boxGeo, mat, matrices.length);
    inst.name = 'OuterFoothillCedarAndYamazakura';
    const tmpCol = new THREE.Color();
    for (let i = 0; i < matrices.length; i++) {
      inst.setMatrixAt(i, matrices[i]);
      setColorHexSRGB(THREE, tmpCol, hexColors[i]);
      inst.setColorAt(i, tmpCol);
    }
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    inst.castShadow = false;
    inst.receiveShadow = true;
    return inst;
  }

  // ============================================================================
  // TRANSLUCENT JADE-BLUE OUTER RIVER RIBBONS (SW OUTLET & NE GORGE)
  // ============================================================================
  function buildOuterRiverRibbons(THREE, perim, field, sharedUniforms) {
    const positions = [];
    const normals = [];
    const colors = [];
    const indices = [];
    const tmpCol = new THREE.Color();

    function appendRibbon(zStart, zEnd, steps, evalFn, crossSegs) {
      const baseVert = positions.length / 3;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const wz = zStart + (zEnd - zStart) * t;
        const info = evalFn(wz);
        const y = info.waterY;

        for (let j = 0; j <= crossSegs; j++) {
          const u = (j / crossSegs) * 2.0 - 1.0; // -1 .. +1 across river width
          const wx = info.centerX + u * (info.halfW + 0.45);
          positions.push(wx, y, wz);
          normals.push(0, 1, 0);

          const edgeDist = Math.abs(u);
          // Rich jade-blue core transitioning to shallow emerald-teal banks & rapids shimmer
          let hex = lerpHex(0x2ca0ab, 0x206d70, smoothRange(0.25, 1.0, edgeDist));
          const foam = valueNoise2(wx * 0.28, wz * 0.28);
          if (foam > 0.72 && edgeDist < 0.75) {
            hex = lerpHex(hex, 0xcff5f8, (foam - 0.72) * 2.1);
          }
          setColorHexSRGB(THREE, tmpCol, hex);
          colors.push(tmpCol.r, tmpCol.g, tmpCol.b);
        }
      }

      const rowStride = crossSegs + 1;
      for (let i = 0; i < steps; i++) {
        for (let j = 0; j < crossSegs; j++) {
          const a = baseVert + i * rowStride + j;
          const b = a + 1;
          const c = a + rowStride + 1;
          const d = a + rowStride;
          // Ensure +Y winding regardless of zStart -> zEnd direction
          if (zEnd > zStart) {
            indices.push(a, d, c, a, c, b);
          } else {
            indices.push(a, b, c, a, c, d);
          }
        }
      }
    }

    // Southwest River Outlet Continuation (z = +39.60m .. +272m)
    appendRibbon(perim.halfWorld, perim.halfWorld + 232.0, 92, field.evalSWRiver, 6);

    // Northeast Gorge River Continuation (z = -39.60m/-41.8m .. -248m)
    const neZ0 = perim.neDirectOpen ? -perim.halfWorld : (-perim.halfWorld - 2.2);
    appendRibbon(neZ0, -perim.halfWorld - 208.0, 84, field.evalNERiver, 6);

    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geom.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geom.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geom.setIndex(indices);
    geom.computeBoundingSphere();

    const mat = new THREE.MeshPhysicalMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.83,
      roughness: 0.11,
      metalness: 0.05,
      ior: 1.333,
      reflectivity: 0.78,
      depthWrite: false
    });

    if (sharedUniforms && sharedUniforms.uTime) {
      mat.onBeforeCompile = (shader) => {
        shader.uniforms.uTime = sharedUniforms.uTime;
        shader.uniforms.uNightFactor = sharedUniforms.uNightFactor || { value: 0 };
        shader.vertexShader = `
          varying vec3 vRiverWorldPos;
          uniform float uTime;
        ` + shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
          #include <begin_vertex>
          vec3 wPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
          transformed.y += sin(uTime * 2.1 + wPos.x * 1.4 + wPos.z * 1.2) * 0.022
                         + cos(uTime * 1.6 - wPos.x * 1.1 + wPos.z * 1.7) * 0.016;
          vRiverWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
          `
        );
        shader.fragmentShader = `
          varying vec3 vRiverWorldPos;
          uniform float uTime;
          uniform float uNightFactor;
        ` + shader.fragmentShader.replace(
          '#include <dithering_fragment>',
          `
          float wA = sin(uTime * 2.3 + vRiverWorldPos.x * 2.2 - vRiverWorldPos.z * 1.9);
          float wB = cos(uTime * 1.8 - vRiverWorldPos.x * 1.7 + vRiverWorldPos.z * 2.5);
          float shimmer = pow(clamp((wA + wB) * 0.25 + 0.5, 0.0, 1.0), 3.4);
          gl_FragColor.rgb += vec3(0.34, 0.84, 0.94) * shimmer * 0.16 * (1.0 - uNightFactor * 0.55);
          #include <dithering_fragment>
          `
        );
      };
    }

    const mesh = new THREE.Mesh(geom, mat);
    mesh.name = 'OuterJadeRiverContinuation';
    mesh.renderOrder = 2;
    return mesh;
  }

  // ============================================================================
  // DISTANT 5-STORY VOXEL PAGODA (GOJŪ-NO-TŌ) ON EASTERN WOODED RIDGE [98, 16, -45]
  // ============================================================================
  function buildFiveStoryPagoda(THREE, origin) {
    const group = new THREE.Group();
    group.name = 'EasternGojuNoToPagoda';
    group.position.set(origin.x, origin.y, origin.z);

    const bodyBuilder = new MeshBuilder(THREE, 900);
    const spireBuilder = new MeshBuilder(THREE, 180);
    const windowBuilder = new MeshBuilder(THREE, 120);

    // 1. Stepped Ashlar Stone Base (Kidan) + West-facing stone stairs
    bodyBuilder.pushBox(0, -0.8, 0, 11.4, 2.0, 11.4, 0x89909a, 0x707782, 0.68, true);
    bodyBuilder.pushBox(0, 1.2, 0, 9.4, 1.05, 9.4, 0x9aa1ab, 0x7d8490, 0.74, true);
    // Low stone curb trim
    bodyBuilder.pushBox(0, 2.25, 0, 8.2, 0.28, 8.2, 0x626873, 0x545a64, 0.80, true);
    // Stone approach steps facing West (-X, toward the valley)
    for (let s = 0; s < 4; s++) {
      bodyBuilder.pushBox(-5.1 - s * 0.55, 1.45 - s * 0.42, 0, 0.75, 0.46, 3.0, 0x959ca6, 0x767d88, 0.72, true);
    }

    // 2. Five Diminishing Vermilion/Cedar Stories with Upturned Dark Kawara Roofs
    let curY = 2.53;
    for (let tier = 0; tier < 5; tier++) {
      const t = tier / 4;
      const coreW = 5.75 - t * 2.15;       // 5.75m -> 3.60m
      const wallH = 2.65 - t * 0.45;       // 2.65m -> 2.20m
      const eaveW = 10.6 - t * 3.55;       // 10.60m -> 7.05m

      // Dark cedar sill & balcony deck (mawari-en)
      if (tier > 0) {
        const deckW = coreW + 1.55;
        bodyBuilder.pushBox(0, curY - 0.18, 0, deckW, 0.24, deckW, 0x523121, 0x3f2418, 0.70, false);
        // Vermilion balcony railings on 4 sides
        const railR = deckW * 0.5 - 0.12;
        const railH = 0.42;
        bodyBuilder.pushBox(0, curY + 0.06, railR, deckW, railH, 0.18, 0xb8362a, 0x962a20, 0.8, false);
        bodyBuilder.pushBox(0, curY + 0.06, -railR, deckW, railH, 0.18, 0xb8362a, 0x962a20, 0.8, false);
        bodyBuilder.pushBox(railR, curY + 0.06, 0, 0.18, railH, deckW, 0xb8362a, 0x962a20, 0.8, false);
        bodyBuilder.pushBox(-railR, curY + 0.06, 0, 0.18, railH, deckW, 0xb8362a, 0x962a20, 0.8, false);
      }

      // Main cedar & white-plaster/vermilion core wall
      bodyBuilder.pushBox(0, curY, 0, coreW, wallH, coreW, 0xa93327, 0xb6382b, 0.68, true);

      // 4 Bold Vermilion Corner Pillars & lintel bracket beam (tokyō)
      const pOff = coreW * 0.5 - 0.16;
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          bodyBuilder.pushBox(sx * pOff, curY, sz * pOff, 0.46, wallH, 0.46, 0x8a261d, 0x7a2119, 0.72, true);
        }
      }
      bodyBuilder.pushBox(0, curY + wallH - 0.34, 0, coreW + 0.65, 0.36, coreW + 0.65, 0x7d251d, 0x691e17, 0.62, false);

      // Warm Glowing Lattice Windows on all 4 facades (2 per facade for rich warm presence)
      const winH = wallH * 0.52;
      const winY = curY + wallH * 0.24;
      const winSpan = coreW * 0.22;
      const winSep = coreW * 0.20;
      const faceOut = coreW * 0.5 + 0.05;

      for (const side of [-1, 1]) {
        // West (-X) & East (+X) facades
        windowBuilder.pushBox(-faceOut, winY, side * winSep, 0.12, winH, winSpan, 0xffe3a8, 0xffd78c, 1.0, false);
        windowBuilder.pushBox(faceOut, winY, side * winSep, 0.12, winH, winSpan, 0xffe3a8, 0xffd78c, 1.0, false);
        // North (-Z) & South (+Z) facades
        windowBuilder.pushBox(side * winSep, winY, -faceOut, winSpan, winH, 0.12, 0xffe3a8, 0xffd78c, 1.0, false);
        windowBuilder.pushBox(side * winSep, winY, faceOut, winSpan, winH, 0.12, 0xffe3a8, 0xffd78c, 1.0, false);
      }

      // Multi-tiered Dark Kawara Tile Roof with upturned corner eaves (sori)
      const roofY = curY + wallH;
      // Vermilion underside rafter soffit
      bodyBuilder.pushBox(0, roofY, 0, eaveW * 0.94, 0.22, eaveW * 0.94, 0x2a303b, 0x8c2920, 0.58, false);
      // Lower wide kawara eave slab
      bodyBuilder.pushBox(0, roofY + 0.20, 0, eaveW, 0.34, eaveW, 0x2c3340, 0x222733, 0.72, false);
      // Mid stepped roof slope
      bodyBuilder.pushBox(0, roofY + 0.54, 0, eaveW * 0.78, 0.36, eaveW * 0.78, 0x343c4b, 0x272d3a, 0.80, true);
      // Upper roof shoulder
      bodyBuilder.pushBox(0, roofY + 0.90, 0, eaveW * 0.56, 0.34, eaveW * 0.56, 0x3b4454, 0x2c3340, 0.86, true);

      // 4 Signature Upturned Corner Eave Tips + Diagonal Ridge Ribs (kudarimune)
      const tipPos = eaveW * 0.46;
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          // Stepped upturned sori corner blocks
          bodyBuilder.pushBox(sx * tipPos, roofY + 0.42, sz * tipPos, 1.15, 0.30, 1.15, 0x394252, 0x262c38, 0.82, false);
          bodyBuilder.pushBox(sx * (tipPos + 0.36), roofY + 0.64, sz * (tipPos + 0.36), 0.72, 0.28, 0.72, 0x454f62, 0x2d3442, 0.88, false);
          // Warm glowing hanging eave lantern under 1st and 5th roofs
          if (tier === 0 || tier === 4) {
            windowBuilder.pushBox(sx * (tipPos * 0.92), roofY - 0.36, sz * (tipPos * 0.92), 0.28, 0.34, 0.28, 0xffdfb0, 0xffcf88, 1.0, false);
          }
        }
      }

      curY = roofY + 1.24;
    }

    // 3. Golden Sōrin Spire Finial crowning the 5th roof
    // Roban & Fukubachi base
    spireBuilder.pushBox(0, curY, 0, 1.85, 0.42, 1.85, 0xd4a63e, 0xb88c2c, 0.78, true);
    spireBuilder.pushBox(0, curY + 0.42, 0, 1.35, 0.38, 1.35, 0xe4b952, 0xc99c38, 0.84, true);
    // Central bronze-gold mast (sakkan)
    const spireH = 6.2;
    spireBuilder.pushBox(0, curY + 0.80, 0, 0.34, spireH, 0.34, 0xf0c965, 0xd4aa42, 0.9, true);
    // 9 Sacred Kurin Rings
    for (let r = 0; r < 9; r++) {
      const rt = r / 8;
      const ringW = 1.18 - rt * 0.48;
      const ry = curY + 1.15 + r * 0.44;
      spireBuilder.pushBox(0, ry, 0, ringW, 0.16, ringW, 0xf7d679, 0xd8ae48, 0.92, false);
    }
    // Suien flame filigree & Hōju sacred jewel at apex
    spireBuilder.pushBox(0, curY + 5.25, 0, 0.95, 0.75, 0.16, 0xf5d170, 0xdba943, 0.95, false);
    spireBuilder.pushBox(0, curY + 5.25, 0, 0.16, 0.75, 0.95, 0xf5d170, 0xdba943, 0.95, false);
    spireBuilder.pushBox(0, curY + 6.25, 0, 0.56, 0.56, 0.56, 0xffe494, 0xf0c659, 1.0, false);

    const bodyMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.74,
      metalness: 0.06
    });
    const spireMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.28,
      metalness: 0.68
    });
    const windowMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.35,
      metalness: 0.0
    });
    setColorHexSRGB(THREE, windowMat.emissive, 0xff9d3b);
    windowMat.emissiveIntensity = 0.85;

    const bodyMesh = new THREE.Mesh(bodyBuilder.buildGeometry(), bodyMat);
    const spireMesh = new THREE.Mesh(spireBuilder.buildGeometry(), spireMat);
    const windowMesh = new THREE.Mesh(windowBuilder.buildGeometry(), windowMat);
    bodyMesh.receiveShadow = true;
    group.add(bodyMesh, spireMesh, windowMesh);

    return { group, windowMat };
  }

  // ============================================================================
  // MAJESTIC SNOW-CROWNED MOUNT FUJI VOXEL SILHOUETTE [-55, -2, -310] -> y ~ 98m
  // ============================================================================
  function applyGentleHorizonFogClamp(material, maxFogFactor) {
    material.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <fog_fragment>',
        `
        #ifdef USE_FOG
          #ifdef FOG_EXP2
            float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
          #else
            float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
          #endif
          fogFactor = clamp(fogFactor * ${(maxFogFactor).toFixed(2)}, 0.0, ${(maxFogFactor).toFixed(2)});
          gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
        #endif
        `
      );
    };
    return material;
  }

  function buildMountFuji(THREE, fujiOrigin) {
    const group = new THREE.Group();
    group.name = 'MountFujiVoxelSilhouette';
    group.position.set(fujiOrigin.x, fujiOrigin.y, fujiOrigin.z); // [-55, -2, -310]

    // Local height above y = -2: reaches +100.2m -> world y ~ 98.2m!
    const cell = 3.2;
    const halfN = 50; // [-160m .. +160m] footprint
    const span = halfN * 2;
    const hStep = 1.55;
    const BASE_DROP = -6.0;

    const heights = new Float32Array(span * span);
    const isSnow = new Uint8Array(span * span);
    const colHex = new Uint32Array(span * span);
    const valid = new Uint8Array(span * span);

    for (let gz = 0; gz < span; gz++) {
      const lz = (gz - halfN + 0.5) * cell;
      for (let gx = 0; gx < span; gx++) {
        const lx = (gx - halfN + 0.5) * cell;
        const r = Math.hypot(lx, lz);
        if (r > 158.0) continue;

        const theta = Math.atan2(lz, lx);
        // Classic sweeping concave logarithmic/power volcanic profile
        const craterR = 13.8 + Math.sin(theta * 3.0 + 0.7) * 1.1;
        let rawH;
        if (r <= craterR) {
          // Authentic shallow summit caldera rim with Kengamine highest peak
          const rimCrest = 100.0 + Math.sin(theta * 3.0 - 0.8) * 1.4 + Math.cos(theta * 5.0) * 0.7;
          const craterDip = (1.0 - smoothRange(craterR * 0.45, craterR, r)) * 5.2;
          rawH = rimCrest - craterDip;
        } else {
          const u = clamp((r - craterR) / (156.0 - craterR), 0, 1);
          // Concave sweeping logarithmic/exponential curve
          const sweep = Math.pow(1.0 - u, 2.08);
          const ribs = (Math.sin(theta * 8.0 + r * 0.015) * 0.55 + Math.cos(theta * 13.0 - 0.6) * 0.45)
                     * (1.0 - u) * 2.6;
          const tex = (fbm2Local(lx * 0.03, lz * 0.03, 3) - 0.5) * 3.2 * (1.0 - u * 0.5);
          rawH = 100.0 * sweep + ribs + tex;
        }

        if (rawH <= 1.2) continue;
        const qH = Math.round(rawH / hStep) * hStep;
        const idx = gz * span + gx;
        valid[idx] = 1;
        heights[idx] = qH;

        // Jagged multi-fingered snow cap reaching down volcanic gullies!
        const gullyFingers = Math.cos(theta * 9.0 + 0.4) * 7.8
                           + Math.sin(theta * 15.0 - 1.1) * 5.2
                           + Math.cos(theta * 5.0 + 2.1) * 3.6
                           + (fbm2Local(lx * 0.055, lz * 0.055, 2) - 0.5) * 6.0;
        const snowThreshold = 66.5 + gullyFingers;

        if (qH >= snowThreshold) {
          isSnow[idx] = 1;
          const snowShade = valueNoise2(lx * 0.09, lz * 0.09);
          colHex[idx] = lerpHex(0xe9effc, 0xf7f9ff, smoothRange(0.2, 0.75, snowShade));
        } else {
          // Terraced indigo-slate volcanic rings (0x3b4968, 0x4d5d80)
          const ringBand = ((Math.floor(qH / hStep) + (gx + gz)) & 1) * 0.35
                         + valueNoise2(lx * 0.05, lz * 0.05) * 0.65;
          colHex[idx] = lerpHex(0x3b4968, 0x4d5d80, clamp(ringBand, 0, 1));
        }
      }
    }

    const rockBuilder = new MeshBuilder(THREE, 12000);
    const snowBuilder = new MeshBuilder(THREE, 6000);

    for (let gz = 0; gz < span; gz++) {
      const z0 = (gz - halfN) * cell;
      const z1 = z0 + cell;
      for (let gx = 0; gx < span; gx++) {
        const idx = gz * span + gx;
        if (!valid[idx]) continue;

        const x0 = (gx - halfN) * cell;
        const x1 = x0 + cell;
        const h = heights[idx];
        const hex = colHex[idx];
        const target = isSnow[idx] ? snowBuilder : rockBuilder;

        const nxp = (gx + 1 < span && valid[idx + 1]) ? heights[idx + 1] : BASE_DROP;
        const nxn = (gx - 1 >= 0 && valid[idx - 1]) ? heights[idx - 1] : BASE_DROP;
        const nzp = (gz + 1 < span && valid[idx + span]) ? heights[idx + span] : BASE_DROP;
        const nzn = (gz - 1 >= 0 && valid[idx - span]) ? heights[idx - span] : BASE_DROP;

        const ao = 0.96;
        target.pushQuad(x0, h, z1, x1, h, z1, x1, h, z0, x0, h, z0, 0, 1, 0, hex, ao, ao, 1.0, 1.0);

        const riserCol = isSnow[idx] ? lerpHex(0xdbe5fa, 0xf7f9ff, 0.65) : shiftHex(hex, -0.04);
        if (h > nzp + 0.01) {
          target.pushQuad(x0, nzp, z1, x1, nzp, z1, x1, h, z1, x0, h, z1, 0, 0, 1, riserCol, 0.78, 0.78, 0.98, 0.98);
        }
        if (h > nzn + 0.01) {
          target.pushQuad(x1, nzn, z0, x0, nzn, z0, x0, h, z0, x1, h, z0, 0, 0, -1, riserCol, 0.78, 0.78, 0.98, 0.98);
        }
        if (h > nxp + 0.01) {
          target.pushQuad(x1, nxp, z1, x1, nxp, z0, x1, h, z0, x1, h, z1, 1, 0, 0, riserCol, 0.76, 0.76, 0.96, 0.96);
        }
        if (h > nxn + 0.01) {
          target.pushQuad(x0, nxn, z0, x0, nxn, z1, x0, h, z1, x0, h, z0, -1, 0, 0, riserCol, 0.76, 0.76, 0.96, 0.96);
        }
      }
    }

    const rockMat = applyGentleHorizonFogClamp(new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.84,
      metalness: 0.04
    }), 0.58);

    const snowMat = applyGentleHorizonFogClamp(new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.55,
      metalness: 0.02
    }), 0.52);

    const rockMesh = new THREE.Mesh(rockBuilder.buildGeometry(), rockMat);
    const snowMesh = new THREE.Mesh(snowBuilder.buildGeometry(), snowMat);
    group.add(rockMesh, snowMesh);

    // Soft Floating Cloud Collar orbiting Mount Fuji's mid-slopes (y ~ 38m .. 58m)
    const collarGroup = new THREE.Group();
    collarGroup.name = 'FujiCloudCollar';
    group.add(collarGroup);

    return { group, collarGroup };
  }

  // ============================================================================
  // DRIFTING TRANSLUCENT VALLEY MIST RIBBONS & FUJI CLOUD COLLAR
  // ============================================================================
  function buildMistAndClouds(THREE, field, fujiCollarGroup, sharedUniforms) {
    const mistGroup = new THREE.Group();
    mistGroup.name = 'DriftingValleyMistRibbons';

    // Custom soft-feathered mist shader (zero hard polygon edges from any 1st-person or aerial angle!)
    const mistMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: (sharedUniforms && sharedUniforms.uTime) || { value: 0 },
        uNightFactor: (sharedUniforms && sharedUniforms.uNightFactor) || { value: 0 },
        uTintDay: { value: setColorHexSRGB(THREE, new THREE.Color(), 0xf7f5fa) },
        uTintSunset: { value: setColorHexSRGB(THREE, new THREE.Color(), 0xffd8e2) },
        uTintNight: { value: setColorHexSRGB(THREE, new THREE.Color(), 0x3b4a6b) },
        uSunElev: { value: 0.5 }
      },
      vertexShader: `
        attribute float aRibbonSeed;
        attribute float aRibbonOpacity;
        varying vec2 vUv;
        varying float vSeed;
        varying float vAlphaScale;
        varying vec3 vWorldPos;

        void main() {
          vUv = uv;
          vSeed = aRibbonSeed;
          vAlphaScale = aRibbonOpacity;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uNightFactor;
        uniform vec3 uTintDay;
        uniform vec3 uTintSunset;
        uniform vec3 uTintNight;
        uniform float uSunElev;

        varying vec2 vUv;
        varying float vSeed;
        varying float vAlphaScale;
        varying vec3 vWorldPos;

        void main() {
          // Elliptical feathering so every edge dissolves smoothly to 0.0
          vec2 centered = vUv * 2.0 - 1.0;
          float radial = dot(centered, centered);
          if (radial >= 1.0) discard;
          float env = pow(1.0 - radial, 1.85);

          // Gentle drifting internal wisp waves
          float w1 = sin(vUv.x * 9.0 + uTime * 0.22 + vSeed * 6.28) * 0.5 + 0.5;
          float w2 = cos(vUv.y * 6.0 - uTime * 0.16 + vSeed * 11.3) * 0.5 + 0.5;
          float wisp = 0.62 + 0.38 * (w1 * 0.6 + w2 * 0.4);

          float sunsetFactor = clamp(1.0 - abs(uSunElev - 0.16) * 3.2, 0.0, 1.0) * (1.0 - uNightFactor * 0.8);
          vec3 col = mix(uTintDay, uTintSunset, sunsetFactor * 0.55);
          col = mix(col, uTintNight, clamp(uNightFactor * 0.82, 0.0, 0.82));

          float alpha = env * wisp * vAlphaScale;
          gl_FragColor = vec4(col, alpha);
        }
      `
    });

    function createCurvedMistRibbon(radius, arcAngle, width, yTilt, opacity, seed) {
      const segsU = 18;
      const segsV = 4;
      const pos = [];
      const uvs = [];
      const seeds = [];
      const opacities = [];
      const idx = [];

      for (let iv = 0; iv <= segsV; iv++) {
        const v = iv / segsV;
        const rOff = (v - 0.5) * width;
        for (let iu = 0; iu <= segsU; iu++) {
          const u = iu / segsU;
          const ang = (u - 0.5) * arcAngle;
          const r = radius + rOff;
          const x = Math.sin(ang) * r;
          const z = Math.cos(ang) * r - radius;
          const y = Math.sin(u * Math.PI) * yTilt + (v - 0.5) * (yTilt * 0.35);
          pos.push(x, y, z);
          uvs.push(u, v);
          seeds.push(seed);
          opacities.push(opacity);
        }
      }

      const stride = segsU + 1;
      for (let iv = 0; iv < segsV; iv++) {
        for (let iu = 0; iu < segsU; iu++) {
          const a = iv * stride + iu;
          const b = a + 1;
          const c = a + stride + 1;
          const d = a + stride;
          idx.push(a, b, c, a, c, d);
        }
      }

      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      g.setAttribute('aRibbonSeed', new THREE.Float32BufferAttribute(seeds, 1));
      g.setAttribute('aRibbonOpacity', new THREE.Float32BufferAttribute(opacities, 1));
      g.setIndex(idx);
      g.computeBoundingSphere();

      const m = new THREE.Mesh(g, mistMat);
      m.renderOrder = 3;
      return m;
    }

    const animatedRibbons = [];

    // 1. Romantic mist wreathing the Eastern Wooded Ridge & Pagoda base ([98, 16, -45])
    const pagodaMistSpecs = [
      { dx: -8, dy: -2.2, dz: 4, r: 42, arc: 1.05, w: 26, op: 0.42, spd: 0.19 },
      { dx: 4, dy: -0.6, dz: -6, r: 38, arc: 1.15, w: 24, op: 0.36, spd: -0.15 },
      { dx: -14, dy: -3.8, dz: -10, r: 48, arc: 0.95, w: 28, op: 0.34, spd: 0.14 },
      { dx: 8, dy: 1.1, dz: 8, r: 34, arc: 0.90, w: 20, op: 0.28, spd: -0.21 }
    ];
    for (let i = 0; i < pagodaMistSpecs.length; i++) {
      const s = pagodaMistSpecs[i];
      const mesh = createCurvedMistRibbon(s.r, s.arc, s.w, 1.8, s.op, i * 0.27 + 0.1);
      const bx = field.PAGODA_POS.x + s.dx;
      const by = field.PAGODA_POS.y + s.dy;
      const bz = field.PAGODA_POS.z + s.dz;
      const rotY = Math.atan2(-bx, -bz) + (i - 1.5) * 0.25;
      mesh.position.set(bx, by, bz);
      mesh.rotation.y = rotY;
      mistGroup.add(mesh);
      animatedRibbons.push({
        mesh,
        baseX: bx, baseY: by, baseZ: bz, baseRotY: rotY,
        ampX: 3.6, ampZ: 3.2, ampY: 0.45,
        speed: s.spd, phase: i * 1.7
      });
    }

    // 2. Concentric Valley Mist Ribbons nestled between Kyoto mountain ridges (radius 76m .. 225m)
    const valleyMistCount = 18;
    for (let i = 0; i < valleyMistCount; i++) {
      const angle = (i / valleyMistCount) * Math.PI * 2 + (hash2(i, 99) - 0.5) * 0.18;
      const dist = 78.0 + (i % 3) * 44.0 + hash2(i, 45) * 18.0;
      const bx = Math.cos(angle) * dist;
      const bz = Math.sin(angle) * dist;
      const ground = field.evaluateColumn(bx, bz, 1.0);
      const by = Math.max(9.5, Math.min(26.0, ground.y + 2.2 + (i % 2) * 3.0));

      const mesh = createCurvedMistRibbon(
        dist * 0.85,
        0.58 + (i % 3) * 0.12,
        28.0 + (i % 3) * 10.0,
        2.2,
        0.26 + (i % 2) * 0.07,
        i * 0.37
      );
      const rotY = Math.atan2(-bx, -bz);
      mesh.position.set(bx, by, bz);
      mesh.rotation.y = rotY;
      mistGroup.add(mesh);
      animatedRibbons.push({
        mesh,
        baseX: bx, baseY: by, baseZ: bz, baseRotY: rotY,
        ampX: 5.5, ampZ: 5.5, ampY: 0.65,
        speed: (i % 2 === 0 ? 1 : -1) * (0.09 + (i % 4) * 0.03),
        phase: i * 1.13
      });
    }

    // 3. Soft Floating Cloud Collar around Mount Fuji (local to Fuji [-55, -2, -310])
    const collarCount = 8;
    for (let i = 0; i < collarCount; i++) {
      const ang = (i / collarCount) * Math.PI * 2;
      const r = 74.0 + (i % 2) * 16.0;
      const lx = Math.cos(ang) * r;
      const lz = Math.sin(ang) * r;
      const ly = 44.0 + (i % 3) * 5.5;
      const mesh = createCurvedMistRibbon(r, 0.95, 34.0, 3.2, 0.38, 4.2 + i * 0.41);
      const rotY = Math.atan2(-lx, -lz);
      mesh.position.set(lx, ly, lz);
      mesh.rotation.y = rotY;
      fujiCollarGroup.add(mesh);
      animatedRibbons.push({
        mesh,
        baseX: lx, baseY: ly, baseZ: lz, baseRotY: rotY,
        ampX: 4.5, ampZ: 3.5, ampY: 0.9,
        speed: 0.08 + (i % 3) * 0.025,
        phase: i * 0.85
      });
    }

    return { mistGroup, mistMat, animatedRibbons };
  }

  // ============================================================================
  // MAIN FACTORY: createHorizonBackdrop
  // ============================================================================
  function createHorizonBackdrop(THREE, world, meta, sharedUniforms) {
    const group = new THREE.Group();
    group.name = 'HorizonBackdropGroup';

    const perim = sampleWorldPerimeter(world, meta);
    const field = createHorizonField(perim);

    // 1 & 2. Seamless Outer Valley Skirt & Concentric Layered Voxel Kyoto Mountain Ridges (39.6m .. 498.9m)
    const terrainMesh = buildSteppedHorizonRings(THREE, field);
    const canopyMesh = buildFoothillCanopyInstances(THREE, field);
    const riverRibbonMesh = buildOuterRiverRibbons(THREE, perim, field, sharedUniforms);
    group.add(terrainMesh, canopyMesh, riverRibbonMesh);

    // 3. Distant 5-Story Voxel Pagoda (Gojū-no-tō) on Eastern Wooded Ridge [98, 16, -45]
    const pagoda = buildFiveStoryPagoda(THREE, field.PAGODA_POS);
    group.add(pagoda.group);

    // 4. Majestic Snow-Crowned Mount Fuji Voxel Silhouette [-55, -2, -310] -> y ~ 98m
    const fuji = buildMountFuji(THREE, field.FUJI_POS);
    group.add(fuji.group);

    // 5. Drifting Translucent Valley Mist Ribbons & Fuji Cloud Collar
    const mist = buildMistAndClouds(THREE, field, fuji.collarGroup, sharedUniforms);
    group.add(mist.mistGroup);

    function update(dt, elapsed, state) {
      const t = elapsed || 0;
      const st = state || {};

      // Boost warm glowing pagoda windows with state.lanternBoost & evening candle flicker
      const lanternBoost = st.lanternBoost !== undefined
        ? st.lanternBoost
        : ((sharedUniforms && sharedUniforms.uLanternBoost && sharedUniforms.uLanternBoost.value) || 0);
      const candleFlicker = 0.95 + 0.05 * Math.sin(t * 4.3 + 1.2);
      pagoda.windowMat.emissiveIntensity = (0.55 + lanternBoost * 2.35) * candleFlicker;

      // Update mist sun elevation tinting
      if (sharedUniforms && sharedUniforms.uSunDir && sharedUniforms.uSunDir.value) {
        mist.mistMat.uniforms.uSunElev.value = sharedUniforms.uSunDir.value.y;
      }

      // Gently drift valley mist ribbons & slowly revolve Mount Fuji's cloud collar
      fuji.collarGroup.rotation.y = t * 0.012;
      const windMul = (sharedUniforms && sharedUniforms.uWindStrength)
        ? clamp(sharedUniforms.uWindStrength.value, 0.5, 2.2)
        : 1.0;

      const ribbons = mist.animatedRibbons;
      for (let i = 0; i < ribbons.length; i++) {
        const r = ribbons[i];
        const ph = t * r.speed * windMul + r.phase;
        r.mesh.position.x = r.baseX + Math.sin(ph) * r.ampX;
        r.mesh.position.z = r.baseZ + Math.cos(ph * 0.83) * r.ampZ;
        r.mesh.position.y = r.baseY + Math.sin(ph * 0.65 + 1.1) * r.ampY;
        r.mesh.rotation.y = r.baseRotY + Math.sin(ph * 0.4) * 0.045;
      }
    }

    return {
      group,
      update
    };
  }

  window.SakuraLandscape.createHorizonBackdrop = createHorizonBackdrop;
})();
