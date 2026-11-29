import * as THREE from 'three';
import { createTerrain } from './terrain.js';
import { voxelBatch, seeded } from './voxels.js';
import { structures } from './architecture.js';
import { plant } from './planting.js';
import { buildRiver } from './water.js';
import { walker } from './walker.js';
import { bindInterface } from './interface.js';

export function mount() {
  const app=document.querySelector('#app'), world=app.querySelector('#world');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const renderer=new THREE.WebGLRenderer({ antialias:true, powerPreference:'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.48));
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.07;
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate=false;
  renderer.shadowMap.needsUpdate=true;
  renderer.domElement.setAttribute('aria-label','Valley view. Use W, A, S and D to walk. Drag to look, or use the left and right arrow keys to turn and Q and E to look up and down.');
  world.append(renderer.domElement);

  const scene=new THREE.Scene();
  scene.fog=new THREE.FogExp2('#b0c8bc',.0136);
  const camera=new THREE.PerspectiveCamera(58,1,.095,220);
  const sky=atmosphere(scene);
  const groundData=createTerrain();
  scene.add(groundData.mesh);
  const blockers=[];
  const statics=voxelBatch(scene);
  const lamps=voxelBatch(scene,new THREE.MeshStandardMaterial({roughness:.83,emissive:'#ffb870',emissiveIntensity:.21}));
  structures(statics,lamps,groundData.ground,blockers);
  statics.finish();
  lamps.finish({cast:false,receive:false});
  const petals=plant(scene,groundData.ground,blockers);
  const river=buildRiver(scene);
  const player=walker(camera,groundData.ground,blockers,renderer.domElement,reduced);
  const updateUi=bindInterface(app,renderer.domElement,player);
  let needsRender=true;

  function resize() {
    const {clientWidth:w,clientHeight:h}=world;
    if(!w||!h) return;
    camera.aspect=w/h;
    camera.fov=camera.aspect<1 ? 73 : 58;
    camera.updateProjectionMatrix();
    renderer.setSize(w,h,false);
    needsRender=true;
  }
  const size=new ResizeObserver(resize);
  size.observe(world);
  resize();

  const lastPose=new THREE.Matrix4();
  let time=0,last=performance.now(), wasReduced=false;
  renderer.setAnimationLoop(now=>{
    const dt=Math.min(.052,(now-last)*.001);
    last=now;
    if(!reduced.matches) time+=dt;
    player.tick(dt);
    updateUi(player.at);
    camera.updateMatrix();
    if(reduced.matches && wasReduced && !needsRender && lastPose.equals(camera.matrix)) return;
    wasReduced=reduced.matches;
    lastPose.copy(camera.matrix);
    needsRender=false;
    petals(reduced.matches ? 10 : time);
    river(reduced.matches ? 4 : time);
    sky.position.copy(camera.position);
    renderer.render(scene,camera);
  });
}

function atmosphere(scene) {
  const hemi=new THREE.HemisphereLight('#fff1e5','#8da99a',1.86);
  const sun=new THREE.DirectionalLight('#fff0d2',2.34);
  sun.position.set(-26,38,21);
  sun.target.position.set(-1,0,-2);
  sun.castShadow=true;
  sun.shadow.mapSize.set(2048,2048);
  Object.assign(sun.shadow.camera,{left:-36,right:36,top:38,bottom:-36,near:1,far:115});
  sun.shadow.normalBias=.079;
  sun.shadow.bias=-.0003;
  const fill=new THREE.DirectionalLight('#c5deff',.70);
  fill.position.set(7,15,-50);
  scene.add(hemi,sun,sun.target,fill);

  const sky=new THREE.Mesh(new THREE.SphereGeometry(157,32,14),new THREE.ShaderMaterial({
    side:THREE.BackSide,depthWrite:false,
    uniforms:{
      haze:{value:new THREE.Color('#b0c8bc')},
      pale:{value:new THREE.Color('#cfdfd2')},
      blue:{value:new THREE.Color('#789fa9')}
    },
    vertexShader:`varying vec3 ray;
      void main(){ ray=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader:`uniform vec3 haze; uniform vec3 pale; uniform vec3 blue; varying vec3 ray;
      void main(){
        vec3 dir=normalize(ray);
        float altitude=max(dir.y,0.);
        vec3 tint=mix(haze,pale,smoothstep(0.,.13,altitude));
        tint=mix(tint,blue,smoothstep(.09,.89,altitude));
        float solar=pow(max(0.,dot(dir,normalize(vec3(-.51,.24,-.78)))),19.);
        gl_FragColor=vec4(tint+vec3(.19,.106,.067)*solar,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
  sky.frustumCulled=false;
  sky.renderOrder=-100;
  scene.add(sky);
  cloudBank(scene);
  return sky;
}

function cloudBank(scene) {
  const rng=seeded(4691);
  const clouds=voxelBatch(scene,new THREE.MeshBasicMaterial({fog:false}));
  const shades=['#d2dcd0','#e4e9da','#edf0df','#dbe5d7'];
  for(const [x,y,z,r] of [[-34,27,-81,15],[19,37,-91,14],[-58,32,-53,14],[54,32,-60,16],[-13,41,-118,13]]) {
    for(let i=0;i<13;i++) {
      const a=(rng()-.5)*2;
      clouds.box(x+a*r,y+(1-a*a)*1.25+(rng()-.5)*1.2,z+(rng()-.5)*5,
        r*(.2+rng()*.36),.5+rng()*1.04,2.2+rng()*3.5,shades[i%4]);
    }
  }
  clouds.finish({cast:false,receive:false});
}
