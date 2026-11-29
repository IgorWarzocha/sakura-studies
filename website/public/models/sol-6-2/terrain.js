import * as THREE from 'three';
import { seeded, voxelBatch } from './voxels.js';

export const edgeZ = 5.58;
export function channel(z) {
  return .35 + z * .23 + .55 * Math.sin(z * .53);
}
export function halfStream(z) {
  return .78 + .55 * Math.exp(-((z - .1) ** 2) / 4) + .08 * Math.cos(z);
}

const turf = ['#456d55', '#527b55', '#60845a', '#6a8d59', '#77975c', '#839e63'];
const soil = ['#47554b', '#4a574d', '#535d50', '#545f54', '#59634f'];
const shale = [
  ['#435551', '#495c55', '#526158', '#4f6059'],
  ['#465958', '#4f625c', '#5e6d62', '#5a6960'],
  ['#35474c', '#405452', '#445753', '#3d4c4f'],
  ['#38484b', '#425453', '#465953', '#3b4e50'],
  ['#2e3f46', '#34494b', '#3a4e50', '#32434a']
];
const wet = ['#236d70', '#307f7d', '#388d84', '#469a8d', '#59a79a'];
const tile = .36;
const pick = (palette, rng) => palette[Math.floor(rng() * palette.length)];

export function buildTerrain(solid, water, rng) {
  for (let iz = -15; iz <= 15; iz++) {
    for (let ix = -18; ix <= 18; ix++) {
      const rim = Math.abs(ix) + Math.max(0, Math.abs(iz) - 12);
      if (rim > 19 || (rim === 19 && rng() < .57)) continue;
      bankTile(solid, water, ix, iz, rng);
    }
  }

  buildBedrock(solid, rng);
  wildGrowth(solid, rng);
}

function bankTile({ box }, water, ix, iz, rng) {
  const x = ix * tile, z = iz * tile;
  const border = Math.abs(ix) > 16 || Math.abs(iz) > 13;
  const delta = Math.abs(x - channel(z));
  const current = delta / halfStream(z);
  const level = border ? .14 + .055 * Math.floor(rng() * 3) : groundLevel(x, z, rng);
  box(x, -.343, z, tile, .326, tile, pick(soil,rng));

  if (current < 1 + (rng() - .5) * .19) {
    const shade = Math.min(4, Math.floor(current ** 1.7 * 3.65 + rng() * 1.45));
    water.box(x, -.101 + rng() * .003, z, tile, .157, tile, wet[shade]);
    return;
  }

  const region = Math.sin(x*.96+z*.48) * Math.cos(z*.96) * .85 + Math.sin(z*.51+x*.29) * .71;
  const shade = THREE.MathUtils.clamp(Math.floor(1.74 + region + rng() * 1.85 + Math.min(1.7, (current - 1) * 1.5)),0,5);
  box(x, (level - .18) / 2, z, tile, level + .18, tile, turf[shade]);
  if (current > 1.2 && rng() < .11) {
    box(x + (rng() - .5)*.24, level + .024, z + (rng() - .5)*.24,
      .10 + rng()*.11, .052, .087, turf[Math.min(shade+1,5)]);
  }
  if (rng() < .53 && (Math.abs(ix) === 18 || Math.abs(iz) === 15)) {
    const ixEdge = Math.abs(ix) === 18;
    for (let j=0; j<1+(rng()*4|0); j++) {
      const xo = ixEdge ? .19*Math.sign(ix) : (rng()-.5)*.25;
      const zo = ixEdge ? (rng()-.5)*.25 : .19*Math.sign(iz);
      const height = .10 + rng()*.095;
      box(x+xo, .064-j*.108, z+zo, .075+rng()*.087, height, .07+rng()*.076, turf[Math.max(0,shade-j)]);
    }
  }
}

function buildBedrock({ box }, rng) {
  const cuts = [
    {w:18,d:15,h:.37,o:0},
    {w:17,d:14,h:.24,o:0},
    {w:16,d:13,h:.48,o:-1},
    {w:14,d:12,h:.38,o:-1},
    {w:12,d:10,h:.37,o:-1}
  ];
  let lip = -.506;
  cuts.forEach(({w,d,h,o},band) => {
    const one = shale[band];
    const y = lip - h*.5;
    for (let iz=-d; iz<=d; iz++) for (let ix=-w; ix<=w; ix++) {
      if (Math.abs(ix) <= w-4 && Math.abs(iz) <= d-4) continue;
      const chamfer = Math.max(0,Math.abs(iz)-d+4) + Math.max(0,Math.abs(ix)-w+4);
      const fault = Math.sin(ix*.83 + iz*.52 + band*.81) + Math.sin(iz*1.31 - ix*.43);
      if (chamfer > 6 || (chamfer > 3 && fault > .77)) continue;
      if ((Math.abs(ix) === w || Math.abs(iz) === d) && fault > .97) continue;
      const x = (ix+o)*tile, z = iz*tile;
      const shade = one[Math.floor(Math.abs(fault)*1.5 + rng()*.9) % one.length];
      box(x,y,z,tile,h+.001,tile,shade);
      if (band < 4 && (Math.abs(ix) === w || Math.abs(iz) === d) && fault < -.68) {
        const accent = rng() < .4 ? one.at(-1) : '#728078';
        const xSide = Math.abs(ix) === w;
        box(x+(xSide ? Math.sign(ix)*.17 : 0),y+h*.19,z+(xSide?0:Math.sign(iz)*.17),
          xSide ? .081 : .26,.046,xSide ? .26 : .081,accent);
      }
    }
    box(o*tile,y,0,(2*(w-4)+1)*tile,h+.001,(2*(d-4)+1)*tile,one[0]);
    lip -= h;
  });
}

