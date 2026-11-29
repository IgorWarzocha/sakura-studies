import * as THREE from 'three';
import { channel, halfWidth, limits, waterY } from './terrain.js';
import { seeded } from './voxels.js';

export function buildRiver(scene) {
  const sections=216, vertices=[], lane=[], faces=[];
  for(let i=0;i<=sections;i++) {
    const z=THREE.MathUtils.lerp(limits.minZ,limits.maxZ,i/sections);
    const x=channel(z), half=halfWidth(z)+1.3;
    vertices.push(x-half,waterY,z,x+half,waterY,z);
    lane.push(-1,1);
    if(i<sections) {
      const k=i*2;
      faces.push(k,k+2,k+1,k+1,k+2,k+3);
    }
  }
  const surface = new THREE.BufferGeometry();
  surface.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  surface.setAttribute('lane',new THREE.Float32BufferAttribute(lane,1));
  surface.setIndex(faces);
  surface.computeVertexNormals();
  const clock = {value:0};
  const material = new THREE.MeshStandardMaterial({color:'#4b9390',roughness:.39,metalness:.13});
  material.onBeforeCompile = shader => {
    shader.uniforms.riverTime = clock;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float lane; varying vec2 riverPoint; varying float riverLane;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nriverPoint=position.xz; riverLane=lane;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float riverTime; varying vec2 riverPoint; varying float riverLane;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        float bank = smoothstep(.26,.88,abs(riverLane));
        vec2 q = floor(riverPoint * vec2(7.,14.)) / vec2(7.,14.);
        float folds = sin(q.y * 9. + sin(q.x * 3.4) * 2.2 - riverTime * 3.3);
        float eddy = sin(q.x * 7.2 + q.y * .62 + riverTime * .69) * sin(q.y * 3.2 - q.x * 2.0);
        float thread = sqrt(max(0., folds)) * smoothstep(.48,.9,eddy);
        float slow = sin(q.y*1.51 + q.x*2.94-riverTime*.78) * sin(q.y*3.35 - q.x*2.);
        diffuseColor.rgb *= mix(vec3(.54,.80,.92), vec3(1.35,1.24,1.04), bank);
        diffuseColor.rgb *= 1. + .1 * slow;
        diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.345,.555,.48),thread*.27);
      `);
  };
  const river = new THREE.Mesh(surface,material);
  river.receiveShadow = true;
  scene.add(river);
  const koi=stockKoi(scene);
  return time => { clock.value=time; koi(time); };
}

function stockKoi(scene) {
  const rng=seeded(578);
  const shoal=[];
  const colors=['#e68158','#f1a265','#eda666','#e17858','#f5d9a6','#e59062','#e78d69'];
  const pale=new THREE.MeshLambertMaterial({color:'#f0d8a6'});
  const red=new THREE.MeshLambertMaterial({color:'#be5f47'});
  const piece=(parent,x,y,z,w,h,d,material)=>{
    const object=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material);
    object.position.set(x,y,z);
    parent.add(object);
  };
  for(let i=0;i<colors.length;i++) {
    const tint=new THREE.MeshLambertMaterial({color:colors[i]});
    const fish=new THREE.Group();
    const tail=new THREE.Group();
    piece(fish,0,0,.04,.241,.105,.54,tint);
    piece(fish,0,.006,.30,.15,.099,.15,pale);
    piece(fish,-.034,.054,.11,.11,.015,.17,i%2===0 ? pale:red);
    piece(fish,.03,.051,-.107,.10,.013,.127,pale);
    piece(fish,-.155,.000,.067,.148,.028,.15,tint);
    piece(fish,.155,.000,.067,.148,.028,.15,pale);
    piece(tail,0,0,-.03,.122,.050,.15,pale);
    piece(tail,-.070,0,-.15,.107,.049,.14,tint);
    piece(tail,.070,0,-.15,.107,.049,.14,tint);
    tail.position.z=-.229;
    fish.add(tail);
    fish.scale.setScalar(.9+rng()*.36);
    scene.add(fish);
    const base=-13+i*4.6;
    const lane=(rng()-.5)*3.8;
    shoal.push({fish,tail,base,lane,phase:rng()*Math.PI*2});
  }
  return time=>{
    for(const {fish,tail,base,lane,phase} of shoal) {
      const a=time*.19+phase, b=a+.02;
      const z=base+Math.sin(a)*3.7, zn=base+Math.sin(b)*3.7;
      const x=channel(z)+lane+Math.cos(a)*1.38, xn=channel(zn)+lane+Math.cos(b)*1.38;
      fish.position.set(x,waterY+.018+Math.sin(a*1.7)*.013,z);
      fish.rotation.y=Math.atan2(xn-x,zn-z);
      tail.rotation.y=Math.sin(time*5+phase)*.58;
    }
  };
}
