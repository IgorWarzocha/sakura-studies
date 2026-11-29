import { crossingGround, stops, limits, waterY, shelter } from './terrain.js';

const keys = { KeyW:'forward', ArrowUp:'forward', KeyS:'back', ArrowDown:'back', KeyA:'left', KeyD:'right',
  ArrowLeft:'turn-left', ArrowRight:'turn-right', KeyQ:'look-up', KeyE:'look-down', ShiftLeft:'fast', ShiftRight:'fast' };

export function walker(camera, ground, blockers, canvas, reduced) {
  const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
  const held=new Map();
  const eye=1.72;
  const at={x:0,y:0,z:0,yaw:0,pitch:0};
  const deck=ground(shelter.x,shelter.z)+shelter.deck;
  let playing=false, paused=false, drag=null;

  function footing(x,z) {
    const land=ground(x,z);
    const underRoof=Math.abs(x-shelter.x)<=shelter.halfWidth && Math.abs(z-shelter.z)<=shelter.halfDepth;
    return Math.max(crossingGround(x,z) ?? -Infinity,underRoof ? deck : -Infinity,land);
  }

  function jump(stop) {
    Object.assign(at,stop,{ y:footing(stop.x,stop.z) });
    camera.position.set(at.x,at.y+eye,at.z);
    updateView();
  }

  function updateView() {
    camera.rotation.set(at.pitch,-at.yaw,0,'YXZ');
  }

  function look(horizontal,vertical) {
    at.yaw+=horizontal;
    at.pitch=clamp(at.pitch+vertical,-1.16,1.18);
    updateView();
  }

  function canStep(x,z) {
    if(x<limits.minX+4 || x>limits.maxX-4 || z<limits.minZ+4 || z>limits.maxZ-4) return false;
    const elevation=footing(x,z);
    if(elevation < waterY+.16 || Math.abs(elevation-at.y)>.57) return false;
    return !blockers.some(obstacle => (obstacle.x-x)**2+(obstacle.z-z)**2 < (obstacle.r+.21)**2);
  }

  function step(forward,right,meters) {
    const len=Math.hypot(forward,right);
    if(!len) return;
    const dx=(forward*Math.sin(at.yaw)+right*Math.cos(at.yaw))/len;
    const dz=(-forward*Math.cos(at.yaw)+right*Math.sin(at.yaw))/len;
    // Test diagonal motion first so narrow stepping stones don't block both separate axes.
    const x=at.x+dx*meters,z=at.z+dz*meters;
    if(canStep(x,z)) { at.x=x; at.z=z; }
    else if(canStep(x,at.z)) at.x=x;
    else if(canStep(at.x,z)) at.z=z;
    at.y=footing(at.x,at.z);
  }

  function tick(dt) {
    if(!playing || paused) return;
    const active=new Set(held.values());
    const use=key=>Number(active.has(key));
    const yaw=(use('turn-right')-use('turn-left'))*dt*1.8;
    const pitch=(use('look-up')-use('look-down'))*dt*1.3;
    if(yaw || pitch) look(yaw,pitch);
    step(use('forward')-use('back'),use('right')-use('left'),dt*(active.has('fast')?7.8:4.8));
    const height=at.y+eye;
    const y=reduced.matches ? height : camera.position.y+(height-camera.position.y)*(1-Math.exp(-dt*12));
    camera.position.set(at.x,y,at.z);
  }

  window.addEventListener('keydown',event=>{
    const action=keys[event.code];
    if(!action || !playing || paused || event.metaKey || event.ctrlKey || event.altKey) return;
    if(event.target.closest?.('input, textarea, select, [contenteditable=true]')) return;
    event.preventDefault();
    held.set(event.code,action);
  });
  window.addEventListener('keyup',event=>held.delete(event.code));
  window.addEventListener('blur',()=>{held.clear();drag=null;});
  canvas.addEventListener('pointerdown',event=>{
    if(!playing || paused || event.button!==0 || drag) return;
    canvas.setPointerCapture(event.pointerId);
    drag={ id:event.pointerId,x:event.clientX,y:event.clientY };
  });
  canvas.addEventListener('pointermove',event=>{
    if(drag?.id!==event.pointerId) return;
    look((drag.x-event.clientX)*.0034,(event.clientY-drag.y)*.0032);
    drag.x=event.clientX;
    drag.y=event.clientY;
  });
  canvas.addEventListener('lostpointercapture',event=>{if(drag?.id===event.pointerId) drag=null;});

  function bindPad(button,action) {
    button.addEventListener('pointerdown',event=>{
      event.preventDefault();
      button.setPointerCapture(event.pointerId);
      held.set(event.pointerId,action);
    });
    button.addEventListener('lostpointercapture',event=>held.delete(event.pointerId));
    button.addEventListener('click',event=>{
      if(event.detail!==0 || !playing || paused) return;
      if (action==='turn-left' || action==='turn-right') {
        look(action==='turn-left'?-.24:.24,0);
      } else {
        for(let i=0;i<5;i++) step(Number(action==='forward')-Number(action==='back'),Number(action==='right')-Number(action==='left'),.17);
      }
    });
  }

  jump(stops[0]);
  return {
    at,jump,tick,bindPad,
    play:()=>{playing=true;},
    pause: flag=>{paused=flag;held.clear();drag=null;}
  };
}
