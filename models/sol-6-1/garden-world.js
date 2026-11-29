import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { ConvexGeometry } from 'three/addons/geometries/ConvexGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { SSAOPass } from 'three/addons/postprocessing/SSAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js';

export const seasons = {
  spring: { kanji: '春', title: 'Spring, in full bloom.', subtitle: 'THE SEASON OF NEW BEGINNINGS', leaves: ['#db78a0', '#ee9fbb', '#e487aa', '#f5b8cc', '#f4c6d4', '#d47b9d', '#fbdde4'], grass: ['#8aa568', '#95ae73', '#a7bd83', '#7e9b5e', '#b5c993'], petal: '#f4b3cc', badge: '#f5e3e7', ink: '#b77588' },
  summer: { kanji: '夏', title: 'Summer, quietly alive.', subtitle: 'THE SEASON OF LITTLE WONDERS', leaves: ['#4e7f59', '#709862', '#669266', '#8bb576', '#a5c68b', '#497454', '#bdd49c'], grass: ['#7c9c5d', '#8fa86b', '#9db77c', '#769557', '#b4c88b'], petal: '#a6c187', badge: '#e8eddf', ink: '#708e61' },
  autumn: { kanji: '秋', title: 'Autumn, letting go.', subtitle: 'THE SEASON OF WARM GOODBYES', leaves: ['#bd644a', '#dc8553', '#d5784d', '#e6a768', '#efc082', '#b9714a', '#f5d49c'], grass: ['#9eaa71', '#b2b57b', '#bfbb86', '#949e66', '#c8c592'], petal: '#e9aa72', badge: '#f3e6d5', ink: '#b28b5a' },
  winter: { kanji: '冬', title: 'Winter, a gentle hush.', subtitle: 'THE SEASON OF REST AND STILLNESS', leaves: ['#dce4e2', '#e6ebe7', '#dce3e3', '#f4f5eb', '#f8f8ef', '#d1dee0', '#ffffff'], grass: ['#d7dfd2', '#e3e7dc', '#eceee5', '#cdd7ca', '#f1f1e7'], petal: '#ffffff', badge: '#e4ebeb', ink: '#78939a' }
};
export const lighting = {
  day: { label: 'Daylight', icon: 'sun', sun: '#fff1de', intensity: 3.0, sky: '#d7e6e8', ambient: 1.05, rim: '#ffd4d9', exposure: 1.03, lamps: .4 },
  golden: { label: 'Golden hour', icon: 'sun', sun: '#ffd2a3', intensity: 3.2, sky: '#ddced0', ambient: .87, rim: '#ffb5b6', exposure: 1.00, lamps: 1.7 },
  night: { label: 'Moonlight', icon: 'moon', sun: '#a4c1df', intensity: 1.55, sky: '#8ba9c1', ambient: .85, rim: '#dcb9d9', exposure: 1.00, lamps: 5 }
};

