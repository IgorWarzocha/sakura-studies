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

// 6 voxel faces where U x V === N (outward CCW)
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

export class VoxelGrid {
  constructor(sizeX = 128, sizeY = 104, sizeZ = 128) {
    this.sizeX = sizeX;
    this.sizeY = sizeY;
    this.sizeZ = sizeZ;
    const total = sizeX * sizeY * sizeZ;
    this.types = new Uint8Array(total);
    this.colors = new Uint32Array(total);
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

  isOccluder(x, y, z) {
    const t = this.getType(x, y, z);
    return t === MAT_OPAQUE || t === MAT_FOAM || t === MAT_EMISSIVE;
  }

  fillBox(x0, y0, z0, x1, y1, z1, color, matType = MAT_OPAQUE, jitter = 0) {
    const ax = Math.round(Math.min(x0, x1)), bx = Math.round(Math.max(x0, x1));
    const ay = Math.round(Math.min(y0, y1)), by = Math.round(Math.max(y0, y1));
    const az = Math.round(Math.min(z0, z1)), bz = Math.round(Math.max(z0, z1));
    for (let y = ay; y <= by; y++) {
      for (let z = az; z <= bz; z++) {
        for (let x = ax; x <= bx; x++) {
          this.set(x, y, z, color, matType, jitter);
        }
      }
    }
  }

  fillEllipsoid(cx, cy, cz, rx, ry, rz, color, matType = MAT_OPAQUE, density = 1.0, jitter = 0, overwrite = true) {
    const x0 = Math.floor(cx - rx);
    const x1 = Math.ceil(cx + rx);
    const y0 = Math.floor(cy - ry);
    const y1 = Math.ceil(cy + ry);
    const z0 = Math.floor(cz - rz);
    const z1 = Math.ceil(cz + rz);

    for (let y = y0; y <= y1; y++) {
      const dy = (y - cy) / ry;
      for (let z = z0; z <= z1; z++) {
        const dz = (z - cz) / rz;
        for (let x = x0; x <= x1; x++) {
          const dx = (x - cx) / rx;
          const dist2 = dx * dx + dy * dy + dz * dz;
          if (dist2 <= 1.0) {
            if (!overwrite && this.getType(x, y, z) !== MAT_AIR) continue;
            if (density < 1.0 && dist2 > 0.5) {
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
    const steps = Math.max(1, Math.ceil(dist * 2.2));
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

  buildMeshes() {
    const buckets = {
      opaque: { positions: [], normals: [], colors: [], uvs: [], indices: [] },
      emissive: { positions: [], normals: [], colors: [], uvs: [], indices: [] },
      water: { positions: [], normals: [], colors: [], uvs: [], indices: [] },
      foam: { positions: [], normals: [], colors: [], uvs: [], indices: [] },
    };

    const halfX = this.sizeX * 0.5;
    const halfZ = this.sizeZ * 0.5;
    const tmpColor = new THREE.Color();

    for (let y = 0; y < this.sizeY; y++) {
      for (let z = 0; z < this.sizeZ; z++) {
        for (let x = 0; x < this.sizeX; x++) {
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

          const wx = x - halfX;
          const wy = y;
          const wz = z - halfZ;

          for (let f = 0; f < 6; f++) {
            const face = FACES[f];
            const nx = x + face.n[0];
            const ny = y + face.n[1];
            const nz = z + face.n[2];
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
              const vy = wy + 0.5 + 0.5 * face.n[1] + 0.5 * (su * face.u[1] + sv * face.v[1]);
              const vz = wz + 0.5 + 0.5 * face.n[2] + 0.5 * (su * face.u[2] + sv * face.v[2]);

              bucket.positions.push(vx, vy, vz);
              bucket.normals.push(face.n[0], face.n[1], face.n[2]);
              bucket.uvs.push(uvU, uvV);

              if (type === MAT_OPAQUE || type === MAT_FOAM) {
                const s1 = this.isOccluder(
                  nx + su * face.u[0],
                  ny + su * face.u[1],
                  nz + su * face.u[2]
                ) ? 1 : 0;
                const s2 = this.isOccluder(
                  nx + sv * face.v[0],
                  ny + sv * face.v[1],
                  nz + sv * face.v[2]
                ) ? 1 : 0;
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

    const group = new THREE.Group();
    group.name = 'VoxelDiorama';

    // 1. Opaque Matte/Satin Voxel Mesh with micro-bevel edge highlights & crisp AO
    const opaqueGeo = this._makeGeometry(buckets.opaque);
    const opaqueMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.72,
      metalness: 0.05,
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
          float vEdgeW = max(0.065, max(vFw.x, vFw.y) * 1.2);
          float vEdgeFactor = smoothstep(0.0, vEdgeW, vMinD);
          float vRimBoost = smoothstep(0.02, 0.08, vMinD) * (1.0 - smoothstep(0.08, 0.16, vMinD));
          diffuseColor.rgb *= mix(0.89, 1.01, vEdgeFactor);
          diffuseColor.rgb += diffuseColor.rgb * (vRimBoost * 0.06);`
        );
    };
    const opaqueMesh = new THREE.Mesh(opaqueGeo, opaqueMat);
    opaqueMesh.castShadow = true;
    opaqueMesh.receiveShadow = true;
    opaqueMesh.name = 'OpaqueVoxels';
    group.add(opaqueMesh);

    // 2. Emissive Voxel Mesh (Lantern cores, shoji paper glow)
    const emissiveGeo = this._makeGeometry(buckets.emissive);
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
    const emissiveMesh = new THREE.Mesh(emissiveGeo, emissiveMat);
    emissiveMesh.name = 'EmissiveVoxels';
    group.add(emissiveMesh);

    // 3. Foam / Mist Voxels
    const foamGeo = this._makeGeometry(buckets.foam);
    const foamMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.32,
      metalness: 0.0,
      emissive: new THREE.Color(0x9bd7ff),
      emissiveIntensity: 0.16,
    });
    const foamMesh = new THREE.Mesh(foamGeo, foamMat);
    foamMesh.castShadow = true;
    foamMesh.receiveShadow = true;
    foamMesh.name = 'FoamVoxels';
    group.add(foamMesh);

    // 4. Translucent Water Voxel Mesh with Animated Ripple & Fresnel Shimmer
    const waterUniforms = { uWaterTime: { value: 0 } };
    const waterGeo = this._makeGeometry(buckets.water);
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
          diffuseColor.rgb += vec3(0.10, 0.16, 0.19) * shimmer;`
        );
    };
    const waterMesh = new THREE.Mesh(waterGeo, waterMat);
    waterMesh.receiveShadow = true;
    waterMesh.renderOrder = 2;
    waterMesh.name = 'WaterVoxels';
    group.add(waterMesh);

    return {
      group,
      opaqueMesh,
      emissiveMesh,
      emissiveMat,
      foamMesh,
      waterMesh,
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
