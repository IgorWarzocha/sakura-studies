import * as THREE from './vendor/three.module.min.js';
import {random,range,pick} from './voxels.js';
import {soil} from './terrain.js';

const twig=['#684443','#6f4945','#78524b','#533e3b'];
const pink=['#af577b','#c76d8b','#d981a0','#e68ea9','#efa1b4','#f5b4c1','#ffc8d0','#ffd6d8','#ffe2df','#fff0e5'];
const clamp=(n,a,b)=>Math.max(a,Math.min(n,b));
export function growSakura({box,beam}){
  // The bole and all primary limbs share one voxel field. Their forks fuse
  // and taper; the bark grain follows the closest branch, even at the roots.
  const vox=.107,wood=new Map();
  const key=(i,j,k)=>((i+70)*120+(j+8))*102+k+50;
  function limb(nodes){
    const curve=new THREE.CatmullRomCurve3(nodes.map(([x,y,z])=>new THREE.Vector3(x,y,z)));
    const loops=Math.ceil(curve.getLength()/.06);
    for(let l=0;l<=loops;l++){
      const t=l/loops,p=curve.getPoint(t),at=t*(nodes.length-1),n=Math.min(nodes.length-2,Math.floor(at));
      const r=THREE.MathUtils.lerp(nodes[n][3],nodes[n+1][3],at-n),steps=Math.ceil(r/vox)+1;
      const ii=Math.round(p.x/vox),jj=Math.round(p.y/vox),kk=Math.round(p.z/vox);
      for(let i=ii-steps;i<=ii+steps;i++)for(let j=jj-steps;j<=jj+steps;j++)for(let k=kk-steps;k<=kk+steps;k++){
        const dx=i*vox-p.x,dy=j*vox-p.y,dz=k*vox-p.z;
        const angle=Math.atan2(dz,dx);
        const d=(dx*dx+dy*dy+dz*dz)/(r*r*(1+.095*Math.sin(angle*5+p.y*.9)));
        if(d>1)continue;const id=key(i,j,k),old=wood.get(id);
        if(!old||d<old.d)wood.set(id,{i,j,k,d,angle,r});
      }
    }
  }
  const rx=-1.85,rz=-.54,foot=soil(rx,rz),fork=[-1.75,2.22,-.29,.42],crown=[-2.22,4.26,-.77,.25];
  limb([[rx,foot,rz,.64],[-2.1,1.37,-.44,.53],fork,[-1.37,2.89,-.34,.37],[-1.72,3.68,-.65,.32],crown,[-1.84,5.11,-1.02,.20],[-1.35,5.99,-1.36,.095],[-1.57,6.56,-1.41,.04]]);
  for(let i=0;i<9;i++){
    const a=i*2.398,r=range(.95,1.64),x=rx+Math.cos(a)*r,z=rz+Math.sin(a)*r;
    limb([[rx,foot+.32,rz,.39],[rx+Math.cos(a)*.43,foot+.13,rz+Math.sin(a)*.47,.26],[(x+rx)*.5,soil((x+rx)*.5,(z+rz)*.5)+.035,(z+rz)*.5,.16],[x,soil(x,z)-.015,z,.041]]);
  }
  // Each arm carries an uneven spray rather than its own spherical crown.
  const sprays=[
    {arm:[fork,[-2.56,2.68,.01,.32],[-3.63,2.89,.18,.21],[-4.41,3.57,.15,.13],[-4.69,3.75,.35,.06]],r:1.16,h:.48,depth:.97,fall:1.06},
    {arm:[[-3.56,2.86,.18,.19],[-3.75,3.32,.89,.13],[-3.64,3.75,1.56,.055]],r:.99,h:.51,depth:.83,fall:.82},
    {arm:[[-1.62,3.5,-.52,.27],[-2.88,3.86,-.72,.22],[-3.4,4.51,-1.06,.17],[-4.12,4.69,-1.36,.06]],r:1.49,h:.63,depth:1.09,fall:.86},
    {arm:[crown,[-2.56,4.94,-.47,.2],[-2.98,5.51,-.38,.075]],r:1.43,h:.65,depth:1.02,fall:1.03},
    {arm:[[-1.93,5.01,-.97,.19],[-2.34,5.98,-.92,.093],[-2.21,6.23,-1.10,.055]],r:1.18,h:.56,depth:1.05,fall:.68},
    {arm:[[-1.35,5.98,-1.36,.1],[-.89,6.48,-1.75,.065],[-.63,6.59,-1.72,.041]],r:1.39,h:.57,depth:.98,fall:.79},
    {arm:[crown,[-1.05,4.67,-1.26,.20],[-.06,5.25,-1.89,.125],[.76,5.45,-2.03,.06]],r:1.4,h:.59,depth:1.02,fall:1.04},
    {arm:[[-1.54,2.6,-.35,.35],[-.63,2.9,-.09,.28],[.27,3.22,-.26,.21],[1.08,3.24,-.54,.15],[1.83,3.93,-.74,.083],[2.28,4.03,-.7,.044]],r:1.13,h:.46,depth:.86,fall:1.19},
    {arm:[[.26,3.22,-.26,.17],[.67,3.55,.38,.11],[1.07,3.67,.77,.062]],r:.97,h:.42,depth:.7,fall:.7},
    {arm:[[-1.7,3.65,-.63,.23],[-1.43,4.22,.05,.16],[-.97,4.43,.56,.07]],r:1.02,h:.40,depth:.84,fall:.79},
    {arm:[[-.58,2.91,-.11,.22],[.14,3.52,-1.28,.13],[.55,3.88,-1.96,.065]],r:1.24,h:.55,depth:.91,fall:.68}
  ];
  for(const {arm} of sprays)limb(arm);
  for(const {i,j,k,angle,r} of wood.values()){
    if([[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]].every(([a,b,c])=>wood.has(key(i+a,j+b,k+c))))continue;
    const v=Math.sin(angle*9+j*.12)+.56*Math.cos(i*.8+k*.62)+range(-.35,.35);
    const c=['#48333b','#563c3e','#63403e','#724c45','#80574c'][clamp(Math.round(2+v*1.18),0,4)];
    box(i*vox,j*vox,k*vox,vox+.001,vox+.001,vox+.001,c);
    if(r>.22&&random()<.075)box(i*vox,j*vox+.018,k*vox,.111,.016,.112,pick(['#977565','#674b43','#a0806e']));
  }

  function blossom(x,y,z,s){
    const c=pick(['#ffd7df','#ffe2dd','#ffccd4','#f8bece']);
    box(x,y+.016,z,s,.032,s*.34,c);box(x,y+.024,z,s*.34,.029,s,c);
    box(x,y+.044,z,s*.18,.022,s*.18,'#edbd83');
  }
  for(const {arm,r,h,depth,fall} of sprays){
    const [cx,cy,cz]=arm.at(-1),phase=range(0,6.28),lobes=[[0,.08,0,.67,1.19,.63]];
    for(let n=0;n<12;n++){
      const a=phase+n*2.399,rr=n<7?range(.62,1.10):range(.26,.67);
      lobes.push([r*Math.cos(a)*rr,h*(.61-.73*rr+range(-.46,.35)),depth*Math.sin(a)*rr,r*range(.28,.54),h*range(.68,1.05),depth*range(.34,.54)]);
    }
    lobes[0][3]*=r;lobes[0][4]*=h;lobes[0][5]*=depth;
    const step=.117;
    for(let i=-Math.ceil(r*1.55/step);i<=r*1.55/step;i++)for(let j=-Math.ceil(h*1.6/step);j<=h*1.6/step;j++)for(let k=-Math.ceil(depth*1.55/step);k<=depth*1.55/step;k++){
      const x=i*step,y=j*step+step*.24*Math.sin(.89*i+k*.63),z=k*step;
      const d=Math.min(...lobes.map(([a,b,c,u,v,w])=>((x-a)/u)**2+((y-b)/v)**2+((z-c)/w)**2));
      const noise=.24*Math.sin(i*.88+k*.58)+.22*Math.cos(j*1.52-k*.43+phase)+range(-.24,.24);
      if(d>1+noise||d<.42)continue;
      const tint=clamp(Math.round(4.8+y/h*2.57+1.46*Math.sin(i*.43-k*.56+phase)+range(-1.14,1.14)),0,9);
      const xx=cx+x+range(-.022,.022),yy=cy+y,zz=cz+z+range(-.019,.019);
      box(xx,yy,zz,step*range(1.04,1.78),step*range(.88,1.54),step*range(1.10,1.66),pink[tint]);
      if(d>.72&&random()<.38){
        const tx=xx+.056,ty=yy+.052,tz=zz+.045;
        box(tx,ty,tz,range(.068,.108),range(.041,.077),range(.071,.121),pink[Math.min(9,tint+1)]);
        if(random()<.28)blossom(tx,ty+.036,tz,range(.078,.112));
      }
    }
    // Trailing racemes taper to individual buds on slender curved wood.
    for(let n=0;n<17;n++){
      const a=phase+n*2.399,dx=Math.cos(a),dz=Math.sin(a),dist=range(.71,.96);
      const x=cx+dx*r*dist,z=cz+dz*depth*dist,start=cy-h*range(.03,.29),length=fall*range(.35,1.3);
      const bend=range(.15,.42),count=Math.ceil(length/.104);
      const pt=t=>[x+dx*bend*Math.sin(t*2.3)+.067*t,start-length*t,z+dz*bend*t+.11*Math.sin(t*3+phase)];
      beam([cx,cy-.08,cz],pt(.06),.056,.054,pick(twig));beam(pt(0),pt(.48),.038,.034,pick(twig));beam(pt(.48),pt(.95),.022,.019,pick(twig));
      for(let k=0;k<count;k++){
        const t=k/count,[xx,yy,zz]=pt(t),width=(1-t*.68)*range(.10,.20),c=pick(pink.slice(3,9));
        box(xx+range(-.04,.04),yy,zz,width,.083,width*.82,c);
        if(random()<.78)box(xx+width*.43,yy+.031,zz+.055,width*.68,.063,width*.64,pick(pink.slice(5)));
        if(random()<.17)box(xx-.044,yy+.01,zz-.045,.075,.039,.058,pick(['#c5bd85','#b1ac76','#d6be94']));
      }
    }
  }
}
