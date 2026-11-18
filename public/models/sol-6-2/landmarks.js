import * as THREE from 'three';
import { rock, channel, halfStream } from './terrain.js';
import { seeded } from './voxels.js';

export function buildLandmarks(solid, lamps, scene) {
  const rng = seeded(7142);
  torii(solid, 3.53, -2.99);
  bridge(solid, 2.15);
  paths(solid, rng);
  jizo(solid, -4.61, 3.18);
  const lights = [[-3.75,2.82,1.15],[5.12,-1.22,1],[2.44,-4.47,.74]].map(([x,z,s]) => {
    lantern(solid, lamps, x,z,s);
    const flame = new THREE.PointLight('#ffbb78', 0, 3.25);
    flame.position.set(x, .26 + 1.08*s, z);
    scene.add(flame);
    return flame;
  });

  for (const [x,z] of [[5.29,-4.13],[4.59,-4.64],[-5.76,-3.93],[-5.74,-3.21],[5.69,2.66]]) {
    bamboo(solid, x, z, rng, x < 0 ? .71 : 1);
  }
  for (const [x,z,s] of [[-5.47,2.68,.65],[-4.79,2.93,.32],[-4.83,4.15,.54],[-.72,4.4,.44],[-2.95,-4.55,.59],
    [-4.93,-2.76,.61],[5.05,3.55,.55],[5.53,.85,.50],[4.04,4.59,.53],[5.57,-2.5,.51]]) {
    rock(solid, x, .23, z, s, rng);
  }
  for (const [x,z,s] of [[-5.8,1.66,.61],[-4.71,-4.33,.68],[-1.55,-3.8,.64],[4.92,-3.9,.59],[5.35,1.73,.67],
    [5.18,4.15,.57],[-2.78,4.49,.48],[4.28,-4.63,.49],[-5.0,.19,.43],[-2.25,1.15,.39]]) {
    shrub(solid, x, z, s, rng);
  }
  return lights;
}

function torii({ box, beam }, x, z) {
  const red = '#c7513e', vermilion = '#e3694a', shade = '#9e3b34', black = '#32363e';
  for (const hand of [-1, 1]) {
    const base = x + hand * 1.39;
    const peak = x + hand * 1.28;
    box(base,.37,z,.69,.23,.69,'#839189');
    box(base,.56,z,.51,.22,.51,'#495654');
    beam([base,.63,z],[peak,3.42,z],.32,.35,red);
    beam([base+.14,.68,z+.14],[peak+.14,3.33,z+.14],.068,.048,vermilion);
    box(base,.72,z,.39,.18,.40,black);
    box(peak,2.71,z,.40,.12,.43,shade);
    box(peak,3.25,z,.42,.13,.46,vermilion);
  }
  box(x,2.85,z,3.61,.24,.35,red);
  box(x,2.97,z+.014,3.63,.067,.38,vermilion);
  box(x,3.43,z,3.70,.23,.48,vermilion);
  box(x,3.58,z,3.79,.15,.63,black);
  box(x,3.665,z,3.86,.07,.71,'#4b4a4e');
  for (const hand of [-1,1]) {
    box(x+hand*1.90,3.58,z,.40,.22,.59,red,0,0,hand*.15);
    box(x+hand*1.90,3.70,z,.47,.16,.70,black,0,0,hand*.17);
    box(x+hand*2.13,3.777,z,.22,.117,.73,'#45464e',0,0,hand*.24);
  }
  box(x,3.12,z,.34,.48,.35,shade);
  box(x,3.12,z+.205,.295,.40,.09,'#c18c56');
  box(x,3.12,z+.254,.196,.29,.024,'#4a3835');
  for (let j = 0; j < 3; j++) {
    box(x+(j%2)*.055-.03,3.22-j*.092,z+.27,.09,.025,.015,'#dda76e');
  }

  const rope = t => 2.68 - (1 - t*t) * .25;
  for (let i = 0; i < 10; i++) {
    const a = (i - 5) / 5, b = (i - 4) / 5;
    beam([x+a*1.28,rope(a),z+.26],[x+b*1.28,rope(b),z+.26],.058,.07,'#ddab72');
  }
  for (const t of [-.73,-.37,.0,.37,.73]) {
    for (let j = 0; j < 3; j++) {
      box(x+t*1.28 + j*.033,rope(t)-.065-j*.075,z+.27,.08,.095,.026,'#f2e0c0',0,0,.25);
    }
  }
}

