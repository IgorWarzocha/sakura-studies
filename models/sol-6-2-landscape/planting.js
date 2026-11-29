import * as THREE from 'three';
import { blossom, bridgeZ, channel, halfWidth, pathDistance, waterY } from './terrain.js';
import { buildSakura, driftingPetals } from './sakura.js';
import { seeded, voxelBatch } from './voxels.js';

export function plant(scene, ground, blockers) {
  const rng=seeded(87841);
  const grove=new THREE.Group();
  const sakura=voxelBatch(grove);
  buildSakura(sakura);
  const tree=sakura.finish();
  const places=[[blossom.x,blossom.z,1.91,-.24],[-17.9,-4.4,1.02,.71],[-8.1,-21.2,1.02,-2.1],[-16.3,-29.8,.91,1.25]];
  const [x,z,scale,yaw]=places[0];
  const petals=driftingPetals(grove);
  anchor(grove,tree,x,ground(x,z),z,scale,yaw);
  scene.add(grove);
  for(const [xx,zz,s,heading] of places.slice(1)) {
    const small=new THREE.Group();
    const ornament=tree.clone();
    ornament.position.set(0,0,0);
    small.add(ornament);
    anchor(small,ornament,xx,ground(xx,zz),zz,s,heading);
    scene.add(small);
  }
  places.forEach(([x,z,s]) => blockers.push({x,z,r:.69*s}));

  const woodland=voxelBatch(scene);
  for(const [x,z,s] of [
    [17.5,11.5,1.06],[20,6.1,.96],[15.8,-2.1,1.07],[18.7,-8.9,.88],[23,17,1.08],
    [-17.6,7.1,.83],[-18.4,-.5,.89],[-21.5,-9.1,1.13],[13.6,-15.0,.87],[21.85,-18.7,1.09],
    [-22,16.9,.95],[16.6,25,.90],[24.8,25.7,1.22],[-13.5,20,.78],[-27.5,26.5,1.28]
  ]) conifer(woodland,x,ground(x,z),z,s,rng,blockers);
  scatterWoodland(scene,ground,rng,blockers);
  details(woodland,ground,rng);
  woodland.finish();
  return petals;
}

function anchor(group,tree,x,y,z,scale,yaw) {
  group.position.set(x,y,z);
  group.rotation.y=yaw;
  group.scale.setScalar(scale);
  for(const child of group.children) child.position.set(3.32,0,1.42);
  tree.computeBoundingSphere();
}

function scatterWoodland(scene,ground,rng,blockers) {
  const material=new THREE.MeshStandardMaterial({roughness:.94});
  const chunks=new Map();
  for(let iz=-70;iz<=48;iz+=4.8) for(let ix=-58;ix<60;ix+=4.7) {
    const x=ix+(rng()-.5)*3.65, z=iz+(rng()-.5)*3.7;
    const strip=Math.abs(x-channel(z))-halfWidth(z);
    if(strip < 6.5 || pathDistance(x,z)<4.1 || (x>-24 && x<22 && z> -23 && z < 35)) continue;
    const density=.40 + .34*Math.sin(x*.14+z*.22)**2;
    if(rng()>density || blockers.some(b=>Math.abs(b.x-x)<2.65 && Math.abs(b.z-z)<2.65)) continue;
    const key=Math.floor(x/25)+','+Math.floor(z/25);
    if(!chunks.has(key)) chunks.set(key,voxelBatch(scene,material));
    conifer(chunks.get(key),x,ground(x,z),z,.50+rng()*.65,rng,blockers);
  }
  for(const batch of chunks.values()) batch.finish();
}

