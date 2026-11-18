import {random,range,pick} from './voxels.js';

const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
const shelf=(x,z)=>.5+.22*Math.sin(x*1.7+z*.43)+.18*Math.cos(z*2.1-x*.8)+.08*Math.sin(4*x+2*z);
export function bank(x,z){
  const c=1.07-.55*Math.sin(z*.97)+.106*z;
  const pool=1.28*Math.exp(-((z-2.55)**2)/1.18);
  return Math.abs(x-c)-(.72+pool+.31*Math.exp(-((z+2.7)**2)));
}
export function soil(x,z){
  const edge=bank(x,z);
  if(edge<0)return .085;
  const rise=.28*Math.exp(-((x+2.7)**2+(z+1.1)**2)/3.4);
  return Math.round((.18+.33*clamp(edge*2.35,0,1)+rise+.12*shelf(x,z))*18)/18;
}
const grid=.205;
function coast(x,z){
  const dx=Math.max(0,Math.abs(x)-3.62),dz=Math.max(0,Math.abs(z)-2.07);
  return Math.max(Math.abs(x)-5.24,Math.abs(z)-3.94,Math.hypot(dx,dz)-1.82)
    +.07*Math.sin(x*2.11+z*.76)+.065*Math.cos(z*2.9-x*1.9);
}
const greens=['#708346','#859448','#97a04d','#96a254','#abaf61','#a8b568','#b8bc76'];
const rock=['#6e7161','#8c8a74','#94917c','#747b6b','#a4a18a','#858979'];
const moss=['#81954b','#9eae5e','#6c8547','#a6b662'];
export function landscape({box,beam}){
  const water=[];
  function lichen(x,y,z,w,d){
    box(x,y,z,w,.045,d,pick(moss));
    if(random()<.45)box(x+w*.2,y+.027,z-d*.21,w*.45,.019,d*.4,'#bcc47c');
  }
  for(let i=-26;i<=26;i++)for(let j=-20;j<=20;j++){
    const x=i*grid,z=j*grid,dist=coast(x,z);if(dist>0)continue;
    const b=bank(x,z),y=soil(x,z),field=shelf(x,z);
    // A continuous slab in the interior; fractured, overlapping strata only
    // around the exposed margin. No checkerboard of columns on the cut face.
    const bottom=-1.12+.11*Math.round(1.6*Math.sin(x*1.1+z)+field);
    const top=b<0?.074:y-.09;
    box(x,(top+bottom)/2,z,grid+.002,top-bottom,grid+.002,rock[clamp(Math.floor(field*5),0,5)]);
    if(dist>-.41&&!(b<.1&&z>3.22)){
      for(let k=0;k<4;k++){
        const h=.22+k*.035, yy=bottom+.08+k*.27+range(-.08,.08);
        if(yy>top-.05)break;
        const ox=clamp(x*.1,-.14,.14),oz=clamp(z*.12,-.14,.14);
        box(x+ox,yy,z+oz,range(.27,.54),h,range(.26,.48),pick(k<2?['#686c61','#737468','#62685d','#797c6d']:rock),range(-.10,.1));
      }
      if(random()<.18&&b>.4){
        for(let v=0;v<range(2,7);v++){
          const yy=top-.08-v*.084;
          box(x+Math.sign(x)*.12,yy,z+Math.sign(z)*.17,.072,.12,.089,pick(moss));
        }
      }
    }
    if(b<0){
      water.push([x,z]);
    }else{
      const tone=clamp(Math.round(field*4.9+range(-.6,.6)+b*.16),0,6);
      box(x,y-.055,z,grid+.003,.112,grid+.003,b<.17?pick(['#a6ad83','#a3ad87','#a7b189']):greens[tone]);
      if(b>.21&&random()<.23)for(let n=0;n<3;n++)box(x+range(-.08,.08),y+.014,z+range(-.08,.08),range(.03,.092),.023,range(.031,.09),pick(['#a8b667','#bfd083','#93a65b','#abbf74']));
    }
  }
  // Water pouring off the open cut, split into separate jade and foam ribbons.
  for(let i=0;i<12;i++){
    const x=.99+i*.108;
    let z=3.9;while(coast(x,z)>0)z-=.04;
    if(bank(x,z)>.02)continue;
    const h=range(1.15,1.24),d=range(.095,.14),front=z+.203+.03*Math.sin(i*.78);
    box(x,.098,z+.071,.119,.027,.28,pick(['#9acfc0','#b4ded0','#78b9ae']));
    box(x,.076-h/2,front,.116,h,d,pick(['#82bdb4','#94cac0','#a0d1c9','#7cb7ad']));
    box(x+.022,-.21-i%3*.075,front+d/2,.028,range(.22,.68),.014,pick(['#b9dfd2','#c2e2d7','#abd6c9']));
    box(x+.015,-1.068,front+.053,.138,.14,.152,'#c4dece');
  }
  for(let i=-8;i<=8;i++)for(let j=-3;j<=4;j++){
    const d=(i/8.2)**2+(j/4.06)**2;if(d>1+.072*Math.sin(i*.92))continue;
    const x=1.64+i*.161,z=4.18+j*.158;
    box(x,-1.26,z,.169,range(.16,.235),.173,pick(['#777f70','#6c776b','#87917c']));
    if(d<.82)box(x,-1.143,z,.164,.044,.164,pick(['#81bcb0','#84bdb3','#87c0b2']));
    if(j>=0&&j<3&&Math.abs(i)<4&&random()<.82)box(x,-1.099,z,.145,range(.029,.083),.103,pick(['#d8e8d9','#bfdbcd','#abcebf']));
    if(d>.72&&random()<.51)box(x,-1.128,z,range(.123,.242),range(.094,.17),range(.125,.19),pick(rock),range(-.27,.27));
  }
  function boulder(x,z,r){
    const y=soil(x,z),step=r*.176,a=range(0,5);
    for(let i=-4;i<=4;i++)for(let j=-4;j<=4;j++){
      const d=(i/4.4)**2+(j/3.3)**2;if(d>1+.08*Math.sin(i+a))continue;
      const h=r*(.12+.54*Math.sqrt(Math.max(0,1-d))+.035*Math.cos(i*2+j+a));
      const top=y+Math.round(h/(r*.09))*r*.09;
      box(x+i*step,(top+y)/2-.015,z+j*step,step+.005,top-y+.04,step+.005,rock[clamp(Math.round(2+.8*Math.cos(i+j+a)+range(-.6,.6)),0,5)]);
      if(d<.45&&Math.sin(i*.8+j+a)>.03)lichen(x+i*step,top+.017,z+j*step,step*.99,step*.98);
    }
  }
  for(const args of [[-4.12,1.32,1.1],[-3.64,1.68,.65],[-.53,2.88,.82],[3.76,2.7,1.1],[4.41,2.4,.68],[4.35,-2.7,.78],[-4.19,-2.2,.9],[-.12,-2.5,.81],[1.9,-3.02,.44],[-2.22,3.12,.47]])boulder(...args);
  for(let i=0;i<82;i++){
    const z=range(-3.5,3.78),x=range(-1.15,3.5),b=bank(x,z);
    if(b<-.23||b>.19)continue;
    const r=range(.12,.34);box(x,soil(x,z)+r*.12,z,r,r*.43,r*.8,pick(rock),range(-.38,.38));
  }
  // Leafy tufts grow from the bank, not through the bridge or its approaches.
  for(let i=0;i<950;i++){
    const x=range(-5,5),z=range(-3.7,3.7),b=bank(x,z);if(coast(x,z)>-.12||b<.13||b>.65&&shelf(x,z)<.6||Math.abs(z-1.04)<.6&&x>-.95&&x<3.4)continue;
    if(Math.abs(x-3.45)<.56&&z<1||Math.abs(z-(.61-.63*x))<.46&&x<-.68)continue;
    const y=soil(x,z);
    for(let j=0;j<4;j++){
      const h=range(.064,.21),a=range(0,6.28),w=range(.026,.046);
      beam([x,y,z],[x+Math.sin(a)*h*.55,y+h,z+Math.cos(a)*h*.55],w,w*.7,pick(['#6a803e','#8fa457','#a6b761','#bcc77a']));
    }
  }
  return {cells:water,step:grid};
}
