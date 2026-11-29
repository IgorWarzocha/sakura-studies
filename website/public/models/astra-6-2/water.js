import * as THREE from './vendor/three.module.min.js';
import {bank} from './terrain.js';

// The stream reflects the actual sculpture. Capture only above-water geometry
// and only when the camera or lighting changes; never render recursively.
export function stream(scene,cells,step){
  const level=.098,positions=[],tones=[];
  for(const [x,z] of cells)for(const [a,b] of [[-1,-1],[-1,1],[1,1],[-1,-1],[1,1],[1,-1]]){
    const xx=x+a*step/2,zz=z+b*step/2;positions.push(xx,level,zz);
    tones.push(THREE.MathUtils.clamp(-bank(xx,zz)*.91,0,1));
  }
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geo.setAttribute('poolDepth',new THREE.Float32BufferAttribute(tones,1));
  const reflection=new THREE.WebGLRenderTarget(1,1,{minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter});
  const virtual=new THREE.OrthographicCamera(),direction=new THREE.Vector3(),aim=new THREE.Vector3();
  const uniforms={mirror:{value:reflection.texture},mirrorVP:{value:new THREE.Matrix4()},night:{value:1},low:{value:new THREE.Color()},high:{value:new THREE.Color()}};
  const mat=new THREE.ShaderMaterial({uniforms,vertexShader:`
    attribute float poolDepth;uniform mat4 mirrorVP;varying vec4 reflectionCoord;varying vec2 pond;varying float depth;
    void main(){depth=poolDepth;pond=position.xz;reflectionCoord=mirrorVP*vec4(position,1.);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`
    uniform sampler2D mirror;uniform float night;uniform vec3 low,high;
    varying vec4 reflectionCoord;varying vec2 pond;varying float depth;
    void main(){
      vec2 uv=reflectionCoord.xy/reflectionCoord.w*.5+.5;
      float crest=sin(pond.y*30.+2.1*sin(pond.x*5.+pond.y*3.));
      uv+=vec2(sin(pond.y*15.+pond.x*2.)*.0014,crest*.0022+sin(pond.x*3.+pond.y*6.)*.0014);
      vec4 r=texture2D(mirror,uv);
      vec3 base=mix(high,low,smoothstep(0.,1.,depth));
      float underBridge=1.-smoothstep(.24,.87,abs(pond.y-.86));
      base*=1.-.25*underBridge;
      vec3 reflected=r.rgb/max(r.a,.001);
      vec3 color=mix(base,reflected,clamp(.30*r.a+.10*night*r.a,0.,.4));
      float glint=smoothstep(.95,1.,crest)*smoothstep(.63,.92,sin(pond.x*4.-pond.y)*.5+.5*sin(pond.x*8.+pond.y*2.));
      gl_FragColor=vec4(color+glint*vec3(.068,.078,.075),1.);
    }`});
  const mesh=new THREE.Mesh(geo,mat);scene.add(mesh);
  const clip=[new THREE.Plane(new THREE.Vector3(0,1,0),-level-.002)];
  return (renderer,camera,isNight)=>{
    virtual.copy(camera);camera.getWorldDirection(direction);aim.copy(camera.position).add(direction);
    virtual.position.y=2*level-camera.position.y;aim.y=2*level-aim.y;
    virtual.up.set(0,-1,0);virtual.lookAt(aim);virtual.updateMatrixWorld();
    uniforms.mirrorVP.value.multiplyMatrices(virtual.projectionMatrix,virtual.matrixWorldInverse);
    uniforms.night.value=Number(isNight);uniforms.low.value.set(isNight?'#39757c':'#48999b');uniforms.high.value.set(isNight?'#77a79a':'#94c2ac');
    reflection.setSize(Math.max(1,Math.round(renderer.domElement.width*.42)),Math.max(1,Math.round(renderer.domElement.height*.42)));
    mesh.visible=false;renderer.clippingPlanes=clip;renderer.setRenderTarget(reflection);renderer.render(scene,virtual);
    renderer.clippingPlanes=[];mesh.visible=true;
  };
}
