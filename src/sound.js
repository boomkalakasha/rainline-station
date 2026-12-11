(() => {
 'use strict';
 let ctx,bus,amb,gain,phase=0;
 const notes=[130.81,196,246.94,220,146.83,196,174.61,220];
 function wake(){if(!ctx){const A=window.AudioContext||window.webkitAudioContext;if(!A)return;try{ctx=new A();bus=ctx.createGain();bus.connect(ctx.destination);settings();
   const length=ctx.sampleRate*2,buffer=ctx.createBuffer(1,length,ctx.sampleRate),v=buffer.getChannelData(0);let last=0;
   for(let i=0;i<length;i++){last=(last+.035*(Math.random()*2-1))/1.025;v[i]=last;}
   amb=ctx.createBufferSource();amb.buffer=buffer;amb.loop=true;gain=ctx.createGain();gain.gain.value=0;amb.connect(gain);gain.connect(bus);amb.start();}catch{return;}}
   if(ctx.state==='suspended')ctx.resume().catch(()=>{});
 }
 function settings(){if(ctx&&bus){const p=RainSave.data.prefs;bus.gain.setTargetAtTime(p.mute?0:p.volume*.52,ctx.currentTime,.03);}}
 function tone(freq,dur,type='sine',level=.23,delay=0,end=0){
   if(!ctx||ctx.state!=='running'||RainSave.data.prefs.mute)return;
   const t=ctx.currentTime+delay,o=ctx.createOscillator(),g=ctx.createGain();o.type=type;o.frequency.setValueAtTime(freq,t);if(end)o.frequency.exponentialRampToValueAtTime(end,t+dur);
   g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(level,t+.012);g.gain.exponentialRampToValueAtTime(.0001,t+dur);o.connect(g);g.connect(bus);o.start(t);o.stop(t+dur+.015);o.onended=()=>{o.disconnect();g.disconnect();};
 }
 function play(name){
   switch(name){
    case 'clear':case 'win':[294,370,440,587].forEach((f,i)=>tone(f,.27,'triangle',.24,i*.09));break;
    case 'celebrate':case 'treat':[392,493.88,587.33,783.99,987.77].forEach((f,i)=>tone(f,.26,'triangle',.22,i*.075));break;
    case 'step':tone(440,.10,'sine',.14,0,660);tone(660,.14,'triangle',.16,.07,880);break;
    case 'switch':case 'click':tone(560,.095,'sine',.11,0,830);break;
    case 'order':tone(420,.09,'triangle',.13,0,540);break;
    case 'damage':case 'hurt':case 'fall':tone(130,.24,'sawtooth',.12,0,49);break;
    case 'brace':tone(340,.12,'triangle',.23,0,510);break;
    case 'jump':tone(200,.14,'sine',.18,0,400);break;
    case 'land':tone(150,.08,'sine',.11,0,90);break;
    case 'grab':tone(290,.12,'triangle',.18,0,460);break;
    case 'chip':tone(523,.12,'sine',.17,0,784);tone(784,.15,'triangle',.15,.08);break;
    case 'depart':tone(185,.32,'triangle',.20,0,277);tone(277,.28,'sine',.14,.12,370);break;
    case 'launch':case 'relay':tone(225,.27,'triangle',.25,0,850);break;
    case 'rescue':case 'revive':tone(330,.18);tone(660,.27,'sine',.23,.14);break;
    case 'gate':case 'lever':tone(294,.16);tone(440,.24,'triangle',.21,.10);break;
    case 'attack':case 'hit':case 'slide':case 'swipe':case 'pulse':case 'wave':tone(200,.12,'triangle',.22,0,57);break;
    default:tone(370,.09,'sine',.10);
   }
 }
 function tick(dt,active){if(!ctx||!gain)return;const target=active?.11:0;if(Math.abs(gain.gain.value-target)>.006)gain.gain.setTargetAtTime(target,ctx.currentTime,.12);
   if(!active)return;phase+=dt;if(phase>=1.3){phase-=1.3;const f=notes[Math.floor(ctx.currentTime/1.3)%notes.length];tone(f,.8,'sine',.068);tone(f*2,.4,'triangle',.032,.33);}
 }
 window.RainSound={wake,play,tick,settings};
})();
