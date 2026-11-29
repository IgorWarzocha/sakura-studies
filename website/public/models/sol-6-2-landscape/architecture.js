import { bridgeHeight, bridgeSpan, bridgeZ, shelter } from './terrain.js';
import { seeded } from './voxels.js';

export function structures(solid, lanterns, ground, blockers) {
  torii(solid, 8.72, 12.15, ground, blockers);
  bridge(solid);
  pavilion(solid, lanterns, shelter.x, shelter.z, ground, blockers);
  const lights = [[9.65,15.8,1.07],[6.83,15.18,.96],[-6.64,4.27,.9],[-7.44,-3.0,1.04],[-12.35,-9.7,1.13],[-15.0,-16.6,1.0]];
  lights.forEach(([x,z,s]) => {
    lantern(solid, lanterns, x,ground(x,z),z,s);
    blockers.push({x,z,r:.41*s});
  });
  pathStones(solid,ground);
}

function torii({box,beam}, x, z, ground, blockers) {
  const y = ground(x,z), red = '#d45c45', light = '#e77653', dark = '#9c413b', cap = '#364042';
  for (const sign of [-1,1]) {
    const xx = x+sign*2.02, tip=x+sign*1.90, base=ground(xx,z);
    box(xx,base+.15,z,.93,.32,.91,'#858b7e');
    box(xx,base+.35,z,.68,.28,.72,cap);
    beam([xx,base+.42,z],[tip,y+4.49,z],.49,.52,red);
    beam([xx+.212,base+.53,z+.249],[tip+.212,y+4.30,z+.254],.076,.057,light);
    box(tip,y+4.23,z,.57,.19,.61,dark);
    blockers.push({x:xx,z,r:.46});
  }
  box(x,y+3.74,z,5.36,.33,.58,red);
  box(x,y+3.95,z,5.42,.10,.61,light);
  box(x,y+4.60,z,5.29,.38,.69,red);
  box(x,y+4.88,z,5.39,.20,.88,cap);
  box(x,y+5.02,z,5.43,.095,.98,'#465551');
  for (const sign of [-1,1]) {
    box(x+sign*2.75,y+4.71,z,.53,.24,.73,red,0,0,sign*.145);
    box(x+sign*2.78,y+5.03,z,.64,.227,.96,cap,0,0,sign*.21);
    box(x+sign*3.06,y+5.145,z,.37,.118,1.0,'#465551',0,0,sign*.27);
  }
  box(x,y+4.21,z+.32,.46,.68,.108,'#b9925b');
  box(x,y+4.21,z+.384,.36,.56,.05,'#473934');
  for (let i=0;i<3;i++) box(x-.02+i%2*.054,y+4.35-i*.14,z+.423,.12,.041,.015,'#e6ae72');
  shimenawa({box,beam},x,y+3.59,z+.33,1.94);
}

function shimenawa({box,beam}, x,y,z,w) {
  const droop = t => y-(1-t*t)*.385;
  for (let i=0;i<12;i++) {
    const t=i/6-1,u=(i+1)/6-1;
    beam([x+t*w,droop(t),z],[x+u*w,droop(u),z],.072,.077,'#d8ae72');
  }
  for (const t of [-.72,-.36,0,.36,.72]) for(let i=0;i<3;i++) {
    box(x+t*w+i*.05,droop(t)-.103-i*.105,z+.018,.116,.136,.035,'#f1e3c3',0,0,.22);
  }
}