function conifer({box,beam}, x,y,z,s,rng,blockers) {
  const h=5.2*s+rng()*2.45*s;
  const reach=(1.44+rng()*.49)*s;
  const ox=(rng()-.5)*.67*s, oz=(rng()-.5)*.63*s;
  const foliage=['#2b5146','#345b4b','#416651','#497457','#537c59','#6b8c62'];
  beam([x,y-.25,z],[x+ox,y+h,z+oz],.25*s,.30*s,'#6e6550');
  for(let tier=0;tier<8;tier++) {
    const p=tier/8;
    const span=reach*(.99-p*.83)*(tier===0?.89:1);
    const yy=y+h*(.31+p*.63);
    const cx=x+ox*(.31+p), cz=z+oz*(.31+p);
    const shade=foliage[Math.min(5,Math.floor(1+p*3+rng()*1.75))];
    const hy=h*(.106+rng()*.034);
    box(cx,yy,cz,span*1.51,hy,span*1.47,shade);
    for(let side=0;side<4;side++) {
      const a=Math.PI/2*side;
      const len=span*(.76+rng()*.33);
      const depth=len*(.64+rng()*.32);
      box(cx+Math.cos(a)*span*.53,yy-hy*.1,cz+Math.sin(a)*span*.52,len,hy*.78,depth,
        side===1 ? foliage[0] : shade,0,(rng()-.5)*.28);
    }
  }
  box(x+ox,y+h*.97,z+oz,.32*s,h*.13,.31*s,foliage[4]);
  blockers.push({x,z,r:.31*s});
}

function details(batch,ground,rng) {
  const {box}=batch;
  const palette=['#7b9a61','#6d8d61','#89a264','#94a36c','#66895b','#96a973'];
  for(let i=0;i<950;i++) {
    const x=-31+rng()*67,z=-40+rng()*84,y=ground(x,z);
    const path=pathDistance(x,z);
    if((path<1.20 && rng()<.985) || y<waterY+.13) continue;
    const scale=.45+rng()*.97;
    if(rng()<.10) {
      rock(batch,x,y,z,scale,rng);
      continue;
    }
    for(let j=0;j<2+Math.floor(rng()*3);j++) {
      const h=(.08+rng()*.30)*scale;
      box(x+(rng()-.5)*.34,y+h*.49,z+(rng()-.5)*.29,
        .053+rng()*.07,h,.045+rng()*.047,palette[(rng()*6)|0],(rng()-.5)*.53,0,(rng()-.5)*.44);
    }
  }
  for(const [z,sign] of [[14,-1],[-1,1],[-6,1],[-10,-1],[-15,1],[-22,1],[-26,-1],[22,-1],[33,1]]) {
    const x=channel(z)+sign*(halfWidth(z)+.43);
    for(let j=0;j<12;j++) {
      const zz=z+(rng()-.5)*2.8, xx=x+(rng()-.5)*.50, y=ground(xx,zz);
      const h=.42+rng()*.65;
      if(y < waterY-.40 || Math.abs(zz-bridgeZ)<1.9 || pathDistance(xx,zz)<.85) continue;
      box(xx,Math.max(y,waterY-.15)+h/2,zz,.065,h,.061,palette[j%6],(rng()-.5)*.28,0,(rng()-.5)*.29);
      if(j%4===0) box(xx,Math.max(y,waterY-.15)+h*.94,zz,.091,.17,.097,'#876d54');
    }
  }
  for(const [x,z] of [[-13.1,-4.6],[-14.35,-6.2],[-17.1,-15.4],[13.4,11],[11.4,-3.6],[-4.6,11.7]]) {
    rock(batch,x,ground(x,z),z,1.48,rng);
  }
}

function rock({box},x,y,z,s,rng) {
  box(x,y+.15*s,z,.92*s,.32*s,.62*s,'#708477');
  box(x-.08*s,y+.34*s,z,.65*s,.18*s,.52*s,'#879386');
  box(x-.15*s,y+.44*s,z+.05*s,.36*s,.11*s,.38*s,rng()<.55 ? '#789666' : '#939e90');
  box(x+.38*s,y+.09*s,z+.16*s,.47*s,.22*s,.43*s,'#627a70');
}