function wildGrowth(solid, rng) {
  const { box } = solid;
  for (let i = 0; i < 200; i++) {
    const x = (rng() - .5) * 12.6;
    const z = (rng() - .5) * 10.8;
    if (Math.abs(x - channel(z)) < halfStream(z) + .19 || nearPath(x, z)) continue;
    if (rng() < .38) grass(solid, x, z, rng);
    if (rng() < .16) rock(solid, x, .24, z, .14 + rng() * .27, rng);
  }

  for (let i = 0; i < 155; i++) {
    const x = -2.75 + (rng() - .5) * 6.25;
    const z = -.62 + (rng() - .5) * 6.7;
    if (Math.abs(x - channel(z)) < halfStream(z) + .1 || nearPath(x, z)) continue;
    box(x, .30, z, .055 + rng() * .11, .028, .052 + rng() * .067,
      pick(['#dc9bab', '#f1b6c4', '#eda4ad', '#ffd1c6'],rng), 0, rng() * 3);
  }
}

function groundLevel(x, z, rng) {
  return .19 + (z < -3.6 ? .11 : 0) + (Math.abs(x) > 5 ? .024 : 0) + .053 * Math.floor(rng() * 3);
}

function nearPath(x, z) {
  return (x < -.3 && Math.abs(z - (2.2 + Math.max(0, -x - 2.6) * .57)) < .7)
    || (x > 1.85 && Math.abs(x - 3.32) < .82);
}

function grass({ box }, x, z, rng) {
  for (let i = 0; i < 2 + rng() * 3; i++) {
    const height = .075 + rng() * .22;
    box(x + rng() * .25, .235 + height * .5, z + rng() * .23, .045 + rng() * .065, height, .05,
      rng() > .5 ? '#a4ba75' : '#769e63', (rng() - .5) * .40, 0, (rng() - .5) * .43);
  }
}

export function rock({ box }, x, y, z, size, rng) {
  const shades = ['#6f817d', '#92a094', '#556e69', '#7d9289'];
  const shade = () => shades[Math.floor(rng() * shades.length)];
  box(x, y + size * .21, z, size, size * .55, size * .75, shade());
  box(x - size * .12, y + size * .53, z + size * .04, size * .65, size * .23, size * .53, shade());
  box(x + size * .47, y + size * .12, z + size * .18, size * .34, size * .36, size * .43, shade());
  if (size > .33) box(x - size * .17, y + size * .66, z + size * .13, size * .43, .035, size * .32, '#71996b');
}

export function shadowUnderIsland(scene) {
  const geometry = new THREE.PlaneGeometry(17.5, 14.3);
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: `
      varying vec2 st;
      void main() {
        st = uv * 2.0 - 1.0;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      varying vec2 st;
      void main() {
        float shadow = pow(max(0.0, 1.0 - dot(st, st)), 2.6);
        gl_FragColor = vec4(0.027, 0.037, 0.066, shadow * 0.65);
      }`
  });
  const shadow = new THREE.Mesh(geometry, material);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(.65, -3.04, .26);
  scene.add(shadow);
}

export function waterfall(scene) {
  const rng = seeded(4874);
  const cascade = voxelBatch(scene, new THREE.MeshStandardMaterial({ roughness: .47, metalness: .02 }));
  const x = channel(edgeZ);
  const layers = ['#61aaa6','#83c3b7','#6fbab0','#52a29f','#abdbca','#73c2b7'];
  for (let i=-5; i<=5; i++) {
    const depth = 2.04 - Math.abs(i)*.24 + rng()*.56;
    const off = edgeZ + .056 + rng()*.14;
    cascade.box(x + i*.137, -depth*.5+.014, off, .15,depth,.138,pick(layers,rng));
    const thin = .21 + rng()*.58;
    cascade.box(x+i*.137, -depth-thin*.5+.12, off+.024, .042+rng()*.061,thin,.07,pick(layers,rng));
  }
  for (let i=0; i<39; i++) {
    const side = (rng()-.5)*1.54;
    const foam = i%3 ? '#add9c9' : '#d0e8dc';
    if (i < 26) {
      const height = .07 + rng()*.20;
      cascade.box(x+side, -.06-rng()*.21, edgeZ-.16+rng()*.39, .044+rng()*.091, height,.07+rng()*.09,foam);
    } else {
      cascade.box(x+side*.94, -.008, edgeZ-.14-rng()*.65, .045+rng()*.18, .026,.044+rng()*.07,foam);
    }
  }
  cascade.finish({cast:false,receive:false});

  const counts = 70;
  const drops = new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),
    new THREE.MeshBasicMaterial({ color:'#c9e9dc', transparent:true, opacity:.66, depthWrite:false }), counts);
  drops.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  drops.frustumCulled = false;
  scene.add(drops);
  const pixel = new THREE.Object3D();
  const particles = Array.from({length:counts},() => ({
    lane:(rng()-.5)*1.49, start:rng(), speed:.49+rng()*.85, size:.021+rng()*.069, drift:rng()-.5
  }));
  return time => {
    particles.forEach(({lane,start,speed,size,drift},i) => {
      const progress = (start+time*speed)%1;
      const spread = Math.max(0,progress-.53)/.47;
      pixel.position.set(x+lane+drift*spread*.62,.021-progress*progress*2.98,edgeZ+.16+spread*(.19+drift*.25));
      const volume = Math.min(1, (1-progress)*7) * size;
      pixel.scale.set(volume, volume*(1.5+progress*2.1), volume);
      pixel.updateMatrix();
      drops.setMatrixAt(i,pixel.matrix);
    });
    drops.instanceMatrix.needsUpdate = true;
  };
}
