import * as T from '../vendor/three.module.min.js';
import {range,random} from '../voxels.js';
import {bank,ground,trailDistance,smooth,clamp} from './valley.js';

const color=x=>new T.Color(x);
function grain(){
  const c=document.createElement('canvas');c.width=c.height=192;const ctx=c.getContext('2d');
  ctx.fillStyle='#f8f6ed';ctx.fillRect(0,0,192,192);
  for(let i=0;i<4600;i++){
    ctx.fillStyle=random()<.6?'rgba(98,98,66,.11)':'rgba(255,255,255,.8)';
    ctx.fillRect(Math.floor(range(0,192)),Math.floor(range(0,192)),range(1,3.5),range(1,2.5));
  }
  const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=4;return tex;
}
export function makeGround(scene){
  const axis=[];for(let i=-147;i< -51;i+=3)axis.push(i);for(let i=-102;i<=102;i++)axis.push(i/2);for(let i=54;i<=147;i+=3)axis.push(i);
  const n=axis.length,pos=[],rgb=[],uv=[],idx=[];
  const meadow=color('#94a75f'),sage=color('#b2b979'),moss=color('#758e55'),sand=color('#d0be95'),wet=color('#9da88e'),silt=color('#748e7d'),c=new T.Color();
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const x=axis[i],z=axis[j],y=ground(x,z),b=bank(x,z),d=trailDistance(x,z);
    const field=.48+.18*Math.sin(x*.52+z*.22)+.23*Math.cos(z*.38-x*.31)+.13*Math.sin(x*.9-z*.61);
    c.copy(moss).lerp(meadow,clamp(field*1.5,0,1)).lerp(sage,smooth(.36,1.05,field)*.63);
    c.lerp(wet,1-smooth(.10,1.8,b)).lerp(silt,1-smooth(-1.9,-.08,b));
    const court=1-smooth(0,1.3,Math.max(Math.abs(x-18.5)-5.25,Math.abs(z+21.0)-4.55));
    c.lerp(sand,Math.max(court,(1-smooth(.72+field*.27,1.40+field*.25,d))*smooth(.15,2,b)));
    if(b>0)c.multiplyScalar(1-.16*Math.exp(-((x+7.6)**2+(z+5.2)**2)/19));
    c.multiplyScalar(.99+.022*Math.sin(x*5+z*7)+range(-.016,.016));
    pos.push(x,y,z);rgb.push(c.r,c.g,c.b);uv.push(x/5,z/5);
    if(i&&j){const k=j*n+i;idx.push(k-n-1,k-1,k,k-n-1,k,k-n)}
  }
  const g=new T.BufferGeometry();g.setIndex(idx);g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals();
  const mesh=new T.Mesh(g,new T.MeshLambertMaterial({vertexColors:true,map:grain()}));mesh.receiveShadow=true;scene.add(mesh);
}

function horizon(scene,radius,base,col,seed){
  const p=[],c=[],n=150;
  const at=(i,k)=>{
    const a=i/n*Math.PI*2,fold=.54+.18*Math.sin(a*7+seed)+.14*Math.sin(a*13+seed*3)+.14*Math.cos(a*23-seed);
    const r=radius+(k-1)*16+5*Math.sin(a*19+seed);
    return [Math.sin(a)*r,k===0?-5:k===1?base*fold*.57:base*fold,Math.cos(a)*r];
  };
  for(let i=0;i<n;i++)for(let k=0;k<2;k++){
    const a=at(i,k),b=at(i+1,k),d=at(i,k+1),e=at(i+1,k+1);
    for(const pts of [[a,d,b],[d,b,e]]){
      const shade=color(col).multiplyScalar(.96+.055*Math.sin(i*.56+seed));
      pts.forEach(v=>{p.push(...v);c.push(shade.r,shade.g,shade.b)});
    }
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(c,3));
  scene.add(new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,fog:false})));
}
function snowPeak(scene){
  const p=[],c=[],n=57,cx=77,cz=-149;
  const at=(i,j)=>{
    const a=i/n*Math.PI*2,r=[84,62,42,26,13,5][j]*(1+.12*Math.sin(5*a)+.06*Math.sin(13*a));
    return [cx+r*Math.cos(a),[0,7,18,30,44,51][j]+Math.cos(a*9+j)*[2.8,2.3,2.1,1.3,1,.45][j],cz+r*Math.sin(a)];
  };
  for(let i=0;i<n;i++)for(let j=0;j<5;j++)for(const pts of [[at(i,j),at(i,j+1),at(i+1,j)],[at(i+1,j),at(i,j+1),at(i+1,j+1)]]){
    const avg=pts.reduce((s,v)=>s+v[1],0)/3,a=i/n*Math.PI*2;
    const col=color(avg>33+3.5*Math.sin(a*8)?'#ebe5dd':avg>26&&Math.sin(a*7)>.55?'#d0d5d3':'#abb9c3');
    col.multiplyScalar(.89+.09*Math.cos(a*7-.4)+.055*Math.sin(a*2));
    for(const v of pts){p.push(...v);c.push(col.r,col.g,col.b)}
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(c,3));
  const mat=new T.ShaderMaterial({vertexColors:true,side:T.DoubleSide,vertexShader:`
    varying vec3 rock;varying vec3 point;void main(){rock=color;point=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 rock;varying vec3 point;void main(){
      float a=atan(point.z+149.,point.x-77.);
      float chute=sin(a*13.+.039*point.y)+.46*sin(23.*a-.077*point.y);
      float line=35.5+5.2*sin(5.*a)+4.2*chute+2.4*sin(31.*a);
      float snow=smoothstep(line-.34,line+.34,point.y);
      vec3 base=mix(vec3(.397,.486,.537),vec3(.497,.571,.614),.5+.5*chute);
      vec3 ice=mix(vec3(.72,.73,.73),vec3(.89,.865,.825),.5+.5*sin(9.*a));
      gl_FragColor=vec4(mix(base,ice,snow)*(.96+.05*rock.r),1.);
      #include <colorspace_fragment>
    }`});scene.add(new T.Mesh(g,mat));
}
export function skyAndHills(scene){
  scene.fog=new T.FogExp2(0xd7dcd4,.0092);
  const sky=new T.Mesh(new T.SphereGeometry(470,32,18),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,vertexShader:'varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec3 dir;
    float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
    float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1)),f.x),f.y);}
    void main(){vec3 d=normalize(dir);float h=max(d.y,0.);
    vec3 color=mix(vec3(.86,.82,.73),vec3(.14,.46,.67),smoothstep(-.06,.65,h));
    vec2 p=d.xz/(h+.15)*2.;float n=noise(p*1.3)*.56+noise(p*3.5)*.28+noise(p*8.)*.16;
    float cloud=smoothstep(.50,.75,n)*smoothstep(.005,.15,h);
    color=mix(color,vec3(.98,.94,.88),cloud*.55);
    float sun=dot(d,normalize(vec3(-.72,.67,.23)));color+=vec3(.42,.28,.13)*pow(max(sun,0.),40.)+vec3(.9,.65,.35)*smoothstep(.9992,.9998,sun);
    gl_FragColor=vec4(color,1.);#include <colorspace_fragment>
    }`.replace(';#include',';\n#include')
  }));scene.add(sky);
  horizon(scene,207,40,'#bdc4c1',2);snowPeak(scene);horizon(scene,113,26,'#a7b8b0',5);horizon(scene,87,16,'#99ad9d',8);
}
