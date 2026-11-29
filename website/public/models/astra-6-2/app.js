import * as THREE from './vendor/three.module.min.js';
import {blockBatch} from './voxels.js';
import {buildGarden} from './garden.js';
import {gardenRenderer} from './rendering.js';
import {lanternLight} from './lanterns.js';
import {stream} from './water.js';
import {navigateGarden,presentView} from './viewpoints.js';

const el = id=>document.getElementById(id);
const host=el('viewport');
function setSky(on){
  document.body.dataset.light=on?'lantern':'day';
  document.querySelector('meta[name="theme-color"]').content=on?'#1d2936':'#e8e8dc';
  el('lantern-hour').setAttribute('aria-pressed',String(on));el('daylight').setAttribute('aria-pressed',String(!on));
}
function exhibit(){
  const renderer=new THREE.WebGLRenderer({antialias:true,alpha:true,powerPreference:'low-power'});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio,2));
  renderer.shadowMap.enabled=true; renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;
  renderer.setClearColor(0,0);host.append(renderer.domElement);
  const scene=new THREE.Scene(),camera=new THREE.OrthographicCamera(-8,8,6,-6,.1,90);
  const sky=new THREE.HemisphereLight(),rim=new THREE.DirectionalLight();rim.position.set(3,6,-8);scene.add(sky,rim);
  const sun=new THREE.DirectionalLight();sun.position.set(-6,12,6);sun.castShadow=true;
  Object.assign(sun.shadow.camera,{left:-9,right:9,top:9,bottom:-9,near:.1,far:36});
  sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=.021;sun.shadow.bias=-.00028;
  scene.add(sun);
  const lamps=lanternLight(scene),batch=blockBatch(),pool=buildGarden(batch,lamps);batch.finish(scene);lamps.finish();
  const reflect=stream(scene,pool.cells,pool.step);
  const ground=new THREE.Mesh(new THREE.PlaneGeometry(100,100),new THREE.ShadowMaterial({opacity:.035,depthWrite:false}));
  ground.rotation.x=-Math.PI/2;ground.position.y=-1.46;ground.receiveShadow=true;scene.add(ground);
  // A broad contact shadow grounds the plinth on the paper without a horizon.
  const shadow=document.createElement('canvas');shadow.width=shadow.height=128;
  const ctx=shadow.getContext('2d'),g=ctx.createRadialGradient(64,64,12,64,64,64);
  g.addColorStop(0,'rgba(24,34,35,.50)');g.addColorStop(.62,'rgba(24,34,35,.23)');g.addColorStop(1,'rgba(24,34,35,0)');
  ctx.fillStyle=g;ctx.fillRect(0,0,128,128);
  const shadowMap=new THREE.CanvasTexture(shadow);shadowMap.colorSpace=THREE.SRGBColorSpace;
  const sm=new THREE.Mesh(new THREE.PlaneGeometry(16,12),new THREE.MeshBasicMaterial({map:shadowMap,transparent:true,depthWrite:false}));
  sm.rotation.x=-Math.PI/2;sm.position.set(.22,-1.47,-.09);scene.add(sm);

  const draw=gardenRenderer(renderer,scene,camera,host);
  let night=true;
  function lighting(on){
    night=on;lamps.setNight(on);
    sky.color.set(on?0xdae0f3:0xfffbef);sky.groundColor.set(on?0xbfa8b4:0xc2c3b2);sky.intensity=on?1.53:1.63;
    sun.color.set(on?0xffe3d4:0xffe8c6);sun.intensity=on?1.92:2.2;
    rim.color.set(on?0xc5d7ff:0xffe5c9);rim.intensity=on?1.22:.53;
    setSky(on);
  }
  lighting(true);
  const frame=navigateGarden(host,renderer,camera,()=>{reflect(renderer,camera,night);draw(night)});
  host.querySelector('.poster').hidden=true;
  document.querySelector('.view-tools').hidden=false;
  document.querySelector('.view-picker').hidden=false;
  el('lantern-hour').onclick=()=>{if(!night){lighting(true);frame()}};
  el('daylight').onclick=()=>{if(night){lighting(false);frame()}};
}
try{exhibit()}catch(error){
  console.error(error);host.querySelectorAll('canvas').forEach(canvas=>canvas.remove());
  host.classList.add('still');host.removeAttribute('tabindex');host.removeAttribute('aria-label');
  const poster=host.querySelector('.poster');poster.hidden=false;
  const update=(name,on)=>{
    presentView(name);setSky(on);
    poster.src=name==='garden'&&on?'garden-preview.webp':'plates/'+(on?'lantern':'day')+'-'+name+'.webp';
    poster.alt=document.querySelector('.intro p').textContent;
  };
  el('viewpoint').onchange=e=>update(e.currentTarget.value,document.body.dataset.light==='lantern');
  el('lantern-hour').onclick=()=>update(el('viewpoint').value,true);el('daylight').onclick=()=>update(el('viewpoint').value,false);
  document.querySelector('.view-picker').hidden=false;
  document.querySelector('.hint').textContent='Still views · WebGL is unavailable';
  document.querySelector('.view-tools').hidden=true;
}
const full=el('fullscreen');
if(!document.fullscreenEnabled)full.hidden=true;
full.onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen();
document.addEventListener('fullscreenchange',()=>{full.title=document.fullscreenElement?'Exit fullscreen':'Enter fullscreen';full.setAttribute('aria-label',full.title)});

// Quiet brook noise and occasional wind-chime partials, synthesized locally.
let audio;
async function toggleSound(){
  if(!audio){
    audio=new AudioContext();const buffer=audio.createBuffer(1,audio.sampleRate*4,audio.sampleRate),data=buffer.getChannelData(0);
    let sample=0;for(let i=0;i<data.length;i++){sample=.965*sample+(Math.random()-.5)*.035;data[i]=sample*.46}
    const brook=audio.createBufferSource();brook.buffer=buffer;brook.loop=true;brook.connect(audio.destination);brook.start();
    setInterval(()=>{
      if(audio.state!=='running'||document.hidden)return;
      const note=audio.createOscillator(),gain=audio.createGain(),t=audio.currentTime;
      note.frequency.value=[523.25,659.25,783.99,1046.5][Math.floor(Math.random()*4)];
      gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(.021,t+.025);gain.gain.exponentialRampToValueAtTime(.0001,t+2.8);
      note.connect(gain).connect(audio.destination);note.start(t);note.stop(t+2.82);note.onended=()=>{note.disconnect();gain.disconnect()};
    },3600);
    await audio.resume();
  }else if(audio.state==='running')await audio.suspend();else await audio.resume();
  const on=audio.state==='running',button=el('sound');
  button.setAttribute('aria-pressed',String(on));button.querySelector('span').textContent=on?'Sound on':'Sound off';
  button.querySelector('use').setAttribute('href',on?'#volume':'#mute');
}
el('sound').onclick=toggleSound;
