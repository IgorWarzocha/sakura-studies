export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const smooth=(a,b,x)=>{const u=clamp((x-a)/(b-a),0,1);return u*u*(3-2*u)};
const mound=(x,z,cx,cz,wx,wz)=>Math.exp(-(((x-cx)/wx)**2+((z-cz)/wz)**2));
export const river=z=>1.4+2.3*Math.sin(z*.069)+.077*z+.81*Math.cos(z*.14);
export const width=z=>3.5+.53*Math.cos(z*.11)+1.24*Math.exp(-((z-10)**2)/45);
export const bank=(x,z)=>Math.abs(x-river(z))-width(z);
export const bridgeX=river(0),span=7.2;
export const bridgeY=x=>1.47+1.12*(1-Math.min(1,((x-bridgeX)/span)**2));
export function ground(x,z){
  const b=bank(x,z),land=smooth(-.08,2.9,b);
  const hill=6.7*mound(x,z,-24,-16,11,15)+3.75*mound(x,z,20,-20,14,16)
    +5.2*mound(x,z,32,29,16,14)+2.1*mound(x,z,-19,27,17,12);
  const wave=.38*Math.sin(x*.17+z*.08)+.31*Math.cos(z*.2-x*.13)+.19*Math.sin(x*.37+z*.22);
  const apron=smooth(6,12,Math.abs(x-bridgeX)+Math.abs(z)*1.8);
  return -1.78+1.85*smooth(-3.25,.03,b)+land*(1.40+apron*(hill+wave));
}
export const deck=(x,z)=>Math.abs(x-bridgeX)<=span+.12&&Math.abs(z)<1.33;
export const floor=(x,z)=>deck(x,z)?Math.max(ground(x,z),bridgeY(x)+.11):ground(x,z);
export const trails=[
  [[-13,38],[-12,27],[-12.3,17],[-10.1,11],[-8.6,6],[-7.3,2.1],[-5.2,.1],[bridgeX-span,0],[bridgeX+span,0],[12.7,-.8],[14.0,-4.2],[15.6,-7.3],[16.8,-10.4],[18.3,-13.4],[18.4,-18.8]],
  [[-10.1,11],[-14.2,6],[-15.4,.4],[-14,-5],[-12.3,-10.4],[-11,-15.9],[-13,-21.2],[-17,-23],[-21.3,-20.7],[-24,-16.3]],
  [[-14.2,6],[-19.6,2.8],[-22,-3],[-21.6,-8.4],[-24,-16.3]],
  [[12.7,-.8],[15.8,3],[16.9,8.5],[14.8,13.9],[16.6,20],[18.6,23.9]],
  [[-11,-15.9],[-8.7,-21.4],[-6.8,-27.8],[-9.7,-33.2],[-13,-38.7]]
];
export function trailDistance(x,z){
  let best=1e7;
  for(const path of trails)for(let i=1;i<path.length;i++){
    const [ax,az]=path[i-1],[bx,bz]=path[i],dx=bx-ax,dz=bz-az;
    const u=clamp(((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz),0,1);
    best=Math.min(best,(x-ax-u*dx)**2+(z-az-u*dz)**2);
  }
  return Math.sqrt(best);
}
export const places=[
  {id:'river',name:'River path',jp:'川辺',x:-12.1,z:17.8,look:[.8,4.35,-2.7]},
  {id:'grove',name:'Cherry grove',jp:'桜林',x:-12.6,z:-10.4,look:[-6.9,6.8,-5.7]},
  {id:'shrine',name:'Hillside shrine',jp:'山の社',x:16.5,z:-10.8,look:[18.7,7.5,-20.7]},
  {id:'ridge',name:'West overlook',jp:'見晴台',x:-21.8,z:-15.6,look:[1.5,5.1,-1.0]}
];
export const limits={west:-40,east:42,north:-43,south:40};
// One obstacle registry for walking, pathfinding and landmark placement.
const obstacles=[];
export function solid(x,z,r,rz=r){obstacles.push({x,z,r,rz})}
export function passable(x,z){
  if(x<limits.west||x>limits.east||z<limits.north||z>limits.south)return false;
  if(bank(x,z)<.22&&!(Math.abs(x-bridgeX)<span+.12&&Math.abs(z)<1.07))return false;
  if(Math.abs(x-bridgeX)<span-.12&&Math.abs(Math.abs(z)-1.31)<.26)return false;
  return !obstacles.some(o=>Math.abs(x-o.x)<o.r+.23&&Math.abs(z-o.z)<o.rz+.23&&((x-o.x)/(o.r+.23))**2+((z-o.z)/(o.rz+.23))**2<1);
}
export function nearestPlace(x,z){
  if(x<-18&&z<0)return places[3];
  if(x>10&&z<-4)return places[2];
  if(x<0&&z<-3)return places[1];
  return places[0];
}
