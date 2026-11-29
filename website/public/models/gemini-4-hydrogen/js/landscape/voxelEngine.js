import * as THREE from 'three';

export const MAT_AIR = 0;
export const MAT_OPAQUE = 1;
export const MAT_EMISSIVE = 2;
export const MAT_WATER = 3;
export const MAT_FOAM = 4;

export function hash3(x, y, z) {
  let n = (x * 374761393 + y * 668265263 + z * 2147483647) | 0;
  n = (n ^ (n >> 13)) * 1274126177;
  return ((n ^ (n >> 16)) >>> 0) / 4294967295;
}

export function adjustHex(hex, brightnessOffset) {
  let r = (hex >> 16) & 0xff;
  let g = (hex >> 8) & 0xff;
  let b = hex & 0xff;
  const f = 1 + brightnessOffset;
  r = Math.max(0, Math.min(255, Math.round(r * f)));
  g = Math.max(0, Math.min(255, Math.round(g * f)));
  b = Math.max(0, Math.min(255, Math.round(b * f)));
  return (r << 16) | (g << 8) | b;
}

export function pickPalette(palette, x, y, z, seed = 0) {
  const h = hash3(x + seed * 17, y + seed * 31, z + seed * 53);
  return palette[Math.floor(h * palette.length) % palette.length];
}

const FACES = [
  { n: [1, 0, 0], u: [0, 1, 0], v: [0, 0, 1], shade: 0.94 },
  { n: [-1, 0, 0], u: [0, 0, 1], v: [0, 1, 0], shade: 0.87 },
  { n: [0, 1, 0], u: [0, 0, 1], v: [1, 0, 0], shade: 1.00 },
  { n: [0, -1, 0], u: [1, 0, 0], v: [0, 0, 1], shade: 0.70 },
  { n: [0, 0, 1], u: [1, 0, 0], v: [0, 1, 0], shade: 0.96 },
  { n: [0, 0, -1], u: [0, 1, 0], v: [1, 0, 0], shade: 0.84 },
];

const CORNERS = [
  [-1, -1, 0, 0],
  [1, -1, 1, 0],
  [1, 1, 1, 1],
  [-1, 1, 0, 1],
];

const AO_CURVE = [1.0, 0.82, 0.65, 0.47];

export class LandscapeVoxelGrid {
  constructor(sizeX = 240, sizeY = 112, sizeZ = 240) {
    this.sizeX = sizeX;
    this.sizeY = sizeY;
    this.sizeZ = sizeZ;
    this.halfX = sizeX * 0.5;
    this.halfZ = sizeZ * 0.5;

    const total = sizeX * sizeY * sizeZ;
    this.types = new Uint8Array(total);
    this.colors = new Uint32Array(total);
    this.colMaxY = new Uint8Array(sizeX * sizeZ);
    this.voxelCount = 0;
  }

  inBounds(x, y, z) {
    return (
      x >= 0 && x < this.sizeX &&
      y >= 0 && y < this.sizeY &&
      z >= 0 && z < this.sizeZ
    );
  }

  index(x, y, z) {
    return x + this.sizeX * (z + this.sizeZ * y);
  }

  set(x, y, z, color, matType = MAT_OPAQUE, jitter = 0) {
    const ix = Math.round(x);
    const iy = Math.round(y);
    const iz = Math.round(z);
    if (!this.inBounds(ix, iy, iz)) return;

    const idx = this.index(ix, iy, iz);
    const prev = this.types[idx];

    if (matType === MAT_AIR) {
      if (prev !== MAT_AIR) this.voxelCount--;
      this.types[idx] = MAT_AIR;
      this.colors[idx] = 0;
      return;
    }

    if (prev === MAT_AIR) this.voxelCount++;
    this.types[idx] = matType;

    const colIdx = ix + this.sizeX * iz;
    if (iy > this.colMaxY[colIdx]) this.colMaxY[colIdx] = iy;

    let c = typeof color === 'function' ? color(ix, iy, iz) : color;
    if (jitter > 0) {
      const h = (hash3(ix, iy, iz) - 0.5) * 2 * jitter;
      c = adjustHex(c, h);
    }
    this.colors[idx] = c;
  }

  getType(x, y, z) {
    if (!this.inBounds(x, y, z)) return MAT_AIR;
    return this.types[this.index(x, y, z)];
  }

  isSolid(x, y, z) {
    const t = this.getType(x, y, z);
    return t === MAT_OPAQUE || t === MAT_EMISSIVE || t === MAT_FOAM;
  }

  isOccluder(x, y, z) {
    const t = this.getType(x, y, z);
    return t === MAT_OPAQUE || t === MAT_FOAM || t === MAT_EMISSIVE;
  }

