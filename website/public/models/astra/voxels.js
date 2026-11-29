import * as THREE from 'three';

// Only exposed faces are emitted. Corner occlusion is baked from the three
// neighboring cells, so tiny blossom creases have depth without a heavy SSAO pass.
const faces = [
  { n: [1, 0, 0], u: [0, 0, -1], v: [0, 1, 0] },
  { n: [-1, 0, 0], u: [0, 0, 1], v: [0, 1, 0] },
  { n: [0, 1, 0], u: [1, 0, 0], v: [0, 0, -1] },
  { n: [0, -1, 0], u: [1, 0, 0], v: [0, 0, 1] },
  { n: [0, 0, 1], u: [1, 0, 0], v: [0, 1, 0] },
  { n: [0, 0, -1], u: [-1, 0, 0], v: [0, 1, 0] },
];
const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
const key = (x, y, z) => ((x + 512) & 1023) | (((y + 512) & 1023) << 10) | (((z + 512) & 1023) << 20);

export function voxelVolume(size) {
  const cells = new Map();
  function set(x, y, z, color) { cells.set(key(x, y, z), color); }
  function ellipsoid(center, radius, colorAt, noise = 0) {
    const bounds = radius.map((r, axis) => [Math.floor((center[axis] - r) / size), Math.ceil((center[axis] + r) / size)]);
    for (let x = bounds[0][0]; x <= bounds[0][1]; x++) for (let y = bounds[1][0]; y <= bounds[1][1]; y++) for (let z = bounds[2][0]; z <= bounds[2][1]; z++) {
      const position = [x * size, y * size, z * size];
      const distance = position.reduce((sum, value, axis) => sum + ((value - center[axis]) / radius[axis]) ** 2, 0);
      const edge = Math.sin(x * 1.87 + z * .76) * Math.cos(y * 1.63 - x * .53);
      if (distance < 1 + edge * noise) set(x, y, z, colorAt(x, y, z, distance));
    }
  }
  function limb(start, end, startRadius, endRadius, colorAt) {
    const length = Math.hypot(...end.map((value, axis) => value - start[axis]));
    const steps = Math.ceil(length / (size * .7));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const radius = startRadius + (endRadius - startRadius) * t;
      ellipsoid(start.map((value, axis) => value + (end[axis] - value) * t), [radius, radius, radius], colorAt);
    }
  }
  function mesh(material) {
    const positions = [], normals = [], colors = [], indices = [];
    const colorCache = new Map();
    const color = new THREE.Color();
    for (const [packed, hex] of cells) {
      const p = [(packed & 1023) - 512, ((packed >>> 10) & 1023) - 512, ((packed >>> 20) & 1023) - 512];
      if (!colorCache.has(hex)) colorCache.set(hex, new THREE.Color(hex));
      for (const { n, u, v } of faces) {
        const outer = p.map((value, axis) => value + n[axis]);
        if (cells.has(key(...outer))) continue;
        const base = positions.length / 3;
        const shades = [];
        for (const [a, b] of corners) {
          const sideU = cells.has(key(...outer.map((value, axis) => value + u[axis] * a))) ? 1 : 0;
          const sideV = cells.has(key(...outer.map((value, axis) => value + v[axis] * b))) ? 1 : 0;
          const diagonal = cells.has(key(...outer.map((value, axis) => value + u[axis] * a + v[axis] * b))) ? 1 : 0;
          const shade = sideU && sideV ? 3 : sideU + sideV + diagonal;
          shades.push(shade);
          positions.push(...p.map((value, axis) => (value + n[axis] * .5 + u[axis] * a * .5 + v[axis] * b * .5) * size));
          normals.push(...n);
          color.copy(colorCache.get(hex)).multiplyScalar([1, .83, .68, .53][shade]);
          colors.push(color.r, color.g, color.b);
        }
        if (shades[0] + shades[2] > shades[1] + shades[3]) indices.push(base, base + 1, base + 3, base + 1, base + 2, base + 3);
        else indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geometry.setIndex(indices);
    geometry.computeBoundingSphere();
    const result = new THREE.Mesh(geometry, material);
    result.castShadow = true;
    result.receiveShadow = true;
    return result;
  }
  return { set, ellipsoid, limb, mesh };
}
