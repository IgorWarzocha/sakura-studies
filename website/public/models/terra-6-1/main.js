import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { OrbitControls } from 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/controls/OrbitControls.js';

const container = document.querySelector('#scene');
const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-8, 8, 6, -6, .1, 100);
camera.position.set(10, 9, 13);
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
container.appendChild(renderer.domElement);
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 2.1, 0);
controls.enablePan = false; controls.enableZoom = false;
controls.enableDamping = true; controls.dampingFactor = .05;
controls.minPolarAngle = Math.PI / 3.4; controls.maxPolarAngle = Math.PI / 2.15;
controls.autoRotate = true; controls.autoRotateSpeed = .55;
scene.add(new THREE.HemisphereLight(0xffe8e8, 0x45465a, 2));
const sun = new THREE.DirectionalLight(0xffe4d7, 3.1); sun.position.set(-4, 10, 7); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.camera.left = -9; sun.shadow.camera.right = 9; sun.shadow.camera.top = 10; sun.shadow.camera.bottom = -9; sun.shadow.normalBias = .025; scene.add(sun);
const fill = new THREE.DirectionalLight(0xb9c9ff, 1.2); fill.position.set(6, 5, -8); scene.add(fill);

const mats = {};
function material(color, roughness = 1) { const key = color + ':' + roughness; return mats[key] ||= new THREE.MeshStandardMaterial({color, roughness}); }
function box(x,y,z,w,h,d,color, parent = scene) { const mesh = new THREE.Mesh(new THREE.BoxGeometry(w,h,d), material(color)); mesh.position.set(x,y,z); mesh.castShadow = true; mesh.receiveShadow = true; parent.add(mesh); return mesh; }
function rand(seed) { let n = seed; return () => ((n = (n * 1664525 + 1013904223) >>> 0) / 4294967296); }
const random = rand(83);
const pick = arr => arr[Math.floor(random() * arr.length)];