  fillColumn(x, y0, y1, z, colorFn, matType = MAT_OPAQUE, jitter = 0) {
    if (x < 0 || x >= this.sizeX || z < 0 || z >= this.sizeZ) return;
    const ay = Math.max(0, Math.round(Math.min(y0, y1)));
    const by = Math.min(this.sizeY - 1, Math.round(Math.max(y0, y1)));
    for (let y = ay; y <= by; y++) {
      this.set(x, y, z, colorFn, matType, jitter);
    }
  }

  fillBox(x0, y0, z0, x1, y1, z1, color, matType = MAT_OPAQUE, jitter = 0) {
    const ax = Math.max(0, Math.round(Math.min(x0, x1)));
    const bx = Math.min(this.sizeX - 1, Math.round(Math.max(x0, x1)));
    const ay = Math.max(0, Math.round(Math.min(y0, y1)));
    const by = Math.min(this.sizeY - 1, Math.round(Math.max(y0, y1)));
    const az = Math.max(0, Math.round(Math.min(z0, z1)));
    const bz = Math.min(this.sizeZ - 1, Math.round(Math.max(z0, z1)));
    for (let y = ay; y <= by; y++) {
      for (let z = az; z <= bz; z++) {
        for (let x = ax; x <= bx; x++) {
          this.set(x, y, z, color, matType, jitter);
        }
      }
    }
  }

  fillEllipsoid(cx, cy, cz, rx, ry, rz, color, matType = MAT_OPAQUE, density = 1.0, jitter = 0, overwrite = true) {
    const x0 = Math.max(0, Math.floor(cx - rx));
    const x1 = Math.min(this.sizeX - 1, Math.ceil(cx + rx));
    const y0 = Math.max(0, Math.floor(cy - ry));
    const y1 = Math.min(this.sizeY - 1, Math.ceil(cy + ry));
    const z0 = Math.max(0, Math.floor(cz - rz));
    const z1 = Math.min(this.sizeZ - 1, Math.ceil(cz + rz));

    for (let y = y0; y <= y1; y++) {
      const dy = (y - cy) / ry;
      for (let z = z0; z <= z1; z++) {
        const dz = (z - cz) / rz;
        for (let x = x0; x <= x1; x++) {
          const dx = (x - cx) / rx;
          const dist2 = dx * dx + dy * dy + dz * dz;
          if (dist2 <= 1.0) {
            if (!overwrite && this.getType(x, y, z) !== MAT_AIR) continue;
            if (density < 1.0 && dist2 > 0.52) {
              if (hash3(x * 3, y * 5, z * 7) > density) continue;
            }
            this.set(x, y, z, color, matType, jitter);
          }
        }
      }
    }
  }

  drawSphere(cx, cy, cz, r, color, matType = MAT_OPAQUE, jitter = 0, overwrite = true) {
    this.fillEllipsoid(cx, cy, cz, r, r, r, color, matType, 1.0, jitter, overwrite);
  }

