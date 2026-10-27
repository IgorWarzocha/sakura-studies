import * as THREE from 'three';

const container=document.querySelector('#world');
const scene=new THREE.Scene();
scene.background=new THREE.Color('#a9c6c2');
scene.fog=new THREE.Fog('#a9c6c2',35,95);
const camera=new THREE.PerspectiveCamera(55,1,.1,150);
const renderer=new THREE.WebGLRenderer({antialias:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,2)); renderer.shadowMap.enabled=true; renderer.shadowMap.type=THREE.PCFSoftShadowMap; renderer.outputColorSpace=THREE.SRGBColorSpace; container.appendChild(renderer.domElement);
scene.add(new THREE.HemisphereLight('#fff3e1','#698078',2.1));
const sun=new THREE.DirectionalLight('#fff0dc',2.5);sun.position.set(-20,35,15);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.camera.left=-35;sun.shadow.camera.right=35;sun.shadow.camera.top=35;sun.shadow.camera.bottom=-35;sun.shadow.normalBias=.04;scene.add(sun);
const materials=new Map();
function mat(color){if(!materials.has(color))materials.set(color,new THREE.MeshStandardMaterial({color,roughness:1}));return materials.get(color)}
const cube=new THREE.BoxGeometry(1,1,1);
function box(x,y,z,w,h,d,color,parent=scene){const mesh=new THREE.Mesh(cube,mat(color));mesh.position.set(x,y,z);mesh.scale.set(w,h,d);mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh}
let seed=41;function random(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}function pick(a){return a[Math.floor(random()*a.length)]}
// The valley floor extends to a hazy horizon instead of ending at a pedestal.
box(0,-.6,0,130,1,130,'#849b7d');
box(0,-.075,0,32,.1,95,'#aab598');
// A meandering sandy path leads through the gate to the shrine.
for(let z=-40;z<34;z+=2){const x=Math.sin(z*.09)*1.6;box(x,.005,z,4.7,.06,2.1,pick(['#d7c7aa','#d2c1a5','#daccb1']));}
// Mountains form a quiet, layered skyline.
function mountain(x,z,r,h,color){const geo=new THREE.ConeGeometry(r,h,5,1);const m=new THREE.Mesh(geo,mat(color));m.position.set(x,h/2-1,z);m.rotation.y=.5;scene.add(m);}
for(const [x,z,r,h,c] of [[-42,-55,22,24,'#91a9a0'],[-19,-62,27,31,'#91a9a2'],[8,-65,28,37,'#829d98'],[37,-59,25,30,'#8ca7a0'],[58,-50,22,23,'#95ada3'],[-65,-18,27,28,'#96aea3'],[65,-12,28,30,'#96aea3']])mountain(x,z,r,h,c);
// A calm lake sits beside the path, its block-cut shore softened by grasses.
box(17,-.015,0,16,.08,30,'#6c9391');box(17,.035,0,14.8,.035,28.8,'#8eb8b1');
for(let i=0;i<24;i++){const x=10+random()*14,z=-13+random()*26;box(x,.06,z,.5+random()*1.5,.015,.035,'#b9d4c8');}
// Sakura foliage is instanced for a detailed but efficient landscape.
const blossoms=[];const pinks=['#f1b6be','#f8c9ca','#eaa5b3','#ffd6d3','#eeb8c3','#dc94a4'];
function tree(x,z,scale=1){
  const group=new THREE.Group();group.position.set(x,0,z);group.scale.setScalar(scale);scene.add(group);
  box(0,1.15,0,.65,2.3,.65,'#6b5554',group);box(-.13,2.55,0,.52,.75,.53,'#785b59',group);box(-.7,2.75,0,1.2,.28,.3,'#785b59',group);box(.54,2.85,-.05,1.1,.27,.3,'#785b59',group);box(-.85,3.08,0,.3,.65,.3,'#6b5554',group);box(.9,3.13,0,.3,.6,.3,'#6b5554',group);
  for(const [cx,cy,cz,rx,ry,rz] of [[-1.1,3.7,0,1.25,.65,.9],[0,4.05,-.2,1.3,.8,1],[1.1,3.72,0,1.15,.65,.9],[-.1,3.6,.65,1.1,.55,.7]]){
    const step=.26;
    for(let a=-rx;a<rx;a+=step)for(let b=-ry;b<ry;b+=step)for(let c=-rz;c<rz;c+=step){if(a*a/(rx*rx)+b*b/(ry*ry)+c*c/(rz*rz)<.9&&random()>.33)blossoms.push({x:x+(cx+a)*scale,y:(cy+b)*scale,z:z+(cz+c)*scale,s:(.25+random()*.04)*scale,color:pick(pinks)});}
  }
}
for(const [x,z,s] of [[-7,10,1.3],[7,9,1.15],[-9,-2,1.05],[8,-9,1.2],[-8,-15,1.3],[8,-23,1],[-10,-31,1.1],[15,-35,1.15],[-16,18,1.1],[-20,1,1.2],[23,-17,1.15],[-18,-24,1.2],[25,15,1],[-26,-12,.9],[30,-30,1.1]])tree(x,z,s);
const flowers=new THREE.InstancedMesh(cube,mat('#ffffff'),blossoms.length);const dummy=new THREE.Object3D();blossoms.forEach((b,i)=>{dummy.position.set(b.x,b.y,b.z);dummy.scale.setScalar(b.s);dummy.updateMatrix();flowers.setMatrixAt(i,dummy.matrix);flowers.setColorAt(i,new THREE.Color(b.color));});flowers.castShadow=true;flowers.receiveShadow=true;scene.add(flowers);
// Vermilion torii welcomes the walker to the shrine path.
function torii(z){for(const x of [-3.3,3.3]){box(x,2.55,z,.48,5.1,.5,'#ae554c');box(x,.2,z,.7,.4,.7,'#787b6e')}box(0,4.7,z,7.7,.4,.65,'#c4685d');box(0,5.3,z,8.7,.42,.75,'#743f3d');box(0,5.58,z,9.2,.2,.8,'#a8564e');box(0,3.9,z,6.8,.25,.3,'#85453f')}
torii(-11);
// Shrine beyond the gate, with an oversized stepped roof and warm doorway.
box(0,.3,-32,11,.6,8,'#8f9180');box(0,.75,-32,9.5,.35,7,'#b3a995');box(0,2.7,-32,8,3.6,5.5,'#e4d6bd');
for(const x of [-3.6,3.6])box(x,2.8,-28.9,.38,4,.38,'#9c5248');
box(0,2.05,-29.15,2.3,2.7,.15,'#78504a');for(const x of [-2.5,2.5]){box(x,2.65,-29.14,1.2,1.5,.12,'#bd856e');box(x,2.65,-29.05,.1,1.5,.1,'#81584d');box(x,2.65,-29.04,1.2,.1,.1,'#81584d');}
box(0,4.65,-32,9.6,.4,7,'#6f5551');box(0,4.98,-32,8.9,.35,6.7,'#805d58');box(0,5.32,-32,8.1,.35,6.1,'#6e5551');box(0,5.65,-32,7.1,.32,5.4,'#805d58');box(0,5.94,-32,5.9,.28,4.6,'#6e5551');box(0,6.19,-32,4.6,.22,3.6,'#805d58');
// Lanterns and stepping stones anchor the journey.
function lantern(x,z){box(x,.2,z,1,.4,1,'#90998b');box(x,.9,z,.35,1,.35,'#a8ac9b');box(x,1.65,z,.85,.65,.8,'#8e978a');box(x,1.65,z,.58,.4,.82,'#f2d39e');box(x,1.65,z,.1,.45,.85,'#8e978a');box(x,2.06,z,1.05,.18,1,'#aeb3a1');box(x,2.2,z,.65,.15,.65,'#8e978a')}
for(const [x,z] of [[-4.7,2],[4.7,2],[-4.7,-19],[4.7,-19],[-5,-27],[5,-27]])lantern(x,z);
for(let z=-28;z<25;z+=1.9){const x=Math.sin(z*.09)*1.6;box(x,.06,z,1.25,.12,1.05,pick(['#aaa99a','#b8b5a4','#999f92']));}
// Grass, flowers and stone details across the ground.
for(let i=0;i<420;i++){const x=(random()-.5)*80,z=(random()-.5)*95;if(Math.abs(x)<5||x>9&&x<25&&z>-15&&z<15||Math.abs(x)<7&&z<-27&&z>-37)continue;const h=.12+random()*.25;box(x,h/2,z,.13,h,.13,pick(['#718f70','#829d78','#99ac81','#e6b6b5']));}
for(let i=0;i<120;i++){const x=(random()-.5)*38,z=(random()-.5)*65;if(x>9&&x<25&&z>-15&&z<15)continue;box(x,.07,z,.14,.04,.12,pick(['#e6a7b0','#f7c3c6','#e5b6b9']));}
// The camera is a walker: keyboard movement and drag-to-look share one orientation.
const position=new THREE.Vector3(0,2.15,22);let yaw=0,pitch=-.08;const keys=new Set();const pressed=new Set();let dragging=false,lastX=0,lastY=0;let started=false;
function start(){started=true;document.querySelector('#intro').classList.add('hidden');}
document.querySelector('#explore').addEventListener('click',start);
window.addEventListener('keydown',e=>{if(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code)){e.preventDefault();keys.add(e.code);start();}});window.addEventListener('keyup',e=>keys.delete(e.code));window.addEventListener('blur',()=>{keys.clear();pressed.clear();dragging=false});
container.addEventListener('pointerdown',e=>{dragging=true;lastX=e.clientX;lastY=e.clientY;container.setPointerCapture(e.pointerId);start()});container.addEventListener('pointermove',e=>{if(!dragging)return;yaw-=(e.clientX-lastX)*.004;pitch=Math.max(-.7,Math.min(.55,pitch-(e.clientY-lastY)*.004));lastX=e.clientX;lastY=e.clientY});container.addEventListener('pointerup',()=>dragging=false);container.addEventListener('pointercancel',()=>dragging=false);
document.querySelectorAll('[data-move]').forEach(button=>{button.addEventListener('pointerdown',e=>{e.preventDefault();button.setPointerCapture(e.pointerId);pressed.add(button.dataset.move);start()});for(const event of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(event,()=>pressed.delete(button.dataset.move))});
const help=document.querySelector('#help');document.querySelector('#help-button').addEventListener('click',()=>{help.hidden=false;document.querySelector('#close-help').focus()});function closeHelp(){help.hidden=true;document.querySelector('#help-button').focus()}document.querySelector('#close-help').addEventListener('click',closeHelp);document.querySelector('#resume').addEventListener('click',closeHelp);window.addEventListener('keydown',e=>{if(e.key==='Escape'&&!help.hidden)closeHelp()});
function resize(){camera.aspect=container.clientWidth/container.clientHeight;camera.updateProjectionMatrix();renderer.setSize(container.clientWidth,container.clientHeight)}window.addEventListener('resize',resize);resize();
let previous=performance.now();function animate(now){const dt=Math.min((now-previous)/1000,.05);previous=now;if(help.hidden){const forward=(keys.has('KeyW')||keys.has('ArrowUp')||pressed.has('forward')?1:0)-(keys.has('KeyS')||keys.has('ArrowDown')||pressed.has('back')?1:0);const side=(keys.has('KeyD')||keys.has('ArrowRight')||pressed.has('right')?1:0)-(keys.has('KeyA')||keys.has('ArrowLeft')||pressed.has('left')?1:0);const length=Math.hypot(forward,side)||1;position.x+=(-Math.sin(yaw)*forward+Math.cos(yaw)*side)*dt*5/length;position.z+=(-Math.cos(yaw)*forward-Math.sin(yaw)*side)*dt*5/length;position.x=THREE.MathUtils.clamp(position.x,-55,55);position.z=THREE.MathUtils.clamp(position.z,-48,55)}camera.position.copy(position);camera.rotation.order='YXZ';camera.rotation.y=yaw;camera.rotation.x=pitch;renderer.render(scene,camera);requestAnimationFrame(animate)}requestAnimationFrame(animate);
