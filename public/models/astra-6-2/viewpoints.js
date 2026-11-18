import * as THREE from './vendor/three.module.min.js';

const views={
  garden:{theta:.54,elevation:.46,zoom:1,target:[-.14,2.30,0],title:['Sakura','Garden'],jp:'桜の庭',text:'A weeping cherry, a vermilion bridge, and a shrine tucked beside the koi stream.'},
  blossoms:{theta:.20,elevation:.23,zoom:1.50,target:[-1.32,4.27,-.48],title:['Weeping','Cherry'],jp:'枝垂れ桜',text:'Follow the old limbs into sprays of pale blossom. Paper lanterns hang beneath the lowest boughs.'},
  stream:{theta:.35,elevation:.62,zoom:2.36,target:[1.17,.38,2.09],title:['Koi','Stream'],jp:'鯉の池',text:'Patches of vermilion and ivory slip past fallen petals. Beyond the bridge, the water spills over the stone shelf.'},
  shrine:{theta:.78,elevation:.31,zoom:2.29,target:[3.20,1.55,-1.76],title:['Shrine','Gate'],jp:'鳥居',text:'A straw rope and folded paper streamers mark the threshold. Behind them, light shines through a small wooden shrine.'}
};
export function presentView(name){
  const v=views[name],title=document.getElementById('title');
  document.getElementById('viewpoint').value=name;document.body.dataset.view=name;
  title.firstChild.textContent=v.title[0];title.querySelector('em').textContent=v.title[1];
  document.querySelector('.japanese').lastChild.textContent=v.jp;document.querySelector('.intro p').textContent=v.text;
}
export function navigateGarden(host,renderer,camera,render){
  const el=id=>document.getElementById(id),home=views.garden,aim=new THREE.Vector3(...home.target);
  let {theta,elevation,zoom}=home,travel=0,pending=0;
  function frame(){
    const ratio=host.clientWidth/host.clientHeight,span=Math.max(12.55,14.1/ratio)/zoom,d=24;
    Object.assign(camera,{left:-span*ratio/2,right:span*ratio/2,top:span/2,bottom:-span/2});
    camera.position.set(Math.sin(theta)*Math.cos(elevation)*d,Math.sin(elevation)*d,Math.cos(theta)*Math.cos(elevation)*d).add(aim);
    camera.lookAt(aim);camera.updateProjectionMatrix();camera.updateMatrixWorld();render();
  }
  const requestFrame=()=>{if(!pending)pending=requestAnimationFrame(()=>{pending=0;frame()})};
  const cancel=()=>{cancelAnimationFrame(travel);travel=0};
  function labelZoom(){
    el('zoom-label').value=Math.round(zoom*100)+'%';el('zoom-in').disabled=zoom>=3;el('zoom-out').disabled=zoom<=.7;
  }
  function view(name){
    cancel();
    const v=views[name],start={theta,elevation,zoom,aim:aim.clone()},end=new THREE.Vector3(...v.target);
    presentView(name);
    const began=performance.now(),duration=matchMedia('(prefers-reduced-motion:reduce)').matches?0:580;
    const turn=Math.atan2(Math.sin(v.theta-start.theta),Math.cos(v.theta-start.theta));
    function move(now){
      const t=duration?Math.min(1,(now-began)/duration):1,ease=t*t*(3-2*t);
      theta=start.theta+turn*ease;elevation=THREE.MathUtils.lerp(start.elevation,v.elevation,ease);
      zoom=THREE.MathUtils.lerp(start.zoom,v.zoom,ease);aim.lerpVectors(start.aim,end,ease);labelZoom();frame();
      travel=t<1?requestAnimationFrame(move):0;
    }
    move(began);
  }
  el('viewpoint').onchange=e=>view(e.currentTarget.value);
  const reset=()=>view('garden');
  function scale(value){cancel();zoom=THREE.MathUtils.clamp(value,.7,3);labelZoom();requestFrame()}
  function rotate(dx,dy){cancel();theta-=dx;elevation=THREE.MathUtils.clamp(elevation+dy,.16,1.1);requestFrame()}
  el('zoom-in').onclick=()=>scale(zoom+.1);el('zoom-out').onclick=()=>scale(zoom-.1);el('reset-view').onclick=reset;
  host.addEventListener('wheel',e=>{e.preventDefault();scale(zoom*Math.exp(-e.deltaY*.0013))},{passive:false});
  host.onkeydown=e=>{
    const actions={ArrowLeft:()=>rotate(.12,0),ArrowRight:()=>rotate(-.12,0),ArrowUp:()=>rotate(0,.09),ArrowDown:()=>rotate(0,-.09),'+':()=>scale(zoom+.1),'=':()=>scale(zoom+.1),'-':()=>scale(zoom-.1),Home:reset};
    if(actions[e.key]){e.preventDefault();actions[e.key]()}
  };
  const pointers=new Map();
  const distance=()=>{const [a,b]=pointers.values();return Math.hypot(a.x-b.x,a.y-b.y)};
  host.onpointerdown=e=>{cancel();host.setPointerCapture(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY})};
  host.onpointermove=e=>{
    const p=pointers.get(e.pointerId);if(!p)return;
    const previous=pointers.size===2?distance():0,dx=e.clientX-p.x,dy=e.clientY-p.y;p.x=e.clientX;p.y=e.clientY;
    if(previous>0)scale(zoom*distance()/previous);else if(pointers.size===1)rotate(dx*.007,dy*.006);
  };
  host.onlostpointercapture=e=>pointers.delete(e.pointerId);
  let width=0,height=0;
  const resize=()=>{
    if(width===host.clientWidth&&height===host.clientHeight)return;
    width=host.clientWidth;height=host.clientHeight;renderer.setSize(width,height,false);frame();
  };
  resize();new ResizeObserver(resize).observe(host);return frame;
}