function bridge({box,beam}) {
  const {left,right,half} = bridgeSpan;
  const steps=33, width=(right-left)/steps;
  const wood = ['#b88b6c','#ce9c78','#c99772','#c69978','#d1a180','#ba886f'];
  for (let i=0;i<steps;i++) {
    const x=left+(i+.5)*width, y=bridgeHeight(x,bridgeZ);
    const tilt=-(i/(steps-1)-.5)*.84;
    box(x,y-.11,bridgeZ,width+.025,.23,half*2,wood[i%wood.length],0,0,tilt);
    for (const sign of [-1,1]) {
      const z=bridgeZ+sign*(half-.05);
      box(x,y-.265,z,width+.014,.27,.20,'#7c5a4d',0,0,tilt);
      if (i>0) {
        const prev=x-width, low=bridgeHeight(prev,bridgeZ);
        beam([prev,low+.83,z],[x,y+.83,z],.111,.116,'#c06a54');
        beam([prev,low+.42,z],[x,y+.42,z],.071,.093,'#90594d');
      }
      if (i%4===0) {
        box(x,y+.435,z,.18,.92,.175,'#a5584b');
        box(x,y+.906,z,.235,.071,.221,'#d69a64');
        box(x,y-.27,z,.235,.075,.219,'#663f39');
      }
    }
  }
}

function pavilion(solid, lights, x,z,ground,blockers) {
  const {box}=solid, y=ground(x,z), stone='#727e70', wood='#77594a', roof='#485d58';
  box(x,y+.14,z,5.0,.32,4.31,stone);
  box(x,y+shelter.deck-.075,z,shelter.halfWidth*2,.15,shelter.halfDepth*2,'#ac9273');
  for (const a of [-1,1]) for (const b of [-1,1]) {
    const xx=x+a*1.96, zz=z+b*1.67;
    box(xx,y+1.59,zz,.31,2.45,.32,wood);
    box(xx,y+.53,zz,.49,.3,.49,stone);
    blockers.push({x:xx,z:zz,r:.24});
  }
  for (let i=0;i<6;i++) {
    const w=5.48-i*.64,d=4.82-i*.61;
    box(x,y+2.81+i*.25,z,w,.29,d,i%2===0?roof:'#526763');
    box(x,y+2.94+i*.25,z,w+.09,.07,d+.10,'#394e4b');
  }
  box(x,y+4.325,z,2.22,.21,.36,'#384b48');
  box(x,y+.64,z-.95,2.35,.23,.44,wood);
  for(const sign of [-1,1]) box(x+sign*.83,y+.49,z-.95,.23,.37,.30,wood);
  box(x,y+2.43,z,.49,.75,.49,'#a86747');
  lights.box(x,y+2.41,z,.419,.477,.50,'#ffcf8d');
}

function lantern({box}, {box:light}, x,y,z,s) {
  const add=(h,w,dy,d,c)=>box(x,y+h*s,z,w*s,dy*s,d*s,c);
  add(.12,.80,.25,.73,'#60746a');
  add(.30,.60,.18,.56,'#819085');
  add(.65,.30,.58,.29,'#938f79');
  add(.99,.56,.16,.58,'#61796f');
  light(x,y+1.246*s,z,.45*s,.42*s,.43*s,'#ffe4a8');
  for (const a of [-1,1]) for (const b of [-1,1]) {
    box(x+a*.217*s,y+1.255*s,z+b*.207*s,.108*s,.487*s,.103*s,'#60756c');
  }
  add(1.55,.89,.17,.82,'#667f73');
  add(1.70,.65,.14,.62,'#8f9a87');
  add(1.84,.41,.13,.40,'#94a08d');
  add(1.96,.22,.13,.24,'#687e72');
}

function pathStones({box},ground) {
  const rng=seeded(44);
  for (const [x,z] of [[9.2,19.4],[8.98,18.42],[8.8,17.5],[8.5,16.48],[8.3,15.5],[8.1,14.38],
    [-6.74,5.49],[-7.17,4.63],[-7.53,3.65],[-7.70,2.8],[-7.88,1.80],[-8.26,.92],[-8.43,.0],[-8.61,-.96],[-8.71,-1.88]]) {
    const y=ground(x,z);
    box(x,y+.043,z,.88+rng()*.31,.105,.49+rng()*.21,'#999e89',0,(rng()-.5)*.47);
    box(x-.02,y+.099,z+.013,.81,.036,.51,'#b1ac91',0,(rng()-.5)*.29);
  }
}
