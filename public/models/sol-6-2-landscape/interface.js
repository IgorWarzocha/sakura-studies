import { stops, trail, channel, bridgeZ } from './terrain.js';

export function bindInterface(app, canvas, player) {
  const title=app.querySelector('.title-card');
  const playing=app.querySelector('.play-ui');
  const location=app.querySelector('#location');
  const start=app.querySelector('#start');
  const opener=app.querySelector('#open-map');
  const reset=app.querySelector('#reset-view');
  const expand=app.querySelector('#expand-view');
  const dialog=app.querySelector('#map');
  const destinations=app.querySelector('#destinations');
  const drawMarker=makeMap(app.querySelector('#map-art'));
  let transfer=false;
  let name=stops[0].name;

  function enter() {
    app.dataset.playing='';
    title.hidden=true;
    playing.hidden=false;
    canvas.tabIndex=0;
    player.play();
    canvas.focus({preventScroll:true});
  }
  start.addEventListener('click',enter);
  function jump(stop) {
    player.jump(stop);
    updateLocation(player.at);
  }
  reset.addEventListener('click',()=>jump(stops[0]));
  opener.addEventListener('click',()=>{
    transfer=false;
    drawMarker(player.at);
    player.pause(true);
    dialog.showModal();
  });
  dialog.addEventListener('close',()=>{
    player.pause(false);
    if(transfer) enter();
    else opener.focus();
  });
  for(const [i,stop] of stops.entries()) {
    const button=document.createElement('button');
    button.type='button';
    button.textContent=String(i+1).padStart(2,'0')+'  '+stop.name;
    button.addEventListener('click',()=>{
      transfer=true;
      jump(stop);
      dialog.close();
    });
    destinations.append(button);
  }
  app.querySelectorAll('[data-walk]').forEach(button=>player.bindPad(button,button.dataset.walk));
  app.querySelectorAll('[data-look]').forEach(button=>player.bindPad(button,button.dataset.look==='-1'?'turn-left':'turn-right'));
  if(document.fullscreenEnabled) fullscreen(app,expand);
  else expand.hidden=true;
  for(const control of [start,opener,reset,expand]) control.disabled=false;
  app.querySelector('#status').textContent='';

  function updateLocation(at) {
    let best=8, active=Math.abs(at.x-channel(at.z))<10 ? 'Riverside' : 'Woodland';
    for(const stop of stops) {
      const distance=Math.hypot(stop.x-at.x,stop.z-at.z);
      if(distance<best) { best=distance; active=stop.name; }
    }
    if(name!==active) {
      name=active;
      location.textContent=active;
    }
  }
  return updateLocation;
}

function fullscreen(app,button) {
  button.addEventListener('click',async ()=>{
    try {
      if (document.fullscreenElement===app) await document.exitFullscreen();
      else await app.requestFullscreen();
    } catch (error) {
      console.warn('The browser did not allow fullscreen.',error);
    }
  });
  document.addEventListener('fullscreenchange',()=>{
    const active=document.fullscreenElement===app;
    const label=active?'Exit fullscreen':'Enter fullscreen';
    button.setAttribute('aria-label',label);
    button.title=label;
    button.querySelector('use').setAttribute('href',active?'#collapse':'#expand');
  });
}

function makeMap(svg) {
  const px=x=>158 + x*4.9;
  const pz=z=>132 + z*2.45;
  const line=points=>points.map(([x,z])=>px(x).toFixed(2)+','+pz(z).toFixed(2)).join(' ');
  const flow=line(Array.from({length:115},(_,i)=>[channel(i-55),i-55]));
  const grove=stops.map(({x,z},i)=>`
    <circle cx="${px(x)}" cy="${pz(z)}" r="7.7" fill="#293d3a" stroke="#e2bdc4" stroke-width="1"/>
    <text x="${px(x)}" y="${pz(z)+3}" fill="#ffdee1" stroke="none" text-anchor="middle" font-size="8">${i+1}</text>`).join('');
  svg.innerHTML=`
    <path d="M18 30h294M18 82h294M18 134h294M18 186h294M45 14v212M105 14v212M165 14v212M225 14v212M285 14v212" stroke="#77908c25" stroke-width="1"/>
    <path d="M19 177q48-68 19-113t66-27M21 188q58-77 30-123t58-29M224 185q33-36 76-64v-78M236 198q33-36 76-64v-87" stroke="#879b6747" stroke-width="1"/>
    <polyline points="${flow}" stroke="#294f53" stroke-width="47"/>
    <polyline points="${flow}" stroke="#478583" stroke-width="36"/>
    <polyline points="${line(trail)}" stroke="#ceb591" stroke-opacity=".83" stroke-width="2" stroke-dasharray="2 4"/>
    <path d="M${px(-6.4)} ${pz(bridgeZ)}H${px(7.55)}" stroke="#d49b85" stroke-width="3"/>
    ${grove}
    <text x="307" y="28" fill="#d3dad1" stroke="none" font-size="10" text-anchor="middle">N</text>
    <path d="m307 31-3 6h6Z" fill="#d3dad1" stroke="none"/>
    <circle id="you" r="4" fill="#e9ffff" stroke="#1a3432" />`;
  const marker=svg.querySelector('#you');
  return ({x,z})=>{
    const inMap=px(x)>9 && px(x)<321 && pz(z)>9 && pz(z)<232;
    marker.style.display=inMap?'':'none';
    marker.setAttribute('cx',px(x));
    marker.setAttribute('cy',pz(z));
  };
}
