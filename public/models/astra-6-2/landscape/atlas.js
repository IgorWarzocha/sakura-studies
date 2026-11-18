import {ground,bank,trails,places,nearestPlace} from './valley.js';
import {trees} from './grove.js';

const bounds=[-40,42,-43,40];
function fieldMap(){
  const c=document.createElement('canvas');c.width=c.height=640;
  const ctx=c.getContext('2d'),pix=ctx.createImageData(640,640),[l,r,n,s]=bounds;
  const pt=(x,z)=>[(x-l)/(r-l)*640,(z-n)/(s-n)*640];
  for(let j=0;j<640;j++)for(let i=0;i<640;i++){
    const x=l+(r-l)*i/640,z=n+(s-n)*j/640,y=ground(x,z);
    const contour=Math.abs(y/.88-Math.round(y/.88)),relief=Math.min(1,Math.max(0,y/8));
    let col=[223-relief*42,224-relief*40,198-relief*44];
    if(contour<.025&&y>1.65)col=col.map(v=>v-16);
    if(bank(x,z)<0)col=[137,183,176];
    const k=(j*640+i)*4;for(let d=0;d<3;d++)pix.data[k+d]=col[d];pix.data[k+3]=255;
  }
  ctx.putImageData(pix,0,0);ctx.lineJoin='round';ctx.lineCap='round';
  for(const [col,w] of [['#b8ac88',5],['#f7ead0',3]]){
    ctx.strokeStyle=col;ctx.lineWidth=w;for(const path of trails){
      ctx.beginPath();path.forEach(([x,z],j)=>{const a=pt(x,z);if(j)ctx.lineTo(...a);else ctx.moveTo(...a)});ctx.stroke();
    }
  }
  ctx.fillStyle='#c48d95';for(const [x,z,s] of trees){const [a,b]=pt(x,z);ctx.beginPath();ctx.arc(a,b,3.3*s,0,6.29);ctx.fill()}
  ctx.fillStyle='#8f654e';const [x,y]=pt(18.5,-21.8);ctx.fillRect(x-17,y-10,34,20);
  return c;
}
export function atlas(walk){
  const map=fieldMap(),mini=document.querySelector('#mini'),chart=document.querySelector('#chart'),dlg=document.querySelector('#atlas'),help=document.querySelector('#guide');
  const ticks=document.querySelector('#ticks'),marks=['N','NE','E','SE','S','SW','W','NW'];
  const nodes=Array.from({length:11},()=>ticks.appendChild(document.createElement('span')));
  for(const [i,p] of places.entries()){
    const button=document.createElement('button');button.innerHTML='<b>0'+(i+1)+'</b><span>'+p.name+'</span><svg><use href="#arrow"/></svg>';
    button.onclick=()=>{walk.visit(p);dlg.close();update(true)};document.querySelector('#destinations').append(button);
  }
  function paint(canvas,compact){
    const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height,p=walk.player;
    const xmin=compact?p.x-18:-30,xmax=compact?p.x+18:30,zmin=compact?p.z-18:-32,zmax=compact?p.z+18:23;
    const point=(x,z)=>[(x-xmin)/(xmax-xmin)*w,(z-zmin)/(zmax-zmin)*h];
    const [l,r,n,s]=bounds;const [a,b]=point(l,n),[d,e]=point(r,s);
    ctx.fillStyle='#d1d9bf';ctx.fillRect(0,0,w,h);ctx.drawImage(map,a,b,d-a,e-b);
    if(!compact){for(const [i,p] of places.entries()){
      const [x,y]=point(p.x,p.z);ctx.fillStyle='#fbf4dd';ctx.strokeStyle='#966e56';ctx.lineWidth=2.5;ctx.beginPath();ctx.arc(x,y,13,0,6.29);ctx.fill();ctx.stroke();ctx.font='bold 13px monospace';ctx.textAlign='center';ctx.fillStyle='#8d4936';ctx.fillText(String(i+1),x,y+4.5);
    }}
    const [px,py]=point(p.x,p.z);ctx.save();ctx.translate(px,py);ctx.rotate(p.yaw);const k=compact?1.05:1;
    ctx.fillStyle='#87463522';ctx.beginPath();ctx.moveTo(0,0);ctx.arc(0,0,41*k,-Math.PI*.67,-Math.PI*.33);ctx.closePath();ctx.fill();
    ctx.fillStyle='#a15139';ctx.strokeStyle='#fffae9';ctx.lineWidth=2.2;ctx.beginPath();ctx.moveTo(0,-11*k);ctx.lineTo(7*k,8*k);ctx.lineTo(0,4*k);ctx.lineTo(-7*k,8*k);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore();
  }
  let last='';
  function update(force=false){
    const p=walk.player,deg=((p.yaw*180/Math.PI)%360+360)%360,key=[p.x.toFixed(1),p.z.toFixed(1),deg.toFixed(1)].join('|');if(!force&&key===last)return;last=key;
    const base=Math.round(deg/15);nodes.forEach((node,i)=>{const k=base+i-5,angle=(k*15+360)%360;node.textContent=k%3===0?marks[Math.round(angle/45)%8]:'·';node.style.left=(106+(k*15-deg)*1.8)+'px'});
    const near=nearestPlace(p.x,p.z);document.querySelector('#place').textContent=near.name;
    document.querySelector('#bearing').value=marks[Math.round(deg/45)%8];paint(mini,true);if(dlg.open)paint(chart,false);
  }
  function open(d){if(d.open)return;walk.pause(true);d.showModal();update(true)}
  document.querySelectorAll('[data-open-map]').forEach(b=>b.onclick=()=>open(dlg));document.querySelector('#help').onclick=()=>open(help);
  for(const d of [dlg,help]){
    d.querySelector('.dismiss').onclick=()=>d.close();d.addEventListener('close',()=>walk.pause(false));
    d.addEventListener('click',e=>{if(e.target!==d)return;const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close()});
  }
  chart.onclick=e=>{
    const r=chart.getBoundingClientRect(),x=(e.clientX-r.left)/r.width*60-30,z=(e.clientY-r.top)/r.height*55-32;
    const p=places.find(p=>Math.hypot(p.x-x,p.z-z)<2.15);if(p){walk.visit(p);dlg.close();update(true)}
  };
  addEventListener('keydown',e=>{if(e.key.toLowerCase()==='m'&&!e.ctrlKey&&!e.metaKey&&!help.open){e.preventDefault();if(dlg.open)dlg.close();else open(dlg)}});
  update(true);return update;
}
