import * as THREE from 'three';

export const tile = .65;
export const waterY = .12;
export const limits = { minX:-65, maxX:65, minZ:-86, maxZ:55 };
export const bridgeZ = 5.6;
export const bridgeSpan = { left:-6.4, right:7.55, half:1.48 };
const bridgeLanding = .28;
export const blossom = { x:-9.8, z:-8.05 };
export const shelter = { x:-16.9, z:-23.0, halfWidth:2.31, halfDepth:2.06, deck:.42 };
export const trail = [
  [13,38],[10.8,26],[9.3,19],[8,13.7],[7.6,9.18],[7.55,bridgeZ],[-6.4,bridgeZ],
  [-7.8,1.73],[-8.8,-2.6],[-8.30,-6.1],[-10.9,-13.1],[-13.8,-18.3],
  [-12,-25.6],[-8.4,-32.4],[-5.9,-37.3]
];
export const stops = [
  { name:'Valley entrance', x:10.8, z:26, yaw:-.50, pitch:-.031 },
  { name:'Torii trail', x:8.36, z:15.9, yaw:-.38, pitch:-.016 },
  { name:'River crossing', x:-.55, z:bridgeZ, yaw:-.49, pitch:.02 },
  { name:'Cherry grove', x:-9.75, z:-.47, yaw:-.02, pitch:.14 },
  { name:'Woodland shelter', x:-13.65, z:-17.65, yaw:-.54, pitch:.10 }
];

export function channel(z) { return 1.85*Math.sin((z-2)*.071)-.046*z+1.2*Math.sin(z*.12); }
export function halfWidth(z) { return 4.25 + .7*Math.sin(z*.067+1.1) + .61*Math.cos(z*.152+.7); }
const clamp = THREE.MathUtils.clamp;
const smooth = (lo,hi,x) => THREE.MathUtils.smoothstep(x,lo,hi);
const mound = (x,z,cx,cz,rx,rz) => Math.exp(-(((x-cx)/rx)**2+((z-cz)/rz)**2));

export function bridgeHeight(x,z,landing=0) {
  const {left,right,half} = bridgeSpan;
  if (Math.abs(z-bridgeZ) > half || x < left-landing || x > right+landing) return null;
  const t = clamp((x-left)/(right-left)*2-1,-1,1);
  return 1.07 + (1-t*t)*1.64;
}

export function crossingGround(x,z) { return bridgeHeight(x,z,bridgeLanding); }

export function pathDistance(x,z) {
  let near = Infinity;
  for (let i=1; i<trail.length; i++) {
    const [ax,az] = trail[i-1], [bx,bz] = trail[i];
    const dx = bx-ax, dz = bz-az;
    const t = clamp(((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz),0,1);
    near = Math.min(near,(x-ax-t*dx)**2+(z-az-t*dz)**2);
  }
  return Math.sqrt(near);
}

function heightAt(x,z,path) {
  const bank = Math.abs(x-channel(z))-halfWidth(z);
  const ripple = Math.sin(x*.31+z*.27)*.35 + Math.cos(z*.24-x*.22)*.22 + Math.sin(x*.97-z*.78)*.14;
  if (bank < -.45) return -.65+ripple*.30 + .33*smooth(-2.1,-.45,bank);

  const riverEdge = smooth(-.45,1.7,bank);
  const approach = mound(x,z,12,29,12,13)*2.05;
  const hills = mound(x,z,37,-12,20,40)*9.4 + mound(x,z,-33,-37,21,27)*13.0
    + mound(x,z,32,-57,22,24)*21.3 + mound(x,z,-49,-72,21,26)*23
    + mound(x,z,3,-80,28,17)*24;
  const woods = smooth(7,28,bank) * (hills + ripple*1.25);
  const land = .82 + approach + woods + ripple*(.34 + smooth(1,9,path)*.64);
  const shelterClearing = Math.max(Math.abs(x-shelter.x)/3.3,Math.abs(z-shelter.z)/2.85);
  const natural = THREE.MathUtils.lerp(.88,land,smooth(.84,1.5,shelterClearing));
  const landHeight = -.35 + riverEdge*(natural+.35);
  const nearestEnd = Math.min(Math.abs(x-bridgeSpan.left+.1),Math.abs(x-bridgeSpan.right-.1));
  const ramp = Math.max(nearestEnd*.73,Math.abs(z-bridgeZ)/(bridgeSpan.half+.50));
  return THREE.MathUtils.lerp(.88,landHeight,smooth(.60,1.33,ramp));
}

const yStep = .22;
const turf = ['#405e47','#47684b','#57754e','#627e51','#6c8657','#84925b','#929c65'].map(c=>new THREE.Color(c));
const gravel = ['#b5aa83','#aa9e79','#a19874','#c1b18a','#958e6a'].map(c=>new THREE.Color(c));
const shale = new THREE.Color('#5b6561');
const damp = new THREE.Color('#78988c');
const silt = new THREE.Color('#729183');
const petals = new THREE.Color('#d590a2');

export function createTerrain() {
  const {minX,maxX,minZ,maxZ} = limits;
  const w = Math.floor((maxX-minX)/tile), d = Math.floor((maxZ-minZ)/tile);
  const height = new Float32Array(w*d);
  const index = (i,j) => j*w+i;
  const sample = (i,j) => height[index(clamp(i,0,w-1),clamp(j,0,d-1))];
  const ground = (x,z) => sample(Math.floor((x-minX)/tile),Math.floor((z-minZ)/tile));
  const places = new Float32Array(w*d);
  for (let j=0; j<d; j++) for (let i=0; i<w; i++) {
    const x = minX+(i+.5)*tile, z = minZ+(j+.5)*tile;
    const path = pathDistance(x,z);
    places[index(i,j)] = path;
    height[index(i,j)] = Math.round(heightAt(x,z,path)/yStep)*yStep;
  }
  const mesh=new THREE.Group();
  const material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.92});
  const chunk=32;
  for(let j=0;j<d;j+=chunk) for(let i=0;i<w;i+=chunk) {
    const part=meshSurface({x0:i,x1:Math.min(w,i+chunk),z0:j,z1:Math.min(d,j+chunk),w,minX,minZ,sample,places},material);
    mesh.add(part);
  }
  return { mesh, ground };
}

