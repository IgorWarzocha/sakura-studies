export function utilities(){
  const full=document.querySelector('#fullscreen');
  full.hidden=!document.fullscreenEnabled;
  full.onclick=async()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen();
  document.addEventListener('fullscreenchange',()=>{full.title=document.fullscreenElement?'Exit fullscreen':'Enter fullscreen';full.setAttribute('aria-label',full.title)});
  const button=document.querySelector('#audio');let audio,master,brook,timer,enabled=false;
  function start(){
    audio=new AudioContext();master=audio.createGain();master.gain.value=.55;master.connect(audio.destination);
    const buf=audio.createBuffer(1,audio.sampleRate*3,audio.sampleRate),data=buf.getChannelData(0);let prev=0;
    for(let i=0;i<data.length;i++){prev=.962*prev+(Math.random()-.5)*.056;data[i]=prev}
    const noise=audio.createBufferSource();noise.buffer=buf;noise.loop=true;brook=audio.createBiquadFilter();brook.type='lowpass';brook.frequency.value=1300;noise.connect(brook).connect(master);noise.start();
    timer=setInterval(()=>{
      if(!enabled||document.hidden)return;
      const t=audio.currentTime,n=audio.createOscillator(),gain=audio.createGain(),freq=1500+Math.random()*710;
      n.frequency.setValueAtTime(freq,t);n.frequency.exponentialRampToValueAtTime(freq*1.37,t+.10);n.frequency.exponentialRampToValueAtTime(freq*.96,t+.24);
      gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(.026,t+.027);gain.gain.exponentialRampToValueAtTime(.0001,t+.245);
      n.connect(gain).connect(master);n.start(t);n.stop(t+.25);n.onended=()=>{n.disconnect();gain.disconnect()};
    },4150);
  }
  button.onclick=async()=>{
    if(!audio)start();enabled=!enabled;
    if(enabled)await audio.resume();else await audio.suspend();
    button.setAttribute('aria-pressed',String(enabled));button.title=enabled?'Turn ambience off':'Turn ambience on';button.setAttribute('aria-label',button.title);button.querySelector('use').setAttribute('href',enabled?'#sound':'#mute');
  };
  document.addEventListener('visibilitychange',()=>{if(audio&&enabled){if(document.hidden)audio.suspend();else audio.resume()}});
  addEventListener('pagehide',e=>{if(!e.persisted){clearInterval(timer);audio?.close()}});
}
export function joystick(stick){
  const pad=document.querySelector('#joystick'),knob=pad.firstElementChild;let id=null;
  const move=e=>{
    if(id!==e.pointerId)return;const r=pad.getBoundingClientRect(),dx=(e.clientX-r.left-r.width/2)/(r.width*.34),dy=(e.clientY-r.top-r.height/2)/(r.height*.34),n=Math.max(1,Math.hypot(dx,dy));
    stick.x=dx/n;stick.y=dy/n;knob.style.transform='translate('+stick.x*r.width*.26+'px,'+stick.y*r.height*.26+'px)';
  };
  pad.onpointerdown=e=>{id=e.pointerId;pad.setPointerCapture(id);move(e)};
  pad.onpointermove=move;pad.onlostpointercapture=()=>{id=null;stick.x=stick.y=0;knob.style.transform='none'};
}