// Layered earth gives the garden the silhouette of a small floating specimen.
box(0,-.22,0,7.3,.65,6.2,'#665462');
box(0,.12,0,7.45,.16,6.35,'#8b7980');
box(0,.25,0,7.35,.12,6.25,'#a3a68e');
box(0,-.62,0,6.95,.2,5.9,'#554757');
box(0,-.79,0,6.55,.14,5.5,'#453c4c');
// A scattering of square-cut stones and moss along the island's sides.
for(let i=0;i<70;i++){const side=i%4; const x=side<2?(random()-.5)*6.8:(side===2?-3.66:3.66); const z=side<2?(side===0?-3.11:3.11):(random()-.5)*5.8; box(x,-.25+random()*.38,z,side<2?.25+random()*.45:.06,.08+random()*.12,side<2?.06:.25+random()*.45,pick(['#766571','#817279','#998986']));}
// Sand garden and a softly stepped path.
box(.35,.33,.35,5.8,.06,4.9,'#c4b9a2');
for(let i=0;i<20;i++){const x=-2.7+(i%5)*.34; const z=-1.9+Math.floor(i/5)*.31; box(x,.374,z,.25,.015,.035,'#b3a793');}
for(let i=0;i<6;i++){box(2.45-i*.42,.39,2.48-i*.53,.65,.11,.54,pick(['#8d8d85','#a7a59a','#999b91']));}
// Pond with a dark rim and water inset.
box(-1.8,.39,1.55,2.05,.16,1.35,'#7d8580');
box(-1.8,.49,1.55,1.82,.05,1.12,'#638d91');
box(-1.95,.525,1.48,.7,.015,.025,'#a1c6bd'); box(-1.45,.526,1.86,.45,.015,.025,'#a1c6bd');
// Tiny koi, lily pads and blossoms.
box(-2.05,.54,1.72,.34,.035,.12,'#f2dfca'); box(-2.12,.56,1.72,.13,.02,.12,'#d98772'); box(-1.45,.54,1.3,.30,.035,.1,'#f1d8c2'); box(-1.4,.56,1.3,.1,.02,.1,'#e78570');
box(-2.45,.55,1.22,.24,.035,.2,'#7d9d76'); box(-2.45,.58,1.22,.08,.04,.08,'#f6bdc8');
// A stepped, tapering trunk with exposed roots and branching limbs.
const bark=['#68505a','#765965','#825f69','#5d4853'];
box(-.65,.78,-.55,.68,.95,.63,bark[0]);
box(-.72,1.42,-.57,.55,.55,.53,bark[1]); box(-.61,1.9,-.57,.48,.48,.48,bark[0]);
box(-.77,2.28,-.57,.4,.35,.4,bark[1]); box(-.85,2.57,-.57,.35,.25,.35,bark[0]);
// Roots reach out into the sand in staggered blocks.
for(const [x,z,w,d] of [[-1.08,-.55,.55,.24],[-.25,-.55,.5,.23],[-.65,-.95,.24,.52],[-.65,-.15,.23,.5]]) {
  box(x,.42,z,w,.24,d,bark[0]); box(x,.54,z,w*.65,.18,d*.65,bark[1]);
}
function branch(x,y,z,w,h,d){box(x,y,z,w,h,d,pick(bark));}
branch(-1.15,2.04,-.55,.7,.24,.25); branch(-1.48,2.3,-.55,.25,.5,.25); branch(-1.8,2.55,-.55,.65,.23,.25); branch(-2.1,2.75,-.55,.22,.4,.22);
branch(-.16,2.12,-.56,.75,.24,.25); branch(.18,2.37,-.56,.24,.5,.25); branch(.52,2.6,-.56,.7,.22,.24); branch(.8,2.8,-.56,.22,.4,.22);
branch(-.67,2.45,-.98,.24,.24,.75); branch(-.67,2.7,-1.32,.24,.45,.24);
branch(-.8,2.22,-.08,.24,.24,.72); branch(-.8,2.48,.23,.24,.45,.24);
// Small instanced blossoms preserve a rich voxel texture without thousands of draw calls.
const pinks=['#f7c4cb','#f4b2c0','#e99dad','#ffd5d7','#eab0bd','#f6cbd1','#dc91a4'];
const blossoms=[];
function cloud(cx,cy,cz,rx,ry,rz){
  const step=.17;
  for(let x=-rx;x<=rx;x+=step) for(let y=-ry;y<=ry;y+=step) for(let z=-rz;z<=rz;z+=step){
    const norm=(x*x)/(rx*rx)+(y*y)/(ry*ry)+(z*z)/(rz*rz);
    if(norm<.94 && random()>.27) blossoms.push({x:cx+x,y:cy+y,z:cz+z,size:.17+random()*.035,color:pick(pinks)});
  }
}
cloud(-1.98,3.16,-.65,1.12,.58,.72); cloud(-.94,3.61,-1.02,1.06,.69,.82); cloud(.39,3.24,-.75,1.02,.57,.74); cloud(-.73,3.18,.4,1.03,.58,.72); cloud(-2.42,2.95,.02,.65,.43,.53); cloud(.87,2.98,.08,.62,.42,.52);
const blossomMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1), material('#ffffff'), blossoms.length);
const dummy = new THREE.Object3D();
blossoms.forEach((b,i)=>{dummy.position.set(b.x,b.y,b.z);dummy.scale.setScalar(b.size);dummy.updateMatrix();blossomMesh.setMatrixAt(i,dummy.matrix);blossomMesh.setColorAt(i,new THREE.Color(b.color));});
blossomMesh.castShadow=true; blossomMesh.receiveShadow=true; scene.add(blossomMesh);
// Red torii gate, offset behind the tree.
const red='#b8564f', redLight='#d07064', darkRed='#813f40';
for(const x of [1.65,2.75]) {box(x,1.16,-1.8,.20,1.75,.22,red); box(x,.32,-1.8,.30,.13,.32,'#79736e');}
box(2.2,1.84,-1.8,1.65,.18,.29,redLight); box(2.2,2.04,-1.8,1.95,.18,.35,darkRed); box(2.2,2.15,-1.8,2.16,.12,.38,red); box(2.2,1.47,-1.8,1.35,.1,.13,darkRed);
box(1.1,2.2,-1.8,.18,.13,.38,darkRed); box(3.3,2.2,-1.8,.18,.13,.38,darkRed);
// Stone lanterns.
function lantern(x,z,s=1){const stone='#b3aea0', shade='#898d86'; box(x,.43,z,.65*s,.18*s,.65*s,shade);box(x,.72,z,.26*s,.45*s,.26*s,stone);box(x,1.02,z,.59*s,.42*s,.52*s,shade);box(x,1.04,z,.43*s,.26*s,.54*s,'#e9c994'); box(x,1.04,z,.1*s,.28*s,.56*s,shade);box(x,1.31,z,.72*s,.13*s,.66*s,stone);box(x,1.42,z,.48*s,.12*s,.45*s,shade);box(x,1.52,z,.18*s,.1*s,.18*s,stone);}
lantern(2.65,1.15,.8); lantern(-2.8,-1.9,.65);
// A low bamboo fence frames the back edge of the garden.
for(let x=-3.25;x<=.9;x+=.55){box(x,.7,-2.86,.09,.72,.09,'#8b795f'); box(x,.98,-2.86,.12,.08,.12,'#d1b98d');}
box(-1.17,.54,-2.86,4.25,.08,.08,'#b7a17b'); box(-1.17,.83,-2.86,4.25,.08,.08,'#b7a17b');
// A tiny offering stone and a wooden bench invite closer inspection.
box(1.23,.43,.36,.68,.18,.5,'#8b8e82'); box(1.23,.58,.36,.5,.15,.38,'#aaa99a');
box(1.23,.69,.36,.19,.09,.17,'#d7bca0'); box(1.23,.77,.36,.12,.07,.11,'#f4b8bc');
box(-2.55,.64,-.7,.9,.12,.37,'#896955'); box(-2.85,.49,-.7,.12,.3,.28,'#725746'); box(-2.25,.49,-.7,.12,.3,.28,'#725746');
// Little clumps of grass and flowering shrubs break up the raked sand.
for(const [x,z] of [[-3.05,1.9],[-2.9,.15],[-2.2,-2.3],[.5,-2.35],[3.05,.1],[2.8,2.25],[-.3,2.45]]){
  box(x,.43,z,.46,.12,.38,'#81977b'); box(x-.12,.55,z,.18,.22,.18,'#90a482'); box(x+.1,.53,z+.07,.2,.18,.2,'#789172');
  box(x-.1,.68,z,.09,.08,.09,'#f1b8c0'); box(x+.12,.64,z+.07,.08,.08,.08,'#e9a1b0');
}
// Tufts, rocks and fallen petals make the ground feel inhabited.
for(let i=0;i<55;i++){const x=(random()-.5)*6.8,z=(random()-.5)*5.7;if((x<-.7&&z>.8)||(x>1.1&&z<-.9))continue;box(x,.39,z,.06+random()*.12,.035,.06+random()*.12,pick(['#e6a4b0','#f0bdc4','#dba0aa','#9aab8e']));}
for(const [x,z] of [[-3,2.5],[-3,-.5],[3.1,-.4],[.5,2.65]]){box(x,.43,z,.5,.18,.35,'#92998a');box(x+.13,.55,z,.16,.24,.12,'#7d9478');box(x-.1,.53,z+.08,.12,.2,.14,'#8ba181');}
// Drifting petals are sparse and deliberately slow.
const petals=[]; for(let i=0;i<24;i++){const p=box((random()-.5)*9,1+random()*5,(random()-.5)*7,.09,.035,.07,pick(pinks)); petals.push({mesh:p,speed:.12+random()*.13,phase:random()*6});}
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
if(reduced.matches) controls.autoRotate=false;
const rotateButton=document.querySelector('#rotate');
function updateRotate(){rotateButton.classList.toggle('active',controls.autoRotate);rotateButton.setAttribute('aria-pressed',String(controls.autoRotate));}
updateRotate(); rotateButton.addEventListener('click',()=>{controls.autoRotate=!controls.autoRotate;updateRotate();});
// A gentle synthesized ambience starts only after explicit user action.
let audio, oscillator, gain;
const soundButton=document.querySelector('#sound');
soundButton.addEventListener('click',async()=>{
  if(!audio){audio=new AudioContext(); oscillator=audio.createOscillator(); gain=audio.createGain(); oscillator.type='sine'; oscillator.frequency.value=174; gain.gain.value=.018; oscillator.connect(gain).connect(audio.destination); oscillator.start(); soundButton.setAttribute('aria-pressed','true'); soundButton.querySelector('.sound-state').textContent='ON'; return;}
  if(audio.state==='running'){await audio.suspend(); soundButton.setAttribute('aria-pressed','false'); soundButton.querySelector('.sound-state').textContent='OFF';}
  else {await audio.resume(); soundButton.setAttribute('aria-pressed','true'); soundButton.querySelector('.sound-state').textContent='ON';}
});
function resize(){const w=container.clientWidth,h=container.clientHeight; renderer.setSize(w,h); const aspect=w/h; const view=w<800?16:9.4; camera.left=-view*aspect/2;camera.right=view*aspect/2;camera.top=view/2;camera.bottom=-view/2; camera.updateProjectionMatrix(); // Offset the composition away from the editorial title.
  controls.target.set(w<800?0:-1.45,w<800?3.2:2.1,0); controls.update();}
window.addEventListener('resize',resize); resize();
let previous=performance.now();
function animate(now){const dt=Math.min((now-previous)/1000,.05);previous=now;if(!reduced.matches){for(const p of petals){p.mesh.position.y-=p.speed*dt;p.mesh.position.x+=Math.sin(now*.001+p.phase)*dt*.07;if(p.mesh.position.y<.4)p.mesh.position.y=5.5;}} controls.update();renderer.render(scene,camera);requestAnimationFrame(animate);}
requestAnimationFrame(animate);
