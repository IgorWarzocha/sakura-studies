import * as T from '../vendor/three.module.min.js';
import {floor,passable,places,limits,clamp,trailDistance} from './valley.js';

const step=.8,NX=Math.ceil((limits.east-limits.west)/step)+1,NZ=Math.ceil((limits.south-limits.north)/step)+1;
const coords=i=>[limits.west+i%NX*step,limits.north+Math.floor(i/NX)*step];
function clearLine(x,z,xx,zz){
  const n=Math.ceil(Math.hypot(xx-x,zz-z)/.075);for(let i=1;i<=n;i++)if(!passable(x+(xx-x)*i/n,z+(zz-z)*i/n))return false;
  return true;
}
export function planWalks(){
  const grid=new Uint8Array(NX*NZ),cost=new Float32Array(grid.length);
  for(let i=0;i<grid.length;i++){const [x,z]=coords(i);grid[i]=Number(passable(x,z));cost[i]=trailDistance(x,z)<1.6?1:1.16}
  const nearest=(x,z)=>{
    const ix=Math.round((x-limits.west)/step),iz=Math.round((z-limits.north)/step);
    let found=-1,dist=Infinity;
    for(let a=-2;a<=2;a++)for(let b=-2;b<=2;b++){const id=(iz+b)*NX+ix+a;if(!grid[id])continue;const [xx,zz]=coords(id),d=Math.hypot(xx-x,zz-z);
      if(d<dist&&clearLine(x,z,xx,zz)){dist=d;found=id}}
    return found;
  };
  return (x,z,xx,zz)=>{
    if(!passable(xx,zz))return [];
    if(clearLine(x,z,xx,zz))return [[xx,zz]];
    const start=nearest(x,z),end=nearest(xx,zz);if(start<0||end<0)return [];
    const open=new Set([start]),closed=new Set(),parent=new Int32Array(grid.length).fill(-1),score=new Float32Array(grid.length).fill(Infinity),f=new Float32Array(grid.length).fill(Infinity);score[start]=f[start]=0;
    while(open.size){
      let node=-1,low=Infinity;for(const i of open)if(f[i]<low){low=f[i];node=i}
      if(node===end){
        const route=[[xx,zz]];for(let j=end;j!==start;j=parent[j])route.push(coords(j));route.reverse();
        const clean=[];let a=x,b=z;
        for(let i=0;i<route.length;){let j=i;while(j+1<route.length&&clearLine(a,b,...route[j+1]))j++;clean.push(route[j]);[a,b]=route[j];i=j+1}
        return clean;
      }
      open.delete(node);closed.add(node);
      for(const d of [-NX,NX,-1,1,-NX-1,-NX+1,NX-1,NX+1]){
        const next=node+d;if(!grid[next]||closed.has(next))continue;
        const diagonal=Math.abs(d)!==1&&Math.abs(d)!==NX;
        if(diagonal&&(!grid[node+(d>0?NX:-NX)]||!grid[node+d-(d>0?NX:-NX)]))continue;
        const [nx,nz]=coords(node),[px,pz]=coords(next);
        // Two open cells can be on opposite sides of a narrow bridge rail.
        if(!clearLine(nx,nz,px,pz))continue;
        const g=score[node]+(diagonal?1.414:1)*cost[next];if(g>=score[next])continue;
        score[next]=g;f[next]=g+Math.hypot(px-xx,pz-zz)/step;parent[next]=node;open.add(next);
      }
    }
    return [];
  };
}
export function walking(camera,canvas,notify){
  const keys=new Set(),stick={x:0,y:0},pointer=new T.Vector2(),ray=new T.Raycaster(),v=new T.Vector3();
  const player={x:0,z:0,yaw:0,pitch:0};let dirty=true,path=[],destination=null,paused=false,drag=null;
  const plan=planWalks();
  function orient(){camera.position.set(player.x,floor(player.x,player.z)+1.68,player.z);camera.rotation.order='YXZ';camera.rotation.set(player.pitch,-player.yaw,0,'YXZ');camera.updateMatrixWorld();dirty=true}
  function visit(p){
    path=[];destination=null;player.x=p.x;player.z=p.z;
    const [a,b,c]=p.look;
    player.yaw=Math.atan2(a-p.x,p.z-c);player.pitch=Math.atan2(b-(floor(p.x,p.z)+1.68),Math.hypot(a-p.x,c-p.z));orient();
  }
  visit(places[0]);
  function target(clientX,clientY){
    const r=canvas.getBoundingClientRect();pointer.set((clientX-r.left)/r.width*2-1,1-(clientY-r.top)/r.height*2);ray.setFromCamera(pointer,camera);
    for(let t=.30;t<83;t+=.21){
      ray.ray.at(t,v);if(v.y>Math.max(0,floor(v.x,v.z))+.06)continue;
      const route=plan(player.x,player.z,v.x,v.z);
      if(!route.length){notify('Choose open ground or the bridge');return}
      path=route;destination=route.at(-1);return;
    }
  }
  function clear(){keys.clear();stick.x=stick.y=0;drag=null}
  const motionKeys=['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright','shift'];
  window.addEventListener('keydown',e=>{
    const k=e.key.toLowerCase();
    if(paused||e.altKey||e.ctrlKey||e.metaKey||!motionKeys.includes(k))return;
    e.preventDefault();keys.add(k);path=[];destination=null;
  });
  window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));window.addEventListener('blur',clear);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)clear()});
  canvas.onpointerdown=e=>{
    if(paused||drag||e.button!==0)return;canvas.focus({preventScroll:true});canvas.setPointerCapture(e.pointerId);
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,moved:false};
  };
  canvas.onpointermove=e=>{
    if(paused||drag?.id!==e.pointerId)return;
    if(Math.hypot(e.clientX-drag.startX,e.clientY-drag.startY)>4)drag.moved=true;
    if(drag.moved){player.yaw-=(e.clientX-drag.x)*.0040;player.pitch=clamp(player.pitch-(e.clientY-drag.y)*.0033,-1.18,1.15);orient()}
    drag.x=e.clientX;drag.y=e.clientY;
  };
  canvas.onpointerup=e=>{if(drag?.id!==e.pointerId)return;const tap=!drag.moved;drag=null;if(tap&&!paused)target(e.clientX,e.clientY)};
  canvas.onlostpointercapture=()=>{drag=null};
  function advance(dx,dz){
    let moved=false;
    if(passable(player.x+dx,player.z)){player.x+=dx;moved=Math.abs(dx)>1e-7}
    if(passable(player.x,player.z+dz)){player.z+=dz;moved=moved||Math.abs(dz)>1e-7}
    return moved;
  }
  function update(dt){
    if(!paused){
      const turn=Number(keys.has('arrowright'))-Number(keys.has('arrowleft'));
      const dz=Number(keys.has('w')||keys.has('arrowup'))-Number(keys.has('s')||keys.has('arrowdown'))-stick.y,dx=Number(keys.has('d'))-Number(keys.has('a'))+stick.x;
      let moved=false;if(turn){player.yaw+=turn*dt*1.53;dirty=true}
      if(dx||dz){
        path=[];destination=null;const n=Math.max(1,Math.hypot(dx,dz)),sp=dt*(keys.has('shift')?6.1:3.05)/n,cs=Math.cos(player.yaw),sn=Math.sin(player.yaw);
        moved=advance((dx*cs+dz*sn)*sp,(dx*sn-dz*cs)*sp);
      }else if(path.length){
        const [xx,zz]=path[0],a=xx-player.x,b=zz-player.z,d=Math.hypot(a,b),step=Math.min(dt*3.2,d);
        moved=d>.001&&advance(a/d*step,b/d*step);
        if(d<.12){path.shift();if(!path.length)destination=null}
        else if(!moved){path=[];destination=null}
      }
      if(moved||turn)orient();
    }
    const changed=dirty;dirty=false;return changed;
  }
  return {player,stick,visit,update,get destination(){return destination},pause(on){paused=on;clear();path=[];destination=null},invalidate(){dirty=true}};
}
