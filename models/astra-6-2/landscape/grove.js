import * as T from '../vendor/three.module.min.js';
import {blockBatch,random,range,pick} from '../voxels.js';
import {growSakura} from '../sakura.js';
import {soil as originalSoil} from '../terrain.js';
import {ground,bank,trailDistance,solid,trails,bridgeX,span} from './valley.js';

const bark=['#68483d','#795644','#594539'],needle=['#466a50','#547857','#5b805d','#6d9268'];
const blooms=['#dc8fa4','#eaa3b6','#f1b0bd','#f6bcc7','#fdd1d4','#ffdee0'];
export const trees=[[-7.05,-5.75,1.79],[-15.9,2.5,1.03],[-16.5,-12.7,1.22],[-8.75,-17.6,1.04],[-11.1,-25.1,1.29],[-19.5,-21.8,.97],[11.1,-17.3,1.10],[23.9,-15.4,1.28],[22.6,-25.5,1.10],[15.1,6.6,1.04],[-16.25,24.6,1.12],[-29.1,-8.9,1.19],[-9.6,-35.2,1.12],[27.8,14.9,1.09],[12.4,-32.8,.92]];
function oldCherry(scene){
  const batch=blockBatch();growSakura(batch);const group=new T.Group();const mesh=batch.finish(group);
  mesh.position.set(1.85,-originalSoil(-1.85,-.54),.54);
  const [x,z,k]=trees[0];group.scale.setScalar(k);group.position.set(x,ground(x,z)-.065,z);group.rotation.y=.14;scene.add(group);solid(x,z,.83);
}
function cherry(batch,x,z,k){
  const y=ground(x,z),twist=range(0,6.29);
  const p=(u,v,w)=>[x+k*u,y+k*v,z+k*w];
  const branch=(a,b,w)=>batch.beam(a,b,k*w,k*w*.9,pick(bark));
  const root=p(0,.04,0),bend=p(-.22,1.52,.07),fork=p(.13,2.6,0);
  branch(root,bend,.52);branch(bend,fork,.435);solid(x,z,k*.34);
  for(let j=0;j<6;j++){
    const a=j*1.05+twist;
    branch(p(0,.38,0),p(Math.sin(a)*.78,.02,Math.cos(a)*.78),.19);
  }
  for(let n=0;n<10;n++){
    const a=twist+n*2.399,d=n<7?range(1.50,2.61):range(.36,1.50),h=n<7?range(3.3,4.49):range(4.75,5.66);
    const dx=Math.sin(a)*d,dz=Math.cos(a)*d,hx=p(dx*.60,h-1.0,dz*.58),end=p(dx,h,dz);
    branch(n%3?fork:bend,hx,.22);branch(hx,end,.12);
    const r=range(.92,1.37);
    const lobes=Array.from({length:5},(_,i)=>{const a=twist+i*2.399;return [dx+.55*r*Math.cos(a),h+range(.05,.40),dz+.48*r*Math.sin(a)]});
    for(let m=0;m<156;m++){
      const [cx,cy,cz]=lobes[m%5],angle=range(0,6.28),rad=Math.sqrt(random()),lx=cx+Math.sin(angle)*r*.67*rad,lz=cz+Math.cos(angle)*r*.54*rad;
      const outer=Math.sqrt(1-rad*rad),yy=cy+outer*.44+range(-.25,.29),w=k*range(.145,.31);
      batch.box(...p(lx,yy,lz),w*1.15,k*range(.125,.28),w,pick(yy>h+.4?blooms.slice(2):blooms.slice(0,5)));
      if(m%3===0)batch.box(...p(lx+.056,yy+.10,lz+.071),w*.48,.069*k,w*.57,pick(blooms.slice(3)));
    }
    for(let j=0;j<4;j++){
      const a=twist+j*1.57,lx=dx+Math.sin(a)*r*.8,lz=dz+Math.cos(a)*r*.77;
      branch(end,p(lx,h-.24,lz),.05);
      const len=range(.36,.84);
      for(let i=0;i<5;i++){const t=i/5,w=k*(.21-t*.12);batch.box(...p(lx+Math.sin(t*2)*.15,h-.12-len*t,lz+.13*t),w*1.35,.20*k,w,pick(blooms))}
    }
  }
}
function pine(batch,x,z,k){
  const y=ground(x,z),yaw=range(0,6.29), dx=Math.cos(yaw),dz=Math.sin(yaw);
  const a=[x,y,z],b=[x+dx*k*.3,y+k*1.32,z+dz*k*.3],c=[x-dx*k*.13,y+k*2.61,z-dz*k*.13];
  batch.beam(a,b,k*.31,k*.32,'#695541');batch.beam(b,c,k*.22,k*.21,'#675240');
  for(let i=0;i<6;i++){
    const angle=yaw+i*2.39,rad=(1-i/6)*1.55*k,px=x+Math.sin(angle)*rad,pz=z+Math.cos(angle)*rad,py=y+k*(1.43+i*.36);
    batch.beam(i<3?b:c,[px,py,pz],k*.11,k*.12,'#68563e');
    for(let n=0;n<12;n++){const an=range(0,6.28),r=range(.05,.76)*k,w=range(.29,.78)*k;
      batch.box(px+Math.sin(an)*r,py+(1-r/k)*k*.38+range(-.08,.13)*k,pz+Math.cos(an)*r,w,k*.26,w*.96,pick(needle))}
  }
  solid(x,z,k*.21);
}
function farWoods(scene){
  const records=[];
  for(let i=0;i<1200;i++){
    const a=range(0,6.28),r=range(41,116),x=Math.cos(a)*r,z=Math.sin(a)*r;
    if(bank(x,z)<1.2||trailDistance(x,z)<2.3)continue;
    records.push([x,ground(x,z),z,range(3.8,8.8),range(.91,1.29)]);
  }
  const ever=new T.BufferGeometry(),pos=[],rings=[[0,.50],[.13,1],[.24,.70],[.24,.58],[.35,.88],[.49,.57],[.49,.43],[.58,.69],[.70,.40],[.73,.50],[.87,.24],[1,.035]];
  const branch=(j,i)=>{const [h,r]=rings[j],a=(i%12)*Math.PI/6,rr=r*(i%2?.72:1)*(1+.08*Math.sin(i*8.4+j));return [rr*Math.cos(a),h-.5+.025*Math.sin(i*6.9+j),rr*Math.sin(a)]};
  for(let j=0;j<rings.length-1;j++)for(let i=0;i<12;i++)for(const v of [branch(j,i),branch(j+1,i),branch(j,i+1),branch(j,i+1),branch(j+1,i),branch(j+1,i+1)])pos.push(...v);
  ever.setAttribute('position',new T.Float32BufferAttribute(pos,3));ever.computeVertexNormals();
  const mesh=new T.InstancedMesh(ever,new T.MeshLambertMaterial({flatShading:true,side:T.DoubleSide}),records.length);
  const o=new T.Object3D(),col=new T.Color();let idx=0;
  for(const [x,y,z,h,w] of records){
    {
      const r=h*.21*w;o.position.set(x,y+h*.5,z);o.scale.set(r,h,r);o.rotation.y=x;o.updateMatrix();
      mesh.setMatrixAt(idx,o.matrix);mesh.setColorAt(idx++,col.set(pick(['#557864','#547a69','#62826c','#647e63','#4c6f63'])));
    }
  }
  scene.add(mesh);
}
function boulder(b,x,z,k){
  const y=ground(x,z),a=range(-.55,.55);
  const col=pick(['#8b9381','#928e79','#828d7e','#9b9c86']);
  for(let i=-3;i<=3;i++)for(let j=-2;j<=2;j++){
    const d=(i/3.6)**2+(j/2.65)**2;if(d>1)continue;const u=i*k*.166,v=j*k*.154;
    const xx=x+u*Math.cos(a)+v*Math.sin(a),zz=z+v*Math.cos(a)-u*Math.sin(a),h=k*(.13+.54*Math.sqrt(1-d)+.036*Math.sin(i*2+j));
    b.box(xx,y+h/2-.068*k,zz,k*.173,h,k*.16,col,a);
    if(Math.sin(i*.74+j*.89)>.36&&d<.77)b.box(xx,y+h-.059*k,zz,k*.175,.028*k,k*.162,pick(['#91a363','#a3ad76','#a6ad88']),a);
  }
  if(k>.52)solid(x,z,k*.52,k*.41);
}
function blades(scene){
  const p=[],colors=[],base=new T.Color(),tip=new T.Color();
  for(let i=0;i<12500;i++){
    const x=range(-45,44),z=range(-44,41),b=bank(x,z);
    if(b<-.15||trailDistance(x,z)<1.21||Math.abs(x-18.5)<4.2&&Math.abs(z+21.8)<3.3)continue;
    const y=ground(x,z);
    const tall=b<.95;const angle=range(0,6.29);
    base.set(pick(['#758c4f','#687f49','#7d945a']));tip.set(pick(['#a8b773','#c2c585','#aebd7c']));
    for(let j=0;j<(tall?7:4);j++){
      const a=angle+j*2.399,h=tall?range(.25,.64):range(.085,.29),w=range(.019,.047),dx=Math.sin(a),dz=Math.cos(a);
      const px=x+dx*.052,pz=z+dz*.052;
      p.push(px-w*dz,y-.022,pz+w*dx,px+w*dz,y-.022,pz-w*dx,px+h*.36*dx,y+h,pz+h*.36*dz);
      colors.push(base.r,base.g,base.b,base.r,base.g,base.b,tip.r,tip.g,tip.b);
    }
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals();const m=new T.Mesh(g,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));m.receiveShadow=true;scene.add(m);
}
export function plantValley(scene,b){
  oldCherry(scene);for(const tree of trees.slice(1))cherry(b,...tree);
  for(let i=0;i<110;i++){
    const x=range(-44,44),z=range(-44,41);if(bank(x,z)<2.1||trailDistance(x,z)<3.5||Math.hypot(x+7,z+6)<8||Math.abs(x-17)<9&&z<1&&z>-28||Math.abs(x)<17&&z>-4&&z<23)continue;
    pine(b,x,z,range(.83,1.7));
  }
  farWoods(scene);blades(scene);
  for(let i=0;i<560;i++){
    const z=range(-44,40),x=range(-40,42),edge=bank(x,z);
    if(trailDistance(x,z)<1.7||edge>1.8&&random()<.75||Math.abs(x-18)<5&&Math.abs(z+21)<4)continue;
    boulder(b,x,z,range(.18,edge<1.5?1.10:1.50));
  }
  for(let i=0;i<270;i++){
    const x=range(-38,40),z=range(-40,37);
    if(bank(x,z)<1||trailDistance(x,z)<1.8||Math.abs(x-18.5)<5&&Math.abs(z+21.8)<4)continue;
    const y=ground(x,z),k=range(.31,.91);
    for(let j=0;j<86;j++){
      const a=range(0,6.29),r=k*Math.sqrt(random()),h=.09+Math.sqrt(k*k-r*r)*.74+range(-.07,.065)*k;
      const xx=x+r*Math.sin(a),zz=z+r*Math.cos(a),leaf=pick(['#628a61','#799950','#96ae69','#688c57']);
      b.box(xx,y+h-.071*k,zz,k*.21,k*.23,k*.24,leaf,range(-.1,.1));
      if(j%5===0)b.box(xx,y+h*.45,zz,k*.15,h*.86,k*.17,'#688953');
      if(j%4===0&&i%4===0){
        b.box(xx,y+h+.10*k,zz,.097,.053,.101,pick(['#ebc4c7','#eee1b0','#d699aa']));
        b.box(xx+.02,y+h+.126*k,zz,.044,.022,.041,'#d7bc7d');
      }
    }
  }
  for(const [x,z,k] of trees)for(let i=0;i<160;i++){
    const a=range(0,6.29),r=range(.4,3.7)*k,xx=x+Math.cos(a)*r,zz=z+Math.sin(a)*r;
    if(bank(xx,zz)<0)continue;
    b.box(xx,ground(xx,zz)+.023,zz,range(.033,.087),.013,range(.028,.073),pick(blooms.slice(2)),range(-1.3,1.3));
  }
  // Set stones into the gravel rather than covering the whole walk in tiles.
  for(const path of trails.slice(0,2))for(let j=1;j<path.length;j++){
    const [a,c]=path[j-1],[e,f]=path[j],length=Math.hypot(e-a,f-c);
    for(let n=0;n<length/1.16;n++){
      const t=n*1.16/length,x=a+(e-a)*t+range(-.18,.18),z=c+(f-c)*t+range(-.21,.21);
      if(Math.abs(x-bridgeX)<span+.65&&Math.abs(z)<1.65||bank(x,z)<.7)continue;
      const w=range(.46,.94),d=range(.34,.61),r=range(-.45,.45),y=ground(x,z);
      b.box(x,y-.06,z,w,.22,d*.76,'#aaa68f',r);b.box(x,y-.073,z,w*.74,.23,d,'#aaa68f',r);
    }
  }
}
