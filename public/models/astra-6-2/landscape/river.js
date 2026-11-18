import * as T from '../vendor/three.module.min.js';
import {range,pick} from '../voxels.js';
import {river,width,ground,bank} from './valley.js';
import {trees} from './grove.js';

const level=.035;
export function makeRiver(life){
  const pos=[],dep=[],idx=[],rows=300,cols=10;
  for(let j=0;j<=rows;j++){
    const z=(j-rows/2)*.91,c=river(z),w=width(z)+.46;
    for(let i=0;i<=cols;i++){
      const x=c+w*(2*i/cols-1);pos.push(x,level,z);dep.push(Math.min(2,Math.max(0,-ground(x,z))));
      if(i&&j){const n=j*(cols+1)+i;idx.push(n-cols-2,n-1,n,n-cols-2,n,n-cols-1)}
    }
  }
  const geo=new T.BufferGeometry();geo.setIndex(idx);geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('depthInPool',new T.Float32BufferAttribute(dep,1));
  const target=new T.WebGLRenderTarget(320,200),virtual=new T.PerspectiveCamera(),dir=new T.Vector3(),aim=new T.Vector3(),mirrorVP=new T.Matrix4();
  const uniforms={time:{value:0},mirror:{value:target.texture},mirrorVP:{value:mirrorVP}};
  const material=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,side:T.DoubleSide,vertexShader:`
    attribute float depthInPool;uniform mat4 mirrorVP;varying vec4 reflected;varying vec3 point;varying float depth;
    void main(){point=position;depth=depthInPool;reflected=mirrorVP*vec4(position,1.);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
  `,fragmentShader:`
    uniform float time;uniform sampler2D mirror;varying vec4 reflected;varying vec3 point;varying float depth;
    void main(){
      vec2 p=point.xz;float t=time*.58;
      float w=sin(p.y*4.8+p.x*1.1+t+sin(p.x*2.2-t*.35)*1.4),r=sin(p.y*10.1-p.x*1.16-t*1.2+.6*sin(p.x*3.3+t));
      vec2 uv=reflected.xy/reflected.w*.5+.5+vec2(.0019*w+.0009*r,.0024*r+.0018*w);
      float d=length(cameraPosition-point),angle=abs(normalize(cameraPosition-point).y);
      vec3 refl=texture2D(mirror,clamp(uv,0.,1.)).rgb;
      vec3 water=mix(vec3(.125,.40,.34),vec3(.035,.211,.208),smoothstep(0.,1.62,depth));
      float f=.18+.48*pow(1.-angle,3.);
      float streak=smoothstep(.936,1.,w)*smoothstep(.84,1.,r)*smoothstep(-.4,.7,sin(p.x*2.-p.y*.7));
      vec3 color=mix(water,refl,f)+vec3(.24,.27,.20)*streak*exp(-d*.023);
      color=mix(color,vec3(.71,.73,.65),1.-exp(-d*d*.00012));
      gl_FragColor=vec4(color,clamp(.58+f*.45+depth*.035,0.,.96));
      #include <colorspace_fragment>
    }`});
  const mesh=new T.Mesh(geo,material);mesh.renderOrder=2;life.add(mesh);
  const clip=[new T.Plane(new T.Vector3(0,1,0),-level-.008)];
  let last=-1e4;
  return {
    time:t=>uniforms.time.value=t,
    reflect(renderer,world,camera,t,force){
      if(!force&&t-last<.25)return;last=t;
      virtual.copy(camera);camera.getWorldDirection(dir);aim.copy(camera.position).add(dir);
      virtual.position.y=2*level-camera.position.y;aim.y=2*level-aim.y;virtual.up.set(0,-1,0);virtual.lookAt(aim);virtual.updateMatrixWorld();
      mirrorVP.multiplyMatrices(virtual.projectionMatrix,virtual.matrixWorldInverse);
      target.setSize(Math.max(1,Math.round(renderer.domElement.width*.37)),Math.max(1,Math.round(renderer.domElement.height*.37)));
      renderer.clippingPlanes=clip;renderer.setRenderTarget(target);renderer.clear();renderer.render(world,virtual);renderer.clippingPlanes=[];
    }
  };
}
function carp(pattern){
  const group=new T.Group(),tail=new T.Group(),p=[],c=[],n=9;
  const rings=[[-.56,.016,.014],[-.46,.054,.042],[-.31,.10,.076],[-.16,.139,.10],[.03,.16,.112],[.19,.15,.097],[.32,.115,.078],[.41,.067,.052],[.445,.031,.033]];
  const pt=(j,i)=>{const [x,w,h]=rings[j],a=i/n*Math.PI*2;return [x,Math.cos(a)*h,Math.sin(a)*w]};
  const color=new T.Color();
  for(let j=0;j<rings.length-1;j++)for(let i=0;i<n;i++){
    color.set(j===5||j===2&&i%7<5||j===3&&i<3?'#da703d':pattern%2&&j===1?'#565f57':'#ede5c9');
    for(const v of [pt(j,i),pt(j+1,i),pt(j+1,i+1),pt(j,i),pt(j+1,i+1),pt(j,i+1)]){p.push(...v);c.push(color.r,color.g,color.b)}
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(c,3));g.computeVertexNormals();group.add(new T.Mesh(g,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})));
  const finMat=new T.MeshLambertMaterial({color:0xc9bfa1}),eyeMat=new T.MeshBasicMaterial({color:0x414743});
  for(const s of [-1,1]){
    const fin=new T.Mesh(new T.BoxGeometry(.16,.018,.14),finMat);fin.position.set(-.04,-.014,s*.153);fin.rotation.y=s*.63;group.add(fin);
    const lobe=new T.Mesh(new T.BoxGeometry(.23,.026,.066),finMat);lobe.position.set(-.082,0,s*.059);lobe.rotation.y=s*.53;tail.add(lobe);
    const eye=new T.Mesh(new T.BoxGeometry(.027,.025,.026),eyeMat);eye.position.set(.331,.035,s*.094);group.add(eye);
  }
  tail.position.x=-.51;group.add(tail);return {group,tail};
}
export function riverLife(life){
  const fish=[];
  for(let i=0;i<11;i++){
    const z=[4.5,6.6,9.6,4.8,-4,-8,15.7,-13.6,13.5,-1.6,3][i],f=carp(i);life.add(f.group);
    fish.push({...f,x:river(z)+range(-1.24,1.24),z,a:range(0,6.28),s:range(.71,1.1),speed:range(.13,.26)});
  }
  const seeds=Array.from({length:190},(_,i)=>{
    const [x,z,k]=trees[i%trees.length];return [x+range(-3.0,2.7)*k,ground(x,z)+range(3.8,5.4)*k,z+range(-2.3,2.1)*k,range(0,1),range(.027,.068)*k];
  });
  const petals=new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshLambertMaterial(),seeds.length),o=new T.Object3D();
  seeds.forEach((_,i)=>petals.setColorAt(i,new T.Color(pick(['#fbd4d5','#e9b2c0','#f7cad0']))));petals.frustumCulled=false;life.add(petals);
  const birds=Array.from({length:5},(_,i)=>{
    const group=new T.Group(),wings=[];
    for(const s of [-1,1]){
      const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([0,0,0,.12,.04,s*.49,-.045,.10,s*.98,0,0,0,-.045,.10,s*.98,-.15,.016,s*.38],3));
      const wing=new T.Mesh(g,new T.MeshBasicMaterial({color:0x818982,side:T.DoubleSide}));group.add(wing);wings.push(wing);
    }
    life.add(group);return {group,wings,i};
  });
  return t=>{
    for(const f of fish){
      const a=t*f.speed+f.a,x=f.x+Math.cos(a)*1.04,z=f.z+Math.sin(a)*.62;
      f.group.position.set(x,-.18+.029*Math.sin(a*2.1),z);f.group.scale.setScalar(f.s);f.group.rotation.y=-Math.atan2(Math.cos(a)*.62,-Math.sin(a)*1.04);f.tail.rotation.y=.37*Math.sin(t*3.2+f.a);
    }
    seeds.forEach(([x,y,z,p,s],i)=>{
      const a=(t*.072+p)%1,xx=x+1.63*a+.33*Math.sin(a*8+p*12),zz=z+a*.84;
      const below=bank(xx,zz)<0?.08:ground(xx,zz);
      o.position.set(xx,y+(below-y)*a,zz);o.rotation.set(a*9+p*4,a*7,a*13);
      const size=s*Math.min(1,a*11,(1-a)*12);o.scale.set(size,size*.25,size*.71);o.updateMatrix();petals.setMatrixAt(i,o.matrix);
    });petals.instanceMatrix.needsUpdate=true;
    for(const {group,wings,i} of birds){
      const a=t*.016+i*.032;group.position.set(30+Math.sin(a)*20+i*1.88,18.0+i*.33+Math.sin(t*.4+i)*.16,-69+Math.cos(a)*5-i*1.62);
      group.rotation.y=.18+Math.sin(a)*.31;
      wings.forEach((wing,k)=>wing.rotation.x=(k?1:-1)*(.12+.44*Math.sin(t*2.9+i)));
    }
  };
}