function bridge({ box, beam }, z) {
  const center = channel(z);
  const y = t => .36 + (1 - t * t) * .45;
  const x = t => center + t * 1.64;
  const deck = ['#b28a71','#c09876','#caa281','#af816b','#d5ad87'];
  for (let i = 0; i <= 14; i++) {
    const t = (i - 7) / 7;
    box(x(t),y(t),z,.232,.15,1.2,deck[i % deck.length],0,0,-t*.25);
    for (const side of [-1,1]) {
      const zz = z + side * .578;
      box(x(t),y(t)-.11,zz,.239,.23,.15,'#806258');
      if (i > 0) {
        const prev = t-1/7;
        beam([x(prev),y(prev)+.51,zz],[x(t),y(t)+.51,zz],.086,.09,'#b65c49');
      }
      if (i % 3 === 1 || i === 0 || i === 14) {
        box(x(t),y(t)+.29,zz,.116,.60,.129,'#9f5648');
        box(x(t),y(t)+.59,zz,.15,.045,.15,'#cd8060');
      }
    }
  }
}

function paths({ box }, rng) {
  const route = [
    [-5.35,4.79],[-4.66,4.30],[-4.06,3.88],[-3.4,3.5],[-2.66,3.04],[-1.91,2.71],[-1.17,2.37],[-.60,2.20],
    [3.35,2.11],[3.83,1.63],[3.91,1.01],[3.88,.4],[3.65,-.22],[3.56,-.87],[3.51,-1.53],
    [3.54,-2.15],[3.45,-2.79],[3.56,-3.42],[3.74,-4.07],[3.63,-4.66]
  ];
  for (const [x,z] of route) {
    const shade = ['#9d9e8c','#a9ac96','#929b8b','#b2ad97'][Math.floor(rng()*4)];
    box(x,.355,z,.61+rng()*.19,.15,.42+rng()*.12,'#647875',0,(rng()-.5)*.51);
    box(x+.015,.434,z-.015,.51+rng()*.13,.06,.41,shade,0,(rng()-.5)*.33);
  }
}

function lantern(solid, lamps, x, z, s) {
  const gray = '#788b83', bright = '#9aab9b', dark = '#586f6a';
  const box = (y,w,h,d,c) => solid.box(x,.26 + y*s,z,w*s,h*s,d*s,c);
  box(.11,.66,.23,.66,dark);
  box(.25,.44,.14,.44,gray);
  box(.53,.26,.56,.28,bright);
  box(.815,.49,.14,.49,dark);
  lamps.box(x,.26 + 1.08*s,z,.38*s,.39*s,.38*s,'#ffe0a1');
  for (const a of [-1,1]) for (const b of [-1,1]) {
    solid.box(x+a*.18*s,.26+1.09*s,z+b*.18*s,.084*s,.46*s,.084*s,dark);
  }
  box(1.33,.76,.12,.76,dark);
  box(1.43,.57,.11,.57,gray);
  box(1.53,.38,.11,.38,bright);
  box(1.63,.20,.14,.20,gray);
}

function jizo({ box }, x, z) {
  const stone = '#8d9688', face = '#a5a998', slate = '#6c8276';
  box(x,.316,z,.59,.13,.46,slate);
  box(x,.421,z,.41,.10,.36,'#7b8b7b');
  box(x,.593,z,.302,.271,.28,stone);
  box(x,.729,z,.24,.14,.238,stone);
  box(x,.879,z,.289,.214,.266,face);
  box(x,.996,z,.215,.039,.194,'#b0af9a');
  for (const dx of [-.059,.059]) box(x+dx,.882,z+.136,.028,.014,.012,'#606f66');
  box(x,.831,z+.137,.038,.014,.011,'#79877a');
  box(x,.748,z+.115,.268,.055,.146,'#aa5045');
  box(x,.682,z+.172,.21,.114,.041,'#bf5c4d');
  box(x,.611,z+.174,.138,.042,.035,'#ad4d43');
  box(x,.618,z+.199,.071,.077,.032,face);
}

function bamboo({ box, beam }, x, z, rng, scale) {
  const trunks = ['#728e4d','#779853','#9bad64','#547c52'];
  for (let j = 0; j < 4; j++) {
    const height = (1.09 + rng()*1.63)*scale;
    const dx = (rng()-.5)*.77, dz = (rng()-.5)*.67;
    const shade = trunks[j];
    const width = .075 + rng()*.065;
    beam([x+dx*.4,.27,z+dz*.4],[x+dx,height+.28,z+dz],width,width,shade);
    for (let i = 1; i <= 5; i++) {
      const frac = i/5.3;
      const xx = x+dx*(.4 + frac*.6), zz = z+dz*(.4 + frac*.6);
      const y = .27 + frac*height;
      box(xx,y,zz,width*1.17,.047,width*1.17,'#9fb36a');
      if (i < 3) continue;
      const hand = (i+j)%2 ? 1 : -1;
      beam([xx,y,zz],[xx+hand*.34,y+.14,zz+.14],.044,.041,'#6f8c56');
      for (let leaf=0; leaf<3; leaf++) {
        box(xx+hand*(.25+leaf*.11),y+.15+leaf*.052,zz+.14-leaf*.11,.31,.06,.112,
          trunks[(j+leaf+1)%4],0,.48*hand,.32*hand);
      }
    }
  }
}

