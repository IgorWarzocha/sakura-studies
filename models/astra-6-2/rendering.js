import * as THREE from './vendor/three.module.min.js';
import {pondLife} from './pond-life.js';

// Local contact shading gives the blossom clusters, paving, and strata depth.
// Only render the sculpture when the camera changes; drifting petals are a
// lightweight overlay, not a reason to redraw thousands of static blocks.
export function gardenRenderer(renderer,scene,camera,host){
  const target=new THREE.WebGLRenderTarget(1,1,{samples:4});
  target.depthTexture=new THREE.DepthTexture(1,1,THREE.UnsignedIntType);
  const pass=new THREE.Scene(),quadCamera=new THREE.Camera();
  const uniforms={
    colorMap:{value:target.texture},depthMap:{value:target.depthTexture},
    viewSize:{value:new THREE.Vector2()},depthSpan:{value:camera.far-camera.near}
  };
  const mat=new THREE.ShaderMaterial({
    uniforms,depthTest:false,depthWrite:false,
    vertexShader:'varying vec2 st; void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`
      uniform sampler2D colorMap,depthMap;
      uniform vec2 viewSize;
      uniform float depthSpan;
      varying vec2 st;
      void main(){
        vec4 base=texture2D(colorMap,st);
        float depth=texture2D(depthMap,st).x;
        vec3 pos=vec3(st*viewSize,-depth*depthSpan);
        vec3 norm=normalize(cross(dFdx(pos),dFdy(pos)));
        float occlusion=0.;
        if(base.a>.98){
          for(int i=0;i<16;i++){
            float idx=float(i)+.5;
            float theta=idx*2.399963;
            vec2 off=vec2(cos(theta),sin(theta))*(.045+.44*idx/16.);
            float dz=(depth-texture2D(depthMap,st+off/viewSize).x)*depthSpan;
            vec3 delta=vec3(off,dz);
            occlusion+=max(0.,dot(norm,normalize(delta))-.075)*(1.-smoothstep(.08,.83,length(delta)));
          }
        }
        gl_FragColor=vec4(base.rgb/max(base.a,.0001)*(1.-min(.36,occlusion*.103)),base.a);
        #include <colorspace_fragment>
        gl_FragColor.rgb*=base.a;
      }`
  });
  const quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2),mat);quad.frustumCulled=false;pass.add(quad);
  const life=pondLife(host,camera),small=new THREE.WebGLRenderTarget(1,1,{depthBuffer:false});
  const depthPass=new THREE.ShaderMaterial({uniforms,vertexShader:mat.vertexShader,depthTest:false,depthWrite:false,
    fragmentShader:'uniform sampler2D depthMap;varying vec2 st;void main(){float d=texture2D(depthMap,st).x*255.;gl_FragColor=vec4(floor(d)/255.,fract(d),0.,1.);}'});
  let buffer;
  return night=>{
    const w=renderer.domElement.width,h=renderer.domElement.height;
    target.setSize(w,h);small.setSize(Math.max(1,Math.ceil(w/3)),Math.max(1,Math.ceil(h/3)));
    uniforms.viewSize.value.set(camera.right-camera.left,camera.top-camera.bottom);
    renderer.setRenderTarget(target);renderer.render(scene,camera);
    quad.material=depthPass;renderer.setRenderTarget(small);renderer.render(pass,quadCamera);
    if(buffer?.length!==small.width*small.height*4)buffer=new Uint8Array(small.width*small.height*4);
    renderer.readRenderTargetPixels(small,0,0,small.width,small.height,buffer);
    quad.material=mat;renderer.setRenderTarget(null);renderer.render(pass,quadCamera);
    life(w,h,buffer,small.width,small.height,night);
  };
}
