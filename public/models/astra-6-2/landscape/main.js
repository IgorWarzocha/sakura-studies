import * as T from '../vendor/three.module.min.js';
import {blockBatch} from '../voxels.js';
import {makeGround,skyAndHills} from './terrain.js';
import {buildLandmarks} from './landmarks.js';
import {plantValley} from './grove.js';
import {makeRiver,riverLife} from './river.js';
import {walking} from './navigation.js';
import {atlas} from './atlas.js';
import {utilities,joystick} from './controls.js';
import {places,floor} from './valley.js';

const host=document.querySelector('#world'),poster=host.querySelector('.poster'),reduced=matchMedia('(prefers-reduced-motion:reduce)');
let noticeTimer;
function notify(text){const out=document.querySelector('#notice');out.textContent=text;clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>out.textContent='',2300)}
function stills(){
  document.body.classList.add('still');host.querySelector('canvas')?.remove();poster.hidden=false;
  document.querySelector('#move-mode').textContent='Still views';document.querySelector('.hints').textContent='Enable WebGL to walk through the valley';
  document.querySelector('#help').hidden=true;document.querySelector('#joystick').hidden=true;
  const player={x:0,z:0,yaw:0};
  function visit(p){
    Object.assign(player,{x:p.x,z:p.z,yaw:Math.atan2(p.look[0]-p.x,p.z-p.look[2])});
    poster.src='views/'+p.id+'.webp';poster.alt='View from '+p.name+' in Sakura Valley';
  }
  visit(places[0]);atlas({player,visit,pause(){}});
}
function valley(){
  let renderer;
  try{renderer=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'})}
  catch(error){console.warn('WebGL unavailable; showing photographed viewpoints.',error);stills();return}
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.55));renderer.autoClear=false;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;
  const canvas=renderer.domElement;canvas.tabIndex=0;canvas.setAttribute('aria-label','Walk through Sakura Valley. Use W A S D to move, the arrow keys to walk and turn, or tap open ground. Drag to look around.');host.append(canvas);
  const world=new T.Scene(),life=new T.Scene(),camera=new T.PerspectiveCamera(60,1,.09,525);
  world.background=new T.Color('#d8daca');skyAndHills(world);
  const sky=new T.HemisphereLight(0xf1f7ff,0xb9bab0,1.89),sun=new T.DirectionalLight(0xffefdf,2.35);
  sun.position.set(-28,38,13);sun.target.position.set(-.5,1.8,-4.5);sun.castShadow=true;
  Object.assign(sun.shadow.camera,{left:-38,right:38,top:37,bottom:-37,near:1,far:108});
  sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-.00035;sun.shadow.normalBias=.045;world.add(sky,sun,sun.target);
  life.add(sky.clone());const fill=sun.clone();fill.castShadow=false;life.add(fill);
  const batch=blockBatch();makeGround(world);buildLandmarks(batch,world);plantValley(world,batch);batch.finish(world);
  // Bin this extensive landscape by terrain patch; cull whole stands behind
  // the walker instead of feeding the entire valley to the GPU at every step.
  const distantBatches=[];
  world.traverse(mesh=>{if(mesh.isInstancedMesh&&mesh.count>2700&&mesh.parent===world)distantBatches.push(mesh)});
  for(const mesh of distantBatches){
    const chunks=new Map(),m=new T.Matrix4();
    for(let i=0;i<mesh.count;i++){mesh.getMatrixAt(i,m);const key=Math.floor(m.elements[12]/10)+':'+Math.floor(m.elements[14]/10);if(!chunks.has(key))chunks.set(key,[]);chunks.get(key).push(i)}
    for(const ids of chunks.values()){
      const patch=new T.InstancedMesh(mesh.geometry,mesh.material,ids.length),col=new T.Color();
      ids.forEach((i,j)=>{mesh.getMatrixAt(i,m);mesh.getColorAt(i,col);patch.setMatrixAt(j,m);patch.setColorAt(j,col)});
      patch.castShadow=mesh.castShadow;patch.receiveShadow=mesh.receiveShadow;world.add(patch);
    }
    world.remove(mesh);mesh.dispose();
  }
  const river=makeRiver(life),animateLife=riverLife(life);
  const marker=new T.Mesh(new T.RingGeometry(.25,.29,28),new T.MeshBasicMaterial({color:0xfbf2c5,transparent:true,opacity:.94,side:T.DoubleSide,depthWrite:false}));
  marker.rotation.x=-Math.PI/2;marker.visible=false;life.add(marker);
  const walk=walking(camera,canvas,notify),mapUpdate=atlas(walk);joystick(walk.stick);

  // Step/look changes redraw the opaque valley. Between steps the perspective
  // color AND depth are reused, so fish and petals can move behind real objects.
  const land=new T.WebGLRenderTarget(1,1,{samples:Math.min(4,renderer.capabilities.maxSamples)});
  land.depthTexture=new T.DepthTexture(1,1,T.UnsignedIntType);
  const copy=new T.Scene(),screen=new T.Camera();
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    depthTest:true,depthFunc:T.AlwaysDepth,depthWrite:true,
    uniforms:{photo:{value:land.texture},depth:{value:land.depthTexture},screenAspect:{value:1},lens:{value:.577}},
    vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`uniform sampler2D photo,depth;uniform float screenAspect,lens;varying vec2 v;
    vec3 viewPoint(vec2 uv,float raw){float d=(2.*.09*525.)/(525.+.09-(2.*raw-1.)*(525.-.09));return vec3((uv*2.-1.)*vec2(screenAspect,1.)*lens*d,-d);}
    void main(){
    float z=texture2D(depth,v).r;gl_FragDepth=z;vec3 pos=viewPoint(v,z),rgb=texture2D(photo,v).rgb;
    vec3 norm=normalize(cross(dFdx(pos),dFdy(pos)));float ao=0.;
    if(pos.z> -60.)for(int i=0;i<12;i++){
      float a=float(i)*2.39996,r=(.044+.044*float(i))/(-pos.z*2.*lens);
      vec2 uv=v+r*vec2(cos(a)/screenAspect,sin(a));vec3 delta=viewPoint(uv,texture2D(depth,uv).r)-pos;
      ao+=max(0.,dot(norm,normalize(delta))-.055)*(1.-smoothstep(.08,1.07,length(delta)));
    }
    gl_FragColor=vec4(rgb*(1.-min(.36,ao*.139)),1.);
    #include <colorspace_fragment>
    }`
  }));quad.frustumCulled=false;copy.add(quad);
  let last=0,time=0,request=0,resized=true,oldDest=null;
  function resize(){
    const w=host.clientWidth,h=host.clientHeight;renderer.setSize(w,h,false);land.setSize(canvas.width,canvas.height);
    camera.aspect=w/h;camera.fov=w<h?78:54;camera.updateProjectionMatrix();quad.material.uniforms.screenAspect.value=camera.aspect;quad.material.uniforms.lens.value=Math.tan(camera.fov*Math.PI/360);walk.invalidate();resized=true;
  }
  function draw(changed){
    if(changed){
      renderer.setRenderTarget(land);renderer.clear();renderer.render(world,camera);
      river.reflect(renderer,world,camera,time,resized||reduced.matches);mapUpdate();resized=false;
    }
    marker.visible=!!walk.destination;
    if(marker.visible){const [x,z]=walk.destination;marker.position.set(x,floor(x,z)+.052,z)}
    renderer.setRenderTarget(null);renderer.clear();renderer.render(copy,screen);river.time(time);animateLife(time);renderer.render(life,camera);
    oldDest=walk.destination;
  }
  function tick(now){
    request=requestAnimationFrame(tick);
    if(now-last<1000/31&&!resized)return;
    const dt=Math.min(.095,Math.max(0,(now-last)/1000));last=now;
    const changed=walk.update(dt);
    if(!reduced.matches)time+=dt;
    if(changed||!reduced.matches||oldDest!==walk.destination)draw(changed);
  }
  resize();walk.update(0);draw(true);poster.hidden=true;
  new ResizeObserver(resize).observe(host);request=requestAnimationFrame(tick);
  document.addEventListener('visibilitychange',()=>{cancelAnimationFrame(request);if(!document.hidden){last=performance.now();walk.invalidate();request=requestAnimationFrame(tick)}});
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();cancelAnimationFrame(request);poster.hidden=false;notify('Restoring the valley view…')});
  canvas.addEventListener('webglcontextrestored',()=>{renderer.shadowMap.needsUpdate=true;resize();draw(true);poster.hidden=true;request=requestAnimationFrame(tick)});
}
utilities();valley();
