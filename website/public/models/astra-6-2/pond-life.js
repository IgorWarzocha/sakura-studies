import * as THREE from './vendor/three.module.min.js';
import {range} from './voxels.js';
import {swim} from './koi.js';

// These tiny creatures are painted in the water plane. The exhibition's
// cached depth field hides them behind the banks and bridge from any angle.
export function pondLife(host,camera){
  const overlay=document.createElement('canvas');overlay.className='petals';overlay.setAttribute('aria-hidden','true');host.append(overlay);
  const ctx=overlay.getContext('2d'),v=new THREE.Vector3();
  const drift=Array.from({length:53},()=>({x:range(-4.9,1.8),z:range(-1.5,1.6),y:range(3.6,6.5),p:range(0,1),s:range(.043,.105)}));
  const sparks=Array.from({length:19},()=>[range(-4.1,4.3),range(.62,1.9),range(-2.1,3.25),range(0,6.28)]);
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  let timer=0,depth=null,dw=0,dh=0,night=true;
  function project(x,y,z,test=true){
    v.set(x,y,z).project(camera);
    const u=v.x*.5+.5,w=v.y*.5+.5;
    if(test&&depth){
      const i=4*(Math.floor(u*dw)+Math.floor(w*dh)*dw);
      if((v.z*.5+.5)>(depth[i]+depth[i+1]/255)/255+.0009)return null;
    }
    return [u*overlay.width,(1-w)*overlay.height,v.z*.5+.5];
  }
  function poly(points,color){
    ctx.beginPath();ctx.moveTo(...points[0]);for(const p of points.slice(1))ctx.lineTo(...p);ctx.closePath();ctx.fillStyle=color;ctx.fill();
  }
  function waterMask(pt,bounds){
    if(!depth)return true;
    const sx=overlay.width/dw,sy=overlay.height/dh,lo=Math.max(0,Math.floor(bounds[0]/sx)),hi=Math.min(dw-1,Math.ceil(bounds[2]/sx));
    const pitch=Math.asin(camera.matrixWorld.elements[9]);
    const slope=(camera.top-camera.bottom)/(overlay.height*Math.tan(pitch)*(camera.far-camera.near));
    let visible=false;ctx.beginPath();
    for(let row=Math.max(0,Math.floor(bounds[1]/sy));row<=Math.min(dh-1,Math.ceil(bounds[3]/sy));row++){
      const z=pt[2]+(pt[1]-(row+.5)*sy)*slope;let run=-1;
      for(let col=lo;col<=hi+1;col++){
        const at=((dh-1-row)*dw+col)*4;
        const open=col<=hi&&z<=(depth[at]+depth[at+1]/255)/255+.00065;
        if(open&&run<0)run=col;
        if(!open&&run>=0){ctx.rect(run*sx,row*sy,(col-run)*sx+.014,sy+.014);visible=true;run=-1}
      }
    }
    if(visible)ctx.clip();return visible;
  }
  function paint(t){
    const w=overlay.width,h=overlay.height,unit=h/(camera.top-camera.bottom);
    ctx.clearRect(0,0,w,h);ctx.globalAlpha=.94;
    swim(ctx,project,waterMask,night,.96,2.98,.52,.27,.135,1.34,1.04,t,0);
    swim(ctx,project,waterMask,night,2.11,2.37,.40,.25,-.151,.95,.86,t,1);
    swim(ctx,project,waterMask,night,.39,2.52,.27,.19,.13,3.54,.75,t,2);
    swim(ctx,project,waterMask,night,1.52,-1.52,.26,.53,.143,1.49,.84,t,1);
    for(let i=0;i<25;i++){
      const a=(t*.81+i*.618)%1,x=1.03+(i%11)*.107,front=4.184+.029*Math.sin((i%11)*.78);
      const pt=project(x,.06-a*1.16,front+.041);if(!pt)continue;
      const end=project(x,-.008-a*1.16,front+.05,false);
      ctx.strokeStyle='rgba(220,242,225,.53)';ctx.lineWidth=unit*.016;ctx.beginPath();ctx.moveTo(...pt);ctx.lineTo(...end);ctx.stroke();
    }
    for(const {x,z,y,p,s} of drift){
      const a=(t*.052+p)%1,pt=project(x+a*1.54+.27*Math.sin(a*8+p*13),.28+y*(1-a),z+a*.72);
      if(!pt)continue;const dim=s*unit;
      ctx.save();ctx.translate(...pt);ctx.rotate(a*11+p*5);ctx.scale(dim,dim*(.33+.58*Math.abs(Math.sin(a*14+p))));
      ctx.globalAlpha=Math.min(1,a*9,(1-a)*9)*.96;
      poly([[-.57,-.03],[-.36,-.36],[.09,-.45],[.49,-.20],[.37,.09],[.50,.17],[.20,.37],[-.26,.29]],p>.5?'#edb9c4':'#d59cb4');ctx.restore();
    }
    if(night)for(const [x,y,z,p] of sparks){
      const pt=project(x+.17*Math.sin(t*.47+p),y+.15*Math.cos(t*.57+p),z+.13*Math.sin(t*.5+p));if(!pt)continue;
      const alpha=.1+.87*((Math.cos(t*.88+p*2)+1)/2)**2;
      ctx.fillStyle='#ffd791';ctx.globalAlpha=alpha*.18;ctx.beginPath();ctx.arc(pt[0],pt[1],.054*unit,0,6.29);ctx.fill();
      ctx.globalAlpha=alpha;ctx.fillRect(pt[0]-.013*unit,pt[1]-.013*unit,.030*unit,.030*unit);
    }
    ctx.globalAlpha=1;
  }
  const now=()=>motion.matches?0:performance.now()/1000;
  function animate(){clearInterval(timer);paint(now());if(!motion.matches&&!document.hidden)timer=setInterval(()=>paint(now()),1000/24)}
  motion.addEventListener('change',animate);document.addEventListener('visibilitychange',animate);animate();
  return (w,h,data,width,height,isNight)=>{
    if(overlay.width!==w||overlay.height!==h){overlay.width=w;overlay.height=h}
    depth=data;dw=width;dh=height;night=isNight;paint(now());
  };
}
