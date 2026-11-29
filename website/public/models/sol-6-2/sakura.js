import * as THREE from 'three';
import { seeded } from './voxels.js';

const branches = [
  [[-3.25,.05,-1.42],[-3.37,1.22,-1.38],[-3.1,2.52,-1.43],[-2.7,3.57,-1.52],[-2.65,4.55,-1.71]],
  [[-3.14,2.34,-1.41],[-3.97,3.18,-1.22],[-4.82,3.88,-1.34],[-5.13,4.88,-1.51]],
  [[-3.99,3.15,-1.22],[-4.69,3.55,-.54],[-5.31,4.35,.22],[-5.83,4.55,.42]],
  [[-2.83,3.18,-1.50],[-2.12,3.72,-.85],[-1.04,4.1,-.55],[-.3,4.85,-.45]],
  [[-2.18,3.71,-.88],[-1.83,4.19,.19],[-1.67,4.89,.9],[-1.4,5.40,1.09]],
  [[-2.72,3.69,-1.59],[-2.49,4.83,-2.35],[-2.68,5.49,-2.79],[-2.64,6.08,-3.05]],
  [[-3.00,2.76,-1.44],[-3.56,3.40,.03],[-3.86,4.17,1.08],[-3.96,4.83,1.31]],
  [[-2.71,3.75,-1.56],[-1.84,4.25,-2.34],[-.95,4.74,-2.72],[-.43,5.52,-2.86]],
  [[-3.99,3.17,-1.2],[-4.4,3.75,-2.13],[-4.77,4.4,-2.73],[-5.10,5.01,-2.98]],
  [[-2.16,3.72,-.85],[-1.54,3.49,-.29],[-.66,3.54,.02],[.28,3.67,.35],[1.13,4.07,.77]],
  [[-3.57,3.42,.04],[-4.20,3.60,1.03],[-4.86,3.79,1.86],[-5.40,4.02,2.32]]
];
const girths = [[1.05,.88,.64,.46], [.53,.4,.28], [.33,.24,.14], [.47,.35,.22], [.28,.23,.15],
  [.46,.32,.19], [.43,.29,.18], [.35,.26,.13], [.34,.25,.17], [.27,.21,.16,.11], [.18,.13,.08]];
const lobes = [
  [-5.49,5.02,-2.51,1.54,.89,1.31], [-5.57,4.51,.21,1.51,.76,1.19],
  [-4.92,5.64,-1.10,1.42,1.18,1.3], [-4.0,4.96,1.32,1.24,.79,1.26],
  [-3.87,6.04,-.64,1.39,.98,1.34], [-3.21,6.49,-2.54,1.44,1.06,1.13],
  [-2.18,6.03,-3.01,1.28,.94,1.1], [-2.33,5.22,-.56,1.48,1.03,1.35],
  [-1.57,5.38,1.34,1.53,.94,1.28], [-.61,5.62,-2.96,1.35,.94,1.1],
  [-.24,4.66,-.48,1.38,.72,1.14], [.87,4.91,-1.15,1.07,.60,.90],
  [-3.41,4.63,2.12,1.07,.68,.87], [-6.68,4.73,-1.03,.75,.61,.98],
  [-2.22,6.44,-.84,1.05,.94,1.04], [1.15,4.16,.81,.67,.37,.56],
  [-5.39,4.19,2.36,.73,.44,.57], [-5.80,4.36,1.90,.53,.42,.55],
  [-4.94,5.94,.03,.89,.63,.77]
];

export function buildSakura(solid) {
  const rng = seeded(7043);
  branches.forEach((points, branch) => {
    points.slice(1).forEach((b, i) => {
      const a = points[i];
      const width = girths[branch][i];
      solid.beam(a, b, width, width * .85, i % 2 === 0 ? '#62453e' : '#755549');
      for (let j = 0; j < (branch === 0 ? 10 : 3); j++) bark(solid, a, b, width, rng);
    });
  });

  for (const [x,z] of [[-.88,.51],[.84,.66],[.81,-.56],[-.72,-.65],[.13,1.01]]) {
    solid.beam([-3.32,.67,-1.42], [-3.32+x,.20,-1.42+z], .30, .31, '#735442');
    solid.box(-3.32+x,.26,-1.42+z,.36,.17,.30,'#634a3d');
  }

  addCanopy(solid, rng);
}

