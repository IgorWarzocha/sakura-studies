import * as THREE from './vendor/three.module.min.js';
import {blockBatch} from './voxels.js';

export function lanternLight(scene){
  const silk=new THREE.MeshBasicMaterial(),lit=blockBatch(silk);
  const glows=[],lights=[];
  const canvas=document.createElement('canvas');canvas.width=canvas.height=96;
  const ctx=canvas.getContext('2d'),wash=ctx.createRadialGradient(48,48,0,48,48,48);
  wash.addColorStop(0,'rgba(255,210,137,.66)');wash.addColorStop(.20,'rgba(255,170,98,.38)');
  wash.addColorStop(.48,'rgba(252,138,70,.095)');wash.addColorStop(1,'rgba(254,142,83,0)');
  ctx.fillStyle=wash;ctx.fillRect(0,0,96,96);
  const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;
  function aura(x,y,z,diameter,power=0){
    const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));
    sprite.position.set(x,y,z);sprite.scale.setScalar(diameter);scene.add(sprite);glows.push(sprite);
    if(power){const light=new THREE.PointLight(0xffb76b,power,4.5,1.8);light.position.set(x,y,z);scene.add(light);lights.push([light,power])}
  }
  return {lit:lit.box,aura,finish:()=>lit.finish(scene),setNight(night){
    silk.color.set(night?0xffffff:0xe9c3a6);
    for(const sprite of glows)sprite.visible=night;
    for(const [light,power] of lights)light.intensity=night?power:0;
  }};
}