function shrub({ box }, x, z, s, rng) {
  const shades = ['#456b55','#587c57','#63895c','#74975d','#8ba565'];
  for (let i = 0; i < 26; i++) {
    const a = rng()*Math.PI*2, r = Math.sqrt(rng()), size = s*(.26 + rng()*.27);
    const y = .26 + s*(1-r*r)*.65 + rng()*.14;
    box(x+Math.cos(a)*s*r,y,z+Math.sin(a)*s*.74*r,size,size*.81,size,shades[Math.floor(rng()*5)]);
  }
}

export function streamLife(scene) {
  const rng = seeded(1795);
  const fish = ['#e58f51','#f3b966','#dc6b54','#ee9762','#f4d9af'].map((color, i) => makeKoi(scene, color, i));
  const rippleData = Array.from({ length: 65 }, () => {
    const z = -5.42 + rng()*10.86;
    const x = channel(z) + (rng()-.5)*halfStream(z)*1.65;
    return { x,z, size: .07+rng()*.31, phase: rng()*6.28 };
  });
  const ripples = new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),
    new THREE.MeshBasicMaterial({ color: '#a4dbc8', transparent: true, opacity: .42, depthWrite: false }),
    rippleData.length + fish.length * 2);
  ripples.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  ripples.frustumCulled = false;
  scene.add(ripples);
  const pixel = new THREE.Object3D();
  const trail = new THREE.Vector3();
  return time => {
    fish.forEach(({ body, tail, phase, scale }, i) => {
      const a = time * (.22 + i*.016) + phase;
      const z = Math.sin(a)*(2.30+i*.31) + (i-2)*.67;
      const x = channel(z) + Math.cos(a)*(.54 + (i%2)*.33);
      const nextZ = Math.sin(a+.015)*(2.30+i*.31)+(i-2)*.67;
      const nextX = channel(nextZ) + Math.cos(a+.015)*(.54 + (i%2)*.33);
      body.position.set(x,.006,z);
      body.rotation.y = Math.atan2(nextX-x,nextZ-z);
      body.scale.setScalar(scale);
      tail.rotation.y = .46*Math.sin(time*5 + phase);
      for (const side of [-1,1]) {
        trail.set(side*.19,0,-.28).applyAxisAngle(THREE.Object3D.DEFAULT_UP,body.rotation.y);
        pixel.position.set(x+trail.x,-.014,z+trail.z);
        pixel.rotation.y = body.rotation.y + side*.47;
        pixel.scale.set(.020,.007,.10+.10*Math.sin(time*3+phase+side)**2);
        pixel.updateMatrix();
        ripples.setMatrixAt(rippleData.length+i*2+Number(side>0),pixel.matrix);
      }
    });
    pixel.rotation.y = 0;
    rippleData.forEach(({x,z,size,phase}, i) => {
      const swell = (1 + Math.sin(time*1.22 + phase)) * .5;
      pixel.position.set(x + .043 * Math.cos(time+phase),-.015,z);
      pixel.scale.set(size*(.28+swell*.72),.009,.031);
      pixel.updateMatrix();
      ripples.setMatrixAt(i,pixel.matrix);
    });
    ripples.instanceMatrix.needsUpdate = true;
  };
}

function makeKoi(scene, color, i) {
  const body = new THREE.Group();
  const tail = new THREE.Group();
  const pale = '#f6d8ac';
  const box = (parent,x,y,z,w,h,d,c) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshLambertMaterial({ color:c }));
    mesh.position.set(x,y,z);
    parent.add(mesh);
    return mesh;
  };
  box(body,0,0,.02,.17,.079,.39,color);
  box(body,0,.007,.20,.115,.066,.12,i%2 ? color : pale);
  box(body,.024,.036,.02,.091,.018,.122,i%2 ? '#cf6556' : pale);
  box(body,-.037,.036,.12,.065,.017,.065,pale);
  for (const side of [-1,1]) {
    box(body,side*.111,.001,.04,.095,.026,.13,pale).rotation.y=side*.45;
    box(tail,side*.042,0,-.105,.064,.036,.13,color).rotation.y=-side*.35;
  }
  box(tail,0,0,-.029,.088,.038,.14,pale);
  tail.position.z=-.17;
  body.add(tail);
  scene.add(body);
  return {body,tail,phase:i*2.13,scale:.82+(i%3)*.17};
}