function bark({ box }, a, b, width, rng) {
  const progress = rng();
  const x = THREE.MathUtils.lerp(a[0], b[0], progress) + (rng() - .5) * width * .89;
  const y = THREE.MathUtils.lerp(a[1], b[1], progress);
  const z = THREE.MathUtils.lerp(a[2], b[2], progress);
  const colors = ['#8f6954', '#563b37', '#9a765e', '#65483f'];
  const shade = colors[Math.floor(rng() * colors.length)];
  box(x, y, z + width * .42, width * (.08 + rng() * .16), width * (.19 + rng() * .37), width * .12, shade);
  box(x + width * .42, y, z, width * .1, width * (.17 + rng() * .35), width * .13, shade);
}

function addCanopy(solid, rng) {
  const step = .215;
  const cells = new Map();
  const key = (x, y, z) => `${x},${y},${z}`;
  lobes.forEach(([x,y,z,rx,ry,rz], layer) => {
    for (let vx = Math.floor((x-rx)/step); vx <= (x+rx)/step; vx++) {
      for (let vy = Math.floor((y-ry)/step); vy <= (y+ry)/step; vy++) {
        for (let vz = Math.floor((z-rz)/step); vz <= (z+rz)/step; vz++) {
          const dx = (vx * step - x) / rx;
          const dy = (vy * step - y) / ry;
          const dz = (vz * step - z) / rz;
          const density = dx*dx + dy*dy + dz*dz;
          const shape = Math.sin(vx * .81 + vz * .6) * .12 + Math.cos(vz * .69 - vy * .84) * .10;
          if (density > .87 + shape + rng() * .31) continue;
          const id = key(vx,vy,vz);
          if (!cells.has(id) || density < cells.get(id).density) cells.set(id, { vx, vy, vz, dy, layer, density });
        }
      }
    }
  });

  const exposed = [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];
  const shades = ['#aa527b','#bd6490','#ce73a0','#dd86ab','#ed9ab9','#f3abc3','#fbc1cc','#ffd5d5'].map(c => new THREE.Color(c));
  const clamp = THREE.MathUtils.clamp;
  for (const { vx, vy, vz, dy, layer } of cells.values()) {
    if (exposed.every(([dx,dy,dz]) => cells.has(key(vx+dx,vy+dy,vz+dz)))) continue;
    const pockets = .63 * Math.sin(vz*.53 + vy*.69) + .40 * Math.cos(vx*.56-vy*.77);
    const shadeIndex = Math.floor(clamp(3.4 + dy * 2.45 + .86 * Math.sin(layer * 2.1) + pockets + rng() * 2.55, 0, shades.length - 1));
    const x = vx * step, y = vy * step, z = vz * step;
    solid.box(x,y,z,step,step,step,shades[shadeIndex]);
    if (rng() < .13 && !cells.has(key(vx,vy+1,vz))) {
      const accent = shades[Math.min(shadeIndex + 1, shades.length - 1)];
      solid.box(x + (rng() - .5) * .11, y + step * .6, z + (rng() - .5) * .1, .083+rng()*.051, .050+rng()*.045, .115, accent);
    }
    if (rng() < .095 && !cells.has(key(vx,vy,vz+1))) {
      const accent = shades[Math.min(shadeIndex + 2, shades.length - 1)];
      solid.box(x + (rng() - .5) * .12, y + (rng()-.5)*.15, z + step*.57, .099, .069, .057, accent);
    }
  }
}

export function driftingPetals(scene) {
  const rng = seeded(7301);
  const petals = Array.from({ length: 69 }, () => ({
    x: -6.2 + rng() * 10.1, z: -3 + rng() * 7.8, y: rng() * 6.35,
    phase: rng() * 6.28, speed: .18 + rng() * .45, size: .035 + rng() * .065
  }));
  const colors = ['#edaac2', '#ffc2ce', '#ffdde0', '#d681aa'];
  const swarm = new THREE.InstancedMesh(new THREE.BoxGeometry(1,.36,.83),
    new THREE.MeshStandardMaterial({ roughness: .92 }), petals.length);
  const marker = new THREE.Object3D();
  petals.forEach((_, i) => swarm.setColorAt(i, new THREE.Color(colors[i % colors.length])));
  swarm.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  swarm.frustumCulled = false;
  scene.add(swarm);

  return time => {
    petals.forEach(({x,y,z,phase,speed,size}, i) => {
      const height = ((y + 6.35 - time * speed % 6.35) % 6.35);
      const scale = size * Math.min(1, (6.35 - height) * 3, height * 5);
      marker.position.set(x + Math.sin(time * .53 + phase) * .5 + (6.35 - height) * .19,
        height + .31, z + Math.cos(time * .65 + phase) * .39);
      marker.rotation.set(time * .8 + phase, time * .63, phase);
      marker.scale.setScalar(scale);
      marker.updateMatrix();
      swarm.setMatrixAt(i, marker.matrix);
    });
    swarm.instanceMatrix.needsUpdate = true;
  };
}
