import {random,range,pick} from './voxels.js';
import {growSakura} from './sakura.js';
import {landscape,bank,soil} from './terrain.js';

const ash=['#899184','#a3a696','#8a9080','#989d8b','#afb2a0'];
function bridge({box,beam}){
  const x=.89,z=1.04,span=1.76,deck=t=>.59+.515*(1-t*t);
  for(let i=-11;i<=11;i++){
    const t=i/11,y=deck(t);
    box(x+t*span,y,z,.16,.115,1.10,pick(['#ac6745','#b6724e','#bd7951','#b5714b']),0,-t*.52);
    for(const side of [-1,1])box(x+t*span,y+.053,z+side*.44,.028,.018,.03,'#67533c');
  }
  for(const side of [-1,1]){
    const zz=z+side*.55;
    for(let i=-4;i<=4;i++){
      const t=i/4,px=x+t*span,y=deck(t),w=i%2===0?.112:.085;
      box(px,y+.24,zz,w,.83,w,'#a23d2c');
      if(i%2===0){
        box(px,y+.69,zz,.164,.064,.164,'#723d31');
        box(px,y+.748,zz,.10,.061,.10,'#c89b5d');box(px,y+.803,zz,.056,.048,.056,'#a77c49');
      }
      if(i<4){
        const nx=x+(t+.25)*span,ny=deck(t+.25);
        for(const [dy,h,col] of [[-.12,.15,'#8e402d'],[.23,.055,'#bf5538'],[.57,.092,'#d46642'],[.62,.048,'#e38353']])beam([px,y+dy,zz],[nx,ny+dy,zz],h,h*1.02,col);
      }
    }
    for(const end of [-1,1]){
      const xx=x+span*.84*end;
      box(xx,.32,zz,.14,.74,.14,'#745341');box(xx,.14,zz,.31,.22,.32,'#858b7e');
    }
  }
}
function torii({box,beam},x,z){
  const y=soil(x,z),h=2.56+y,v='#b64631',dark='#3d3535',span=1.54;
  for(const side of [-1,1]){
    const px=x+side*.93;
    box(px,y+.062,z,.44,.14,.43,'#a1a38f');box(px,y+.154,z,.33,.08,.34,'#818976');
    beam([px,y+.16,z],[x+side*.843,h-.08,z],.235,.24,v);
    box(px,y+.37,z,.266,.38,.26,dark);
    box(x+side*.86,h-.51,z,.32,.12,.29,'#823a2d');
  }
  box(x,h-.49,z,2.63,.145,.19,'#b34b32');box(x,h-.23,z,.167,.49,.18,v);
  box(x,h-.24,z+.11,.32,.42,.045,'#a88954');box(x,h-.235,z+.141,.253,.342,.029,'#353f40');
  for(let n=0;n<3;n++)box(x,h-.145-n*.078,z+.16,.076-n*.01,.024,.009,'#b6a16d');
  // The kasagi rises toward the tips, with a separate dark copper cap.
  for(let i=-8;i<=8;i++){
    const t=i/8,xx=x+t*span,up=.16*Math.pow(Math.abs(t),3.3),pitch=.30*t*t*Math.sign(t);
    box(xx,h+.017+up,z,.207,.17,.34,'#bc5137',0,pitch);
    box(xx,h+.122+up,z,.214,.074,.41,'#65463d',0,pitch);
    box(xx,h+.17+up,z,.217,.075,.47,dark,0,pitch);
  }
  const rope=t=>[x+t*.91,h-.87+.185*t*t,z+.15];
  for(let i=-12;i<12;i++)beam(rope(i/12),rope((i+1)/12),.044,.047,i%2?'#b19b65':'#c3aa75');
  for(const t of [-.67,-.23,.23,.67]){
    const [px,py,pz]=rope(t);
    for(let i=0;i<3;i++)box(px+(i===1?.037:0),py-.054-i*.063,pz,.07,.083,.022,'#f0e8c7',0,-.16);
  }
}
function stoneLamp({box},light,x,z,k=1){
  const y=soil(x,z),lay=(yy,w,h,d,c)=>box(x,y+yy*k,z,w*k,h*k,d*k,c);
  const ledge=(yy,r,h,c)=>{lay(yy,r,h,r*.68,c);lay(yy,r*.68,h,r,c)};
  ledge(.086,.71,.17,'#939888');ledge(.21,.55,.092,'#a4a995');ledge(.295,.39,.086,'#797f74');
  lay(.54,.246,.45,.25,'#92998d');lay(.57,.271,.12,.275,'#a7ad9b');ledge(.80,.34,.11,'#7e897d');
  ledge(.89,.52,.10,'#949b8e');ledge(.977,.615,.092,'#aeb29e');
  light.lit(x,y+1.168*k,z,.375*k,.30*k,.38*k,'#ffcd7f');
  for(const a of [-1,1])for(const b of [-1,1])box(x+a*.2*k,y+1.18*k,z+b*.2*k,.082*k,.337*k,.082*k,'#788278');
  for(const a of [-1,1]){
    box(x,y+1.17*k,z+a*.21*k,.03*k,.31*k,.03*k,'#858b7c');
    box(x+a*.21*k,y+1.17*k,z,.03*k,.31*k,.03*k,'#858b7c');
    box(x,y+1.2*k,z+a*.212*k,.409*k,.034*k,.025*k,'#81887d');
  }
  ledge(1.39,.84,.115,'#7c857a');ledge(1.47,.74,.083,'#9ba28e');ledge(1.55,.57,.086,'#a1a994');ledge(1.62,.38,.061,'#a6ae99');
  ledge(1.69,.23,.09,'#838b7c');ledge(1.795,.205,.12,'#9ca38d');lay(1.89,.09,.08,.09,'#919983');
  light.aura(x,y+1.17*k,z+.22*k,1.55*k,3.1*k);
}
function paperLamp({box},light,x,y,z,drop,k,power,coral=false){
  box(x,y-drop*.5,z,.021,drop,.021,'#57443b');
  const cy=y-drop-k*.25;
  for(let i=-4;i<=4;i++){
    const w=k*(.32+.48*Math.sqrt(Math.max(0,1-(i/4.65)**2))),yy=cy+i*k*.089;
    const paper=coral?['#f9a47f','#ffad83','#ffb48a','#ffbe91','#ffc698']:['#f3ba79','#ffca87','#ffd08c','#ffd695','#ffdb9d'];
    const c=paper[4-Math.abs(i)];
    light.lit(x,yy,z,w,k*.1,w*.74,c);light.lit(x,yy,z,w*.72,k*.1,w,c);
    if(i%2===0)for(const [ww,dd] of [[w,w*.747],[w*.727,w]])box(x,yy-.043*k,z,ww+.007,k*.014,dd+.007,'#bf895d');
  }
  for(const s of [-1,1])box(x,cy+s*.42*k,z,k*.39,k*.087,k*.39,'#65413a');
  for(let i=0;i<5;i++){
    const a=i*Math.PI*.4,px=.086*Math.sin(a)*k,py=.085*Math.cos(a)*k;
    box(x+px,cy+py,z+.405*k,.072*k,.075*k,.018*k,'#a46650',0,-a);
  }
  box(x,cy,z+.412*k,.036*k,.036*k,.016*k,'#a66a4f');
  box(x,cy-.55*k,z,.023,.19*k,.023,'#ac6546');light.aura(x,cy,z+.12*k,k*2.9,power);
}
function shrine({box,beam},light){
  const x=3.77,z=-3.19,y=soil(x,z);
  box(x,y+.095,z,1.38,.18,.96,'#858a77');box(x,y+.246,z,1.23,.13,.83,'#88705b');
  box(x,y+.77,z,1.06,.94,.69,'#805640');
  for(const s of [-1,1]){
    const xx=x+s*.246;
    light.lit(xx,y+.76,z+.36,.43,.68,.021,'#f8c984');
    for(let i=-1;i<=1;i++)box(xx+i*.128,y+.76,z+.38,.024,.68,.026,'#875f45');
    for(let i=-2;i<=2;i++)box(xx,y+.76+i*.128,z+.39,.427,.027,.028,'#875f45');
    box(x+s*.56,y+.78,z+.365,.09,.95,.10,'#9b6043');
  }
  box(x,y+.31,z+.48,1.54,.11,.42,'#9b7958');box(x,y+.16,z+.66,.89,.14,.25,'#a39b81');
  box(x,y+1.25,z,1.55,.14,1.07,'#654a3a');
  for(let i=0;i<5;i++)box(x,y+1.31+i*.093,z,1.04,.10,.94-i*.155,'#9b7858');
  for(let i=-3;i<=3;i++)box(x+i*.211,y+1.24,z,.061,.11,1.23,'#9d7253');
  // Layered hinoki roof. The two slopes curve up at all four corners.
  for(let i=-5;i<=5;i++)for(const sign of [-1,1])for(let j=0;j<5;j++){
    const xx=x+i*.162,zz=z+sign*(.055+j*.145);
    const yy=y+1.76-j*.10+Math.pow(Math.abs(i)/5,3)*j*.022;
    box(xx,yy,zz,.174,.105,.179,pick(['#4d5753','#53605a','#5a655b']),0,0,sign*.38);
    if(j===4)box(xx,yy-.053,zz,.177,.072,.19,'#82644b');
  }
  box(x,y+1.86,z,1.92,.105,.15,'#60685c');
  for(const s of [-1,1])box(x+s*.95,y+1.89,z,.089,.156,.196,'#697063');
  // Offering box, slatted cover, and the small bell above it.
  box(x,y+.487,z+.50,.49,.22,.25,'#85563f');
  box(x,y+.592,z+.50,.53,.042,.29,'#694735');
  for(let i=-3;i<=3;i++)box(x+.065*i,y+.622,z+.5,.034,.025,.28,'#b78a62');
  box(x,y+1.067,z+.49,.017,.26,.017,'#cfb478');box(x,y+.89,z+.49,.09,.10,.085,'#c3a062');
  box(x,y+.835,z+.49,.115,.031,.106,'#b99c67');beam([x,y+.824,z+.49],[x+.008,y+.69,z+.53],.017,.018,'#b99060');
  light.aura(x,y+.78,z+.41,1.42);
}
function planting({box,beam}){
  const moss=['#65834a','#769654','#91a85c','#a3b56d','#87a460'];
  for(const [x,z,r] of [[-4.26,1.35,.57],[-3.85,2.12,.54],[-4.36,-2,.76],[-3.92,-2.59,.63],[-.42,-2.57,.59],[-.85,3.31,.40],[4.51,2.71,.59],[4.22,3.14,.38],[4.67,-2.30,.57],[2.10,-3.31,.37]]){
    const y=soil(x,z),s=.115;
    for(let i=-Math.ceil(r/s);i<=r/s;i++)for(let j=-Math.ceil(r/s);j<=r/s;j++){
      const rr=(i*s/r)**2+(j*s/(r*.8))**2;if(rr>1)continue;
      const h=Math.round(Math.sqrt(1-rr)*r*.82/.095)*.095+.075;
      box(x+i*s,y+h/2,z+j*s,s*1.12,h,s*1.12,pick(moss));
      if(random()<.18&&z>1){const xx=x+i*s,zz=z+j*s;box(xx,y+h+.026,zz,.097,.055,.073,pick(['#bd7798','#d69cb0','#e6c5bf']));box(xx+.018,y+h+.062,zz,.052,.024,.05,'#e9c8ab')}
    }
  }
  // Bamboo grove at the uphill edge: segmented culms, sparse lanceolate leaves.
  for(let i=0;i<12;i++){
    const x=range(-4.6,-3.25),z=range(-3.32,-2.5),y=soil(x,z),h=range(1.39,2.74),lean=range(-.22,.18);
    const p=t=>[x+lean*t,y+h*t,z+t*.06];
    beam(p(0),p(1),.073,.076,pick(['#78914a','#92a05b','#a7ac66']));
    for(let k=1;k<7;k++){
      const [xx,yy,zz]=p(k/7);box(xx,yy,zz,.086,.04,.091,'#586f46');
      if(k<3)continue;const dir=k%2===0?1:-1,end=[xx+dir*range(.22,.37),yy+.22,zz+.07];
      beam([xx,yy,zz],end,.026,.03,'#768754');
      for(let l=0;l<4;l++)box(end[0]+range(-.09,.1),end[1]+range(-.08,.03),end[2]+range(-.11,.12),.18,.034,.063,pick(moss),range(-.8,.8),range(-.39,.39));
    }
  }
  for(const [x,z,w,d] of [[-3.64,3.07,.83,.5],[-3.06,2.69,.73,.47],[-2.58,2.23,.73,.49],[-1.99,1.84,.74,.43],[-1.48,1.46,.69,.43],[-1.03,1.12,.58,.41],[2.94,1.04,.64,.53],[3.28,.57,.65,.43],[3.37,.02,.69,.48],[3.4,-.54,.62,.47],[3.39,-1.09,.65,.48],[3.38,-1.67,.62,.49],[3.38,-2.14,.59,.43]]){
    const a=range(-.3,.3),y=soil(x,z),c=pick(ash);
    box(x,y+.039,z,w,.10,d*.76,c,a);box(x,y+.044,z,w*.76,.11,d,c,a);
    box(x+w*.1,y+.102,z,d*.43,.015,.042,'#bec0a8',a);
  }
  for(let n=0;n<370;n++){
    const x=range(-4.8,2.2),z=range(-3.1,3.5),b=bank(x,z);
    box(x,soil(x,z)+(b<0?.021:.025),z,range(.03,.076),.015,range(.032,.067),pick(['#dfa5b5','#efb4c1','#f1c8c9']),range(-1,1));
  }
}
export function buildGarden(batch,light){
  const water=landscape(batch);planting(batch);bridge(batch);shrine(batch,light);torii(batch,3.27,-.86);
  stoneLamp(batch,light,-2.9,1.58,.94);stoneLamp(batch,light,3.67,2.02,.91);
  growSakura(batch);
  paperLamp(batch,light,-3.68,3.51,1.17,1.23,.59,2.25);
  paperLamp(batch,light,.83,3.58,.62,1.40,.64,3.4,true);
  paperLamp(batch,light,-1.38,4.22,.08,.49,.40,0);
  return water;
}
