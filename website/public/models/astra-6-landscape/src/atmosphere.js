import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { seededRandom } from './geography.js';

export function createAtmosphere(scene, renderer) {
  const day = { sky: new THREE.Color('#adc6cd'), horizon: new THREE.Color('#eedcbd'), fog: new THREE.Color('#dedac4') };
  const night = { sky: new THREE.Color('#17263e'), horizon: new THREE.Color('#6d6577'), fog: new THREE.Color('#46556b') };
  const uniforms = { zenith: { value: day.sky.clone() }, horizon: { value: day.horizon.clone() } };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(350, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms,
    vertexShader: 'varying vec3 vPosition;void main(){vPosition=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader: 'uniform vec3 zenith;uniform vec3 horizon;varying vec3 vPosition;void main(){float h=normalize(vPosition).y;vec3 color=mix(horizon,zenith,smoothstep(-.05,.65,h));gl_FragColor=vec4(color,1.0);\n#include <colorspace_fragment>\n}',
  }));
  sky.renderOrder = -5;
  scene.add(sky);
  scene.fog = new THREE.FogExp2(day.fog, .0115);
  const sun = new THREE.DirectionalLight('#ffdfb0', 3.2);
  sun.position.set(-35, 60, 30);
  sun.target.position.set(0, 0, -12);
  sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096);
  Object.assign(sun.shadow.camera, { left: -65, right: 65, top: 65, bottom: -65, near: .5, far: 180 });
  sun.shadow.normalBias = .065;
  sun.shadow.bias = -.00008;
  sun.shadow.radius = 3.5;
  scene.add(sun, sun.target);
  const ambient = new THREE.HemisphereLight('#f1e7db', '#7b8972', 1.65);
  scene.add(ambient);
  const rim = new THREE.DirectionalLight('#f8c2ce', .6);
  rim.position.set(25, 20, -45);
  scene.add(rim);
  const environment = new RoomEnvironment();
  const generator = new THREE.PMREMGenerator(renderer);
  const environmentTarget = generator.fromScene(environment, .05);
  scene.environment = environmentTarget.texture;
  scene.environmentIntensity = .16;
  environment.dispose();
  generator.dispose();

  const orb = new THREE.Mesh(new THREE.SphereGeometry(5, 32, 16), new THREE.MeshBasicMaterial({ color: '#fff3d1', fog: false, toneMapped: false }));
  orb.position.set(-90, 48, -155);
  scene.add(orb);
  const glowCanvas = document.createElement('canvas');
  glowCanvas.width = glowCanvas.height = 128;
  const context = glowCanvas.getContext('2d');
  const glow = context.createRadialGradient(64, 64, 0, 64, 64, 64);
  glow.addColorStop(0, '#ffe8b87a'); glow.addColorStop(.2, '#ffe3ae44'); glow.addColorStop(1, '#ffe3ae00');
  context.fillStyle = glow; context.fillRect(0, 0, 128, 128);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(glowCanvas), transparent: true, depthWrite: false, fog: false, toneMapped: false }));
  halo.position.copy(orb.position); halo.scale.setScalar(62); scene.add(halo);
  const random = seededRandom(900);
  const starPositions = [];
  for (let i = 0; i < 650; i++) {
    const angle = random() * Math.PI * 2, elevation = .05 + random() * Math.PI * .45;
    starPositions.push(Math.cos(angle) * Math.cos(elevation) * 250, Math.sin(elevation) * 250, Math.sin(angle) * Math.cos(elevation) * 250);
  }
  const starGeometry = new THREE.BufferGeometry();
  starGeometry.setAttribute('position', new THREE.Float32BufferAttribute(starPositions, 3));
  const stars = new THREE.Points(starGeometry, new THREE.PointsMaterial({ color: '#f4e8d3', size: .45, transparent: true, opacity: 0, fog: false, depthWrite: false, toneMapped: false }));
  scene.add(stars);
  let isNight = false;
  return {
    setNight(value) { isNight = value; },
    update(delta, reduced) {
      const target = isNight ? night : day, t = reduced ? 1 : 1 - Math.exp(-delta * 2.5);
      uniforms.zenith.value.lerp(target.sky, t);
      uniforms.horizon.value.lerp(target.horizon, t);
      scene.fog.color.lerp(target.fog, t);
      ambient.intensity = THREE.MathUtils.lerp(ambient.intensity, isNight ? .65 : 1.65, t);
      sun.intensity = THREE.MathUtils.lerp(sun.intensity, isNight ? .6 : 3.2, t);
      sun.color.lerp(new THREE.Color(isNight ? '#bdc9f3' : '#ffdfb0'), t);
      stars.material.opacity = THREE.MathUtils.lerp(stars.material.opacity, isNight ? .8 : 0, t);
      halo.material.opacity = THREE.MathUtils.lerp(halo.material.opacity, isNight ? .16 : 1, t);
      orb.material.color.lerp(new THREE.Color(isNight ? '#e3eafa' : '#fff3d1'), t);
      scene.environmentIntensity = THREE.MathUtils.lerp(scene.environmentIntensity, isNight ? .07 : .16, t);
    },
  };
}
