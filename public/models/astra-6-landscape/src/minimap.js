import { heightAt, paths, places, riverX, riverWidth } from './geography.js';

export function createMinimap(canvas, trees) {
  const context = canvas.getContext('2d');
  const backing = document.createElement('canvas');
  backing.width = canvas.width; backing.height = canvas.height;
  const map = backing.getContext('2d');
  const project = (x, z) => [(x + 55) * 2, (z + 55) * 2];
  for (let x = 0; x < 220; x += 3) for (let y = 0; y < 200; y += 3) {
    const h = heightAt(x / 2 - 55, y / 2 - 55);
    map.fillStyle = h > 14 ? '#a3b399' : h > 7 ? '#b5c1a5' : '#c9d1b7';
    map.fillRect(x, y, 3, 3);
  }
  map.lineCap = 'round'; map.lineJoin = 'round';
  for (let z = -55; z < 45; z++) {
    map.strokeStyle = '#81b5b0'; map.lineWidth = riverWidth(z) * 4;
    map.beginPath(); map.moveTo(...project(riverX(z), z)); map.lineTo(...project(riverX(z + 1), z + 1)); map.stroke();
  }
  for (const path of paths) {
    map.strokeStyle = '#ece4c8'; map.lineWidth = 3.2; map.beginPath();
    path.forEach(([x, z], i) => i ? map.lineTo(...project(x, z)) : map.moveTo(...project(x, z)));
    map.stroke();
  }
  for (const tree of trees) {
    const [x, y] = project(tree.x, tree.z);
    map.fillStyle = '#d5a5ae'; map.beginPath(); map.arc(x, y, tree.s * 4, 0, Math.PI * 2); map.fill();
  }
  const [bx, by] = project(riverX(4), 4);
  map.fillStyle = '#a95b4b'; map.fillRect(bx - 12, by - 3, 24, 6);
  const [sx, sy] = project(25, -30);
  map.fillStyle = '#596e61'; map.fillRect(sx - 6, sy - 5, 12, 10);
  for (const place of places.slice(1)) {
    const [x, y] = project(place.x, place.z);
    map.fillStyle = '#f2efdc'; map.strokeStyle = '#7c8e74'; map.lineWidth = 1;
    map.beginPath(); map.arc(x, y, 3, 0, Math.PI * 2); map.fill(); map.stroke();
  }
  return {
    update(position, heading) {
      context.clearRect(0, 0, 220, 200); context.drawImage(backing, 0, 0);
      const [x, y] = project(position.x, position.z);
      context.save(); context.translate(x, y); context.rotate(heading * Math.PI / 180);
      context.fillStyle = '#a5566c'; context.strokeStyle = '#fff6df'; context.lineWidth = 1.6;
      context.beginPath(); context.moveTo(0, -7); context.lineTo(4.5, 5); context.lineTo(0, 3); context.lineTo(-4.5, 5); context.closePath(); context.fill(); context.stroke(); context.restore();
      canvas.setAttribute('aria-label', `Valley map. Position ${position.x.toFixed(1)}, ${position.z.toFixed(1)}. Elevation ${position.y.toFixed(1)} metres. Facing ${Math.round(heading)} degrees.`);
    },
  };
}
