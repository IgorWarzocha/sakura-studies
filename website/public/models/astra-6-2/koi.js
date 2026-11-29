import * as THREE from './vendor/three.module.min.js';

// Cross-sections form a rounded back, narrow wrist and forked caudal fin.
// Project this small moving mesh separately from the much larger sculpture.
function carp(pattern){
  const rings=[[-.32,.023,.018],[-.26,.043,.026],[-.19,.066,.042],[-.12,.088,.058],[-.05,.105,.071],[.02,.117,.082],[.09,.123,.085],[.16,.113,.078],[.22,.097,.059],[.27,.071,.045],[.31,.045,.03],[.33,.023,.019]];
  const verts=[],faces=[],sides=10;
  function face(indices,col,shade=1){
    const c=new THREE.Color(col);
    faces.push({indices,day:c.clone().multiplyScalar(shade).getStyle(),night:c.lerp(new THREE.Color('#76998f'),.14).multiplyScalar(shade*.90).getStyle()});
  }
  for(const [x,r,h] of rings)for(let k=0;k<sides;k++){
    const a=k/sides*Math.PI*2;verts.push([x,Math.cos(a)*h,r*Math.sin(a)]);
  }
  for(let j=0;j<rings.length-1;j++)for(let k=0;k<sides;k++){
    const n=(k+1)%sides,ids=[j*sides+k,(j+1)*sides+k,(j+1)*sides+n,j*sides+n];
    const x=(rings[j][0]+rings[j+1][0])*.5,a=(k+.5)/sides*Math.PI*2,z=Math.sin(a)*rings[j][1];
    const mark=((x-.197)/.064)**2+((z+.019)/.096)**2<1.03
      ||((x+.042+pattern*.012)/.065)**2+((z-.042)/.103)**2<1.1
      ||((x+.185)/.045)**2+((z+.028)/.061)**2<1;
    let color=mark&&Math.cos(a)>-.54?'#df7845':'#efe5c8';
    if(pattern===1&&((x+.119)/.053)**2+((z+.049)/.087)**2<1)color='#545955';
    face(ids,color,.81+.18*Math.cos(a)+.035*Math.sin(a));
  }
  face(Array.from({length:sides},(_,k)=>(rings.length-1)*sides+k),'#d6c8aa');
  function fin(points,col){const n=verts.length;verts.push(...points);face(points.map((_,i)=>n+i),col)}
  for(const s of [-1,1]){
    fin([[.105,.013,s*.092],[.081,.003,s*.144],[-.037,-.009,s*.205],[-.082,-.013,s*.182],[-.028,.001,s*.109]],'#c5c3a5');
    fin([[-.14,.005,s*.067],[-.18,-.012,s*.127],[-.223,-.014,s*.103],[-.21,-.005,s*.054]],'#c9c3a7');
    fin([[-.29,.014,0],[-.35,.017,s*.036],[-.485,.012,s*.122],[-.46,.002,s*.057],[-.384,-.007,0]],pattern===2?'#d99465':'#d9cfb1');
    fin([[.265,.038,s*.060],[.246,.046,s*.069],[.23,.043,s*.073],[.244,.029,s*.082],[.258,.028,s*.073]],'#485752');
  }
  fin([[-.153,.055,0],[-.12,.093,0],[.035,.109,0],[.085,.087,0]],'#c8ac89');
  return {verts,faces};
}
const templates=[0,1,2].map(carp);
export function swim(ctx,project,mask,night,cx,cz,rx,rz,rate,phase,s,t,pattern){
  const a=t*rate+phase,x=cx+Math.cos(a)*rx,z=cz+Math.sin(a)*rz,level=.121;
  const pt=project(x,level,z,false),angle=Math.atan2(Math.cos(a)*rz,-Math.sin(a)*rx);
  const vx=Math.cos(angle)*s*Math.sign(rate),vz=Math.sin(angle)*s*Math.sign(rate);
  const front=project(x+vx,level,z+vz,false),side=project(x-vz,level,z+vx,false),up=project(x,level+s,z,false);
  const basis=[front,up,side].map(p=>p.map((v,i)=>v-pt[i]));
  const shape=templates[pattern],verts=shape.verts.map(([xx,yy,zz])=>{
    const wag=Math.max(0,.15-xx)**2*.32*Math.sin(t*3.36+xx*9+phase);zz+=wag;
    return pt.map((n,i)=>n+xx*basis[0][i]+yy*basis[1][i]+zz*basis[2][i]);
  });
  const bounds=verts.reduce((b,[x,y])=>[Math.min(b[0],x),Math.min(b[1],y),Math.max(b[2],x),Math.max(b[3],y)],[Infinity,Infinity,-Infinity,-Infinity]);
  ctx.save();if(!mask(pt,bounds)){ctx.restore();return}
  ctx.globalAlpha=.96;ctx.lineJoin='round';ctx.lineWidth=.38;
  const sorted=shape.faces.map(f=>[f,f.indices.reduce((n,i)=>n+verts[i][2],0)/f.indices.length]).sort((a,b)=>b[1]-a[1]);
  for(const [f] of sorted){
    ctx.beginPath();
    f.indices.forEach((i,n)=>{const [x,y]=verts[i];if(n===0)ctx.moveTo(x,y);else ctx.lineTo(x,y)});
    ctx.closePath();ctx.fillStyle=ctx.strokeStyle=night?f.night:f.day;ctx.fill();ctx.stroke();
  }
  ctx.restore();
}