export function createGarden(canvas, reducedMotion = false) {
  let seed = 93017;
  const random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const range = (a, b) => a + random() * (b - a);
  const pick = arr => arr[Math.floor(random() * arr.length)];
  const scene = new THREE.Scene();
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.03;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  const camera = new THREE.OrthographicCamera(-10, 10, 6, -6, .1, 80);
  const home = new THREE.Vector3(14, 15, 19);
  const target = new THREE.Vector3(0, 2.22, .05);
  camera.position.copy(home);
  const controls = new OrbitControls(camera, canvas);
  controls.target.copy(target);
  controls.enableDamping = true;
  controls.dampingFactor = .065;
  controls.enablePan = false;
  controls.minZoom = .7;
  controls.maxZoom = 1.85;
  controls.minPolarAngle = .5;
  controls.maxPolarAngle = 1.3;
  controls.rotateSpeed = .45;
  controls.zoomSpeed = .55;
  controls.update();

  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  scene.environment = pmrem.fromScene(room, .04).texture;
  scene.environmentIntensity = .3;
  room.dispose(); pmrem.dispose();
  const sky = new THREE.HemisphereLight('#d7e6e8', '#9c8b79', 1.05);
  scene.add(sky);
  const sun = new THREE.DirectionalLight('#fff1de', 3);
  sun.position.set(-5, 13, 7);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 11, bottom: -10, near: .5, far: 40 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -.00018;
  sun.shadow.normalBias = .025;
  sun.shadow.radius = 3;
  scene.add(sun);
  const rim = new THREE.DirectionalLight('#ffd4d9', .8);
  rim.position.set(7, 9, -6); scene.add(rim);
  const frontFill = new THREE.DirectionalLight('#e4f1ef', .28);
  frontFill.position.set(2, 5, 10); scene.add(frontFill);

  // Flat planar chamfers: smooth silhouettes and 44 triangles, not rounded blobs.
  function chamferGeometry(bevel) {
    const points = [];
    for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) {
      points.push(new THREE.Vector3(x * .5, y * (.5 - bevel), z * (.5 - bevel)));
      points.push(new THREE.Vector3(x * (.5 - bevel), y * .5, z * (.5 - bevel)));
      points.push(new THREE.Vector3(x * (.5 - bevel), y * (.5 - bevel), z * .5));
    }
    return new ConvexGeometry(points);
  }
  const cube = chamferGeometry(.035);
  const rockCube = chamferGeometry(.11);
  const plainCube = new THREE.BoxGeometry(1, 1, 1);
  const materials = new Map();
  function mat(value, settings = {}) {
    const key = value + JSON.stringify(settings);
    if (!materials.has(key)) materials.set(key, new THREE.MeshStandardMaterial({ color: value, roughness: .82, ...settings }));
    return materials.get(key);
  }
  function block(parent, position, scale, value, rotation = null, geometry = cube) {
    const mesh = new THREE.Mesh(geometry, typeof value === 'string' ? mat(value) : value);
    mesh.position.set(...position); mesh.scale.set(...scale);
    if (rotation) mesh.rotation.set(...rotation);
    mesh.castShadow = true; mesh.receiveShadow = true; parent.add(mesh);
    return mesh;
  }
  function beam(parent, a, b, width, depth, value) {
    const start = new THREE.Vector3(...a), finish = new THREE.Vector3(...b);
    const direction = finish.clone().sub(start);
    const mesh = block(parent, start.clone().add(finish).multiplyScalar(.5).toArray(), [width, direction.length(), depth], value);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
    return mesh;
  }
  const dummy = new THREE.Object3D();
  function instances(items, material = mat('#ffffff'), geometry = cube, parent = scene) {
    const mesh = new THREE.InstancedMesh(geometry, material, items.length);
    items.forEach((p, i) => {
      dummy.position.set(...p.p); dummy.scale.set(...p.s); dummy.rotation.set(...(p.r || [0, 0, 0])); dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      if (p.c) mesh.setColorAt(i, new THREE.Color(p.c));
    });
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.castShadow = true; mesh.receiveShadow = true; parent.add(mesh);
    return mesh;
  }
  const winter = new THREE.Group(); scene.add(winter); winter.visible = false;
  winter.userData.dynamic = true;
  const lamps = [], hangingLanterns = [];
  let currentSeason = 'spring', currentLight = 'day', seasonTween = null, lightTween = null, cameraTween = null;

  // A sculpted rock island: different strata, a tapered underside, and moss terraces.
  const step = .46;
  const inside = (x, z) => Math.pow(Math.abs(x) / 5.65, 3.6) + Math.pow(Math.abs(z) / 4.65, 3.6) < 1;
  const pond = (x, z) => Math.pow(Math.abs(x - 2.12) / 2.38, 3) + Math.pow(Math.abs(z - 2.10) / 1.65, 3) < 1;
  function surface(x, z) {
    if (pond(x, z)) return .10;
    const hill = Math.exp(-((x + 1.25) ** 2 + (z + .55) ** 2) / 2.3) * .27;
    const bank = z < -2.8 ? .16 : 0;
    return .23 + Math.round((hill + bank) / .09) * .09;
  }
  const soil = [], foundation = [], strata = [], turf = [], turfIndices = [], waters = [], cells = [];
  for (let ix = -12; ix <= 12; ix++) for (let iz = -10; iz <= 10; iz++) {
    const x = ix * step, z = iz * step;
    if (!inside(x, z)) continue;
    const water = pond(x, z), top = surface(x, z);
    const edge = Math.max(Math.abs(x) / 5.65, Math.abs(z) / 4.65);
    const depth = edge > .88 ? range(.62, 1.0) : range(1.35, 1.72);
    const palette = Math.max(0, Math.min(4, Math.floor(2 + Math.sin(x * .8 + z * .6) * 1.35 + Math.cos(z * 1.3) * .5 + range(-.35, .35))));
    soil.push({ p: [x, top / 2 - .38, z], s: [.467, top + .80, .467], c: pick(['#b3a088', '#b8a58e', '#a99a82', '#c0ac92']) });
    strata.push({ p: [x, -.77 - depth / 2, z], s: [.459, depth, .459], c: pick(['#858f81', '#949b89', '#a2a591', '#929682', '#b0ae99']) });
    if (edge < .87 && random() > .35) foundation.push({ p: [x + range(-.08, .08), -1.35 - depth * .36, z + range(-.08, .08)], s: [range(.40, .56), range(.40, .66), range(.40, .55)], c: pick(['#7e897e', '#899184', '#9aa090']) });
    turf.push({ p: [x, water ? .028 : top, z], s: [.473, water ? .14 : .15, .473], c: water ? '#5d9b91' : seasons.spring.grass[palette] });
    turfIndices.push(water ? -1 : palette);
    if (water) waters.push({ p: [x, .128, z], s: [.467, .022, .467] });
    cells.push({ x, z, water, top, edge });
  }
  instances(soil); instances(strata, mat('#ffffff'), rockCube); instances(foundation, mat('#ffffff'), rockCube);
  const turfMesh = instances(turf);
  const waterMaterial = new THREE.MeshPhysicalMaterial({ color: '#5cb7b0', roughness: .17, metalness: .15, clearcoat: 1, clearcoatRoughness: .12, transparent: true, opacity: .76, depthWrite: false });
  const waterMesh = instances(waters, waterMaterial, plainCube);
  waterMesh.castShadow = false; waterMesh.receiveShadow = false;

  // Studio-quality diffuse ground shadow, with real contact occlusion in the render.
  const shadowTextureCanvas = document.createElement('canvas'); shadowTextureCanvas.width = shadowTextureCanvas.height = 256;
  const shadowCtx = shadowTextureCanvas.getContext('2d');
  const gradient = shadowCtx.createRadialGradient(128, 128, 15, 128, 128, 128);
  gradient.addColorStop(0, 'rgba(62, 53, 46,.34)'); gradient.addColorStop(.45, 'rgba(62,53,46,.23)'); gradient.addColorStop(.75, 'rgba(62,53,46,.09)'); gradient.addColorStop(1, 'rgba(62,53,46,0)');
  shadowCtx.fillStyle = gradient; shadowCtx.fillRect(0, 0, 256, 256);
  const contact = new THREE.Mesh(new THREE.PlaneGeometry(15, 12.5), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(shadowTextureCanvas), transparent: true, depthWrite: false, opacity: .65 }));
  contact.rotation.x = -Math.PI / 2; contact.position.y = -2.47; scene.add(contact);

  const rockItems = [], mossItems = [];
  cells.forEach(({ x, z, water, edge, top }) => {
    const atPond = !water && [[.46, 0], [-.46, 0], [0, .46], [0, -.46]].some(([dx, dz]) => pond(x + dx, z + dz));
    if (atPond || (edge > .89 && random() < .44)) {
      const h = range(.22, .47);
      rockItems.push({ p: [x + range(-.08, .08), top + h * .42, z + range(-.08, .08)], s: [range(.35, .54), h, range(.3, .52)], r: [range(-.05, .05), range(-.25, .25), range(-.08, .08)], c: pick(['#abb4a0', '#b5bda7', '#c0c5af', '#909f8c']) });
      if (random() > .4) mossItems.push({ p: [x, top + h * .9, z], s: [.24, .035, .23], c: '#839f60' });
    }
  });
  instances(rockItems, mat('#ffffff'), rockCube); instances(mossItems);

  // The winding approach is irregular stone, not a tiled checkerboard.
  const path = [[-3.70,-1.9],[-3.69,-1.05],[-3.50,-.15],[-3.14,.64],[-2.67,1.40],[-2.12,2.13],[-1.57,2.84],[-1.02,3.55],[-.50,4.23]];
  const nearPath = (x, z) => path.some(([px, pz]) => Math.hypot(x - px, z - pz) < .59);
  path.forEach(([x, z], i) => {
    const h = surface(x,z);
    block(scene,[x,h+.11,z],[range(.76,.94),.13,range(.58,.74)],pick(['#e0d9c6','#ded8c9','#ede5d5']),[0,range(-.16,.16),0],rockCube);
    if (i % 2 === 0) block(scene,[x+.29,h+.18,z],[.025,.012,.43],'#c4c1af',[0,.1,0]);
  });
  for (let i = 0; i < 3; i++) block(scene,[-.02, .04-i*.24, 4.60+i*.29],[1.20,.21,.62],i===0?'#d6d3bc':'#b7b8a4');

  // An expressive trunk, with smaller branches following each blossom cloud.
  const tree = new THREE.Group(); scene.add(tree);
  const branches = [
    [[-1.12,.45,-.5],[-1.36,1.5,-.43],.67,.61], [[-1.36,1.42,-.43],[-1.07,2.65,-.52],.51,.47],
    [[-1.07,2.5,-.52],[-1.38,3.60,-.67],.42,.38], [[-1.38,3.47,-.67],[-1.15,4.64,-.79],.31,.30],
    [[-1.15,4.55,-.79],[-1.5,6.35,-1.0],.19,.19], [[-1.14,2.42,-.51],[-2.33,3.45,-.24],.34,.33],
    [[-2.25,3.40,-.24],[-3.56,4.33,-.08],.24,.24], [[-3.56,4.3,-.08],[-3.93,5.4,.06],.15,.14],
    [[-2.30,3.4,-.24],[-2.60,5.2,-.67],.18,.18], [[-1.32,3.36,-.67],[.06,4.03,-.55],.30,.29],
    [[.05,4.02,-.55],[1.70,4.57,-.35],.22,.22], [[1.7,4.57,-.35],[2.18,5.58,-.20],.14,.14],
    [[.05,4.03,-.55],[.54,5.66,-.73],.17,.17], [[-1.37,3.63,-.67],[-1.15,4.36,.58],.24,.24],
    [[-1.15,4.36,.58],[-.73,5.41,1.25],.15,.15], [[-1.15,4.36,.58],[-2.35,5.07,1.3],.17,.17],
    [[-1.21,4.38,-.78],[-.72,5.1,-2.0],.17,.17], [[-.72,5.1,-2.0],[-.82,6.15,-2.3],.12,.12]
  ];
  branches.forEach(([a,b,w,d],i) => {
    beam(tree,a,b,w,d,i%3===0?'#775346':i%3===1?'#6a4c40':'#825c4a');
    const length = Math.hypot(...b.map((p,k)=>p-a[k]));
    if ((b[1]-a[1])/length < .82) beam(winter,[a[0],a[1]+w*.5,a[2]],[b[0],b[1]+w*.5,b[2]],.075,d,'#f0f2e9');
  });
  for (let i = 0; i < 9; i++) {
    const a = i/9*Math.PI*2;
    beam(tree,[-1.12,.58,-.5],[-1.12+Math.cos(a)*range(.72,1.25),.35,-.5+Math.sin(a)*range(.65,1.1)],range(.12,.23),.21,pick(['#755547','#664b40']));
  }
  const barkDetails = [];
  for (let i=0;i<50;i++) {
    const y=range(.8,3.0), x=-1.21+range(-.19,.19);
    barkDetails.push({p:[x,y,-.22],s:[range(.025,.055),range(.12,.32),.017],r:[0,0,range(-.17,.17)],c:pick(['#997461','#523d36','#806154'])});
  }
  instances(barkDetails,mat('#ffffff'),plainCube,tree);

  // Several distinct, asymmetrical clouds. Fine, densely packed chamfers catch the light.
  const canopy = new THREE.Group(); scene.add(canopy);
  const clouds = [
    [[-1.0,6.22,-.80],[1.38,1.0,1.20]], [[-1.45,7.02,-1.06],[.90,.63,.90]],
    [[-3.27,5.51,-.30],[1.27,.78,1.12]], [[-2.8,6.27,-1.1],[1.09,.71,1.03]],
    [[.86,5.84,-.60],[1.30,.78,1.16]], [[2.07,5.57,-.05],[.86,.61,.86]],
    [[.29,6.57,-.71],[1.04,.77,1.06]], [[-1.04,5.59,1.13],[1.28,.70,1.02]],
    [[-2.69,5.36,1.03],[.91,.61,.90]], [[-1.67,5.97,-2.0],[1.16,.69,1.0]],
    [[-.18,5.93,-2.16],[1.04,.67,.93]], [[-3.94,5.18,.18],[.64,.48,.65]],
    [[1.67,6.19,-1.50],[.64,.50,.70]]
  ];
  const leafStep=.235, occupancy=new Map();
  for(let ix=-21;ix<=14;ix++) for(let iy=19;iy<=33;iy++) for(let iz=-15;iz<=11;iz++) {
    const p=[ix*leafStep,iy*leafStep,iz*leafStep];
    const metric=Math.min(...clouds.map(([c,r])=>p.reduce((s,v,k)=>s+((v-c[k])/r[k])**2,0)));
    const noise=.045*Math.sin(ix*1.13+iy*.85)+.035*Math.sin(iz*1.84-iy*1.02);
    if(metric<1+noise && !(metric>.94&&random()<.13)) occupancy.set(`${ix},${iy},${iz}`,{p,ix,iy,iz,metric});
  }
  const leaves=[], leafMetadata=[], bloomDots=[];
  occupancy.forEach(({p,ix,iy,iz,metric})=>{
    const neighbors=[[ix+1,iy,iz],[ix-1,iy,iz],[ix,iy+1,iz],[ix,iy-1,iz],[ix,iy,iz+1],[ix,iy,iz-1]];
    if(neighbors.every(n=>occupancy.has(n.join(',')))) return;
    const top=(p[1]-4.5)/3.2;
    const index=Math.max(0,Math.min(6,Math.floor(top*5+range(-1.4,1.5))));
    const dim=range(.219,.28);
    const position=[p[0]+range(-.025,.025),p[1]+range(-.025,.025),p[2]+range(-.025,.025)];
    leaves.push({p:position,s:[dim,dim*range(.86,1.03),dim],r:[range(-.04,.04),range(-.075,.075),range(-.05,.05)],c:seasons.spring.leaves[index]});
    leafMetadata.push({index,scale:1, shade: .91+top*.09});
    if(random()<.16 && p[2]>.25) {
      for(let j=0;j<3;j++) bloomDots.push({p:[position[0]+range(-.10,.1),position[1]+range(-.08,.1),position[2]+dim*.51],s:[range(.034,.057),range(.03,.052),.027],c:pick(['#ffe7e9','#fbd5e0','#f6d9d6'])});
    }
  });
  const leavesMesh=instances(leaves,mat('#ffffff'),cube,canopy);
  const flowerMesh=instances(bloomDots,mat('#ffffff'),cube,canopy);
  flowerMesh.castShadow=false;

  // Torii in the foreground-left: its silhouette is no longer hidden by the crown.
  const torii=new THREE.Group(); torii.position.set(-3.85,.32,.40); torii.rotation.y=.12; torii.scale.setScalar(.89); scene.add(torii);
  const red='#c9543e', redBright='#de7055', redDark='#9b402f', charcoal='#3c4140';
  [-1.02,1.02].forEach(x=>{
    block(torii,[x,.10,0],[.42,.20,.43],'#b6b5a0');
    block(torii,[x,1.43,0],[.24,2.76,.28],red);
    block(torii,[x,.30,0],[.29,.30,.33],redDark);
    block(torii,[x,2.78,0],[.35,.12,.39],redBright);
  });
  block(torii,[0,2.17,0],[2.83,.17,.24],red);
  block(torii,[0,2.8,0],[2.85,.20,.40],redBright);
  block(torii,[0,2.96,0],[2.8,.14,.46],charcoal);
  [-1,1].forEach(s=>{
    block(torii,[s*1.52,2.89,0],[.49,.19,.4],redBright,[0,0,s*.15]);
    block(torii,[s*1.53,3.045,0],[.5,.14,.46],charcoal,[0,0,s*.15]);
  });
  block(torii,[0,2.52,.20],[.34,.46,.06],'#895538');
  block(torii,[0,2.52,.237],[.23,.35,.018],'#d5b47a');
  const plaqueCanvas=document.createElement('canvas'); plaqueCanvas.width=128; plaqueCanvas.height=192;
  const pctx=plaqueCanvas.getContext('2d'); pctx.fillStyle='#d5b47a'; pctx.fillRect(0,0,128,192); pctx.fillStyle='#68502f'; pctx.font='86px serif'; pctx.textAlign='center'; pctx.fillText('花',64,125);
  const texture=new THREE.CanvasTexture(plaqueCanvas); texture.colorSpace=THREE.SRGBColorSpace;
  const plaque=new THREE.Mesh(new THREE.PlaneGeometry(.20,.31),new THREE.MeshStandardMaterial({map:texture,roughness:1})); plaque.position.set(0,2.52,.25); torii.add(plaque);
  const ropeCurve=new THREE.CatmullRomCurve3([new THREE.Vector3(-1.03,2.06,.17),new THREE.Vector3(-.55,1.94,.18),new THREE.Vector3(0,1.9,.18),new THREE.Vector3(.55,1.94,.18),new THREE.Vector3(1.03,2.06,.17)]);
  torii.add(new THREE.Mesh(new THREE.TubeGeometry(ropeCurve,24,.019,5,false),mat('#d9c9a2')));
  [-.66,-.22,.22,.66].forEach(x=>{
    block(torii,[x,1.9+Math.abs(x)*.14-.08,.20],[.06,.17,.025],'#fff4d9',[0,0,.28]);
    block(torii,[x+.035,1.9+Math.abs(x)*.14-.23,.20],[.06,.17,.025],'#fff4d9',[0,0,-.28]);
  });

  // A miniature tea pavilion, with layered ceramic eaves, rafters and shōji screens.
  const house=new THREE.Group(); house.position.set(3.12,.42,-2.54); house.rotation.y=-.08; scene.add(house);
  block(house,[0,.06,0],[2.42,.18,2.03],'#bcb8a0');
  block(house,[0,.21,.07],[2.24,.15,1.97],'#87634c');
  for(let i=0;i<12;i++) block(house,[-1.0+i*.18,.30,.10],[.16,.07,1.88],i%3?'#bb9469':'#aa815b');
  block(house,[0,.22,1.18],[1.4,.16,.35],'#b7b49b');
  block(house,[0,.09,1.43],[1.6,.17,.32],'#c7c2aa');
  [[-.99,-.77],[.99,-.77],[-.99,.78],[.99,.78]].forEach(([x,z])=>block(house,[x,1.10,z],[.12,1.67,.12],'#77503e'));
  block(house,[0,1.85,0],[2.26,.14,1.84],'#9b6c4e');
  const paper=mat('#f0dab6',{emissive:'#efd6ae',emissiveIntensity:.08});
  block(house,[0,1.08,-.77],[1.86,1.42,.04],paper);
  block(house,[.99,1.08,0],[.045,1.42,1.48],paper);
  for(let i=0;i<7;i++) {
    block(house,[-.88+i*.29,1.1,-.744],[.026,1.38,.025],'#8c664b');
    block(house,[1.019,1.1,-.69+i*.23],[.025,1.38,.026],'#8c664b');
  }
  for(let i=0;i<5;i++) {
    block(house,[0,.56+i*.24,-.742],[1.83,.028,.026],'#a37c56');
    block(house,[1.019,.56+i*.24,0],[.026,.028,1.40],'#a37c56');
  }
  for(let i=0;i<8;i++) block(house,[-.88+i*.25,1.57,.797],[.23,.45,.035],i%2?'#b77769':'#ba7d70');
  for(let i=0;i<8;i++) block(house,[-.88+i*.25,1.83,.80],[.22,.025,.045],'#dab8a0');
  // Each roof slope is made from rows of overlapping charcoal-teal ceramic tiles.
  const roofColors=['#4b6561','#55716c','#405955','#5e7a72','#4c6c65'];
  const roofTiles=[];
  for(const sign of [-1,1]) for(let row=0;row<7;row++) {
    const z=sign*(.08+row*.185), y=2.54-row*.095 + (row>4?(row-4)*.038:0);
    for(let col=0;col<16;col++) roofTiles.push({p:[-1.39+col*.185,y,z],s:[.18,.09,.24],r:[sign*.48,0,0],c:pick(roofColors)});
  }
  instances(roofTiles,mat('#ffffff'),cube,house);
  block(house,[0,2.60,0],[2.97,.12,.15],'#38534f');
  for(const sign of [-1,1]) beam(house,[-1.5,2.01,sign*1.3],[1.5,2.01,sign*1.3],.09,.10,'#6f5342');
  [-1,1].forEach(s=>{
    beam(house,[s*1.37,2.06,-1.28],[s*1.37,2.55,0],.10,.12,'#a07952');
    beam(house,[s*1.37,2.55,0],[s*1.37,2.06,1.28],.10,.12,'#a07952');
    block(house,[s*1.55,2.62,0],[.30,.10,.16],'#526c64',[0,0,s*.17]);
  });
  const pavilionLamp=new THREE.PointLight('#ffc68d',.4,4.5,2); pavilionLamp.position.set(0,1.2,.55); house.add(pavilionLamp); lamps.push(pavilionLamp);
  block(house,[-.58,.4,.24],[.43,.09,.43],'#d8bea2');
  block(house,[.45,.55,.20],[.61,.13,.43],'#815d45');
  block(house,[.45,.68,.20],[.18,.13,.15],'#c9cbb0');
  block(house,[.45,.77,.20],[.19,.045,.16],'#8e987e');

  // Pagoda-shaped stone tōrō, with warm windows and chamfered roof tiers.
  function roof(parent,pos,bottom,top,h,value) {
    const geo=new THREE.CylinderGeometry(top/Math.SQRT2,bottom/Math.SQRT2,h,4,1);
    const mesh=new THREE.Mesh(geo,mat(value)); mesh.rotation.y=Math.PI/4; mesh.position.set(...pos); mesh.castShadow=true; mesh.receiveShadow=true; parent.add(mesh); return mesh;
  }
  function stoneLantern(x,z,size=1) {
    const g=new THREE.Group(); g.position.set(x,surface(x,z)+.08,z); g.scale.setScalar(size); scene.add(g);
    block(g,[0,.07,0],[.75,.15,.72],'#aeb6a2'); block(g,[0,.23,0],[.53,.20,.51],'#c0c5ae');
    block(g,[0,.69,0],[.28,.74,.28],'#a2af99'); block(g,[0,1.07,0],[.62,.14,.6],'#b7bfaa');
    block(g,[0,1.41,0],[.46,.55,.46],'#a8b39d');
    const glow=mat('#fbe2ae',{emissive:'#ffcf86',emissiveIntensity:.5,roughness:.4});
    for(const s of [-1,1]) {
      block(g,[0,1.4,s*.237],[.30,.33,.014],glow); block(g,[s*.237,1.4,0],[.014,.33,.30],glow);
      block(g,[0,1.4,s*.25],[.025,.33,.012],'#929e88'); block(g,[s*.25,1.4,0],[.012,.33,.025],'#929e88');
    }
    block(g,[0,1.70,0],[.65,.11,.65],'#bec5ae'); roof(g,[0,1.90,0],1.02,.28,.31,'#b4bda5');
    block(g,[0,1.76,0],[1.02,.075,1.02],'#b3bba4'); block(g,[0,2.13,0],[.18,.18,.18],'#c4cab4'); block(g,[0,2.26,0],[.13,.08,.13],'#a4b197');
    const light=new THREE.PointLight('#ffbf7a',.4,4.3,2); light.position.set(0,1.45,.13); g.add(light); lamps.push(light);
    const snow=new THREE.Group(); snow.position.copy(g.position); snow.scale.copy(g.scale); winter.add(snow); roof(snow,[0,1.94,0],1.04,.28,.31,'#f0f2e9');
    return g;
  }
  stoneLantern(-3.53,2.65,.82); stoneLantern(4.45,.25,.85);

  // The bridge is lacquered vermilion, arching above clear turquoise water.
  const bridge=new THREE.Group(); bridge.position.set(2.12,0,1.48); bridge.rotation.y=-.10; scene.add(bridge);
  const bridgeLength=4.0, arch=x=>.35+.54*Math.sin((x/bridgeLength+.5)*Math.PI);
  for(let i=0;i<23;i++) {
    const x=(i/22-.5)*bridgeLength, a=Math.atan(.54*Math.PI/bridgeLength*Math.cos((x/bridgeLength+.5)*Math.PI));
    block(bridge,[x,arch(x),0],[.174,.13,1.02],i%4?'#bc7552':'#ce8a60',[0,0,a]);
    for(const z of [-.45,.45]) block(bridge,[x,arch(x)-.09,z],[.18,.15,.12],'#a85842',[0,0,a]);
  }
  const postX=[-2,-1.34,-.67,0,.67,1.34,2];
  for(const z of [-.57,.57]) {
    postX.forEach(x=>{
      block(bridge,[x,arch(x)+.30,z],[.095,.74,.095],'#ba5948');
      block(bridge,[x,arch(x)+.70,z],[.17,.075,.17],'#e29a71');
      block(bridge,[x,arch(x)+.76,z],[.11,.04,.11],'#c2684e');
    });
    for(let i=0;i<postX.length-1;i++) {
      const a=postX[i],b=postX[i+1];
      beam(bridge,[a,arch(a)+.63,z],[b,arch(b)+.63,z],.075,.087,'#c4614b');
      beam(bridge,[a,arch(a)+.30,z],[b,arch(b)+.30,z],.045,.045,'#b05a46');
    }
  }

  // A bamboo grove at the back, and a small fence along the raised tea terrace.
  const bamboo=new THREE.Group(); bamboo.position.set(4.2,.42,-3.3); scene.add(bamboo);
  for(let i=0;i<9;i++) {
    const stalk=new THREE.Group(); stalk.position.set(range(-.5,.6),0,range(-.25,.6)); stalk.rotation.z=range(-.07,.07); bamboo.add(stalk);
    const height=range(1.7,3.25);
    block(stalk,[0,height/2,0],[.08,height,.08],pick(['#6b8c58','#819a60','#769255']));
    for(let y=.27;y<height;y+=.36) {
      block(stalk,[0,y,0],[.105,.043,.105],'#b0b584');
      if(y>.85&&random()>.3) for(const sign of [-1,1]) {
        beam(stalk,[0,y,0],[sign*.30,y+.15,0],.023,.022,'#5b7e4e');
        for(let j=0;j<3;j++) block(stalk,[sign*(.12+j*.085),y+.16+j*.04,.01],[.20,.036,.09],pick(['#61854c','#769657','#88a162']),[0,.1,sign*.48]);
      }
    }
  }
  for(let i=0;i<10;i++) {
    const x=.52+i*.45;
    block(scene,[x,.81,-4.07],[.063,.90,.063],'#aea675');
    for(const y of [.57,1.04]) block(scene,[x,y,-4.07],[.08,.04,.08],'#756d4c');
  }
  for(const y of [.64,1.03]) block(scene,[2.55,y,-4.07],[4.20,.055,.057],'#b4aa77');

  // A raked karesansui garden and a fox guardian beside the gate.
  const sandCenter=[-3.68,3.04];
  block(scene,[-3.68,.34,3.04],[1.93,.10,1.75],'#e2d5b7');
  for(let i=0;i<7;i++) {
    const points=[], r=.30+i*.10;
    for(let j=0;j<=64;j++) { const a=j/64*Math.PI*2; points.push(new THREE.Vector3(sandCenter[0]+Math.cos(a)*r,.394,sandCenter[1]+Math.sin(a)*r*.72)); }
    scene.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(points),new THREE.LineBasicMaterial({color:'#c1b797',transparent:true,opacity:.65})));
  }
  block(scene,[-3.81,.57,3.0],[.59,.39,.47],'#9ba48e',[.05,-.25,.06],rockCube);
  block(scene,[-3.55,.47,3.2],[.34,.21,.36],'#b9bba0',[0,.24,0],rockCube);
  block(scene,[-3.84,.79,3.0],[.32,.048,.32],'#86a064');
  const fox=new THREE.Group(); fox.position.set(-4.75,.40,1.1); fox.rotation.y=.08; scene.add(fox);
  block(fox,[0,.07,0],[.48,.15,.49],'#b7b7a1');
  block(fox,[0,.37,0],[.24,.45,.31],'#ded6bf'); block(fox,[0,.66,-.08],[.26,.25,.30],'#e7ddc8');
  block(fox,[0,.66,.14],[.15,.10,.22],'#d4cbb7'); block(fox,[0,.66,.27],[.07,.06,.04],'#7d786b');
  for(const x of [-.085,.085]) { block(fox,[x,.84,-.09],[.08,.16,.1],'#d1c8b3',[0,0,x*2]); block(fox,[x,.70,.072],[.028,.035,.022],'#777266'); }
  block(fox,[0,.48,.015],[.27,.08,.34],'#d36552'); block(fox,[.095,.41,.17],[.07,.17,.035],'#dc785d');
  beam(fox,[0,.25,-.08],[.10,.49,-.37],.16,.16,'#ddd3be');

  // Moss shrubs and flowering tufts collect around rocks and the island edges.
  const shrubs=[], grass=[], flowers=[];
  [[-4.68,-2.7],[-4.9,2.04],[4.7,3.2],[.1,-3.83],[1.17,-3.83],[-2.55,-3.80],[4.65,-1.44]].forEach(([x,z])=>{
    for(let i=0;i<40;i++) {
      const dx=range(-.55,.55),dz=range(-.5,.5), y=surface(x,z)+.18+(.62-Math.hypot(dx,dz))*.6;
      shrubs.push({p:[x+dx,y,z+dz],s:[range(.18,.28),range(.18,.28),range(.18,.28)],c:pick(['#6c8b53','#809b5f','#a1b478','#8ba56a'])});
    }
  });
  const shrubMesh=instances(shrubs);
  for(let i=0;i<200;i++) {
    const x=range(-5.2,5.2),z=range(-4.2,4.2);
    if(!inside(x,z)||pond(x,z)||nearPath(x,z)||(x>1.85&&z<-1.4)||Math.hypot(x+1.15,z+.5)<.8) continue;
    for(let j=0;j<3;j++) { const h=range(.10,.21); grass.push({p:[x+range(-.06,.06),surface(x,z)+.08+h/2,z+range(-.05,.05)],s:[.026,h,.039],r:[range(-.3,.3),0,range(-.3,.3)],c:pick(['#739455','#8ca663','#64894c'])}); }
    if(random()<.3) {
      const y=surface(x,z)+.24;
      flowers.push({p:[x,y-.075,z],s:[.023,.21,.023],c:'#829658'});
      for(let j=0;j<4;j++) { const a=j*Math.PI/2; flowers.push({p:[x+Math.cos(a)*.044,y+.03,z+Math.sin(a)*.044],s:[.067,.045,.067],c:pick(['#fff2da','#f3cfce','#efd7cf'])}); }
      flowers.push({p:[x,y+.048,z],s:[.045,.028,.045],c:'#d2aa67'});
    }
  }
  const grassMesh=instances(grass); const groundFlowers=instances(flowers);

  // Stone tsukubai and a bamboo spout.
  const basin=new THREE.Group(); basin.position.set(-4.6,.39,-1.05); scene.add(basin);
  block(basin,[0,.07,0],[.59,.14,.58],'#a8b39e');
  for(const s of [-1,1]) { block(basin,[s*.245,.24,0],[.115,.25,.57],'#c0c6ac'); block(basin,[0,.24,s*.245],[.38,.25,.115],'#c0c6ac'); }
  block(basin,[0,.26,0],[.36,.023,.36],'#72b1a3');
  block(basin,[-.37,.55,0],[.075,.92,.075],'#a3ab70');
  beam(basin,[-.37,.95,0],[.09,.73,0],.072,.075,'#b8b786');
  const trickle=block(basin,[.085,.52,0],[.014,.36,.013],mat('#c1e5dc',{transparent:true,opacity:.5})); trickle.castShadow=false;

  // Paper lanterns hang among the branches, bringing the garden to life at dusk.
  function paperLantern(position, size, parent=scene) {
    const g=new THREE.Group(); g.position.set(...position); g.userData.dynamic=true; parent.add(g);
    const lanternMat=mat('#f6d6b1',{emissive:'#ffd6a0',emissiveIntensity:.13,roughness:.65});
    block(g,[0,-.18,0],[.015,.36,.015],'#876859');
    block(g,[0,-.43,0],[size*.83,size,size*.83],lanternMat,null,rockCube);
    for(let j=0;j<5;j++) block(g,[0,-.43-size/2+j*size/4,0],[size*.84,.012,size*.84],'#e5b697');
    block(g,[0,-.43-size/2-.022,0],[size*.52,.05,size*.52],'#98624a');
    block(g,[0,-.43+size/2+.021,0],[size*.52,.045,size*.52],'#98624a');
    block(g,[0,-.43-size/2-.10,0],[.021,.16,.021],'#bc6653');
    const lamp=new THREE.PointLight('#ffc080',.4,2.7,2); lamp.position.set(0,-.44,0); g.add(lamp); lamps.push(lamp);
    hangingLanterns.push({g,phase:range(0,6.28)});
  }
  paperLantern([-2.40,4.25,.48],.33); paperLantern([.65,4.37,.58],.31); paperLantern([-1.16,4.53,1.17],.25);
  paperLantern([2.14,2.00,-1.66],.26);

  // Clearly visible, independently swimming koi with red and gold markings.
  const fish=[];
  function koi(index,bodyColor,mark) {
    const g=new THREE.Group(); g.scale.setScalar(1.25); g.userData.dynamic=true; scene.add(g);
    block(g,[0,0,0],[.39,.085,.145],bodyColor,null,rockCube); block(g,[.20,0,0],[.14,.073,.12],bodyColor,null,rockCube);
    block(g,[-.06,.045,0],[.16,.018,.13],mark); block(g,[.15,.04,-.018],[.09,.014,.1],mark);
    block(g,[-.23,0,0],[.08,.025,.14],bodyColor,[0,.25,0]);
    for(const s of [-1,1]) {
      block(g,[-.29,0,s*.046],[.12,.022,.065],mark,[0,s*.43,0]);
      block(g,[-.02,-.018,s*.09],[.13,.02,.065],bodyColor,[0,s*.35,0]);
      block(g,[.225,.032,s*.051],[.025,.023,.014],'#3b4b43');
    }
    g.traverse(o=>{if(o.isMesh){o.castShadow=false;o.receiveShadow=false;}});
    fish.push({g,phase:index*1.4,speed:.13+index*.027});
  }
  koi(0,'#f5e8d2','#d77552'); koi(1,'#e6a259','#f9dfaa'); koi(2,'#f0e7d8','#c05b47'); koi(3,'#fbebcb','#6f806d'); koi(4,'#d77e4b','#f9dfba');
  const rippleLines=[];
  [[1.15,3.04,.2],[3.47,2.89,.18],[3.43,.9,.16]].forEach(([x,z,r])=>{
    const c=new THREE.EllipseCurve(0,0,r,r*.63,0,Math.PI*2,false,0);
    const line=new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(c.getPoints(48)),new THREE.LineBasicMaterial({color:'#d4e7d4',transparent:true,opacity:.5}));
    line.rotation.x=-Math.PI/2; line.position.set(x,.157,z); scene.add(line); rippleLines.push(line);
  });
  [[.69,2.86,.31],[.98,3.25,.24],[3.75,3.13,.35]].forEach(([x,z,s],i)=>{
    block(scene,[x,.16,z],[s,.023,s*.8],pick(['#7fa967','#98b77a']),[0,i*.7,0],rockCube);
    if(!i) {
      for(let j=0;j<5;j++){const a=j/5*Math.PI*2;block(scene,[x+Math.cos(a)*.067,.20,z+Math.sin(a)*.067],[.09,.065,.07],'#f2becb',[0,a,0]);}
      block(scene,[x,.24,z],[.05,.046,.05],'#e2bb72');
    }
  });
  const glints=[];
  for(let i=0;i<24;i++) {
    const x=range(.0,4.3),z=range(.60,3.54);
    if(pond(x,z)) glints.push({p:[x,.151,z],s:[range(.05,.16),.008,.025],c:'#b6ddcc'});
  }
  const glintMesh=instances(glints); glintMesh.castShadow=false;

  // Petal drifts are denser near the tree and collect on stones and water.
  const fallen=[];
  for(let i=0;i<360;i++) {
    const x=range(-4.9,3.9),z=range(-3.4,4.3);
    if(!inside(x,z)||random()<Math.hypot(x+1.1,z)/12) continue;
    const y=pond(x,z)?.161:surface(x,z)+(nearPath(x,z)?.191:.091);
    fallen.push({p:[x,y,z],s:[range(.04,.08),.012,range(.035,.06)],r:[0,range(0,6.28),0],c:pick(['#efb3c9','#fbd0dc','#e79cb9'])});
  }
  const fallenMesh=instances(fallen); fallenMesh.castShadow=false;
  const petalMat=mat('#f3b4cc',{roughness:.7});
  const particles=Array.from({length:75},()=>({x:range(-4.4,2.4),y:range(.65,7.1),z:range(-2.5,3.0),v:range(.15,.3),phase:range(0,6.28),size:range(.036,.068)}));
  const particleMesh=instances(particles.map(p=>({p:[p.x,p.y,p.z],s:[p.size,.016,p.size*.72]})),petalMat);
  particleMesh.castShadow=false;
  const fireflyMaterial=mat('#ffd992',{emissive:'#ffcb76',emissiveIntensity:3});
  const fireflies=Array.from({length:24},()=>{
    const p=[range(-4.4,4.7),range(.6,3.3),range(-2.1,3.5)], m=block(scene,p,[.029,.029,.029],fireflyMaterial);m.castShadow=false;m.visible=false;m.userData.dynamic=true;return{m,p,phase:range(0,6.28)};
  });

  // Collapse hundreds of static wooden, stone, and ceramic parts into instanced
  // batches. Colors remain per-piece; movable koi and lanterns keep local batches.
  function batchBlocks(root, skipDynamic = false) {
    scene.updateMatrixWorld(true);
    const rootInverse = root.matrixWorld.clone().invert(), groups = new Map();
    root.traverse(o => {
      if (!o.isMesh || o.isInstancedMesh || ![cube, rockCube, plainCube].includes(o.geometry)) return;
      if (skipDynamic) {
        let ancestor = o;
        while (ancestor && ancestor !== root) { if (ancestor.userData.dynamic) return; ancestor = ancestor.parent; }
      }
      const m = o.material;
      const options = { roughness: m.roughness, metalness: m.metalness, emissive: `#${m.emissive.getHexString()}`, emissiveIntensity: m.emissiveIntensity, transparent: m.transparent, opacity: m.opacity, depthWrite: m.depthWrite, side: m.side };
      const key = o.geometry.uuid + JSON.stringify(options) + o.castShadow + o.receiveShadow;
      if (!groups.has(key)) groups.set(key, { objects: [], options, geometry: o.geometry, cast: o.castShadow, receive: o.receiveShadow });
      groups.get(key).objects.push(o);
    });
    groups.forEach(({ objects, options, geometry, cast, receive }) => {
      const batch = new THREE.InstancedMesh(geometry, mat('#ffffff', options), objects.length);
      objects.forEach((o, i) => {
        batch.setMatrixAt(i, rootInverse.clone().multiply(o.matrixWorld));
        batch.setColorAt(i, o.material.color); o.removeFromParent();
      });
      batch.castShadow = cast; batch.receiveShadow = receive; root.add(batch);
    });
  }
  batchBlocks(scene, true);
  fish.forEach(({ g }) => batchBlocks(g));
  hangingLanterns.forEach(({ g }) => batchBlocks(g));
  batchBlocks(winter);
  let pieceCount = 0;
  scene.traverse(o => { if (o.isInstancedMesh) pieceCount += o.count; else if (o.isMesh && o !== contact) pieceCount++; });

  // HDR rendering + restrained ambient occlusion and subpixel edge smoothing.
  const renderTarget=new THREE.WebGLRenderTarget(1,1,{type:THREE.HalfFloatType});
  const composer=new EffectComposer(renderer,renderTarget);
  composer.addPass(new RenderPass(scene,camera));
  const ao=new SSAOPass(scene,camera,1,1,16);
  ao.ssaoMaterial.defines.PERSPECTIVE_CAMERA=0;
  ao.depthRenderMaterial.defines.PERSPECTIVE_CAMERA=0;
  ao.kernelRadius=.33; ao.minDistance=.00025; ao.maxDistance=.022;
  ao.ssaoMaterial.fragmentShader=ao.ssaoMaterial.fragmentShader.replace('1.0 - occlusion','1.0 - occlusion * 0.57');
  composer.addPass(ao); composer.addPass(new OutputPass());
  const antiAlias = new ShaderPass(FXAAShader);
  composer.addPass(antiAlias);

  // Reuse the AO buffer while the view is still. Petals do not need a full scene
  // depth pass on every frame; orbiting and geometry changes invalidate it.
  let aoDirty = true, lastAO = 0, lastShadowUpdate = 0;
  const calculateAO = ao.render.bind(ao);
  ao.render = (r, writeBuffer, readBuffer, delta, mask) => {
    const now = performance.now();
    if (aoDirty || now - lastAO > 900) {
      const excluded = [contact, waterMesh, particleMesh, glintMesh];
      const visibility = excluded.map(o => o.visible);
      excluded.forEach(o => o.visible = false);
      calculateAO(r, writeBuffer, readBuffer, delta, mask);
      excluded.forEach((o, i) => o.visible = visibility[i]);
      aoDirty = false; lastAO = now;
    } else {
      ao.copyMaterial.uniforms.tDiffuse.value = ao.blurRenderTarget.texture;
      ao.copyMaterial.blending = THREE.CustomBlending;
      ao._renderPass(r, ao.copyMaterial, ao.renderToScreen ? null : readBuffer);
    }
  };
  controls.addEventListener('change', () => { aoDirty = true; });

  function setSeason(next) {
    if(next===currentSeason) return;
    const leafColors=leaves.map((_,i)=>{const c=new THREE.Color();leavesMesh.getColorAt(i,c);return c;});
    const groundColors=turf.map((_,i)=>{const c=new THREE.Color();turfMesh.getColorAt(i,c);return c;});
    seasonTween={start:performance.now(),leafColors,groundColors,sizes:leafMetadata.map(m=>m.scale),next};
    currentSeason=next;
    winter.visible=next==='winter'; flowerMesh.visible=next==='spring'; grassMesh.visible=next!=='winter'; groundFlowers.visible=next!=='winter';
    fallenMesh.visible=next!=='summer';
    fallen.forEach((p,i)=>fallenMesh.setColorAt(i,new THREE.Color(next==='winter'?'#f9f9ee':next==='autumn'?'#e5b079':p.c))); fallenMesh.instanceColor.needsUpdate=true;
    shrubs.forEach((p,i)=>shrubMesh.setColorAt(i,new THREE.Color(next==='winter'?'#e0e7d7':p.c))); shrubMesh.instanceColor.needsUpdate=true;
    petalMat.color.set(seasons[next].petal);
  }
  function setLight(next) {
    if(next===currentLight) return;
    lightTween={start:performance.now(),next,sun:sun.color.clone(),intensity:sun.intensity,sky:sky.color.clone(),ambient:sky.intensity,rim:rim.color.clone(),exposure:renderer.toneMappingExposure,lamps:lamps[0].intensity};
    currentLight=next;
    fireflies.forEach(f=>f.m.visible=next==='night');
  }
  const tempColor=new THREE.Color();
  function updateTweens(now) {
    if(seasonTween) {
      const s=seasonTween, t0=Math.min(1,(now-s.start)/1050),t=t0*t0*(3-2*t0),setting=seasons[s.next];
      leaves.forEach((p,i)=>{
        tempColor.copy(s.leafColors[i]).lerp(new THREE.Color(setting.leaves[leafMetadata[i].index]),t); leavesMesh.setColorAt(i,tempColor);
        const size=THREE.MathUtils.lerp(s.sizes[i],s.next==='winter'?.001:s.next==='autumn'?.94:1,t);
        leafMetadata[i].scale=size;dummy.position.set(...p.p);dummy.rotation.set(...p.r);dummy.scale.set(p.s[0]*size,p.s[1]*size,p.s[2]*size);dummy.updateMatrix();leavesMesh.setMatrixAt(i,dummy.matrix);
      });
      turf.forEach((_,i)=>{if(turfIndices[i]>=0){tempColor.copy(s.groundColors[i]).lerp(new THREE.Color(setting.grass[turfIndices[i]]),t);turfMesh.setColorAt(i,tempColor);}});
      leavesMesh.instanceColor.needsUpdate=true;leavesMesh.instanceMatrix.needsUpdate=true;turfMesh.instanceColor.needsUpdate=true;
      aoDirty = true;
      if (now - lastShadowUpdate > 160 || t0 === 1) { renderer.shadowMap.needsUpdate = true; lastShadowUpdate = now; }
      if(t0===1) seasonTween=null;
    }
    if(lightTween) {
      const s=lightTween,t=Math.min(1,(now-s.start)/1100),setting=lighting[s.next];
      sun.color.copy(s.sun).lerp(new THREE.Color(setting.sun),t);sun.intensity=THREE.MathUtils.lerp(s.intensity,setting.intensity,t);
      sky.color.copy(s.sky).lerp(new THREE.Color(setting.sky),t);sky.intensity=THREE.MathUtils.lerp(s.ambient,setting.ambient,t);
      rim.color.copy(s.rim).lerp(new THREE.Color(setting.rim),t);renderer.toneMappingExposure=THREE.MathUtils.lerp(s.exposure,setting.exposure,t);
      lamps.forEach(l=>l.intensity=THREE.MathUtils.lerp(s.lamps,setting.lamps,t));
      if(t===1) lightTween=null;
    }
    if(cameraTween) {
      const s=cameraTween,t0=Math.min(1,(now-s.start)/1000),t=t0*t0*(3-2*t0);
      camera.position.copy(s.from).lerp(s.to,t);controls.target.copy(s.fromTarget).lerp(s.toTarget,t);camera.zoom=THREE.MathUtils.lerp(s.fromZoom,s.zoom,t);camera.updateProjectionMatrix();
      ao.ssaoMaterial.uniforms.cameraProjectionMatrix.value.copy(camera.projectionMatrix);ao.ssaoMaterial.uniforms.cameraInverseProjectionMatrix.value.copy(camera.projectionMatrixInverse);
      if(t0===1) cameraTween=null;
    }
  }
  function move(to,toTarget,zoom=1) { cameraTween={start:performance.now(),from:camera.position.clone(),fromTarget:controls.target.clone(),fromZoom:camera.zoom,to,toTarget,zoom}; }
  const reset=()=>move(home,target,1);
  const focus=()=>move(new THREE.Vector3(12,13,20),target,1.08);
  controls.addEventListener('start',()=>cameraTween=null);
  function resize(width,height) {
    renderer.setSize(width,height,false);composer.setSize(width,height);
    const focused = document.body.classList.contains('focus-view');
    const view=innerWidth<650?Math.max(16,15.55*height/width):focused?14.3:innerWidth<1000?14.1:13.35;
    camera.left=-view*width/height/2;camera.right=view*width/height/2;camera.top=view/2;camera.bottom=-view/2;camera.updateProjectionMatrix();
    ao.setSize(width*renderer.getPixelRatio(),height*renderer.getPixelRatio());
    antiAlias.uniforms.resolution.value.set(1/(width*renderer.getPixelRatio()),1/(height*renderer.getPixelRatio()));
    aoDirty = true;
  }
  function update(now,dt,elapsed) {
    updateTweens(now);controls.update();
    ao.ssaoMaterial.uniforms.cameraProjectionMatrix.value.copy(camera.projectionMatrix);ao.ssaoMaterial.uniforms.cameraInverseProjectionMatrix.value.copy(camera.projectionMatrixInverse);
    const time=reducedMotion?0:elapsed;
    canopy.rotation.z=Math.sin(time*.24)*.0035;
    fish.forEach(({g,phase,speed},i)=>{
      const a=time*speed+phase;
      g.position.set(2.12+Math.cos(a)*(1.32+i*.06),.144,2.31+Math.sin(a)*(.82+i*.025));
      g.rotation.y=Math.atan2(-Math.cos(a)*.86,-Math.sin(a)*1.5);
    });
    if(!reducedMotion) {
      particles.forEach((p,i)=>{
        p.y-=p.v*dt;p.x+=dt*.065;
        if(p.y<.35){p.y=range(5.2,7.2);p.x=range(-4.2,2.4);p.z=range(-2.3,2.1);}
        dummy.position.set(p.x+Math.sin(time*.6+p.phase)*.22,p.y,p.z+Math.cos(time*.4+p.phase)*.13);
        dummy.rotation.set(time*.38+p.phase,time*.27+p.phase,Math.sin(time*.5+p.phase)*.8);
        const size=currentSeason==='summer'&&i>15?.0001:p.size;
        dummy.scale.set(size,currentSeason==='winter'?size*.65:.012,size*.72);dummy.updateMatrix();particleMesh.setMatrixAt(i,dummy.matrix);
      });particleMesh.instanceMatrix.needsUpdate=true;
      hangingLanterns.forEach(({g,phase})=>g.rotation.z=Math.sin(time*.75+phase)*.022);
      rippleLines.forEach((l,i)=>{const p=(time*.14+i*.33)%1;l.scale.setScalar(.5+p*1.1);l.material.opacity=.48*(1-p);});
      fireflies.forEach(({m,p,phase})=>{m.position.set(p[0]+Math.sin(time*.47+phase)*.15,p[1]+Math.sin(time*.7+phase)*.15,p[2]);m.scale.setScalar(.026*(.7+.3*Math.sin(time*1.6+phase)));});
    }
  }
  function render() {composer.render();}
  function project(point) {return new THREE.Vector3(...point).project(camera);}
  return {renderer,camera,controls,resize,update,render,setSeason,setLight,reset,focus,project, stats:{blossoms:leaves.length,blocks:pieceCount},landmarks:{sakura:[.20,3.35,.8],torii:[-3.85,1.7,.60],pond:[3.05,.24,3.04],pavilion:[3.45,1.65,-1.70]}};
}