  drawTaperedSegment(p0, p1, r0, r1, color, matType = MAT_OPAQUE, jitter = 0.05) {
    const dx = p1.x - p0.x;
    const dy = p1.y - p0.y;
    const dz = p1.z - p0.z;
    const dist = Math.hypot(dx, dy, dz);
    const steps = Math.max(1, Math.ceil(dist * 2.1));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const x = p0.x + dx * t;
      const y = p0.y + dy * t;
      const z = p0.z + dz * t;
      const r = r0 + (r1 - r0) * t;
      if (r <= 0.65) {
        this.set(Math.round(x), Math.round(y), Math.round(z), color, matType, jitter);
      } else {
        this.drawSphere(x, y, z, r, color, matType, jitter);
      }
    }
  }

  // First-person voxel collision & stair/bridge height query
  // Returns { walkable: boolean, floorY: number, inWater: boolean }
  queryWalkable(wx, wz, currentFootY, maxStepUp = 2.0, bodyHeight = 4) {
    const gx = Math.floor(wx + this.halfX);
    const gz = Math.floor(wz + this.halfZ);
    if (gx < 4 || gx >= this.sizeX - 4 || gz < 4 || gz >= this.sizeZ - 4) {
      return { walkable: false, floorY: currentFootY, inWater: false };
    }

    const startSearchY = Math.min(this.sizeY - bodyHeight - 2, Math.floor(currentFootY + maxStepUp));
    let foundTop = -1;

    for (let y = startSearchY; y >= 1; y--) {
      if (this.isSolid(gx, y, gz)) {
        // Check vertical headroom above voxel y (y+1 .. y+bodyHeight must be non-solid)
        let clear = true;
        for (let h = 1; h <= bodyHeight; h++) {
          if (this.isSolid(gx, y + h, gz)) {
            clear = false;
            break;
          }
        }
        if (clear) {
          foundTop = y + 1;
          break;
        }
      }
    }

    if (foundTop < 0) {
      return { walkable: false, floorY: currentFootY, inWater: false };
    }

    const inWater = this.getType(gx, foundTop, gz) === MAT_WATER || this.getType(gx, foundTop + 1, gz) === MAT_WATER;
    return { walkable: true, floorY: foundTop, inWater };
  }

  buildChunkedMeshes(chunkSize = 60) {
    const opaqueMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.74,
      metalness: 0.04,
    });
    opaqueMat.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vVoxelUv;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvVoxelUv = uv;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vVoxelUv;')
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          vec2 vEdgeD = min(vVoxelUv, 1.0 - vVoxelUv);
          float vMinD = min(vEdgeD.x, vEdgeD.y);
          vec2 vFw = fwidth(vVoxelUv);
          float vEdgeW = max(0.06, max(vFw.x, vFw.y) * 1.2);
          float vEdgeFactor = smoothstep(0.0, vEdgeW, vMinD);
          float vRimBoost = smoothstep(0.02, 0.08, vMinD) * (1.0 - smoothstep(0.08, 0.16, vMinD));
          diffuseColor.rgb *= mix(0.89, 1.01, vEdgeFactor);
          diffuseColor.rgb += diffuseColor.rgb * (vRimBoost * 0.055);`
        );
    };

    const emissiveMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      emissive: new THREE.Color(0xffb866),
      emissiveIntensity: 1.55,
      roughness: 0.35,
      metalness: 0.0,
    });
    emissiveMat.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        totalEmissiveRadiance *= diffuseColor.rgb * 1.55;`
      );
    };

    const foamMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.32,
      metalness: 0.0,
      emissive: new THREE.Color(0x9bd7ff),
      emissiveIntensity: 0.16,
    });

    const waterUniforms = { uWaterTime: { value: 0 } };
    const waterMat = new THREE.MeshPhysicalMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.78,
      roughness: 0.07,
      metalness: 0.06,
      ior: 1.33,
      reflectivity: 0.85,
      clearcoat: 0.9,
      clearcoatRoughness: 0.08,
      depthWrite: false,
    });
    waterMat.onBeforeCompile = (shader) => {
      shader.uniforms.uWaterTime = waterUniforms.uWaterTime;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vWaterWorldPos;')
        .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWaterWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uWaterTime;\nvarying vec3 vWaterWorldPos;')
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          float wave1 = sin(vWaterWorldPos.x * 0.65 + uWaterTime * 1.8) * cos(vWaterWorldPos.z * 0.55 - uWaterTime * 1.3);
          float wave2 = sin((vWaterWorldPos.x + vWaterWorldPos.z) * 0.9 - uWaterTime * 2.3);
          float shimmer = smoothstep(0.45, 0.95, 0.5 + 0.25 * wave1 + 0.25 * wave2);
          diffuseColor.rgb += vec3(0.11, 0.17, 0.20) * shimmer;`
        );
    };

    const worldGroup = new THREE.Group();
    worldGroup.name = 'SakuraValleyWorld';
    const raycastTargets = [];
    const tmpColor = new THREE.Color();

    for (let cz = 0; cz < this.sizeZ; cz += chunkSize) {
      for (let cx = 0; cx < this.sizeX; cx += chunkSize) {
        const xEnd = Math.min(this.sizeX, cx + chunkSize);
        const zEnd = Math.min(this.sizeZ, cz + chunkSize);

        const buckets = {
          opaque: { positions: [], normals: [], colors: [], uvs: [], indices: [] },
          emissive: { positions: [], normals: [], colors: [], uvs: [], indices: [] },
          water: { positions: [], normals: [], colors: [], uvs: [], indices: [] },
          foam: { positions: [], normals: [], colors: [], uvs: [], indices: [] },
        };

        for (let z = cz; z < zEnd; z++) {
          for (let x = cx; x < xEnd; x++) {
            const maxY = this.colMaxY[x + this.sizeX * z];
            const wx = x - this.halfX;
            const wz = z - this.halfZ;

            for (let y = 0; y <= maxY; y++) {
              const idx = this.index(x, y, z);
              const type = this.types[idx];
              if (type === MAT_AIR) continue;

              const hex = this.colors[idx];
              tmpColor.setHex(hex, THREE.SRGBColorSpace);
              const baseR = tmpColor.r;
              const baseG = tmpColor.g;
              const baseB = tmpColor.b;

              const bucket =
                type === MAT_EMISSIVE
                  ? buckets.emissive
                  : type === MAT_WATER
                  ? buckets.water
                  : type === MAT_FOAM
                  ? buckets.foam
                  : buckets.opaque;

              for (let f = 0; f < 6; f++) {
                const face = FACES[f];
                const nx = x + face.n[0];
                const ny = y + face.n[1];
                const nz = z + face.n[2];

                // Skip outer world skirt bottom/outermost wall faces below terrain
                if (nx < 0 || nx >= this.sizeX || nz < 0 || nz >= this.sizeZ || ny < 0) continue;

                const neighborType = this.getType(nx, ny, nz);
                if (type === MAT_WATER) {
                  if (neighborType !== MAT_AIR) continue;
                } else {
                  if (neighborType !== MAT_AIR && neighborType !== MAT_WATER) continue;
                }

                const vertStart = bucket.positions.length / 3;
                const aos = [1, 1, 1, 1];
                const aoCounts = [0, 0, 0, 0];

                for (let c = 0; c < 4; c++) {
                  const [su, sv, uvU, uvV] = CORNERS[c];
                  const vx = wx + 0.5 + 0.5 * face.n[0] + 0.5 * (su * face.u[0] + sv * face.v[0]);
                  const vy = y + 0.5 + 0.5 * face.n[1] + 0.5 * (su * face.u[1] + sv * face.v[1]);
                  const vz = wz + 0.5 + 0.5 * face.n[2] + 0.5 * (su * face.u[2] + sv * face.v[2]);

                  bucket.positions.push(vx, vy, vz);
                  bucket.normals.push(face.n[0], face.n[1], face.n[2]);
                  bucket.uvs.push(uvU, uvV);

                  if (type === MAT_OPAQUE || type === MAT_FOAM) {
                    const s1 = this.isOccluder(nx + su * face.u[0], ny + su * face.u[1], nz + su * face.u[2]) ? 1 : 0;
                    const s2 = this.isOccluder(nx + sv * face.v[0], ny + sv * face.v[1], nz + sv * face.v[2]) ? 1 : 0;
                    const cr = (s1 && s2)
                      ? 1
                      : (this.isOccluder(
                          nx + su * face.u[0] + sv * face.v[0],
                          ny + su * face.u[1] + sv * face.v[1],
                          nz + su * face.u[2] + sv * face.v[2]
                        ) ? 1 : 0);
                    const occ = (s1 && s2) ? 3 : (s1 + s2 + cr);
                    aoCounts[c] = occ;
                    aos[c] = AO_CURVE[occ] * face.shade;
                  } else {
                    aos[c] = type === MAT_EMISSIVE ? 1.0 : face.shade;
                  }

                  bucket.colors.push(baseR * aos[c], baseG * aos[c], baseB * aos[c]);
                }

                if (aoCounts[0] + aoCounts[2] > aoCounts[1] + aoCounts[3]) {
                  bucket.indices.push(
                    vertStart + 1, vertStart + 2, vertStart + 3,
                    vertStart + 1, vertStart + 3, vertStart + 0
                  );
                } else {
                  bucket.indices.push(
                    vertStart + 0, vertStart + 1, vertStart + 2,
                    vertStart + 0, vertStart + 2, vertStart + 3
                  );
                }
              }
            }
          }
        }

        if (buckets.opaque.positions.length > 0) {
          const m = new THREE.Mesh(this._makeGeometry(buckets.opaque), opaqueMat);
          m.castShadow = true;
          m.receiveShadow = true;
          worldGroup.add(m);
          raycastTargets.push(m);
        }
        if (buckets.emissive.positions.length > 0) {
          const m = new THREE.Mesh(this._makeGeometry(buckets.emissive), emissiveMat);
          worldGroup.add(m);
        }
        if (buckets.foam.positions.length > 0) {
          const m = new THREE.Mesh(this._makeGeometry(buckets.foam), foamMat);
          m.castShadow = true;
          m.receiveShadow = true;
          worldGroup.add(m);
        }
        if (buckets.water.positions.length > 0) {
          const m = new THREE.Mesh(this._makeGeometry(buckets.water), waterMat);
          m.receiveShadow = true;
          m.renderOrder = 2;
          worldGroup.add(m);
        }
      }
    }

    return {
      group: worldGroup,
      raycastTargets,
      emissiveMat,
      waterMat,
      waterUniforms,
      voxelCount: this.voxelCount,
    };
  }

  _makeGeometry(bucket) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(bucket.positions, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(bucket.normals, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(bucket.colors, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(bucket.uvs, 2));
    geo.setIndex(bucket.indices);
    geo.computeBoundingSphere();
    return geo;
  }
}
