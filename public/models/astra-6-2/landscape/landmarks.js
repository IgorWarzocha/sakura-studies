import * as T from '../vendor/three.module.min.js';
import {range,pick} from '../voxels.js';
import {ground,bridgeX,bridgeY,span,solid} from './valley.js';

function frame(batch,x,y,z,a=0){
  const co=Math.cos(a),si=Math.sin(a),pt=([u,v,w])=>[x+co*u+si*w,y+v,z-si*u+co*w];
  return {box:(u,v,w,dx,dy,dz,c,yaw=0,roll=0,pitch=0)=>batch.box(...pt([u,v,w]),dx,dy,dz,c,yaw+a,roll,pitch),beam:(p,q,w,d,c)=>batch.beam(pt(p),pt(q),w,d,c),pt};
}
const red='#ab4634',lacquer='#bd543b',cap='#363d39',gold='#c49a60',stone='#949a88';
export function stoneLantern(batch,x,z,k=1){
  const y=ground(x,z),{box}=frame(batch,x,y,z);
  const pad=(v,w,h,c)=>{box(0,v*k,0,w*k,h*k,w*.72*k,c);box(0,v*k,0,w*.72*k,h*k,w*k,c)};
  pad(.10,.76,.2,stone);pad(.25,.54,.12,'#a7aa92');pad(.35,.4,.1,'#778779');box(0,.65*k,0,.29*k,.54*k,.29*k,'#929d87');pad(.95,.44,.11,'#85927d');pad(1.06,.60,.12,'#abae94');
  box(0,1.33*k,0,.39*k,.42*k,.39*k,'#ffe2a6');
  for(const s of [-1,1])for(const t of [-1,1])box(s*.22*k,1.33*k,t*.22*k,.095*k,.46*k,.095*k,'#6d7d72');
  for(const s of [-1,1]){box(0,1.33*k,s*.22*k,.036*k,.4*k,.032*k,'#818b7b');box(0,1.31*k,s*.224*k,.42*k,.04*k,.03*k,'#798778')}
  for(const [i,w] of [.91,.78,.62,.49,.32,.19].entries())pad(1.60+i*.066,w,.087,i<1?'#748578':'#a2a68e');
  pad(2.03,.22,.14,stone);pad(2.14,.115,.09,'#8d9b87');solid(x,z,.38*k);
}
function makeBridge(b){
  for(let i=-23;i<=23;i++){
    const t=i/23,x=bridgeX+t*span,y=bridgeY(x),angle=Math.atan(-2*1.12*t/span);
    b.box(x,y,0,.308,.20,2.84,pick(['#ae7151','#b57d58','#b77f58','#b27852']),0,angle);
    for(const z of [-1.12,1.12])b.box(x,y+.105,z,.048,.019,.05,'#665d4e');
  }
  for(const side of [-1,1]){
    const z=side*1.32;
    for(let i=-8;i<=8;i++){
      const t=i/8,x=bridgeX+t*span,y=bridgeY(x),wide=i%2===0?.163:.107;
      b.box(x,y+.38,z,wide,1.28,wide,red);
      if(i%2===0){b.box(x,y+1.02,z,.22,.09,.22,cap);b.box(x,y+1.115,z,.146,.131,.14,gold);b.box(x,y+1.21,z,.069,.065,.071,'#cdb17a')}
      if(i<8){const nx=x+span/8,ny=bridgeY(nx);
        for(const [dy,w,d,c] of [[-.24,.23,.24,'#803e30'],[.31,.085,.083,red],[.62,.063,.066,lacquer],[.92,.148,.154,lacquer],[.998,.043,.149,'#db8156']])b.beam([x,y+dy,z],[nx,ny+dy,z],w,d,c);
      }
    }
    for(const t of [-.72,0,.72]){
      const x=bridgeX+t*span,y=bridgeY(x),bottom=ground(x,z)-.2;b.box(x,(y+bottom)/2,z,.27,y-bottom,.28,'#775241');
      b.box(x,Math.max(.08,bottom+.25),z,.51,.45,.50,'#929784');
    }
  }
}
function plaque(scene,text,x,y,z,w,h,yaw=0){
  const canvas=document.createElement('canvas');canvas.width=128;canvas.height=256;
  const ctx=canvas.getContext('2d');ctx.fillStyle='#354441';ctx.fillRect(0,0,128,256);
  ctx.strokeStyle='#b99a6b';ctx.lineWidth=7;ctx.strokeRect(6,6,116,244);ctx.lineWidth=2;ctx.strokeRect(13,13,102,230);
  ctx.fillStyle='#edd9a6';ctx.font='bold 47px "Noto Serif CJK JP",serif';ctx.textAlign='center';ctx.textBaseline='middle';
  [...text].forEach((ch,i)=>ctx.fillText(ch,64,43+i*55));
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
  const mesh=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshLambertMaterial({map}));mesh.position.set(x,y,z);mesh.rotation.y=yaw;scene.add(mesh);
}
function torii(batch,scene,x,z,k=1,a=0){
  const y=ground(x,z),{box,beam,pt}=frame(batch,x,y,z,a);
  for(const s of [-1,1]){
    const px=s*2.05*k;
    box(px,.12*k,0,.86*k,.30*k,.87*k,stone);beam([px,.15*k,0],[s*1.88*k,4.45*k,0],.44*k,.45*k,red);
    box(px,.49*k,0,.493*k,.79*k,.49*k,cap);const pos=pt([px,0,0]);solid(pos[0],pos[2],.29*k);
  }
  box(0,3.46*k,0,5.14*k,.256*k,.30*k,lacquer);box(0,3.86*k,0,.32*k,.69*k,.30*k,red);
  for(let i=-9;i<=9;i++){
    const t=i/9,rise=.26*Math.abs(t)**3.5,ang=.3*t**3;
    box(t*2.92*k,(4.31+rise)*k,0,.339*k,.33*k,.59*k,lacquer,0,ang);
    box(t*2.92*k,(4.54+rise)*k,0,.348*k,.16*k,.75*k,cap,0,ang);
  }
  const rp=t=>[t*2.0*k,(2.96+.32*t*t)*k,.235*k];
  for(let i=-16;i<16;i++)beam(rp(i/16),rp((i+1)/16),.076*k,.08*k,i%2?'#b3a06b':'#c7b27c');
  for(const t of [-.78,-.48,-.17,.18,.49,.78]){const [u,v,w]=rp(t);for(let n=0;n<3;n++)box(u+(n===1?.074*k:0),v-(.06+n*.111)*k,w,.127*k,.14*k,.026*k,'#f5ecd6',0,-.16)}
  plaque(scene,'桜谷神社',...pt([0,3.88*k,.22*k]),.51*k,.76*k,a);
}
function hall(b,scene){
  const x=18.5,z=-21.8,y=ground(x,z),{box,beam}=frame(b,x,y,z);
  box(0,-.42,0,7.9,1.45,5.0,'#808778');box(0,.34,0,8.1,.14,5.22,'#a5aa94');
  box(0,.71,0,7.27,.64,4.38,'#70513b');box(0,1.04,.10,7.68,.20,4.85,'#a07a51');
  for(let i=-12;i<=12;i++)box(i*.3,1.163,1.94,.285,.052,1.17,pick(['#a07c57','#ae865f','#a38059']));
  box(0,2.45,-.38,6.68,2.58,3.62,'#b5986c');
  for(let i=-3;i<=3;i++){
    const xx=i*.875;box(xx,2.42,1.445,.78,2.25,.042,'#e9d6a4');
    for(let j=-1;j<=1;j++)box(xx+j*.239,2.43,1.478,.042,2.30,.049,'#89684c');
    for(let j=-4;j<=4;j++)box(xx,2.43+j*.245,1.492,.80,.039,.053,'#906c4d');
  }
  for(const s of [-1,1])for(const t of [-1,1])box(s*3.32,2.54,t*1.82-.35,.215,2.74,.217,'#85553c');
  for(const xx of [-3.50,-1.58,1.58,3.50]){
    box(xx,2.69,2.06,.23,3.04,.24,'#9e5e40');box(xx,1.27,2.06,.31,.21,.32,cap);
    for(const side of [-1,1])beam([xx,3.59,2.06],[xx+side*.45,4.04,2.06],.124,.15,'#9e6a48');
  }
  box(0,3.93,0,7.88,.34,5.13,'#876148');box(0,4.15,0,8.4,.16,5.48,'#785443');
  for(let i=-9;i<=9;i++)box(i*.45,4.14,.04,.13,.18,5.72,'#ab8156');
  // Tiled irimoya roof: broad lower hips, a narrower gable and capped ridge.
  for(let j=0;j<12;j++){
    const t=j/11,half=4.56-.79*t,depth=2.90*(1-t)+.14,h=4.17+.45*t+1.17*t*t;
    for(let i=-13;i<=13;i++)for(const s of [-1,1]){
      const u=i/13,up=.39*Math.abs(u)**4*(1-t);
      box(u*half,h+up,s*depth,half*.159,.16,.35,pick(['#4c625d','#586b62','#50665f','#596c62']),0,0,s*.32);
      if(i%2===0)box(u*half-.043,h+up+.084,s*depth,.12,.058,.36,'#64766b',0,0,s*.32);
      if(j===0)box(u*half,h+up-.105,s*depth,half*.161,.09,.37,'#977650');
    }
    for(const s of [-1,1])box(s*half,h+.05,0,.18,.21,depth*2.01,'#53635e');
    if(j<10)box(0,h-.19,0,half*1.82,.29,depth*1.82,'#8c7056');
  }
  box(0,6.02,0,7.92,.22,.33,'#52645e');
  for(const s of [-1,1]){box(s*3.9,6.09,0,.22,.31,.38,'#66756b');box(s*3.9,6.30,0,.18,.14,.26,'#b4985e')}
  for(let i=0;i<5;i++){
    const zz=2.66+i*.39,top=1.08-i*.22;box(0,top-.43,zz,2.98,.85,.47,i%2?stone:'#acac96');
    for(let j=-2;j<=2;j++)box(j*.59,top+.024,zz,.577,.045,.435,i%2?'#9fA18e':'#afb19c');
  }
  for(const side of [-1,1]){
    for(let i=0;i<12;i++){
      const xx=side*(3.9+Math.max(0,1-i*.18)),zz=-2.4+i*.46;
      box(xx,-.23,zz,.61,.58,.451,i%2?'#939982':'#a1a38c');box(xx,.103,zz,.70,.11,.47,'#aeb29b');
    }
    box(side*2.03,1.34,2.04,.48,.29,.46,'#947859');box(side*2.03,1.52,2.04,.56,.079,.52,'#b29872');
    for(let i=0;i<11;i++){
      const a=i*2.40,u=side*2.03+Math.sin(a)*.14,v=2.04+Math.cos(a)*.14;
      beam([u,1.57,v],[u+Math.sin(a)*.21,1.95+i%3*.07,v+Math.cos(a)*.16],.046,.048,'#71875e');
      box(u+Math.sin(a)*.18,1.9+i%3*.07,v+Math.cos(a)*.13,.104,.07,.14,i%2?'#829869':'#92a36c');
    }
  }
  box(0,1.49,2.01,1.37,.57,.66,'#8d5d43');box(0,1.79,2.01,1.48,.13,.75,'#604733');
  for(let i=-6;i<=6;i++)box(i*.104,1.88,2.01,.052,.052,.71,'#b58c65');
  box(0,3.11,2.05,.079,1.44,.08,'#bc9d66');box(0,2.37,2.05,.24,.23,.21,'#b19559');box(0,2.23,2.05,.32,.09,.29,'#967848');
  beam([0,2.2,2.05],[.06,1.9,2.19],.044,.045,'#c1a370');
  plaque(scene,'奉納',x,y+1.51,z+2.36,.26,.38);
  solid(x,z,4.9,3.15);
}
function bench(b,x,z,a){
  const {box}=frame(b,x,ground(x,z),z,a);
  for(const s of [-1,1])box(s*.84,.28,0,.17,.61,.52,'#675541');
  for(let i=-1;i<=1;i++)box(0,.61,i*.21,2.35,.105,.192,'#a07b55');
  solid(x,z,1.22,.38);
}
export function buildLandmarks(batch,scene){
  makeBridge(batch);hall(batch,scene);torii(batch,scene,14.86,-6.06,1.07,-.34);
  for(const [x,z,k] of [[-5.96,1.94,1.04],[10.35,-1.81,1.01],[15.6,-12.55,.92],[20.14,-14.78,1],[-15.9,-4.2,.84],[-10.55,12.65,.80]])stoneLantern(batch,x,z,k);
  bench(batch,-24.8,-15.9,-.85);bench(batch,-14.7,-10.3,.65);
  for(let i=0;i<10;i++){
    const x=-28+i*.75,z=-18.72,y=ground(x,z);batch.box(x,y+.48,z,.108,.99,.12,'#9c8c5d');
    if(i<9)for(const h of [.36,.82])batch.beam([x,y+h,z],[x+.75,ground(x+.75,z)+h,z],.068,.071,'#bcab75');
  }
}
