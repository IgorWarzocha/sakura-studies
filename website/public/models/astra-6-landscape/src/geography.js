export const WALK_LIMIT = 66;
export const CELL = 1;
export const riverX = z => -6 + Math.sin(z * .055) * 9 + Math.sin(z * .13) * 2;
export const riverWidth = z => 3.35 + Math.sin(z * .087) * .55;
export const waterLevel = z => z < -44 ? 7.3 : .55;
export const bridge = { x: riverX(4), z: 4, halfLength: 6, halfWidth: 1.7 };
export const paths = [
  [[24, 27], [19, 21], [15, 16], [8, 10], [3, 5], [bridge.x + 6, 4]],
  [[8, 10], [7, 2], [11, -6], [17, -14], [23, -22], [25, -25.3]],
  [[bridge.x - 6, 4], [-17, 4], [-21, -6], [-26, -18], [-22, -30]],
];
export const places = [
  { id: 'overlook', name: 'Sakura Valley', japanese: '桜の谷', x: 24, z: 27, lookX: -1, lookY: 4.8, lookZ: -9 },
  { id: 'bridge', name: 'River crossing', japanese: '春の橋', x: bridge.x + 7.7, z: 5.4, lookX: bridge.x - 8, lookY: 4, lookZ: -3 },
  { id: 'grove', name: 'The sakura grove', japanese: '桜の杜', x: 8, z: 11, lookX: 5, lookY: 7, lookZ: -1 },
  { id: 'shrine', name: 'Hillside shrine', japanese: '山の社', x: 22, z: -17, lookX: 25, lookY: 13, lookZ: -31 },
];

export function pathDistance(x, z) {
  let distance = Infinity;
  for (const path of paths) for (let i = 1; i < path.length; i++) {
    const [ax, az] = path[i - 1], [bx, bz] = path[i];
    const dx = bx - ax, dz = bz - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    distance = Math.min(distance, Math.hypot(x - ax - t * dx, z - az - t * dz));
  }
  return distance;
}

const hill = (x, z, cx, cz, rx, rz, h) => Math.exp(-(((x - cx) / rx) ** 2) - ((z - cz) / rz) ** 2) * h;
const smooth = t => { const x = Math.max(0, Math.min(1, t)); return x * x * (3 - 2 * x); };

function elevation(x, z) {
  const distance = Math.abs(x - riverX(z));
  const noise = Math.sin(x * .17 + z * .06) * Math.cos(z * .15 - x * .04);
  const plateau = smooth((-z - 38) / 10) * 6.8;
  let ground = 1.7 + noise * .5 + plateau;
  ground += hill(x, z, 26, -30, 19, 22, 7.5);
  ground += hill(x, z, 24, 29, 13, 15, 4.5);
  ground += hill(x, z, -38, -24, 17, 23, 9);
  const sides = Math.max(0, Math.abs(x) - 37);
  ground += sides * .24 + Math.max(0, -z - 58) * .19;
  ground += Math.max(0, sides - 12) * (.22 + .2 * Math.sin(x * .07 + z * .04));
  ground += hill(x, z, -48, -83, 20, 19, 21) + hill(x, z, 51, -106, 30, 24, 29);
  ground += hill(x, z, -13, -123, 25, 28, 26);
  const bank = smooth((distance - riverWidth(z) + .3) / 2.15);
  return (waterLevel(z) - .9) * (1 - bank) + ground * bank;
}

// Navigation and near terrain use precisely the same stepped height field.
export function heightAt(x, z) {
  const cx = Math.floor(x / CELL) * CELL + CELL / 2;
  const cz = Math.floor(z / CELL) * CELL + CELL / 2;
  return Math.round(elevation(cx, cz) / .3) * .3;
}

export function bridgeHeight(x, z) {
  if (Math.abs(x - bridge.x) > bridge.halfLength + 1e-8 || Math.abs(z - bridge.z) > bridge.halfWidth - .18) return null;
  return 1.95 + 1.2 * Math.cos((x - bridge.x) / 6 * Math.PI / 2);
}

export function walkingHeight(x, z) { return bridgeHeight(x, z) ?? heightAt(x, z); }
export function isRiver(x, z) { return heightAt(x, z) < waterLevel(z) + .12; }

export function canOccupy(x, z, fromHeight, obstacles) {
  if (Math.abs(x) > WALK_LIMIT || Math.abs(z) > WALK_LIMIT) return false;
  const deck = bridgeHeight(x, z);
  if (deck === null && isRiver(x, z)) return false;
  if (Math.abs(walkingHeight(x, z) - fromHeight) > .76) return false;
  for (const obstacle of obstacles) {
    if (obstacle.type === 'circle' && Math.hypot(x - obstacle.x, z - obstacle.z) < obstacle.radius + .28) return false;
    if (obstacle.type === 'box' && Math.abs(x - obstacle.x) < obstacle.halfX + .27 && Math.abs(z - obstacle.z) < obstacle.halfZ + .27) return false;
  }
  return true;
}

export function seededRandom(seed = 1123) {
  return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
}