function meshSurface({x0,x1,z0,z1,w,minX,minZ,sample,places},material) {
  const positions=[], colors=[], normals=[];
  const quad = (a,b,c,d,n,col) => {
    positions.push(...a,...b,...c,...a,...c,...d);
    for(let i=0; i<6; i++) { normals.push(...n); colors.push(col.r,col.g,col.b); }
  };
  const side = new THREE.Color();
  for (let j=z0; j<z1; j++) for (let i=x0; i<x1; i++) {
    const x=minX+i*tile, z=minZ+j*tile, X=x+tile, Z=z+tile;
    const y=sample(i,j), path=places[j*w+i];
    const color=surfaceColor(i,j,x+tile/2,z+tile/2,y,path);
    quad([x,y,z],[x,y,Z],[X,y,Z],[X,y,z],[0,1,0],color);
    const north=sample(i,j-1), south=sample(i,j+1), west=sample(i-1,j), east=sample(i+1,j);
    side.copy(y<.43 ? damp : color).lerp(shale,.42);
    if (north<y) quad([x,north,z],[x,y,z],[X,y,z],[X,north,z],[0,0,-1],side);
    if (south<y) quad([X,south,Z],[X,y,Z],[x,y,Z],[x,south,Z],[0,0,1],side);
    if (west<y) quad([x,west,Z],[x,y,Z],[x,y,z],[x,west,z],[-1,0,0],side);
    if (east<y) quad([X,east,z],[X,y,z],[X,y,Z],[X,east,Z],[1,0,0],side);
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geometry.computeBoundingSphere();
  const mesh=new THREE.Mesh(geometry,material);
  mesh.receiveShadow=true;
  return mesh;
}

function surfaceColor(i,j,x,z,y,path) {
  const rnd = ((Math.imul(i+31,1597334677)^Math.imul(j+7,3812015801))>>>0)/4294967296;
  const wave = 1.1*Math.sin(x*.36+z*.22)*Math.cos(z*.61) + .89*Math.sin(z*.52-x*.17);
  if (y < .14) return silt;
  if (y < .40) return damp;
  if (path < 1.11+rnd*.33) return gravel[Math.floor(rnd*gravel.length)];
  const grass = turf[clamp(Math.floor(2.56+wave+rnd*2.5),0,turf.length-1)];
  if (Math.hypot(x-blossom.x,z-blossom.z) < 4.9 && rnd > .79) return petals;
  if (y > 11 && rnd > .48) return shale;
  return grass;
}
